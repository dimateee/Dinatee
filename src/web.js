// Веб-версия RITM: сайт и приложение, установленное с сайта (PWA) — Android через «Установить»,
// iPhone через «На экран „Домой“». Здесь всё, что нужно только вне Telegram:
// вход через бота, сессия, установка приложения, сервис-воркер и ожидающий платёж.
import { useEffect, useLayoutEffect, useState } from "react";

/* ============ Где запущено ============ */
// Внутри Telegram скрипт telegram-web-app.js отдаёт подписанные initData. На обычном сайте
// window.Telegram.WebApp тоже существует (скрипт подключён в index.html), но initData пустой —
// поэтому «мы в Telegram» определяем именно по initData, а не по наличию объекта.
export const inTelegram = () => typeof window !== "undefined" && !!window.Telegram?.WebApp?.initData;
export const tgApp = () => (inTelegram() ? window.Telegram.WebApp : null);
// Приложение RITM для iPhone, Android или Windows: сайт открыт внутри него (см. capacitor.config.json
// и src-tauri/src/main.rs). Ставить его «ещё раз» с сайта или скачивать незачем — такие кнопки прячем.
export const inNativeApp = () => typeof window !== "undefined" && (!!window.RITM_ELECTRON || !!window.Capacitor?.isNativePlatform?.());

// Полноэкранный режим Telegram (Bot API 8.0): поверх приложения сверху лежат статус-бар телефона
// и кнопки Telegram «Закрыть» / «⌄ •••», снизу — полоска «домой». Их размеры Telegram присылает
// событиями — кладём в CSS-переменные, а сами отступы считаются в GlobalStyle (--ritm-top,
// --ritm-safe-bottom). Класс tg-fullscreen включает затемнение под кнопками, ritm-scrolled — когда
// страницу прокрутили и текст уходит под них.
export function watchTelegramInsets() {
  const tg = tgApp();
  if (!tg || typeof document === "undefined") return;
  const root = document.documentElement;
  const px = (v) => `${Math.max(0, Math.round(Number(v) || 0))}px`;
  const apply = () => {
    const safe = tg.safeAreaInset || {};
    const content = tg.contentSafeAreaInset || {};
    root.style.setProperty("--ritm-tg-safe-top", px(safe.top));
    root.style.setProperty("--ritm-tg-safe-bottom", px(safe.bottom));
    root.style.setProperty("--ritm-tg-content-top", px(content.top));
    root.classList.toggle("tg-fullscreen", !!tg.isFullscreen || Number(content.top) > 0);
  };
  apply();
  ["safeAreaChanged", "contentSafeAreaChanged", "fullscreenChanged", "viewportChanged"].forEach((name) => {
    try { tg.onEvent(name, apply); } catch (e) { /* старая версия Telegram — событий нет */ }
  });
  let scrolled = false;
  const onScroll = () => {
    const next = window.scrollY > 6;
    if (next !== scrolled) { scrolled = next; root.classList.toggle("ritm-scrolled", next); }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

export const isStandaloneDisplay = () => {
  if (typeof window === "undefined") return false;
  try { if (window.matchMedia("(display-mode: standalone)").matches) return true; } catch (e) { /* старый браузер */ }
  return window.navigator.standalone === true; // Safari на iPhone
};
export const isIOS = () => typeof navigator !== "undefined"
  && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
export const isAndroid = () => typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
// На iPhone добавить на экран «Домой» можно из Safari (и с iOS 16.4 — из Chrome/Edge через «Поделиться»).
// Во встроенных браузерах (Telegram, Instagram, VK) пункта нет — подсказываем открыть в Safari.
export const isInAppBrowser = () => typeof navigator !== "undefined" && /(FBAN|FBAV|Instagram|Telegram|VKClient|Line\/|MicroMessenger)/i.test(navigator.userAgent);

// Файлы приложений. Короткие адреса /download/* ведут на последний выпуск в GitHub (public/_redirects),
// а сами файлы собирает .github/workflows/apps.yml — см. APPS.md.
export const ANDROID_APK_URL = import.meta.env.VITE_ANDROID_APK_URL || "/download/android";
export const WINDOWS_APP_URL = import.meta.env.VITE_WINDOWS_APP_URL || "/download/windows";
export const IPHONE_APP_URL = import.meta.env.VITE_IPHONE_APP_URL || "/download/iphone";
export const isWindows = () => typeof navigator !== "undefined" && /windows/i.test(navigator.userAgent);

/* ============ Сессия сайта ============ */
const SESSION_KEY = "ritm-web-session";
const GUEST_KEY = "ritm-web-guest";
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* приватный режим */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* приватный режим */ } },
};

