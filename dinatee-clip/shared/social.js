// Публикация через официальные API площадок. Код общий, разница между сервером и браузером лежит в env:
// fetch — чем ходить в сеть, app(площадка) — ключи приложения, cb(площадка) — адрес возврата после входа,
// secret(аккаунт) и keep(аккаунт, токены) — где лежат токены, file(клип) — сам ролик,
// link(клип, часы) — временная ссылка на ролик (в браузере её нет), bot() — токен общего бота
// Подпись к ролику: текст поста и хэштеги
export const text = (clip) => { const tags = (clip.tags || []).map((t) => "#" + t).join(" "); return [clip.caption || clip.title, tags].filter(Boolean).join("\n\n"); };
// Площадки, куда можно выкладывать руками: без ключей, сервис только готовит клип и зовёт вовремя
export const HAND = { tiktok: "https://www.tiktok.com/tiktokstudio/upload", youtube: "https://www.youtube.com/upload", instagram: "https://www.instagram.com/" };
// Ник из ссылки или с собачкой
export const nickOf = (x) => String(x || "").trim().replace(/^(https?:\/\/)?(www\.|m\.)?(tiktok|youtube|instagram)\.com\//i, "").replace(/^@/, "").split(/[/?#\s]/)[0].slice(0, 60);
export function social(env) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function call(url, init = {}, name = "Площадка") {
    let r; try { r = await env.fetch(url, { signal: AbortSignal.timeout(600000), ...init }); } catch { throw new Error(`${name}: нет связи${env.hint || ""}`); }
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch {}
    const e = j.error, bad = !r.ok || (e && typeof e === "object" && e.code && e.code !== "ok"); if (bad) throw Object.assign(new Error(`${name}: ${(e?.message || j.error_description || j.error_message || j.description || (typeof e === "string" ? e : "") || t || r.status).toString().slice(0, 250)}`), { code: e?.code });
    return { j, r };
  }
  const form = (o) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o) });
  const body = (o, token) => ({ method: "POST", headers: { "content-type": "application/json; charset=UTF-8", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(o) });
  const auth = (t) => ({ headers: { authorization: `Bearer ${t}` } });
  const exp = (s) => Date.now() + (Number(s) || 3600) * 1000;

  /* ---------- Вход через OAuth ---------- */
  const OAUTH = {
    youtube: {
      url: (s) => "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: env.app("youtube").id, redirect_uri: env.cb("youtube"), response_type: "code", scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly", access_type: "offline", prompt: "consent", state: s }),
      async finish(code) { const { j } = await call("https://oauth2.googleapis.com/token", form({ code, client_id: env.app("youtube").id, client_secret: env.app("youtube").secret, redirect_uri: env.cb("youtube"), grant_type: "authorization_code" }), "Google"); const { j: me } = await call("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", auth(j.access_token), "YouTube"); const c = me.items?.[0]; if (!c) throw new Error("В этом аккаунте Google нет канала YouTube"); return { ext: c.id, handle: c.snippet.customUrl || c.snippet.title, secret: { access: j.access_token, refresh: j.refresh_token, exp: exp(j.expires_in) } }; },
      async refresh(s) { const { j } = await call("https://oauth2.googleapis.com/token", form({ client_id: env.app("youtube").id, client_secret: env.app("youtube").secret, refresh_token: s.refresh, grant_type: "refresh_token" }), "Google"); return { ...s, access: j.access_token, exp: exp(j.expires_in) }; },
    },
    tiktok: {
      url: (s) => "https://www.tiktok.com/v2/auth/authorize/?" + new URLSearchParams({ client_key: env.app("tiktok").id, scope: "user.info.basic,video.publish", response_type: "code", redirect_uri: env.cb("tiktok"), state: s }),
      async finish(code) { const { j } = await call("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: env.app("tiktok").id, client_secret: env.app("tiktok").secret, code, grant_type: "authorization_code", redirect_uri: env.cb("tiktok") }), "TikTok"); const { j: me } = await call("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", auth(j.access_token), "TikTok"); return { ext: j.open_id, handle: me.data?.user?.display_name || "TikTok", secret: { access: j.access_token, refresh: j.refresh_token, exp: exp(j.expires_in) } }; },
      async refresh(s) { const { j } = await call("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: env.app("tiktok").id, client_secret: env.app("tiktok").secret, grant_type: "refresh_token", refresh_token: s.refresh }), "TikTok"); return { access: j.access_token, refresh: j.refresh_token || s.refresh, exp: exp(j.expires_in) }; },
    },
    instagram: {
      url: (s) => "https://www.instagram.com/oauth/authorize?" + new URLSearchParams({ client_id: env.app("instagram").id, redirect_uri: env.cb("instagram"), response_type: "code", scope: "instagram_business_basic,instagram_business_content_publish", state: s }),
      async finish(code) { const { j } = await call("https://api.instagram.com/oauth/access_token", form({ client_id: env.app("instagram").id, client_secret: env.app("instagram").secret, grant_type: "authorization_code", redirect_uri: env.cb("instagram"), code }), "Instagram"); const short = j.access_token || j.data?.[0]?.access_token; const { j: l } = await call("https://graph.instagram.com/access_token?" + new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: env.app("instagram").secret, access_token: short }), {}, "Instagram"); const { j: me } = await call("https://graph.instagram.com/v23.0/me?" + new URLSearchParams({ fields: "user_id,username", access_token: l.access_token }), {}, "Instagram"); return { ext: String(me.user_id), handle: "@" + me.username, secret: { access: l.access_token, exp: exp(l.expires_in) } }; },
      async refresh(s) { const { j } = await call("https://graph.instagram.com/refresh_access_token?" + new URLSearchParams({ grant_type: "ig_refresh_token", access_token: s.access }), {}, "Instagram"); return { access: j.access_token, exp: exp(j.expires_in) }; },
    },
  };
  async function token(acc) {
    let s = env.secret(acc); const early = acc.platform === "instagram" ? 7 * 864e5 : 3e5; if (s.exp && s.exp - early < Date.now()) { s = await OAUTH[acc.platform].refresh(s).catch((e) => { if (s.exp > Date.now()) return s; throw new Error(`Нужно подключить аккаунт заново. ${e.message}`); }); await env.keep(acc, s); } return s.access;
  }

  /* ---------- Сами площадки ---------- */
  const SEND = {
    async youtube(acc, clip) {
      const t = await token(acc), file = await env.file(clip), size = file.size, title = (clip.title || String(clip.caption || "").split("\n")[0].trim() || "Клип").replace(/[<>]/g, "").slice(0, 92) + " #shorts";
      const { r } = await call("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(size) }, body: JSON.stringify({ snippet: { title, description: text(clip).replace(/[<>]/g, ""), tags: clip.tags || [], categoryId: "20" }, status: { privacyStatus: acc.privacy || "public", selfDeclaredMadeForKids: false } }) }, "YouTube");
      const { j } = await call(r.headers.get("location"), { method: "PUT", headers: { "content-type": "video/mp4" }, body: file }, "YouTube"); return { ext: j.id, url: `https://youtube.com/shorts/${j.id}` };
    },
    async tiktok(acc, clip) {
      const t = await token(acc), file = await env.file(clip), size = file.size, { j: info } = await call("https://open.tiktokapis.com/v2/post/publish/creator_info/query/", body({}, t), "TikTok"), opts = info.data?.privacy_level_options || []; let privacy = opts.includes(acc.privacy) ? acc.privacy : opts.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : opts[0] || "SELF_ONLY";
      const [whole, part] = env.chunks || [64e6, 32e6], chunk = size <= whole ? size : part, total = size <= whole ? 1 : Math.floor(size / chunk), start = (p) => call("https://open.tiktokapis.com/v2/post/publish/video/init/", body({ post_info: { title: text(clip).slice(0, 2200), privacy_level: p, disable_duet: !!info.data?.duet_disabled, disable_stitch: !!info.data?.stitch_disabled, disable_comment: !!info.data?.comment_disabled }, source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: total } }, t), "TikTok");
      // Непроверенному приложению TikTok разрешает только ролики «вижу только я» и только в закрытом аккаунте
      const closed = (e) => ["unaudited_client_can_only_post_to_private_accounts", "privacy_level_option_mismatch"].includes(e.code), { j } = await start(privacy).catch((e) => { if (!closed(e) || privacy === "SELF_ONLY") throw e; return start((privacy = "SELF_ONLY")); }).catch((e) => { throw closed(e) ? new Error("TikTok ещё не проверил твоё приложение и принимает ролики только в закрытый аккаунт. Включи в TikTok «Закрытый аккаунт» и нажми «Повторить»") : e; });
      for (let i = 0; i < total; i++) { const a = i * chunk, b = i === total - 1 ? size : a + chunk; await call(j.data.upload_url, { method: "PUT", headers: { "content-type": "video/mp4", "content-range": `bytes ${a}-${b - 1}/${size}` }, body: file.slice(a, b) }, "TikTok"); }
      for (let i = 0; i < 60; i++) { await wait(env.pause?.() ?? 5000); const { j: s } = await call("https://open.tiktokapis.com/v2/post/publish/status/fetch/", body({ publish_id: j.data.publish_id }, t), "TikTok"), st = s.data?.status; if (st === "PUBLISH_COMPLETE") return { ext: j.data.publish_id, note: privacy === "SELF_ONLY" ? "Видно только тебе: приложение TikTok ещё не прошло проверку" : "" }; if (st === "FAILED") throw new Error("TikTok: " + (s.data.fail_reason || "отказ")); } return { ext: j.data.publish_id, note: "TikTok ещё обрабатывает ролик" };
    },
    async instagram(acc, clip) {
      const t = await token(acc), g = "https://graph.instagram.com/v23.0", link = env.link?.(clip, 24), { j } = await call(`${g}/${acc.ext}/media`, form({ media_type: "REELS", ...(link ? { video_url: link } : { upload_type: "resumable" }), caption: text(clip).slice(0, 2200), share_to_feed: "true", access_token: t }), "Instagram");
      // Без своего сервера ссылки на ролик нет, поэтому отправляем сам файл
      if (!link) { const file = await env.file(clip); await call(j.uri || `https://rupload.facebook.com/ig-api-upload/v23.0/${j.id}`, { method: "POST", headers: { authorization: `OAuth ${t}`, offset: "0", file_size: String(file.size) }, body: file }, "Instagram"); }
      for (let i = 0; i < 60; i++) { await wait(env.pause?.() ?? 5000); const { j: s } = await call(`${g}/${j.id}?` + new URLSearchParams({ fields: "status_code,status", access_token: t }), {}, "Instagram"); if (s.status_code === "FINISHED") { const { j: p } = await call(`${g}/${acc.ext}/media_publish`, form({ creation_id: j.id, access_token: t }), "Instagram"); const { j: l } = await call(`${g}/${p.id}?` + new URLSearchParams({ fields: "permalink", access_token: t }), {}, "Instagram").catch(() => ({ j: {} })); return { ext: p.id, url: l.permalink }; } if (["ERROR", "EXPIRED"].includes(s.status_code)) throw new Error("Instagram: " + (s.status || s.status_code)); } throw new Error("Instagram слишком долго обрабатывает ролик");
    },
    async telegram(acc, clip) {
      const s = env.secret(acc), file = await env.file(clip), f = new FormData(); if (file.size > 50e6) throw new Error("Telegram: бот не может отправить файл больше 50 МБ"); f.append("chat_id", acc.ext); f.append("caption", text(clip).slice(0, 1024)); f.append("supports_streaming", "true"); f.append("width", "1080"); f.append("height", "1920"); f.append("video", file, "clip.mp4");
      const { j } = await call(`https://api.telegram.org/bot${s.token || env.bot()}/sendVideo`, { method: "POST", body: f }, "Telegram"), c = j.result.chat; return { ext: j.result.message_id, url: c?.username ? `https://t.me/${c.username}/${j.result.message_id}` : undefined };
    },
    async webhook(acc, clip) {
      const s = env.secret(acc), link = env.link?.(clip, 72), data = { event: "publish", account: acc.handle, clip: { id: clip.id, title: clip.title, caption: clip.caption, tags: clip.tags, score: clip.score, duration: clip.duration, ...(link ? { video_url: link } : {}) } };
      if (link) { const { j } = await call(s.url, body(data, s.key), "Вебхук"); return { ext: j.id, url: typeof j.url === "string" && /^https?:/.test(j.url) ? j.url : undefined }; }
      // Из браузера отправляем форму с самим файлом. Ответ без разрешения CORS странице не виден, но запрос доходит
      const f = new FormData(); f.append("data", JSON.stringify(data)); f.append("video", await env.file(clip), "clip.mp4"); if (s.key) { await call(s.url, { method: "POST", headers: { authorization: `Bearer ${s.key}` }, body: f }, "Вебхук"); return {}; }
      await env.fetch(s.url, { method: "POST", mode: "no-cors", body: f }).catch(() => { throw new Error("Вебхук: нет связи"); }); return { note: "Отправлено. Ответ сервиса браузеру не виден" };
    },
  };
  // Подключение без OAuth: канал Telegram и вебхук
  async function manual(b) {
    if (b.platform === "telegram") { const token = String(b.token || "").trim() || env.bot(); if (!/^\d+:[\w-]{30,}$/.test(token || "")) throw new Error("Нужен токен бота от @BotFather"); const { j } = await call(`https://api.telegram.org/bot${token}/getChat?chat_id=${encodeURIComponent(String(b.chat || "").trim())}`, {}, "Telegram"); return { platform: "telegram", ext: String(j.result.id), handle: j.result.username ? "@" + j.result.username : j.result.title, secret: { token } }; }
    if (b.platform === "webhook") { const u = new URL(String(b.url)); if (!/^https?:$/.test(u.protocol)) throw new Error("Нужна ссылка http"); return { platform: "webhook", ext: u.href, handle: String(b.name || u.host).slice(0, 60), secret: { url: u.href, key: b.key || "" } }; }
    if (HAND[b.platform]) { const nick = nickOf(b.name); if (!nick) throw new Error("Впиши ник аккаунта"); return { platform: b.platform, ext: "hand:" + nick.toLowerCase(), handle: "@" + nick, hand: true, secret: {} }; }
    throw new Error("Эту площадку подключают кнопкой входа");
  }
  // Пора выложить руками: ролик приходит в Telegram, оттуда его видно на телефоне. Большой ролик бот отправить не может, тогда зовём на сайт
  async function remind(acc, clip) {
    const where = { tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram" }[acc.platform], token = env.bot(); if (!token) return;
    for (const id of env.people?.() || []) {
      const file = await env.file(clip), big = file.size > 50e6; await call(`https://api.telegram.org/bot${token}/sendMessage`, body({ chat_id: id, text: `Пора выложить «${clip.title || "клип"}» в ${where}, ${acc.handle}. ${big ? "Ролик больше 50 МБ, открой его на сайте в разделе «Публикации»." : `Открой ролик ниже, нажми «Поделиться» и выбери ${where}. Текст поста под ним.`}` }), "Telegram");
      if (!big) { const f = new FormData(); f.append("chat_id", id); f.append("caption", text(clip).slice(0, 1024)); f.append("supports_streaming", "true"); f.append("width", "1080"); f.append("height", "1920"); f.append("video", file, "clip.mp4"); await call(`https://api.telegram.org/bot${token}/sendVideo`, { method: "POST", body: f }, "Telegram"); }
    }
  }
  return { OAUTH, manual, remind, send: (acc, clip) => SEND[acc.platform](acc, clip) };
}
