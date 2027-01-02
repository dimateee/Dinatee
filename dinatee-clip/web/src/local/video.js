// Чтение и сборка видео прямо в браузере (WebCodecs через mediabunny). Видео никуда не отправляется
import { ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, EncodedAudioPacketSource, EncodedPacketSink, EncodedVideoPacketSource, Input, MkvOutputFormat, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from "mediabunny";
import { createComposer } from "../../../shared/compose.js";
import { hypnoSound } from "../../../shared/hypno.js";
import { STEP } from "../../../shared/moments.js";
import { FPS, H, W } from "../../../shared/preset.js";
import { GH, GW, cuts, gray, refine, span } from "../../../shared/track.js";
import { isVideo, keyed, openPicture } from "../assets.js";
import { drawVideo, fontsReady, userFonts } from "../canvas.jsx";
import { join, level, limit, meter, stretch } from "./sound.js";

const RATE = 48000, chan = new MessageChannel(), wait = []; chan.port1.onmessage = () => wait.shift()?.();
// Отдаём управление странице, чтобы кнопки не замирали. setTimeout в фоновой вкладке слишком медленный
const breathe = () => new Promise((r) => { wait.push(r); chan.port2.postMessage(0); });
export const able = () => "VideoDecoder" in window && "VideoEncoder" in window && "AudioDecoder" in window && "OffscreenCanvas" in window;

// soundOnly: кусок записи, где картинки нет или она не нужна
export async function open(blob, soundOnly) {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }); if (!(await input.canRead())) throw new Error("Этот файл не читается. Подойдут mp4, mov, mkv, webm и ts");
  const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack(); if (soundOnly) return { input, a: a && (await a.canDecode()) ? a : null, t0: a ? await a.getFirstTimestamp() : 0, close: () => input.dispose() }; if (!v) throw new Error("В файле нет видео");
  if (!(await v.canDecode())) { const c = { hevc: "HEVC (H.265)", av1: "AV1", prores: "ProRes" }[await v.getCodec()] || "неизвестном"; throw new Error(`Видео в формате ${c}, этот браузер его не читает. Попробуй другой браузер или пересохрани видео в mp4 (H.264)`); };
  const hear = a && (await a.canDecode()), t0 = await input.getFirstTimestamp();
  return { input, v, a: hear ? a : null, mute: !!a && !hear, t0, w: await v.getDisplayWidth(), h: await v.getDisplayHeight(), duration: (await input.computeDuration()) - t0, close: () => input.dispose() };
}
/* ---------- Звук ---------- */
// list — куски записи со своим местом на общей шкале
export async function loudness(list, total, step, signal) {
  const m = meter(STEP); let k = 0; for (const { src, from = 0 } of list) for await (const { buffer, timestamp } of new AudioBufferSink(src.a).buffers()) { const t = from + timestamp - src.t0; m.add(Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)), buffer.sampleRate, t); if (++k % 400 === 0) { signal?.throwIfAborted(); step?.(t / total); await breathe(); } } return m.done();
}
// Отрезок звука с нужной частотой: [левый, правый] или один канал
export async function pcm(src, a, b, rate = RATE, channels = 2) {
  const parts = Array.from({ length: channels }, () => []), sink = new AudioBufferSink(src.a), sr = await src.a.getSampleRate(), n = Math.min(2, await src.a.getNumberOfChannels());
  for (let t = a; t < b; t += 60) { const e = Math.min(b, t + 60), len = Math.ceil((e - t) * sr), buf = new AudioBuffer({ length: len, numberOfChannels: n, sampleRate: sr });
    for await (const { buffer, timestamp } of sink.buffers(src.t0 + t, src.t0 + e)) { const at = Math.round((timestamp - src.t0 - t) * sr); for (let c = 0; c < n; c++) { const d = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1)), from = Math.max(0, -at), to = Math.min(d.length, len - at); if (to > from) buf.copyToChannel(d.subarray(from, to), c, at + from); } }
    const cx = new OfflineAudioContext(channels, Math.max(1, Math.round((e - t) * rate)), rate), s = cx.createBufferSource(); s.buffer = buf; s.connect(cx.destination); s.start(); const r = await cx.startRendering(); parts.forEach((p, c) => p.push(r.getChannelData(c))); }
  return parts.map(join);
}
const toBuffer = (ch, rate = RATE) => { const b = new AudioBuffer({ length: Math.max(1, ch[0].length), numberOfChannels: ch.length, sampleRate: rate }); ch.forEach((c, i) => b.copyToChannel(c, i)); return b; };
const finish = async (out, type) => { await out.finalize(); return new Blob([out.target.buffer], { type }); };
// Сжатый звук для облачного распознавания
export async function pack(wave) { const out = new Output({ format: new WebMOutputFormat(), target: new BufferTarget() }), s = new AudioBufferSource({ codec: "opus", bitrate: 32000, transform: { sampleRate: RATE } }); out.addAudioTrack(s); await out.start(); await s.add(toBuffer([wave], 16000)); return finish(out, "audio/webm"); }

