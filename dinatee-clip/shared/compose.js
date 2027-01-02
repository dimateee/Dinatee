// Сборка кадра 1080×1920. Всё, кроме самого видео, рисует этот файл,
// и в редакторе, и на сервере при рендере.
import { W, H } from "./preset.js";
import { createHypno, rng, DT } from "./hypno.js";

/* ---------- Геометрия ---------- */
const even = (v) => Math.round(v / 2) * 2;
// Своё место слоя: чётные числа, не меньше 120 точек и целиком в кадре
export const fitBox = (b) => { if (!b) return null; const w = Math.min(W, Math.max(120, even(b.w))), h = Math.min(H, Math.max(120, even(b.h))); return { x: Math.min(W - w, Math.max(0, even(b.x))), y: Math.min(H - h, Math.max(0, even(b.y))), w, h }; };
// Какие области кадра занимает видео. hasGame: есть ли в записи игра рядом с вебкой
export function layout(preset, { hasGame = false } = {}) {
  let mode = preset.layout.mode;
  if (mode === "auto") mode = hasGame ? "game" : preset.hypno.on === false ? "crop" : "hypno";
  const cut = Math.round((H * Math.min(0.75, Math.max(0.2, preset.layout.split))) / 2) * 2;
  if (mode === "full" || mode === "crop") return { mode, cam: { x: 0, y: 0, w: W, h: H }, bottom: null };
  const { camBox, lowBox } = preset.layout; return { mode, cam: fitBox(camBox) || { x: 0, y: 0, w: W, h: cut }, bottom: fitBox(lowBox) || { x: 0, y: cut, w: W, h: H - cut }, ...(camBox || lowBox ? { free: true } : {}) };
}
// Вырезаем из области источника кусок с нужными пропорциями (как background-size: cover).
// focus — точка, которая должна остаться в кадре: лицо. Без неё режем по центру
export function coverCrop(area, sw, sh, dw, dh, zoom = 1, focus = null) {
  const a = area ? { x: area.x * sw, y: area.y * sh, w: area.w * sw, h: area.h * sh } : { x: 0, y: 0, w: sw, h: sh };
  const k = dw / dh; let w = a.w, h = a.h;
  if (w / h > k) w = h * k; else h = w / k;
  w /= zoom; h /= zoom;
  const even = (v) => Math.max(2, Math.floor(v / 2) * 2);
  const r = { w: even(w), h: even(h) };
  const put = (from, size, cut, at, full) => Math.floor(Math.min(Math.max(0, at === null ? from + (size - cut) / 2 : Math.min(Math.max(from, at), Math.max(from, from + size - cut))), full));
  r.x = put(a.x, a.w, w, focus ? focus.x * sw - w / 2 : null, sw - r.w); r.y = put(a.y, a.h, h, focus ? focus.y * sh - h * 0.42 : null, sh - r.h);
  return r;
}

// Сдвигаем игру вбок, чтобы из-под неё не выглядывал край вебки. Если пришлось бы уехать далеко, оставляем центр
export function dodge(r, cam, sw, sh) {
  if (!cam) return r; const a = cam.x * sw, b = a + cam.w * sw; if (cam.y * sh >= r.y + r.h || (cam.y + cam.h) * sh <= r.y || b <= r.x || a >= r.x + r.w) return r;
  const x = (a + b) / 2 < r.x + r.w / 2 ? Math.ceil(b) : Math.floor(a - r.w); return Math.abs(x - r.x) <= r.w * 0.22 && x >= 0 && x + r.w <= sw ? { ...r, x } : r;
}

// Что где в кадре: отмеченное вручную важнее того, что сервис нашёл сам
export const viewOf = (ch, auto) => (ch && !ch.cam && auto ? { ...ch, cam: auto.cam, focus: auto.focus && !(ch.game && !auto.cam) ? auto.focus : null } : ch);

