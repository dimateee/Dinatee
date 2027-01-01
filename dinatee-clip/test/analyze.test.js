import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "dc-")); process.env.PUBLIC_URL = "https://clip.test"; process.env.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_SECRET = "x";
const { energy, peaks, fit, consensus } = await import("../server/analyze.js");
const { toWords, parseJSON, check, SCHEMAS } = await import("../server/ai.js");
const { parseChannel } = await import("../server/sources.js");
const { seal, unseal, Accounts, Clips } = await import("../server/db.js");
const { publish, signedUrl, checkSigned, setPollDelay } = await import("../server/publish.js");
const { checkInitData } = await import("../server/bot.js");
const { createHmac } = await import("node:crypto");

test("громкость: пик находится там, где крик", () => { const db = Array.from({ length: 400 }, (_, i) => (i >= 200 && i < 206 ? -12 : -38 + (i % 3))); const p = peaks(energy(db), 1); assert.ok(Math.abs(p[0].t - 101) < 2); });
test("длина клипа всегда в разрешённых границах записи", () => {
  for (const [m, r] of [[{ start: 5, end: 8 }, [[10, 30]]], [{ start: 0, end: 200 }, [[30, 60]]], [{ start: 95, end: 99 }, [[10, 30]]], [{ start: 20, end: 60 }, [[10, 30], [61, 70]]]]) { const f = fit(m, r, 100), len = f.end - f.start; assert.ok(f.start >= 0 && f.end <= 100 && r.some(([a, b]) => len >= a - 0.01 && len <= b + 0.01), JSON.stringify(f)); }
  const words = [{ t: "Ну", s: 10.4, e: 10.6 }, { t: "всё.", s: 29, e: 30.5 }], f = fit({ start: 10, end: 29.5 }, [[10, 30]], 100, words); assert.ok(f.start < 10.4 && f.start > 10 && f.end > 30.5);
});
test("два охотника сошлись во мнении: один момент и бонус", () => { const r = consensus([{ by: "А", moments: [{ start: 10, end: 30, peak: 20, score: 70, reason: "" }] }, { by: "Б", moments: [{ start: 12, end: 31, peak: 22, score: 80, reason: "" }, { start: 90, end: 110, peak: 99, score: 50, reason: "" }] }]); assert.equal(r.length, 2); assert.equal(r[0].score, 79); assert.equal(r[0].votes.length, 2); });
test("расшифровка: понимает три формата", () => { assert.equal(toWords({ words: [{ text: "а", start: 0, end: 1, type: "word" }, { text: " ", start: 1, end: 1, type: "spacing" }] }).length, 1); assert.equal(toWords({ words: [{ word: " б", start: 0, end: 1 }] })[0].t, "б"); const w = toWords({ segments: [{ text: " раз два ", start: 2, end: 4 }] }); assert.equal(w.length, 2); assert.equal(w[1].e, 4); });
test("ответ ИИ: мусор вокруг JSON, неверная схема", () => { assert.deepEqual(parseJSON('<think>x{</think>```json\n{"a":1}\n```'), { a: 1 }); assert.throws(() => parseJSON("нет")); assert.throws(() => check({ moments: [{ start: "x" }] }, SCHEMAS.finder)); assert.equal(check({ scores: [{ id: "1", score: "80", why: "" }] }, SCHEMAS.judge).scores[0].score, 80); });
test("ссылки", () => { assert.equal(parseChannel("twitch.tv/Some_One").name, "Some_One"); assert.equal(parseChannel("@nick").platform, "twitch"); assert.equal(parseChannel("https://youtube.com/@abc/videos").vods, "https://www.youtube.com/@abc/streams"); assert.equal(parseChannel("https://youtu.be/x1").kind, "video"); assert.equal(parseChannel("https://kick.com/abc").platform, "kick"); assert.equal(parseChannel("https://www.twitch.tv/videos/123").kind, "video"); assert.equal(parseChannel("https://www.twitch.tv/abc/clip/Some-Clip_1?x=1").kind, "video"); assert.equal(parseChannel("https://clips.twitch.tv/Some-Clip").kind, "video"); assert.throws(() => parseChannel("две слова")); });
test("ключи шифруются", () => { const s = seal("секрет-123"); assert.ok(!s.includes("секрет")); assert.equal(unseal(s), "секрет-123"); assert.throws(() => unseal(s.slice(0, -3) + "AAA")); });
test("вход из Telegram: только свои и только со свежей подписью", () => {
  const token = "1:a", mk = (id, d = Date.now() / 1000) => { const p = new URLSearchParams({ auth_date: String(Math.floor(d)), user: JSON.stringify({ id }) }), s = [...p].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join("\n"); p.set("hash", createHmac("sha256", createHmac("sha256", "WebAppData").update(token).digest()).update(s).digest("hex")); return p.toString(); };
  assert.equal(checkInitData(mk(7), token, ["7"]).id, 7); assert.equal(checkInitData(mk(8), token, ["7"]), null); assert.equal(checkInitData(mk(7, 1000), token, ["7"]), null); assert.equal(checkInitData(mk(7).replace("7", "9"), token, ["7", "9"]), null);
});
test("публикация: порядок и тело запросов к площадкам", async () => {
  setPollDelay(1); const clip = Clips.add({ title: "Тест", caption: "Подпись", tags: ["игры"], status: "ready" }); fs.writeFileSync(path.join(process.env.DATA_DIR, "clips", `${clip.id}.mp4`), Buffer.alloc(1000)); const acc = (platform, secret, x = {}) => Accounts.add({ platform, ext: "55", secret: seal({ exp: Date.now() + 9e9, access: "T", ...secret }), ...x });
  const log = [], real = globalThis.fetch, J = (o, h) => new Response(JSON.stringify(o), { headers: h });
  globalThis.fetch = async (u, i = {}) => { u = String(u); log.push([i.method || "GET", u, i]); if (u.includes("uploadType")) return J({}, { location: "https://up.yt/1" }); if (u === "https://up.yt/1") return J({ id: "yt1" }); if (u.includes("oauth2.googleapis")) return J({ access_token: "NEW", expires_in: 3600 }); if (u.includes("creator_info")) return J({ data: { privacy_level_options: ["SELF_ONLY"] }, error: { code: "ok" } }); if (u.includes("video/init")) return J({ data: { publish_id: "p1", upload_url: "https://up.tt/1" }, error: { code: "ok" } }); if (u.includes("status/fetch")) return J({ data: { status: "PUBLISH_COMPLETE" }, error: { code: "ok" } }); if (u.endsWith("/55/media")) return J({ id: "c1" }); if (u.includes("/c1?")) return J({ status_code: "FINISHED" }); if (u.endsWith("media_publish")) return J({ id: "m1" }); if (u.includes("/m1?")) return J({ permalink: "https://ig/p" }); if (u.includes("sendVideo")) return J({ ok: true, result: { message_id: 3, chat: { username: "chan" } } }); if (u.includes("bad.hook")) return new Response(JSON.stringify({ error: "нет места" }), { status: 500 }); return J({}); };
  try {
    assert.equal((await publish(acc("youtube", { refresh: "R", exp: 1 }), clip)).url, "https://youtube.com/shorts/yt1"); const init = log.find((l) => l[1].includes("uploadType")); assert.equal(init[2].headers.authorization, "Bearer NEW"); assert.equal(JSON.parse(init[2].body).snippet.title, "Тест #shorts");
    const tt = await publish(acc("tiktok"), clip); assert.match(tt.note, /только тебе/); assert.equal(log.find((l) => l[1] === "https://up.tt/1")[2].headers["content-range"], "bytes 0-999/1000");
    assert.equal((await publish(acc("instagram"), clip)).url, "https://ig/p"); const u = new URL(log.find((l) => l[1].endsWith("/55/media"))[2].body.get("video_url")); const [, , id, until, s] = u.pathname.split("/"); assert.ok(checkSigned(id, until, s.replace(".mp4", ""))); assert.ok(!checkSigned(id, +until + 1, s.replace(".mp4", "")));
    assert.equal((await publish(acc("telegram", { token: "1:x" }), clip)).url, "https://t.me/chan/3"); await assert.rejects(publish(acc("webhook", { url: "https://bad.hook/" }), clip), /нет места/);
  } finally { globalThis.fetch = real; }
  assert.ok(signedUrl(clip.id).startsWith("https://clip.test/s/"));
});
