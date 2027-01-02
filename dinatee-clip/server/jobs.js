// Очередь: запись → моменты → клипы. Плюс наблюдение за эфирами и уборка
import fs from "node:fs";
import { AIs, Accounts, Channels, Clips, Jobs, Posts, Recordings, kv } from "./db.js";
import { at, cfg } from "./config.js";
import { VIEWER, download, extras, isLive, recordLive, vods } from "./sources.js";
import { analyze } from "./analyze.js";
import { first, speak } from "./ai.js";
import { PAD, cutRaw, demoSource, DEMO_CAM, pickHypno, presetOf, render, viewOf, withOffer } from "./render.js";
import { frame, probe, task } from "./media.js";
import { defaultSpeech, follow, look, ready } from "./local.js";
import { stale } from "../shared/compose.js";
import { buildPlan } from "../shared/plan.js";
import { publish, remind } from "./publish.js";
import { describe, factsOf } from "../shared/post.js";
import { DEFAULT_PRESET, merge, unique } from "../shared/preset.js";

const rm = (...f) => f.forEach((x) => x && fs.rmSync(x, { force: true }));
export const events = { notify: () => {} };
const msg = (e) => String(e?.message || e).slice(0, 400);

/* ---------- Очередь ---------- */
const live = new Map(); // прогресс держим в памяти, чтобы не писать в базу на каждый процент
export const jobsView = () => Jobs.list().slice(-40).map((j) => ({ ...j, ...live.get(j.id) }));
export function enqueue(type, data, title) { const j = Jobs.add({ type, ...data, title, status: "wait" }); setImmediate(pump); return j; }
let busy = false, now = null;
export async function pump() {
  if (busy) return; busy = true;
  try { for (let j; (j = Jobs.list((x) => x.status === "wait").sort((a, b) => (a.type === "process") - (b.type === "process") || a.id - b.id)[0]); ) {
    Jobs.set(j.id, { status: "run", started: Date.now() }); live.set(j.id, { stage: "Начинаю", progress: 0 }); const warns = new Set(), ac = new AbortController(), ctx = { signal: ac.signal, stage: (stage, progress) => { ac.signal.throwIfAborted(); live.set(j.id, { stage, progress }); }, warn: (w) => w && !ac.signal.aborted && warns.add(w) }; now = { id: j.id, ac };
    try { const r = await task.run(ac.signal, () => WORK[j.type](j, ctx)); Jobs.set(j.id, { status: "done", result: r || "", warnings: [...warns].slice(0, 5), ended: Date.now() }); } catch (e) { if (ac.signal.aborted) Jobs.set(j.id, { status: "stop", result: "Остановлено", ended: Date.now() }); else { console.error(`[задача ${j.id}]`, msg(e)); Jobs.set(j.id, { status: "fail", error: msg(e), warnings: [...warns].slice(0, 5), ended: Date.now() }); } }
    live.delete(j.id); now = null;
  } } finally { busy = false; }
}
// Остановить задачу: и ту, что ждёт, и ту, что уже идёт
export function cancel(id) {
  const j = Jobs.get(id); if (!j) return; if (now?.id === j.id) return now.ac.abort(); if (j.status !== "wait") return;
  Jobs.set(j.id, { status: "stop", result: "Остановлено", ended: Date.now() }); if (j.recordingId) Recordings.set(j.recordingId, { status: "stop" }); if (j.type === "render") Clips.set(j.clipId, { status: fs.existsSync(at("clips", `${j.clipId}.mp4`)) ? "ready" : "fail" });
}
const WORK = {
  async process(j, { stage, warn, signal }) {
    const ch = Channels.get(j.channelId); let rec = Recordings.get(j.recordingId); if (!ch || !rec) return "Канал удалён";
    let file = rec.file && at("rec", rec.file);
    try {
      const load = async (url) => { stage("Скачиваю видео", 0); file = await download(url, at("rec", `r${rec.id}`), (p) => stage("Скачиваю видео", p * 0.25), (x) => { rec = Recordings.set(rec.id, { game: x.game || rec.game, by: x.by }); }); rec = Recordings.set(rec.id, { file: file.split("/").pop() }); };
      if (!rec.url && !file) {
        // Дали только ссылку на канал: берём самое свежее видео, которое ещё не резали. Не скачалось (например, только для подписчиков) — берём следующее
        stage("Ищу последнее видео канала", 0); const seen = new Set(Recordings.list((r) => r.channelId === ch.id).map((r) => r.url)), fresh = (l) => l.filter((x) => !seen.has(x.url)), main = fresh(await vods(ch)); let why;
        for (const next of [() => main.slice(0, ch.platform === "twitch" ? 1 : 3), async () => { const l = fresh(await extras(ch, undefined, true)), v = l.filter((x) => x.kind === VIEWER); return [...l.filter((x) => x.kind !== VIEWER).slice(0, 1), ...v.slice(0, 2)]; }]) { if (file) break; for (const v of await next()) { if (file) break; signal.throwIfAborted(); rec = Recordings.set(rec.id, { url: v.url, title: v.title, game: v.game, viewer: v.kind === VIEWER }); Jobs.set(j.id, { title: `${ch.name}: ${v.title}` }); try { await load(v.url); } catch (e) { signal.throwIfAborted(); why = e; warn(`«${v.title}» не скачалось, беру следующее`); } } }
        if (!file) throw why || new Error("На канале нет новых видео. Выбери «Эфир», и клипы пойдут, когда канал выйдет в эфир");
        // Клип зрителей короткий, поэтому берём сразу несколько лучших
        if (rec.viewer) { const more = fresh(await extras(ch, undefined, true)).filter((x) => x.kind === VIEWER && x.url !== rec.url); for (const v of more.slice(0, Math.min(4, (ch.limit || 5) - 1))) processRecording(ch, { ...v, viewer: true }); }
      }
      if (!file || !fs.existsSync(file)) await load(rec.url);
      const info = await probe(file); await frame(file, Math.min(info.duration / 2, 600), at("files", `frame-${ch.id}.jpg`), 1280).catch(() => {}); Channels.set(ch.id, { frameAt: Date.now() });
      // Клип зрителей уже отобран людьми: берём его целиком, без порога, только убираем обрывки фраз по краям
      const cur = { ...(Channels.get(ch.id) || ch), about: rec }; // настройки могли поменять, пока видео качалось
      const r = await analyze(file, rec.viewer ? { ...cur, strict: "custom", minScore: 0, limit: 1, keep: true, title: /^[\w.-]+\.\w+\//.test(rec.title) ? "" : rec.title.slice(0, 90) } : cur, { stage: (s, p) => stage(s, 0.25 + p * 0.35), warn }); const made = [];
      for (const [i, m] of r.moments.entries()) {
        stage(`Монтирую клип ${i + 1} из ${r.moments.length}`, 0.6 + (0.4 * i) / r.moments.length); if (!Channels.get(ch.id)) break;
        const clip = Clips.add({ channelId: ch.id, recordingId: rec.id, status: "render", score: m.score, reason: m.reason, votes: m.votes, judges: m.judges, title: m.title, caption: m.caption || "", tags: m.tags || [], variant: 0, game: rec.game, text: m.text });
        const from = await cutRaw(file, m, at("clips", `${clip.id}.raw.mp4`)); Clips.set(clip.id, { start: m.start - from, end: m.end - from, peak: m.peak - from, rawLen: m.end - from + PAD, cuts: (m.cuts || []).map((c) => c.map((t) => +(t - from).toFixed(2))), words: m.words.map((w) => ({ t: w.t, s: +(w.s - from).toFixed(2), e: +(w.e - from).toFixed(2) })).filter((w) => w.s >= 0) });
        try { await renderClip(clip.id, (p) => stage(`Монтирую клип ${i + 1} из ${r.moments.length}`, 0.6 + (0.4 * (i + p)) / r.moments.length)); made.push(clip.id); } catch (e) { if (signal.aborted) { removeClip(clip.id); throw e; } warn(msg(e)); }
      }
      Recordings.set(rec.id, { status: "done", duration: r.duration }); if (made.length) events.notify(`${ch.name}: готово клипов: ${made.length}`);
      return made.length ? `Клипов: ${made.length}` : r.found ? `Моментов найдено: ${r.found}, но ни один не набрал проходной балл. Попробуй отбор «Мягче»` : "Подходящих моментов не нашлось";
    } catch (e) { Recordings.set(rec.id, { status: signal.aborted ? "stop" : "fail", error: signal.aborted ? "" : msg(e) }); throw e; } finally { const s = Recordings.get(rec.id)?.status; if (!cfg.keepSource && ["done", "stop"].includes(s)) fs.readdirSync(at("rec")).filter((f) => f.startsWith(`r${rec.id}.`)).forEach((f) => rm(at("rec", f))), rm(file); }
  },
  async render(j, { stage }) { if (j.reroll) { const c = Clips.get(j.clipId); if (c) Clips.set(c.id, { hypno: pickHypno(presetOf(c.presetId || Channels.get(c.channelId)?.presetId), Math.floor(Math.random() * 1e9)) }); } await renderClip(j.clipId, (p) => stage("Монтирую", p)); return "Клип перемонтирован"; },
  async test(j, { stage }) {
    const ch = Channels.get(j.channelId), c = Clips.list((c) => c.channelId === ch?.id && fs.existsSync(at("clips", `${c.id}.raw.mp4`))).at(-1), preset = merge(DEFAULT_PRESET, j.preset); let raw, clip, channel = ch;
    if (c) { raw = at("clips", `${c.id}.raw.mp4`); clip = { ...c, end: Math.min(c.end, c.start + 10), peak: Math.min(c.peak, c.start + 6) }; channel = viewOf(ch, c.auto); }
    else { raw = at("tmp", "demo.mp4"); if (!fs.existsSync(raw)) { stage("Рисую демо-запись", 0); await demoSource(raw); } channel = { cam: DEMO_CAM, game: { x: 0, y: 0, w: 0.68, h: 1 }, blur: [] }; clip = { start: 0, end: 10, peak: 6, title: "Так будет выглядеть твой клип", words: "Это пробный монтаж. Слова появляются ровно в тот момент, когда звучат.".split(" ").map((t, i) => ({ t, s: 0.4 + i * 0.72, e: 1 + i * 0.72 })) }; }
    const out = at("tmp", "test.mp4"); await render({ raw, clip, channel, preset, game: c ? undefined : !!j.game, hypno: j.hypno || pickHypno(preset, j.id * 7919), out: at("tmp", "test.part.mp4"), onProgress: (p) => stage("Монтирую", p), quality: "ultrafast" }); fs.renameSync(at("tmp", "test.part.mp4"), out); return c ? "Собрано на последнем клипе канала" : "Собрано на демо-записи";
  },
};
// Вебку ищем сами, если её не обвели вручную. Соседние клипы той же записи помогают друг другу: где рамка видна лучше, оттуда её и берём
async function findCam(clip, raw) {
  let r = await look(raw, clip.start, clip.end - clip.start); if (!r) return null; const f = r.focus, info = await probe(raw);
  const near = f && Clips.list((c) => c.recordingId && c.recordingId === clip.recordingId && c.id !== clip.id && c.auto?.cam && c.auto.rate > (r.rate || 0)).map((c) => c.auto).filter((a) => f.x > a.cam.x && f.x < a.cam.x + a.cam.w && f.y > a.cam.y && f.y < a.cam.y + a.cam.h && Math.abs(Math.log(a.focus.h / f.h)) < 0.4).sort((a, b) => b.rate - a.rate)[0];
  if (near) r = { ...r, cam: near.cam, rate: near.rate }; if (info.h > info.w) r = { ...r, cam: null }; // видео уже вертикальное, отдельной вебки в нём нет
  const end = Math.min(clip.end, info.duration); const track = await follow(raw, clip.start, end - clip.start, { w: info.w, h: info.h, cam: r.cam, again: (q) => (r = q) }); return { ...r, track };
}
export async function renderClip(id, onProgress) {
  let clip = Clips.get(id), ch = Channels.get(clip?.channelId); if (!clip) throw new Error("Клип удалён"); const raw = at("clips", `${id}.raw.mp4`); if (!fs.existsSync(raw)) throw new Error("Исходник клипа уже удалён");
  Clips.set(id, { status: "render", error: "" }); const tmp = at("tmp", `${id}.mp4`), voiceFile = at("clips", `${id}.voice.mp3`);
  try {
    if (ch && !ch.cam && stale(clip)) { clip = Clips.set(id, { auto: await findCam(clip, raw) }); if (clip?.auto?.cam) Channels.set(ch.id, { autoCam: clip.auto.cam }); if (!clip) throw new Error("Клип удалён"); }
    const { preset, offerId } = withOffer(presetOf(clip.presetId || ch?.presetId), clip.channelId), hypno = clip.hypno || pickHypno(preset, id * 7919 + (clip.created % 1e6)), own = unique(preset, id * 31 + (clip.created % 1e5));
    if (preset.voice.on && clip.title && clip.voiced !== clip.title) { const v = await first("voice", (ai) => speak(ai, clip.title, voiceFile)); if (v.ai) Clips.set(id, { voiced: clip.title }); else rm(voiceFile); }
    const r = await render({ raw, clip, channel: viewOf(ch, clip.auto), preset: own, hypno, out: tmp, voiceFile: preset.voice.on ? voiceFile : null, onProgress }); fs.renameSync(tmp, at("clips", `${id}.mp4`)); await frame(at("clips", `${id}.mp4`), Math.min(1.2, r.duration / 2), at("clips", `${id}.jpg`), 360);
    return Clips.set(id, { status: "ready", ...r, hypno, offerId, rendered: Date.now() });
  } catch (e) { rm(tmp); const stop = task.getStore()?.aborted, old = fs.existsSync(at("clips", `${id}.mp4`)); if (Clips.get(id)) Clips.set(id, stop && old ? { status: "ready", error: "" } : { status: "fail", error: stop ? "Монтаж остановлен" : msg(e) }); throw e; }
}
export const removeClip = (id) => { rm(...["mp4", "raw.mp4", "jpg", "voice.mp3"].map((x) => at("clips", `${id}.${x}`))); Clips.del(id); };

/* ---------- Записи и эфиры ---------- */
export function processRecording(ch, { url, title, file, viewer = false, kind = "vod", game }) { const rec = Recordings.add({ channelId: ch.id, game, kind: kind === "live" || kind === "file" ? kind : "vod", viewer, url, title: String(title || "Запись").slice(0, 200), file, status: "wait" }); enqueue("process", { channelId: ch.id, recordingId: rec.id }, `${ch.name}: ${rec.title}`); return rec; }
export const startLatest = (ch) => { Channels.set(ch.id, { mode: "vod" }); return processRecording(ch, { title: "последнее видео" }); };
export const recorders = new Map();
export const stopLive = (id) => recorders.get(id)?.abort();
async function watch(ch) {
  if (ch.mode === "live" && ch.live && !recorders.has(ch.id)) {
    const on = await isLive(ch); if (!!on !== !!ch.onAir) Channels.set(ch.id, { onAir: !!on, airTitle: on?.title || "" }); if (!on || Channels.get(ch.id)?.mode !== "live") return;
    const ac = new AbortController(); recorders.set(ch.id, ac); events.notify(`${ch.name} в эфире, начинаю запись`); let n = 0;
    recordLive(ch, `live${ch.id}-${Date.now()}`, (f) => { const c = Channels.get(ch.id); if (c) processRecording(c, { title: `${on.title}, часть ${++n}`, game: on.game, file: f.split("/").pop(), kind: "live" }); }, ac.signal).catch((e) => { console.error("[эфир]", msg(e)); Channels.set(ch.id, { airError: msg(e) }); }).finally(() => { recorders.delete(ch.id); Channels.set(ch.id, { onAir: false }); });
  }
  // «Все записи подряд»: берём следующую, когда предыдущая готова
  if (ch.mode === "vod" && ch.allVods && !Jobs.list((j) => j.channelId === ch.id && j.type === "process" && ["wait", "run"].includes(j.status)).length) { const seen = new Set(Recordings.list((r) => r.channelId === ch.id).map((r) => r.url)), next = (await vods(ch).catch(() => [])).find((v) => !seen.has(v.url)); if (next) processRecording(ch, next); }
}

/* ---------- Публикации ---------- */
export function plan(days = 30, now = Date.now()) { const posts = Posts.list(); return buildPlan({ accounts: Accounts.list(), clips: Clips.list(), posts, now, days, tz: cfg.tz }); }
export async function send(post) {
  const acc = Accounts.get(post.accountId), clip = Clips.get(post.clipId); if (acc?.hand && clip) { Posts.set(post.id, { status: "hand", error: "" }); return remind(acc, clip).catch((e) => console.error("[бот]", msg(e))); } Posts.set(post.id, { status: "sending", error: "" });
  try { if (!acc || !clip) throw new Error("Клип или аккаунт удалён"); const r = await publish(acc, clip); Posts.set(post.id, { status: "done", sentAt: Date.now(), ...r }); } catch (e) { Posts.set(post.id, { status: "fail", error: msg(e) }); events.notify(`Не вышел клип «${clip?.title || ""}» в ${acc?.handle || "аккаунт"}: ${msg(e)}`); }
}
export function tickPosts(now = Date.now()) {
  // После короткого простоя догоняем пропущенное, но не больше чем за полчаса
  const from = Math.max(kv.get("tick", now), now - 18e5); kv.set("tick", now);
  const due = [...plan(1, from).filter((s) => s.clipId && s.at <= now).map((s) => Posts.add({ ...s, title: Clips.get(s.clipId)?.title, status: "sending" })), ...Posts.list((p) => p.status === "plan" && p.at <= now)]; due.forEach((p) => send(p)); return due.length;
}

/* ---------- Уборка ---------- */
export const expiry = (c, planned) => (planned.has(c.id) ? null : (c.created || 0) + cfg.clipDays * 864e5);
function sweep() { const planned = new Set([...plan().map((p) => p.clipId), ...Posts.list((p) => ["plan", "sending", "hand"].includes(p.status)).map((p) => p.clipId)]); for (const c of Clips.list()) { const e = expiry(c, planned); if (e && e < Date.now() && !["render", "wait"].includes(c.status)) removeClip(c.id); } for (const r of Recordings.list((r) => r.created < Date.now() - 3 * 864e5 && r.file && r.status !== "wait")) { rm(at("rec", r.file)); Recordings.set(r.id, { file: null }); } const old = Jobs.list((j) => ["done", "fail"].includes(j.status)); old.slice(0, Math.max(0, old.length - 200)).forEach((j) => Jobs.del(j.id)); }

// Первый запуск: слух уже в команде, субтитры работают без ключей
async function hireLocal() { if (kv.get("local")) return; try { await ready(); } catch (e) { console.log(`Встроенный слух не подключён: ${msg(e)}`); return; } kv.set("local", true); if (!AIs.list((a) => a.roles?.includes("stt")).length) AIs.add({ name: "Ушастик", color: "#35a8ff", provider: "local", model: defaultSpeech(), roles: ["stt"], enabled: true }); }

// Старым клипам без описания дописываем его один раз
export const facts = (c) => factsOf(c, Channels.get(c.channelId), Recordings.get(c.recordingId));
export function startBackground() {
  for (const c of Clips.list((c) => c.variant == null)) Clips.set(c.id, { variant: 0, ...(c.caption || c.tags?.length ? {} : describe(facts(c))) });
  hireLocal();
  for (const j of Jobs.list((j) => j.status === "run")) Jobs.set(j.id, { status: "wait" }); for (const p of Posts.list((p) => p.status === "sending")) Posts.set(p.id, { status: "fail", error: "Сервер перезапустился во время отправки. Проверь, вышел ли ролик" }); for (const c of Clips.list((c) => c.status === "render" && !Jobs.list((j) => j.clipId === c.id && j.status === "wait").length)) Clips.set(c.id, { status: "fail", error: "Монтаж прервался, запусти его ещё раз" }); for (const c of Channels.list((c) => c.onAir)) Channels.set(c.id, { onAir: false });
  pump(); const loop = (fn, ms) => { let on = false; return setInterval(async () => { if (on) return; on = true; try { await fn(); } catch (e) { console.error("[фон]", msg(e)); } on = false; }, ms); };
  loop(() => tickPosts(), 30000); loop(async () => { for (const c of Channels.list((c) => c.mode)) await watch(c).catch((e) => console.error("[канал]", msg(e))); }, 90000); loop(sweep, 36e5);
}