/* ---------- Таймлайн ---------- */
// Переводит отрезок записи в последовательность кусков готового клипа:
// хук (кадр из кульминации в начале), основная часть, баннер-пауза, ускорение.
export function timeline({ start, end, peak }, preset) {
  const speed = Math.min(1.5, Math.max(0.5, preset.fx.speed || 1)), segs = [];
  let t = 0, hook = null, pause = null;
  const push = (from, to, freeze = 0) => { segs.push({ from, to, freeze, at: t }); t += to - from + freeze; };
  const pk = Math.min(end - 0.5, Math.max(start + 0.5, peak ?? (start + end) / 2));
  if (preset.hook.on && end - start > 8 && pk - start > preset.hook.seconds) {
    const n = Math.min(5, Math.max(0.8, preset.hook.seconds)) * speed, a = Math.max(start, pk - n * 0.4);
    push(a, Math.min(end, a + n)); hook = { from: 0, to: t / speed };
  }
  if (preset.pause.on && preset.pause.file && end - start > 6) {
    const cut = start + (end - start) * Math.min(0.9, Math.max(0.1, preset.pause.at)), n = Math.min(6, Math.max(0.5, preset.pause.seconds)) * speed;
    push(start, cut, n); pause = { from: (t - n) / speed, to: t / speed };
    push(cut, end);
  } else push(start, end);
  const out = (x) => { for (let i = segs.length - 1; i >= 0; i--) { const s = segs[i]; if (x >= s.from && x <= s.to) return (s.at + x - s.from) / speed; } return null; };
  return { segs, speed, total: t / speed, hook, pause, peak: out(pk) ?? 0 };
}
export function mapWords(words, tl) {
  const res = [];
  for (const s of tl.segs) for (const w of words || []) {
    const m = (w.s + w.e) / 2; if (m < s.from || m >= s.to) continue;
    res.push({ t: w.t, s: (s.at + Math.max(w.s, s.from) - s.from) / tl.speed, e: (s.at + Math.min(w.e, s.to) - s.from) / tl.speed });
  }
  return res.sort((a, b) => a.s - b.s);
}
export function groupWords(words, n) {
  const g = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w); const next = words[i + 1];
    if (cur.length >= n || !next || next.s - w.e > 0.6 || /[.!?…]$/.test(w.t)) { g.push({ s: cur[0].s, e: next ? Math.min(w.e + 0.5, next.s) : w.e + 0.5, words: cur }); cur = []; }
  });
  return g;
}

/* ---------- Текст ---------- */
const font = (f, px) => `${px}px "${f}"`;
function wrap(c, words, max) {
  const lines = [[]]; let w = 0; const sp = c.measureText(" ").width;
  for (const x of words) { const k = c.measureText(x).width; if (w && w + sp + k > max) { lines.push([]); w = 0; } lines.at(-1).push(x); w += (w ? sp : 0) + k; }
  return lines;
}
function round(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
// active: индекс подсвеченного слова; accentLast: выделить последнее слово заголовка
function text(c, words, st, cy, { active = -1, accentLast = false, scale = 1 } = {}) {
  let size = st.size; const cx = st.x ?? W / 2, max = W - 130, up = (s) => (st.upper ? s.toUpperCase() : s), list = words.map(up); let lines;
  for (;;) { c.font = font(st.font, size); lines = wrap(c, list, max); if ((lines.length <= 4 && list.every((x) => c.measureText(x).width <= max)) || size <= 30) break; size -= 4; }
  const lh = size * 1.16, sp = c.measureText(" ").width, h = lines.length * lh, widths = lines.map((l) => l.reduce((a, x) => a + c.measureText(x).width, 0) + sp * (l.length - 1));
  c.save(); c.translate(cx, cy); c.scale(scale, scale); c.textBaseline = "middle"; c.textAlign = "left"; c.lineJoin = "round";
  if (st.box) { const bw = Math.max(...widths) + size * 0.7; c.globalAlpha *= 0.82; c.fillStyle = st.boxColor; round(c, -bw / 2, -h / 2 - size * 0.16, bw, h + size * 0.32, size * 0.16); c.fill(); c.globalAlpha /= 0.82; }
  let i = 0;
  lines.forEach((l, j) => {
    let x = -widths[j] / 2; const y = -h / 2 + lh * (j + 0.5) + size * 0.03;
    for (const wd of l) {
      const hot = accentLast ? i === list.length - 1 && list.length > 1 : i === active;
      if (!st.box) { c.strokeStyle = "rgba(0,0,0,.92)"; c.lineWidth = size * 0.17; c.strokeText(wd, x, y); }
      c.fillStyle = hot ? st.accent : st.color; c.fillText(wd, x, y); x += c.measureText(wd).width + sp; i++;
    }
  });
  c.restore(); const bw = Math.max(...widths) + size * 0.7, bh = h + size * 0.32; return { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
}

/* ---------- Хромакей ---------- */
// Делает фон выбранного цвета прозрачным прямо в пикселях RGBA. Сравниваем только оттенок, без яркости: тени на фоне тоже уходят
export function keyOut(d, { color, tol, soft, spill }) {
  const [R, G, B] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)), cb = (r, g, b) => -0.1687 * r - 0.3313 * g + 0.5 * b, cr = (r, g, b) => 0.5 * r - 0.4187 * g - 0.0813 * b, kb = cb(R, G, B), kr = cr(R, G, B), edge = Math.max(0.005, soft), top = Math.max(R, G, B), main = G === top ? 1 : B === top ? 2 : 0, x = main === 0 ? 1 : 0, y = main === 2 ? 1 : 2, near = (tol + edge + 0.3) * 180;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; const q = Math.hypot(cb(d[i], d[i + 1], d[i + 2]) - kb, cr(d[i], d[i + 1], d[i + 2]) - kr), k = (q / 180 - tol) / edge; if (k <= 0) { d[i + 3] = 0; continue; } if (k < 1) d[i + 3] *= k;
    if (spill && q < near) { const m = Math.max(d[i + x], d[i + y]); if (d[i + main] > m) d[i + main] = m; } // цветной ореол по краям
  }
  return d;
}

