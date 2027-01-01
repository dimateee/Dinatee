import { useEffect, useRef } from "react";
import { createHypno } from "../../shared/hypno.js";
import { coverCrop, createComposer, dodge } from "../../shared/compose.js";
import { DEFAULT_PRESET, FONTS, FPS, H, W, merge } from "../../shared/preset.js";
import { drawCam, drawGame } from "../../shared/scene.js";
import { DEMO, media } from "./api.js";

const urls = import.meta.glob("../../assets/fonts/*.ttf", { eager: true, query: "?url", import: "default" });
const loadFont = (name, url) => { const f = new FontFace(name, `url(${url})`); document.fonts.add(f); return f.load().catch(() => {}); };
export const fontsReady = Promise.all(FONTS.map((f) => loadFont(f.id, Object.entries(urls).find(([k]) => k.endsWith(f.file))[1])));
const mine = new Map(); export const userFont = (f) => { const id = `user-${f.id}`; if (!mine.has(f.id)) mine.set(f.id, loadFont(id, media.file(f))); return id; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Анимируем только то, что видно на экране
function useLoop(ref, draw, deps, live = true) {
  useEffect(() => {
    const c = ref.current; if (!c) return; let raf = 0, seen = false, last = 0, dead = false; const g = c.getContext("2d");
    const tick = (t) => { if (dead) return; if (seen && t - last > 1000 / 40) { draw(g, Math.min(0.1, (t - last) / 1000)); last = t; } raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { last = performance.now(); draw(g, 0); } }); io.observe(c); fontsReady.then(() => !dead && seen && draw(g, 0)); if (live) raf = requestAnimationFrame(tick);
    return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); };
  }, deps);
}
export function HypnoView({ cfg, live, size = 240, warm = 9, ratio = 1, ...p }) {
  const ref = useRef(null), sim = useRef(null), key = JSON.stringify(cfg);
  useEffect(() => { sim.current = null; }, [key]);
  useLoop(ref, (g, dt) => { if (!sim.current) { sim.current = createHypno(cfg); sim.current.step(warm * 60); } else if (dt) sim.current.step(Math.round(dt * 60)); sim.current.draw(g, 0, 0, size, size * ratio); }, [key, live, size], live && !calm);
  return <canvas ref={ref} width={size} height={size * ratio} role="img" aria-label={cfg.name || "Залипалка"} {...p} />;
}

// Видео под слоем монтажа: кадр канала, а если его нет, нарисованная запись
export function drawVideo(g, t, comp, preset, { channel, frame, seed = 1, hasGame }) {
  const { L } = comp, z = comp.zoom(t), fx = preset.fx; g.save(); g.filter = `brightness(${1 + fx.brightness}) contrast(${fx.contrast}) saturate(${fx.saturation}) hue-rotate(${fx.hue}deg)`;
  const area = (r, src, kind, zoom, cover = true, avoid = null) => { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(zoom * (fx.mirror ? -1 : 1), zoom); if (frame) { const c = cover ? dodge(coverCrop(src, frame.width, frame.height, r.w, r.h), avoid, frame.width, frame.height) : { x: 0, y: 0, w: frame.width, h: frame.height }; g.drawImage(frame, c.x, c.y, c.w, c.h, -r.w / 2, -r.h / 2, r.w, r.h); } else (kind === "game" ? drawGame : drawCam)(g, -r.w / 2, -r.h / 2, r.w, r.h, t, seed); g.restore(); };
  if (L.mode === "full") { const h = frame ? Math.min(H, (W * frame.height) / frame.width) : (W * 9) / 16; g.filter += " blur(28px)"; area({ x: -60, y: -60, w: W + 120, h: H + 120 }, null, "cam", 1); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, W, H); g.filter = g.filter.replace(/ blur\(.*\)/, ""); area({ x: 0, y: (H - h) / 2, w: W, h }, null, hasGame ? "game" : "cam", z, false); }
  else { area(L.cam, L.mode === "crop" ? channel?.cam : channel?.cam || channel?.autoCam, "cam", z * (L.mode === "crop" ? 1 : preset.layout.camZoom)); if (L.bottom && L.mode === "game") area(L.bottom, channel?.game, "game", 1, true, channel?.game ? null : channel?.cam || channel?.autoCam); } g.restore();
}
export const presetFor = (S, c) => { const ch = S.channels.find((x) => x.id === c.channelId), id = c.presetId || ch?.presetId; return merge(DEFAULT_PRESET, S.presets.find((p) => String(p.id) === String(id)) || S.presets[0]); };
// Картинка клипа: на сервере готовый кадр, в демо рисуем тем же композитором
export function ClipPic({ clip, S, live, size = 216, className = "pic" }) {
  const ref = useRef(null), st = useRef(null), key = DEMO ? JSON.stringify([clip.id, clip.hypno, clip.title, live]) : "";
  useEffect(() => { st.current = null; }, [key]);
  useLoop(ref, (g, dt) => { if (!DEMO) return; if (!st.current) { const preset = presetFor(S, clip); st.current = { preset, t: live ? 0 : 3.1, c: createComposer({ preset, clip, hypno: clip.hypno }) }; } const s = st.current; s.t = (s.t + dt) % s.c.tl.total; g.setTransform(size / W, 0, 0, size / W, 0, 0); g.clearRect(0, 0, W, H); drawVideo(g, s.t, s.c, s.preset, { seed: clip.channelId }); s.c.draw(g, s.t); }, [key], live && !calm);
  if (!DEMO) return clip.status === "ready" ? <img className={className} loading="lazy" alt="" src={media.thumb(clip)} /> : <div className={className} style={{ display: "grid", placeItems: "center", color: "#a9abb3" }}>{clip.status === "fail" ? "Ошибка монтажа" : "Монтируется"}</div>;
  return <canvas ref={ref} width={size} height={(size * 16) / 9} className={className} role="img" aria-label={clip.title} />;
}
export { calm, useLoop, FPS };
