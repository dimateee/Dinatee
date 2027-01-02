// Версия для Netlify: плейлисты, посредник и публикация из браузера
import test from "node:test";
import assert from "node:assert/strict";
import { best, parseMaster, parseMedia } from "../shared/hls.js";
import { isViewerClip, parseChannel } from "../shared/links.js";
import { social } from "../shared/social.js";
import relay from "../netlify/edge-functions/relay.js";

test("плейлист качеств: звук отдельно, картинка не выше 1080p", () => {
  const m = parseMaster(`#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=9000000,RESOLUTION=2560x1440,CODECS="hev1,mp4a",VIDEO="1440p60",FRAME-RATE=60\nhttps://a.b/1440/i.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=6000000,CODECS="avc1.64002A,mp4a.40.2",RESOLUTION=1920x1080,VIDEO="chunked"\nchunked/i.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=160000,CODECS="mp4a.40.2",VIDEO="audio_only"\naudio/i.m3u8`, "https://a.b/x/m.m3u8");
  assert.deepEqual(m.video.map((v) => v.height), [1440, 1080]); assert.equal(best(m.video).url, "https://a.b/x/chunked/i.m3u8"); assert.equal(m.audio.url, "https://a.b/x/audio/i.m3u8"); assert.equal(best(m.video, 720).height, 1080, "если подходящего нет, берём самое маленькое");
});
test("плейлист записи: время, заголовок файла, реклама и конец", () => {
  const l = parseMedia(`#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:7\n#EXT-X-MAP:URI="init-0.mp4"\n#EXTINF:10.000,\n0.mp4\n#EXTINF:4.5,Amazon|12\n1.mp4\n#EXT-X-DISCONTINUITY\n#EXTINF:2.0,live\n2.mp4\n#EXT-X-ENDLIST`, "https://a.b/v/i.m3u8");
  assert.deepEqual(l.segs.map((s) => [s.n, s.from, s.ad, s.jump]), [[7, 0, false, false], [8, 10, true, false], [9, 14.5, false, true]]); assert.equal(l.segs[2].init, "https://a.b/v/init-0.mp4"); assert.equal(l.duration, 16.5); assert.ok(l.ended);
});
test("плейлист: несколько кусков в одном файле берём по байтам", () => { const l = parseMedia("#EXTM3U\n#EXTINF:2,\n#EXT-X-BYTERANGE:100@0\na.ts\n#EXTINF:2,\n#EXT-X-BYTERANGE:50\na.ts\n#EXTINF:2,\nb.ts", "https://a.b/i.m3u8"); assert.deepEqual(l.segs.map((s) => s.range), [[0, 99], [100, 149], null]); });
test("ссылки Kick: клип не путаем с каналом", () => { assert.equal(parseChannel("kick.com/xqc/clips/clip_1").kind, "video"); assert.equal(parseChannel("kick.com/xqc").kind, "channel"); assert.ok(isViewerClip("https://kick.com/xqc/clips/clip_1") && isViewerClip("https://www.twitch.tv/a/clip/B") && !isViewerClip("https://www.twitch.tv/videos/1")); });