/* ---------- Кадры ---------- */
const even = (v) => Math.max(2, Math.round(v / 2) * 2);
export async function shots(src, times, w, h = even((w * src.h) / src.w)) { const res = [], sink = new CanvasSink(src.v, { width: w, height: h, fit: "fill", poolSize: 1 }); for await (const f of sink.canvasesAtTimestamps(times.map((t) => src.t0 + t))) if (f) { res.push(f.canvas.getContext("2d").getImageData(0, 0, w, h).data); } return { frames: res, w, h }; }
export async function picture(src, t, w = 1280) { const f = await new CanvasSink(src.v, { width: w, height: even((w * src.h) / src.w), fit: "fill" }).getCanvas(src.t0 + Math.max(0, t)); return f && jpeg(f.canvas); }
const jpeg = (c, w = c.width) => { const o = new OffscreenCanvas(w, Math.round((w * c.height) / c.width)); o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); return o.convertToBlob({ type: "image/jpeg", quality: 0.82 }); };
// Просмотр куска записи для слежения: маленькие серые картинки 6 раз в секунду, по ним видно смену плана, и кадры для поиска лиц 3 раза в секунду
export async function scan(src, from, to, findFaces, signal) {
  const w = even(Math.min(640, src.w)), h = even((w * src.h) / src.w), sink = new CanvasSink(src.v, { width: w, height: h, fit: "fill", poolSize: 2 }), small = new OffscreenCanvas(GW, GH).getContext("2d", { willReadFrequently: true }), tiny = (c) => { small.imageSmoothingQuality = "high"; small.drawImage(c, 0, 0, GW, GH); return gray(small.getImageData(0, 0, GW, GH).data); };
  const big = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }), read = (c) => { big.drawImage(c, 0, 0); return big.getImageData(0, 0, w, h).data; };
  const n = Math.max(2, Math.floor((to - from) * 6)), times = Array.from({ length: n }, (_, i) => from + (i * (to - from - 0.02)) / (n - 1)), grid = [], seen = []; let pack = [], i = 0;
  const send = async () => { if (!pack.length) return; const list = pack; pack = []; const r = await findFaces({ frames: list.map((x) => x.d), w, h }); list.forEach((x, k) => seen.push({ t: x.t, faces: r[k] })); };
  for await (const f of sink.canvasesAtTimestamps(times.map((t) => src.t0 + t))) { const t = times[i]; if (f) { grid.push({ t, g: tiny(f.canvas) }); if (i % 2 === 0) pack.push({ t, d: read(f.canvas) }); } i++; if (pack.length >= 12) { signal?.throwIfAborted(); await send(); } } await send();
  // Точный кадр склейки: метка времени первого кадра нового плана
  const joints = []; for (const [a, b] of cuts(grid)) { const list = []; for await (const f of sink.canvasesAtTimestamps(Array.from({ length: Math.ceil((b - a) * 60) + 2 }, (_, k) => src.t0 + Math.min(b, a + k / 60)))) if (f && f.timestamp !== list.at(-1)?.ts) list.push({ ts: f.timestamp, t: f.timestamp - src.t0, g: tiny(f.canvas) }); const t = refine(list); if (t) joints.push(t); }
  return { seen, grid, joints, from, to, w: src.w, h: src.h };
}
// Есть ли движение вне вебки: если да, в записи идёт игра
export async function hasGame(src, from, dur, cam) {
  if (!cam) return false; const { frames, w, h } = await shots(src, Array.from({ length: Math.floor(Math.min(dur, 20) * 2) }, (_, i) => from + i / 2), 64, 36); let diff = 0, cnt = 0;
  for (let f = 1; f < frames.length; f++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x + 0.5) / w, v = (y + 0.5) / h; if (u >= cam.x && u <= cam.x + cam.w && v >= cam.y && v <= cam.y + cam.h) continue; const i = (y * w + x) * 4, g = (d) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; diff += Math.abs(g(frames[f]) - g(frames[f - 1])); cnt++; }
  return cnt > 0 && diff / cnt > 2.2;
}

