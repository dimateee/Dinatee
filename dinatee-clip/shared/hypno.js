// «Залипалки»: детерминированные симуляции. Один и тот же код рисует живой
// предпросмотр в браузере и кадры на сервере, поэтому картинка совпадает.
// Координаты: центр (0,0), радиус сцены 1. Шаг симуляции фиксированный, 1/60 с.

export const DT = 1 / 60;
const TAU = Math.PI * 2, RAD = Math.PI / 180;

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
  copper: { name: "Медь", bg: ["#0d0808", "#1f0f10"], c: ["#ffd9a0", "#ffb469", "#f0843f", "#c9552f"] },
  mint: { name: "Мята", bg: ["#04211f", "#0b3a37"], c: ["#d8fff1", "#8ff0d4", "#4fcfb8", "#2a9d93"] },
  peach: { name: "Персик", bg: ["#170a14", "#2c1226"], c: ["#ffd3e6", "#ff9fc4", "#ffe08a", "#ffc2a1"] },
  galaxy: { name: "Галактика", bg: ["#07051a", "#1a0b38"], c: ["#b9a5ff", "#7f6bff", "#4f8dff", "#e07bff", "#ff8fd8"] },
  lava: { name: "Лава", bg: ["#0a0505", "#230a06"], c: ["#fff0b0", "#ffb52e", "#ff6a1f", "#e0261c", "#7a1030", "#1fae63"] },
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

// Угол от середины проёма: от −π до π
const turn = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
// Осколки: общий запас на все виды залипалок
function shards(rand, power) {
  const list = [];
  return {
    add(x, y, n, hue, v = 0.6, r = 0.013) { for (let i = 0, k = Math.round(n * power); i < k && list.length < 700; i++) { const a = rand() * TAU, q = v * (0.3 + rand() * 0.9); list.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 1, hue, r: r * (0.6 + rand() * 0.8) }); } },
    ring(r, from, to, n, hue) { for (let i = 0, k = Math.round(n * power); i < k && list.length < 700; i++) { const a = from + rand() * (to - from), q = 0.1 + rand() * 0.6; list.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 1, hue, r: 0.012 * (0.6 + rand() * 0.8) }); } },
    step() { for (const s of list) { s.x += s.vx * DT; s.y += s.vy * DT; s.vy += 0.9 * DT; s.t -= DT * 1.15; } while (list.length && list[0].t <= 0) list.shift(); },
    draw(c, pal) { for (const s of list) { if (s.t <= 0) continue; c.globalAlpha = Math.min(1, s.t * 1.3); dot(c, s.x, s.y, s.r * (0.3 + 0.7 * s.t), shade(pal.c, s.hue)); } c.globalAlpha = 1; },
  };
}
// След за шаром
function tail(len, power) {
  const list = [], max = Math.round(len * power);
  return { add(b) { list.push([b.x, b.y]); if (list.length > max) list.shift(); }, clear() { list.length = 0; }, draw(c, r, color = "#fff", a = 0.35) { list.forEach(([x, y], i) => { const k = i / list.length; c.globalAlpha = k * a; dot(c, x, y, r * (0.35 + 0.6 * k), color); }); c.globalAlpha = 1; } };
}

const P = { speed: "Скорость", gravity: "Притяжение" };
// tab — вкладка настройки: shape фигура, move движение, ball шарик, color цвета, fx эффекты
const range = (label, min, max, step, def, tab = "shape", unit = "") => ({ label, min, max, step, def, tab, unit });
const share = (label, max, def, tab) => range(label, 0, max, 0.05, def, tab, "%");
const speed = (def = 1) => range(P.speed, 0.3, 2.5, 0.05, def, "move", "×"), gravity = (def) => range(P.gravity, 0, 3, 0.1, def, "move"), ballSize = (def, max = 0.12) => range("Размер шара", 0.02, max, 0.002, def, "ball", "%");
const trail = (def = 1) => share("Хвост", 3, def, "ball"), sparks = (def = 1) => share("Осколки", 3, def, "fx");
export const SKINS = ["Кот", "Шар", "Глаз", "Планета", "Смайл", "Звезда"];
const skin = (def = 0) => ({ label: "Персонаж", options: SKINS, min: 0, max: SKINS.length - 1, step: 1, def, tab: "ball", unit: "" });
// Настройки, которые есть у каждой залипалки
const COMMON = { zoom: range("Размер фигуры", 0.6, 1.5, 0.05, 1, "shape", "%"), flow: range("Перелив цветов", 0, 1, 0.02, 0, "color", "%"), stars: share("Звёзды на фоне", 2, 1, "fx") };

