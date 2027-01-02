import { useEffect, useRef } from "react";
import { createHypno } from "../../shared/hypno.js";
import { coverCrop, createComposer, dodge } from "../../shared/compose.js";
import { partAt, spot } from "../../shared/track.js";
import { DEFAULT_PRESET, FONTS, FPS, H, W, merge } from "../../shared/preset.js";
import { drawCam, drawGame } from "../../shared/scene.js";
import { DEMO, media } from "./api.js";

const urls = import.meta.glob("../../assets/fonts/*.ttf", { eager: true, query: "?url", import: "default" });
const loadFont = (name, url) => { const f = new FontFace(name, `url(${url})`); document.fonts.add(f); return f.load().catch(() => {}); };
export const fontsReady = Promise.all(FONTS.map((f) => loadFont(f.id, Object.entries(urls).find(([k]) => k.endsWith(f.file))[1])));
const mine = new Map(); export const userFont = (f) => { const id = `user-${f.id}`; if (!mine.has(f.id)) mine.set(f.id, loadFont(id, media.file(f))); return id; }; export const userFonts = () => Promise.all(mine.values());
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
export function HypnoView({ cfg, live, size = 240, warm = 9, ratio = 1, onHit, ...p }) {
  const ref = useRef(null), sim = useRef(null), ready = useRef(false), hit = useRef(null), key = JSON.stringify(cfg); hit.current = onHit;
  useEffect(() => { sim.current = null; }, [key]);
  useLoop(ref, (g, dt) => { if (!sim.current) { ready.current = false; sim.current = createHypno(cfg, (v, n) => ready.current && hit.current?.(v, n)); sim.current.step(warm * 60); ready.current = true; } else if (dt) sim.current.step(Math.round(dt * 60)); sim.current.draw(g, 0, 0, size, size * ratio); }, [key, live, size], live && !calm);
  return <canvas ref={ref} width={size} height={size * ratio} role="img" aria-label={cfg.name || "Залипалка"} {...p} />;
}

