import React from "react";
import { Easing, interpolate } from "remotion";

/* Инструменты 2D-вырезки «Часовой»: толстый контур, ткань штрихами, мех прядями, рукава-трубки с локтем по IK. */
export const INK = "#25130f";
export type P2 = [number, number];
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ease = Easing.inOut(Easing.cubic), outC = Easing.out(Easing.cubic), outB = Easing.out(Easing.back(1.7));
export const ip = (f: number, a: number[], b: number[], e = ease) => interpolate(f, a, b, { ...clamp, easing: e });
export const rng = (seed: number) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const r1 = (v: number) => Math.round(v * 10) / 10;
export const pt = (p: P2) => `${r1(p[0])},${r1(p[1])}`;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** плавный шум из синусов: дыхание, дрожь */
export const wob = (f: number, sp: number, ph = 0) => Math.sin(f * sp + ph) * 0.6 + Math.sin(f * sp * 1.73 + ph * 2.1) * 0.4;

/** моргание: 0 открыто … 1 закрыто; моменты в секундах */
export const blink = (f: number, times: number[], fps = 30) => times.reduce((m, t) => { const q = f - t * fps; return Math.max(m, interpolate(q, [-2, 0, 1, 5], [0, 1, 1, 0], clamp)); }, 0);

export const ik = (a: P2, b: P2, l1: number, l2: number, bend: number): { el: P2; h: P2 } => {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; const mx = (l1 + l2) * 0.985;
  if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
  const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)) * bend;
  return { el: [a[0] + (dx * q) / d - (dy * h) / d, a[1] + (dy * q) / d + (dx * h) / d], h: [a[0] + dx, a[1] + dy] };
};
/** рукав/штанина: мягкий изгиб в локте, ширина меняется по длине */
export const tube = (a: P2, e: P2, h: P2, w: [number, number, number]): string => {
  const n = 16, pts: P2[] = [], ws: number[] = []; const k = 0.32;
  const e1: P2 = [lerp(e[0], a[0], k), lerp(e[1], a[1], k)], e2: P2 = [lerp(e[0], h[0], k), lerp(e[1], h[1], k)];
  for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([lerp(a[0], e1[0], t), lerp(a[1], e1[1], t)]); ws.push(lerp(w[0], w[1], t * 0.8)); }
  for (let i = 1; i < n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * e1[0] + 2 * u * t * e[0] + t * t * e2[0], u * u * e1[1] + 2 * u * t * e[1] + t * t * e2[1]]); ws.push(lerp(lerp(w[0], w[1], 0.8), lerp(w[1], w[2], 0.2), t)); }
  for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([lerp(e2[0], h[0], t), lerp(e2[1], h[1], t)]); ws.push(lerp(w[1], w[2], 0.2 + 0.8 * t)); }
  const L: P2[] = [], R: P2[] = [];
  pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)]; const dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1, r = ws[i] / 2; L.push([p[0] - (dy / d) * r, p[1] + (dx / d) * r]); R.push([p[0] + (dy / d) * r, p[1] - (dx / d) * r]); });
  const a0 = ws[0] / 2, a1 = ws[ws.length - 1] / 2;
  return `M${pt(L[0])} L${L.slice(1).map(pt).join(" ")} A${r1(a1)},${r1(a1)} 0 0 0 ${pt(R[R.length - 1])} L${R.slice(0, -1).reverse().map(pt).join(" ")} A${r1(a0)},${r1(a0)} 0 0 0 ${pt(L[0])} Z`;
};
export const ang = (a: P2, b: P2) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

