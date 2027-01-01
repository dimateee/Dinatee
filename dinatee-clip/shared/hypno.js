// «Залипалки»: детерминированные симуляции. Один и тот же код рисует живой
// предпросмотр в браузере и кадры на сервере, поэтому картинка совпадает.
// Координаты: центр (0,0), радиус сцены 1. Шаг симуляции фиксированный, 1/60 с.

export const DT = 1 / 60;
const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PALETTES = {
  neon: { name: "Неон", bg: ["#160a3c", "#3a0f45"], c: ["#3df2b0", "#35a8ff", "#6a5cff", "#c04bff", "#ff3d9a"] },
  ember: { name: "Угли", bg: ["#140606", "#3a0d0a"], c: ["#ffd29a", "#ff9a4d", "#ff6a3d", "#ff3b3b", "#b81d3a"] },
  acid: { name: "Кислота", bg: ["#07130a", "#12261a"], c: ["#d7ff3d", "#7dff4a", "#22e38f", "#ff4fd8", "#ffe14a"] },
  ice: { name: "Лёд", bg: ["#050b18", "#0e2338"], c: ["#ffffff", "#b9ecff", "#62c8ff", "#3c86ff", "#8f9bff"] },
  candy: { name: "Конфета", bg: ["#1d0b24", "#3b1238"], c: ["#ffd1ec", "#ff8fc7", "#ff5fa2", "#b18cff", "#7fe3ff"] },
  rainbow: { name: "Радуга", bg: ["#050507", "#121219"], c: ["#ff4a4a", "#ffb03a", "#f6f04a", "#4ae07a", "#4aa8ff", "#b66bff"] },
  mono: { name: "Ч/б", bg: ["#050505", "#161616"], c: ["#ffffff", "#d8d8d8", "#a9a9a9", "#7c7c7c"] },
};

const mix = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function shade(list, t, alpha = 1) {
  const x = (((t % 1) + 1) % 1) * list.length;
  const i = Math.floor(x) % list.length;
  const A = hex(list[i]);
  const B = hex(list[(i + 1) % list.length]);
  const k = x - Math.floor(x);
  return `rgba(${A.map((v, j) => Math.round(mix(v, B[j], k))).join(",")},${alpha})`;
}
const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, Math.max(r, 0.0005), 0, TAU); c.fill(); };
// Свечение рисуем широкими полупрозрачными линиями: shadowBlur на сервере в разы медленнее
function glowStroke(c, color, w, glow) {
  const a = c.globalAlpha;
  c.strokeStyle = color;
  if (glow > 0) {
    c.globalAlpha = a * 0.1 * glow; c.lineWidth = w * 4.5; c.stroke();
    c.globalAlpha = a * 0.2 * glow; c.lineWidth = w * 2.4; c.stroke();
  }
  c.globalAlpha = a; c.lineWidth = w; c.stroke();
}

// Отскок от окружности изнутри. Возвращает true, если был удар
function bounce(b, R, min, rand) {
  const d = Math.hypot(b.x, b.y);
  if (d + b.r < R) return false;
  const nx = b.x / (d || 1), ny = b.y / (d || 1);
  const vn = b.vx * nx + b.vy * ny;
  b.x = nx * (R - b.r - 1e-4); b.y = ny * (R - b.r - 1e-4);
  if (vn <= 0) return false;
  b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny;
  const a = (rand() - 0.5) * 0.35, cs = Math.cos(a), sn = Math.sin(a);
  [b.vx, b.vy] = [b.vx * cs - b.vy * sn, b.vx * sn + b.vy * cs];
  const v = Math.hypot(b.vx, b.vy) || 1, k = Math.min(Math.max(v, min), min * 1.7) / v;
  b.vx *= k; b.vy *= k;
  return true;
}
const fall = (b, g) => { b.vy += g * DT; b.x += b.vx * DT; b.y += b.vy * DT; };
const launch = (rand, r, v) => { const a = rand() * TAU; return { x: (rand() - 0.5) * 0.1, y: (rand() - 0.5) * 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r }; };

