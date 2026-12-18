// Какой адрес сайта давать людям в кнопках бота, и куда Telegram должен слать сообщения боту.
//
// Свой домен (ritmru.ru) — это отдельная точка отказа: если у регистратора слетели DNS-записи
// (домен смотрит на сервер-заглушку регистратора с самоподписанным сертификатом), то:
//   - Telegram не может доставить боту ни одно сообщение — бот «молчит» на /start;
//   - кнопки «Открыть RITM» и «Скачать для Android» ведут на страницу с ошибкой сертификата.
// При этом сам сайт на Netlify жив и доступен по адресу <имя-проекта>.netlify.app.
//
// Поэтому:
//   - вебхук бота всегда ставится на адрес netlify.app — он не зависит от DNS и сертификата домена;
//   - для кнопок берём свой домен, только если он правда открывает этот сайт (проверка /api/ping),
//     иначе — запасной адрес netlify.app. Результат проверки живёт 10 минут; планировщик напоминаний
//     обновляет его раз в 5 минут, так что сам бот почти никогда не ждёт проверки.
import { getStore } from "@netlify/blobs";
import { env } from "./telegram-auth.mjs";

const store = () => globalThis.__ritmAuthStore || getStore({ name: "ritm-auth", consistency: "strong" });
const TTL = 10 * 60 * 1000;
const KEY = "site-health";
let mem = null; // { preferred, ok, at } — в пределах одного запуска функции

export const trimBase = (u) => String(u || "").trim().replace(/\/+$/, "");
const originOf = (u) => { try { return new URL(u).origin; } catch (e) { return ""; } };
export const isPreviewHost = (url) => { try { return new URL(url).hostname.includes("--"); } catch (e) { return true; } };

// Постоянный адрес проекта на Netlify: context.site.name — это и есть поддомен netlify.app
export function netlifyBase(context) {
  const fixed = trimBase(env("NETLIFY_BASE_URL"));
  if (fixed) return fixed;
  const name = String(context?.site?.name || env("SITE_NAME") || "").trim();
  return /^[a-z0-9-]+$/i.test(name) ? `https://${name.toLowerCase()}.netlify.app` : "";
}

// Адрес, который хотим показывать людям: SITE_URL, иначе основной адрес проекта в Netlify
// (свой домен, если он подключён), иначе адрес, с которого пришёл запрос
export function preferredBase(origin, context) {
  return originOf(trimBase(env("SITE_URL"))) || originOf(context?.site?.url) || originOf(origin) || "";
}

// Свой домен открывает именно этот сайт? /api/ping отвечает { app: "ritm", site: <id проекта> }.
// Страница-заглушка регистратора, чужой проект или ошибка сертификата — «нет».
export async function probeSite(base, siteId) {
  try {
    const r = await fetch(`${base}/api/ping`, { signal: AbortSignal.timeout(3500), headers: { "cache-control": "no-cache" } });
    if (!r.ok) return false;
    const d = await r.json().catch(() => null);
    return d?.app === "ritm" && (!siteId || !d.site || d.site === siteId);
  } catch (e) {
    return false;
  }
}

// Рабочий адрес сайта для ссылок: свой домен, если работает, иначе netlify.app
export async function workingBase(origin, context, { refresh = false } = {}) {
  const preferred = preferredBase(origin, context);
  const fallback = netlifyBase(context) || originOf(origin);
  if (!preferred) return fallback;
  if (!fallback || preferred === fallback || !/^https:\/\//.test(preferred)) return preferred;

  const now = Date.now();
  const fresh = (x) => x && x.preferred === preferred && now - x.at < TTL;
  if (!refresh && fresh(mem)) return mem.ok ? preferred : fallback;
  if (!refresh) {
    const saved = await store().get(KEY, { type: "json" }).catch(() => null);
    if (fresh(saved)) { mem = saved; return saved.ok ? preferred : fallback; }
  }
  const ok = await probeSite(preferred, context?.site?.id);
  const prev = mem || (await store().get(KEY, { type: "json" }).catch(() => null));
  mem = { preferred, ok, at: now };
  await store().setJSON(KEY, mem).catch(() => {});
  if (!ok && prev?.ok !== false) console.warn(`site-url: ${preferred} не открывает этот сайт (DNS или сертификат) — в кнопках бота временно ${fallback}`);
  return ok ? preferred : fallback;
}

// Адрес Mini App: путь берём из WEB_APP_URL (по умолчанию /app), а адрес сайта — всегда рабочий.
// Раньше WEB_APP_URL мог указывать на старый проект или на домен с отвалившимся DNS — тогда
// «Открыть RITM» вёл в никуда, а напоминания записывались в хранилище старого сайта.
export function appUrlFor(base) {
  const custom = String(env("WEB_APP_URL") || "").trim();
  let path = "/app";
  if (custom) {
    try { const u = new URL(custom); path = `${u.pathname.replace(/\/+$/, "") || "/"}${u.search}`; } catch (e) { /* неверный адрес — /app */ }
  }
  return `${trimBase(base)}${path === "/" ? "/" : path}`;
}
