// Сервер внутри страницы: те же запросы, что у настоящего, но видео режет сам браузер.
// Каналы, ролики, план, токены соцсетей и ключи ИИ лежат только в этом браузере
import { first, ask, all, host, options, speak, team, test, toWords, transcribe } from "../../../shared/ai.js";
import { listen, tg } from "../../../shared/bot.js";
import { stale, viewOf } from "../../../shared/compose.js";
import { chooseHypno } from "../../../shared/hypno.js";
import { VIEWER, isViewerClip, parseChannel } from "../../../shared/links.js";
import { findMoments } from "../../../shared/moments.js";
import { buildPlan } from "../../../shared/plan.js";
import { DEFAULT_CHANNEL, DEFAULT_PRESET, SPEECH_WEB, TEMPLATES, merge, unique } from "../../../shared/preset.js";
import { social } from "../../../shared/social.js";
import { corner, plan as route } from "../../../shared/track.js";
import { userFont } from "../canvas.jsx";
import { NO_YOUTUBE, check, clipFile, live, openLive, openVod, viewerClips, vods } from "./channel.js";
import { findRelay, grab, relay, sleep, social as net } from "./net.js";
import { blobOf, drop, openStore, put, saveState, urlOf } from "./store.js";
import { describe, factsOf, rewrite } from "../../../shared/post.js";
import { lengthOf, openTape, recordLive } from "./tape.js";
import { PAD, able, cutRaw, loudness, open, openAsset, pack, pcm, picture, render, scan, shots } from "./video.js";

const COL = ["channels", "clips", "presets", "hypnos", "ais", "files", "accounts", "offers", "posts"], files = new Map(), stops = new Map(), LIVE = 20; // LIVE — часть эфира в минутах
let S = null, boot = null, running = false, timer = 0;
const msg = (e) => String(e?.message || e).slice(0, 300), nid = () => ++S.seq, find = (k, id) => S[k].find((x) => x.id === +id), merged = (o, x) => Object.assign(o, x), need = (x, t = "Уже удалено") => { if (!x) throw new Error(t); return x; };
const fresh = () => ({ seq: 100, channels: [{ ...DEFAULT_CHANNEL, id: 1, platform: "link", name: "Мои видео", mode: "vod", limit: 5, lang: "ru" }], recordings: [], clips: [], presets: [], hypnos: [], ais: [{ id: 2, name: "Ушастик", color: "#7df0e0", provider: "local", roles: ["stt"], enabled: true, model: "" }], keys: {}, files: [], jobs: [], accounts: [], posts: [], offers: [], apps: {}, traffic: { month: "", bytes: 0, cap: 12 }, bot: null, tick: 0 });
const save = () => { clearTimeout(timer); timer = setTimeout(() => saveState(S).catch(() => {}), 300); };

async function start() {
  if (!able()) throw merged(new Error("Этот браузер не умеет монтировать видео. Открой сайт в свежем Chrome или Edge"), { fatal: true });
  const alone = await new Promise((r) => { if (!navigator.locks) return r(true); navigator.locks.request("dinatee-clip", { ifAvailable: true }, (l) => { r(!!l); return l && new Promise(() => {}); }); }); if (!alone) throw merged(new Error("Сайт уже открыт в другой вкладке. Закрой одну из них и обнови страницу"), { fatal: true });
  S = { ...fresh(), ...(await openStore()) }; await findRelay(); relay.count = (n) => { const t = traffic(); t.bytes += n; save(); };
  // Видео по ссылке можно взять снова, поэтому такие задачи продолжаем. Файл с компьютера страница уже забыла
  for (const j of S.jobs) if (["run", "wait"].includes(j.status)) { const r = j.type === "process" && find("recordings", j.recordingId); merged(j, r && (r.url || r.latest) && (j.tries || 0) < 2 ? { status: "wait", stage: "", tries: (j.tries || 0) + 1 } : { status: "stop", stage: "" }); }
  for (const c of S.clips) if (["render", "wait"].includes(c.status)) merged(c, urlOf("clip-" + c.id) ? { status: "ready" } : { status: "fail", error: "Страницу закрыли до конца монтажа. Нажми «Перемонтировать»" });
  // Старым клипам без описания дописываем его один раз
  for (const c of S.clips) if (c.variant == null) merged(c, { variant: 0, ...(c.caption || c.tags?.length ? {} : describe(facts(c))) });
  for (const p of S.posts) if (p.status === "sending") merged(p, { status: "fail", error: "Страницу закрыли во время отправки. Проверь, вышел ли ролик" }); for (const c of S.channels) c.onAir = false;
  S.files.filter((f) => f.kind === "font").forEach(userFont); addEventListener("beforeunload", (e) => { if (!leaving && (S.jobs.some((j) => ["run", "wait"].includes(j.status)) || S.posts.some((p) => p.status === "sending") || recorders.size)) e.preventDefault(); });
  setTimeout(pump); background(); startBot();
}
let leaving = false;
const facts = (c) => factsOf(c, find("channels", c.channelId), find("recordings", c.recordingId));
const PAUSE = "Пауза: трафик Netlify за месяц дошёл до предела. Предел меняется в разделе «Каналы»";
// Трафик через Netlify за месяц (месяц по UTC). У предела встают эфиры и «все видео», ручная нарезка работает
const traffic = () => { const month = new Date().toISOString().slice(0, 7); if (S.traffic.month !== month) merged(S.traffic, { month, bytes: 0 }); return S.traffic; }, full = () => traffic().cap > 0 && traffic().bytes >= traffic().cap * 1e9;

