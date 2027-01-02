import React from "react";
import { Btn, Cut, INK, rng } from "./lib";

/** Кисть. 0,0 — запястье, пальцы смотрят вдоль +x. s=−1 — зеркально. */
export type HandK = "fist" | "open" | "point" | "rest" | "flat";
export const Hand: React.FC<{ k: HandK; x: number; y: number; r: number; s?: 1 | -1; z?: number }> = ({ k, x, y, r, s = 1, z = 1 }) => {
  const st = { fill: "url(#skinH)", stroke: INK, strokeWidth: 6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const fin = (d: string, i: number) => <path key={i} d={d} {...st} />;
  const nail = (cx: number, cy: number, a: number, i: number) => <ellipse key={"n" + i} cx={cx} cy={cy} rx={7} ry={5} transform={`rotate(${a} ${cx} ${cy})`} fill="#ffe3d0" stroke="#a35f45" strokeWidth={2} />;
  let g: React.ReactNode;
  if (k === "fist") g = <g><path d="M-10,-26 C10,-40 60,-42 72,-20 C80,0 76,26 60,32 C30,40 4,36 -10,26 Z" {...st} />{[-27, -10, 7, 23].map((yy, i) => fin(`M34,${yy - 9} C60,${yy - 14} 82,${yy - 10} 82,${yy} C82,${yy + 10} 60,${yy + 10} 36,${yy + 8} C26,${yy + 4} 26,${yy - 6} 34,${yy - 9} Z`, i))}<path d="M4,-30 C18,-50 52,-50 56,-38 C58,-28 34,-28 22,-14" {...st} /></g>;
  else if (k === "open") g = <g>{[[-34, 52, -22], [-12, 64, -7], [11, 62, 7], [32, 50, 20]].map(([yy, L, a], i) => <g key={i} transform={`translate(44,${yy * 0.8}) rotate(${a})`}><path d={`M-14,-11 H${L - 8} C${L + 6},-11 ${L + 6},11 ${L - 8},11 H-14 Z`} {...st} /><path d={`M${L * 0.45},-7 q5,7 0,14`} fill="none" stroke="#a35f45" strokeWidth={2.6} /></g>)}<g transform="translate(14,-32) rotate(-62)"><path d="M-8,-13 H36 C52,-13 52,12 36,13 H-8 Z" {...st} /></g><path d="M-10,-26 C6,-42 40,-46 54,-36 C64,-20 64,24 52,36 C34,44 4,38 -10,26 Z" {...st} /><path d="M10,-20 C26,-6 26,14 12,26 M34,-22 C42,-8 40,10 34,22" fill="none" stroke="#a35f45" strokeWidth={3.4} strokeLinecap="round" /></g>;
  else if (k === "point") g = <g><path d="M-10,-26 C10,-40 56,-40 66,-22 C76,0 70,26 56,32 C30,40 4,36 -10,26 Z" {...st} />{[-4, 12, 26].map((yy, i) => fin(`M32,${yy - 9} C56,${yy - 13} 74,${yy - 9} 74,${yy} C74,${yy + 9} 56,${yy + 10} 34,${yy + 8} C24,${yy + 4} 24,${yy - 6} 32,${yy - 9} Z`, i))}<path d="M30,-36 H104 C120,-36 120,-12 104,-12 H34 C20,-14 20,-32 30,-36 Z" {...st} /><path d="M66,-32 q5,8 0,16" fill="none" stroke="#a35f45" strokeWidth={2.8} />{nail(104, -27, 0, 1)}<path d="M4,-22 C18,-34 46,-26 48,-14 C48,-2 26,-6 14,2" {...st} /></g>;
  else if (k === "flat") g = <g>{[[-27, 62], [-9, 72], [9, 70], [26, 58]].map(([yy, L], i) => <g key={i} transform={`translate(42,${yy})`}><path d={`M-14,-10 H${L - 8} C${L + 6},-10 ${L + 6},10 ${L - 8},10 H-14 Z`} {...st} />{nail(L - 7, 0, 0, i)}</g>)}<path d="M-10,-26 C6,-40 40,-42 52,-36 C60,-20 60,24 50,36 C34,42 4,38 -10,26 Z" {...st} /><g transform="translate(10,-28) rotate(-40)"><path d="M-8,-12 H38 C54,-12 54,11 38,12 H-8 Z" {...st} /></g></g>;
  else g = <g>{[[-20, 44, -3], [-5, 50, 2], [10, 48, 7], [24, 38, 13]].map(([yy, L, a], i) => <g key={i} transform={`translate(42,${yy}) rotate(${a})`}><path d={`M-14,-10 H${L - 8} C${L + 6},-10 ${L + 6},11 ${L - 8},11 H-14 Z`} {...st} /></g>)}<path d="M-10,-26 C6,-38 38,-38 50,-30 C60,-16 60,22 50,32 C34,40 4,36 -10,26 Z" {...st} /><g transform="translate(12,-24) rotate(-14)"><path d="M-8,-12 H40 C56,-12 56,11 40,12 H-8 Z" {...st} /></g></g>;
  return <g transform={`translate(${x},${y}) rotate(${r}) scale(${z},${z * s})`}>{g}</g>;
};

/** Фузея со штыком: 0,0 — у замка, ствол вдоль +x */
export const Musket: React.FC = React.memo(() => (
  <g>
    <Cut d="M-250,26 C-262,52 -254,84 -232,84 C-170,76 -120,46 -70,26 L430,18 V2 L-70,-12 C-120,-8 -190,4 -250,26 Z" fill="url(#wood)" tex="wvd" to={0.7} sw={7}><path d="M-232,40 C-170,20 -110,8 -60,2 L420,6" fill="none" stroke="#ecb77b" strokeWidth={5} opacity={0.7} strokeLinecap="round" /></Cut>
    <path d="M-256,28 C-268,54 -258,88 -232,84 L-226,36 Z" fill="url(#gold)" stroke={INK} strokeWidth={5.5} />
    <path d="M-30,-20 H560 V2 H-30 Z" fill="url(#steel)" stroke={INK} strokeWidth={6.5} strokeLinejoin="round" /><path d="M-20,-14 H550" stroke="#fff" strokeWidth={4} opacity={0.85} />
    {[110, 250, 390].map((x) => <rect key={x} x={x} y={-25} width={24} height={48} rx={5} fill="url(#gold)" stroke={INK} strokeWidth={5} />)}
    <rect x={520} y={-27} width={54} height={34} rx={5} fill="url(#steel)" stroke={INK} strokeWidth={5.5} />
    <path d="M556,-26 C566,-48 582,-50 600,-50 L800,-42 L606,-30 C590,-30 584,-24 574,-20 Z" fill="url(#steel)" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M606,-42 L770,-41" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
    <path d="M-62,-6 H44 L36,20 H-50 Z" fill="url(#steel)" stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path d="M-38,-4 C-50,-30 -34,-52 -10,-48 C-20,-40 -18,-28 -6,-24 L-16,0 Z" fill="url(#steel)" stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path d="M14,-22 C20,-42 34,-42 40,-34 L34,-8 H12 Z" fill="url(#steel)" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    <circle cx={-26} cy={9} r={6} fill="#56697b" /><circle cx={24} cy={9} r={5} fill="#56697b" /><path d="M-52,26 C-54,58 4,58 8,24" fill="none" stroke={INK} strokeWidth={12} /><path d="M-52,26 C-54,58 4,58 8,24" fill="none" stroke="#e3aa3c" strokeWidth={5.5} /><path d="M-22,22 q-7,14 -2,24" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
  </g>
));

/** Навесной замок */
export const Lock: React.FC<{ frost?: number }> = ({ frost = 1 }) => (
  <g><path d="M-62,-20 V-92 C-62,-178 62,-178 62,-92 V-20" fill="none" stroke={INK} strokeWidth={44} /><path d="M-62,-20 V-92 C-62,-178 62,-178 62,-92 V-20" fill="none" stroke="url(#steelH)" strokeWidth={30} />
    <Cut d="M-118,-34 H118 C126,-34 130,-28 130,-20 V96 C130,150 60,176 0,182 C-60,176 -130,150 -130,96 V-20 C-130,-28 -126,-34 -118,-34 Z" fill="url(#gold)" tex="wvd" sw={9}><path d="M-104,-12 H104 V92 C104,128 48,150 0,154 C-48,150 -104,128 -104,92 Z" fill="none" stroke="#8d5113" strokeWidth={6} /></Cut>
    {[[-100, -14], [100, -14], [-96, 100], [96, 100]].map(([x, y], i) => <Btn key={i} x={x} y={y} r={11} />)}<path d="M0,34 m-22,0 a22,22 0 1 1 44,0 c0,12 -8,16 -10,22 l8,44 h-40 l8,-44 c-2,-6 -10,-10 -10,-22 Z" fill="#1c0f0a" stroke="#7d430f" strokeWidth={6} />
    <g opacity={frost}><path d="M-118,-34 H118 C126,-34 130,-28 130,-20 V96 C130,150 60,176 0,182 C-60,176 -130,150 -130,96 V-20 C-130,-28 -126,-34 -118,-34 Z" fill="url(#frost)" opacity={0.6} /><path d="M-126,-34 C-96,-66 -66,-46 -44,-58 C-10,-74 12,-48 44,-60 C78,-70 104,-54 126,-34 C100,-14 84,-30 58,-18 C30,-8 12,-26 -14,-16 C-40,-6 -60,-28 -84,-18 C-104,-12 -116,-20 -126,-34 Z" fill="url(#snow)" stroke={INK} strokeWidth={6} strokeLinejoin="round" />{[[-70, 40], [-22, 62], [34, 48], [78, 34]].map(([x, h], i) => <path key={i} d={`M${x - 12},${[150, 176, 174, 146][i]} L${x},${[150, 176, 174, 146][i] + h} L${x + 12},${[148, 176, 174, 142][i]} Z`} fill="url(#ice)" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />)}</g></g>
);

/** Указ на воротах; надписи — живым шрифтом */
export const Decree: React.FC<{ axe?: number; f?: number }> = ({ axe = 0, f = 0 }) => {
  const r = rng(8);
  return (
    <g>
      <path d="M-206,-286 L-60,-296 L40,-284 L204,-292 L212,-90 L202,40 L214,250 L120,292 L60,276 L-20,300 L-120,280 L-210,296 L-202,120 L-214,-40 Z" fill="url(#paper)" stroke={INK} strokeWidth={9} strokeLinejoin="round" /><path d="M-206,-286 L-60,-296 L40,-284 L204,-292 L212,-90 L202,40 L214,250 L120,292 L60,276 L-20,300 L-120,280 L-210,296 L-202,120 L-214,-40 Z" fill="url(#wvf)" opacity={0.8} />
      <path d="M214,250 L120,292 L134,232 Z" fill="#b98f52" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <g fontFamily="Inter Display" fontWeight={900} textAnchor="middle" fill="#3a1a10"><text y={-206} fontSize={82} letterSpacing={8}>УКАЗ</text><text y={-112} fontSize={54}>НИКОГО</text><text y={-54} fontSize={54}>НЕ ПУСКАТЬ</text></g>
      <path d="M-150,-184 H150" stroke="#a5361f" strokeWidth={6} strokeLinecap="round" />
      <g transform={`translate(-24,96) scale(${1 + axe * 0.22}) rotate(${Math.sin(f * 0.9) * axe * 3})`}><path d="M-46,118 L26,-78 L48,-70 L-22,126 Z" fill="#8a4a24" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M6,-64 C36,-92 92,-96 124,-66 C98,-42 92,-6 100,24 C66,18 34,0 20,-28 Z" fill={axe > 0.3 ? "#e2352c" : "url(#steel)"} stroke={INK} strokeWidth={7} strokeLinejoin="round" /><path d="M110,-58 C88,-36 82,-8 88,14" fill="none" stroke="#fff" strokeWidth={6} opacity={0.85} strokeLinecap="round" /></g>
      <g transform="translate(112,196)">{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={Math.cos(i * 0.5236) * (40 + r() * 5)} cy={Math.sin(i * 0.5236) * (40 + r() * 5)} r={14} fill="#a81d1d" stroke={INK} strokeWidth={4} />)}<circle r={42} fill="#c92a25" /><circle r={29} fill="none" stroke="#7d1216" strokeWidth={5} /><path d="M-13,15 V-15 H13 V15" fill="none" stroke="#7d1216" strokeWidth={8} /><path d="M-26,-26 A37,37 0 0 1 4,-37" fill="none" stroke="#ff9d8d" strokeWidth={6} strokeLinecap="round" /></g>
      {[[-180, -262], [178, -266]].map(([x, y], i) => <g key={i}><circle cx={x + 3} cy={y + 5} r={14} fill="rgba(0,0,0,.35)" /><circle cx={x} cy={y} r={13} fill="url(#steel)" stroke={INK} strokeWidth={5} /></g>)}
    </g>
  );
};
export const Lantern: React.FC<{ f: number; sw?: number }> = ({ f, sw = 1 }) => {
  const a = Math.sin(f * 0.05) * 4 * sw, k = 1 + 0.05 * Math.sin(f * 0.61) + 0.04 * Math.sin(f * 1.37);
  return <g transform={`rotate(${a})`}><path d="M0,0 V46" stroke={INK} strokeWidth={10} /><circle cx={0} cy={132} r={330 * k} fill="url(#glow)" /><path d="M-46,66 L0,38 L46,66 Z" fill="url(#felt)" stroke={INK} strokeWidth={7} strokeLinejoin="round" /><rect x={-40} y={66} width={80} height={118} fill="#ffd873" stroke={INK} strokeWidth={7} /><ellipse cx={0} cy={138} rx={17 * k} ry={34 * k} fill="#fff6cf" /><ellipse cx={0} cy={146} rx={10} ry={20} fill="#ff9a36" /><path d="M0,66 V184 M-40,124 H40" stroke={INK} strokeWidth={6} /><rect x={-50} y={182} width={100} height={18} rx={4} fill="url(#felt)" stroke={INK} strokeWidth={7} /><path d="M-50,64 C-34,40 -14,46 0,30 C18,44 36,40 50,64 C30,70 10,60 -8,68 C-24,72 -38,70 -50,64 Z" fill="url(#snow)" stroke={INK} strokeWidth={5} strokeLinejoin="round" /></g>;
};
