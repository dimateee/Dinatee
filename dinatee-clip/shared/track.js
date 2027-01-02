// Куда смотрит камера клипа: следим за лицом, на смене плана сразу переезжаем, двух собеседников показываем вместе.
// Время везде по часам куска записи, координаты в долях кадра
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mid = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; }, f4 = (v) => +v.toFixed(4);
export const GW = 64, GH = 36; // маленькая серая картинка, по ней видно смену плана
export const gray = (rgba) => { const g = new Uint8Array(rgba.length / 4); for (let i = 0; i < g.length; i++) g[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]; return g; };
// Насколько две картинки разные: по точкам и по набору яркостей. Движение меняет точки, а смена плана меняет и то и другое
export function differ(a, b) { let d = 0; const ha = new Int32Array(16), hb = new Int32Array(16); for (let i = 0; i < a.length; i++) { d += Math.abs(a[i] - b[i]); ha[a[i] >> 4]++; hb[b[i] >> 4]++; } let h = 0; for (let i = 0; i < 16; i++) h += Math.abs(ha[i] - hb[i]); return { d: d / a.length, h: h / (2 * a.length) }; }
// Между какими кадрами сменился план: список пар [до, после]. Точное место внутри пары потом ищет refine
export function cuts(grid) {
  const x = grid.map((g, i) => (i ? differ(grid[i - 1].g, g.g) : { d: 0, h: 0 })), out = [];
  for (let i = 1; i < x.length; i++) { const near = mid(x.slice(Math.max(1, i - 6), i + 7).filter((_, k, l) => l.length < 3 || k !== Math.min(i - 1, 6)).map((v) => v.d)), { d, h } = x[i]; if (d > 9 && d > 2.6 * near + 3 && (h > 0.14 || d > 26)) out.push([grid[i - 1].t, grid[i].t]); } return out;
}
// Кадр, на котором план уже новый. list — подряд идущие кадры вокруг склейки
export const refine = (list) => { let best = 1, top = -1; for (let i = 1; i < list.length; i++) { const { d, h } = differ(list[i - 1].g, list[i].g), v = d + 40 * h; if (v > top) { top = v; best = i; } } return list[best]?.t; };

// Собираем лица разных кадров в людей. box: [центр x, центр y, ширина, высота, уверенность]
function people(seen, k) {
  const all = []; seen.forEach(({ t, faces }, n) => { for (const b of faces) { let best = null, near = 1; for (const p of all) { const l = p.at(-1); if (l.n === n || n - l.n > 4) continue; const q = Math.hypot((b[0] - l.b[0]) * k, b[1] - l.b[1]) / (Math.max(b[3], l.b[3]) * (1 + 0.25 * (n - l.n - 1))), r = Math.max(b[3], l.b[3]) / Math.min(b[3], l.b[3]); if (q < near && r < 1.8) { near = q; best = p; } } if (best) best.push({ t, n, b }); else all.push([{ t, n, b }]); } });
  return all.map((p) => ({ p, from: p[0].n, to: p.at(-1).n, size: mid(p.map((x) => x.b[3])), x: mid(p.map((x) => x.b[0])), y: mid(p.map((x) => x.b[1])) }));
}

