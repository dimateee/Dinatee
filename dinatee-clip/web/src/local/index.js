// Сервер внутри страницы: те же запросы, что у настоящего, но видео режет сам браузер.
// Ролики, настройки и ключи ИИ лежат только в этом браузере
import { first, ask, all, host, options, speak, team, test, toWords, transcribe } from "../../../shared/ai.js";
import { viewOf } from "../../../shared/compose.js";
import { chooseHypno } from "../../../shared/hypno.js";
import { findMoments } from "../../../shared/moments.js";
import { DEFAULT_CHANNEL, DEFAULT_PRESET, SPEECH_WEB, TEMPLATES, merge } from "../../../shared/preset.js";
import { userFont } from "../canvas.jsx";
import { blobOf, drop, openStore, put, saveState, urlOf } from "./store.js";
import { PAD, able, cutRaw, loudness, open, pack, pcm, picture, render, shots } from "./video.js";

const COL = { channels: "channels", clips: "clips", presets: "presets", hypnos: "hypnos", ais: "ais", files: "files" }, files = new Map(), stops = new Map();
let S = null, boot = null, running = false, timer = 0;
const msg = (e) => String(e?.message || e).slice(0, 300), nid = () => ++S.seq, find = (k, id) => S[k].find((x) => x.id === +id), merged = (o, x) => Object.assign(o, x);
const fresh = () => ({ seq: 100, channels: [{ ...DEFAULT_CHANNEL, id: 1, platform: "link", name: "Мои видео", mode: "vod", limit: 5, lang: "ru" }], recordings: [], clips: [], presets: [], hypnos: [], ais: [{ id: 2, name: "Ушастик", color: "#7df0e0", provider: "local", roles: ["stt"], enabled: true, model: "" }], keys: {}, files: [], jobs: [] });
const save = () => { clearTimeout(timer); timer = setTimeout(() => saveState(S).catch(() => {}), 300); };

async function start() {
  if (!able()) throw Object.assign(new Error("Этот браузер не умеет монтировать видео. Открой сайт в свежем Chrome или Edge"), { fatal: true });
  const alone = await new Promise((r) => { if (!navigator.locks) return r(true); navigator.locks.request("dinatee-clip", { ifAvailable: true }, (l) => { r(!!l); return l && new Promise(() => {}); }); }); if (!alone) throw Object.assign(new Error("Сайт уже открыт в другой вкладке. Закрой одну из них и обнови страницу"), { fatal: true });
  S = { ...fresh(), ...(await openStore()) }; for (const j of S.jobs) if (["run", "wait"].includes(j.status)) merged(j, { status: "stop", stage: "" }); for (const c of S.clips) if (c.status === "render") merged(c, urlOf("clip-" + c.id) ? { status: "ready" } : { status: "fail", error: "Страницу закрыли до конца монтажа. Нажми «Перемонтировать»" });
  S.files.filter((f) => f.kind === "font").forEach(userFont); addEventListener("beforeunload", (e) => { if (S.jobs.some((j) => ["run", "wait"].includes(j.status))) e.preventDefault(); });
}

/* ---------- Модели в отдельном потоке ---------- */
let worker = null, calls = 0; const pending = new Map();
function call(op, data, note = () => {}, move = [], signal) {
  if (!worker) { worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); worker.onmessage = ({ data: d }) => { const p = pending.get(d.id); if (!p) return; if (d.stage) return p.note(d.stage); pending.delete(d.id); d.error ? p.no(new Error(d.error)) : p.ok(d.r); }; worker.onerror = (e) => { e.preventDefault?.(); kill(new Error("Модель не запустилась в этом браузере")); }; }
  return new Promise((ok, no) => { const id = ++calls; pending.set(id, { ok, no, note }); worker.postMessage({ id, op, ...data }, move); signal?.addEventListener("abort", () => pending.has(id) && kill(signal.reason), { once: true }); });
}
const kill = (why) => { worker?.terminate(); worker = null; for (const p of pending.values()) p.no(why); pending.clear(); };
let now = null; // остановка текущей задачи
merged(host, {
  signal: (s) => (now ? AbortSignal.any([s, now]) : s), key: (ai) => ai.key || S.keys[ai.id] || "", list: () => S.ais, note: (id, last) => { const a = find("ais", id); if (a) a.last = last; save(); }, speech: SPEECH_WEB,
  claude: async (o) => new (await import("@anthropic-ai/sdk")).default({ ...o, dangerouslyAllowBrowser: true }),
  hear: (audio, model, note) => (audio ? call("stt", { audio, model, lang: S.channels[0].lang }, note, [audio.buffer], now) : call("ready", { model }, note)),
});

