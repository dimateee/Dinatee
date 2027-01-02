import React from "react";
import { Cut, INK, lerp, P2, pt, rng } from "./lib";
import { Decree, Lantern } from "./Props";

/* Фоны 1080×1920 с запасом по краям. Слои: небо — дальний — средний — земля; параллакс задаёт сцена. */
export const Sky: React.FC<{ f?: number }> = React.memo(() => {
  const r = rng(17);
  return <g><rect x={-300} y={-300} width={1700} height={1700} fill="url(#sky)" />{Array.from({ length: 26 }, (_, i) => { const x = r() * 1500 - 200, y = r() * 520 - 60, k = 2 + r() * 4; return <path key={i} d={`M${x - k * 2},${y} L${x},${y - k * 0.5} L${x + k * 2},${y} L${x},${y + k * 0.5} Z M${x},${y - k * 2} L${x + k * 0.5},${y} L${x},${y + k * 2} L${x - k * 0.5},${y} Z`} fill="#fff" opacity={0.35 + r() * 0.5} />; })}
    {[[120, 250, 300], [820, 170, 260], [560, 400, 380], [20, 560, 300], [960, 620, 340], [420, 720, 300]].map(([x, y, w], i) => <g key={i} fill={i > 2 ? "#ffe3cf" : "#a9c6e6"} opacity={i > 2 ? 0.5 : 0.35}><rect x={x - w / 2} y={y} width={w} height={20} rx={10} /><rect x={x - w * 0.28} y={y - 17} width={w * 0.62} height={18} rx={9} /><rect x={x - w * 0.1} y={y + 17} width={w * 0.5} height={14} rx={7} /></g>)}</g>;
});
/** Петропавловский собор: шпиль с ангелом, барочный фасад */
export const Spire: React.FC<{ x: number; y: number; k?: number }> = React.memo(({ x, y, k = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${k})`}>
    <Cut d="M-150,0 V-250 H150 V0 Z" fill="#e6b978" tex="wvd" /><path d="M-170,-250 L0,-320 L170,-250 Z" fill="#4f7d6c" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    {[-96, 0, 96].map((q) => <g key={q}><path d={`M${q - 24},-70 V-176 a24,24 0 0 1 48,0 V-70 Z`} fill="#33415f" stroke={INK} strokeWidth={6} /><path d={`M${q},-70 V-196 M${q - 24},-128 h48`} stroke="#f6e7c8" strokeWidth={4} /></g>)}{[-142, -50, 50, 142].map((q) => <rect key={q} x={q - 9} y={-246} width={18} height={246} fill="#fbf2e0" stroke={INK} strokeWidth={4} />)}
    <Cut d="M-74,-300 V-430 H74 V-300 Z" fill="#edc68a" tex="wvd" /><circle cx={0} cy={-366} r={34} fill="#fbf7ee" stroke={INK} strokeWidth={6} /><path d="M0,-366 V-390 M0,-366 L16,-356" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    <Cut d="M-56,-430 V-510 H56 V-430 Z" fill="#e6b978" tex="wvd" /><path d="M-22,-436 V-478 a22,22 0 0 1 44,0 V-436 Z" fill="#33415f" stroke={INK} strokeWidth={5} />
    <path d="M-62,-510 C-60,-560 -26,-566 -24,-596 H24 C26,-566 60,-560 62,-510 Z" fill="url(#goldH)" stroke={INK} strokeWidth={7} strokeLinejoin="round" /><path d="M-24,-596 L-4,-960 H4 L24,-596 Z" fill="url(#goldH)" stroke={INK} strokeWidth={6.5} strokeLinejoin="round" />{[0.2, 0.4, 0.6, 0.8].map((t) => <path key={t} d={`M${-lerp(24, 5, t)},${lerp(-596, -950, t)} h${2 * lerp(24, 5, t)}`} stroke="#8d5113" strokeWidth={3} />)}
    <circle cx={0} cy={-968} r={12} fill="url(#gold)" stroke={INK} strokeWidth={5} /><path d="M0,-980 V-1036 M-12,-1022 H12" stroke={INK} strokeWidth={12} strokeLinecap="round" /><path d="M0,-980 V-1036 M-12,-1022 H12" stroke="#f6c850" strokeWidth={5.5} strokeLinecap="round" /><path d="M4,-984 C26,-1010 48,-1004 56,-992 C40,-988 24,-974 4,-972 Z" fill="url(#gold)" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />
    <path d="M-172,-250 C-150,-282 -110,-280 -84,-298 C-50,-320 -20,-326 0,-330 C30,-324 70,-300 96,-290 C130,-280 156,-268 172,-250 C130,-262 100,-256 60,-280 C20,-300 -30,-296 -60,-278 C-100,-262 -140,-262 -172,-250 Z" fill="url(#snow)" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
  </g>
));
const House: React.FC<{ x: number; y: number; w: number; h: number; c: string; rf: string; seed: number }> = ({ x, y, w, h, c, rf, seed }) => {
  const r = rng(seed), n = Math.max(2, Math.round(w / 74));
  return <g transform={`translate(${x},${y})`}><Cut d={`M0,0 V${-h} H${w} V0 Z`} fill={c} tex="wvd" /><path d={`M-16,${-h} L${w * 0.14},${-h - w * 0.36} H${w * 0.86} L${w + 16},${-h} Z`} fill={rf} stroke={INK} strokeWidth={7} strokeLinejoin="round" /><rect x={w * 0.66} y={-h - w * 0.5} width={28} height={w * 0.24} fill="#9a4a35" stroke={INK} strokeWidth={6} />
    {Array.from({ length: n * (h > 150 ? 2 : 1) }, (_, i) => { const wx = ((i % n) + 0.5) * (w / n), wy = -h + 30 + Math.floor(i / n) * 92, lit = r() < 0.72; return <g key={i}><rect x={wx - 19} y={wy} width={38} height={54} fill={lit ? "#ffd264" : "#3a4a6c"} stroke={INK} strokeWidth={5.5} /><path d={`M${wx},${wy} v54 M${wx - 19},${wy + 24} h38`} stroke={INK} strokeWidth={3.5} /><path d={`M${wx - 25},${wy + 56} q25,-12 50,0 v7 h-50 Z`} fill="#fff" stroke={INK} strokeWidth={4} /></g>; })}
    <path d={`M-22,${-h + 2} C${w * 0.02},${-h - w * 0.14} ${w * 0.06},${-h - w * 0.3} ${w * 0.14},${-h - w * 0.4} C${w * 0.4},${-h - w * 0.45} ${w * 0.6},${-h - w * 0.43} ${w * 0.86},${-h - w * 0.4} C${w * 0.94},${-h - w * 0.28} ${w},${-h - w * 0.14} ${w + 22},${-h + 2} C${w * 0.9},${-h - w * 0.12} ${w * 0.7},${-h - w * 0.07} ${w * 0.52},${-h - w * 0.14} C${w * 0.34},${-h - w * 0.06} ${w * 0.14},${-h - w * 0.13} -22,${-h + 2} Z`} fill="url(#snow)" stroke={INK} strokeWidth={6} strokeLinejoin="round" /></g>;
};
const Ship: React.FC<{ x: number; y: number; k: number; f: number }> = ({ x, y, k, f }) => {
  const fl = (px: number, py: number, c: string, i: number) => { const a = Math.sin(f * 0.16 + i) * 6; return <path d={`M${px},${py} q26,${-10 + a} 50,${a * 0.5} l-14,13 l16,13 q-28,${6 - a} -52,2 Z`} fill={c} stroke={INK} strokeWidth={5} strokeLinejoin="round" />; };
  return <g transform={`translate(${x},${y}) scale(${k})`}>{[-110, 0, 110].map((m, i) => <g key={m}><path d={`M${m},-40 V${-420 - (i === 1 ? 70 : 0)}`} stroke={INK} strokeWidth={16} strokeLinecap="round" /><path d={`M${m},-40 V${-420 - (i === 1 ? 70 : 0)}`} stroke="#8a5a34" strokeWidth={7} />{[-170, -270, -360].map((q, j) => <g key={q}><path d={`M${m - 62 + j * 13},${q} H${m + 62 - j * 13}`} stroke={INK} strokeWidth={22} strokeLinecap="round" /><path d={`M${m - 60 + j * 13},${q - 2} H${m + 60 - j * 13}`} stroke="#eef5fc" strokeWidth={12} strokeLinecap="round" /></g>)}{fl(m, -430 - (i === 1 ? 70 : 0), i === 1 ? "#d3302a" : "#2f6fc4", i)}</g>)}<path d="M-110,-420 L-220,-60 M110,-420 L220,-60 M0,-490 L-110,-300 M0,-490 L110,-300" stroke={INK} strokeWidth={4} opacity={0.7} /><Cut d="M-230,-76 C-120,-50 120,-50 236,-90 C226,-30 196,0 160,8 H-160 C-196,0 -222,-36 -230,-76 Z" fill="url(#wood)" tex="grain" sw={8}><path d="M-222,-46 C-110,-24 110,-24 226,-56" fill="none" stroke="#f0bd45" strokeWidth={9} /></Cut></g>;
};
/** Город за спиной Петра: Нева, корабли во льду, домики, шпиль */
export const City: React.FC<{ f: number; dx?: number }> = ({ f, dx = 0 }) => (
  <g>
    <g transform={`translate(${dx * 0.25},0)`}><Spire x={300} y={1010} k={0.84} /><path d="M-300,1010 C-60,920 200,990 420,960 C700,930 900,1000 1400,930 V1200 H-300 Z" fill="#b6cde6" stroke={INK} strokeWidth={6} /></g>
    <g transform={`translate(${dx * 0.4},0)`}><Ship x={860} y={1060} k={0.8} f={f} /></g>
    <g transform={`translate(${dx * 0.5},0)`}><House x={-150} y={1100} w={250} h={176} c="#d98752" rf="#5a3b4f" seed={3} /><House x={470} y={1096} w={170} h={110} c="#c7a25c" rf="#41586e" seed={6} /><House x={990} y={1100} w={240} h={186} c="#c2604b" rf="#3f4f63" seed={9} /></g>
    <g transform={`translate(${dx * 0.7},0)`}><path d="M-300,1090 C0,1050 240,1106 560,1078 C840,1054 1080,1106 1400,1070 V3000 H-300 Z" fill="url(#snowG)" stroke={INK} strokeWidth={7} /></g>
    <Ground y={1180} seed={4} />
  </g>
);
export const Ground: React.FC<{ y: number; seed: number; path?: boolean }> = React.memo(({ y, seed, path = true }) => {
  const r = rng(seed);
  return <g>{path && <path d={`M420,${y - 60} C380,${y + 120} 120,${y + 460} -60,1960 L-420,3000 H1500 L1140,1960 C960,${y + 460} 700,${y + 120} 660,${y - 60} Z`} fill="#f4f8fd" opacity={0.55} />}
    {Array.from({ length: 34 }, (_, i) => { const t = r(), yy = y + t * t * 720, w = 40 + t * 150, x = r() * 1500 - 200; return <path key={i} d={`M${x},${yy} q${w / 2},${-6 - t * 12} ${w},0`} fill="none" stroke="#7d9cc6" strokeWidth={4 + t * 4} opacity={0.5} strokeLinecap="round" />; })}
    {path && Array.from({ length: 12 }, (_, i) => { const t = (i + 1) / 13, yy = y - 20 + t * t * 740, k = 0.3 + t * 1.0, s = i % 2 ? 1 : -1; return <g key={i} transform={`translate(${540 + s * 62 * k},${yy}) scale(${k})`}><ellipse rx={38} ry={19} fill="#7895c2" opacity={0.75} /><ellipse cy={-5} rx={34} ry={14} fill="#a3bbdb" opacity={0.8} /></g>; })}</g>;
});

const BR = ["#b4483a", "#a53c31", "#c0573f", "#97342e", "#b94f45", "#8c2f2d"];
const Bricks: React.FC = React.memo(() => {
  const r = rng(21), o: React.ReactNode[] = [];
  for (let j = 0; j < 30; j++) for (let i = -1; i < 15; i++) { const x = -260 + i * 118 + (j % 2) * 59, y = 330 + j * 44; o.push(<rect key={`${i}_${j}`} x={x + 3} y={y + 3} width={112} height={38} rx={5} fill={BR[Math.floor(r() * 6)]} />); if (r() < 0.25) o.push(<path key={`s${i}_${j}`} d={`M${x + 12},${y + 11} h${30 + r() * 40}`} stroke="#e08a72" strokeWidth={4} opacity={0.6} strokeLinecap="round" />); if (r() < 0.12) o.push(<path key={`f${i}_${j}`} d={`M${x + 6},${y + 8} q30,-8 ${50 + r() * 40},0 q-20,10 -${40 + r() * 20},6 Z`} fill="#eaf3fc" opacity={0.85} />); }
  return <g><rect x={-300} y={320} width={1700} height={1000} fill="#4d1a1c" />{o}</g>;
});
/** Створка ворот, шириной 250, высота 900; open 0…1 — распахивается внутрь */
const Leaf: React.FC<{ s: 1 | -1; open: number }> = ({ s, open }) => (
  <g transform={`translate(${540 + s * 262},0) scale(${s * (1 - open * 0.78)},${1}) skewY(${-open * 9})`}>
    <Cut d="M0,1290 H-258 V560 C-190,500 -90,470 0,470 Z" fill="#7b4826" sw={9}>
      <clipPath id={`lf${s}`}><path d="M0,1290 H-258 V560 C-190,500 -90,470 0,470 Z" /></clipPath>
      <g clipPath={`url(#lf${s})`}>{[0, 1, 2, 3, 4].map((i) => <g key={i}><rect x={-258 + i * 52} y={440} width={52} height={870} fill="url(#plank)" /><rect x={-258 + i * 52} y={440} width={52} height={870} fill="url(#grain)" /><path d={`M${-258 + i * 52},440 V1300`} stroke={INK} strokeWidth={6} /></g>)}</g>
    </Cut>
    {[640, 900, 1160].map((y) => <g key={y}><path d={`M0,${y - 26} H-190 L-226,${y - 44} L-214,${y} L-226,${y + 44} L-190,${y + 26} H0 Z`} fill="url(#felt)" stroke={INK} strokeWidth={7} strokeLinejoin="round" /><path d={`M-6,${y - 16} H-184`} stroke="#8d88a4" strokeWidth={5} opacity={0.6} />{[-30, -90, -150].map((x) => <circle key={x} cx={x} cy={y} r={10} fill="url(#steel)" stroke={INK} strokeWidth={4.5} />)}</g>)}
  </g>
);
/** Ворота крепости: кирпич, арка, створки, фонарь */
export const Gate: React.FC<{ f: number; open?: number; lamp?: boolean; lampX?: number; note?: number }> = ({ f, open = 0, lamp = true, lampX = 150, note = 0 }) => (
  <g>
    <Spire x={930} y={420} k={0.62} />
    <Bricks />
    <path d="M-300,320 H1400 V362 H-300 Z" fill="#e3c38d" stroke={INK} strokeWidth={8} /><path d="M-300,362 H1400 V384 H-300 Z" fill="#a8824e" stroke={INK} strokeWidth={6} />
    {[-180, 60, 300, 780, 1020, 1260].map((x) => <g key={x}><rect x={x - 70} y={210} width={140} height={112} fill="#a53c31" stroke={INK} strokeWidth={8} /><rect x={x - 70} y={210} width={140} height={112} fill="url(#wv)" /><path d={`M${x - 84},216 C${x - 76},176 ${x - 40},186 ${x - 16},168 C${x + 20},158 ${x + 60},180 ${x + 84},216 C${x + 50},230 ${x + 20},212 ${x - 10},224 C${x - 40},236 ${x - 60},214 ${x - 84},216 Z`} fill="url(#snow)" stroke={INK} strokeWidth={6} strokeLinejoin="round" /></g>)}
    <path d="M-300,330 C-240,290 -160,318 -80,300 C40,280 120,316 220,298 C330,284 420,312 540,296 C660,284 760,314 880,298 C1000,284 1120,314 1400,296 V330 C1200,352 1080,328 960,346 C840,362 760,332 640,350 C520,362 430,334 320,350 C200,364 90,330 -40,348 C-140,360 -220,340 -300,330 Z" fill="url(#snow)" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    {note >= 0 && <g transform={`translate(1002,660) scale(.3) rotate(${2 + Math.sin(f * 0.13) * 0.8})`}><Decree axe={note} f={f} /></g>}
    {/* арка */}
    <path d="M222,1300 V620 C222,440 380,400 540,400 C700,400 858,440 858,620 V1300 Z" fill="#14101f" stroke={INK} strokeWidth={10} />
    {open > 0 && <g><path d="M262,1300 V620 C262,490 400,452 540,452 C680,452 818,490 818,620 V1300 Z" fill="#4b6f9f" /><path d="M262,1300 V1080 C400,1040 660,1050 818,1086 V1300 Z" fill="#d5e3f3" stroke={INK} strokeWidth={5} /><House x={330} y={1100} w={170} h={110} c="#c7a25c" rf="#41586e" seed={6} /><House x={600} y={1100} w={170} h={130} c="#c2604b" rf="#3f4f63" seed={11} /></g>}
    <Leaf s={-1} open={open} /><Leaf s={1} open={open} />
    <g>{Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1 + (i + 0.5) / 15), c = Math.cos(a), s = Math.sin(a), P = (q: number, k: number): P2 => [540 + Math.cos(q) * 318 * k, 690 + Math.sin(q) * 290 * k]; const d = Math.PI / 30; return <path key={i} d={`M${pt(P(a - d, 1))} L${pt(P(a - d, 1.24))} L${pt(P(a + d, 1.24))} L${pt(P(a + d, 1))} Z`} fill={i === 7 ? "#f2d9a6" : i % 2 ? "#d9bb86" : "#caa76e"} stroke={INK} strokeWidth={7} strokeLinejoin="round" opacity={c * s > -9 ? 1 : 1} />; })}
      {[0, 1, 2, 3, 4, 5].map((j) => [-1, 1].map((s) => <rect key={`${j}${s}`} x={s < 0 ? 146 : 858} y={692 + j * 104} width={76} height={100} rx={4} fill={(j + (s > 0 ? 1 : 0)) % 2 ? "#d9bb86" : "#caa76e"} stroke={INK} strokeWidth={7} />))}
      <path d="M510,398 L494,322 H586 L570,398 Z" fill="#f2d9a6" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <path d="M180,560 C220,420 330,350 540,336 C750,350 860,420 900,560 C870,520 846,470 800,440 C720,380 640,372 540,372 C440,372 360,380 280,440 C234,470 210,520 180,560 Z" fill="url(#snow)" stroke={INK} strokeWidth={6} strokeLinejoin="round" /></g>
    {[[262, 470, 60], [310, 446, 84], [372, 420, 54], [452, 408, 70], [640, 408, 78], [716, 426, 50], [778, 452, 88], [822, 476, 58]].map(([x, y, h], i) => <path key={i} d={`M${x - 13},${y} L${x},${y + h} L${x + 13},${y} Z`} fill="url(#ice)" stroke={INK} strokeWidth={5} strokeLinejoin="round" />)}
    {lamp && <g transform={`translate(${lampX},640)`}><path d="M-96,-24 H0 M-96,-24 V24 L-40,-24" fill="none" stroke={INK} strokeWidth={17} strokeLinejoin="round" strokeLinecap="round" /><g transform="translate(0,-22)"><Lantern f={f} /></g></g>}
    <path d="M-300,1292 C-120,1240 40,1290 200,1262 C330,1244 420,1290 560,1276 C720,1262 820,1240 940,1264 C1100,1290 1220,1250 1400,1280 V2200 H-300 Z" fill="url(#snowG)" stroke={INK} strokeWidth={8} />
    <Ground y={1380} seed={8} path={false} />
  </g>
);
/** ближний сугроб — передний слой */
export const Drift: React.FC<{ dx?: number; y?: number }> = ({ dx = 0, y = 0 }) => <path transform={`translate(${dx},${y})`} d="M-400,1760 C-240,1640 -60,1690 80,1730 C260,1780 420,1800 620,1770 C820,1740 980,1650 1160,1672 C1300,1690 1400,1730 1500,1720 V2200 H-400 Z" fill="url(#snowF)" stroke={INK} strokeWidth={9} />;