export function readSession() {
  try {
    const s = JSON.parse(store.get(SESSION_KEY) || "null");
    if (!s?.token || !s?.user?.id) return null;
    return s;
  } catch (e) { return null; }
}
export function saveSession(token, user) {
  store.set(SESSION_KEY, JSON.stringify({ token, user: { id: user.id, first_name: user.first_name || "", username: user.username || "" }, at: Date.now() }));
  store.del(GUEST_KEY);
}
export const clearSession = () => store.del(SESSION_KEY);
export const isGuest = () => store.get(GUEST_KEY) === "1";
export const setGuest = (on) => (on ? store.set(GUEST_KEY, "1") : store.del(GUEST_KEY));

/* ============ Вход через Telegram-бота ============ */
// Сервер создаёт одноразовую заявку и ссылку t.me/<бот>?start=login_<код>. Человек жмёт «Старт»
// и «Подтвердить вход» в боте, сайт тем временем опрашивает сервер и получает сессию.
// Заявку создаём заранее, чтобы кнопка «Войти» была обычной ссылкой — так её не заблокирует
// ни один браузер (window.open после await часто блокируется как всплывающее окно).
export async function startTelegramLogin() {
  const r = await fetch("/api/auth-start", { method: "POST" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.botUrl) throw new Error(d.error || "auth_start_failed");
  return d; // { token, secret, botUrl, bot, expiresAt }
}
export async function pollTelegramLogin(token, secret) {
  const r = await fetch("/api/auth-poll", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, secret }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "auth_poll_failed");
  return d; // { status, session?, user? }
}

/* ============ Платёж, который ещё не подтвердился ============ */
// После оплаты по СБП человек может вернуться на сайт уже после перезагрузки страницы
// (или вообще из другого окна) — запоминаем платёж и проверяем его при следующем запуске.
const PENDING_TX_KEY = "ritm-pending-tx";
export const savePendingTx = (id) => store.set(PENDING_TX_KEY, JSON.stringify({ id, at: Date.now() }));
export const clearPendingTx = () => store.del(PENDING_TX_KEY);
export function readPendingTx() {
  try {
    const p = JSON.parse(store.get(PENDING_TX_KEY) || "null");
    if (!p?.id || Date.now() - p.at > 24 * 60 * 60 * 1000) return null;
    return p.id;
  } catch (e) { return null; }
}

/* ============ Установка приложения ============ */
// Chrome/Edge/Samsung Internet на Android и компьютере присылают beforeinstallprompt — его
// нужно перехватить как можно раньше (этот модуль подключается в main.jsx до всего остального).
let deferredPrompt = null;
let installed = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; notify(); });
  window.addEventListener("appinstalled", () => { installed = true; deferredPrompt = null; notify(); });
}

// До первого кадра в браузере возвращает нейтральные значения — такие же, как при отрисовке
// лендинга на сервере, чтобы готовый HTML совпал и React «оживил» страницу без перерисовки.
// Сразу после этого (ещё до показа кадра) подставляются настоящие значения устройства.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
export function useInstall() {
  const [, force] = useState(0);
  const [mounted, setMounted] = useState(false);
  useIsoLayoutEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const fn = () => force((x) => x + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  const standalone = mounted && isStandaloneDisplay();
  return {
    standalone,
    installed: mounted && (installed || standalone || inNativeApp()),
    canPrompt: mounted && !!deferredPrompt && !standalone,
    ios: mounted && isIOS(),
    android: mounted && isAndroid(),
    windows: mounted && isWindows(),
    inApp: mounted && isInAppBrowser(),
    async prompt() {
      if (!deferredPrompt) return "unavailable";
      const e = deferredPrompt;
      deferredPrompt = null;
      notify();
      try {
        await e.prompt();
        const choice = await e.userChoice;
        return choice?.outcome || "dismissed";
      } catch (err) { return "dismissed"; }
    },
  };
}

/* ============ Сервис-воркер ============ */
// На сайте и в приложениях (они открывают тот же сайт — с воркером RITM запускается и без интернета).
// Внутри Telegram кеширование не нужно и может мешать обновлениям. В приложении для iPhone
// воркеры не поддерживаются — регистрация просто не удастся, это не ошибка.
export function registerServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  if (inTelegram()) return;
  if (location.hostname === "localhost" && !import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => { /* без офлайна — сайт всё равно работает */ });
  });
}