/** мех/волосы: рваные клинья вдоль ломаной, от дальнего ряда к ближнему */
export const tufts = (line: P2[], dir: (t: number) => P2, o: { n: number; rows: number; len: number; w: number; colors: string[]; seed: number; spread?: number }) => {
  const r = rng(o.seed), out: { d: string; c: string }[] = []; const segL = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])), tot = segL.reduce((a, b) => a + b, 0);
  const at = (t: number): P2 => { let s = t * tot; for (let i = 0; i < segL.length; i++) { if (s <= segL[i] || i === segL.length - 1) { const k = s / segL[i]; return [lerp(line[i][0], line[i + 1][0], k), lerp(line[i][1], line[i + 1][1], k)]; } s -= segL[i]; } return line[0]; };
  for (let j = 0; j < o.rows; j++) for (let i = 0; i < o.n; i++) {
    const t = Math.min(1, Math.max(0, (i + r()) / o.n)), p = at(t), d = dir(t), L = o.len * (0.65 + r() * 0.7), a = (r() - 0.5) * (o.spread ?? 0.7), c = Math.cos(a), s = Math.sin(a), dx = d[0] * c - d[1] * s, dy = d[0] * s + d[1] * c, w = o.w * (0.6 + r() * 0.8);
    const b: P2 = [p[0] - d[0] * o.len * 0.45 * (1 - j / o.rows) * 1.2, p[1] - d[1] * o.len * 0.45 * (1 - j / o.rows) * 1.2];
    out.push({ c: o.colors[Math.floor(r() * o.colors.length)], d: `M${pt([b[0] - dy * w, b[1] + dx * w])} Q${pt([b[0] + dx * L * 0.6 - dy * w * 0.9, b[1] + dy * L * 0.6 + dx * w * 0.9])} ${pt([b[0] + dx * L, b[1] + dy * L])} Q${pt([b[0] + dx * L * 0.5 + dy * w, b[1] + dy * L * 0.5 - dx * w])} ${pt([b[0] + dy * w, b[1] - dx * w])} Z` });
  }
  return out;
};
export const Tufts: React.FC<{ t: { d: string; c: string }[]; sw?: number; ink?: string }> = React.memo(({ t, sw = 1.6, ink = "rgba(30,14,8,.55)" }) => <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">{t.map((q, i) => <path key={i} d={q.d} fill={q.c} />)}</g>);

/** деталь костюма: цвет + фактура + контур */
export const Cut: React.FC<{ d: string; fill: string; tex?: string; sw?: number; ink?: string; to?: number; children?: React.ReactNode }> = ({ d, fill, tex, sw = 7, ink = INK, to = 1, children }) => (
  <g><path d={d} fill={fill} />{tex && <path d={d} fill={`url(#${tex})`} opacity={to} />}{children}<path d={d} fill="none" stroke={ink} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" /></g>
);
export const Btn: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 10 }) => (
  <g><circle cx={x} cy={y} r={r} fill="url(#gold)" stroke={INK} strokeWidth={3.5} /><circle cx={x - r * 0.25} cy={y - r * 0.3} r={r * 0.3} fill="#fff8dc" /></g>
);

const Weave: React.FC<{ id: string; seed: number; n?: number; w?: string; b?: string; s?: number }> = ({ id, seed, n = 120, w = "255,255,255", b = "0,0,0", s = 260 }) => {
  const r = rng(seed);
  return (
    <pattern id={id} width={s} height={s} patternUnits="userSpaceOnUse">
      {Array.from({ length: n }, (_, i) => { const v = r() < 0.45, L = 10 + r() * 52, x = r() * (s - (v ? 3 : L)), y = r() * (s - (v ? L : 3)), lt = r() < 0.58; return <rect key={i} x={r1(x)} y={r1(y)} width={r1(v ? 1.6 + r() * 1.6 : L)} height={r1(v ? L : 1.6 + r() * 1.6)} rx={1} fill={`rgba(${lt ? w : b},${(lt ? 0.1 + r() * 0.24 : 0.1 + r() * 0.2).toFixed(2)})`} />; })}
    </pattern>
  );
};
const G: React.FC<{ id: string; c: string[]; v?: [number, number, number, number] }> = ({ id, c, v = [0, 0, 0, 1] }) => <linearGradient id={id} x1={v[0]} y1={v[1]} x2={v[2]} y2={v[3]}>{c.map((q, i) => <stop key={i} offset={i / (c.length - 1)} stopColor={q} />)}</linearGradient>;
const R: React.FC<{ id: string; s: [number, string, number?][]; cx?: number; cy?: number; r?: number }> = ({ id, s, cx = 0.5, cy = 0.5, r = 0.5 }) => <radialGradient id={id} cx={cx} cy={cy} r={r}>{s.map((q, i) => <stop key={i} offset={q[0]} stopColor={q[1]} stopOpacity={q[2] ?? 1} />)}</radialGradient>;