// seen: [{ t, faces }], grid: [{ t, g }], joints — точные времена склеек, w и h — размер записи
export function plan({ seen, grid = [], joints = [], from, to, w, h, cam = null }) {
  const inCam = (f) => cam && f[0] > cam.x && f[0] < cam.x + cam.w && f[1] > cam.y && f[1] < cam.y + cam.h && f[3] > 0.12 * cam.h;
  // Рука у камеры похожа на смену плана. Если лицо до и после на том же месте, план тот же
  const same = (t) => { const a = seen.filter((x) => x.t < t - 0.01 && x.t > t - 0.9 && x.faces.length).at(-1), b = seen.filter((x) => x.t >= t && x.t < t + 1.3 && x.faces.length); return !!a && b.slice(0, 3).some((q) => a.faces.some((f) => q.faces.some((g) => Math.hypot((f[0] - g[0]) * (w / h), f[1] - g[1]) < 0.45 * Math.max(f[3], g[3]) && Math.max(f[3], g[3]) / Math.min(f[3], g[3]) < 1.3))); };
  joints = joints.filter((t) => !same(t)); const k = w / h, crop = Math.min(1, 9 / 16 / k), out = [], edges = [from, ...joints.filter((t) => t > from + 0.05 && t < to - 0.05).sort((a, b) => a - b), to]; let last = null, faced = 0; const sizes = [], pairs = [];
  for (let i = 1; i < edges.length; i++) {
    const [a, b] = [edges[i - 1], edges[i]], here = seen.filter((x) => x.t >= a - 0.001 && x.t < b), N = here.length, need = Math.max(1, N > 5 ? 2 : 1), all = people(here, k).filter((p) => p.p.length >= need && (p.p.length / Math.max(1, N) > 0.12 || p.p.length > 4) && p.size > 0.035);
    // В отмеченном окне вебки есть лицо (или лиц нет вовсе): показываем вебку. Если стример переключил камеры, лицо окажется в другом месте, и мы пойдём за ним
    const own = cam ? here.flatMap((x) => x.faces.filter(inCam).slice(0, 1)) : []; if (cam && (!all.length || own.length >= Math.max(1, 0.25 * N))) { const m = (c) => f4(mid(own.map((f) => f[c]))); out.push({ a, b, cam: 1, k: [own.length ? [a, m(0), m(1), m(3)] : [a, f4(cam.x + cam.w / 2), f4(cam.y + cam.h / 2), 0]] }); continue; }
    if (!all.length) { const near = !i || !last || i > 1 ? { x: 0.5, y: 0.5 } : last; out.push({ a, b, k: [[a, near.x, near.y, 0]] }); continue; }
    const big = Math.max(...all.map((p) => p.size)), weigh = (p) => p.size ** 0.8 * (1 - 0.35 * Math.abs(p.x - 0.5)) * (p.size < 0.4 * big ? 0.5 : 1);
    // Двое на одном плане, и в вертикальный кадр вместе они не влезают: делим экран пополам
    const steady = all.filter((p) => p.p.length >= 0.55 * N && p.size > 0.45 * big).sort((x, y) => weigh(y) * y.p.length - weigh(x) * x.p.length).slice(0, 2).sort((x, y) => x.x - y.x);
    if (k > 1.2 && steady.length === 2 && b - a > 1 && big > 0.07) {
      const [l, r] = steady, wide = r.x - l.x + (0.5 * (l.size + r.size) * 1.1) / k; faced += b - a;
      if (wide < crop * 0.92) { out.push({ a, b, k: [[a, f4((l.x + r.x) / 2), f4((l.y + r.y) / 2), f4(big)]] }); sizes.push(big); continue; }
      if (r.x - l.x > crop * 0.55) { const half = Math.min(0.48, 0.5 * (r.x - l.x)) * k; pairs.push(clamp(Math.min(2 * half / (1080 / 960), 3.6 * big), 0.3, 1)); out.push({ a, b, k: [[a, f4(l.x), f4(l.y), f4(l.size)]], two: [f4(r.x), f4(r.y), f4(r.size)] }); continue; }
    }
    // Иначе ведём одного. Он пропал, а другой появился: переходим на другого
    let cur = null, seg = null; const segs = [], keep = Math.max(2, Math.round(0.9 / Math.max(0.05, (here[1]?.t ?? a + 0.33) - here[0].t)));
    for (let n = 0; n < N; n++) {
      const now = all.filter((p) => p.from <= n && p.to >= n), best = now.sort((x, y) => weigh(y) - weigh(x))[0]; if (!best) continue; if (cur && cur.from <= n && cur.to >= n && !(weigh(best) > 1.9 * weigh(cur) && best.to - n >= keep)) continue;
      if (best !== cur) { const gone = cur ? cur.to : -1, start = !cur ? a : gone < n ? (here[gone].t + here[Math.min(N - 1, gone + 1)].t) / 2 : here[n].t; if (seg) seg.b = start; segs.push((seg = { a: start, b, who: best })); cur = best; }
    }
    for (const s of segs) {
      const p = s.who.p.filter((x) => x.t >= s.a - 0.01 && x.t <= s.b + 0.01), pts = p.length ? p : s.who.p, soft = (c) => pts.map((_, i) => mid(pts.slice(Math.max(0, i - 2), i + 3).map((x) => x.b[c]))), X = soft(0), Y = soft(1), H = f4(mid(pts.map((x) => x.b[3]))); faced += (s.b - s.a) * Math.min(1, pts.length / Math.max(1, here.filter((x) => x.t >= s.a && x.t < s.b).length)); sizes.push(H);
      const lo = Math.min(...X), hi = Math.max(...X), lo2 = Math.min(...Y), hi2 = Math.max(...Y); // человек почти не двигается: камера стоит, дрожать ей незачем
      if (hi - lo < crop * 0.34 && hi2 - lo2 < 0.3) { out.push({ a: s.a, b: s.b, k: [[s.a, f4((lo + hi) / 4 + mid(X) / 2), f4((lo2 + hi2) / 4 + mid(Y) / 2), H]] }); continue; }
      const key = [], at = (T, V) => { let u = 0, v = 0; pts.forEach((x, i) => { const g = Math.exp(-(((x.t - T) / 0.55) ** 2)); u += g; v += g * V[i]; }); return u > 1e-6 ? v / u : V[T < pts[0].t ? 0 : V.length - 1]; }; for (let T = s.a; ; T += 0.5) { const q = Math.min(T, s.b); key.push([f4(q), f4(at(q, X)), f4(at(q, Y)), H]); if (q >= s.b) break; }
      out.push({ a: s.a, b: s.b, k: key });
    }
    last = { x: out.at(-1).k.at(-1)[1], y: out.at(-1).k.at(-1)[2] };
  }
  // Слишком короткие куски (мигание распознавания) отдаём соседям
  const path = []; for (const s of out) { const p = path.at(-1); if (p && s.b - s.a < 0.25) { p.b = f4(s.b); continue; } if (p && path.length === 1 && p.b - p.a < 0.25) { path.pop(); s.a = p.a; } path.push({ ...s, a: f4(s.a), b: f4(s.b) }); }
  const calm = grid.length > 4 ? mid(grid.slice(1).map((g, i) => differ(grid[i].g, g.g).d)) : 9, talk = faced / Math.max(0.1, to - from), size = mid(sizes);
  return { kind: talk > 0.3 ? "talk" : !faced && calm < 0.9 ? "screen" : "scene", path, from: f4(from), to: f4(to), size: talk > 0.3 ? f4(size) : 0, z2: pairs.length ? +(1 / mid(pairs)).toFixed(2) : 1 };
}

