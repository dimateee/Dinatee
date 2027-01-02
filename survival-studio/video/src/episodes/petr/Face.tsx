import React from "react";
import { INK, lerp, pt, rng } from "./lib";

/* Лицо: начало координат — центр головы, ширина ~390, высота ~420. yaw −1…1 — поворот, глаза опережают голову в сценах. */
export type Mouth = { open?: number; w?: number; curve?: number; kind?: "norm" | "wavy" | "grit"; dx?: number };
export type FaceP = { yaw?: number; pitch?: number; gx?: number; gy?: number; lid?: number; low?: number; brow?: number; browA?: number; iris?: number; mouth?: Mouth; cold?: number; f?: number; wide?: number; tash?: number };
type Who = "S" | "P";

const IR = (() => { const r = rng(91); return Array.from({ length: 34 }, (_, i) => ({ a: (i / 34) * 360 + r() * 6, l: 0.55 + r() * 0.4, w: 1.2 + r() * 2.2, k: r() })); })();
const Iris: React.FC<{ c: Who; k: number }> = ({ c, k }) => (
  <g transform={`scale(${k})`}>
    <circle r={34} fill={`url(#${c === "S" ? "irisB" : "irisN"})`} stroke={c === "S" ? "#123058" : "#2a1206"} strokeWidth={4.5} />
    {IR.map((q, i) => <line key={i} x1={0} y1={-13} x2={0} y2={-34 * q.l} stroke={c === "S" ? (q.k < 0.5 ? "#e6f6ff" : "#2c69ad") : q.k < 0.5 ? "#f6c477" : "#5b2c0e"} strokeWidth={q.w} opacity={0.8} transform={`rotate(${q.a})`} />)}
    <circle r={15} fill="#0c0708" /><circle cx={-10} cy={-12} r={8} fill="#fff" /><circle cx={11} cy={11} r={3.6} fill="#fff" opacity={0.9} />
  </g>
);
const VEIN = ["M-70,-14 q14,4 20,-2 q5,7 13,6 M-51,-15 q3,-8 9,-11", "M-62,28 q10,-5 18,-1 q4,8 12,8", "M68,-22 q-13,5 -19,0 q-5,6 -12,5 M50,-22 q-3,-9 -8,-12", "M64,26 q-11,-3 -17,1 q-4,8 -11,7"];