const P = { count: "Количество", speed: "Скорость", size: "Размер", gravity: "Притяжение", glow: "Свечение" };
const range = (label, min, max, step, def) => ({ label, min, max, step, def });

const TYPES = {
  rings: {
    name: "Шарик в кольцах",
    params: { count: range("Колец", 3, 9, 1, 6), gap: range("Проём, °", 25, 100, 1, 52), speed: range(P.speed, 0.4, 2, 0.05, 1), size: range("Размер шара", 0.04, 0.12, 0.005, 0.065), gravity: range(P.gravity, 0, 3, 0.1, 1.3) },
    make(p, rand) {
      const slot = (i) => 0.34 + (0.64 * i) / Math.max(1, p.count - 1);
      const ring = (i, r) => ({ r, a: rand() * TAU, w: (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.8) * p.speed, hue: i });
      let n = p.count;
      const rings = Array.from({ length: p.count }, (_, i) => ring(i, slot(i)));
      const ball = launch(rand, p.size, 0.9 * p.speed);
      const trail = [], sparks = [];
      const gap = (p.gap * Math.PI) / 180;
      return {
        step() {
          fall(ball, p.gravity * p.speed);
          rings.forEach((r, i) => { r.a += r.w * DT; r.r += (slot(i) - r.r) * 0.06; });
          const R = rings[0];
          const d = Math.hypot(ball.x, ball.y);
          if (d + ball.r >= R.r) {
            const off = Math.abs(((Math.atan2(ball.y, ball.x) - R.a + Math.PI * 5) % TAU) - Math.PI);
            if (off < gap / 2 - 0.02) {
              for (let i = 0; i < 46; i++) { const a = R.a + gap / 2 + rand() * (TAU - gap), v = 0.2 + rand() * 0.7; sparks.push({ x: Math.cos(a) * R.r, y: Math.sin(a) * R.r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 1, hue: R.hue }); }
              rings.shift(); rings.push(ring(n++, 1.35));
            } else bounce(ball, R.r, 0.75 * p.speed, rand);
          }
          trail.push([ball.x, ball.y]); if (trail.length > 26) trail.shift();
          for (const s of sparks) { s.x += s.vx * DT; s.y += s.vy * DT; s.vy += 0.8 * DT; s.t -= DT * 1.3; }
          while (sparks.length && sparks[0].t <= 0) sparks.shift();
        },
        draw(c, pal, glow) {
          c.lineCap = "round";
          for (const r of rings) {
            if (r.r > 1.12) continue;
            c.globalAlpha = Math.min(1, (1.12 - r.r) * 9);
            c.beginPath(); c.arc(0, 0, r.r, r.a + gap / 2, r.a + TAU - gap / 2);
            glowStroke(c, shade(pal.c, r.hue / 6.5), 0.024, glow);
            for (const e of [gap / 2, -gap / 2]) dot(c, Math.cos(r.a + e) * r.r, Math.sin(r.a + e) * r.r, 0.019, "#fff");
          }
          c.globalAlpha = 1;
          for (const s of sparks) { c.globalAlpha = Math.max(0, s.t); dot(c, s.x, s.y, 0.012 * s.t + 0.003, shade(pal.c, s.hue / 6.5)); }
          trail.forEach(([x, y], i) => { c.globalAlpha = (i / trail.length) * 0.35; dot(c, x, y, ball.r * (0.35 + 0.6 * (i / trail.length)), "#fff"); });
          c.globalAlpha = 1;
          cat(c, ball);
        },
      };
    },
  },
  echo: {
    name: "Эхо шара",
    params: { count: range("Следов", 40, 260, 10, 150), speed: range(P.speed, 0.4, 2, 0.05, 1), size: range("Рост за удар", 0, 0.04, 0.002, 0.014), gravity: range(P.gravity, 0, 3, 0.1, 1.1) },
    make(p, rand) {
      const ball = launch(rand, 0.09, 1.05 * p.speed), tr = []; let k = 0, pulse = 0;
      return {
        step() {
          fall(ball, p.gravity * p.speed);
          if (bounce(ball, 1, 0.85 * p.speed, rand)) { ball.r += p.size; pulse = 1; if (ball.r > 0.52) ball.r = 0.09; }
          pulse *= 0.94;
          if (k++ % 2 === 0) { tr.push([ball.x, ball.y, ball.r, k]); if (tr.length > p.count) tr.shift(); }
        },
        draw(c, pal, glow) {
          tr.forEach(([x, y, r, n], i) => {
            c.globalAlpha = 0.25 + (0.75 * i) / tr.length;
            c.beginPath(); c.arc(x, y, r, 0, TAU);
            c.fillStyle = shade([pal.bg[0], pal.c[1]], 0.12, 0.35); c.fill();
            c.strokeStyle = shade(pal.c, n / 520); c.lineWidth = 0.007; c.stroke();
          });
          c.globalAlpha = 1;
          dot(c, ball.x, ball.y, ball.r, pal.c[0]);
          c.beginPath(); c.arc(0, 0, 1, 0, TAU); glowStroke(c, shade(pal.c, k / 900), 0.012 + 0.02 * pulse, glow);
        },
      };
    },
  },
  lasers: {
    name: "Лазерная битва",
    params: { count: range("Бойцов", 1, 5, 1, 2), speed: range(P.speed, 0.4, 2, 0.05, 1), size: range("Размер шара", 0.02, 0.1, 0.005, 0.05), gravity: range(P.gravity, 0, 3, 0.1, 0.5), lines: range("Лучей", 8, 70, 1, 34) },
    make(p, rand) {
      const balls = Array.from({ length: p.count }, (_, i) => ({ ...launch(rand, p.size, 1.1 * p.speed), hits: [], hue: i / p.count }));
      return {
        step() {
          for (const b of balls) {
            fall(b, p.gravity * p.speed);
            if (bounce(b, 1, 0.9 * p.speed, rand)) { const d = Math.hypot(b.x, b.y); b.hits.push([b.x / d, b.y / d]); if (b.hits.length > p.lines) b.hits.shift(); }
          }
          for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
            if (d >= a.r + b.r) continue;
            const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (rel <= 0) continue;
            a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny;
            const big = a.hits.length > b.hits.length ? a : b; big.hits.splice(0, 3);
          }
        },
        draw(c, pal, glow) {
          c.lineCap = "round";
          for (const b of balls) for (const h of b.hits) {
            c.globalAlpha = 0.8; c.beginPath(); c.moveTo(h[0], h[1]); c.lineTo(b.x, b.y); glowStroke(c, shade(pal.c, b.hue), 0.006, glow);
          }
          c.globalAlpha = 1;
          c.beginPath(); c.arc(0, 0, 1, 0, TAU); glowStroke(c, "rgba(255,255,255,.9)", 0.01, glow * 0.6);
          for (const b of balls) { dot(c, b.x, b.y, b.r * 1.25, "#fff"); dot(c, b.x, b.y, b.r, shade(pal.c, b.hue)); }
        },
      };
    },
  },
  comet: {
    name: "Комета в кольцах",
    params: { count: range("Колец", 3, 12, 1, 8), speed: range(P.speed, 0.3, 2, 0.05, 1), size: range("Хвост", 40, 320, 10, 200), petals: range("Лепестков", 2, 9, 1, 5) },
    make(p, rand) {
      let t = rand() * 50; const k = p.petals + 0.137 + rand() * 0.1, tr = [];
      const spin = Array.from({ length: p.count }, () => [rand() * TAU, (rand() - 0.5) * 1.4, 8 + Math.floor(rand() * 40)]);
      return {
        step() {
          t += DT * p.speed;
          const r = 0.2 + 0.74 * Math.abs(Math.cos((t * k) / 2.6)), a = t * 1.15;
          tr.push([Math.cos(a) * r, Math.sin(a) * r]); if (tr.length > p.size) tr.shift();
        },
        draw(c, pal, glow) {
          spin.forEach(([a, w, n], i) => {
            const r = 0.2 + (0.8 * (i + 1)) / p.count, rot = a + w * t; c.globalAlpha = 0.5;
            c.strokeStyle = shade(pal.c, i / p.count + t * 0.03); c.lineWidth = 0.02 + 0.012 * Math.sin(t * 2 + i); c.beginPath();
            for (let j = 0; j < n; j++) { const s = rot + (j * TAU) / n; c.moveTo(Math.cos(s) * r, Math.sin(s) * r); c.arc(0, 0, r, s, s + (TAU / n) * 0.55); }
            c.stroke();
          });
          c.lineCap = "round";
          for (let i = 1; i < tr.length; i++) { c.globalAlpha = (i / tr.length) ** 1.5; c.beginPath(); c.moveTo(...tr[i - 1]); c.lineTo(...tr[i]); c.strokeStyle = shade(pal.c, i / tr.length + 0.1); c.lineWidth = 0.008 + 0.05 * (i / tr.length); c.stroke(); }
          c.globalAlpha = 1; const h = tr.at(-1) || [0, 0];
          dot(c, h[0], h[1], 0.09, `rgba(255,255,255,${0.16 * glow})`); dot(c, h[0], h[1], 0.045, "#fff");
        },
      };
    },
  },
  split: {
    name: "Размножение",
    params: { count: range("Максимум шаров", 20, 220, 10, 120), speed: range(P.speed, 0.4, 2, 0.05, 1), size: range("Размер шара", 0.02, 0.09, 0.005, 0.04), gravity: range(P.gravity, 0, 3, 0.1, 1.6) },
    make(p, rand) {
      let balls = [{ ...launch(rand, p.size, p.speed), hue: 0 }], flash = 0, wait = 0;
      return {
        step() {
          flash *= 0.95; if (wait > 0) wait -= DT;
          const born = [];
          for (const b of balls) {
            fall(b, p.gravity * p.speed);
            if (bounce(b, 1, 0.8 * p.speed, rand) && balls.length + born.length < p.count && wait <= 0) born.push({ ...launch(rand, p.size, p.speed), hue: b.hue + 0.035 });
          }
          balls.push(...born); if (born.length) wait = 0.12;
          if (balls.length >= p.count) { flash = 1; balls = [{ ...balls[0], hue: rand() }]; }
        },
        draw(c, pal, glow) {
          if (flash > 0.02) dot(c, 0, 0, 1, `rgba(255,255,255,${flash * 0.6})`);
          for (const b of balls) { if (glow > 0) dot(c, b.x, b.y, b.r * 1.7, shade(pal.c, b.hue, 0.16 * glow)); dot(c, b.x, b.y, b.r, shade(pal.c, b.hue)); dot(c, b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.28, "rgba(255,255,255,.75)"); }
          c.beginPath(); c.arc(0, 0, 1, 0, TAU); glowStroke(c, "#fff", 0.012, glow);
        },
      };
    },
  },
  spiro: {
    name: "Спирограф",
    params: { count: range("Слоёв", 1, 4, 1, 2), speed: range(P.speed, 0.3, 2, 0.05, 1), size: range("Длина нити", 200, 1400, 50, 900), petals: range("Лепестков", 3, 13, 1, 7) },
    make(p, rand) {
      let t = 0; const L = Array.from({ length: p.count }, (_, i) => ({ k: p.petals + i + 0.02 + rand() * 0.05, d: 0.25 + rand() * 0.2, ph: rand() * TAU, pts: [] }));
      const at = (l, t) => { const a = t * 2.2 + l.ph, R = 0.98 - l.d; return [R * Math.cos(a) + l.d * Math.cos(a * l.k), R * Math.sin(a) - l.d * Math.sin(a * l.k)]; };
      return {
        step() { for (let i = 0; i < 2; i++) { t += (DT * p.speed) / 2; for (const l of L) { l.pts.push(at(l, t)); if (l.pts.length > p.size) l.pts.shift(); } } },
        draw(c, pal, glow) {
          c.lineCap = "round";
          L.forEach((l, j) => {
            const n = l.pts.length, step = 12;
            for (let i = 0; i < n - 1; i += step) { c.globalAlpha = 0.2 + 0.8 * (i / n); c.beginPath(); c.moveTo(...l.pts[i]); for (let q = 1; q <= step && i + q < n; q++) c.lineTo(...l.pts[i + q]); c.strokeStyle = shade(pal.c, i / n + j * 0.35 + t * 0.05); c.lineWidth = 0.009; c.stroke(); }
            c.globalAlpha = 1; const h = l.pts.at(-1); if (h) { dot(c, h[0], h[1], 0.07, `rgba(255,255,255,${0.15 * glow})`); dot(c, h[0], h[1], 0.03, "#fff"); }
          });
        },
      };
    },
  },
  rhythm: {
    name: "Полиритм",
    params: { count: range("Дорожек", 6, 22, 1, 14), speed: range(P.speed, 0.3, 2, 0.05, 1), size: range("Размер шара", 0.01, 0.05, 0.002, 0.026) },
    make(p) {
      let t = 0; const hit = new Array(p.count).fill(0), side = new Array(p.count).fill(0);
      return {
        step() { t += DT * p.speed; for (let i = 0; i < p.count; i++) { const s = Math.floor(t * (1.05 - i * 0.022)); if (s !== side[i]) { side[i] = s; hit[i] = 1; } hit[i] *= 0.95; } },
        draw(c, pal, glow) {
          c.lineCap = "round"; c.save(); c.translate(0, 0.42); c.scale(1, 1.15);
          for (let i = 0; i < p.count; i++) {
            const r = 0.14 + (0.84 * i) / (p.count - 1), col = shade(pal.c, i / p.count), x = t * (1.05 - i * 0.022), f = x - Math.floor(x), a = Math.PI * (Math.floor(x) % 2 ? 1 - f : f);
            c.globalAlpha = 0.25 + 0.75 * hit[i]; c.beginPath(); c.arc(0, 0, r, Math.PI, TAU); glowStroke(c, col, 0.007 + 0.006 * hit[i], glow * hit[i]);
            c.globalAlpha = 1; dot(c, -Math.cos(a) * r, -Math.sin(a) * r, p.size * (1 + hit[i] * 0.7), "#fff");
          }
          c.restore();
        },
      };
    },
  },
  tunnel: {
    name: "Гипнотуннель",
    params: { count: range("Слоёв", 8, 34, 1, 20), speed: range(P.speed, 0.2, 2, 0.05, 0.8), sides: range("Углов", 3, 9, 1, 6), twist: range("Закрутка", 0, 2, 0.05, 0.7) },
    make(p, rand) {
      let t = rand() * 10;
      return {
        step() { t += DT * p.speed; },
        draw(c, pal, glow) {
          c.lineJoin = "round";
          for (let i = p.count - 1; i >= 0; i--) {
            const z = (i + ((t * 2.2) % 1)) / p.count, r = 1.12 * z ** 1.6, n = i - Math.floor(t * 2.2), a = Math.sin(t * 0.5) * p.twist * 2 * (1 - z) + t * 0.25;
            c.beginPath(); for (let s = 0; s <= p.sides; s++) { const q = a + (s * TAU) / p.sides; c[s ? "lineTo" : "moveTo"](Math.cos(q) * r, Math.sin(q) * r); }
            c.globalAlpha = Math.min(1, (1 - z) * 5) * Math.min(1, z * 6);
            glowStroke(c, shade(pal.c, n * 0.07), 0.006 + 0.032 * z, glow * 0.8);
          }
          c.globalAlpha = 1;
        },
      };
    },
  },
};

