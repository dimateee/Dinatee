import express from "express";
import multer from "multer";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { at, cfg } from "./config.js";
import { Accounts, AIs, Channels, Clips, Files, Hypnos, Offers, Posts, Presets, Recordings, seal, unseal } from "./db.js";
import { parseChannel, vods } from "./sources.js";
import { isViewerClip } from "../shared/links.js";
import { cancel, enqueue, expiry, facts, jobsView, plan, processRecording, removeClip, send, startBackground, startLatest, stopLive } from "./jobs.js";
import { stopLocal } from "./local.js";
import { OAUTH, checkSigned, connectManual } from "./publish.js";
import { checkInitData, startBot } from "./bot.js";
import { ask, first, options, team, test as testAI } from "./ai.js";
import { rewrite } from "../shared/post.js";
import { probe, running } from "./media.js";
import { moving } from "./assets.js";
import { DEFAULT_CHANNEL, DEFAULT_PRESET, LANGS, PROVIDERS, ROLES, TEMPLATES, merge } from "../shared/preset.js";

const app = express(), here = path.dirname(fileURLToPath(import.meta.url)), dist = path.join(here, "../dist");
app.disable("x-powered-by"); app.set("trust proxy", 1); app.use(express.json({ limit: "2mb" }));
app.use((q, r, n) => { r.set({ "x-content-type-options": "nosniff", "referrer-policy": "same-origin" }); n(); });
const bad = (m, c = 400) => Object.assign(new Error(m), { status: c }), pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]])), must = (x, n = "Не найдено") => { if (!x) throw bad(n, 404); return x; };

/* ---------- Вход ---------- */
const mac = (s) => createHmac("sha256", cfg.secret).update(s).digest("base64url"), same = (a, b) => { const x = Buffer.from(mac(String(a))), y = Buffer.from(mac(String(b))); return timingSafeEqual(x, y); };
const session = (r) => { const t = `${Date.now() + 30 * 864e5}`; r.cookie("s", `${t}.${mac("s:" + t)}`, { httpOnly: true, maxAge: 30 * 864e5, path: "/", ...(cfg.publicUrl.startsWith("https") ? { secure: true, sameSite: "none" } : { sameSite: "lax" }) }); };
const logged = (q) => { const c = /(?:^|;\s*)s=(\d+)\.([\w-]+)/.exec(q.headers.cookie || ""); return !!c && +c[1] > Date.now() && same(c[2], mac("s:" + c[1])); };
const tries = new Map();
app.post("/api/login", (q, r) => { const k = q.ip, t = (tries.get(k) || []).filter((x) => x > Date.now() - 6e5); if (t.length >= 10) throw bad("Слишком много попыток. Подожди 10 минут", 429); if (!same(q.body?.password || "", cfg.password)) { tries.set(k, [...t, Date.now()]); throw bad("Пароль не подошёл", 401); } tries.delete(k); session(r); r.json({ ok: true }); });
app.post("/api/login/telegram", (q, r) => { if (!checkInitData(q.body?.initData)) throw bad("Telegram не подтвердил вход", 401); session(r); r.json({ ok: true }); });
app.get("/s/:id/:until/:sig", (q, r) => { if (!/^\d+$/.test(q.params.id) || !checkSigned(q.params.id, q.params.until, q.params.sig.replace(/\.mp4$/, ""))) throw bad("Ссылка устарела", 403); r.sendFile(at("clips", `${q.params.id}.mp4`)); });
app.use(["/api", "/media"], (q, r, n) => { if (!logged(q)) throw bad("Нужно войти", 401); if (q.method !== "GET" && q.get("x-app") !== "1") throw bad("Запрос отклонён", 403); n(); });
app.post("/api/logout", (q, r) => { r.clearCookie("s", { path: "/" }); r.json({ ok: true }); });

