// Приложение для Android файлом прямо в чат с ботом.
//
// Скачивание APK с сайта ломается в трёх местах: встроенный браузер Telegram (Mini App) не умеет
// сохранять файлы, браузер ругается на «опасный файл», а если у домена слетели DNS — вместо файла
// ошибка сертификата. Файл в чате Telegram обходит всё это: нажал — скачался — «Установить».
//
// Первый раз файл загружается в Telegram (≈6 МБ, пара секунд), дальше бот пересылает его по
// file_id мгновенно. Новый APK на сайте (другой ETag/размер) — загрузится заново сам.
import { getStore } from "@netlify/blobs";
import { botToken } from "./telegram-auth.mjs";
import { tg } from "./telegram-bot.mjs";

const store = () => globalThis.__ritmAuthStore || getStore({ name: "ritm-auth", consistency: "strong" });
export const APK_PATH = "/downloads/RITM-Android.apk";
const FILE_NAME = "RITM-Android.apk";

export const APK_CAPTION = [
  "📲 <b>RITM для Android</b>",
  "",
  "1. Нажми на файл — он скачается.",
  "2. Открой его и нажми «Установить». Если телефон спросит — разреши установку из Telegram: так Android встречает любые приложения не из Google Play.",
  "3. Запусти RITM и войди через Telegram — аккаунт, Pro и данные те же.",
].join("\n");

// Не чаще раза в 20 секунд на человека — от двойных нажатий и повторов Telegram
async function tooSoon(chatId) {
  const key = `apk-sent:${chatId}`;
  const last = await store().get(key, { type: "json" }).catch(() => null);
  if (last?.at && Date.now() - last.at < 20000) return true;
  await store().setJSON(key, { at: Date.now() }).catch(() => {});
  return false;
}

// fileBase — откуда сервер скачивает APK (лучше постоянный адрес netlify.app)
export async function sendApk(chatId, { fileBase, replyMarkup, skipThrottle = false } = {}) {
  if (!skipThrottle && (await tooSoon(chatId))) return { ok: true, throttled: true };
  const url = `${String(fileBase || "").replace(/\/+$/, "")}${APK_PATH}`;
  const extra = { caption: APK_CAPTION, parse_mode: "HTML", ...(replyMarkup ? { reply_markup: replyMarkup } : {}) };
  tg("sendChatAction", { chat_id: chatId, action: "upload_document" }).catch(() => {});

  const head = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) }).catch(() => null);
  const version = head?.ok ? String(head.headers.get("etag") || head.headers.get("content-length") || "") : "";
  const cached = await store().get("apk-file", { type: "json" }).catch(() => null);
  if (cached?.fileId && (!version || cached.version === version)) {
    const r = await tg("sendDocument", { chat_id: chatId, document: cached.fileId, ...extra });
    if (r?.ok) return { ok: true, cached: true };
  }

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const type = String(res.headers.get("content-type") || "");
    if (!res.ok || /text\/html/i.test(type)) return { ok: false, error: `apk_http_${res.status}` };
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 100000) return { ok: false, error: "apk_too_small" };
    const form = new FormData();
    form.set("chat_id", String(chatId));
    for (const [k, v] of Object.entries(extra)) form.set(k, typeof v === "string" ? v : JSON.stringify(v));
    form.set("document", new Blob([buf], { type: "application/vnd.android.package-archive" }), FILE_NAME);
    const r = await fetch(`https://api.telegram.org/bot${botToken()}/sendDocument`, { method: "POST", body: form, signal: AbortSignal.timeout(25000) })
      .then((x) => x.json()).catch((e) => ({ ok: false, description: String(e?.message || e) }));
    if (!r?.ok) return { ok: false, error: r?.description || "send_failed" };
    const fileId = r.result?.document?.file_id;
    if (fileId) await store().setJSON("apk-file", { fileId, version: version || String(buf.byteLength), at: Date.now() }).catch(() => {});
    return { ok: true, uploaded: true };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}