/* ---------- Задачи ---------- */
const enqueue = (type, data, title) => { const j = { id: nid(), type, title, status: "wait", ...data }; S.jobs = [...S.jobs.slice(-30), j]; setTimeout(pump); save(); return j; };
async function pump() {
  if (running) return; running = true;
  try { for (let j; (j = S.jobs.filter((x) => x.status === "wait").sort((a, b) => (a.type === "process") - (b.type === "process") || a.id - b.id)[0]); ) {
    const stop = new AbortController(); stops.set(j.id, stop); now = stop.signal; merged(j, { status: "run", progress: 0, stage: "Начинаю", warnings: [] });
    const stage = (t, p) => merged(j, { stage: t, progress: p ?? j.progress }), warn = (t) => t && !j.warnings.includes(t) && j.warnings.push(t);
    try { merged(j, { result: await WORK[j.type](j, { stage, warn, signal: stop.signal }), status: "done", progress: 1 }); } catch (e) { console.warn(e); merged(j, stop.signal.aborted ? { status: "stop", stage: "", warnings: [] } : { status: "fail", error: msg(e) }); }
    stops.delete(j.id); now = null; save();
  } } finally { running = false; }
}
const presetOf = (id) => { const p = [...TEMPLATES, ...S.presets].find((x) => String(x.id) === String(id)); return merge(DEFAULT_PRESET, p || TEMPLATES[0]); };
const WORK = {
  async process(j, { stage, warn, signal }) {
    const rec = find("recordings", j.recordingId), file = files.get(rec.id), ch = S.channels[0]; if (!file) throw new Error("Файл не сохранился, выбери его снова"); stage("Открываю видео", 0); const src = await open(file), made = [];
    try {
      const pic = await picture(src, Math.min(src.duration / 2, 600)).catch(() => null); if (pic) { await put("frame-1", pic); ch.frameAt = Date.now(); }
      if (src.mute) warn("Звук этого видео браузер не читает, поэтому клипы без звука, а моменты взяты равномерно. Пересохрани видео в mp4 со звуком AAC"); else if (!src.a) warn("В видео нет звука, поэтому моменты взяты равномерно");
      const hear = async (a, b, say) => { const [wave] = await pcm(src, a, b, 16000, 1); let packed; return first("stt", async (ai) => (ai.provider === "local" ? toWords(await host.hear(wave.slice(), ai.model, say)) : transcribe(ai, (packed ||= await pack(wave)), "sound.webm"))); };
      const r = await findMoments({ duration: src.duration, audio: !!src.a, loudness: () => loudness(src, (p) => stage("Слушаю звук", 0.02 + p * 0.05), signal), hear, ai: { team, all, first, ask }, patience: { local: 120, cloud: 2400, spots: 1.4 } }, src.a ? ch : { ...ch, strict: "custom", minScore: 0 }, { stage: (t, p) => { signal.throwIfAborted(); stage(t, p * 0.5); }, warn }); signal.throwIfAborted();
      for (const [i, m] of r.moments.entries()) {
        const head = `Монтирую клип ${i + 1} из ${r.moments.length}`, at = (p) => stage(head, 0.5 + (0.5 * (i + p)) / r.moments.length); at(0); const { raw, from } = await cutRaw(src, m), id = nid();
        const clip = { id, channelId: 1, recordingId: rec.id, status: "render", created: Date.now(), score: m.score, reason: m.reason, votes: m.votes, judges: m.judges, title: m.title, caption: m.caption || "", tags: m.tags || [], text: m.text, start: m.start - from, end: m.end - from, peak: m.peak - from, rawLen: Math.min(src.duration, m.end + PAD) - from, words: m.words.map((w) => ({ t: w.t, s: +(w.s - from).toFixed(2), e: +(w.e - from).toFixed(2) })).filter((w) => w.s >= 0) };
        await put("raw-" + id, raw); S.clips.push(clip); try { await build(clip, at); made.push(id); } catch (e) { if (signal.aborted) { await remove(clip); throw e; } console.warn(e); warn(msg(e)); } save();
      }
      merged(rec, { status: "done", duration: r.duration }); navigator.storage?.persist?.(); return made.length ? `Клипов: ${made.length}` : r.moments.length ? "Клипы нашлись, но не собрались" : r.found ? `Моментов найдено: ${r.found}, но ни один не набрал проходной балл. Попробуй отбор «Мягче»` : "Подходящих моментов не нашлось";
    } finally { src.close(); files.delete(rec.id); }
  },
  async render(j, { stage }) { const c = find("clips", j.clipId); if (j.reroll) c.hypno = null; await build(c, (p) => stage("Монтирую", p)); return "Клип перемонтирован"; },
  async test(j, { stage, signal }) {
    const c = S.clips.filter((x) => blobOf("raw-" + x.id)).at(-1), preset = merge(DEFAULT_PRESET, j.preset); delete j.preset;
    const clip = c ? { ...c, end: Math.min(c.end, c.start + 10), peak: Math.min(c.peak, c.start + 6) } : { start: 0, end: 10, peak: 6, title: "Так будет выглядеть твой клип", words: "Это пробный монтаж. Слова появляются ровно в тот момент, когда звучат.".split(" ").map((t, i) => ({ t, s: 0.4 + i * 0.72, e: 1 + i * 0.72 })) };
    const r = await render({ raw: c && blobOf("raw-" + c.id), clip, view: c && viewOf(S.channels[0], c.auto), preset, hypno: j.hypno || chooseHypno(preset, S.hypnos, j.id * 7919), ...(await extras(preset)), onProgress: (p) => stage("Монтирую", p), signal }); await put("test", r.video); return c ? "Собрано на последнем клипе" : "Собрано на нарисованном примере";
  },
};
const remove = async (c) => { S.clips = S.clips.filter((x) => x !== c); await drop(...["clip-", "raw-", "pic-"].map((k) => k + c.id)); save(); };
async function extras(p) { const img = async (on, id) => { const b = on && blobOf("file-" + id); return b ? createImageBitmap(b) : null; }; return { assets: { banner: await img(p.banner.on, p.banner.file), pause: await img(p.pause.on, p.pause.file) }, music: p.music.on ? blobOf("file-" + p.music.file) : null }; }
// Вебку ищем сами, если её не обвели. Соседние клипы той же записи помогают: где рамка видна лучше, оттуда и берём
async function camOf(c, raw) {
  const src = await open(raw), len = c.end - c.start; let r; try { const s = await shots(src, Array.from({ length: 14 }, (_, i) => c.start + (len * (i + 0.5)) / 14), 960); r = await call("look", s, undefined, s.frames.map((f) => f.buffer), now); } catch (e) { if (now?.aborted) throw e; console.warn("Вебка не нашлась:", e); return null; } finally { src.close(); } const f = r.focus; if (!f) return r;
  const near = S.clips.filter((x) => x.recordingId === c.recordingId && x !== c && x.auto?.cam && x.auto.rate > (r.rate || 0)).map((x) => x.auto).filter((a) => f.x > a.cam.x && f.x < a.cam.x + a.cam.w && f.y > a.cam.y && f.y < a.cam.y + a.cam.h && Math.abs(Math.log(a.focus.h / f.h)) < 0.4).sort((a, b) => b.rate - a.rate)[0]; return near ? { ...r, cam: near.cam, rate: near.rate } : r;
}
async function build(c, onProgress) {
  const raw = blobOf("raw-" + c.id), ch = S.channels[0], signal = now; if (!raw) throw new Error("Исходник клипа уже удалён"); const had = !!urlOf("clip-" + c.id); merged(c, { status: "render", error: "" });
  try {
    if (!ch.cam && c.auto === undefined) { c.auto = await camOf(c, raw); if (c.auto?.cam) ch.autoCam = c.auto.cam; }
    const preset = presetOf(c.presetId || ch.presetId), hypno = c.hypno || chooseHypno(preset, S.hypnos, Math.floor(Math.random() * 1e9)); let voice = null; if (preset.voice.on && c.title) { const v = await first("voice", (ai) => speak(ai, c.title)); if (v.value) voice = new Blob([v.value], { type: "audio/mpeg" }); }
    const r = await render({ raw, clip: c, view: viewOf(ch, c.auto), preset, hypno, voice, ...(await extras(preset)), onProgress, signal }); await put("clip-" + c.id, r.video); if (r.thumb) await put("pic-" + c.id, r.thumb); merged(c, { status: "ready", duration: r.duration, mode: r.mode, hasGame: r.hasGame, hypno, rendered: Date.now() });
  } catch (e) { merged(c, had ? { status: "ready", error: signal?.aborted ? "" : msg(e) } : { status: "fail", error: signal?.aborted ? "Монтаж остановлен" : msg(e) }); throw e; } finally { save(); }
}