const real = globalThis.fetch, ask = (u, init = {}, site = "same-origin") => relay(new Request("https://me.netlify.app/relay?u=" + encodeURIComponent(u), { ...init, headers: { "sec-fetch-site": site, ...init.headers } }));
test("посредник: только свой сайт и только нужные адреса", async () => {
  let went = 0; globalThis.fetch = async () => (went++, new Response("x"));
  try {
    assert.equal((await ask("https://usher.ttvnw.net/vod/1.m3u8", {}, "cross-site")).status, 403); assert.equal((await relay(new Request("https://me.netlify.app/relay?u=https://usher.ttvnw.net/vod/1.m3u8"))).status, 403);
    for (const u of ["https://example.com/", "http://usher.ttvnw.net/vod/1.m3u8", "https://usher.ttvnw.net:8443/vod/1.m3u8", "https://a@usher.ttvnw.net/vod/1.m3u8", "https://usher.ttvnw.net.evil.com/vod/1.m3u8", "https://x.cloudfront.net/index.html", "https://kick.com/login", "https://169.254.169.254/latest", "https://evilttvnw.net/a.ts", "file:///etc/passwd"]) assert.equal((await ask(u)).status, 403, u);
    assert.equal((await ask("не адрес")).status, 400); assert.equal((await ask("https://usher.ttvnw.net/vod/1.m3u8", { method: "POST", body: "x" })).status, 403, "запись в Twitch не нужна"); assert.equal(went, 0, "запрещённые запросы наружу не ушли");
  } finally { globalThis.fetch = real; }
});
test("посредник: передаёт кусок, не пускает чужие заголовки и страницы", async () => {
  const log = []; globalThis.fetch = async (u, i) => { log.push([String(u), i]); return String(u).includes("graph") ? new Response("<script>1</script>", { headers: { "content-type": "text/html" } }) : String(u).includes("moved") ? new Response(null, { status: 302, headers: { location: "https://evil.com" } }) : new Response("abc", { status: 206, headers: { "content-type": "video/mp4", "content-range": "bytes 0-2/9", "set-cookie": "a=1" } }); };
  try {
    const r = await ask("https://d2nvs31859zcd8.cloudfront.net/95f9_shroud_318_179/chunked/3.mp4", { headers: { range: "bytes=0-2", cookie: "s=1", "x-other": "1" } }); assert.equal(r.status, 206); assert.equal(await r.text(), "abc"); assert.equal(r.headers.get("content-range"), "bytes 0-2/9"); assert.equal(r.headers.get("set-cookie"), null); assert.equal(log[0][1].headers.get("range"), "bytes=0-2"); assert.equal(log[0][1].headers.get("cookie"), null); assert.equal(log[0][1].headers.get("x-other"), null);
    assert.match((await ask("https://graph.instagram.com/v23.0/me")).headers.get("content-type"), /text\/plain/); assert.equal((await ask("https://clips.kick.com/moved.ts")).status, 502, "переадресацию не выполняем");
    const up = await ask("https://open-upload.tiktokapis.com/video/?upload_id=1", { method: "PUT", body: "12345", headers: { "content-range": "bytes 0-4/5", "content-type": "video/mp4" } }); assert.equal(up.status, 206); const sent = log.at(-1)[1]; assert.equal(sent.body.byteLength, 5); assert.equal(sent.headers.get("content-range"), "bytes 0-4/5");
  } finally { globalThis.fetch = real; }
});

