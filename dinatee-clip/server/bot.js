// Telegram-бот: открывает мини-приложение, принимает ссылки на каналы, сообщает о готовых клипах
import { createHmac, timingSafeEqual } from "node:crypto";
import { cfg } from "./config.js";
import { events } from "./jobs.js";

// Проверка подписи Telegram Mini Apps. Пускаем только людей из TELEGRAM_ALLOWED_IDS
export function checkInitData(raw, token = cfg.botToken, allowed = cfg.allowed, now = Date.now()) {
  if (!raw || !token) return null; const p = new URLSearchParams(raw), hash = p.get("hash") || ""; p.delete("hash");
  const data = [...p].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join("\n"), key = createHmac("sha256", "WebAppData").update(token).digest(), calc = createHmac("sha256", key).update(data).digest(), got = Buffer.from(hash, "hex");
  if (got.length !== calc.length || !timingSafeEqual(got, calc) || now / 1000 - Number(p.get("auth_date")) > 86400) return null;
  let u; try { u = JSON.parse(p.get("user")); } catch { return null; } return allowed.includes(String(u?.id)) ? u : null;
}
const tg = async (method, body) => (await fetch(`https://api.telegram.org/bot${cfg.botToken}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(65000) })).json();
export function startBot(addChannel) {
  if (!cfg.botToken) return; const open = cfg.publicUrl.startsWith("https://") ? { reply_markup: { inline_keyboard: [[{ text: "Открыть приложение", web_app: { url: cfg.publicUrl } }]] } } : {};
  events.notify = (text) => cfg.allowed.forEach((id) => tg("sendMessage", { chat_id: id, text, ...open }).catch(() => {}));
  (async () => { let offset = 0; for (;;) { try { const r = await tg("getUpdates", { offset, timeout: 50, allowed_updates: ["message"] }); if (!r.ok) { console.error("[бот]", r.description); await new Promise((s) => setTimeout(s, 30000)); continue; } for (const u of r.result) { offset = u.update_id + 1; const m = u.message; if (!m?.text || m.chat.type !== "private") continue; const say = (text) => tg("sendMessage", { chat_id: m.chat.id, text, ...open });
    if (!cfg.allowed.includes(String(m.from.id))) { await tg("sendMessage", { chat_id: m.chat.id, text: `Доступа пока нет. Твой ID: ${m.from.id}. Впиши его в TELEGRAM_ALLOWED_IDS на сервере и перезапусти приложение.` }); continue; }
    if (/^\/start/.test(m.text)) await say("Пришли ссылку на канал Twitch, YouTube или Kick, и я добавлю его. Остальное в приложении."); else try { const c = await addChannel(m.text); await say(`Канал ${c.name} добавлен. Режу его последнее видео, клипы появятся в приложении.`); } catch (e) { await say(e.message); } } } catch { await new Promise((s) => setTimeout(s, 5000)); } } })();
}
