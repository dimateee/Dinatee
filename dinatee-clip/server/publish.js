// Публикация через официальные API площадок
import { createHmac, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import { Accounts, seal, unseal } from "./db.js";
import { at, cfg } from "./config.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(url, init = {}, name = "Площадка") {
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(600000), ...init }); } catch { throw new Error(`${name}: нет связи`); }
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch {}
  const e = j.error, bad = !r.ok || (e && typeof e === "object" && e.code && e.code !== "ok"); if (bad) throw new Error(`${name}: ${(e?.message || j.error_description || j.error_message || j.description || (typeof e === "string" ? e : "") || t || r.status).toString().slice(0, 250)}`);
  return { j, r };
}
const form = (o) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o) });
const body = (o, token) => ({ method: "POST", headers: { "content-type": "application/json; charset=UTF-8", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(o) });
const auth = (t) => ({ headers: { authorization: `Bearer ${t}` } });
const exp = (s) => Date.now() + (Number(s) || 3600) * 1000;
const cb = (p) => `${cfg.publicUrl}/api/oauth/${p}/callback`;

/* ---------- Ссылка на файл для площадок, которые скачивают видео сами ---------- */
const sig = (id, until) => createHmac("sha256", cfg.secret).update(`clip:${id}:${until}`).digest("base64url").slice(0, 32);
export const signedUrl = (id, hours = 24) => { if (!cfg.publicUrl) throw new Error("В .env не указан PUBLIC_URL: площадка не сможет скачать ролик"); const u = Date.now() + hours * 36e5; return `${cfg.publicUrl}/s/${id}/${u}/${sig(id, u)}.mp4`; };
export const checkSigned = (id, until, s) => { const a = Buffer.from(sig(id, until)), b = Buffer.from(String(s)); return +until > Date.now() && a.length === b.length && timingSafeEqual(a, b); };

/* ---------- Вход через OAuth ---------- */
export const OAUTH = {
  youtube: {
    url: (s) => "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: cfg.oauth.youtube.id, redirect_uri: cb("youtube"), response_type: "code", scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly", access_type: "offline", prompt: "consent", state: s }),
    async finish(code) { const { j } = await call("https://oauth2.googleapis.com/token", form({ code, client_id: cfg.oauth.youtube.id, client_secret: cfg.oauth.youtube.secret, redirect_uri: cb("youtube"), grant_type: "authorization_code" }), "Google"); const { j: me } = await call("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", auth(j.access_token), "YouTube"); const c = me.items?.[0]; if (!c) throw new Error("В этом аккаунте Google нет канала YouTube"); return { ext: c.id, handle: c.snippet.customUrl || c.snippet.title, secret: { access: j.access_token, refresh: j.refresh_token, exp: exp(j.expires_in) } }; },
    async refresh(s) { const { j } = await call("https://oauth2.googleapis.com/token", form({ client_id: cfg.oauth.youtube.id, client_secret: cfg.oauth.youtube.secret, refresh_token: s.refresh, grant_type: "refresh_token" }), "Google"); return { ...s, access: j.access_token, exp: exp(j.expires_in) }; },
  },
  tiktok: {
    url: (s) => "https://www.tiktok.com/v2/auth/authorize/?" + new URLSearchParams({ client_key: cfg.oauth.tiktok.id, scope: "user.info.basic,video.publish", response_type: "code", redirect_uri: cb("tiktok"), state: s }),
    async finish(code) { const { j } = await call("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: cfg.oauth.tiktok.id, client_secret: cfg.oauth.tiktok.secret, code, grant_type: "authorization_code", redirect_uri: cb("tiktok") }), "TikTok"); const { j: me } = await call("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", auth(j.access_token), "TikTok"); return { ext: j.open_id, handle: me.data?.user?.display_name || "TikTok", secret: { access: j.access_token, refresh: j.refresh_token, exp: exp(j.expires_in) } }; },
    async refresh(s) { const { j } = await call("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: cfg.oauth.tiktok.id, client_secret: cfg.oauth.tiktok.secret, grant_type: "refresh_token", refresh_token: s.refresh }), "TikTok"); return { access: j.access_token, refresh: j.refresh_token || s.refresh, exp: exp(j.expires_in) }; },
  },
  instagram: {
    url: (s) => "https://www.instagram.com/oauth/authorize?" + new URLSearchParams({ client_id: cfg.oauth.instagram.id, redirect_uri: cb("instagram"), response_type: "code", scope: "instagram_business_basic,instagram_business_content_publish", state: s }),
    async finish(code) { const { j } = await call("https://api.instagram.com/oauth/access_token", form({ client_id: cfg.oauth.instagram.id, client_secret: cfg.oauth.instagram.secret, grant_type: "authorization_code", redirect_uri: cb("instagram"), code }), "Instagram"); const short = j.access_token || j.data?.[0]?.access_token; const { j: l } = await call("https://graph.instagram.com/access_token?" + new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: cfg.oauth.instagram.secret, access_token: short }), {}, "Instagram"); const { j: me } = await call("https://graph.instagram.com/v23.0/me?" + new URLSearchParams({ fields: "user_id,username", access_token: l.access_token }), {}, "Instagram"); return { ext: String(me.user_id), handle: "@" + me.username, secret: { access: l.access_token, exp: exp(l.expires_in) } }; },
    async refresh(s) { const { j } = await call("https://graph.instagram.com/refresh_access_token?" + new URLSearchParams({ grant_type: "ig_refresh_token", access_token: s.access }), {}, "Instagram"); return { access: j.access_token, exp: exp(j.expires_in) }; },
  },
};
async function token(acc) {
  let s = unseal(acc.secret); const early = acc.platform === "instagram" ? 7 * 864e5 : 3e5; if (s.exp && s.exp - early < Date.now()) { s = await OAUTH[acc.platform].refresh(s).catch((e) => { if (s.exp > Date.now()) return s; throw new Error(`Нужно подключить аккаунт заново. ${e.message}`); }); Accounts.set(acc.id, { secret: seal(s) }); } return s.access;
}

/* ---------- Сами площадки ---------- */
const text = (clip) => { const tags = (clip.tags || []).map((t) => "#" + t).join(" "); return [clip.caption || clip.title, tags].filter(Boolean).join("\n\n"); };
const SEND = {
  async youtube(acc, clip, file) {
    const t = await token(acc), size = fs.statSync(file).size, title = (clip.title || "Клип").replace(/[<>]/g, "").slice(0, 92) + " #shorts";
    const { r } = await call("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(size) }, body: JSON.stringify({ snippet: { title, description: text(clip).replace(/[<>]/g, ""), tags: clip.tags || [], categoryId: "20" }, status: { privacyStatus: acc.privacy || "public", selfDeclaredMadeForKids: false } }) }, "YouTube");
    const { j } = await call(r.headers.get("location"), { method: "PUT", headers: { "content-type": "video/mp4" }, body: await fs.openAsBlob(file) }, "YouTube"); return { ext: j.id, url: `https://youtube.com/shorts/${j.id}` };
  },
  async tiktok(acc, clip, file) {
    const t = await token(acc), size = fs.statSync(file).size, { j: info } = await call("https://open.tiktokapis.com/v2/post/publish/creator_info/query/", body({}, t), "TikTok"), opts = info.data?.privacy_level_options || [], privacy = opts.includes(acc.privacy) ? acc.privacy : opts.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : opts[0] || "SELF_ONLY";
    const chunk = size <= 64e6 ? size : 32e6, total = size <= 64e6 ? 1 : Math.floor(size / chunk), start = (p) => call("https://open.tiktokapis.com/v2/post/publish/video/init/", body({ post_info: { title: text(clip).slice(0, 2200), privacy_level: p, disable_duet: !!info.data?.duet_disabled, disable_stitch: !!info.data?.stitch_disabled, disable_comment: !!info.data?.comment_disabled }, source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: total } }, t), "TikTok");
    const { j } = await start(privacy), blob = await fs.openAsBlob(file); for (let i = 0; i < total; i++) { const a = i * chunk, b = i === total - 1 ? size : a + chunk; await call(j.data.upload_url, { method: "PUT", headers: { "content-type": "video/mp4", "content-range": `bytes ${a}-${b - 1}/${size}` }, body: blob.slice(a, b) }, "TikTok"); }
    for (let i = 0; i < 60; i++) { await wait(pause); const { j: s } = await call("https://open.tiktokapis.com/v2/post/publish/status/fetch/", body({ publish_id: j.data.publish_id }, t), "TikTok"), st = s.data?.status; if (st === "PUBLISH_COMPLETE") return { ext: j.data.publish_id, note: privacy === "SELF_ONLY" ? "Видно только тебе: приложение TikTok ещё не прошло проверку" : "" }; if (st === "FAILED") throw new Error("TikTok: " + (s.data.fail_reason || "отказ")); } return { ext: j.data.publish_id, note: "TikTok ещё обрабатывает ролик" };
  },
  async instagram(acc, clip) {
    const t = await token(acc), g = "https://graph.instagram.com/v23.0", { j } = await call(`${g}/${acc.ext}/media`, form({ media_type: "REELS", video_url: signedUrl(clip.id), caption: text(clip).slice(0, 2200), share_to_feed: "true", access_token: t }), "Instagram");
    for (let i = 0; i < 60; i++) { await wait(pause); const { j: s } = await call(`${g}/${j.id}?` + new URLSearchParams({ fields: "status_code,status", access_token: t }), {}, "Instagram"); if (s.status_code === "FINISHED") { const { j: p } = await call(`${g}/${acc.ext}/media_publish`, form({ creation_id: j.id, access_token: t }), "Instagram"); const { j: l } = await call(`${g}/${p.id}?` + new URLSearchParams({ fields: "permalink", access_token: t }), {}, "Instagram").catch(() => ({ j: {} })); return { ext: p.id, url: l.permalink }; } if (["ERROR", "EXPIRED"].includes(s.status_code)) throw new Error("Instagram: " + (s.status || s.status_code)); } throw new Error("Instagram слишком долго обрабатывает ролик");
  },
  async telegram(acc, clip, file) {
    const s = unseal(acc.secret), f = new FormData(); if (fs.statSync(file).size > 50e6) throw new Error("Telegram: бот не может отправить файл больше 50 МБ"); f.append("chat_id", acc.ext); f.append("caption", text(clip).slice(0, 1024)); f.append("supports_streaming", "true"); f.append("width", "1080"); f.append("height", "1920"); f.append("video", await fs.openAsBlob(file), "clip.mp4");
    const { j } = await call(`https://api.telegram.org/bot${s.token || cfg.botToken}/sendVideo`, { method: "POST", body: f }, "Telegram"), c = j.result.chat; return { ext: j.result.message_id, url: c?.username ? `https://t.me/${c.username}/${j.result.message_id}` : undefined };
  },
  async webhook(acc, clip) { const s = unseal(acc.secret); const { j } = await call(s.url, body({ event: "publish", account: acc.handle, clip: { id: clip.id, title: clip.title, caption: clip.caption, tags: clip.tags, score: clip.score, duration: clip.duration, video_url: signedUrl(clip.id, 72) } }, s.key), "Вебхук"); return { ext: j.id, url: typeof j.url === "string" && /^https?:/.test(j.url) ? j.url : undefined }; },
};
let pause = 5000; export const setPollDelay = (ms) => (pause = ms);
export const publish = (acc, clip) => { const file = at("clips", `${clip.id}.mp4`); if (!fs.existsSync(file)) throw new Error("Файл клипа уже удалён"); return SEND[acc.platform](acc, clip, file); };
// Подключение без OAuth: канал Telegram и вебхук
export async function connectManual(b) {
  if (b.platform === "telegram") { const token = String(b.token || "").trim() || cfg.botToken; if (!/^\d+:[\w-]{30,}$/.test(token)) throw new Error("Нужен токен бота от @BotFather"); const { j } = await call(`https://api.telegram.org/bot${token}/getChat?chat_id=${encodeURIComponent(String(b.chat || "").trim())}`, {}, "Telegram"); return { platform: "telegram", ext: String(j.result.id), handle: j.result.username ? "@" + j.result.username : j.result.title, secret: seal({ token }) }; }
  if (b.platform === "webhook") { const u = new URL(String(b.url)); if (!/^https?:$/.test(u.protocol)) throw new Error("Нужна ссылка http"); return { platform: "webhook", ext: u.href, handle: String(b.name || u.host).slice(0, 60), secret: seal({ url: u.href, key: b.key || "" }) }; }
  throw new Error("Эту площадку подключают кнопкой входа");
}
