// Сборка кадра 1080×1920. Всё, кроме самого видео, рисует этот файл,
// и в редакторе, и на сервере при рендере.
import { W, H } from "./preset.js";
import { createHypno, rng, DT } from "./hypno.js";

/* ---------- Геометрия ---------- */
// Какие области кадра занимает видео. hasGame: есть ли в записи игра рядом с вебкой
export function layout(preset, { hasGame = false } = {}) {
  let mode = preset.layout.mode;
  if (mode === "auto") mode = hasGame ? "game" : "hypno";
  const cut = Math.round((H * Math.min(0.75, Math.max(0.2, preset.layout.split))) / 2) * 2;
  if (mode === "full" || mode === "crop") return { mode, cam: { x: 0, y: 0, w: W, h: H }, bottom: null };
  return { mode, cam: { x: 0, y: 0, w: W, h: cut }, bottom: { x: 0, y: cut, w: W, h: H - cut } };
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
  let size = st.size; const max = W - 130, up = (s) => (st.upper ? s.toUpperCase() : s), list = words.map(up); let lines;
  for (;;) { c.font = font(st.font, size); lines = wrap(c, list, max); if ((lines.length <= 4 && list.every((x) => c.measureText(x).width <= max)) || size <= 30) break; size -= 4; }
  const lh = size * 1.16, sp = c.measureText(" ").width, h = lines.length * lh, widths = lines.map((l) => l.reduce((a, x) => a + c.measureText(x).width, 0) + sp * (l.length - 1));
  c.save(); c.translate(W / 2, cy); c.scale(scale, scale); c.textBaseline = "middle"; c.textAlign = "left"; c.lineJoin = "round";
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
  c.restore(); return h;
}

/* ---------- Частицы поверх кадра ---------- */
export const PARTICLES = { snow: "Снег", sparks: "Искры", dust: "Пыль", hearts: "Сердечки" };
function particles(c, t, { type, density }) {
  const r = rng(4242), n = Math.round(density * 1.4);
  for (let i = 0; i < n; i++) {
    const a = r(), b = r(), s = r(), v = 0.4 + r() * 0.8, up = type === "sparks" || type === "hearts";
    const k = (b + (t * v) / (type === "dust" ? 26 : 9)) % 1, y = (up ? 1 - k : k) * (H + 80) - 40, x = a * W + Math.sin(t * v * 1.6 + i) * 46;
    c.globalAlpha = (type === "dust" ? 0.35 : 0.8) * Math.sin(Math.PI * k) ** 0.5;
    if (type === "hearts") { const q = 10 + s * 20; c.fillStyle = "#ff5a7d"; c.beginPath(); c.moveTo(x, y + q); c.bezierCurveTo(x - q * 1.7, y - q * 0.2, x - q * 0.7, y - q * 1.3, x, y - q * 0.4); c.bezierCurveTo(x + q * 0.7, y - q * 1.3, x + q * 1.7, y - q * 0.2, x, y + q); c.fill(); continue; }
    c.fillStyle = type === "sparks" ? `hsl(${20 + s * 30} 100% ${60 + s * 20}%)` : "#fff"; c.beginPath(); c.arc(x, y, (type === "sparks" ? 2 : 3) + s * (type === "dust" ? 3 : 6), 0, 7); c.fill();
  }
  c.globalAlpha = 1;
}

/* ---------- Кадр ---------- */
// assets: { banner, pause } — картинки, готовые для drawImage
export function createComposer({ preset, clip, hypno, hasGame = false, assets = {} }) {
  const tl = timeline(clip, preset), L = layout(preset, { hasGame }), groups = groupWords(mapWords(clip.words, tl), Math.max(1, preset.subs.words));
  const title = (clip.title || "").trim().split(/\s+/).filter(Boolean); let sim = hypno && L.mode === "hypno" ? createHypno(hypno) : null, vig = null;
  return {
    tl, L,
    // Рисует всё, что лежит поверх видео. Область видео остаётся прозрачной
    draw(c, t) {
      if (sim) {
        if (t + 0.2 < sim.time) sim = createHypno(hypno);
        const n = Math.round((t - sim.time) / DT); if (n > 0) sim.step(Math.min(n, 6000));
        sim.draw(c, L.bottom.x, L.bottom.y, L.bottom.w, L.bottom.h);
      }
      if (preset.fx.vignette) {
        if (!vig) { vig = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.62); vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,.5)"); }
        c.fillStyle = vig; c.fillRect(0, 0, W, H);
      }
      if (preset.particles.on) particles(c, t, preset.particles);
      if (preset.banner.on && assets.banner) { const b = preset.banner, k = assets.banner.height / assets.banner.width; c.globalAlpha = b.opacity; c.drawImage(assets.banner, b.x, b.y, b.w, b.w * k); c.globalAlpha = 1; }
      const m = preset.mark; if (m.on && m.text) { c.globalAlpha = m.opacity; c.font = font("Montserrat Black", m.size); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.strokeStyle = "rgba(0,0,0,.7)"; c.lineWidth = m.size * 0.14; c.strokeText(m.text, m.x, m.y); c.fillStyle = "#fff"; c.fillText(m.text, m.x, m.y); c.globalAlpha = 1; }
      const T = preset.title; if (T.on && title.length && (!T.seconds || t < T.seconds)) text(c, title, T, T.y, { accentLast: true, scale: t < 0.25 ? 0.7 + 0.3 * Math.sin((t / 0.25) * 1.57) : 1 });
      if (preset.subs.on) { const g = groups.find((g) => t >= g.s && t < g.e); if (g) { const q = Math.min(1, (t - g.s) / 0.12); text(c, g.words.map((w) => w.t), preset.subs, preset.subs.y, { active: g.words.findLastIndex((w) => t >= w.s), scale: 0.86 + 0.14 * q }); } }
      if (tl.pause && assets.pause && t >= tl.pause.from && t < tl.pause.to) {
        c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(0, 0, W, H); const i = assets.pause, k = Math.min((W - 100) / i.width, (H - 420) / i.height); c.drawImage(i, (W - i.width * k) / 2, (H - i.height * k) / 2, i.width * k, i.height * k);
      }
      const edge = tl.hook ? tl.hook.to : 0, f = t - edge; if (preset.fx.flash && f >= 0 && f < 0.22) { c.fillStyle = `rgba(255,255,255,${0.75 * (1 - f / 0.22)})`; c.fillRect(0, 0, W, H); }
    },
    // Увеличение видео в момент t (плавный наезд или удар на кульминации)
    zoom(t) { const z = preset.fx.zoom; if (z === "slow") return 1 + 0.08 * (t / Math.max(1, tl.total)); if (z === "punch") { const d = t - tl.peak; return d >= 0 && d < 1.2 ? 1.16 : 1; } return 1; },
  };
}
