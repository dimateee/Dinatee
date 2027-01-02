// Монтаж клипа: ffmpeg режет и раскладывает видео, canvas рисует слой поверх
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { createComposer, coverCrop, dodge, viewOf } from "../shared/compose.js";
import { DEFAULT_PRESET, FONTS, FPS, H, TEMPLATES, W, merge } from "../shared/preset.js";
import { chooseHypno, hypnoSound } from "../shared/hypno.js";
import { drawCam, drawGame } from "../shared/scene.js";
import { Files, Hypnos, Offers, Presets } from "./db.js";
import { at } from "./config.js";
import { openAsset, wav } from "./assets.js";
import { ff, hasGame, probe, running, withTask } from "./media.js";
import { span } from "../shared/track.js";

const here = path.dirname(fileURLToPath(import.meta.url));
for (const f of FONTS) GlobalFonts.registerFromPath(path.join(here, "../assets/fonts", f.file), f.id);
const custom = new Set();
const fontsReady = () => { for (const f of Files.list((f) => f.kind === "font")) if (!custom.has(f.id)) { custom.add(f.id); GlobalFonts.registerFromPath(at("files", f.file), `user-${f.id}`); } };
export const fileOf = (id) => { const f = id && Files.get(id); return f ? at("files", f.file) : null; };

export const presetOf = (id) => { const t = TEMPLATES.find((t) => t.id === id); if (t) return t; const p = Presets.get(id); return p ? merge(DEFAULT_PRESET, p) : TEMPLATES[0]; };
// Баннер активного рекламодателя важнее баннера из пресета
export function withOffer(preset, channelId) { const o = Offers.list((o) => o.active && o.banner && (o.channels || []).includes(channelId)).at(-1); return o ? { preset: merge(preset, { banner: { ...preset.banner, on: true, file: o.banner, ...(o.chroma ? { chroma: o.chroma } : {}) } }), offerId: o.id } : { preset, offerId: null }; }
export const pickHypno = (preset, seed) => chooseHypno(preset, Hypnos.list(), seed);

