// Telegram-бот: принимает ссылки на каналы и сообщает о готовых клипах. Общий для сервера и браузера
export const tg = async (token, method, body, signal) => (await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(65000)]) : AbortSignal.timeout(65000) })).json();
// stranger — что ответить тому, кого нет в списке; signal останавливает бота
export async function listen({ token, allowed, open = {}, stranger, addChannel, signal, log = () => {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  let offset = 0; const off = () => signal?.aborted;
  while (!off()) {
    try {
      const r = await tg(token, "getUpdates", { offset, timeout: 50, allowed_updates: ["message"] }, signal); if (!r.ok) { log(r.description); await sleep(30000); continue; }
      for (const u of r.result) {
        offset = u.update_id + 1; const m = u.message; if (!m?.text || m.chat.type !== "private") continue; const say = (text, extra = open) => tg(token, "sendMessage", { chat_id: m.chat.id, text, ...extra });
        if (!allowed.includes(String(m.from.id))) { await say(stranger(m.from.id), {}); continue; }
        if (/^\/start/.test(m.text)) await say("Пришли ссылку на канал Twitch, YouTube или Kick, и я добавлю его. Остальное в приложении.");
        else try { const c = await addChannel(m.text); await say(`Канал ${c.name} добавлен. Режу его последнее видео, клипы появятся в приложении.`); } catch (e) { await say(e.message); }
      }
    } catch { if (!off()) await sleep(5000); }
  }
}