/* ---------- Модели в отдельном потоке ---------- */
let worker = null, calls = 0; const pending = new Map();
function call(op, data, note = () => {}, move = [], signal) {
  if (!worker) { worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); worker.onmessage = ({ data: d }) => { const p = pending.get(d.id); if (!p) return; if (d.stage) return p.note(d.stage); pending.delete(d.id); d.error ? p.no(new Error(d.error)) : p.ok(d.r); }; worker.onerror = (e) => { e.preventDefault?.(); kill(new Error("Модель не запустилась в этом браузере")); }; }
  return new Promise((ok, no) => { const id = ++calls; pending.set(id, { ok, no, note }); worker.postMessage({ id, op, ...data }, move); signal?.addEventListener("abort", () => pending.has(id) && kill(signal.reason), { once: true }); });
}
const kill = (why) => { worker?.terminate(); worker = null; for (const p of pending.values()) p.no(why); pending.clear(); };
let now = null, lang = "ru"; // остановка текущей задачи и язык речи
// Одиночная ссылка: название и язык берём у самой записи
const about = (rec, x) => { if (x.game) rec.game = x.game; if (x.by) rec.by = x.by; if (x.lang && find("channels", rec.channelId)?.platform === "link") lang = x.lang; if (x.title && /^(twitch\.tv|clips\.twitch\.tv|kick\.com)\//.test(rec.title)) { rec.title = x.title.slice(0, 200); for (const j of S.jobs) if (j.recordingId === rec.id) j.title = rec.title; } };
merged(host, {
  signal: (s) => (now ? AbortSignal.any([s, now]) : s), key: (ai) => ai.key || S.keys[ai.id] || "", list: () => S.ais, note: (id, last) => { const a = find("ais", id); if (a) a.last = last; save(); }, speech: SPEECH_WEB,
  claude: async (o) => new (await import("@anthropic-ai/sdk")).default({ ...o, dangerouslyAllowBrowser: true }),
  hear: (audio, model, note) => (audio ? call("stt", { audio, model, lang }, note, [audio.buffer], now) : call("ready", { model, lang }, note)),
});

/* ---------- Откуда берётся видео ---------- */
const fromFile = async (blob) => { const src = await open(blob); return { duration: src.duration, sound: !!src.a, mute: src.mute, loudness: (say, signal) => loudness([{ src }], src.duration, say, signal), wave: async (a, b) => (await pcm(src, a, b, 16000, 1))[0], cut: (m) => cutRaw(src, m), frame: (t) => picture(src, t), close: () => src.close() }; };
async function fromLink(url, rec, { stage, signal }) {
  const v = parseChannel(url); if (v.platform === "youtube") throw new Error(NO_YOUTUBE);
  if (isViewerClip(url)) { stage("Скачиваю клип зрителей", 0.02); const f = await clipFile(url, signal); about(rec, f); return fromFile(f); }
  if (v.platform === "twitch") { if (!relay.on) throw new Error("Записи эфиров идут через посредника. Выложи сайт на Netlify через GitHub, шаги на главной"); stage("Открываю запись", 0); const urls = await openVod(url.split("/").pop(), signal); about(rec, urls); return openTape(urls, { range: rec.range, signal, onProgress: (p) => stage(`Скачиваю звук записи: ${Math.round(p * 100)} %`, p * 0.2) }); }
  if (v.platform === "kick") throw new Error("Kick сейчас не отдаёт записи эфиров сайтам. Выбери «Последнее видео»: возьму лучшие клипы зрителей, или включи «Эфир»");
  stage("Скачиваю видео", 0.02); return fromFile(await grab(url, { open: true, tries: 1, signal }).catch(() => { throw new Error("Этот сайт не отдаёт видео другим сайтам. Скачай его на компьютер и добавь файлом"); }));
}
// Дали только канал: свежая запись, которую ещё не резали. Не вышло (например, только для подписчиков), берём следующую, потом клипы зрителей
async function latest(ch, rec, j, ctx) {
  const seen = new Set(S.recordings.filter((r) => r.channelId === ch.id).map((r) => r.url)), free = (l) => l.filter((x) => !seen.has(x.url)); let why; ctx.stage("Ищу последнее видео канала", 0);
  for (const next of [async () => free(await vods(ch)).slice(0, 3), async () => free(await viewerClips(ch)).slice(0, 3)]) for (const v of await next()) { ctx.signal.throwIfAborted(); merged(rec, { url: v.url, title: v.title, game: v.game, viewer: v.kind === VIEWER }); j.title = `${ch.name}: ${v.title}`; try { return await fromLink(v.url, rec, ctx); } catch (e) { ctx.signal.throwIfAborted(); why = e; ctx.warn(`«${v.title}» не скачалось, беру следующее`); } }
  merged(rec, { url: null }); throw why || new Error(relay.on || ch.platform !== "twitch" ? "На канале нет новых видео. Выбери «Эфир», и клипы пойдут, когда канал выйдет в эфир" : "У канала нет новых клипов зрителей");
}

/* ---------- Задачи ---------- */
const enqueue = (type, data, title) => { const j = { id: nid(), type, title, status: "wait", ...data }; S.jobs = [...S.jobs.slice(-40), j]; setTimeout(pump); save(); return j; };
function processRecording(ch, { url, title, file, viewer = false, range, latest: l, game }) { const rec = { id: nid(), channelId: ch.id, url, range, viewer, latest: l, game, title: String(title || "Запись").slice(0, 200), status: "wait", created: Date.now() }; if (file) files.set(rec.id, file); S.recordings = [...S.recordings.slice(-300), rec]; return enqueue("process", { channelId: ch.id, recordingId: rec.id }, ch.platform === "link" ? rec.title : `${ch.name}: ${rec.title}`); }
const startLatest = (ch) => { ch.mode = "vod"; return processRecording(ch, { title: "последнее видео", latest: true }); };
async function pump() {
  if (running) return; running = true;
  try { for (let j; (j = S.jobs.filter((x) => x.status === "wait").sort((a, b) => (a.type === "process") - (b.type === "process") || a.id - b.id)[0]); ) {
    const stop = new AbortController(); stops.set(j.id, stop); now = stop.signal; lang = find("channels", j.channelId)?.lang || "ru"; merged(j, { status: "run", progress: 0, stage: "Начинаю", warnings: [] });
    const stage = (t, p) => { stop.signal.throwIfAborted(); merged(j, { stage: t, progress: p ?? j.progress }); }, warn = (t) => t && !j.warnings.includes(t) && j.warnings.length < 5 && j.warnings.push(t);
    try { merged(j, { result: await WORK[j.type](j, { stage, warn, signal: stop.signal }), status: "done", progress: 1 }); } catch (e) { console.warn(e); merged(j, stop.signal.aborted ? { status: "stop", stage: "", warnings: [] } : { status: "fail", error: msg(e) }); }
    stops.delete(j.id); now = null; save();
  } } finally { running = false; }
}
const presetOf = (id) => { const p = [...TEMPLATES, ...S.presets].find((x) => String(x.id) === String(id)); return merge(DEFAULT_PRESET, p || TEMPLATES[0]); };
// Баннер рекламодателя сам встаёт на клипы выбранных каналов
const withOffer = (preset, channelId) => { const o = S.offers.filter((o) => o.active && o.banner && (o.channels || []).includes(channelId)).at(-1); return o ? { preset: merge(preset, { banner: { ...preset.banner, on: true, file: o.banner, ...(o.chroma ? { chroma: o.chroma } : {}) } }), offerId: o.id } : { preset, offerId: null }; };
const WORK = {
  async process(j, { stage, warn, signal }) {
    const rec = find("recordings", j.recordingId), ch = find("channels", j.channelId), made = []; if (!rec || !ch) return "Канал удалён"; const file = files.get(rec.id); if (!file && !rec.url && !rec.latest) throw new Error("Файл не сохранился, выбери его снова"); let src = null;
    try {
      stage("Открываю видео", 0); src = file ? await fromFile(file) : rec.url ? await fromLink(rec.url, rec, { stage, signal }) : await latest(ch, rec, j, { stage, warn, signal }); save();
      // Клип зрителей короткий, поэтому берём сразу несколько лучших
      if (rec.latest && rec.viewer) { const seen = new Set(S.recordings.filter((r) => r.channelId === ch.id).map((r) => r.url)), more = (await viewerClips(ch).catch(() => [])).filter((v) => !seen.has(v.url)); for (const v of more.slice(0, Math.min(4, (ch.limit || 5) - 1))) processRecording(ch, { ...v, viewer: true }); }
      const pic = await src.frame(Math.min(src.duration / 2, 600)).catch(() => null); if (pic) { await put("frame-" + ch.id, pic); ch.frameAt = Date.now(); }
      if (src.mute) warn("Звук этого видео браузер не читает, поэтому клипы без звука, а моменты взяты равномерно. Пересохрани видео в mp4 со звуком AAC"); else if (!src.sound) warn("В видео нет звука, поэтому моменты взяты равномерно");
      const hear = async (a, b, say) => { const wave = await src.wave(a, b); let packed; return first("stt", async (ai) => (ai.provider === "local" ? toWords(await host.hear(wave.slice(), ai.model, say)) : transcribe(ai, (packed ||= await pack(wave)), "sound.webm"))); };
      // Клип зрителей уже отобран людьми: берём его целиком, без порога, только убираем обрывки фраз по краям
      const base = { ...ch, about: rec }, rules = rec.viewer ? { ...base, strict: "custom", minScore: 0, limit: 1, keep: true, title: rec.title.slice(0, 90) } : src.sound ? base : { ...base, strict: "custom", minScore: 0 };
      const r = await findMoments({ duration: src.duration, audio: src.sound, loudness: () => src.loudness((p) => stage("Слушаю звук", 0.2 + p * 0.05), signal), hear, ai: { team, all, first, ask }, patience: { local: 8 * 60e3 } }, rules, { stage: (t, p) => stage(t, 0.25 + p * 0.25), warn }); signal.throwIfAborted();
      for (const [i, m] of r.moments.entries()) {
        const head = `Монтирую клип ${i + 1} из ${r.moments.length}`, at = (p, t = head) => stage(t, 0.5 + (0.5 * (i + p)) / r.moments.length); at(0); if (!find("channels", ch.id)) break;
        let part; try { part = await src.cut(m, (p) => at(p * 0.2, `Скачиваю кусок для клипа ${i + 1} из ${r.moments.length}`)); } catch (e) { signal.throwIfAborted(); console.warn(e); warn(msg(e)); continue; } const { raw, from } = part, id = nid();
        const clip = { id, channelId: ch.id, recordingId: rec.id, status: "render", created: Date.now(), score: m.score, reason: m.reason, votes: m.votes, judges: m.judges, title: m.title, caption: m.caption || "", tags: m.tags || [], variant: 0, game: rec.game, text: m.text, start: Math.max(0, +(m.start - from).toFixed(2)), end: +(m.end - from).toFixed(2), peak: m.peak - from, rawLen: Math.min(src.duration, m.end + PAD) - from, cuts: (m.cuts || []).map((c) => c.map((t) => +(t - from).toFixed(2))), words: m.words.map((w) => ({ t: w.t, s: +(w.s - from).toFixed(2), e: +(w.e - from).toFixed(2) })).filter((w) => w.s >= 0) };
        await put("raw-" + id, raw); S.clips.push(clip); try { await build(clip, (p) => at(0.2 + p * 0.8)); made.push(id); } catch (e) { if (signal.aborted) { await remove(clip); throw e; } console.warn(e); warn(msg(e)); } save();
      }
      merged(rec, { status: "done", duration: r.duration }); navigator.storage?.persist?.(); if (made.length) notify(`${ch.name}: готово клипов: ${made.length}`);
      return made.length ? `Клипов: ${made.length}` : r.moments.length ? "Клипы нашлись, но не собрались" : r.found ? `Моментов найдено: ${r.found}, но ни один не набрал проходной балл. Попробуй отбор «Мягче»` : "Подходящих моментов не нашлось";
    } catch (e) { rec.status = signal.aborted ? "stop" : "fail"; throw e; } finally { src?.close(); files.delete(rec.id); }
  },
  async render(j, { stage }) { const c = find("clips", j.clipId); if (!c) return "Клип удалён"; if (j.reroll) c.hypno = null; await build(c, (p) => stage("Монтирую", p)); return "Клип перемонтирован"; },
  async test(j, { stage, signal }) {
    const have = S.clips.filter((x) => blobOf("raw-" + x.id)), c = have.filter((x) => x.channelId === +j.channelId).at(-1) || have.at(-1), preset = merge(DEFAULT_PRESET, j.preset); delete j.preset;
    const clip = c ? { ...c, end: Math.min(c.end, c.start + 10), peak: Math.min(c.peak, c.start + 6) } : { start: 0, end: 10, peak: 6, title: "Так будет выглядеть твой клип", words: "Это пробный монтаж. Слова появляются ровно в тот момент, когда звучат.".split(" ").map((t, i) => ({ t, s: 0.4 + i * 0.72, e: 1 + i * 0.72 })) };
    const r = await render({ raw: c && blobOf("raw-" + c.id), clip, game: j.game, view: c && viewOf(find("channels", c.channelId) || S.channels[0], c.auto), preset, hypno: j.hypno || chooseHypno(preset, S.hypnos, j.id * 7919), ...(await extras(preset)), onProgress: (p) => stage("Монтирую", p), signal }); await put("test", r.video); return c ? "Собрано на последнем клипе" : "Собрано на нарисованном примере";
  },
};
const remove = async (c) => { S.clips = S.clips.filter((x) => x !== c); await drop(...["clip-", "raw-", "pic-"].map((k) => k + c.id)); save(); };
async function extras(p) { const pic = async (x) => { const b = x.on && blobOf("file-" + x.file); return b ? openAsset(b, find("files", x.file)?.name || b.name || "", x.chroma, x.w || undefined) : null; }; return { assets: { banner: await pic(p.banner), pause: await pic(p.pause) }, music: p.music.on ? blobOf("file-" + p.music.file) : null }; }
// Вебку ищем сами, если её не обвели. Соседние клипы той же записи помогают: где рамка видна лучше, оттуда и берём.
// Потом просматриваем весь клип и решаем, куда в каждый момент смотрит камера
async function camOf(c, raw) {
  const src = await open(raw), end = Math.min(c.end, src.duration - 0.05), len = end - c.start;
  try {
    const s = await shots(src, Array.from({ length: 14 }, (_, i) => c.start + (len * (i + 0.5)) / 14), 960); let r = await call("look", s, undefined, s.frames.map((f) => f.buffer), now); const f = r.focus;
    const near = f && S.clips.filter((x) => x.recordingId === c.recordingId && x !== c && x.auto?.cam && x.auto.rate > (r.rate || 0)).map((x) => x.auto).filter((a) => f.x > a.cam.x && f.x < a.cam.x + a.cam.w && f.y > a.cam.y && f.y < a.cam.y + a.cam.h && Math.abs(Math.log(a.focus.h / f.h)) < 0.4).sort((a, b) => b.rate - a.rate)[0]; if (near) r = { ...r, cam: near.cam, rate: near.rate }; if (src.h > src.w) r = { ...r, cam: null }; // видео уже вертикальное, отдельной вебки в нём нет
    const seen = await scan(src, c.start, end, (q) => call("faces", q, undefined, q.frames.map((x) => x.buffer), now), now); let track = route({ ...seen, cam: r.cam }); const part = !r.cam && src.w > src.h && corner(track);
    if (part) { const s = await shots(src, Array.from({ length: 12 }, (_, i) => part.from + ((part.to - part.from) * (i + 0.5)) / 12), 960), q = await call("look", s, undefined, s.frames.map((f) => f.buffer), now); if (q.cam) { r = q; track = route({ ...seen, cam: r.cam }); } }
    return { ...r, track };
  } catch (e) { if (now?.aborted) throw e; console.warn("Лица не нашлись:", e); return null; } finally { src.close(); }
}
async function build(c, onProgress) {
  const raw = blobOf("raw-" + c.id), ch = find("channels", c.channelId), signal = now; if (!raw) throw new Error("Исходник клипа уже удалён"); const had = !!urlOf("clip-" + c.id); merged(c, { status: "render", error: "" });
  try {
    if (ch && !ch.cam && stale(c)) { c.auto = await camOf(c, raw); if (c.auto?.cam) ch.autoCam = c.auto.cam; }
    const { preset, offerId } = withOffer(presetOf(c.presetId || ch?.presetId), c.channelId), hypno = c.hypno || chooseHypno(preset, S.hypnos, Math.floor(Math.random() * 1e9)); let voice = null; if (preset.voice.on && c.title) { const v = await first("voice", (ai) => speak(ai, c.title)); if (v.value) voice = new Blob([v.value], { type: "audio/mpeg" }); }
    const r = await render({ raw, clip: c, view: viewOf(ch, c.auto), preset: unique(preset, c.id * 31 + (c.created % 1e5)), hypno, voice, ...(await extras(preset)), onProgress, signal }); await put("clip-" + c.id, r.video); if (r.thumb) await put("pic-" + c.id, r.thumb); merged(c, { status: "ready", duration: r.duration, mode: r.mode, hasGame: r.hasGame, hypno, offerId, rendered: Date.now() });
  } catch (e) { merged(c, had ? { status: "ready", error: signal?.aborted ? "" : msg(e) } : { status: "fail", error: signal?.aborted ? "Монтаж остановлен" : msg(e) }); throw e; } finally { save(); }
}

/* ---------- Эфиры и «все записи подряд» ---------- */
const recorders = new Map(), stopLive = (id) => recorders.get(id)?.abort(new Error("Остановлено")), busyWith = (id) => S.jobs.some((j) => j.channelId === id && j.type === "process" && ["wait", "run"].includes(j.status));
async function watch(ch) {
  if (full() && ((ch.mode === "live" && ch.live) || ch.allVods)) { stopLive(ch.id); merged(ch, { onAir: false, airError: PAUSE }); return; }
  if (ch.airError === PAUSE) ch.airError = "";
  if (ch.mode === "live" && ch.live && relay.on && !recorders.has(ch.id)) {
    const on = await live(ch); if (!on) { const l = ch.air; if (l) await liveVod(ch, l, true); merged(ch, { onAir: false, airTitle: "", air: null }); return; }
    if (!ch.onAir) notify(`${ch.name} в эфире, начинаю резать`); merged(ch, { onAir: true, airTitle: on.title, airError: "" });
    // Twitch пишет запись эфира сразу. Режем её частями: так трафика в разы меньше, чем писать поток самим
    if (on.vod) { if (ch.air?.vod !== on.vod) { const { duration } = await lengthOf(await openVod(on.vod)); ch.air = { vod: on.vod, title: on.title, game: on.game, at: Math.max(0, duration - LIVE * 60), n: 0 }; } return liveVod(ch, ch.air, false); }
    const ac = new AbortController(); recorders.set(ch.id, ac); let n = 0;
    openLive(ch, on, ac.signal).then((u) => recordLive(u, { minutes: LIVE, signal: ac.signal, onPart: (file) => find("channels", ch.id) && processRecording(ch, { title: `${on.title}, часть ${++n}`, game: on.game, file }) })).catch((e) => { if (!ac.signal.aborted) ch.airError = msg(e); }).finally(() => { recorders.delete(ch.id); ch.onAir = false; save(); });
  }
  if (ch.mode === "vod" && ch.allVods && ch.live && !busyWith(ch.id)) { const seen = new Set(S.recordings.filter((r) => r.channelId === ch.id).map((r) => r.url)), v = [...(await vods(ch)), ...(relay.on && ch.platform === "twitch" ? [] : await viewerClips(ch))].find((x) => !seen.has(x.url)); if (v) processRecording(ch, { ...v, viewer: v.kind === VIEWER }); }
}
async function liveVod(ch, l, over) { const { duration } = await lengthOf(await openVod(l.vod)).catch((e) => { if (over) return { duration: l.at }; throw e; }), full = LIVE * 60; while (duration - l.at >= full || (over && duration - l.at > 60)) { const to = Math.min(duration, l.at + full); processRecording(ch, { url: `https://www.twitch.tv/videos/${l.vod}`, range: [l.at, to], title: `${l.title}, часть ${++l.n}`, game: l.game }); l.at = to; } save(); }

/* ---------- Публикации ---------- */
const TZ = -new Date().getTimezoneOffset(), plan = (days = 30, at = Date.now()) => buildPlan({ accounts: S.accounts, clips: S.clips, posts: S.posts, now: at, days, tz: TZ });
const shop = social({ fetch: net, hint: ". Если сайт выложен без посредника, TikTok и Instagram не ответят", app: (p) => S.apps[p] || {}, cb: (p) => `${location.origin}/oauth/${p}`, secret: (a) => S.keys["acc" + a.id], keep: (a, v) => { S.keys["acc" + a.id] = v; save(); }, file: async (c) => need(blobOf("clip-" + c.id), "Файл клипа уже удалён"), chunks: [9e6, 5242880], bot: () => S.bot?.token, people: () => S.bot?.ids || [] });
const ACC = { enabled: true, perDay: 1, channels: [], from: 10, to: 22, gap: 60, warmup: { on: false, stages: [{ days: 7, perDay: 1 }, { days: 7, perDay: 2 }, { days: 0, perDay: 3 }] } };
function addAccount({ secret, ...d }) { let a = S.accounts.find((x) => x.platform === d.platform && x.ext === d.ext); if (a) merged(a, d); else S.accounts.push((a = { id: nid(), created: Date.now(), ...structuredClone(ACC), ...d })); S.keys["acc" + a.id] = secret; save(); return a; }
async function send(p) {
  const a = find("accounts", p.accountId), c = find("clips", p.clipId); if (a?.hand && c) { merged(p, { status: "hand", error: "" }); save(); return shop.remind(a, c).catch((e) => console.warn("[бот]", e)); } merged(p, { status: "sending", error: "" }); save();
  try { merged(p, { ...(await shop.send(need(a && c && a, "Клип или аккаунт удалён"), c)), status: "done", sentAt: Date.now() }); } catch (e) { merged(p, { status: "fail", error: msg(e) }); notify(`Не вышел клип «${c?.title || ""}» в ${a?.handle || "аккаунт"}: ${msg(e)}`); } save();
}
// После короткого перерыва догоняем пропущенное, но не больше чем за полчаса
function tickPosts(at = Date.now()) { const from = Math.max(S.tick || at, at - 18e5); S.tick = at; const due = plan(1, from).filter((s) => s.clipId && s.at <= at).map((s) => ({ id: nid(), created: at, ...s, title: find("clips", s.clipId)?.title, status: "sending" })); S.posts = [...S.posts.slice(-500), ...due]; [...due, ...S.posts.filter((p) => p.status === "plan" && p.at <= at)].forEach(send); save(); }
async function background() {
  (async () => { for (;;) { try { tickPosts(); } catch (e) { console.warn("[план]", e); } await sleep(30000); } })();
  for (;;) { for (const c of S.channels.filter((c) => c.mode && c.live)) await watch(c).catch((e) => { c.airError = c.mode === "live" ? msg(e) : ""; }); await sleep(60000); }
}

/* ---------- Telegram-бот ---------- */
let botStop = null; function startBot() { botStop?.abort(); if (!S.bot?.token || !S.bot.ids.length) return; botStop = new AbortController(); listen({ token: S.bot.token, allowed: S.bot.ids, addChannel, signal: botStop.signal, sleep, stranger: (id) => `Доступа пока нет. Твой ID: ${id}. Впиши его на сайте в разделе «Соцсети», карточка «Telegram-бот».` }); }
const notify = (text) => S.bot?.ids.forEach((id) => tg(S.bot.token, "sendMessage", { chat_id: id, text }).catch(() => {}));

/* ---------- Каналы ---------- */
const box = () => { let c = find("channels", 1) || S.channels.find((x) => x.platform === "link"); if (!c) S.channels.unshift((c = { ...fresh().channels[0], id: nid() })); return c; };
async function addChannel(url) {
  const c = await check(url); if (c.kind !== "channel") throw new Error("Это ссылка на одну запись. Пришли ссылку на канал"); const old = S.channels.find((x) => x.platform === c.platform && (x.login || x.name).toLowerCase() === c.login); if (old) return old;
  const ch = { ...structuredClone(DEFAULT_CHANNEL), id: nid(), created: Date.now(), limit: 5, lang: "ru", ...c }; S.channels.push(ch); startLatest(ch); return ch;
}
const rect = (b) => { if (!b) return null; const n = (v, d) => (Number.isFinite(+v) ? Math.min(1, Math.max(0, +v)) : d), x = n(b.x, 0), y = n(b.y, 0); return { x, y, w: Math.max(0.02, Math.min(n(b.w, 1), 1 - x)), h: Math.max(0.02, Math.min(n(b.h, 1), 1 - y)) }; }, int = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
const CHANNEL = {
  latest: (c) => startLatest(need(c.live && c, "У этого раздела нет канала")),
  vods: async (c) => { const l = await vods(c); return [...l, ...(await viewerClips(c).catch((e) => { if (l.length) return []; throw e; }))]; },
  process: (c, b) => { const v = parseChannel(b.url); if (v.kind !== "video") throw new Error("Нужна ссылка на запись"); c.mode = "vod"; return processRecording(c, { url: v.url, title: b.title || v.url.replace(/^https?:\/\/(www\.)?/, ""), viewer: isViewerClip(v.url) }); },
};
async function dropChannel(c) { stopLive(c.id); for (const j of S.jobs) if (j.channelId === c.id) { if (j.status === "wait") j.status = "stop"; stops.get(j.id)?.abort(new Error("Остановлено")); } for (const x of S.clips.filter((x) => x.channelId === c.id)) await remove(x); S.recordings = S.recordings.filter((r) => r.channelId !== c.id); S.accounts.forEach((a) => (a.channels = a.channels.filter((x) => x !== c.id))); S.channels = S.channels.filter((x) => x !== c); await drop("frame-" + c.id); }
function editChannel(c, b) {
  const { accounts, ...x } = b; for (const k of ["cam", "game"]) if (k in x) x[k] = rect(x[k]); if (x.blur) x.blur = x.blur.slice(0, 8).map(rect).filter(Boolean); if (x.mode === "live" && !relay.on) throw new Error("Эфиры идут через посредника. Выложи сайт на Netlify через GitHub, шаги на главной"); if (x.mode !== undefined && x.mode !== "live") stopLive(c.id);
  if (accounts) for (const a of S.accounts) a.channels = accounts.includes(a.id) ? [...new Set([...a.channels, c.id])] : a.channels.filter((i) => i !== c.id); merged(c, x); if (x.mode === "live" || x.allVods) watch(c).catch((e) => (c.airError = msg(e))); return c;
}
function editAccount(a, b) { const x = { ...b }; if ("perDay" in x) x.perDay = int(x.perDay, 0, 15, 1); if ("from" in x) x.from = int(x.from, 0, 23, 10); if ("to" in x) x.to = int(x.to, 0, 24, 22); if ("gap" in x) x.gap = int(x.gap, 5, 720, 60); if (x.warmup) x.warmup = { on: !!x.warmup.on, since: x.warmup.on ? (a.warmup?.on && a.warmup.since) || Date.now() : null, stages: (x.warmup.stages || []).slice(0, 10).map((s) => ({ days: int(s.days, 0, 365, 7), perDay: int(s.perDay, 0, 15, 1) })) }; return merged(a, x); }

/* ---------- Запросы страницы ---------- */
const view = () => { const { keys, seq, apps, bot, tick, ...x } = S; return structuredClone({ ...x, clips: x.clips.map(({ words, text, ...c }) => c), ais: x.ais.map((a) => ({ ...a, hasKey: !!keys[a.id] })), presets: [...TEMPLATES, ...x.presets], plan: plan(), oauth: Object.fromEntries(["youtube", "tiktok", "instagram"].map((p) => [p, !!(apps[p]?.id && apps[p]?.secret)])), bot: !!bot?.token, botIds: bot?.ids || [], relay: relay.on, traffic: traffic(), tz: TZ, now: Date.now() }); };
const EXTRA = {
  state: view, "test-render": (m, i, a, b) => enqueue("test", { channelId: b.channelId, preset: b.preset, hypno: b.hypno, game: !!b.game }, "Пробный ролик"),
  jobs: (m, i) => { const j = find("jobs", i); if (j?.status === "wait") { j.status = "stop"; if (j.type === "render") { const c = find("clips", j.clipId); if (c?.status === "wait") c.status = urlOf("clip-" + c.id) ? "ready" : "fail"; } } stops.get(+i)?.abort(new Error("Остановлено")); return {}; },
  "ai-options": (m, i, a, b) => { const old = find("ais", b.id || 0), same = old && old.provider === b.provider && (old.url || "") === (b.url || ""); return options({ ...b, id: same ? old.id : 0 }); },
  traffic: (m, i, a, b) => { traffic().cap = int(b.cap, 0, 10000, 12); save(); return {}; },
  // Вход в соцсеть: ключи своего приложения, переход на площадку и возврат с кодом
  apps: (m, p, a, b) => { S.apps[p] = { id: String(b.id || "").trim(), secret: String(b.secret || "").trim() }; save(); return {}; },
  bot: async (m, i, a, b) => { if (m === "DELETE") S.bot = null; else { const token = String(b.token || "").trim() || S.bot?.token || "", ids = String(b.ids || "").split(/[\s,]+/).filter((x) => /^\d+$/.test(x)); if (!/^\d+:[\w-]{30,}$/.test(token)) throw new Error("Нужен токен бота от @BotFather"); const r = await tg(token, "getMe", {}).catch(() => ({})); if (!r.ok) throw new Error("Telegram не принял этот токен"); S.bot = { token, ids }; } startBot(); save(); return {}; },
  oauth: async (m, p, act, b) => {
    const o = need(shop.OAUTH[p], "Неизвестная площадка"); if (act === "start") { if (!relay.on && p !== "youtube") throw new Error("TikTok и Instagram работают через посредника. Выложи сайт на Netlify через GitHub, шаги на главной"); const state = crypto.randomUUID(); sessionStorage.setItem("oauth-state", state); await saveState(S); leaving = true; setTimeout(() => (leaving = false), 5000); return { url: o.url(state) }; }
    const state = sessionStorage.getItem("oauth-state"); sessionStorage.removeItem("oauth-state"); if (!b.code) throw new Error("Вход отменён"); if (!state || state !== b.state) throw new Error("Вход устарел, начни заново"); return addAccount({ platform: p, ...(await o.finish(b.code)) });
  },
};
export async function localApi(method, path, body) {
  await (boot ||= start()); const [p, query = ""] = path.split("?"), [, c, i, act] = p.split("/"); if (EXTRA[c]) return EXTRA[c](method, i, act, body || {});
  if (!COL.includes(c)) throw new Error("В браузере это не работает, нужна версия на сервере"); const it = i && !(c === "files" && method === "POST") ? need(find(c, i)) : null, done = (x) => { save(); return structuredClone(x); };
  if (c === "channels") { if (!it) { const v = await check(body.url); if (v.kind === "channel") return done(await addChannel(body.url)); const b = box(); CHANNEL.process(b, { url: body.url }); return done(b); } if (act) return done(await CHANNEL[act](it, body || {})); if (method === "DELETE") { await dropChannel(it); return done({}); } return done(editChannel(it, body)); }
  if (c === "files" && method === "POST") { if (i === "video") { const ch = find("channels", new URLSearchParams(query).get("channel") || 0) || box(); return done(processRecording(ch, { file: body, title: body.name.replace(/\.[^.]+$/, "").slice(0, 120) })); } const f = { id: nid(), kind: i, name: body.name }; await put("file-" + f.id, body); S.files.push(f); if (i === "font") userFont(f); return done(f); }
  if (c === "accounts") { if (!it) return done(addAccount(await shop.manual(body))); if (method === "DELETE") { S.accounts = S.accounts.filter((x) => x !== it); delete S.keys["acc" + it.id]; S.posts = S.posts.filter((x) => x.accountId !== it.id || !["plan", "hand"].includes(x.status)); return done({}); } return done(editAccount(it, body)); }
  if (c === "posts") { if (act === "retry") { if (it.status !== "fail") throw new Error("Эта публикация не требует повтора"); send(it); return done({}); } if (act === "done") { if (it.status !== "hand") throw new Error("Эта публикация не ждёт тебя"); return done(merged(it, { status: "done", sentAt: Date.now() })); } if (!["plan", "fail", "hand"].includes(it.status)) throw new Error("Эту публикацию уже не отменить"); S.posts = S.posts.filter((x) => x !== it); return done({}); }
  if (c === "ais" && act === "test") return test(it, body.role);
  if (c === "clips") {
    if (act === "publish") { const a = need(find("accounts", body.accountId), "Аккаунт не найден"); if (it.status !== "ready") throw new Error("Клип ещё не готов"); const at = Date.now(), soon = !body.at || body.at <= at, post = { id: nid(), created: at, accountId: a.id, clipId: it.id, title: it.title, at: soon ? at : body.at, status: soon ? "sending" : "plan", pinned: true }; S.posts.push(post); if (soon) send(post); return done(post); }
    if (act === "describe") { const n = (it.variant || 0) + 1; return done(merged(it, { variant: n, ...(await rewrite(facts({ ...it, title: String(body?.title ?? it.title ?? "").slice(0, 90) }), n, it.caption, { team, first, ask })) })); }
    if (act === "render") { if (["wait", "render"].includes(it.status)) throw new Error("Клип уже в работе"); it.status = "wait"; return enqueue("render", { channelId: it.channelId, clipId: it.id, reroll: !!body?.newHypno }, it.title || "Клип"); }
  }
  if (method === "DELETE") { if (c === "clips") { S.jobs.forEach((j) => j.clipId === it.id && stops.get(j.id)?.abort(new Error("Остановлено"))); await remove(it); } else { S[c] = S[c].filter((x) => x !== it); delete S.keys[it.id]; if (c === "files") await drop("file-" + it.id); } return done({}); }
  const { key: secret, id: _, ...b } = body || {}; let o = it; if (method === "POST") S[c].push((o = { id: nid(), created: Date.now(), ...(c === "ais" ? { enabled: true } : {}), ...b })); else if (method === "PATCH") { if (c === "clips" && (b.start ?? o.start) >= (b.end ?? o.end) - 1) throw new Error("Конец клипа должен быть позже начала хотя бы на секунду"); merged(o, b); } if (c === "ais" && secret) S.keys[o.id] = secret; return done(o);
}