/* ---------- Кусок записи ---------- */
// Копируем отрезок без пересжатия: это быстро, а клип потом можно перемонтировать без исходного файла
export const PAD = 5;
export async function cutRaw(src, m) {
  const vs = new EncodedPacketSink(src.v), key = (await vs.getKeyPacket(src.t0 + Math.max(0, m.start - PAD), { verifyKeyPackets: true })) || (await vs.getFirstKeyPacket()), zero = key.timestamp, end = src.t0 + m.end + PAD, out = new Output({ format: new MkvOutputFormat(), target: new BufferTarget() }), v = new EncodedVideoPacketSource(await src.v.getCodec()), a = src.a && new EncodedAudioPacketSource(await src.a.getCodec());
  out.addVideoTrack(v, { rotation: await src.v.getRotation() }); if (a) out.addAudioTrack(a); await out.start(); const meta = { decoderConfig: await src.v.getDecoderConfig() };
  const copy = async (sink, first, to, info) => { let n = 0, late = 0; for await (const p of sink.packets(first)) { if (p.timestamp > end) { if (++late > 16) break; continue; } if (p.timestamp < zero) continue; await to.add(p.clone({ timestamp: p.timestamp - zero }), n++ ? undefined : info); } to.close(); };
  const as = a && new EncodedPacketSink(src.a), af = as && ((await as.getPacket(zero)) || (await as.getFirstPacket())); await Promise.all([copy(vs, key, v, meta), a && (af ? copy(as, af, a, { decoderConfig: await src.a.getDecoderConfig() }) : a.close())]); return { raw: await finish(out, "video/x-matroska"), from: zero - src.t0 };
}

/* ---------- Монтаж ---------- */
// Баннер для монтажа: у видео каждый кадр берётся точно, по кругу
export async function openAsset(blob, name, chroma, width) {
  if (!isVideo(name)) return openPicture(blob, name, chroma, width); const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }), v = (await input.canRead()) && (await input.getPrimaryVideoTrack()); if (!v || !(await v.canDecode())) { input.dispose(); throw new Error(`Баннер «${name}» этот браузер не читает. Сохрани его в mp4 (H.264) или GIF`); }
  const t0 = await v.getFirstTimestamp(), len = Math.max(1 / FPS, (await v.computeDuration()) - t0), n = Math.max(1, Math.floor(len * FPS)), a = keyed(await v.getDisplayWidth(), await v.getDisplayHeight(), chroma, width), sink = new CanvasSink(v, { width: a.width, height: a.height, fit: "fill", alpha: true, poolSize: 1 }); let it = null, at = -1, lap = -1;
  return Object.assign(a, { async seek(t) { const k = Math.max(0, Math.floor(t * FPS + 1e-6)), l = Math.floor(k / n), i = k % n; if (l !== lap || i < at) { await it?.return(); it = sink.canvasesAtTimestamps(Array.from({ length: n }, (_, x) => t0 + x / FPS))[Symbol.asyncIterator](); lap = l; at = -1; } let f = null; while (at < i) { const r = await it.next(); if (r.done) { at = i; break; } at++; f = r.value || f; } if (f) a.paint(f.canvas); }, close() { it?.return(); input.dispose(); } });
}
async function soundtrack(src, tl, preset, { voice, music, toy }) {
  const N = Math.ceil(tl.total * RATE), parts = [[], []]; for (const s of tl.segs) { const c = src.a ? await pcm(src, s.from, s.to) : [0, 1].map(() => new Float32Array(Math.round((s.to - s.from) * RATE))); c.forEach((x, i) => parts[i].push(x, new Float32Array(Math.round(s.freeze * RATE)))); }
  let main = stretch(parts.map(join), tl.speed); if (src.a) main = level(main); if (!voice && !music && !toy) return toBuffer(main.map((c) => { const r = new Float32Array(N); r.set(c.subarray(0, N)); return r; }));
  const cx = new OfflineAudioContext(2, N, RATE), play = (buf, vol, loop) => { const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = buf; s.loop = !!loop; g.gain.value = vol; s.connect(g).connect(cx.destination); s.start(); return g.gain; }, decode = async (b) => cx.decodeAudioData(await b.arrayBuffer());
  const g = play(toBuffer(main), 1); if (voice) { const b = await decode(voice); g.setValueAtTime(0.3, 0); g.setValueAtTime(1, Math.min(tl.total, b.duration + 0.2)); play(b, 1.5); } if (music) play(await decode(music), preset.music.volume, true); if (toy) play(toBuffer([toy]), preset.hypno.volume); const r = await cx.startRendering(); return toBuffer(limit([r.getChannelData(0), r.getChannelData(1)], 0.95));
}
let aac = false; async function audioCodec() { if (await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: RATE, bitrate: 160000 })) return "aac"; if (!aac) { (await import("@mediabunny/aac-encoder")).registerAacEncoder(); aac = true; } return "aac"; }
async function videoCodec() { for (const c of ["avc", "hevc", "vp9", "av1"]) if (await canEncodeVideo(c, { width: W, height: H, bitrate: 9e6 })) return c; throw new Error("Этот браузер не умеет собирать видео. Открой сайт в Chrome или Edge"); }
// Прячем отмеченные области: сильно уменьшаем кусок кадра и растягиваем обратно
const tiny = new OffscreenCanvas(1, 1); function hide(c, areas) { const g = c.getContext("2d"), t = tiny.getContext("2d"); for (const b of areas) { const x = Math.round(b.x * c.width), y = Math.round(b.y * c.height), w = Math.max(8, Math.round(b.w * c.width)), h = Math.max(8, Math.round(b.h * c.height)), k = Math.max(6, Math.min(w, h) / 4); tiny.width = Math.max(1, Math.round(w / k)); tiny.height = Math.max(1, Math.round(h / k)); t.drawImage(c, x, y, w, h, 0, 0, tiny.width, tiny.height); g.imageSmoothingQuality = "high"; g.drawImage(tiny, 0, 0, tiny.width, tiny.height, x, y, w, h); } }
let noise = null; function grain(g) { if (!noise) { noise = new OffscreenCanvas(256, 256); const n = noise.getContext("2d"), d = n.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 20; } n.putImageData(d, 0, 0); } g.save(); g.translate(-Math.random() * 256, -Math.random() * 256); g.fillStyle = g.createPattern(noise, "repeat"); g.fillRect(0, 0, W + 256, H + 256); g.restore(); }