/* ---------- Частицы поверх кадра ---------- */
export const PARTICLES = { snow: "Снег", sparks: "Искры", dust: "Пыль", hearts: "Сердечки", confetti: "Конфетти", bubbles: "Пузыри" };
function particles(c, t, { type, density }) {
  const r = rng(4242), n = Math.round(density * 1.4);
  for (let i = 0; i < n; i++) {
    const a = r(), b = r(), s = r(), v = 0.4 + r() * 0.8, up = ["sparks", "hearts", "bubbles"].includes(type);
    const k = (b + (t * v) / (type === "dust" ? 26 : 9)) % 1, y = (up ? 1 - k : k) * (H + 80) - 40, x = a * W + Math.sin(t * v * 1.6 + i) * 46;
    c.globalAlpha = (type === "dust" ? 0.35 : 0.8) * Math.sin(Math.PI * k) ** 0.5;
    if (type === "hearts") { const q = 10 + s * 20; c.fillStyle = "#ff5a7d"; c.beginPath(); c.moveTo(x, y + q); c.bezierCurveTo(x - q * 1.7, y - q * 0.2, x - q * 0.7, y - q * 1.3, x, y - q * 0.4); c.bezierCurveTo(x + q * 0.7, y - q * 1.3, x + q * 1.7, y - q * 0.2, x, y + q); c.fill(); continue; }
    if (type === "confetti") { c.save(); c.translate(x, y); c.rotate(t * v * 3 + i); c.scale(1, Math.cos(t * v * 5 + i)); c.fillStyle = `hsl(${Math.floor(s * 6) * 60} 90% 62%)`; c.fillRect(-9, -6, 18, 12); c.restore(); continue; }
    if (type === "bubbles") { const q = 8 + s * 26; c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, q, 0, 7); c.stroke(); c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(x - q * 0.35, y - q * 0.35, q * 0.18, 0, 7); c.fill(); continue; }
    c.fillStyle = type === "sparks" ? `hsl(${20 + s * 30} 100% ${60 + s * 20}%)` : "#fff"; c.beginPath(); c.arc(x, y, (type === "sparks" ? 2 : 3) + s * (type === "dust" ? 3 : 6), 0, 7); c.fill();
  }
  c.globalAlpha = 1;
}

