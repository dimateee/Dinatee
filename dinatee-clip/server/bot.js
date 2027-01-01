// Telegram-бот: открывает мини-приложение, принимает ссылки на каналы, сообщает о готовых клипах
import { createHmac, timingSafeEqual } from "node:crypto";
import { cfg } from "./config.js";
import { events } from "./jobs.js";
import { listen, tg } from "../shared/bot.js";

// Проверка подписи Telegram Mini Apps. Пускаем только людей из TELEGRAM_ALLOWED_IDS
export function checkInitData(raw, token = cfg.botToken, allowed = cfg.allowed, now = Date.now()) {
  if (!raw || !token) return null; const p = new URLSearchParams(raw), hash = p.get("hash") || ""; p.delete("hash");
  const data = [...p].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join("\n"), key = createHmac("sha256", "WebAppData").update(token).digest(), calc = createHmac("sha256", key).update(data).digest(), got = Buffer.from(hash, "hex");
  if (got.length !== calc.length || !timingSafeEqual(got, calc) || now / 1000 - Number(p.get("auth_date")) > 86400) return null;
  let u; try { u = JSON.parse(p.get("user")); } catch { return null; } return allowed.includes(String(u?.id)) ? u : null;
}
export function startBot(addChannel) {
  if (!cfg.botToken) return; const open = cfg.publicUrl.startsWith("https://") ? { reply_markup: { inline_keyboard: [[{ text: "Открыть приложение", web_app: { url: cfg.publicUrl } }]] } } : {};
  events.notify = (text) => cfg.allowed.forEach((id) => tg(cfg.botToken, "sendMessage", { chat_id: id, text, ...open }).catch(() => {}));
  listen({ token: cfg.botToken, allowed: cfg.allowed, open, addChannel, log: (t) => console.error("[бот]", t), stranger: (id) => `Доступа пока нет. Твой ID: ${id}. Впиши его в TELEGRAM_ALLOWED_IDS на сервере и перезапусти приложение.` });
}