/* ---------- Состояние ---------- */
const openAcc = ({ secret, ...a }) => a, openAI = ({ secret, ...a }) => ({ ...a, hasKey: !!secret }), openClip = ({ words, text, ...c }) => c;
app.get("/api/state", (q, r) => {
  const p = plan(), planned = new Set(p.map((x) => x.clipId)), soon = Date.now() + 2 * 864e5;
  r.json({ now: Date.now(), tz: cfg.tz, publicUrl: cfg.publicUrl, oauth: Object.fromEntries(Object.entries(cfg.oauth).map(([k, v]) => [k, !!(v.id && v.secret && cfg.publicUrl)])), bot: !!cfg.botToken,
    channels: Channels.list(), recordings: Recordings.list().slice(-200), clips: Clips.list().slice(-600).reverse().map((c) => { const e = expiry(c, planned); return { ...openClip(c), expires: e, soon: !!e && e < soon }; }), accounts: Accounts.list().map(openAcc), presets: [...TEMPLATES, ...Presets.list().map((x) => merge(DEFAULT_PRESET, x))], hypnos: Hypnos.list(), ais: AIs.list().map(openAI), offers: Offers.list(), files: Files.list(), jobs: jobsView(), plan: p, posts: Posts.list().slice(-500) });
});

/* ---------- Каналы ---------- */
export function addChannel(input) { const c = parseChannel(input); if (c.kind !== "channel") throw bad("Это ссылка на одну запись. Добавь канал, потом запись"); const old = Channels.list((x) => x.platform === c.platform && x.name.toLowerCase() === c.name.toLowerCase())[0]; if (old) return old; const ch = Channels.add({ ...DEFAULT_CHANNEL, ...c }); startLatest(ch); return Channels.get(ch.id); }
app.post("/api/channels/:id/latest", (q, r) => { const c = must(Channels.get(q.params.id)); if (!c.live) throw bad("У этого раздела нет канала"); r.json(startLatest(c)); });
app.delete("/api/jobs/:id", (q, r) => { cancel(+q.params.id); r.json({ ok: true }); });
app.post("/api/channels", (q, r) => {
  const c = parseChannel(q.body.url); if (c.kind === "channel") return r.json(addChannel(q.body.url));
  const box = Channels.list((x) => x.platform === "link")[0] || Channels.add({ ...DEFAULT_CHANNEL, platform: "link", name: "Отдельные видео", mode: "vod" }); processRecording(box, { url: c.url, title: c.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 80) }); r.json(box);
});
const rect = (b) => { if (!b) return null; const n = (v, d) => (Number.isFinite(+v) ? Math.min(1, Math.max(0, +v)) : d), x = n(b.x, 0), y = n(b.y, 0); return { x, y, w: Math.max(0.02, Math.min(n(b.w, 1), 1 - x)), h: Math.max(0.02, Math.min(n(b.h, 1), 1 - y)) }; };
app.patch("/api/channels/:id", (q, r) => { const c = must(Channels.get(q.params.id)), b = pick(q.body, ["mode", "allVods", "presetId", "limit", "strict", "minScore", "lengths", "accounts", "fullText", "lang"]); for (const k of ["cam", "game"]) if (k in q.body) b[k] = rect(q.body[k]); if (Array.isArray(q.body.blur)) b.blur = q.body.blur.slice(0, 8).map(rect).filter(Boolean); if (b.lang && !LANGS.some(([k]) => k === b.lang)) throw bad("Такого языка нет в списке"); if (b.mode !== undefined && b.mode !== "live") stopLive(c.id);
  if (b.accounts) for (const a of Accounts.list()) { const has = (a.channels || []).includes(c.id), want = b.accounts.includes(a.id); if (has !== want) Accounts.set(a.id, { channels: want ? [...(a.channels || []), c.id] : a.channels.filter((x) => x !== c.id) }); } delete b.accounts; r.json(Channels.set(c.id, b)); });
app.delete("/api/channels/:id", (q, r) => { const c = must(Channels.get(q.params.id)); stopLive(c.id); Clips.list((x) => x.channelId === c.id).forEach((x) => removeClip(x.id)); Recordings.list((x) => x.channelId === c.id).forEach((x) => { if (x.file) fs.rmSync(at("rec", x.file), { force: true }); Recordings.del(x.id); }); Accounts.list().forEach((a) => Accounts.set(a.id, { channels: (a.channels || []).filter((x) => x !== c.id) })); Channels.del(c.id); r.json({ ok: true }); });
app.get("/api/channels/:id/vods", async (q, r) => r.json(await vods(must(Channels.get(q.params.id)))));
app.post("/api/channels/:id/process", (q, r) => { const c = must(Channels.get(q.params.id)), v = parseChannel(q.body.url); if (v.kind !== "video") throw bad("Нужна ссылка на запись"); Channels.set(c.id, { mode: "vod" }); r.json(processRecording(c, { url: q.body.url, title: q.body.title, viewer: isViewerClip(q.body.url) })); });

