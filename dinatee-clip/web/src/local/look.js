// Где вебка и куда смотреть при обрезке. Тот же разбор, что в server/worker.py, но для браузера.
// frames — кадры RGBA одного размера, detect(frame) — найденные лица [центр x, центр y, ширина, высота]
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const f4 = (v) => +v.toFixed(4);

// Сеть YuNet отдаёт сетку ответов: собираем из неё рамки лиц
export function faces(out, size, scale, min = 0.72) {
  const all = [];
  for (const s of [8, 16, 32]) { const n = size / s, cls = out["cls_" + s].data, obj = out["obj_" + s].data, box = out["bbox_" + s].data; for (let i = 0; i < n * n; i++) { const p = Math.sqrt(Math.min(1, Math.max(0, cls[i])) * Math.min(1, Math.max(0, obj[i]))); if (p < min) continue; all.push([((i % n) + box[i * 4]) * s / scale, (Math.floor(i / n) + box[i * 4 + 1]) * s / scale, (Math.exp(box[i * 4 + 2]) * s) / scale, (Math.exp(box[i * 4 + 3]) * s) / scale, p]); } }
  const iou = (a, b) => { const w = Math.min(a[0] + a[2] / 2, b[0] + b[2] / 2) - Math.max(a[0] - a[2] / 2, b[0] - b[2] / 2), h = Math.min(a[1] + a[3] / 2, b[1] + b[3] / 2) - Math.max(a[1] - a[3] / 2, b[1] - b[3] / 2); if (w <= 0 || h <= 0) return 0; return (w * h) / (a[2] * a[3] + b[2] * b[3] - w * h); };
  return all.sort((a, b) => b[4] - a[4]).reduce((r, f) => (r.some((x) => iou(x, f) > 0.3) ? r : [...r, f]), []);
}
function lines(line, lo, hi, keep = 7) { lo = Math.trunc(Math.max(1, lo)); hi = Math.trunc(Math.min(line.length - 2, hi)); const res = []; for (const i of Array.from({ length: Math.max(0, hi - lo + 1) }, (_, k) => lo + k).sort((a, b) => line[b] - line[a])) { if (line[i] < 0.45 || res.length >= keep) break; if (res.every((j) => Math.abs(i - j) > 4)) res.push(i); } return res; }
// Резкий перепад, который стоит на месте во всех кадрах: так выглядит край вебки
function edges(frames, W, H) {
  const g = frames.map((d) => { const y = new Float32Array(W * H), t = new Float32Array(W * H), r = new Float32Array(W * H); for (let i = 0; i < y.length; i++) y[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; for (let i = 0; i < y.length; i++) { const x = i % W; t[i] = (y[x ? i - 1 : i + 1] + 2 * y[i] + y[x < W - 1 ? i + 1 : i - 1]) / 4; } for (let i = 0; i < y.length; i++) r[i] = (t[i >= W ? i - W : i + W] + 2 * t[i] + t[i < y.length - W ? i + W : i - W]) / 4; return r; });
  const gx = new Uint8Array(W * H), gy = new Uint8Array(W * H), n = g.length, v = new Float32Array(n), mid = (d, i) => { for (let k = 0; k < n; k++) { const x = Math.abs(g[k][i + d] - g[k][i - d]); let j = k - 1; while (j >= 0 && v[j] > x) { v[j + 1] = v[j]; j--; } v[j + 1] = x; } return n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (x > 0 && x < W - 1) gx[i] = mid(1, i) > 6 ? 1 : 0; if (y > 0 && y < H - 1) gy[i] = mid(W, i) > 6 ? 1 : 0; }
  return { gx, gy };
}
export async function look(frames, W, H, detect) {
  let groups = []; const N = frames.length; if (!N) return { cam: null, focus: null };
  for (const [k, f] of frames.entries()) for (const d of await detect(f)) { const [x, y] = d; let g = groups.find((g) => !g.k.has(k) && Math.hypot(x - med(g.b.map((b) => b[0])), y - med(g.b.map((b) => b[1]))) < 0.9 * g.b.at(-1)[3]); if (!g) groups.push((g = { k: new Set(), b: [] })); g.k.add(k); g.b.push(d); }
  groups = groups.filter((g) => g.b.length >= Math.max(2, Math.round(N * 0.3))); if (!groups.length) return { cam: null, focus: null };
  for (const g of groups) g.m = [0, 1, 2, 3].map((i) => med(g.b.map((b) => b[i])));
  const near = (m) => 1 + 0.45 * (Math.min(m[0], W - m[0]) < 2.8 * m[2]) + 0.25 * (Math.min(m[1], H - m[1]) < 2.6 * m[3]), weigh = (g) => g.b.length * g.m[3] ** 0.5 * near(g.m); groups.sort((a, b) => weigh(b) - weigh(a));
  const big = groups.reduce((a, g) => (g.b.length * g.m[3] > a.b.length * a.m[3] ? g : a)), point = (m) => ({ x: f4(m[0] / W), y: f4(m[1] / H), h: f4(m[3] / H) }), plain = { cam: null, focus: point(big.m), faces: groups.length };
  if (big.m[3] > 0.26 * H) return plain; // лицо крупное: человек во весь кадр

  const { gx, gy } = edges(frames, W, H), sx = new Float64Array((H + 1) * W), sy = new Float64Array(H * (W + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { sx[(y + 1) * W + x] = sx[y * W + x] + gx[y * W + x]; sy[y * (W + 1) + x + 1] = sy[y * (W + 1) + x] + gy[y * W + x]; }
  const vert = (x, t, b) => { let r = 0; for (let i = Math.max(0, x - 2); i < Math.min(W, x + 3); i++) r = Math.max(r, (sx[b * W + i] - sx[t * W + i]) / (b - t)); return r; }, hori = (y, l, q) => { let r = 0; for (let i = Math.max(0, y - 2); i < Math.min(H, y + 3); i++) r = Math.max(r, (sy[i * (W + 1) + q] - sy[i * (W + 1) + l]) / (q - l)); return r; };
  let best = null; const int = Math.trunc;
  for (const c of groups.slice(0, 4)) {
    const [cx, cy, fw, fh] = c.m, y0 = int(Math.max(0, cy - 0.9 * fh)), y1 = int(Math.min(H, cy + 1.1 * fh)), x0 = int(Math.max(0, cx - fw)), x1 = int(Math.min(W, cx + fw)), cols = Array.from({ length: W }, (_, x) => (sx[y1 * W + x] - sx[y0 * W + x]) / (y1 - y0)), rows = Array.from({ length: H }, (_, y) => (sy[y * (W + 1) + x1] - sy[y * (W + 1) + x0]) / (x1 - x0));
    const side = (l, lo, hi, edge, at, none) => [...lines(l, lo, hi).map((v) => [v, "line"]), ...(edge ? [[at, "edge"]] : []), [int(none), "none"]];
    const Ls = side(cols, cx - 5.5 * fw, cx - 0.7 * fw, cx < 5 * fw, 0, Math.max(0, cx - 1.9 * fw)), Rs = side(cols, cx + 0.7 * fw, cx + 5.5 * fw, W - cx < 5 * fw, W, Math.min(W, cx + 1.9 * fw)), Ts = side(rows, cy - 2.8 * fh, cy - 0.6 * fh, cy < 2.6 * fh, 0, Math.max(0, cy - 1.1 * fh)), Bs = side(rows, cy + 0.7 * fh, cy + 3.4 * fh, H - cy < 3.2 * fh, H, Math.min(H, cy + 1.5 * fh));
    for (const [l, kl] of Ls) for (const [r, kr] of Rs) for (const [t, kt] of Ts) for (const [b, kb] of Bs) {
      const w = r - l, h = b - t; if (w < 1.3 * fw || h < 1.3 * fh || w * h > 0.5 * W * H || !(w / h > 0.8 && w / h < 2.4)) continue;
      const kinds = [kl, kr, kt, kb], v = [kl === "line" ? vert(l, t, b) : 0, kr === "line" ? vert(r, t, b) : 0, kt === "line" ? hori(t, l, r) : 0, kb === "line" ? hori(b, l, r) : 0]; if (kinds.some((k, i) => k === "line" && v[i] < 0.55)) continue;
      const ln = kinds.filter((k) => k === "line").length, ed = kinds.filter((k) => k === "edge").length, corner = (kl === "edge" || kr === "edge") && (kt === "edge" || kb === "edge"); if (!((ln + ed === 4 && ln >= 2) || (ln + ed === 3 && ed) || corner)) continue;
      const shape = Math.min(Math.abs(w / h - 16 / 9), Math.abs(w / h - 4 / 3) + 0.08), crowd = groups.filter((o) => o !== c && o.m[3] / fh > 0.5 && o.m[3] / fh < 2 && !(l < o.m[0] && o.m[0] < r && t < o.m[1] && o.m[1] < b)).length;
      const rate = v.reduce((a, x) => a + x, 0) + 0.72 * ed - 0.5 * shape + (0.9 * c.b.length) / N - 0.6 * crowd - 1.3 * Math.max(0, h / fh - 3.3) - 1.7 * Math.max(0, 2 - h / fh);
      if (!best || rate > best.rate) best = { rate, l: l + 2 * (l > 0), t: t + 2 * (t > 0), r: r - 2 * (r < W), b: b - 2 * (b < H), m: c.m, none: kinds.includes("none") };
    }
  }
  if (best && best.rate < 2.6 - 0.9 * best.none) best = null;
  if (!best) { // рамки не видно, но маленькое лицо всё время у края: вебка на тёмном или вырезанном фоне
    const c = groups[0], [cx, cy, fw, fh] = c.m, alike = groups.filter((o) => o !== c && o.m[3] / fh > 0.5 && o.m[3] / fh < 2).length;
    if (fh < 0.24 * H && Math.min(cx, W - cx) < 2.4 * fw && c.b.length >= 0.5 * N && alike < 2) best = { rate: 1, l: int(Math.max(0, cx - 1.7 * fw)), r: int(Math.min(W, cx + 1.7 * fw)), t: int(Math.max(0, cy - fh)), b: int(Math.min(H, cy + 1.5 * fh)), m: c.m };
  }
  if (!best) return plain;
  return { cam: { x: f4(best.l / W), y: f4(best.t / H), w: f4((best.r - best.l) / W), h: f4((best.b - best.t) / H) }, focus: point(best.m), faces: groups.length, rate: +best.rate.toFixed(2) };
}