// Размытый фон считаем на маленькой картинке и растягиваем: выглядит так же, а работает в десятки раз быстрее
let back = null; function blurred(frame, look, mirror, t, seed) {
  const w = W / 10, h = H / 10; if (!back) back = Object.assign(document.createElement("canvas"), { width: w, height: h }); const b = back.getContext("2d"); b.save(); b.filter = `${look} blur(3px)`; b.translate(w / 2, h / 2); b.scale(mirror ? -1 : 1, 1);
  if (frame) { const c = coverCrop(null, frame.width, frame.height, w, h); b.drawImage(frame, c.x, c.y, c.w, c.h, -w / 2 - 6, -h / 2 - 10, w + 12, h + 20); } else drawCam(b, -w / 2 - 6, -h / 2 - 10, w + 12, h + 20, t, seed); b.restore(); return back;
}
// Видео под слоем монтажа: кадр канала, а если его нет, нарисованная запись
export function drawVideo(g, t, comp, preset, { channel, frame, seed = 1, hasGame }) {
  const { L } = comp, z = comp.zoom(t), fx = preset.fx; g.save(); const look = [fx.brightness && `brightness(${1 + fx.brightness})`, fx.contrast !== 1 && `contrast(${fx.contrast})`, fx.saturation !== 1 && `saturate(${fx.saturation})`, fx.hue && `hue-rotate(${fx.hue}deg)`].filter(Boolean).join(" "); g.filter = look || "none";
  const area = (r, src, kind, zoom, cover = true, avoid = null, focus = null) => { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(zoom * (fx.mirror ? -1 : 1), zoom); if (frame) { const c = cover ? dodge(coverCrop(src, frame.width, frame.height, r.w, r.h, 1, focus), avoid, frame.width, frame.height) : { x: 0, y: 0, w: frame.width, h: frame.height }; g.drawImage(frame, c.x, c.y, c.w, c.h, -r.w / 2, -r.h / 2, r.w, r.h); } else (kind === "game" ? drawGame : drawCam)(g, -r.w / 2, -r.h / 2, r.w, r.h, t, seed); g.restore(); };
  if (L.mode === "full") { const h = frame ? Math.min(H, (W * frame.height) / frame.width) : (W * 9) / 16; g.filter = "none"; g.imageSmoothingQuality = "high"; g.drawImage(blurred(frame, look, fx.mirror, t, seed), 0, 0, W, H); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, W, H); g.filter = look || "none"; area({ x: 0, y: (H - h) / 2, w: W, h }, null, hasGame ? "game" : "cam", z, !!frame && frame.height / frame.width > H / W); }
  else { const whole = L.mode === "crop", cam = channel?.cam || channel?.autoCam; if (L.free) { g.filter = "none"; g.drawImage(blurred(frame, look, fx.mirror, t, seed), 0, 0, W, H); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, W, H); g.filter = look || "none"; } if (L.bottom && L.mode === "game") area(L.bottom, channel?.game, "game", 1, true, channel?.game ? null : cam);
    // Камера идёт за лицом по готовому пути. Дробные координаты: медленное движение не дрожит
    if (comp.film && frame) { g.imageSmoothingQuality = "high"; for (const d of partAt(comp.film, t).draw) { const r = d.to, [x, y] = spot(d.k, t); g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(z * (fx.mirror ? -1 : 1), z); g.drawImage(frame, x * frame.width, y * frame.height, d.w * frame.width, d.h * frame.height, -r.w / 2, -r.h / 2, r.w, r.h); g.restore(); } }
    else area(L.cam, whole ? (channel?.game && !channel?.cam ? channel.game : null) : cam, "cam", z * preset.layout.camZoom, true, null, whole && channel?.cam ? null : channel?.focus); } g.restore();
}
// Миниатюра стиля для ленты пресетов: один кадр
const TOY = { type: "escape", palette: "copper", glow: 0.8, seed: 21, params: {} };
export function StylePic({ preset, clip, channel, size = 150 }) { const ref = useRef(null), key = JSON.stringify([preset, channel?.id]); useLoop(ref, (g) => { const c = createComposer({ preset, clip, hypno: TOY }); g.setTransform(size / W, 0, 0, size / W, 0, 0); g.clearRect(0, 0, W, H); drawVideo(g, 3.1, c, preset, { seed: channel?.id || 1 }); c.draw(g, 3.1); }, [key], false); return <canvas ref={ref} width={size} height={(size * 16) / 9} aria-hidden="true" />; }
export const presetFor = (S, c) => { const ch = S.channels.find((x) => x.id === c.channelId), id = c.presetId || ch?.presetId; return merge(DEFAULT_PRESET, S.presets.find((p) => String(p.id) === String(id)) || S.presets[0]); };
// Картинка клипа: на сервере готовый кадр, в демо рисуем тем же композитором
export function ClipPic({ clip, S, live, size = 216, className = "pic" }) {
  const ref = useRef(null), st = useRef(null), key = DEMO ? JSON.stringify([clip.id, clip.hypno, clip.title, live]) : "";
  useEffect(() => { st.current = null; }, [key]);
  useLoop(ref, (g, dt) => { if (!DEMO) return; if (!st.current) { const preset = presetFor(S, clip); st.current = { preset, t: live ? 0 : 3.1, c: createComposer({ preset, clip, hypno: clip.hypno }) }; } const s = st.current; s.t = (s.t + dt) % s.c.tl.total; g.setTransform(size / W, 0, 0, size / W, 0, 0); g.clearRect(0, 0, W, H); drawVideo(g, s.t, s.c, s.preset, { seed: clip.channelId }); s.c.draw(g, s.t); }, [key], live && !calm);
  if (!DEMO) return clip.status === "ready" ? <img className={className} loading="lazy" alt="" src={media.thumb(clip)} /> : <div className={className} style={{ display: "grid", placeItems: "center", color: "#a9abb3" }}>{clip.status === "fail" ? "Ошибка монтажа" : "Монтируется"}</div>;
  return <canvas ref={ref} width={size} height={(size * 16) / 9} className={className} role="img" aria-label={clip.title || "Клип"} />;
}
export { calm, useLoop, FPS };