const TYPES = {
  escape: {
    name: "Побег из колец", tab: "Кольца", sound: true, about: "Шарик пробивает кольца по одному, кольцо осыпается, на его место приходит следующее",
    params: { count: range("Колец", 8, 60, 1, 36), inner: range("Пустота в центре", 0.14, 0.5, 0.01, 0.26, "shape", "%"), thick: range("Толщина", 0.2, 1, 0.02, 0.62, "shape", "%"), gap: range("Проём", 20, 110, 1, 44, "shape", "°"), spiral: range("Спираль", -24, 24, 1, 9, "shape", "°"), speed: speed(1.2), spin: range("Вращение", -2, 2, 0.05, 0.6, "move"), gravity: gravity(0.9), size: ballSize(0.06), skin: skin(), trail: trail(), sparks: sparks() },
    make(p, rand, hit) {
      const g = p.gap * RAD, sp = p.spiral * RAD, slot = (i) => p.inner + ((1 - p.inner) * i) / (p.count - 1), step = (1 - p.inner) / (p.count - 1);
      let n = p.count, rot = rand() * TAU, kick = 0; const rings = Array.from({ length: n }, (_, i) => ({ r: slot(i), k: i })), ball = launch(rand, Math.min(p.size, p.inner * 0.45), 0.8 * p.speed), bits = shards(rand, p.sparks), tr = tail(24, p.trail), at = (r) => rot + r.k * sp;
      return {
        step() {
          rot += p.spin * DT; kick *= 0.9; fall(ball, p.gravity * p.speed); rings.forEach((r, i) => { r.r += (slot(i) - r.r) * 0.07; }); const R = rings[0], d = Math.hypot(ball.x, ball.y);
          if (d + ball.r >= R.r) {
            if (Math.abs(turn(Math.atan2(ball.y, ball.x) - at(R))) < Math.max(0.08, g / 2 - Math.asin(Math.min(1, ball.r / R.r)) * 0.55)) { bits.ring(R.r, at(R) + g / 2, at(R) + TAU - g / 2, 70, 0.05 + (n % 7) / 30); rings.shift(); rings.push({ r: 1 + step, k: n++ }); kick = 1; hit(1, n); }
            else if (bounce(ball, R.r, 0.62 * p.speed, rand)) hit(0.45, n);
          }
          tr.add(ball); bits.step();
        },
        draw(c, pal, glow) {
          const L = pal.c.length, w = step * p.thick; if (glow > 0) { c.globalAlpha = 0.05 * glow * (1 + kick); dot(c, 0, 0, 1.07, pal.c[0]); dot(c, 0, 0, 1.03, pal.c[0]); } c.globalAlpha = 1; dot(c, 0, 0, 1 + w * 0.6, pal.bg[0]); c.lineCap = "butt";
          for (const r of rings) { const u = Math.min(1, Math.max(0, (r.r - p.inner) / (1 - p.inner))), a = at(r); c.globalAlpha = Math.min(1, Math.max(0, (1 + step - r.r) / step + 0.1)); c.strokeStyle = shade(pal.c, (u * (L - 1)) / L); c.lineWidth = w * (1 + kick * 0.25 * (1 - u)); c.beginPath(); c.arc(0, 0, r.r, a + g / 2, a + TAU - g / 2); c.stroke(); }
          c.globalAlpha = 1; tr.draw(c, ball.r); bits.draw(c, pal); hero(c, ball, p.skin, pal);
        },
      };
    },
  },
  trap: {
    name: "Ловушка-размножитель", tab: "Ловушка", sound: true, about: "Кто выбрался из вертушки, тот раздваивается. Шаров всё больше, пока круг не лопнет",
    params: { count: range("Максимум шаров", 20, 200, 5, 90), rooms: range("Камер", 2, 4, 1, 2), gap: range("Проём", 30, 120, 1, 64, "shape", "°"), speed: speed(1.1), spin: range("Вращение", -2.5, 2.5, 0.05, 0.9, "move"), gravity: gravity(1.2), size: ballSize(0.036, 0.07), trail: trail(0.6), sparks: sparks() },
    make(p, rand, hit) {
      const q = [0, 0, 0.27, 0.235, 0.205][p.rooms], off = [0, 0, 0.292, 0.3, 0.32][p.rooms], g = p.gap * RAD, r0 = p.size, bits = shards(rand, p.sparks); let rot = rand() * TAU, flash = 0, hue = 0;
      const mid = (k) => { const a = rot + (k * TAU) / p.rooms; return [Math.cos(a) * off, Math.sin(a) * off, -rot * 1.6 + (k * TAU) / p.rooms]; }, start = (k) => { const [x, y] = mid(k), a = rand() * TAU; return { x, y, vx: Math.cos(a) * p.speed, vy: Math.sin(a) * p.speed, r: r0, in: k, hue: (hue += 0.13), old: [] }; };
      let balls = [start(0)], idle = new Array(p.rooms).fill(0.6); // пустая камера сама зовёт нового жильца
      return {
        step() {
          rot += p.spin * DT; flash *= 0.94; const born = [], rooms = Array.from({ length: p.rooms }, (_, k) => mid(k));
          for (const b of balls) {
            fall(b, p.gravity * p.speed); b.old.push([b.x, b.y]); if (b.old.length > 14 * p.trail) b.old.shift();
            if (b.in >= 0) {
              const [x, y, a] = rooms[b.in], dx = b.x - x, dy = b.y - y;
              if (Math.hypot(dx, dy) + b.r >= q) { if (Math.abs(turn(Math.atan2(dy, dx) - a)) < g / 2 - 0.1) { if (Math.hypot(dx, dy) > q + b.r) { b.in = -1; hit(1, balls.length / 5); bits.add(b.x, b.y, 12, b.hue, 0.7); if (balls.length + born.length < p.count) born.push({ ...b, vx: -b.vy, vy: b.vx, hue: b.hue + 0.06, old: [] }); } } else { const o = { x: dx, y: dy, vx: b.vx, vy: b.vy, r: b.r }; if (bounce(o, q, 0.8 * p.speed, rand)) hit(0.35, 2 + b.in); b.x = x + o.x; b.y = y + o.y; b.vx = o.vx; b.vy = o.vy; } }
              continue;
            }
            if (bounce(b, 1, 0.8 * p.speed, rand)) hit(0.3, 6);
            rooms.forEach(([x, y, a], k) => { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1, R = q + 0.03 + b.r; if (b.in >= 0 || d >= R) return; if (Math.abs(turn(Math.atan2(dy, dx) - a)) < g / 2 - 0.1) { if (d < q - b.r) b.in = k; return; } const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = x + nx * R; b.y = y + ny * R; if (v < 0) { b.vx -= 1.9 * v * nx; b.vy -= 1.9 * v * ny; } });
          }
          balls.push(...born); idle = idle.map((v, k) => { if (balls.some((b) => b.in === k)) return 0.6; if (v > 0) return v - DT * p.speed; if (balls.length < p.count) balls.push(start(k)); return 0.6; }); bits.step(); if (balls.length >= p.count) { for (const b of balls) bits.add(b.x, b.y, 6, b.hue, 1); flash = 1; hit(1, 0); balls = [start(Math.floor(rand() * p.rooms))]; }
        },
        draw(c, pal, glow) {
          if (flash > 0.02) dot(c, 0, 0, 1, `rgba(255,255,255,${flash * 0.45})`); c.lineCap = "butt"; c.strokeStyle = pal.c[0];
          for (const [r, w, n, v] of [[1.03, 0.035, 72, 0.12], [1.085, 0.05, 48, -0.2], [1.15, 0.03, 90, 0.3]]) { c.globalAlpha = 0.8; c.lineWidth = w; c.beginPath(); for (let i = 0; i < n; i++) { const a = rot * v + (i * TAU) / n; c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.arc(0, 0, r, a, a + (TAU / n) * 0.55); } c.strokeStyle = shade(pal.c, r * 2 + rot * 0.03); c.stroke(); } c.globalAlpha = 1;
          for (const b of balls) { b.old.forEach(([x, y], i) => { c.globalAlpha = (i / b.old.length) * 0.35; dot(c, x, y, (b.r * i) / b.old.length, shade(pal.c, b.hue)); }); c.globalAlpha = 1; if (glow > 0) dot(c, b.x, b.y, b.r * 1.8, shade(pal.c, b.hue, 0.14 * glow)); dot(c, b.x, b.y, b.r, shade(pal.c, b.hue)); dot(c, b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.3, "rgba(255,255,255,.8)"); }
          c.lineCap = "round"; for (let k = 0; k < p.rooms; k++) { const [x, y, a] = mid(k); c.beginPath(); c.arc(x, y, q + 0.015, a + g / 2, a + TAU - g / 2); glowStroke(c, "#fffaf0", 0.03, glow); c.beginPath(); c.arc(x, y, q + 0.05, a + g / 2 + 0.1, a + TAU - g / 2 - 0.1); c.strokeStyle = shade(pal.c, k / p.rooms); c.lineWidth = 0.014; c.stroke(); }
          dot(c, 0, 0, 0.035, "#fffaf0"); bits.draw(c, pal);
        },
      };
    },
  },
  shaft: {
    name: "Шахта с шипами", tab: "Шахта", sound: true, about: "Шарик летит вниз по бесконечной шахте и сбивает шипы со стен",
    params: { spike: range("Длина шипов", 0.08, 0.4, 0.01, 0.24, "shape", "%"), step: range("Шаг шипов", 0.14, 0.5, 0.01, 0.26, "shape", "%"), wide: range("Ширина шахты", 0.35, 0.95, 0.01, 0.66, "shape", "%"), lines: range("Полос на стенах", 1, 12, 1, 7), speed: speed(1.1), gravity: gravity(1.6), size: ballSize(0.085, 0.16), skin: skin(), trail: trail(1.6), sparks: sparks() },
    make(p, rand, hit) {
      const seed = rand() * 1000, h = p.step, lit = new Map(), broken = new Set(), bits = shards(rand, p.sparks), tr = tail(30, p.trail), ball = { x: 0, y: 0, vx: 0.9 * p.speed, vy: 0, r: p.size }; let cam = 0, t = 0;
      const noise = (k) => { const x = Math.sin(k * 12.9898 + seed) * 43758.5453; return x - Math.floor(x); }, bend = (y) => 0.16 * Math.sin(y * 0.8 + seed) + 0.07 * Math.sin(y * 2.1);
      // Остриё шипа с номером j на стене side (−1 слева, 1 справа) и впадина после него
      const key = (j, side) => j * 2 + (side > 0 ? 1 : 0), tip = (j, side) => { const y = (j + (side > 0 ? 0.5 : 0)) * h; return [side * (p.wide - p.spike * (broken.has(key(j, side)) ? 0.12 : 0.55 + 0.45 * noise(key(j, side)))) + bend(y), y]; }, notch = (j, side) => { const y = (j + 0.5 + (side > 0 ? 0.5 : 0)) * h; return [side * p.wide + bend(y), y]; };
      return {
        step() {
          t += DT; const top = 1.5 * p.speed; fall(ball, p.gravity * p.speed); if (ball.vy > top) ball.vy = top;
          for (const side of [-1, 1]) for (let j = Math.floor(ball.y / h) - 2, e = j + 4; j <= e; j++) for (const other of [notch(j - 1, side), notch(j, side)]) {
            const [ax, ay] = tip(j, side), dx = other[0] - ax, dy = other[1] - ay, k = Math.min(1, Math.max(0, ((ball.x - ax) * dx + (ball.y - ay) * dy) / (dx * dx + dy * dy))), px = ax + dx * k, py = ay + dy * k; let nx = ball.x - px, ny = ball.y - py, d = Math.hypot(nx, ny);
            const past = side * (ball.x - px) > 0; if (d >= ball.r && !past) continue; if (past) { nx = -side; ny = 0; d = 1; ball.x = px - side * ball.r; } else { nx /= d || 1; ny /= d || 1; ball.x = px + nx * ball.r; ball.y = py + ny * ball.r; }
            const v = ball.vx * nx + ball.vy * ny; if (v < 0) { ball.vx -= 1.8 * v * nx; ball.vy -= 1.8 * v * ny; } if (Math.abs(ball.vx) < 0.7 * p.speed) ball.vx = -side * 0.95 * p.speed; if (ball.vy < -0.5 * p.speed) ball.vy = -0.5 * p.speed;
            const id = key(j, side); if (!lit.has(id) || t - lit.get(id) > 0.2) { lit.set(id, t); hit(broken.has(id) ? 0.3 : 0.9, Math.abs(j) % 9); if (!broken.has(id)) { bits.add(ax, ay, 22, noise(id), 0.9, 0.016); broken.add(id); } }
          }
          cam += (ball.y + 0.25 - cam) * 0.09; tr.add(ball); bits.step(); if (broken.size > 90) { const min = (ball.y - 4) / h; for (const id of broken) if (Math.floor(id / 2) < min) { broken.delete(id); lit.delete(id); } }
        },
        draw(c, pal, glow) {
          c.save(); c.translate(0, -cam); const a = Math.floor((cam - 2.6) / h), b = Math.ceil((cam + 2.6) / h); c.lineJoin = "miter"; c.miterLimit = 6;
          for (const side of [-1, 1]) for (let i = 0; i <= p.lines; i++) {
            const shift = side * i * 0.1, fade = 1 - (0.75 * i) / (p.lines + 1); c.beginPath(); c.moveTo(side * 3, a * h - 1); for (let j = a; j <= b; j++) { const [x, y] = tip(j, side), [u, w] = notch(j, side); c.lineTo(x + shift, y); c.lineTo(u + shift, w); } c.lineTo(side * 3, b * h + 1); c.closePath(); const col = shade(pal.c, i / (p.lines + 1) + t * 0.04);
            c.globalAlpha = 1; c.fillStyle = pal.bg[i % 2]; c.fill(); c.globalAlpha = 0.14 * fade; c.fillStyle = col; c.fill(); c.globalAlpha = fade; i ? ((c.strokeStyle = col), (c.lineWidth = 0.014), c.stroke()) : glowStroke(c, col, 0.02, glow);
          }
          c.globalAlpha = 1; for (const [id, at] of lit) { const k = 1 - (t - at) / 0.5; if (k <= 0) continue; const [x, y] = tip(Math.floor(id / 2), id % 2 ? 1 : -1); c.globalAlpha = k * 0.7; dot(c, x, y, 0.1 * (1.4 - k), "#fff"); } c.globalAlpha = 1;
          tr.draw(c, ball.r, pal.c[0], 0.45); bits.draw(c, pal); hero(c, ball, p.skin, pal); c.restore();
        },
      };
    },
  },
  smash: {
    name: "Разбивалка", tab: "Кубики", sound: true, about: "Радужный диск из кубиков, который шарик выгрызает до конца",
    params: { count: range("Кубиков в ряду", 14, 54, 1, 34), balls: range("Шариков", 1, 4, 1, 1, "ball"), power: range("Сила удара", 0.5, 3, 0.1, 1.3, "move", "×"), space: range("Зазор", 0, 0.4, 0.02, 0.08, "shape", "%"), speed: speed(1.3), size: ballSize(0.07, 0.16), skin: skin(1), trail: trail(), sparks: sparks(0.8) },
    make(p, rand, hit) {
      const N = p.count, s = 2 / N, bands = 30, by = Array.from({ length: bands }, () => []), at = new Map(), bits = shards(rand, p.sparks); let left = 0, all = 0, t = 0, grow = 1, pulse = 0;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = -1 + (i + 0.5) * s, y = -1 + (j + 0.5) * s, d = Math.hypot(x, y); if (d > 1 - s * 0.3) continue; const o = { x, y, d, on: d > 0.2, age: 1, band: Math.min(bands - 1, Math.floor(d * bands)) }; by[o.band].push(o); at.set(i * N + j, o); all++; if (o.on) left++; }
      const balls = Array.from({ length: p.balls }, () => { const b = launch(rand, p.size, p.speed); return { ...b, tr: tail(22, p.trail) }; });
      return {
        step() {
          t += DT; pulse *= 0.93; grow = Math.min(1, grow + DT * 0.9);
          for (const b of balls) {
            b.x += b.vx * DT; b.y += b.vy * DT; if (bounce(b, 1.02, p.speed, rand)) hit(0.3, 1); let sx = 0, sy = 0, n = 0; const R = b.r * (0.75 + 0.35 * p.power), lo = (v) => Math.max(0, Math.floor((v - R + 1) / s)), hi = (v) => Math.min(N - 1, Math.floor((v + R + 1) / s));
            const touch = (r) => { const out = []; for (let i = lo(b.x); i <= hi(b.x); i++) for (let j = lo(b.y); j <= hi(b.y); j++) { const o = at.get(i * N + j); if (o?.on && o.d <= grow * 1.05 && Math.hypot(Math.max(0, Math.abs(o.x - b.x) - s / 2), Math.max(0, Math.abs(o.y - b.y) - s / 2)) < r) out.push(o); } return out; };
            if (touch(b.r).length) { for (const o of touch(R)) { o.on = false; left--; sx += b.x - o.x; sy += b.y - o.y; n++; bits.add(o.x, o.y, 2, o.d * 1.1 - t * 0.1, 0.5, s * 0.32); } const d = Math.hypot(sx, sy) || 1, nx = sx / d, ny = sy / d, v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= 2 * v * nx; b.vy -= 2 * v * ny; } const a = (rand() - 0.5) * 0.5, q = Math.cos(a), w = Math.sin(a), k = p.speed / (Math.hypot(b.vx, b.vy) || 1); [b.vx, b.vy] = [(b.vx * q - b.vy * w) * k, (b.vx * w + b.vy * q) * k]; hit(0.7, 3 + (1 - left / all) * 14); }
            b.tr.add(b);
          }
          bits.step(); if (left < all * 0.16) { for (const l of by) for (const o of l) { const near = balls.some((b) => Math.hypot(o.x - b.x, o.y - b.y) < b.r * 2.6); if (!o.on && !near) { o.on = true; left++; } } grow = 0; pulse = 1; hit(1, 0); }
        },
        draw(c, pal, glow) {
          if (glow > 0) { c.globalAlpha = 0.06 * glow; dot(c, 0, 0, 1.08, pal.c[1]); dot(c, 0, 0, 1.04, pal.c[1]); } c.globalAlpha = 1; dot(c, 0, 0, 1.01, pal.bg[0]); const q = s * (1 - p.space);
          by.forEach((l, i) => { const d = (i + 0.5) / bands; if (d > grow * 1.05) return; c.fillStyle = shade(pal.c, d * 1.1 - t * 0.1); c.beginPath(); for (const o of l) if (o.on) c.rect(o.x - q / 2, o.y - q / 2, q, q); c.fill(); });
          c.beginPath(); c.arc(0, 0, 1.03, 0, TAU); glowStroke(c, "rgba(255,255,255,.85)", 0.01 + 0.03 * pulse, glow); bits.draw(c, pal); for (const b of balls) { b.tr.draw(c, b.r); hero(c, b, p.skin, pal); }
        },
      };
    },
  },
  rings: {
    name: "Шарик в кольцах", tab: "Кольца", sound: true, about: "Кольца крутятся, шарик ищет проём и вылетает наружу",
    params: { count: range("Колец", 3, 9, 1, 6), gap: range("Проём", 25, 100, 1, 52, "shape", "°"), thick: range("Толщина", 0.01, 0.06, 0.002, 0.024, "shape", "%"), speed: speed(), gravity: gravity(1.3), size: ballSize(0.065), skin: skin(), trail: trail(), sparks: sparks() },
    make(p, rand, hit) {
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
              for (let i = 0; i < 46 * p.sparks; i++) { const a = R.a + gap / 2 + rand() * (TAU - gap), v = 0.2 + rand() * 0.7; sparks.push({ x: Math.cos(a) * R.r, y: Math.sin(a) * R.r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 1, hue: R.hue }); }
              rings.shift(); rings.push(ring(n++, 1.35)); hit(1, n);
            } else if (bounce(ball, R.r, 0.75 * p.speed, rand)) hit(0.5, n);
          }
          trail.push([ball.x, ball.y]); if (trail.length > 26 * p.trail) trail.shift();
          for (const s of sparks) { s.x += s.vx * DT; s.y += s.vy * DT; s.vy += 0.8 * DT; s.t -= DT * 1.3; }
          while (sparks.length && sparks[0].t <= 0) sparks.shift();
        },
        draw(c, pal, glow) {
          c.lineCap = "round";
          for (const r of rings) {
            if (r.r > 1.12) continue;
            c.globalAlpha = Math.min(1, (1.12 - r.r) * 9);
            c.beginPath(); c.arc(0, 0, r.r, r.a + gap / 2, r.a + TAU - gap / 2);
            glowStroke(c, shade(pal.c, r.hue / 6.5), p.thick, glow);
            for (const e of [gap / 2, -gap / 2]) dot(c, Math.cos(r.a + e) * r.r, Math.sin(r.a + e) * r.r, p.thick * 0.8, "#fff");
          }
          c.globalAlpha = 1;
          for (const s of sparks) { c.globalAlpha = Math.max(0, s.t); dot(c, s.x, s.y, 0.012 * s.t + 0.003, shade(pal.c, s.hue / 6.5)); }
          trail.forEach(([x, y], i) => { c.globalAlpha = (i / trail.length) * 0.35; dot(c, x, y, ball.r * (0.35 + 0.6 * (i / trail.length)), "#fff"); });
          c.globalAlpha = 1;
          hero(c, ball, p.skin, pal);
        },
      };
    },
  },
  echo: {
    name: "Эхо шара", tab: "След", sound: true, about: "Шар растёт с каждым ударом и оставляет за собой след",
    params: { count: range("Следов", 40, 260, 10, 150), size: range("Рост за удар", 0, 0.04, 0.002, 0.014, "ball", "%"), speed: speed(), gravity: gravity(1.1) },
    make(p, rand, hit) {
      const ball = launch(rand, 0.09, 1.05 * p.speed), tr = []; let k = 0, pulse = 0;
      return {
        step() {
          fall(ball, p.gravity * p.speed);
          if (bounce(ball, 1, 0.85 * p.speed, rand)) { ball.r += p.size; pulse = 1; hit(0.8, ball.r * 24); if (ball.r > 0.52) ball.r = 0.09; }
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
    name: "Лазерная битва", tab: "Лучи", sound: true, about: "Шары цепляются лучами за стенку и рвут лучи друг друга",
    params: { count: range("Бойцов", 1, 5, 1, 2), lines: range("Лучей", 8, 70, 1, 34), speed: speed(), gravity: gravity(0.5), size: ballSize(0.05) },
    make(p, rand, hit) {
      const balls = Array.from({ length: p.count }, (_, i) => ({ ...launch(rand, p.size, 1.1 * p.speed), hits: [], hue: i / p.count }));
      return {
        step() {
          for (const b of balls) {
            fall(b, p.gravity * p.speed);
            if (bounce(b, 1, 0.9 * p.speed, rand)) { const d = Math.hypot(b.x, b.y); b.hits.push([b.x / d, b.y / d]); if (b.hits.length > p.lines) b.hits.shift(); hit(0.6, b.hits.length / 4 + b.hue * 5); }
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
    name: "Комета в кольцах", tab: "Кольца", about: "Комета чертит узор сквозь вращающиеся полосатые кольца",
    params: { count: range("Колец", 3, 22, 1, 13), thick: range("Толщина", 0.2, 1, 0.02, 0.62, "shape", "%"), petals: range("Лепестков", 2, 9, 1, 5), speed: speed(), size: range("Хвост", 40, 320, 10, 200, "ball") },
    make(p, rand) {
      let t = rand() * 50; const k = p.petals + 0.137 + rand() * 0.1, tr = [];
      const spin = Array.from({ length: p.count }, () => [rand() * TAU, (rand() - 0.5) * 1.4, 14 + Math.floor(rand() * 64)]);
      return {
        step() {
          t += DT * p.speed;
          const r = 0.2 + 0.74 * Math.abs(Math.cos((t * k) / 2.6)), a = t * 1.15;
          tr.push([Math.cos(a) * r, Math.sin(a) * r]); if (tr.length > p.size) tr.shift();
        },
        draw(c, pal, glow) {
          spin.forEach(([a, w, n], i) => {
            const r = 0.2 + (0.8 * (i + 1)) / p.count, rot = a + w * t; c.globalAlpha = 0.62;
            c.strokeStyle = shade(pal.c, i / p.count + t * 0.03); c.lineWidth = ((0.8 / p.count) * p.thick) * (1 + 0.25 * Math.sin(t * 2 + i)); c.beginPath();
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
    name: "Размножение", tab: "Шары", sound: true, about: "Каждый удар о стенку рождает новый шар, пока круг не заполнится",
    params: { count: range("Максимум шаров", 20, 220, 10, 120), speed: speed(), gravity: gravity(1.6), size: ballSize(0.04, 0.09) },
    make(p, rand, hit) {
      let balls = [{ ...launch(rand, p.size, p.speed), hue: 0 }], flash = 0, wait = 0;
      return {
        step() {
          flash *= 0.95; if (wait > 0) wait -= DT;
          const born = [];
          for (const b of balls) {
            fall(b, p.gravity * p.speed);
            if (bounce(b, 1, 0.8 * p.speed, rand) && balls.length + born.length < p.count && wait <= 0) born.push({ ...launch(rand, p.size, p.speed), hue: b.hue + 0.035 });
          }
          balls.push(...born); if (born.length) { wait = 0.12; hit(0.6, balls.length / 8); }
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
    name: "Спирограф", tab: "Узор", about: "Светящаяся нить бесконечно плетёт цветок",
    params: { count: range("Слоёв", 1, 4, 1, 2), petals: range("Лепестков", 3, 13, 1, 7), size: range("Длина нити", 200, 1400, 50, 900), speed: speed() },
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
    name: "Полиритм", tab: "Дорожки", sound: true, about: "Шары качаются по дугам, расходятся и снова сходятся в такт",
    params: { count: range("Дорожек", 6, 22, 1, 14), speed: speed(), size: range("Размер шара", 0.01, 0.05, 0.002, 0.026, "ball", "%") },
    make(p, rand, hit) {
      let t = 0; const lit = new Array(p.count).fill(0), side = new Array(p.count).fill(0);
      return {
        step() { t += DT * p.speed; for (let i = 0; i < p.count; i++) { const s = Math.floor(t * (1.05 - i * 0.022)); if (s !== side[i]) { side[i] = s; lit[i] = 1; hit(0.5, p.count - i); } lit[i] *= 0.95; } },
        draw(c, pal, glow) {
          c.lineCap = "round"; c.save(); c.translate(0, 0.42); c.scale(1, 1.15);
          for (let i = 0; i < p.count; i++) {
            const r = 0.14 + (0.84 * i) / (p.count - 1), col = shade(pal.c, i / p.count), x = t * (1.05 - i * 0.022), f = x - Math.floor(x), a = Math.PI * (Math.floor(x) % 2 ? 1 - f : f);
            c.globalAlpha = 0.25 + 0.75 * lit[i]; c.beginPath(); c.arc(0, 0, r, Math.PI, TAU); glowStroke(c, col, 0.007 + 0.006 * lit[i], glow * lit[i]);
            c.globalAlpha = 1; dot(c, -Math.cos(a) * r, -Math.sin(a) * r, p.size * (1 + lit[i] * 0.7), "#fff");
          }
          c.restore();
        },
      };
    },
  },
  tunnel: {
    name: "Гипнотуннель", tab: "Тоннель", about: "Многоугольники летят навстречу и закручиваются",
    params: { count: range("Слоёв", 8, 34, 1, 20), sides: range("Углов", 3, 9, 1, 6), twist: range("Закрутка", 0, 2, 0.05, 0.7, "shape", "%"), speed: speed(0.8) },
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

// Персонаж вместо обычного шарика: вид выбирается на вкладке «Шарик»
function hero(c, b, kind, pal) {
  const r = b.r; if (!kind) return cat(c, b); c.save(); c.translate(b.x, b.y);
  if (kind === 1) { dot(c, 0, 0, r, "#fff"); dot(c, r * 0.1, r * 0.12, r * 0.82, shade(pal.c, 0.1)); dot(c, -r * 0.32, -r * 0.34, r * 0.24, "rgba(255,255,255,.9)"); }
  if (kind === 2) { const v = Math.hypot(b.vx, b.vy) || 1, x = (b.vx / v) * r * 0.3, y = (b.vy / v) * r * 0.3; dot(c, 0, 0, r, "#fff"); dot(c, x, y, r * 0.58, shade(pal.c, 0.3)); dot(c, x * 1.25, y * 1.25, r * 0.3, "#0b0b10"); dot(c, x - r * 0.16, y - r * 0.2, r * 0.13, "#fff"); }
  if (kind === 3) { dot(c, 0, 0, r * 0.86, shade(pal.c, 0.15)); c.fillStyle = "rgba(0,0,0,.22)"; c.beginPath(); c.arc(0, 0, r * 0.86, 0.3, 2.3); c.fill(); c.rotate(-0.4); c.strokeStyle = "#fff6e2"; c.lineWidth = r * 0.16; c.beginPath(); c.ellipse(0, 0, r * 1.5, r * 0.42, 0, -0.35, Math.PI + 0.35); c.stroke(); }
  if (kind === 4) { dot(c, 0, 0, r, "#ffd84a"); dot(c, -r * 0.34, -r * 0.2, r * 0.14, "#2a1a05"); dot(c, r * 0.34, -r * 0.2, r * 0.14, "#2a1a05"); c.strokeStyle = "#2a1a05"; c.lineWidth = r * 0.13; c.lineCap = "round"; c.beginPath(); c.arc(0, r * 0.05, r * 0.5, 0.35, Math.PI - 0.35); c.stroke(); }
  if (kind === 5) { c.rotate(b.x * 4); c.fillStyle = "#fff3c4"; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.55 : r * 1.25; c[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.strokeStyle = shade(pal.c, 0.1); c.lineWidth = r * 0.14; c.lineJoin = "round"; c.stroke(); }
  c.restore();
}
function cat(c, b) {
  const r = b.r; c.save(); c.translate(b.x, b.y); c.fillStyle = "#fff7e6";
  c.beginPath(); c.moveTo(-r * 0.95, -r * 0.2); c.lineTo(-r * 0.82, -r * 1.35); c.lineTo(-r * 0.1, -r * 0.85); c.lineTo(r * 0.1, -r * 0.85); c.lineTo(r * 0.82, -r * 1.35); c.lineTo(r * 0.95, -r * 0.2); c.fill();
  dot(c, 0, 0, r, "#fff7e6"); dot(c, -r * 0.36, -r * 0.05, r * 0.14, "#1b1420"); dot(c, r * 0.36, -r * 0.05, r * 0.14, "#1b1420");
  c.strokeStyle = "#1b1420"; c.lineWidth = r * 0.09; c.lineCap = "round"; c.beginPath(); c.arc(-r * 0.13, r * 0.25, r * 0.13, 0, Math.PI); c.arc(r * 0.13, r * 0.25, r * 0.13, Math.PI, 0, true); c.stroke(); c.restore();
}

for (const t of Object.values(TYPES)) t.params = { ...t.params, ...COMMON };
export const HYPNO_TYPES = Object.fromEntries(Object.entries(TYPES).map(([k, { name, about, tab, sound, params }]) => [k, { name, about, tab, sound: !!sound, params }]));
export const defaultParams = (type) => Object.fromEntries(Object.entries(TYPES[type].params).map(([k, d]) => [k, d.def]));

export function randomHypno(seed = Math.floor(Math.random() * 1e9)) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const type = pick(Object.keys(TYPES)), params = {};
  for (const [k, d] of Object.entries(TYPES[type].params)) {
    if (k === "zoom" || k === "stars") { params[k] = d.def; continue; } if (k === "flow") { params[k] = r() < 0.35 ? +(r() * 0.3).toFixed(2) : 0; continue; } // размер и фон случайными не делаем: фигура может вылезти за кадр
    const lo = d.options ? d.min : mix(d.min, d.def, 0.35), hi = d.options ? d.max : mix(d.max, d.def, 0.35);
    params[k] = +(Math.round((lo + r() * (hi - lo)) / d.step) * d.step).toFixed(4);
  }
  return { type, palette: pick(Object.keys(PALETTES)), glow: +(0.5 + r() * 0.8).toFixed(2), seed: Math.floor(r() * 1e9), params };
}

// Цвета медленно перетекают друг в друга по кругу
const pour = (list, k) => list.map((_, i) => { const x = (((i / list.length + k) % 1) + 1) % 1 * list.length, a = hex(list[Math.floor(x) % list.length]), b = hex(list[(Math.floor(x) + 1) % list.length]); return "#" + a.map((v, j) => Math.round(mix(v, b[j], x - Math.floor(x))).toString(16).padStart(2, "0")).join(""); });
// onHit(сила, нота, время) вызывается на каждом ударе: из них получается звук
export function createHypno(cfg, onHit) {
  const T = TYPES[cfg.type] || TYPES.rings, params = { ...defaultParams(TYPES[cfg.type] ? cfg.type : "rings") };
  for (const [k, d] of Object.entries(T.params)) { const v = Number(cfg.params?.[k]); if (Number.isFinite(v)) params[k] = Math.min(d.max, Math.max(d.min, d.step === 1 ? Math.round(v) : v)); }
  let t = 0; const rand = rng(cfg.seed || 1), base = PALETTES[cfg.palette] || PALETTES.neon, sim = T.make(params, rand, (v, n) => onHit?.(v, n, t)), sr = rng((cfg.seed || 1) ^ 0x5bd1e995);
  const stars = Array.from({ length: Math.round(46 * params.stars) }, () => [sr(), sr(), 0.0008 + sr() * 0.0022, sr() * TAU]);
  return {
    get time() { return t; },
    step(n = 1) { for (let i = 0; i < n; i++) { sim.step(); t += DT; } },
    draw(c, x, y, w, h) {
      const pal = params.flow ? { ...base, c: pour(base.c, t * params.flow * 0.5) } : base; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      const g = c.createLinearGradient(x, y, x + w * 0.5, y + h); g.addColorStop(0, pal.bg[0]); g.addColorStop(1, pal.bg[1]); c.fillStyle = g; c.fillRect(x, y, w, h);
      for (const [sx, sy, r, ph] of stars) { c.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.4 + ph); dot(c, x + sx * w, y + sy * h, r * w, "#fff"); }
      c.globalAlpha = 1; const s = Math.min(w, h) * 0.445 * params.zoom; c.translate(x + w / 2, y + h / 2); c.scale(s, s); sim.draw(c, pal, cfg.glow ?? 0.8); c.restore();
    },
  };
}

/* ---------- Звук ударов ---------- */
// Мягкая пентатоника: любые ноты подряд звучат складно
const SCALE = [0, 3, 5, 7, 10], pitch = (n) => { const i = ((Math.round(n) % 15) + 15) % 15; return 261.63 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12); };
export const PLINK = 0.32;
export function plink(out, from, rate, v, n) {
  const f = (pitch(n) * TAU) / rate, len = Math.min(out.length - from, Math.floor(PLINK * rate)), soft = rate * 0.004;
  for (let i = 0; i < len; i++) { const e = Math.min(1, i / soft) * Math.exp((-i / rate) * 15); out[from + i] += v * 0.3 * e * (Math.sin(f * i) + 0.28 * Math.sin(f * 2 * i) + 0.12 * Math.sin(f * 3.01 * i)); }
}
// Дорожка ударов залипалки: те же удары и в те же моменты, что на картинке. null, если вид беззвучный
export function hypnoSound(cfg, seconds, rate = 44100) {
  if (!HYPNO_TYPES[cfg?.type]?.sound) return null; const out = new Float32Array(Math.ceil(seconds * rate)); let last = -1;
  const h = createHypno(cfg, (v, n, t) => { if (t - last < 0.045 || t >= seconds) return; last = t; plink(out, Math.floor(t * rate), rate, v, n); }); h.step(Math.ceil(seconds / DT)); for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]); return out;
}

/* ---------- Готовые залипалки ---------- */
const R = (name, type, palette, seed, params = {}, glow = 0.8) => ({ name, type, palette, seed, glow, params: { ...defaultParams(type), ...params } });
export const READY = [
  R("Мятная спираль", "escape", "mint", 11, { count: 22, spiral: 15, thick: 0.74, skin: 1 }), R("Медный диск", "escape", "copper", 21, { count: 44 }), R("Ловушка", "trap", "ice", 31), R("Радуга в кубиках", "smash", "rainbow", 41), R("Шахта", "shaft", "ember", 51), R("Персик", "escape", "peach", 61, { count: 30, spiral: -11, skin: 2 }),
  R("Лазеры", "lasers", "acid", 71, { count: 3, lines: 46 }), R("Галактика", "comet", "galaxy", 81, { count: 18 }), R("Ледяной побег", "escape", "ice", 91, { count: 52, spiral: 5, gap: 36, skin: 3 }), R("Три камеры", "trap", "neon", 101, { rooms: 3 }), R("Лава", "smash", "lava", 111, { count: 24, space: 0.16, skin: 4 }), R("Неоновая шахта", "shaft", "neon", 121, { spike: 0.32, lines: 10 }),
  R("Кот в кольцах", "rings", "neon", 131), R("Эхо", "echo", "candy", 141), R("Цветок", "spiro", "rainbow", 151, { count: 3 }), R("Полиритм", "rhythm", "ice", 161), R("Туннель", "tunnel", "galaxy", 171, { flow: 0.2 }), R("Размножение", "split", "acid", 181),
];

// Залипалка по настройке пресета: новая, случайная из своих или конкретная
export function chooseHypno(preset, own, seed) { const p = preset.hypno.pick; if (p === "random" || !own.length) return randomHypno(seed); if (p === "saved") return own[Math.floor(rng(seed)() * own.length)]; return own.find((h) => h.id === +p) || randomHypno(seed); }