/* ---------- Файлы ---------- */
const KINDS = { banner: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm", ".mov"], font: [".ttf", ".otf"], music: [".mp3", ".m4a", ".wav", ".ogg"], video: [".mp4", ".mkv", ".mov", ".webm", ".ts", ".flv"] };
const up = multer({ storage: multer.diskStorage({ destination: (q, f, cb) => cb(null, at(q.params.kind === "video" ? "rec" : "files")), filename: (q, f, cb) => cb(null, randomBytes(9).toString("hex") + path.extname(f.originalname).toLowerCase()) }), limits: { fileSize: 2e10, files: 1 }, fileFilter: (q, f, cb) => (KINDS[q.params.kind]?.includes(path.extname(f.originalname).toLowerCase()) ? cb(null, true) : cb(bad(`Подходят файлы: ${(KINDS[q.params.kind] || []).join(", ")}`))) });
app.post("/api/files/:kind", up.single("file"), async (q, r) => {
  if (!q.file) throw bad("Файл не пришёл"); const name = Buffer.from(q.file.originalname, "latin1").toString("utf8").slice(0, 120);
  if (q.params.kind === "video") { const ch = Channels.get(q.query.channel) || Channels.list((x) => x.platform === "link")[0] || Channels.add({ ...DEFAULT_CHANNEL, platform: "link", name: "Отдельные видео", mode: "vod" }); try { await probe(q.file.path); } catch { fs.rmSync(q.file.path, { force: true }); throw bad("Не удалось прочитать видео"); } return r.json(processRecording(ch, { title: name, file: q.file.filename, kind: "file" })); }
  if (q.params.kind === "banner" && moving(name)) try { await probe(q.file.path); } catch { fs.rmSync(q.file.path, { force: true }); throw bad("Не удалось прочитать этот баннер"); }
  r.json(Files.add({ kind: q.params.kind, name, file: q.file.filename }));
});
app.delete("/api/files/:id", (q, r) => { const f = must(Files.get(q.params.id)); fs.rmSync(at("files", f.file), { force: true }); Files.del(f.id); r.json({ ok: true }); });
app.get("/media/file/:id", (q, r) => r.sendFile(at("files", must(Files.get(q.params.id)).file)));
app.get("/media/frame/:id", (q, r) => r.sendFile(at("files", `frame-${must(Channels.get(q.params.id)).id}.jpg`)));
app.get("/media/test.mp4", (q, r) => r.set("cache-control", "no-store").sendFile(at("tmp", "test.mp4")));
app.get("/media/clip/:id.:ext", (q, r) => { const c = must(Clips.get(q.params.id)); if (!["mp4", "jpg"].includes(q.params.ext)) throw bad("Нет такого файла", 404); if (q.query.dl) r.attachment(`${(c.title || "clip").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 60) || "clip"}.mp4`); r.sendFile(at("clips", `${c.id}.${q.params.ext}`)); });

/* ---------- Клипы ---------- */
app.get("/api/clips/:id", (q, r) => r.json(must(Clips.get(q.params.id))));
app.patch("/api/clips/:id", (q, r) => { const c = must(Clips.get(q.params.id)), b = pick(q.body, ["title", "caption", "tags", "presetId", "hypno"]); for (const k of ["start", "end"]) if (Number.isFinite(q.body[k])) b[k] = Math.min(c.rawLen || c.end, Math.max(0, q.body[k])); if ((b.end ?? c.end) - (b.start ?? c.start) < 3) throw bad("Клип не может быть короче 3 секунд"); r.json(Clips.set(c.id, b)); });
app.delete("/api/clips/:id", (q, r) => { removeClip(must(Clips.get(q.params.id)).id); r.json({ ok: true }); });
app.post("/api/clips/:id/describe", async (q, r) => { const c = must(Clips.get(q.params.id)), n = (c.variant || 0) + 1, t = String(q.body.title ?? c.title ?? "").slice(0, 90), x = await rewrite(facts({ ...c, title: t }), n, c.caption, { team, first, ask }); must(Clips.get(c.id)); r.json(Clips.set(c.id, { variant: n, ...x })); });
app.post("/api/clips/:id/render", (q, r) => { const c = must(Clips.get(q.params.id)); if (["wait", "render"].includes(c.status)) throw bad("Клип уже в работе"); Clips.set(c.id, { status: "wait" }); r.json(enqueue("render", { clipId: c.id, channelId: c.channelId, reroll: !!q.body.newHypno }, c.title || "Клип")); });
app.post("/api/clips/:id/publish", (q, r) => { const c = must(Clips.get(q.params.id)), a = must(Accounts.get(q.body.accountId), "Аккаунт не найден"); if (c.status !== "ready") throw bad("Клип ещё не готов"); const now = !q.body.at || q.body.at <= Date.now(), p = Posts.add({ accountId: a.id, clipId: c.id, title: c.title, at: now ? Date.now() : q.body.at, status: now ? "sending" : "plan", pinned: true }); if (now) send(p); r.json(p); });
app.post("/api/posts/:id/retry", (q, r) => { const p = must(Posts.get(q.params.id)); if (p.status !== "fail") throw bad("Эта публикация не требует повтора"); send(p); r.json({ ok: true }); });
app.delete("/api/posts/:id", (q, r) => { const p = must(Posts.get(q.params.id)); if (!["plan", "fail", "hand"].includes(p.status)) throw bad("Эту публикацию уже не отменить"); Posts.del(p.id); r.json({ ok: true }); });
app.post("/api/posts/:id/done", (q, r) => { const p = must(Posts.get(q.params.id)); if (p.status !== "hand") throw bad("Эта публикация не ждёт тебя"); r.json(Posts.set(p.id, { status: "done", sentAt: Date.now() })); });
app.post("/api/test-render", (q, r) => r.json(enqueue("test", pick(q.body, ["channelId", "preset", "hypno", "game"]), "Тест-рендер")));

/* ---------- Пресеты, залипалки, рекламодатели ---------- */
const crud = (name, C, fields, fix = (x) => x) => { app.post(`/api/${name}`, (q, r) => r.json(C.add(fix(pick(q.body, fields))))); app.patch(`/api/${name}/:id`, (q, r) => r.json(must(C.set(q.params.id, fix(pick(q.body, fields)))))); app.delete(`/api/${name}/:id`, (q, r) => { must(C.del(q.params.id)); r.json({ ok: true }); }); };
crud("presets", Presets, Object.keys(DEFAULT_PRESET)); crud("hypnos", Hypnos, ["name", "type", "palette", "glow", "seed", "params"]); crud("offers", Offers, ["name", "cpm", "views", "banner", "chroma", "channels", "active", "link"]);

/* ---------- Мои ИИ ---------- */
const aiBody = (b, old) => { const a = pick(b, ["name", "color", "provider", "url", "model", "sttModel", "ttsModel", "voice", "prompt", "roles", "enabled"]); if (a.provider && !PROVIDERS[a.provider]) throw bad("Неизвестный тип ИИ"); if (a.url) { try { if (!/^https?:$/.test(new URL(a.url).protocol)) throw 0; } catch { throw bad("Проверь адрес: нужна ссылка http"); } } if (a.roles) a.roles = a.roles.filter((x) => ROLES[x]); if (typeof b.key === "string" && b.key.trim()) a.secret = seal(b.key.trim()); else if (old && a.url !== undefined && a.url !== old.url && old.secret) a.secret = null; return a; };
app.post("/api/ais", (q, r) => r.json(openAI(AIs.add({ enabled: true, roles: [], ...aiBody(q.body) })))); app.patch("/api/ais/:id", (q, r) => { const o = must(AIs.get(q.params.id)); r.json(openAI(AIs.set(o.id, aiBody(q.body, o)))); }); app.delete("/api/ais/:id", (q, r) => { must(AIs.del(q.params.id)); r.json({ ok: true }); });
app.post("/api/ais/:id/test", async (q, r) => { const a = must(AIs.get(q.params.id)), role = q.body.role; if (!ROLES[role] || !PROVIDERS[a.provider].roles.includes(role)) throw bad("Этот ИИ не умеет эту роль"); r.json(await testAI(a, role)); });
// Список моделей до сохранения: ключ приходит из формы либо берётся сохранённый, но только для того же адреса
app.post("/api/ai-options", async (q, r) => { const old = q.body.id && AIs.get(q.body.id), a = aiBody(q.body); const key = q.body.key?.trim() || (old && old.provider === a.provider && (old.url || "") === (a.url || "") && old.secret ? unseal(old.secret) : ""); r.json(await options({ ...a, key })); });

/* ---------- Аккаунты ---------- */
const ACC = { enabled: true, perDay: 1, channels: [], from: 10, to: 22, gap: 60, warmup: { on: false, stages: [{ days: 7, perDay: 1 }, { days: 7, perDay: 2 }, { days: 0, perDay: 3 }] } };
const addAccount = (d) => { const old = Accounts.list((a) => a.platform === d.platform && a.ext === d.ext)[0]; return old ? Accounts.set(old.id, d) : Accounts.add({ ...ACC, ...d }); };
app.post("/api/accounts", async (q, r) => r.json(openAcc(addAccount(await connectManual(q.body)))));
app.patch("/api/accounts/:id", (q, r) => { const o = must(Accounts.get(q.params.id)), b = pick(q.body, ["enabled", "perDay", "channels", "from", "to", "gap", "warmup", "privacy"]), n = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d); if ("perDay" in b) b.perDay = n(b.perDay, 0, 15, 1); if ("from" in b) b.from = n(b.from, 0, 23, 10); if ("to" in b) b.to = n(b.to, 0, 24, 22); if ("gap" in b) b.gap = n(b.gap, 5, 720, 60); if (b.warmup) b.warmup = { on: !!b.warmup.on, since: b.warmup.on ? (o.warmup?.on && o.warmup.since) || Date.now() : null, stages: (b.warmup.stages || []).slice(0, 10).map((s) => ({ days: n(s.days, 0, 365, 7), perDay: n(s.perDay, 0, 15, 1) })) }; r.json(openAcc(Accounts.set(o.id, b))); });
app.delete("/api/accounts/:id", (q, r) => { must(Accounts.del(q.params.id)); Posts.list((p) => p.accountId === +q.params.id && ["plan", "hand"].includes(p.status)).forEach((p) => Posts.del(p.id)); r.json({ ok: true }); });
const states = new Map();
app.get("/api/oauth/:p/start", (q, r) => { const o = OAUTH[q.params.p], c = cfg.oauth[q.params.p]; if (!o || !c?.id || !c.secret || !cfg.publicUrl) throw bad("Сначала впиши ключи приложения в .env, см. README"); const s = randomBytes(16).toString("hex"); states.set(s, Date.now()); for (const [k, t] of states) if (t < Date.now() - 18e5) states.delete(k); r.redirect(o.url(s)); });
app.get("/api/oauth/:p/callback", async (q, r) => { if (!states.delete(String(q.query.state))) throw bad("Вход устарел, начни заново"); if (!q.query.code) return r.redirect("/#accounts"); const d = await must(OAUTH[q.params.p]).finish(String(q.query.code)); addAccount({ platform: q.params.p, ext: d.ext, handle: d.handle, secret: seal(d.secret) }); r.redirect("/#accounts"); });

app.use(express.static(dist, { index: "index.html", maxAge: "1h" }));
app.use((q, r) => r.status(404).json({ error: "Не найдено" }));
app.use((e, q, r, n) => { if (r.headersSent) return n(e); const c = e.status || e.statusCode || (e instanceof multer.MulterError ? 400 : 500); if (c >= 500 && e.name !== "AIError") console.error(e); r.status(c === 500 ? 400 : c).json({ error: e.code === "ENOENT" ? "Файл не найден" : String(e.message || "Ошибка").slice(0, 400) }); });

const srv = app.listen(cfg.port, () => { console.log(`Dinatee Clip: ${cfg.publicUrl || "http://localhost:" + cfg.port}`); if (cfg.generated) console.log(`Пароль для входа: ${cfg.password} (хранится в data/password.txt, свой можно задать в .env)`); startBackground(); startBot(async (t) => addChannel(t)); });
srv.requestTimeout = 0; const bye = () => { for (const p of running) p.kill("SIGINT"); stopLocal(); srv.close(); setTimeout(() => process.exit(0), 1500).unref(); }; process.on("SIGTERM", bye); process.on("SIGINT", bye);