// Мордочка-талисман вместо обычного шарика
function cat(c, b) {
  const r = b.r; c.save(); c.translate(b.x, b.y); c.fillStyle = "#fff7e6";
  c.beginPath(); c.moveTo(-r * 0.95, -r * 0.2); c.lineTo(-r * 0.82, -r * 1.35); c.lineTo(-r * 0.1, -r * 0.85); c.lineTo(r * 0.1, -r * 0.85); c.lineTo(r * 0.82, -r * 1.35); c.lineTo(r * 0.95, -r * 0.2); c.fill();
  dot(c, 0, 0, r, "#fff7e6"); dot(c, -r * 0.36, -r * 0.05, r * 0.14, "#1b1420"); dot(c, r * 0.36, -r * 0.05, r * 0.14, "#1b1420");
  c.strokeStyle = "#1b1420"; c.lineWidth = r * 0.09; c.lineCap = "round"; c.beginPath(); c.arc(-r * 0.13, r * 0.25, r * 0.13, 0, Math.PI); c.arc(r * 0.13, r * 0.25, r * 0.13, Math.PI, 0, true); c.stroke(); c.restore();
}

export const HYPNO_TYPES = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, { name: v.name, params: v.params }]));
export const defaultParams = (type) => Object.fromEntries(Object.entries(TYPES[type].params).map(([k, d]) => [k, d.def]));