export const Defs: React.FC = React.memo(() => (
  <defs>
    <Weave id="wv" seed={11} /><Weave id="wvd" seed={23} n={150} /><Weave id="wvf" seed={37} n={70} w="255,240,210" />
    <pattern id="knit" width={26} height={22} patternUnits="userSpaceOnUse"><path d="M1,2 L13,15 L25,2" fill="none" stroke="rgba(40,12,6,.42)" strokeWidth={4.5} strokeLinecap="round" /><path d="M2,-3 L13,9 L24,-3" fill="none" stroke="rgba(255,236,190,.28)" strokeWidth={3} strokeLinecap="round" /></pattern>
    <pattern id="grain" width={180} height={600} patternUnits="userSpaceOnUse">{(() => { const r = rng(5); return Array.from({ length: 34 }, (_, i) => { const x = r() * 180, y = r() * 560, L = 60 + r() * 260; return <path key={i} d={`M${r1(x)},${r1(y)} q${r1((r() - 0.5) * 9)},${r1(L / 2)} 0,${r1(L)}`} fill="none" stroke={r() < 0.6 ? "rgba(30,12,4,.32)" : "rgba(255,214,160,.2)"} strokeWidth={1.5 + r() * 2.4} strokeLinecap="round" />; }); })()}</pattern>
    <pattern id="frost" width={200} height={200} patternUnits="userSpaceOnUse">{(() => { const r = rng(77); return Array.from({ length: 46 }, (_, i) => <circle key={i} cx={r1(r() * 200)} cy={r1(r() * 200)} r={r1(1 + r() * 2.6)} fill={`rgba(255,255,255,${(0.25 + r() * 0.5).toFixed(2)})`} />); })()}</pattern>
    <R id="skinS" cx={0.46} cy={0.42} r={0.62} s={[[0, "#fbd6b6"], [0.5, "#f1b892"], [0.82, "#dc936c"], [1, "#b96c4d"]]} />
    <R id="skinP" cx={0.46} cy={0.42} r={0.62} s={[[0, "#f6cda9"], [0.5, "#e5a980"], [0.82, "#c77f5a"], [1, "#9c5a3e"]]} />
    <G id="skinH" c={["#f7c9a6", "#e2a078", "#b96f4f"]} v={[0, 0, 1, 1]} />
    <R id="blush" s={[[0, "#e23b2c", 0.62], [0.55, "#e23b2c", 0.3], [1, "#e23b2c", 0]]} />
    <R id="noseS" cx={0.5} cy={0.25} r={0.9} s={[[0, "#f2b48e", 0.95], [0.5, "#e07a5c"], [1, "#a93a2e"]]} />
    <R id="noseP" cx={0.5} cy={0.25} r={0.9} s={[[0, "#e5a980", 0.95], [0.5, "#cf7d5c"], [1, "#8e3f2c"]]} />
    <R id="sclera" cx={0.45} cy={0.4} r={0.62} s={[[0, "#ffffff"], [0.7, "#f8f4f2"], [1, "#cfc3c6"]]} />
    <R id="irisB" s={[[0, "#bfe6ff"], [0.55, "#5aa7e6"], [1, "#1e4f93"]]} /><R id="irisN" s={[[0, "#e8a552"], [0.55, "#9a5a22"], [1, "#3f1f0c"]]} />
    <G id="hairP" c={["#4d3022", "#2f1c14", "#1c0f0a"]} v={[0.1, 0, 0.9, 1]} /><G id="green" c={["#3c9468", "#23694a", "#123d2c"]} v={[0.1, 0, 0.9, 1]} /><G id="greenS" c={["#318058", "#1c573c"]} /><G id="greenD" c={["#1f6044", "#0f3526"]} />
    <G id="red" c={["#ee4f43", "#c22824", "#85161b"]} v={[0.1, 0, 0.9, 1]} /><G id="redD" c={["#a71f22", "#5a0d17"]} />
    <G id="gold" c={["#fff0ad", "#f0bd45", "#a9671a"]} v={[0.1, 0, 0.8, 1]} /><G id="goldH" c={["#8d5113", "#f3c34d", "#fff3bd", "#e0a032", "#7d430f"]} v={[0, 0, 1, 0]} />
    <G id="felt" c={["#4b4657", "#2a2634", "#15121c"]} v={[0.2, 0, 0.7, 1]} /><G id="steel" c={["#f4f9fc", "#a9bccb", "#55687a"]} /><G id="steelH" c={["#55687a", "#dfe9f0", "#8396a7"]} v={[0, 0, 1, 0]} />
    <G id="wood" c={["#c98a52", "#8e552c", "#56301a"]} v={[0, 0, 0.4, 1]} /><G id="plank" c={["#a4683b", "#7b4826", "#54301b"]} v={[0, 0, 1, 0]} /><G id="leather" c={["#a86a38", "#6f4120", "#42230f"]} />
    <G id="buff" c={["#f3e3bd", "#cfae76", "#8e6c3e"]} /><G id="linen" c={["#ffffff", "#e7e4ea", "#b9b5c6"]} />
    <G id="cloak" c={["#5d4a72", "#3b2c4e", "#1f152c"]} v={[0.1, 0, 0.9, 1]} /><G id="cloakD" c={["#33264a", "#160e22"]} /><G id="boot" c={["#4e4450", "#241c26", "#0f0a10"]} v={[0.1, 0, 0.9, 1]} />
    <G id="scarf" c={["#f0b64a", "#cf7f26", "#8a4614"]} v={[0, 0, 0.3, 1]} /><G id="sash" c={["#9cc9ff", "#3f83dc", "#1b4595"]} v={[0, 0, 1, 1]} />
    <G id="sky" c={["#183a74", "#3566a6", "#7ea6cf", "#f3c3a5", "#f7d9b4"]} /><G id="snow" c={["#ffffff", "#dfeaf7", "#a9c1de"]} /><G id="snowG" c={["#e9f1fb", "#bcd0e8", "#8ea9cc"]} /><G id="snowF" c={["#ffffff", "#cfdff1", "#8eaacd"]} />
    <R id="glow" s={[[0, "#ffe7a0", 0.95], [0.25, "#ffc15a", 0.5], [0.6, "#ff9c3a", 0.16], [1, "#ff8a2a", 0]]} /><R id="vap" s={[[0, "#ffffff", 0.75], [0.6, "#ffffff", 0.3], [1, "#ffffff", 0]]} /><R id="shad" s={[[0, "#16294e", 0.6], [0.6, "#16294e", 0.32], [1, "#16294e", 0]]} />
    <G id="ice" c={["#ffffff", "#bfe2f8", "#6fa9d6"]} /><G id="tear" c={["#f2fbff", "#a9dcf7", "#4d9dd2"]} /><G id="paper" c={["#fbedc8", "#ecd199", "#c39a59"]} v={[0, 0, 0.5, 1]} />
  </defs>
));
/** снег на краю: бугристая шапка */
export const snowCap = (x0: number, x1: number, y: (t: number) => number, h: number, seed: number, k = 7) => {
  const r = rng(seed), n = Math.max(2, Math.round(Math.abs(x1 - x0) / (h * k * 0.32))); let d = `M${pt([x0, y(0) + 4])}`;
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; d += ` Q${pt([lerp(x0, x1, (t0 + t1) / 2), y((t0 + t1) / 2) - h * (1.5 + r() * 0.8)])} ${pt([lerp(x0, x1, t1), y(t1) - (i === n - 1 ? -4 : h * 0.35)])}`; }
  for (let i = n; i > 0; i--) { const t0 = i / n, t1 = (i - 1) / n; d += ` Q${pt([lerp(x0, x1, (t0 + t1) / 2), y((t0 + t1) / 2) + h * (0.55 + r() * 0.7)])} ${pt([lerp(x0, x1, t1), y(t1) + 4])}`; }
  return d + " Z";
};