/* ---------- Запросы страницы ---------- */
const view = () => { const { keys, seq, ...x } = S; return structuredClone({ ...x, ais: x.ais.map((a) => ({ ...a, hasKey: !!keys[a.id] })), presets: [...TEMPLATES, ...x.presets], accounts: [], offers: [], posts: [], plan: [], oauth: {}, tz: -new Date().getTimezoneOffset(), now: Date.now() }); };
export async function localApi(method, path, body) {
  await (boot ||= start()); const [, c, i, act] = path.split("?")[0].split("/"), key = COL[c], it = key && find(key, i); if (path === "/state") return view();
  if (c === "files" && method === "POST") { if (i === "video") { const rec = { id: nid(), title: body.name.replace(/\.[^.]+$/, "").slice(0, 120), status: "wait", created: Date.now() }; files.set(rec.id, body); S.recordings = [...S.recordings.slice(-40), rec]; return enqueue("process", { channelId: 1, recordingId: rec.id }, rec.title); } const f = { id: nid(), kind: i, name: body.name }; await put("file-" + f.id, body); S.files.push(f); if (i === "font") userFont(f); save(); return f; }
  if (c === "jobs") { const j = find("jobs", i); if (j?.status === "wait") j.status = "stop"; stops.get(+i)?.abort(new Error("Остановлено")); return {}; }
  if (c === "ai-options") { const old = find("ais", body.id || 0), same = old && old.provider === body.provider && (old.url || "") === (body.url || ""); return options({ ...body, id: same ? old.id : 0 }); } if (c === "test-render") return enqueue("test", { preset: body.preset, hypno: body.hypno }, "Пробный ролик");
  if (key && i && !it) throw new Error("Уже удалено"); if (c === "ais" && act === "test") return test(it, body.role); if (act === "render") return enqueue("render", { channelId: 1, clipId: it.id, reroll: !!body?.newHypno }, it.title || "Клип");
  if (!key) throw new Error("В браузере это не работает, нужна версия на сервере");
  if (method === "DELETE") { if (c === "clips") { S.jobs.forEach((j) => j.clipId === it.id && stops.get(j.id)?.abort(new Error("Остановлено"))); await remove(it); } else { S[key] = S[key].filter((x) => x !== it); delete S.keys[it.id]; if (c === "files") await drop("file-" + it.id); } save(); return {}; }
  const { key: secret, id: _, ...b } = body || {}; let o = it; if (method === "POST") S[key].push((o = { id: nid(), created: Date.now(), ...(c === "ais" ? { enabled: true } : {}), ...b })); else if (method === "PATCH") { if (c === "clips" && (b.start ?? o.start) >= (b.end ?? o.end) - 1) throw new Error("Конец клипа должен быть позже начала хотя бы на секунду"); merged(o, b); } if (c === "ais" && secret) S.keys[o.id] = secret; save(); return structuredClone(o);
}