// Стример мог менять камеры: часть клипа вебка стоит в углу, часть занимает весь экран. Тогда рамку вебки ищем отдельно там, где лицо маленькое и у края
export function corner(track) {
  if (!track || track.path.length < 2) return null; let best = null; for (const p of track.path) { const [, x, , h] = p.k[0]; if (p.cam || p.two || p.k.length > 1 || !(h > 0 && h < 0.22) || Math.abs(x - 0.5) < 0.15 || p.b - p.a < 3) continue; if (!best || p.b - p.a > best.to - best.from) best = { from: p.a, to: p.b }; } return best;
}
// Где в клипе видна вебка, начало и длина: только там есть смысл искать игру рядом с ней
export function span(view, { start, end }) { const l = (view?.track?.path || []).filter((p) => p.cam && Math.min(p.b, end) - Math.max(p.a, start) > 1).sort((p, q) => q.b - q.a - (p.b - p.a))[0], a = l ? Math.max(start, l.a) : start, b = l ? Math.min(end, l.b) : end; return [a, b - a]; }

// Путь камеры по часам готового клипа: учитываем хук, вырезанные паузы и скорость
export function onClip(path, tl) {
  const out = []; for (const s of tl.segs) { const at = (t) => (s.at + t - s.from) / tl.speed, end = s.at + s.to - s.from + s.freeze; for (const p of path || []) { const a = Math.max(p.a, s.from), b = Math.min(p.b, s.to); if (b - a < 0.001) continue; out.push({ ...p, a: at(a), b: b >= s.to - 0.001 ? end / tl.speed : at(b), k: p.k.map(([t, ...v]) => [at(t), ...v]) }); } }
  if (out.length) { out[0].a = 0; out.at(-1).b = Math.max(out.at(-1).b, tl.total); for (let i = 1; i < out.length; i++) out[i].a = out[i - 1].b; } return out;
}
export const partAt = (path, t) => path.find((p) => t < p.b - 1e-6) || path.at(-1);
// Прямоугольник источника вокруг лица: нужные пропорции, лицо чуть выше середины, за край не выходим
const around = (x, y, z, w, h, to) => { const r = to.w / to.h / (w / h); let cw = 1, ch = 1; if (r < 1) cw = r; else ch = 1 / r; cw /= z; ch /= z; return [clamp(x - cw / 2, 0, 1 - cw), clamp(y - ch * 0.42, 0, 1 - ch), cw, ch]; };
// Раскадровка готового клипа: когда, какой кусок источника и куда. Её одинаково понимают и браузер, и ffmpeg на сервере.
// camCut — неподвижный кусок вебки в долях кадра, его считает вызывающий
export function film({ L, view, tl, w, h, zoom = 1, camCut }) {
  const q = view?.track; if (!q?.path?.length || L.mode === "full" || (L.mode === "crop" && view.game && !view.cam)) return null; const whole = L.mode === "crop", all = { x: 0, y: 0, w: 1080, h: 1920 };
  return onClip(q.path, tl).map((p) => {
    const draw = [], add = (to, k, z) => { const rects = k.map(([t, x, y]) => [t, ...around(x, y, z * zoom, w, h, to)]); draw.push({ to, w: f4(rects[0][3]), h: f4(rects[0][4]), k: rects.map((r) => [f4(r[0]), f4(r[1]), f4(r[2])]), face: k }); };
    if (p.cam && !whole) { const c = camCut(L.cam); draw.push({ to: L.cam, w: c.w, h: c.h, k: [[p.a, c.x, c.y]], face: p.k }); return { a: p.a, b: p.b, cam: 1, draw }; }
    const to = L.mode === "game" ? all : L.cam, tall = to.h > to.w;
    if (p.two) { const [one, two] = halves(to); add(one, p.k, q.z2); add(two, [[p.a, ...p.two]], q.z2); } else add(to, p.k, q.size ? clamp((tall ? 0.17 : 0.24) / q.size, 1, tall ? 1.25 : 1.6) : 1);
    return { a: p.a, b: p.b, draw };
  });
}
export const spot = (k, t) => { if (k.length === 1 || t <= k[0][0]) return k[0].slice(1); for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const q = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0] || 1); return k[i].slice(1).map((v, c) => k[i - 1][c + 1] + (v - k[i - 1][c + 1]) * q); } return k.at(-1).slice(1); };
// Где лица окажутся в готовом кадре, вместе со лбом и подбородком
export const facesOn = (part, t, mirror) => part.draw.flatMap((d) => { const [x, y] = spot(d.k, t), [fx, fy, fh] = spot(d.face, t); if (!fh) return []; const h = (fh / d.h) * d.to.h, w = 0.8 * h, cx = d.to.w * ((fx - x) / d.w), l = d.to.x + (mirror ? d.to.w - cx : cx) - w / 2, top = d.to.y + d.to.h * ((fy - y) / d.h) - h * 0.64; return [{ x: l, y: top, w, h: h * 1.2 }]; });
// Половинки экрана для двоих: высокое место делим поперёк, широкое вдоль
export const halves = (r) => (r.h > r.w ? [{ ...r, h: r.h / 2 }, { ...r, y: r.y + r.h / 2, h: r.h / 2 }] : [{ ...r, w: r.w / 2 }, { ...r, x: r.x + r.w / 2, w: r.w / 2 }]);