// raw — кусок записи (или null: тогда рисуем пример), view — где вебка, игра и что спрятать
export async function render({ raw, clip, view, game: drawn = true, preset, hypno, assets = {}, voice, music, onProgress = () => {}, signal }) {
  await Promise.all([fontsReady, userFonts()]); const src = raw && (await open(raw)); let out = null;
  try {
    const game = preset.layout.mode === "auto" ? (src ? await hasGame(src, ...span(view, clip), view?.cam) : drawn) : false, comp = createComposer({ preset, clip: { ...clip, end: src ? Math.min(clip.end, src.duration) : clip.end }, hypno, hasGame: game, assets, view, source: src && { w: src.w, h: src.h } }), { tl } = comp, frames = Math.ceil(tl.total * FPS);
    const cv = new OffscreenCanvas(W, H), g = cv.getContext("2d", { alpha: false }), sound = await soundtrack(src || {}, tl, preset, { voice, music, toy: preset.hypno.sound && hypno && comp.L.mode === "hypno" ? hypnoSound(hypno, tl.total, RATE) : null }); signal?.throwIfAborted(); out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const v = new CanvasSource(cv, { codec: await videoCodec(), bitrate: 9e6, keyFrameInterval: 2 }), a = new AudioBufferSource({ codec: await audioCodec(), bitrate: 160000 }); out.addVideoTrack(v, { frameRate: FPS }); out.addAudioTrack(a); await out.start(); const said = a.add(sound).then(() => a.close());
    const w = src && even(Math.min(1920, src.w)), sink = src && new CanvasSink(src.v, { width: w, height: even((w * src.h) / src.w), fit: "fill", poolSize: 2 }); let i = 0, thumb = null, last = null;
    for (const s of tl.segs) {
      const to = s === tl.segs.at(-1) ? frames : Math.min(frames, Math.ceil(((s.at + s.to - s.from + s.freeze) / tl.speed) * FPS)), times = []; for (let k = i; k < to; k++) times.push((src?.t0 || 0) + Math.min(s.to - 0.001, s.from + Math.max(0, (k / FPS) * tl.speed - s.at)));
      const pics = src ? sink.canvasesAtTimestamps(times) : (function* () { for (const _ of times) yield null; })();
      for await (const p of pics) {
        if (p) { if (view?.blur?.length) hide(p.canvas, view.blur); last = p.canvas; } const t = i / FPS; g.fillStyle = "#000"; g.fillRect(0, 0, W, H); drawVideo(g, t, comp, preset, { channel: view, frame: last, hasGame: game }); await comp.seek(t); comp.draw(g, t); if (preset.fx.grain) grain(g);
        await v.add(t, 1 / FPS); if (!thumb && (t >= Math.min(1.2, tl.total / 2) || i === frames - 1)) thumb = await jpeg(cv, 360); if (++i % 6 === 0) { signal?.throwIfAborted(); onProgress(i / frames); await breathe(); }
      }
    }
    v.close(); await said; return { video: await finish(out, "video/mp4"), thumb, duration: +tl.total.toFixed(2), mode: comp.L.mode, hasGame: game };
  } catch (e) { if (out && !["finalized", "canceled"].includes(out.state)) await out.cancel().catch(() => {}); throw e; } finally { src?.close(); assets.banner?.close(); assets.pause?.close(); }
}