test("TikTok без проверки приложения: ролик выходит закрытым, а про открытый аккаунт сказано понятно", async () => {
  const run = async (opts, allow) => { const levels = [], J = (o, status = 200) => new Response(JSON.stringify(o), { status }), net = social({ fetch: async (u, i = {}) => { u = String(u); if (u.includes("creator_info")) return J({ data: { privacy_level_options: opts }, error: { code: "ok" } }); if (u.includes("video/init")) { const p = JSON.parse(i.body).post_info.privacy_level; levels.push(p); return allow(p) ? J({ data: { publish_id: "p", upload_url: "https://open-upload.tiktokapis.com/video/" }, error: { code: "ok" } }) : J({ error: { code: "unaudited_client_can_only_post_to_private_accounts", message: "Please review our integration guidelines" } }, 403); } if (u.includes("status/fetch")) return J({ data: { status: "PUBLISH_COMPLETE" } }); return new Response(""); }, app: () => ({ id: "ID", secret: "S" }), cb: (p) => p, secret: () => ({ access: "T" }), keep() {}, file: async () => new Blob([new Uint8Array(1000)]), pause: () => 1 }); return { levels, r: await net.send({ platform: "tiktok" }, { id: 1, title: "Тест", tags: [] }).catch((e) => e) }; };
  const a = await run(["FOLLOWER_OF_CREATOR", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"], (p) => p === "SELF_ONLY"); assert.deepEqual(a.levels, ["FOLLOWER_OF_CREATOR", "SELF_ONLY"]); assert.match(a.r.note, /только тебе/);
  const b = await run(["PUBLIC_TO_EVERYONE", "SELF_ONLY"], () => false); assert.deepEqual(b.levels, ["PUBLIC_TO_EVERYONE", "SELF_ONLY"]); assert.match(b.r.message, /Закрытый аккаунт/);
  const c = await run(["PUBLIC_TO_EVERYONE", "SELF_ONLY"], () => true); assert.deepEqual(c.levels, ["PUBLIC_TO_EVERYONE"]); assert.equal(c.r.note, "");
});

test("выкладка без ключей: ник из ссылки, ролик с текстом приходит в Telegram", async () => {
  const log = []; let size = 1000; const net = social({ fetch: async (u, i = {}) => { log.push([String(u).split("/").pop(), i.body]); return new Response(JSON.stringify({ ok: true, result: {} })); }, app: () => ({}), cb: (p) => p, secret: () => undefined, keep() {}, file: async () => new Blob([new Uint8Array(size)]), bot: () => "1:x", people: () => [7] }), clip = { id: 1, title: "Тест", caption: "Смотри", tags: ["игры"] };
  const a = await net.manual({ platform: "tiktok", name: " https://www.tiktok.com/@my.clips?lang=ru " }); assert.equal(a.handle, "@my.clips"); assert.equal(a.hand, true); assert.equal((await net.manual({ platform: "youtube", name: "@Канал" })).handle, "@Канал"); await assert.rejects(net.manual({ platform: "instagram", name: " @ " }), /ник/);
  await net.remind(a, clip); assert.deepEqual(log.map((x) => x[0]), ["sendMessage", "sendVideo"]); assert.match(JSON.parse(log[0][1]).text, /TikTok, @my\.clips/); assert.equal(log[1][1].get("caption"), "Смотри\n\n#игры"); log.length = 0; size = 51e6; await net.remind(a, clip); assert.deepEqual(log.map((x) => x[0]), ["sendMessage"]); assert.match(JSON.parse(log[0][1]).text, /на сайте/);
});

test("публикация из браузера: без своего сервера отправляем сам файл", async () => {
  const log = [], J = (o) => new Response(JSON.stringify(o)), size = 12e6, keys = { tt: { access: "T" }, ig: { access: "I" }, wh: { url: "https://hook.test/" }, yt: { refresh: "R", exp: 1 } };
  const net = social({ fetch: async (u, i = {}) => { u = String(u); log.push([u, i]); if (u.includes("creator_info")) return J({ data: { privacy_level_options: ["SELF_ONLY"] }, error: { code: "ok" } }); if (u.includes("video/init")) return J({ data: { publish_id: "p", upload_url: "https://open-upload.tiktokapis.com/video/?upload_id=1" }, error: { code: "ok" } }); if (u.includes("status/fetch")) return J({ data: { status: "PUBLISH_COMPLETE" } }); if (u.endsWith("/9/media")) return J({ id: "c1" }); if (u.includes("rupload")) return J({ success: true }); if (u.includes("status_code")) return J({ status_code: "FINISHED" }); if (u.endsWith("media_publish")) return J({ id: "m1" }); if (u.includes("permalink")) return J({ permalink: "https://ig/p" }); if (u.includes("oauth2")) return J({ access_token: "NEW", expires_in: 3600 }); if (u.includes("uploadType")) return new Response("{}", { headers: { location: "https://www.googleapis.com/up/1" } }); if (u.endsWith("/up/1")) return J({ id: "yt1" }); return new Response(""); }, app: () => ({ id: "ID", secret: "SECRET" }), cb: (p) => "https://me.netlify.app/oauth/" + p, secret: (a) => keys[a.ext] || keys[a.k], keep: (a, s) => (keys[a.k] = s), file: async () => new Blob([new Uint8Array(size)]), chunks: [9e6, 5242880], bot: () => "", pause: () => 1 }), clip = { id: 1, title: "Тест", tags: ["игры"], score: 80 };
  await net.send({ platform: "tiktok", k: "tt" }, clip); const put = log.filter(([, i]) => i.method === "PUT"); assert.deepEqual(put.map(([, i]) => i.headers["content-range"]), ["bytes 0-5242879/12000000", "bytes 5242880-11999999/12000000"]); assert.equal(JSON.parse(log.find(([u]) => u.includes("video/init"))[1].body).source_info.total_chunk_count, 2); assert.equal(put.reduce((n, [, i]) => n + i.body.size, 0), size);
  assert.equal((await net.send({ platform: "instagram", k: "ig", ext: "9" }, clip)).url, "https://ig/p"); assert.equal(log.find(([u]) => u.endsWith("/9/media"))[1].body.get("upload_type"), "resumable"); const ru = log.find(([u]) => u.includes("rupload"))[1]; assert.equal(ru.headers.authorization, "OAuth I"); assert.equal(ru.headers.file_size, String(size)); assert.equal(ru.body.size, size);
  assert.match((await net.send({ platform: "webhook", k: "wh", handle: "n8n" }, clip)).note, /не виден/); const wh = log.at(-1)[1]; assert.equal(wh.mode, "no-cors"); assert.equal(JSON.parse(wh.body.get("data")).clip.title, "Тест"); assert.equal(wh.body.get("video").size, size);
  assert.equal((await net.send({ platform: "youtube", k: "yt" }, clip)).url, "https://youtube.com/shorts/yt1"); assert.equal(keys.yt.access, "NEW"); assert.equal(new URL(net.OAUTH.youtube.url("s")).searchParams.get("redirect_uri"), "https://me.netlify.app/oauth/youtube");
});