export function randomHypno(seed = Math.floor(Math.random() * 1e9)) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const type = pick(Object.keys(TYPES)), params = {};
  for (const [k, d] of Object.entries(TYPES[type].params)) {
    const lo = mix(d.min, d.def, 0.35), hi = mix(d.max, d.def, 0.35);
    params[k] = +(Math.round((lo + r() * (hi - lo)) / d.step) * d.step).toFixed(4);
  }
  return { type, palette: pick(Object.keys(PALETTES)), glow: +(0.5 + r() * 0.8).toFixed(2), seed: Math.floor(r() * 1e9), params };
}

export function createHypno(cfg) {
  const T = TYPES[cfg.type] || TYPES.rings, params = { ...defaultParams(TYPES[cfg.type] ? cfg.type : "rings") };
  for (const [k, d] of Object.entries(T.params)) { const v = Number(cfg.params?.[k]); if (Number.isFinite(v)) params[k] = Math.min(d.max, Math.max(d.min, v)); }
  const rand = rng(cfg.seed || 1), pal = PALETTES[cfg.palette] || PALETTES.neon, sim = T.make(params, rand), sr = rng((cfg.seed || 1) ^ 0x5bd1e995);
  const stars = Array.from({ length: 46 }, () => [sr(), sr(), 0.0008 + sr() * 0.0022, sr() * TAU]);
  let t = 0;
  return {
    get time() { return t; },
    step(n = 1) { for (let i = 0; i < n; i++) { sim.step(); t += DT; } },
    draw(c, x, y, w, h) {
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      const g = c.createLinearGradient(x, y, x + w * 0.5, y + h); g.addColorStop(0, pal.bg[0]); g.addColorStop(1, pal.bg[1]); c.fillStyle = g; c.fillRect(x, y, w, h);
      for (const [sx, sy, r, ph] of stars) { c.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.4 + ph); dot(c, x + sx * w, y + sy * h, r * w, "#fff"); }
      c.globalAlpha = 1; const s = Math.min(w, h) * 0.445; c.translate(x + w / 2, y + h / 2); c.scale(s, s); sim.draw(c, pal, cfg.glow ?? 0.8); c.restore();
    },
  };
}

// Залипалка по настройке пресета: новая, случайная из своих или конкретная
export function chooseHypno(preset, own, seed) { const p = preset.hypno.pick; if (p === "random" || !own.length) return randomHypno(seed); if (p === "saved") return own[Math.floor(rng(seed)() * own.length)]; return own.find((h) => h.id === +p) || randomHypno(seed); }