/* ---------- Кадр ---------- */
// assets: { banner, pause } — картинки для drawImage. У живых (видео, GIF) текущий кадр лежит в frame, его заранее ставит seek
const still = (a) => a?.frame || a;
// Где встанет картинка баннер-паузы: своё место или крупно по центру
export const pauseBox = (p, a) => { const k = Math.min((W - 100) / a.width, (H - 420) / a.height), w = p.w || a.width * k, h = (w * a.height) / a.width; return { x: p.x ?? (W - w) / 2, y: p.y ?? (H - h) / 2, w, h }; };
export function createComposer({ preset, clip, hypno, hasGame = false, assets = {}, onHit }) {
  const tl = timeline(clip, preset), L = layout(preset, { hasGame }), groups = groupWords(mapWords(clip.words, tl), Math.max(1, preset.subs.words));
  const title = (clip.title || "").trim().split(/\s+/).filter(Boolean); let sim = hypno && L.mode === "hypno" ? createHypno(hypno, onHit) : null, vig = null;
  return {
    tl, L, boxes: {}, // места слоёв на последнем кадре: по ним редактор рисует рамки
    // Рисует всё, что лежит поверх видео. Область видео остаётся прозрачной
    draw(c, t) {
      const at = (this.boxes = {}); if (L.bottom) { at.cam = L.cam; at.low = L.bottom; }
      if (sim) {
        if (t + 0.2 < sim.time) sim = createHypno(hypno, onHit);
        const n = Math.round((t - sim.time) / DT); if (n > 0) sim.step(Math.min(n, 6000));
        c.save(); if (L.free) { c.beginPath(); c.rect(L.bottom.x, L.bottom.y, L.bottom.w, L.bottom.h); c.rect(L.cam.x, L.cam.y, L.cam.w, L.cam.h); c.clip("evenodd"); } // вебка всегда поверх залипалки
        sim.draw(c, L.bottom.x, L.bottom.y, L.bottom.w, L.bottom.h); c.restore();
      }
      if (preset.fx.vignette) {
        if (!vig) { vig = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.62); vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,.5)"); }
        c.fillStyle = vig; c.fillRect(0, 0, W, H);
      }
      if (preset.particles.on) particles(c, t, preset.particles);
      if (preset.banner.on && assets.banner) { const b = preset.banner, h = (b.w * assets.banner.height) / assets.banner.width; c.globalAlpha = b.opacity; c.drawImage(still(assets.banner), b.x, b.y, b.w, h); c.globalAlpha = 1; at.banner = { x: b.x, y: b.y, w: b.w, h }; }
      const m = preset.mark; if (m.on && m.text) { c.globalAlpha = m.opacity; c.font = font("Montserrat Black", m.size); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.strokeStyle = "rgba(0,0,0,.7)"; c.lineWidth = m.size * 0.14; c.strokeText(m.text, m.x, m.y); c.fillStyle = "#fff"; c.fillText(m.text, m.x, m.y); c.globalAlpha = 1; const w = c.measureText(m.text).width + m.size * 0.5; at.mark = { x: m.x - w / 2, y: m.y - m.size * 0.7, w, h: m.size * 1.4 }; }
      const T = preset.title; if (T.on && title.length && (!T.seconds || t < T.seconds)) at.title = text(c, title, T, T.y, { accentLast: true, scale: t < 0.25 ? 0.7 + 0.3 * Math.sin((t / 0.25) * 1.57) : 1 });
      if (preset.subs.on) { const g = groups.find((g) => t >= g.s && t < g.e); if (g) { const q = Math.min(1, (t - g.s) / 0.12); at.subs = text(c, g.words.map((w) => w.t), preset.subs, preset.subs.y, { active: g.words.findLastIndex((w) => t >= w.s), scale: 0.86 + 0.14 * q }); } }
      if (tl.pause && assets.pause && t >= tl.pause.from && t < tl.pause.to) {
        c.fillStyle = `rgba(0,0,0,${preset.pause.dim ?? 0.55})`; c.fillRect(0, 0, W, H); const b = (at.pause = pauseBox(preset.pause, assets.pause)); c.drawImage(still(assets.pause), b.x, b.y, b.w, b.h);
      }
      const edge = tl.hook ? tl.hook.to : 0, f = t - edge; if (preset.fx.flash && f >= 0 && f < 0.22) { c.fillStyle = `rgba(255,255,255,${0.75 * (1 - f / 0.22)})`; c.fillRect(0, 0, W, H); }
    },
    // Ставит живым картинкам нужный кадр. Баннер идёт по кругу, баннер-пауза играет с начала
    async seek(t) { await assets.banner?.seek?.(t); if (tl.pause && t >= tl.pause.from && t < tl.pause.to) await assets.pause?.seek?.(t - tl.pause.from); },
    // Увеличение видео в момент t (плавный наезд или удар на кульминации)
    zoom(t) { const z = preset.fx.zoom; if (z === "slow") return 1 + 0.08 * (t / Math.max(1, tl.total)); if (z === "punch") { const d = t - tl.peak; return d >= 0 && d < 1.2 ? 1.16 : 1; } return 1; },
  };
}