/** снегопад: крестики-снежинки и хлопья, seed фиксирован; wind — снос, k — крупность */
const FL = (() => { const r = rng(33); return Array.from({ length: 74 }, () => ({ x: r() * 1300 - 110, y: r() * 2000, s: 2 + r() * 5.5, v: 2.2 + r() * 3.6, p: r() * 6.28, c: r() < 0.3 })); })();
export const Snow: React.FC<{ f: number; still?: number }> = ({ f }) => <g fill="#fff">{FL.map((q, i) => { const y = (q.y + f * q.v) % 2000 - 40, x = q.x + Math.sin(f * 0.035 + q.p) * 24; return q.c ? <path key={i} d={`M${x - q.s * 2},${y} H${x + q.s * 2} M${x},${y - q.s * 2} V${y + q.s * 2}`} stroke="#fff" strokeWidth={q.s * 0.6} strokeLinecap="round" opacity={0.85} /> : <circle key={i} cx={x} cy={y} r={q.s} opacity={0.88} />; })}</g>;
/** пар изо рта */
export const Breath: React.FC<{ x: number; y: number; f: number; per?: number; dir?: number; k?: number; from?: number }> = ({ x, y, f, per = 46, dir = 1, k = 1, from = 0 }) => <g>{[0, 1, 2].map((i) => { const q = ((f - from + i * 7 + per * 10) % per) / per; const o = q < 0.12 ? q / 0.12 : Math.max(0, 1 - (q - 0.12) / 0.62); return <ellipse key={i} cx={x + dir * (20 + q * 130 + i * 14) * k} cy={y - q * (34 + i * 16) * k} rx={(26 + q * 62) * k} ry={(18 + q * 40) * k} fill="url(#vap)" opacity={o * 0.75} />; })}</g>;