// Небольшой кусок записи вокруг момента: клип можно перемонтировать и после удаления исходника
export const PAD = 5;
export async function cutRaw(file, m, out) { const from = Math.max(0, m.start - PAD); await ff(["-ss", String(from), "-t", String(m.end - from + PAD), "-i", file, "-map", "0:v:0", "-map", "0:a:0?", "-vf", `fps=${FPS},scale='min(1920,iw)':-2`, "-c:v", "libx264", "-preset", "superfast", "-crf", "17", "-g", "60", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", out]); return from; }

const n3 = (x) => Number(x).toFixed(3), EPS = 0.004;
// Части пути камеры складываем по размеру куска и месту в кадре. При отражении зеркалим и место в источнике
function lay(film, mirror) { const m = new Map(); for (const p of film) for (const d of p.draw) { const key = [d.to.x, d.to.y, d.to.w, d.to.h, d.w, d.h].join(); if (!m.has(key)) m.set(key, { to: d.to, w: d.w, h: d.h, parts: [] }); m.get(key).parts.push({ a: p.a, b: p.b, k: mirror ? d.k.map(([t, x, y]) => [t, 1 - x - d.w, y]) : d.k }); } const all = [...m.values()]; return all.filter((q) => q.to.h < H || q.to.w < W).concat(all.filter((q) => q.to.h >= H && q.to.w >= W)); }
const when = (p) => `gte(t,${n3(p.a - EPS)})*lt(t,${n3(p.b - EPS)})`;
// Сдвиг окна в точках как сумма отрезков: на каждом отрезке координата меняется равномерно
function slide(parts, c, size) { const out = []; for (const p of parts) { if (p.k.length === 1) { out.push(`${when(p)}*${Math.round(p.k[0][c] * size)}`); continue; } for (let i = 1; i < p.k.length; i++) { const a = p.k[i - 1], b = p.k[i], from = i === 1 ? p.a : a[0], to = i === p.k.length - 1 ? p.b : b[0], x = a[c] * size, d = (b[c] - a[c]) * size; out.push(`${when({ a: from, b: to })}*(${x.toFixed(1)}${Math.abs(d) < 0.1 ? "" : `+${d.toFixed(1)}*(t-${n3(a[0])})/${n3(Math.max(0.001, b[0] - a[0]))}`})`); } } return out.join("+").replaceAll("+-", "-"); }
export function buildGraph({ tl, L, film, preset, info, channel, zoomExpr, extra }) {
  const { w: sw, h: sh, audio } = info, f = [], S = tl.segs, V = [], overlayIn = S.length, silent = overlayIn + 1;
  S.forEach((s, i) => {
    f.push(`[${i}:v]fps=${FPS},setpts=PTS-STARTPTS${s.freeze ? `,tpad=stop_mode=clone:stop_duration=${n3(s.freeze)}` : ""},setsar=1[v${i}]`);
    f.push(audio ? `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS${s.freeze ? `,apad=pad_dur=${n3(s.freeze)}` : ""}[a${i}]` : `[${silent}:a]atrim=0:${n3(s.to - s.from + s.freeze)},asetpts=PTS-STARTPTS[a${i}]`); V.push(`[v${i}][a${i}]`);
  });
  f.push(`${V.join("")}concat=n=${S.length}:v=1:a=1[vc][ac]`);
  let v = "vc"; if (tl.speed !== 1) { f.push(`[vc]setpts=PTS/${tl.speed},fps=${FPS}[vs]`); v = "vs"; }
  (channel?.blur || []).forEach((b, i) => { const r = { x: Math.round(b.x * sw), y: Math.round(b.y * sh), w: Math.max(8, Math.round(b.w * sw)), h: Math.max(8, Math.round(b.h * sh)) }; const q = Math.max(2, Math.floor(Math.min(r.w, r.h) / 5)); f.push(`[${v}]split[bb${i}][bc${i}];[bc${i}]crop=${r.w}:${r.h}:${r.x}:${r.y},boxblur=${q}:2:${Math.max(1, q >> 1)}:2[bd${i}];[bb${i}][bd${i}]overlay=${r.x}:${r.y}[bo${i}]`); v = `bo${i}`; });
  const fx = preset.fx, look = [fx.mirror && "hflip", (fx.brightness || fx.contrast !== 1 || fx.saturation !== 1) && `eq=brightness=${fx.brightness}:contrast=${fx.contrast}:saturation=${fx.saturation}`, fx.hue && `hue=h=${fx.hue}`].filter(Boolean);
  if (look.length) { f.push(`[${v}]${look.join(",")}[vl]`); v = "vl"; }
  // После отражения области вебки и игры тоже отражаются
  const flip = (a) => (a && fx.mirror ? { ...a, x: 1 - a.x - (a.w || 0) } : a), crop = (a, r, z, look, avoid) => { const c = dodge(coverCrop(flip(a), sw, sh, r.w, r.h, z, flip(look)), flip(avoid), sw, sh); return `crop=${c.w}:${c.h}:${c.x}:${c.y}`; };
  const grow = (w, h) => (zoomExpr ? `scale=w='2*trunc(${w}*(${zoomExpr})/2)':h='2*trunc(${h}*(${zoomExpr})/2)':eval=frame:flags=bicubic` : `scale=${w}:${h}:flags=bicubic`);
  const D = n3(tl.total); f.push(`color=black:s=${W}x${H}:r=${FPS}:d=${D}[bg]`); let last;
  const haze = (src) => `[${src}]${crop(null, { w: W, h: H })},scale=270:480,boxblur=12:2,scale=${W}:${H},eq=brightness=-0.12`;
  if (L.mode === "full") { const h = Math.min(H, 2 * Math.round((W * sh) / sw / 2)); f.push(`[${v}]split[f1][f2];${haze("f1")}[fb];[f2]${sh / sw > H / W ? crop(null, { w: W, h: H }) + "," : ""}${grow(W, h)}[ff];[bg][fb]overlay[b0];[b0][ff]overlay=(W-w)/2:(H-h)/2[base]`); last = "base"; }
  else {
    const c = L.cam, whole = L.mode === "crop", cam = whole ? (channel?.game && !channel?.cam ? channel.game : null) : channel?.cam, two = L.mode === "game", face = whole && channel?.cam ? null : channel?.focus; last = "bg";
    const sets = film ? lay(film, fx.mirror) : [], uses = [...(film ? sets.map((_, i) => `t${i}`) : ["c0"]), two && "g0", L.free && "h0"].filter(Boolean); if (uses.length > 1) f.push(`[${v}]split=${uses.length}${uses.map((x) => `[${x}]`).join("")}`); const from = uses.length > 1 ? "c0" : v;
    if (L.free) { f.push(`${haze("h0")}[hz];[bg][hz]overlay[bh]`); last = "bh"; } // слои расставлены вручную: пустые места закрывает размытое видео
    if (two) { const b = L.bottom; f.push(`[g0]${crop(channel?.game, b, 1, null, channel?.game ? null : channel?.cam)},scale=${b.w}:${b.h}[game];[${last}][game]overlay=${b.x}:${b.y}[bg2]`); last = "bg2"; }
    // Камера идёт за лицом: одинаковые по размеру куски собираем в один поток, его окно двигает выражение от времени
    if (film) sets.forEach((q, i) => {
      const src = uses.length > 1 ? `t${i}` : v, r = q.to, big = r.w >= W && r.h >= H, moves = q.parts.some((p) => p.k.length > 1) || new Set(q.parts.map((p) => p.k[0].slice(1).join())).size > 1; let cut;
      if (moves) { const fw = 2 * Math.round(r.w / q.w / 2), fh = 2 * Math.round(r.h / q.h / 2); cut = `scale=${fw}:${fh}:flags=bicubic,crop=${r.w}:${r.h}:x='${slide(q.parts, 1, fw)}':y='${slide(q.parts, 2, fh)}'${zoomExpr ? `,${grow(r.w, r.h)}` : ""}`; }
      else { const [, x, y] = q.parts[0].k[0], e = (n) => 2 * Math.floor(n / 2); cut = `crop=${e(q.w * sw)}:${e(q.h * sh)}:${Math.floor(x * sw)}:${Math.floor(y * sh)},${grow(r.w, r.h)}`; }
      const all = sets.length === 1, on = all ? "" : `:enable='${q.parts.map((p) => when(p)).join("+")}'`, out = `s${i}`;
      if (zoomExpr && !big) f.push(`[${src}]${cut}[z${i}];color=black:s=${r.w}x${r.h}:r=${FPS}:d=${D}[y${i}];[y${i}][z${i}]overlay=(W-w)/2:(H-h)/2[x${i}];[${last}][x${i}]overlay=${r.x}:${r.y}${on}[${out}]`); else f.push(`[${src}]${cut}[x${i}];[${last}][x${i}]overlay=${r.x}+(${r.w}-w)/2:${r.y}+(${r.h}-h)/2${on}[${out}]`); last = out;
    });
    else {
      // Вебка ложится поверх игры. При наезде камеры она растёт, поэтому обрезаем её по своей рамке
      f.push(`[${from}]${crop(cam, c, preset.layout.camZoom, face)},${grow(c.w, c.h)}[cam]`); if (zoomExpr && !whole) f.push(`color=black:s=${c.w}x${c.h}:r=${FPS}:d=${D}[cb];[cb][cam]overlay=(W-w)/2:(H-h)/2[cam2];[${last}][cam2]overlay=${c.x}:${c.y}[base]`); else f.push(`[${last}][cam]overlay=${c.x}+(${c.w}-w)/2:${c.y}+(${c.h}-h)/2[base]`); last = "base";
    }
  }
  f.push(`[${last}][${overlayIn}:v]overlay=0:0:alpha=premultiplied:eof_action=repeat${fx.grain ? ",noise=alls=9:allf=t" : ""},trim=0:${D},format=yuv420p[vout]`);
  let a = `[ac]${tl.speed !== 1 ? `atempo=${tl.speed},` : ""}${audio ? "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000," : ""}`; const voice = extra.find((x) => x.kind === "voice"), music = extra.find((x) => x.kind === "music"), toy = extra.find((x) => x.kind === "toy");
  if (voice) a += `volume=0.3:enable='lt(t,${n3(voice.dur + 0.2)})',`; f.push(a + `apad,atrim=0:${D}[am]`); const mixIn = ["[am]"]; let idx = overlayIn + 1 + (audio ? 0 : 1);
  if (voice) { f.push(`[${idx++}:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.5[vo]`); mixIn.push("[vo]"); } if (music) { f.push(`[${idx++}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${preset.music.volume}[mu]`); mixIn.push("[mu]"); } if (toy) { f.push(`[${idx++}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${preset.hypno.volume}[ty]`); mixIn.push("[ty]"); }
  f.push(`${mixIn.join("")}${mixIn.length > 1 ? `amix=inputs=${mixIn.length}:duration=first:normalize=0,` : ""}alimiter=limit=0.95,atrim=0:${D}[aout]`);
  return f.join(";");
}

export { viewOf };

export async function render({ raw, clip, channel, preset, hypno, out, game: known, voiceFile, onProgress = () => {}, quality = "veryfast" }) {
  fontsReady(); const info = await probe(raw), game = preset.layout.mode === "auto" ? known ?? await hasGame(raw, ...span(channel, clip), channel?.cam) : false;
  const pic = async (x) => { const p = x.on && fileOf(x.file); return p && fs.existsSync(p) ? openAsset(p, x.chroma, x.w || undefined) : null; }, assets = { banner: await pic(preset.banner), pause: await pic(preset.pause) }, toyFile = `${out}.toy.wav`;
  try { return await assemble(); } finally { assets.banner?.close(); assets.pause?.close(); fs.rmSync(toyFile, { force: true }); }
  async function assemble() {
  const comp = createComposer({ preset, clip: { ...clip, end: Math.min(clip.end, info.duration) }, hypno, hasGame: game, assets, view: channel, source: { w: info.w, h: info.h } }), { tl, L } = comp, extra = [];
  if (voiceFile && fs.existsSync(voiceFile)) { const d = Number((await ffDur(voiceFile)) || 2); extra.push({ kind: "voice", file: voiceFile, dur: d }); }
  const mus = preset.music.on && fileOf(preset.music.file); if (mus && fs.existsSync(mus)) extra.push({ kind: "music", file: mus });
  const toy = preset.hypno.sound && hypno && L.mode === "hypno" ? hypnoSound(hypno, tl.total) : null; if (toy) { fs.writeFileSync(toyFile, wav(toy, 44100)); extra.push({ kind: "toy", file: toyFile }); }
  const z = preset.fx.zoom, zoomExpr = z === "slow" ? `1+0.08*t/${n3(Math.max(1, tl.total))}` : z === "punch" ? `if(between(t,${n3(tl.peak)},${n3(tl.peak + 1.2)}),1.16,1)` : "";
  const args = ["-hide_banner", "-v", "error", "-y"]; for (const s of tl.segs) args.push("-ss", n3(Math.max(0, s.from - EPS)), "-t", n3(s.to - s.from), "-i", raw);
  args.push("-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "pipe:0"); if (!info.audio) args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo");
  for (const x of extra) args.push(...(x.kind === "music" ? ["-stream_loop", "-1"] : []), "-i", x.file);
  args.push("-filter_complex", buildGraph({ tl, L, film: comp.film, preset, info, channel, zoomExpr, extra }), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", quality, "-crf", "20", "-maxrate", "12M", "-bufsize", "24M", "-r", String(FPS), "-c:a", "aac", "-b:a", "160k", "-t", n3(tl.total), "-movflags", "+faststart", out);

  const p = spawn("ffmpeg", args, { stdio: ["pipe", "ignore", "pipe"], signal: withTask() }); running.add(p); let err = "", dead = false; p.stderr.on("data", (d) => (err = (err + d).slice(-3000))); p.stdin.on("error", () => (dead = true));
  const done = new Promise((ok, fail) => { p.on("error", fail); p.on("close", (c) => { dead = true; running.delete(p); c === 0 ? ok() : fail(new Error("Монтаж не удался: " + err.trim().split("\n").slice(-2).join(" ").slice(0, 400))); }); }); done.catch(() => {});
  const cv = createCanvas(W, H), c = cv.getContext("2d"), frames = Math.ceil(tl.total * FPS);
  for (let i = 0; i < frames && !dead; i++) {
    c.clearRect(0, 0, W, H); await comp.seek(i / FPS); comp.draw(c, i / FPS); const buf = Buffer.from(cv.data());
    if (!p.stdin.write(buf)) await new Promise((r) => { const ok = () => { p.stdin.off("drain", ok); p.off("close", ok); r(); }; p.stdin.once("drain", ok); p.once("close", ok); }); else await new Promise(setImmediate);
    if (i % 15 === 0) onProgress(i / frames);
  }
  p.stdin.end(); await done; return { duration: +tl.total.toFixed(2), mode: L.mode, hasGame: game };
  }
}
const ffDur = async (f) => { const { run } = await import("./media.js"); return (await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { collect: true })).toString().trim(); };

// Демо-запись: нарисованный стрим с вебкой в углу. На ней можно проверить монтаж без настоящего видео
export const DEMO_CAM = { x: 0.68, y: 0.58, w: 0.32, h: 0.42 };
export async function demoSource(out, { seconds = 12, game = true, seed = 1 } = {}) {
  const w = 1280, h = 720, cv = createCanvas(w, h), c = cv.getContext("2d"), fps = 15;
  const p = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-r", String(fps), "-i", "pipe:0", "-f", "lavfi", "-i", `aevalsrc='0.12*sin(2*PI*(180+40*sin(t*3))*t)*(0.3+0.7*gt(sin(t*1.3),0.6))':d=${seconds}`, "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", out], { stdio: ["pipe", "ignore", "ignore"] }); p.stdin.on("error", () => {});
  const done = new Promise((ok, no) => { p.on("error", no); p.on("close", (k) => (k ? no(new Error("Не удалось создать демо-запись")) : ok())); });
  for (let i = 0; i < seconds * fps; i++) { const t = i / fps; if (game) { drawGame(c, 0, 0, w, h, t, seed); drawCam(c, DEMO_CAM.x * w, DEMO_CAM.y * h, DEMO_CAM.w * w, DEMO_CAM.h * h, t, seed); } else drawCam(c, 0, 0, w, h, t, seed); if (!p.stdin.write(Buffer.from(cv.data()))) await new Promise((r) => p.stdin.once("drain", r)); }
  p.stdin.end(); await done;
}
