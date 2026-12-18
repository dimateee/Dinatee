// Netlify: /api/send-apk — «Прислать приложение в Telegram»: бот присылает RITM-Android.apk
// файлом в личный чат с ботом. Нужна внутри Mini App: встроенный браузер Telegram не умеет
// скачивать файлы, и кнопка «Скачать для Android» там раньше просто ничего не делала или
// показывала ошибку. Вход — подпись Telegram (Mini App) или токен сессии сайта.
import { authUser } from "../lib/auth.mjs";
import { sendApk } from "../lib/apk-send.mjs";
import { workingBase, netlifyBase } from "../lib/site-url.mjs";

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export default async (req, context) => {
  const auth = authUser(req, { maxAgeSec: 7 * 24 * 60 * 60 });
  if (!auth.ok) return json({ error: auth.code }, auth.status);
  const origin = new URL(req.url).origin;
  const site = await workingBase(origin, context).catch(() => origin);
  const r = await sendApk(auth.user.id, {
    fileBase: netlifyBase(context) || site,
    replyMarkup: { inline_keyboard: [[{ text: "Не открывается? Скачать в браузере", url: `${site}/download/android` }]] },
  });
  if (r.ok) return json({ ok: true, throttled: !!r.throttled });
  // 403 от Telegram — человек ни разу не нажимал «Запустить» у бота или остановил его
  const blocked = /forbidden|chat not found|blocked/i.test(String(r.error || ""));
  return json({ ok: false, error: blocked ? "bot_blocked" : "send_failed" }, blocked ? 409 : 502);
};

export const config = { path: "/api/send-apk", method: "POST" };