const Eye: React.FC<{ who: Who; id: string; x: number; y: number; sx: number; p: FaceP; side: 1 | -1 }> = ({ who, id, x, y, sx, p, side }) => {
  const r = who === "S" ? 78 : 74, wide = p.wide ?? 1, ry = r * 1.02 * wide, lid = p.lid ?? 0.1, low = p.low ?? 0, skin = who === "S" ? "#eeb089" : "#dda078", sh = who === "S" ? "#d18f69" : "#b87654";
  const ly = -ry + lid * 2 * ry, by = ry - low * 1.0 * ry, slope = (p.browA ?? 0) * -16 * side * (lid > 0.9 ? 0 : 1);
  return (
    <g transform={`translate(${x},${y}) scale(${sx},1)`}>
      <clipPath id={id}><ellipse rx={r} ry={ry} /></clipPath>
      <ellipse rx={r} ry={ry} fill="url(#sclera)" />
      <g clipPath={`url(#${id})`}>
        <g fill="none" stroke="#d9645c" strokeWidth={2.2} strokeLinecap="round" opacity={0.75}>{VEIN.map((d, i) => <path key={i} d={d} />)}</g>
        <ellipse cy={-ry * 0.95} rx={r * 1.1} ry={ry * 0.45} fill="#6a3b3a" opacity={0.22} />
        <g transform={`translate(${(p.gx ?? 0) * 34},${(p.gy ?? 0) * 34})`}><Iris c={who} k={p.iris ?? 1} /></g>
        {lid > 0.01 && <g><path d={`M${-r - 8},${-ry - 30} H${r + 8} V${ly + slope} Q0,${ly + lid * 26 + 2} ${-r - 8},${ly - slope} Z`} fill={skin} /><path d={`M${-r - 8},${ly - slope - 13} Q0,${ly + lid * 26 - 12} ${r + 8},${ly + slope - 13}`} fill="none" stroke={sh} strokeWidth={4} opacity={0.8} /><path d={`M${r + 8},${ly + slope} Q0,${ly + lid * 26 + 2} ${-r - 8},${ly - slope}`} fill="none" stroke={INK} strokeWidth={9} /></g>}
        {low > 0.01 && <g><path d={`M${-r - 8},${ry + 30} H${r + 8} V${by} Q0,${by - 16 * low - 4} ${-r - 8},${by} Z`} fill={skin} /><path d={`M${-r - 8},${by} Q0,${by - 16 * low - 4} ${r + 8},${by}`} fill="none" stroke={INK} strokeWidth={6} /></g>}
      </g>
      {lid > 0.93 && <g><ellipse rx={r} ry={ry} fill={skin} /><path d={`M${-r * 0.72},${-ry * 0.42} Q0,${-ry * 0.78} ${r * 0.72},${-ry * 0.42}`} fill="none" stroke={sh} strokeWidth={5} strokeLinecap="round" /><path d={`M${-r * 0.9},${ry * 0.16} Q0,${ry * 0.78} ${r * 0.9},${ry * 0.16}`} fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" /><g stroke={INK} strokeWidth={5} strokeLinecap="round">{[-0.6, -0.22, 0.22, 0.6].map((q) => <line key={q} x1={q * r} y1={ry * (0.47 - Math.abs(q) * 0.26)} x2={q * r * 1.16} y2={ry * (0.74 - Math.abs(q) * 0.3)} />)}</g></g>}
      <ellipse rx={r} ry={ry} fill="none" stroke={INK} strokeWidth={6} opacity={lid > 0.93 ? 0.35 : 1} />
      <path d={`M${-r},${-4} A${r},${ry} 0 0 1 ${r},${-4}`} fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      <g stroke={INK} strokeWidth={4.5} strokeLinecap="round">{[0, 1, 2, 3].map((i) => { const a = (-150 + i * 15) * (Math.PI / 180), c = side < 0 ? Math.cos(a) : -Math.cos(a), s = Math.sin(a); return <line key={i} x1={c * r} y1={s * ry} x2={c * (r + 15)} y2={s * (ry + 13)} />; })}</g>
    </g>
  );
};

const MouthS: React.FC<{ id: string; m: Mouth; y: number; f: number; k?: number }> = ({ id, m, y, f, k = 1 }) => {
  const W = 62 * (m.w ?? 1) * k, o = Math.max(0, m.open ?? 0), c = (m.curve ?? 0) * 26, x = m.dx ?? 0;
  if (m.kind === "wavy") { const a = (i: number) => (i % 2 ? 1 : -1) * (9 + 2 * Math.sin(f * 1.1 + i)); return <path transform={`translate(${x},${y})`} d={`M${-W * 0.8},0 ` + Array.from({ length: 6 }, (_, i) => `q${W * 0.133},${a(i) * 1.6} ${W * 0.267},0`).join(" ")} fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />; }
  if (m.kind === "grit") {
    const h = 30 + o * 16, d = `M${-W},${-h * 0.55} Q0,${-h * 0.95} ${W},${-h * 0.55} Q${W + 14},0 ${W},${h * 0.6} Q0,${h} ${-W},${h * 0.6} Q${-W - 14},0 ${-W},${-h * 0.55} Z`, gap = o * 15;
    return <g transform={`translate(${x},${y})`}><clipPath id={id}><path d={d} /></clipPath><path d={d} fill="#4b0f16" /><g clipPath={`url(#${id})`}><rect x={-W - 20} y={-h - 10} width={2 * W + 40} height={h + 10 - gap / 2} fill="#fffaf0" /><rect x={-W - 20} y={gap / 2} width={2 * W + 40} height={h + 20} fill="#f1e8da" />{[-3, -2, -1, 0, 1, 2, 3].map((i) => <line key={i} x1={i * W * 0.29} x2={i * W * 0.29} y1={-h} y2={h} stroke={INK} strokeWidth={4} />)}<line x1={-W - 20} x2={W + 20} y1={-gap / 2} y2={-gap / 2} stroke={INK} strokeWidth={4} /><line x1={-W - 20} x2={W + 20} y1={gap / 2} y2={gap / 2} stroke={INK} strokeWidth={4} /></g><path d={d} fill="none" stroke={INK} strokeWidth={7} strokeLinejoin="round" /></g>;
  }
  if (o < 0.07) return <g transform={`translate(${x},${y})`} fill="none" stroke={INK} strokeLinecap="round"><path d={`M${-W * 0.72},${-c * 0.5} Q0,${c} ${W * 0.72},${-c * 0.5}`} strokeWidth={8} /><path d={`M${-16},${c * 0.5 + 20} q16,7 32,0`} stroke="#a5583f" strokeWidth={4} opacity={0.6} /></g>;
  const D = 20 + o * 62, top = -10 - o * 16, d = `M${-W},${top - c * 0.5} Q0,${top + c * 0.35 - 12} ${W},${top - c * 0.5} C${W * 1.06},${D * 0.55} ${W * 0.55},${D} 0,${D} C${-W * 0.55},${D} ${-W * 1.06},${D * 0.55} ${-W},${top - c * 0.5} Z`;
  return <g transform={`translate(${x},${y})`}><clipPath id={id}><path d={d} /></clipPath><path d={d} fill="#4a0d14" /><g clipPath={`url(#${id})`}><ellipse cx={0} cy={D * 1.02} rx={W * 0.72} ry={D * 0.42} fill="#d9584f" stroke="#8c2a29" strokeWidth={3} /><path d={`M${-W * 1.1},${top - 30} H${W * 1.1} V${top + 13 + o * 9} Q0,${top + 20 + o * 13} ${-W * 1.1},${top + 13 + o * 9} Z`} fill="#fffaf0" stroke={INK} strokeWidth={3.5} />{[-2, -1, 0, 1, 2].map((i) => <line key={i} x1={i * W * 0.33} x2={i * W * 0.33} y1={top - 20} y2={top + 18 + o * 11} stroke="#b9a891" strokeWidth={2.6} />)}</g><path d={d} fill="none" stroke={INK} strokeWidth={8} strokeLinejoin="round" /></g>;
};

const Ear: React.FC<{ x: number; y: number; s: 1 | -1; sx: number; who: Who }> = ({ x, y, s, sx, who }) => (
  <g transform={`translate(${x},${y}) scale(${s * sx},1)`}>
    <path d="M-14,-52 C22,-82 66,-62 62,-10 C60,36 34,66 -2,58 C-20,54 -24,-30 -14,-52 Z" fill={`url(#skin${who})`} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    <path d="M6,-36 C30,-52 46,-34 43,-6 C41,18 26,36 10,34 C20,14 6,2 16,-10 C22,-20 12,-30 6,-36 Z" fill="#a84a35" opacity={0.55} /><path d="M4,-38 C30,-54 47,-34 43,-4" fill="none" stroke="#7d3423" strokeWidth={4.5} strokeLinecap="round" />
    {who === "S" && <ellipse cx={30} cy={-20} rx={34} ry={36} fill="url(#blush)" />}
  </g>
);

// волосы: у часового рыжие пряди у висков, у Петра тёмные волны до плеч
type Lk = { d: string; c: string; l: string };
const lock = (x: number, y: number, s: number, L: number, w: number, c: string): Lk => ({ c, d: `M${pt([x - w, y])} C${pt([x - w - s * 4, y + L * 0.4])} ${pt([x - w * 0.5, y + L * 0.75])} ${pt([x + s * 9, y + L])} C${pt([x + w * 0.9, y + L * 0.72])} ${pt([x + w + s * 5, y + L * 0.35])} ${pt([x + w, y])} Z`, l: `M${pt([x - w * 0.15, y + 8])} Q${pt([x - w * 0.1, y + L * 0.5])} ${pt([x + s * 6, y + L * 0.82])}` });
const L_S = ([-1, 1] as const).map((s) => [lock(s * 184, -120, s, 120, 19, "#a9541a"), lock(s * 154, -130, -s, 112, 17, "#c56c22"), lock(s * 170, -128, s, 158, 18, "#e0913a")]);
const wave = (s: 1 | -1) => { // масса волос с одной стороны + пряди
  const X = (v: number) => s * v;
  const d = `M${X(60)},-190 C${X(200)},-210 ${X(236)},-140 ${X(226)},-84 C${X(276)},-52 ${X(272)},18 ${X(238)},40 C${X(292)},70 ${X(290)},142 ${X(246)},160 C${X(296)},188 ${X(288)},254 ${X(232)},262 C${X(226)},292 ${X(176)},302 ${X(158)},272 C${X(120)},288 ${X(92)},260 ${X(104)},226 L${X(60)},60 Z`;
  const l = [`M${X(206)},-120 C${X(236)},-60 ${X(196)},-20 ${X(222)},30 C${X(262)},90 ${X(196)},120 ${X(226)},170 C${X(252)},210 ${X(214)},236 ${X(206)},252`, `M${X(188)},-110 C${X(208)},-40 ${X(176)},20 ${X(200)},70 C${X(232)},130 ${X(172)},160 ${X(196)},214 C${X(200)},236 ${X(184)},256 ${X(172)},262`, `M${X(232)},-64 C${X(262)},-40 ${X(250)},0 ${X(226)},22 M${X(246)},62 C${X(276)},84 ${X(268)},130 ${X(236)},146 M${X(250)},182 C${X(276)},204 ${X(262)},240 ${X(232)},246`, `M${X(168)},60 C${X(192)},110 ${X(146)},150 ${X(164)},206 C${X(166)},232 ${X(146)},252 ${X(134)},250`];
  return { d, l };
};
const WV = [wave(-1), wave(1)];

export const Face: React.FC<{ who: Who; id: string; p: FaceP; hat?: React.ReactNode; back?: React.ReactNode; over?: React.ReactNode; muffled?: boolean; bald?: boolean }> = ({ who, id, p, hat, back, over, muffled, bald }) => {
  const y = p.yaw ?? 0, t = p.pitch ?? 0, S = who === "S", f = p.f ?? 0, hx = y * 50, hy = t * 26, ay = Math.abs(y), cold = p.cold ?? 1;
  const jw = Math.max(0, (p.mouth?.open ?? 0) - 0.05) * (muffled ? 8 : 34), js = y * 14;
  const head = S ? `M-186,-60 C-196,-230 196,-230 186,-60 C196,${70 + jw * 0.4} ${134 + js},${212 + jw} ${js},${216 + jw} C${-134 + js},${212 + jw} -196,${70 + jw * 0.4} -186,-60 Z` : `M-180,-70 C-190,-240 190,-240 180,-70 C188,40 ${168 + js},${130 + jw * 0.7} ${112 + js},${190 + jw} C${70 + js},${230 + jw} ${-70 + js},${230 + jw} ${-112 + js},${190 + jw} C${-168 + js},${130 + jw * 0.7} -188,40 -180,-70 Z`;
  const ex = S ? 80 : 77, ey = (S ? -8 : -14) + hy, r = S ? 78 : 74, nb = (S ? 92 : 96) + hy, nx = hx + y * 20, nw = S ? 44 : 40;
  const brow = (p.brow ?? 0) * -26, bA = (p.browA ?? 0) * -17;
  const eyeX = (s: 1 | -1) => hx + s * ex * (1 - 0.1 * ay) - y * 4, sq = (s: 1 | -1) => 1 - 0.2 * Math.max(0, s * y);
  return (
    <g>
      {back}
      {!S && !bald && <g transform={`translate(${-hx * 0.25},0)`}>{WV.map((c, i) => <g key={i} transform={`translate(${Math.sin(f * 0.07 + i) * 2},0)`}><path d={c.d} fill="url(#hairP)" stroke={INK} strokeWidth={9} strokeLinejoin="round" />{c.l.map((q, j) => <g key={j} fill="none" strokeLinecap="round"><path d={q} stroke="#120805" strokeWidth={9} opacity={0.75} /><path d={q} stroke="#8a5a3c" strokeWidth={4} transform={`translate(${i ? -7 : 7},2)`} opacity={0.9} /></g>)}</g>)}</g>}
      <Ear who={who} x={-182 + y * 20} y={6 + hy * 0.5} s={-1} sx={1 - 0.5 * Math.max(0, -y)} /><Ear who={who} x={182 + y * 20} y={6 + hy * 0.5} s={1} sx={1 - 0.5 * Math.max(0, y)} />
      <path d={head} fill={`url(#skin${who})`} />
      <clipPath id={id + "h"}><path d={head} /></clipPath>
      <g clipPath={`url(#${id}h)`}>
        <path d="M-200,-60 C-150,120 -60,196 200,150 L200,240 L-200,240 Z" fill="#8b3c2a" opacity={0.13} />
        <ellipse cx={-118 + hx} cy={74 + hy} rx={74} ry={56} fill="url(#blush)" opacity={0.85 * cold} /><ellipse cx={118 + hx} cy={74 + hy} rx={74} ry={56} fill="url(#blush)" opacity={0.85 * cold} />
        <path d="M-210,-230 H210 V-104 Q0,-82 -210,-104 Z" fill="#5a2418" opacity={0.24} />
        {!S && <g fill="none" stroke="#a7654a" strokeWidth={4.5} strokeLinecap="round" opacity={0.8}><path d={`M${hx - 118},${66 + hy} q34,26 74,10`} /><path d={`M${hx + 118},${66 + hy} q-34,26 -74,10`} /><path d={`M${hx},${184 + hy} q-3,14 0,24`} /></g>}
        {!S && <g stroke="#6b3a2a" strokeWidth={2} opacity={0.28}>{STUB.map((q, i) => <line key={i} x1={q[0] + hx} y1={q[1] + hy} x2={q[0] + hx + 2} y2={q[1] + 6 + hy} />)}</g>}
      </g>
      <path d={head} fill="none" stroke={INK} strokeWidth={9} strokeLinejoin="round" />
      {S && L_S.map((c, i) => <g key={i} transform={`translate(${y * 12},0)`}>{c.map((q, j) => <g key={j}><path d={q.d} fill={q.c} stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d={q.l} fill="none" stroke="#ffd08a" strokeWidth={3.4} opacity={0.7} strokeLinecap="round" /></g>)}</g>)}
      <Eye who={who} id={id + "l"} x={eyeX(-1)} y={ey} sx={sq(-1)} p={p} side={-1} /><Eye who={who} id={id + "r"} x={eyeX(1)} y={ey} sx={sq(1)} p={p} side={1} />
      {/* брови */}
      {([-1, 1] as const).map((s) => { const cx = eyeX(s), by = ey - r * (p.wide ?? 1) - (S ? 18 : 12) + brow, w = (S ? 56 : 68) * sq(s), th = S ? 9 : 15; return <g key={s} transform={`translate(${cx},${by}) rotate(${s * bA})`}><path d={`M${-w},${s < 0 ? 9 : 3} Q${-w * 0.2},${-20} ${w},${s < 0 ? 3 : 9} L${w - 6},${(s < 0 ? 3 : 9) + th} Q${-w * 0.1},${-20 + th * 1.7} ${-w + 6},${(s < 0 ? 9 : 3) + th} Z`} fill={S ? "#8d4416" : "#1d110d"} stroke={INK} strokeWidth={5} strokeLinejoin="round" />{!S && [-2, -1, 0, 1, 2].map((i) => <line key={i} x1={i * w * 0.34} y1={-3 + Math.abs(i) * 4} x2={i * w * 0.34 + s * 8} y2={8 + Math.abs(i) * 4} stroke="#5c3b2c" strokeWidth={3} />)}</g>; })}
      {/* нос */}
      {(() => {
        const bx = hx - y * 2, d = `M${bx - 13 + y * 6},${ey - 2} C${bx - 15 + y * 12},${nb - 52} ${nx - nw - 6},${nb - 34} ${nx - nw},${nb} C${nx - nw},${nb + 32} ${nx + nw},${nb + 32} ${nx + nw},${nb} C${nx + nw + 6},${nb - 34} ${bx + 15 + y * 12},${nb - 52} ${bx + 13 + y * 6},${ey - 2} Z`;
        return <g><path d={d} fill={`url(#nose${who})`} /><ellipse cx={nx} cy={nb - 2} rx={nw} ry={28} fill="url(#blush)" opacity={cold} /><path d={`M${nx - nw + 2},${nb - 14} C${nx - nw - 6},${nb + 32} ${nx + nw + 6},${nb + 32} ${nx + nw - 2},${nb - 14}`} fill="none" stroke={INK} strokeWidth={7.5} strokeLinecap="round" />
          <path d={`M${bx + 13 + y * 6},${ey - 2} C${bx + 15 + y * 12},${nb - 52} ${nx + nw + 3},${nb - 36} ${nx + nw - 2},${nb - 12}`} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" opacity={lerp(0.55, 1, Math.max(0, y))} />
          <path d={`M${bx - 13 + y * 6},${ey - 2} C${bx - 15 + y * 12},${nb - 52} ${nx - nw - 3},${nb - 36} ${nx - nw + 2},${nb - 12}`} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" opacity={lerp(0.55, 1, Math.max(0, -y)) * (y > 0.35 ? 0 : 1)} />
          <ellipse cx={nx - 15} cy={nb + 12} rx={8} ry={5.5} fill="#5b1710" /><ellipse cx={nx + 15} cy={nb + 12} rx={8} ry={5.5} fill="#5b1710" /><ellipse cx={nx - 7} cy={nb - 15} rx={9} ry={13} fill="#fff" opacity={0.62} /></g>;
      })()}
      {!muffled && <MouthS id={id + "m"} m={{ ...(p.mouth ?? {}), dx: hx + y * 12 + (p.mouth?.dx ?? 0) }} y={(S ? 152 : 168) + hy * 0.9} f={f} k={S ? 1 : 0.95} />}
      {/* усы Петра: тонкие, кончики вверх */}
      {!S && !muffled && ([-1, 1] as const).map((s) => { const k = sq(s), my = 138 + hy, tw = Math.sin(f * 0.23) * 2, tu = p.tash ?? 0; return <g key={s} transform={`translate(${hx + y * 10},${my}) scale(${s * k},1) rotate(${-tu * 16}) scale(${1 + tu * 0.12},1)`}><path d={`M2,-7 C26,-22 62,-8 84,-14 C102,-20 112,-38 ${116 + tw},${-58} C${124},-26 106,8 76,12 C48,16 18,14 2,8 Z`} fill="#22130e" stroke={INK} strokeWidth={5.5} strokeLinejoin="round" /><path d={`M14,-4 C40,-10 66,2 92,-10 M20,5 C44,4 66,8 84,2`} fill="none" stroke="#6d4733" strokeWidth={3.4} strokeLinecap="round" /></g>; })}
      {over}
      {hat && <g transform={`translate(${hx * 0.35},${hy * 0.7})`}>{hat}</g>}
    </g>
  );
};
const STUB = (() => { const r = rng(40); return Array.from({ length: 70 }, () => [(r() - 0.5) * 230, 120 + r() * 92]); })();
