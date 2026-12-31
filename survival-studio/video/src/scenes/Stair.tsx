import React from "react";
import { random } from "remotion";
import { ARTYOM, Hero, HeroPose, Look, NEUTRAL } from "../rig/Hero";
import { heroGait, RUN, WALK } from "../rig/gait";
import { RimDefs, shade } from "../rig/shared";
import { HERO, SRYV } from "../style/palette";

/* «Подвал на восьмерых», серия 3 (ветка «Сейчас»): подъезд — пролёт снизу вверх, разрез лестницы, экипировка, квартира, сосед. */
const cl01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (x: number) => { const q = cl01(x); return q * q * (3 - 2 * q); };
export const GEAR: Look = { ...ARTYOM, hoodUp: 1, facemask: "#D8D2C2", respirator: true, gloves: "#E8C547", cuffs: "#C9D2DC" };
export const GRANDPA: Look = { ...HERO, head: "hair", hairColor: "#C9CCD2", beard: "#C9CCD2", hoodie: "#5E6350", hoodieShade: "#484C3D", jeans: "#3A3F48", jeansShade: "#2E333B", boots: "#4A3A2C", skin: "#E2B090" };
export const DUST = "#B9B6AE";

export const StairDefs: React.FC = () => (<>
  <RimDefs id="rimSt" side={-1} color="#FFDDA0" strength={0.75} width={4} />
  <defs>
    <filter id="stBlur4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={4} /></filter>
    <filter id="stBlur12" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={12} /></filter>
    <filter id="stBlur30" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={30} /></filter>
    <filter id="stNoise" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves={3} seed={5} /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.5 -0.72" /></filter>
    <radialGradient id="stWarm"><stop offset="0" stopColor="#FFE6B0" stopOpacity={0.75} /><stop offset="0.45" stopColor="#FFC46B" stopOpacity={0.28} /><stop offset="1" stopColor="#FFC46B" stopOpacity={0} /></radialGradient>
    <radialGradient id="stCold"><stop offset="0" stopColor="#BFD4F0" stopOpacity={0.7} /><stop offset="1" stopColor="#5A7AA8" stopOpacity={0} /></radialGradient>
    <linearGradient id="stBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFF1CC" stopOpacity={0.7} /><stop offset="1" stopColor="#FFF1CC" stopOpacity={0} /></linearGradient>
    <radialGradient id="stVig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.45" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.85} /></radialGradient>
    <radialGradient id="stHole"><stop offset="0" stopColor="#000" /><stop offset="0.5" stopColor="#000" stopOpacity={0.75} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient>
  </defs></>
);

/** Хлопок радиоактивной пыли — рваный многоугольник. */
export const Flake: React.FC<{ x: number; y: number; r: number; rot?: number; seed: number; o?: number; blur?: boolean; glow?: number }> = ({ x, y, r, rot = 0, seed, o = 1, blur, glow = 0 }) => {
  const pts = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2, q = r * (0.55 + 0.5 * random(`fl${seed}-${i}`)); return `${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q).toFixed(1)}`; }).join(" ");
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`} opacity={o} filter={blur ? "url(#stBlur4)" : undefined}>
      {glow > 0 && <circle r={r * 1.9} fill="#FF7A2E" opacity={0.35 * glow} filter="url(#stBlur12)" />}
      <polygon points={pts} fill={["#C9C6BE", "#A6A39B", "#8E8B84"][seed % 3]} /><polygon points={pts} fill="#F2F0EA" opacity={0.5} transform="scale(.55) translate(-3 -3)" />
      {glow > 0 && <polygon points={pts} fill="none" stroke="#FF9A4A" strokeWidth={r * 0.07} opacity={glow} />}
    </g>
  );
};

/* ---------- Хук: лестничный пролёт снизу вверх, хлопья летят в камеру ---------- */
export const ShaftUp: React.FC<{ frame: number; f: number; spin?: number }> = ({ frame, f, spin = 1 }) => {
  const N = 9, mv = f * 0.28, C = { x: 540, y: 960 };
  const h = (d: number) => 640 / Math.max(0.35, d * 0.62);
  const rings = Array.from({ length: N }, (_, i) => N - 1 - i);
  const side = (a: number, b: number, k: number) => [`-${a},-${a} ${a},-${a} ${b},-${b} -${b},-${b}`, `${a},-${a} ${a},${a} ${b},${b} ${b},-${b}`, `${a},${a} -${a},${a} -${b},${b} ${b},${b}`, `-${a},${a} -${a},-${a} -${b},-${b} -${b},${b}`][k];
  return (
    <g>
      <rect width={1080} height={1920} fill="#05070B" />
      <g transform={`translate(${C.x} ${C.y}) rotate(${(6 + f * 7) * spin})`}>
        {rings.map((i) => {
          const d = i + 1.05 - mv, a = h(d), b = h(d + 1), lit = Math.exp(-i * 0.34);
          if (d < 0.2) return null;
          return (
            <g key={i}>
              {[0, 1, 2, 3].map((k) => { const base = [0.62, 0.42, 0.85, 0.3][k] * lit; const col = `rgb(${Math.round(40 + 150 * base)},${Math.round(48 + 146 * base)},${Math.round(56 + 128 * base)})`;
                const up = i % 2 === 0;
                return (<g key={k}>
                  <polygon points={side(a, b, k)} fill={col} />
                  {/* ступени марша — поперечные тени */}
                  {(k + i) % 2 === 0 && Array.from({ length: 9 }, (_, j) => { const q = (j + (up ? 0.2 : 0.6)) / 9 * 2 - 1, r0 = a, r1 = b;
                    const P = [[q * r0, -r0, q * r1, -r1], [r0, q * r0, r1, q * r1], [q * r0, r0, q * r1, r1], [-r0, q * r0, -r1, q * r1]][k];
                    return <line key={j} x1={P[0]} y1={P[1]} x2={P[2]} y2={P[3]} stroke="#10141A" strokeWidth={Math.max(2, a * 0.03)} opacity={0.6} />; })}
                </g>); })}
              {/* торец перекрытия и перила */}
              <rect x={-b} y={-b} width={2 * b} height={2 * b} fill="none" stroke={`rgb(${Math.round(60 + 130 * lit)},${Math.round(62 + 120 * lit)},${Math.round(66 + 100 * lit)})`} strokeWidth={b * 0.07} />
              <rect x={-b * 0.86} y={-b * 0.86} width={1.72 * b} height={1.72 * b} fill="none" stroke={`rgb(${Math.round(50 + 120 * lit)},${Math.round(34 + 60 * lit)},${Math.round(26 + 34 * lit)})`} strokeWidth={b * 0.035} />
              {Array.from({ length: 11 }, (_, j) => { const q = (j / 10) * 2 - 1; return <path key={j} d={`M ${q * b} ${-b} L ${q * b * 0.86} ${-b * 0.86} M ${q * b} ${b} L ${q * b * 0.86} ${b * 0.86} M ${-b} ${q * b} L ${-b * 0.86} ${q * b * 0.86} M ${b} ${q * b} L ${b * 0.86} ${q * b * 0.86}`} stroke="#15191F" strokeWidth={Math.max(1.4, b * 0.016)} />; })}
            </g>
          );
        })}
      </g>
      <circle cx={C.x} cy={C.y} r={210} fill="url(#stCold)" opacity={0.75} />
      <ellipse cx={540} cy={1500} rx={900} ry={900} fill="url(#stWarm)" opacity={0.42} />
      {/* хлопья: из темноты — в объектив */}
      {Array.from({ length: 130 }, (_, i) => {
        const ph = (random(`sp${i}`) + frame * (0.006 + 0.004 * random(`sv${i}`))) % 1, a = random(`sa${i}`) * Math.PI * 2 + ph * 0.8, r = 40 + 1150 * ph ** 2.4 * (0.4 + 0.8 * random(`sr${i}`)) + 130 * ph;
        const sz = 4 + 58 * ph ** 3.4 * (0.5 + random(`ss${i}`));
        return <Flake key={i} x={C.x + Math.cos(a) * r} y={C.y + Math.sin(a) * r * 1.35} r={sz} rot={frame * (1 + 3 * random(`so${i}`)) + i * 30} seed={i} o={Math.min(0.95, ph * 3)} blur={sz > 30} />;
      })}
      <rect width={1080} height={1920} fill="url(#stVig)" />
    </g>
  );
};

/* ---------- Дозиметр «с барахолки» ---------- */
export const Dosimeter: React.FC<{ x: number; y: number; s?: number; r?: number; val: number; frame: number }> = ({ x, y, s = 1, r = 0, val, frame }) => {
  const over = val >= 99.9, hot = Math.min(1, val / 60), blink = over && Math.floor(frame / 5) % 2 === 0;
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <rect x={-70} y={-120} width={140} height={250} rx={18} fill="#C9B46A" stroke="#4A3E1C" strokeWidth={5} /><path d="M -62 -108 Q -62 -114 -54 -114 H 20" stroke="#F2E4A8" strokeWidth={6} fill="none" strokeLinecap="round" />
      <rect x={-54} y={-98} width={108} height={66} rx={6} fill={over ? "#5A1210" : "#1E2A1E"} stroke="#2A2410" strokeWidth={5} />
      <text x={0} y={-52} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={36} fill={blink ? "#5A1210" : over ? "#FF6A5A" : "#9CFF9C"}>{over ? "99.99" : val.toFixed(2)}</text>
      <text x={0} y={-14} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={16} fill="#3A2E10">мкЗв/ч</text>
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x={-52 + i * 13.4} y={-2} width={10} height={16} rx={2} fill={i / 8 < hot ? (i < 3 ? "#3DDC84" : i < 5 ? "#E8C547" : "#E53935") : "#5E5230"} />)}
      {[0, 1, 2].map((r0) => [0, 1, 2, 3, 4].map((c) => <circle key={`${r0}${c}`} cx={-34 + c * 17} cy={40 + r0 * 17} r={4.4} fill="#4A3E1C" />))}
      <circle cx={0} cy={104} r={13} fill="#A83A2A" stroke="#4A1A10" strokeWidth={3} />
      {/* синяя изолента: барахолка */}
      <path d="M -74 78 L 74 62 L 74 80 L -74 96 Z" fill="#2E6EB8" stroke="#1A3E6A" strokeWidth={2.4} opacity={0.95} />
      {hot > 0.2 && [0, 1, 2].map((k) => { const ph = (frame / 9 + k / 3) % 1; return <path key={k} d={`M ${86 + ph * 34} ${-70 - k * 6} q 16 34 0 68`} stroke={over ? "#FF6A5A" : "#E8C547"} strokeWidth={6} fill="none" strokeLinecap="round" opacity={(1 - ph) * hot} />; })}
    </g>
  );
};

/* ---------- Макро: хлопок на перчатке ---------- */
export const PalmMacro: React.FC<{ frame: number; f: number }> = ({ frame, f }) => {
  const land = cl01(f / 0.3), G = "#E8C547", D = shade(G, -0.45);
  return (
    <g>
      <rect width={1080} height={1920} fill="#0B0E14" /><g filter="url(#stBlur30)"><rect x={-60} y={300} width={1200} height={420} fill="#38423F" /><rect x={-60} y={760} width={1200} height={560} fill="#26302E" /><circle cx={820} cy={520} r={210} fill="#B9925A" opacity={0.6} /></g>
      {Array.from({ length: 40 }, (_, i) => { const ph = (random(`pm${i}`) + frame * (0.004 + 0.005 * random(`pn${i}`))) % 1; return <Flake key={i} x={random(`px${i}`) * 1080 + 40 * Math.sin(frame / 14 + i)} y={-60 + ph * 2000} r={8 + 26 * random(`pz${i}`)} rot={frame * 2 + i * 20} seed={i} o={0.55} blur />; })}
      <g transform={`translate(${520} ${1240 + 10 * Math.sin(frame / 12)}) rotate(-6) scale(1.25)`}>
        {/* рукав и скотч */}
        <path d="M -190 360 L 170 330 L 260 900 L -250 900 Z" fill={HERO.hoodie} stroke={shade(HERO.hoodie, -0.5)} strokeWidth={7} /><path d="M -204 300 L 176 270 L 190 372 L -198 402 Z" fill="#C9D2DC" stroke="#6A7480" strokeWidth={5} /><path d="M -200 340 L 182 310" stroke="#8E98A4" strokeWidth={5} />
        {/* пальцы */}
        {[[-168, -60, -16, 250], [-82, -110, -6, 300], [14, -114, 4, 296], [104, -76, 14, 244]].map(([x, y, a, L], i) => (
          <g key={i} transform={`translate(${x} ${y + 60}) rotate(${a})`}><path d={`M -44 60 L -40 ${-L + 40} Q -36 ${-L - 6} 0 ${-L - 8} Q 38 ${-L - 4} 40 ${-L + 40} L 44 60 Z`} fill={G} stroke={D} strokeWidth={7} />
            <path d={`M -28 ${-L * 0.42} q 28 12 56 0 M -28 ${-L * 0.72} q 28 10 56 0`} stroke={D} strokeWidth={5} fill="none" opacity={0.65} /><path d={`M -26 ${-L + 40} Q -24 ${-L + 12} -4 ${-L + 8}`} stroke="#FFF2B0" strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.8} /></g>))}
        <path d="M 150 120 Q 260 70 310 -40 Q 350 -96 388 -62 Q 410 -30 380 40 Q 320 180 190 250 Z" fill={G} stroke={D} strokeWidth={7} />
        <path d="M -216 40 Q -230 220 -176 320 Q 0 350 164 296 Q 214 180 156 16 Q 0 -44 -216 40 Z" fill={G} stroke={D} strokeWidth={7} />
        <path d="M -168 150 Q -40 90 120 120 M -150 230 Q -20 150 96 250 M 60 60 Q 20 180 60 290" stroke={D} strokeWidth={7} fill="none" opacity={0.6} strokeLinecap="round" />
        <path d="M -186 60 Q -60 0 100 26" stroke="#FFF2B0" strokeWidth={10} fill="none" opacity={0.6} strokeLinecap="round" />
      </g>
      <ellipse cx={500} cy={1296} rx={110 * land} ry={26 * land} fill="#6A5210" opacity={0.5} filter="url(#stBlur12)" />
      <Flake x={500 + 60 * (1 - land)} y={600 + 660 * sm(land)} r={86} rot={-20 + 60 * land + 3 * Math.sin(frame / 9)} seed={3} glow={0.5 + 0.5 * Math.sin(frame / 4)} />
      <rect width={1080} height={1920} fill="url(#stVig)" opacity={0.8} />
    </g>
  );
};

/* ---------- Подвал крупно: кирпич, труба, полки, лампа ---------- */
export const Cellar: React.FC<{ frame: number; lamp?: number; dim?: number; children?: React.ReactNode; tint?: string }> = ({ frame, lamp = 1, dim = 0, children, tint = "#26324D" }) => (
  <g>
    <rect width={1080} height={1920} fill="#2A2F37" />
    {Array.from({ length: 19 }, (_, r) => Array.from({ length: 8 }, (_, c) => { const q = random(`cb${r}-${c}`); return <rect key={`${r}-${c}`} x={-110 + c * 172 + (r % 2) * 86} y={200 + r * 74} width={164} height={66} rx={5} fill={["#363C46", "#3C424C", "#323842", "#444038"][Math.floor(q * 4)]} stroke="#20252C" strokeWidth={4} />; }))}
    <rect width={1080} height={1650} filter="url(#stNoise)" opacity={0.35} />
    <rect y={0} width={1080} height={210} fill="#434954" /><rect y={196} width={1080} height={18} fill="#1A1E25" />
    <rect y={262} width={1080} height={46} fill="#56606E" stroke="#1E232B" strokeWidth={5} /><rect y={270} width={1080} height={9} fill="#93A0B2" opacity={0.6} />{[180, 700].map((x) => <rect key={x} x={x} y={252} width={34} height={66} rx={6} fill="#3E4652" stroke="#1E232B" strokeWidth={4} />)}
    {/* полка с банками */}
    <g transform="translate(690 640)"><rect x={0} y={150} width={420} height={22} fill="#4A3A2A" stroke="#1E1810" strokeWidth={4} />{[0, 1, 2, 3].map((i) => <g key={i}><rect x={22 + i * 96} y={46} width={70} height={104} rx={12} fill={["#5E8A60", "#A85A3A", "#5E8A60", "#C9A04A"][i]} opacity={0.75} stroke="#1E2820" strokeWidth={4} /><rect x={18 + i * 96} y={34} width={78} height={18} rx={6} fill="#B9A24A" /><path d={`M ${34 + i * 96} 62 v 66`} stroke="#fff" strokeWidth={5} opacity={0.35} /></g>)}</g>
    <rect y={1590} width={1080} height={330} fill="#20242B" /><path d="M 0 1590 H 1080" stroke="#4A515C" strokeWidth={6} />{Array.from({ length: 7 }, (_, i) => <path key={i} d={`M ${i * 190 - 30} 1590 L ${-300 + i * 280} 1920`} stroke="#14171D" strokeWidth={5} />)}
    <rect width={1080} height={1920} fill={tint} style={{ mixBlendMode: "multiply" }} opacity={0.55} />
    {children}
    <circle cx={260} cy={420} r={980} fill="url(#stWarm)" opacity={0.5 * lamp * (0.95 + 0.05 * Math.sin(frame / 4))} style={{ mixBlendMode: "screen" }} />
    <path d="M 260 210 V 372" stroke="#0A0D13" strokeWidth={7} /><path d="M 214 410 Q 260 344 306 410 Z" fill="#2E3440" stroke="#0A0C10" strokeWidth={5} /><circle cx={260} cy={416} r={24} fill="#FFF1CC" opacity={lamp} />
    {dim > 0 && <rect width={1080} height={1920} fill="#04060A" opacity={dim} />}
    <rect width={1080} height={1920} fill="url(#stVig)" opacity={0.75} />
  </g>
);
export const P: React.FC<{ x: number; y: number; s: number; pose: HeroPose; look: Look; flip?: boolean; rim?: boolean }> = ({ x, y, s, pose, look, flip, rim = true }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}><ellipse cx={0} cy={2} rx={62} ry={9} fill="#000" opacity={0.45} /><Hero pose={pose} look={look} rimFilter={rim ? "rimSt" : undefined} /></g>
);
export const idleP = (frame: number, seed: number, extra: Partial<HeroPose> = {}): HeroPose => ({ ...NEUTRAL, torso: 2 + Math.sin((frame + seed * 13) / 18), head: Math.sin((frame + seed * 7) / 27) * 2,
  expr: { brow: 0, browTilt: 0.2, mouth: "flat", blink: (frame + seed * 23) % 90 < 3 ? 1 : 0 }, ...extra });

/* ---------- Вставка: перчатка натягивается, скотч обматывает манжету ---------- */
export const CuffInsert: React.FC<{ frame: number; glove: number; tape: number }> = ({ frame, glove, tape }) => {
  const S0 = HERO.skin, G = "#E8C547", gy = -520 * (1 - sm(glove)), th = tape * Math.PI * 7, wraps = Math.min(4, tape * 4);
  const hand = (c: string, w: number) => { const d = shade(c, -0.45); return (<g>
    {[[-86, -40, -9, 176], [-28, -66, -3, 210], [32, -64, 3, 206], [88, -40, 9, 168]].map(([x, y, a, L], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}><path d={`M ${-28 - w} 40 L ${-25 - w} ${-L + 24} Q -20 ${-L - w} 0 ${-L - w} Q 22 ${-L - w} ${25 + w} ${-L + 24} L ${28 + w} 40 Z`} fill={c} stroke={d} strokeWidth={5} /><path d={`M -18 ${-L * 0.5} q 18 8 36 0`} stroke={d} strokeWidth={4} fill="none" opacity={0.6} /></g>)}
    <path d={`M 98 60 Q 176 20 206 -56 Q 236 -92 260 -64 Q 270 -30 240 26 Q 200 120 110 170 Z`} fill={c} stroke={d} strokeWidth={5} />
    <path d={`M ${-122 - w} -30 Q ${-136 - w} 110 -92 190 L 92 190 Q ${134 + w} 110 ${118 + w} -30 Q 0 -80 ${-122 - w} -30 Z`} fill={c} stroke={d} strokeWidth={5} /><path d="M -84 20 Q -10 -20 76 10 M -70 90 Q 0 40 70 110" stroke={d} strokeWidth={5} fill="none" opacity={0.5} strokeLinecap="round" />
  </g>); };
  return (
    <g transform="translate(540 900) scale(1.42)">
      <g>
        <path d="M -128 250 L 128 250 L 190 1000 L -190 1000 Z" fill={HERO.hoodie} stroke={shade(HERO.hoodie, -0.5)} strokeWidth={6} />
        <path d="M -60 330 Q -90 560 -70 900 M 40 320 Q 70 560 60 900 M -10 420 Q 10 560 -10 700" stroke={shade(HERO.hoodie, -0.4)} strokeWidth={8} fill="none" opacity={0.5} />
        <path d="M -92 170 L 92 170 L 96 268 L -96 268 Z" fill={shade(S0, -0.15)} stroke={shade(S0, -0.45)} strokeWidth={5} />
        <g>{hand(S0, 0)}</g>
        <path d="M -134 246 L 134 246 L 140 312 L -140 312 Z" fill={shade(HERO.hoodie, -0.2)} stroke={shade(HERO.hoodie, -0.5)} strokeWidth={6} />
      </g>
      {glove > 0 && <g transform={`translate(0 ${gy})`}>{hand(G, 8)}<path d="M -108 176 L 108 176 L 150 330 Q 0 356 -150 330 Z" fill={G} stroke={shade(G, -0.45)} strokeWidth={6} /><path d="M -146 318 Q 0 344 146 318" stroke={shade(G, 0.35)} strokeWidth={9} fill="none" /><path d="M -96 -20 Q -112 80 -80 170" stroke="#FFF6C8" strokeWidth={11} fill="none" opacity={0.7} strokeLinecap="round" /></g>}
      {/* вторая рука тянет за раструб */}
      {glove > 0 && glove < 0.98 && [-1, 1].map((d) => <g key={d} transform={`translate(${d * 176} ${gy + 300})`}><rect x={-34} y={-24} width={68} height={50} rx={24} fill={S0} stroke={shade(S0, -0.45)} strokeWidth={5} /><path d={`M ${d * 20} 0 L ${d * 420} 170`} stroke={shade(HERO.hoodie, -0.1)} strokeWidth={96} strokeLinecap="round" /></g>)}
      {/* скотч */}
      {tape > 0 && Array.from({ length: Math.ceil(wraps) }, (_, i) => { const k = cl01(wraps - i), y = 268 + i * 26, W = 152 + i * 3, tilt = i % 2 ? 9 : -9; return <g key={i}><path d={`M ${-W} ${y - tilt} L ${-W + 2 * W * k} ${y - tilt + 2 * tilt * k} l 0 40 L ${-W} ${y - tilt + 40} Z`} fill="#C9D2DC" stroke="#77828E" strokeWidth={4} opacity={0.96} /><path d={`M ${-W + 6} ${y - tilt + 11} L ${-W + 2 * W * k - 6} ${y - tilt + 11 + 2 * tilt * k}`} stroke="#fff" strokeWidth={5} opacity={0.6} /></g>; })}
      {tape > 0 && tape < 1 && (() => { const x = Math.cos(th + Math.PI) * 250, y = 330 + tape * 60 + Math.sin(th) * 40; return <g><path d={`M ${Math.sign(x) * 150} ${300 + tape * 60} L ${x} ${y - 60}`} stroke="#C9D2DC" strokeWidth={30} opacity={0.8} /><circle cx={x} cy={y} r={78} fill="#B9C2CC" stroke="#5A6470" strokeWidth={6} /><circle cx={x} cy={y} r={42} fill="#7A5A34" stroke="#3A2A14" strokeWidth={6} /><circle cx={x} cy={y} r={28} fill="#12161C" /></g>; })()}
    </g>
  );
};

/* ---------- Лестница в разрезе. Мир: x 0…1080, этаж n на y = −(n−1)·FH ---------- */
export const FH = 1000, HALF = FH / 2;
const X0 = 300, X1 = 800;
/** u — этажи (0 = площадка первого, 4 = пятого; −0.5 — ступени из подвала). */
export const stairPos = (u: number) => {
  const n = Math.floor(u + 1e-6), q = u - n, y0 = -n * FH;
  if (q < 0.08) return { x: 200 + (X0 - 200) * (q / 0.08), y: y0, face: 1 as 1 | -1, flat: true };
  if (q < 0.46) { const k = (q - 0.08) / 0.38; return { x: X0 + (X1 - X0) * k, y: y0 - HALF * k - 26 * Math.min(1, k * 10, (1 - k) * 10), face: 1 as 1 | -1, flat: false }; }
  if (q < 0.54) { const k = (q - 0.46) / 0.08; return { x: X1 + 90 * Math.sin(k * Math.PI), y: y0 - HALF, face: (k < 0.5 ? 1 : -1) as 1 | -1, flat: true }; }
  if (q < 0.92) { const k = (q - 0.54) / 0.38; return { x: X1 - (X1 - X0) * k, y: y0 - HALF - HALF * k - 26 * Math.min(1, k * 10, (1 - k) * 10), face: -1 as 1 | -1, flat: false }; }
  return { x: X0 - (X0 - 200) * ((q - 0.92) / 0.08), y: y0 - FH, face: -1 as 1 | -1, flat: true };
};
const Flight: React.FC<{ y: number; dir: 1 | -1; dark?: boolean; dust: number }> = ({ y, dir, dark, dust }) => {
  const n = 10, w = (X1 - X0) / n, h = HALF / n, xa = dir > 0 ? X0 : X1, c = dark ? "#4A5058" : "#6A717B";
  const d = `M ${xa} ${y} ` + Array.from({ length: n }, (_, i) => `L ${xa + dir * i * w} ${y - (i + 1) * h} L ${xa + dir * (i + 1) * w} ${y - (i + 1) * h}`).join(" ") + ` L ${xa + dir * n * w} ${y - n * h + 58} L ${xa + dir * 10} ${y + 40} L ${xa} ${y + 40} Z`;
  return (<g>
    <path d={d} fill={c} stroke="#1A1E24" strokeWidth={5} strokeLinejoin="round" />
    {Array.from({ length: n }, (_, i) => { const x = Math.min(xa + dir * i * w, xa + dir * (i + 1) * w), yy = y - (i + 1) * h; return <g key={i}><rect x={x} y={yy} width={w} height={8} fill={dark ? "#7A828C" : "#A3ABB6"} />
      {dust > 0 && <path d={`M ${x - 3} ${yy + 2} Q ${x + w * 0.3} ${yy - 7 - 15 * dust * (0.6 + 0.6 * random(`fd${y}${i}`))} ${x + w * 0.6} ${yy - 5 - 9 * dust} Q ${x + w * 0.9} ${yy - 3} ${x + w + 3} ${yy + 2} Z`} fill={DUST} />}</g>; })}
  </g>);
};
const Rail: React.FC<{ y: number; dir: 1 | -1; dark?: boolean }> = ({ y, dir, dark }) => {
  const xa = dir > 0 ? X0 : X1, W = (X1 - X0) * dir;
  return (<g opacity={dark ? 0.7 : 1}>{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M ${xa + (W * i) / 10} ${y - (HALF * i) / 10 - 10} v -150`} stroke={dark ? "#1E232A" : "#2A3038"} strokeWidth={9} />)}
    <path d={`M ${xa - dir * 14} ${y - 152} L ${xa + W + dir * 14} ${y - HALF - 170}`} stroke="#6E3E22" strokeWidth={20} strokeLinecap="round" /><path d={`M ${xa - dir * 10} ${y - 159} L ${xa + W + dir * 10} ${y - HALF - 177}`} stroke="#C98A5A" strokeWidth={5} strokeLinecap="round" opacity={0.7} />
    <path d={`M ${xa - dir * 10} ${y - 164} L ${xa + W + dir * 10} ${y - HALF - 182}`} stroke={DUST} strokeWidth={7} strokeLinecap="round" strokeDasharray="26 12 40 9" opacity={0.9} /></g>);
};
export const StairWorld: React.FC<{ frame: number; from?: number; to?: number; wind?: number; door5?: number; hero?: React.ReactNode; rails?: boolean }> = ({ frame, from = 0, to = 5, wind = 0, door5 = 0, hero, rails = true }) => {
  const fl = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <g>
      {fl.map((n) => { // n = 0 — подвал, 1…5 этажи
        const y = -(n - 1) * FH, broken = n === 3;
        const wy = y - HALF - 380;
        return (
          <g key={n}>
            <rect x={-60} y={y - FH} width={1200} height={FH} fill="#8F958F" />
            {/* краска идёт вдоль марша */}
            <path d={`M -60 ${y} L ${X0} ${y} L ${X1} ${y - HALF} L 1140 ${y - HALF} V ${y - HALF - 190} L ${X1} ${y - HALF - 190} L ${X0} ${y - 190} L -60 ${y - 190} Z`} fill="#3E6458" /><path d={`M -60 ${y - 190} L ${X0} ${y - 190} L ${X1} ${y - HALF - 190} L 1140 ${y - HALF - 190}`} stroke="#22403A" strokeWidth={9} fill="none" />
            <path d={`M 1140 ${y - HALF} L ${X1} ${y - HALF} L ${X0} ${y - FH} L -60 ${y - FH} V ${y - FH + 6} Z`} fill="#3E6458" opacity={0.4} />
            {/* облупившаяся краска */}
            {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M ${40 + random(`pc${n}${i}`) * 980} ${y - 60 - random(`pd${n}${i}`) * 820} q 24 -18 46 2 q 6 22 -18 30 q -34 2 -28 -32 Z`} fill="#6E756F" opacity={0.55} />)}
            {/* окно на промежуточной площадке */}
            {n >= 1 && (<g>
              <rect x={862} y={wy} width={196} height={250} fill="#0E1420" stroke="#D8DCD8" strokeWidth={14} />
              <rect x={870} y={wy + 8} width={180} height={234} fill="#1E2A40" /><circle cx={960} cy={wy + 110} r={150} fill="url(#stCold)" opacity={0.7} />
              {!broken && <path d={`M 960 ${wy} v 250 M 862 ${wy + 90} h 196`} stroke="#D8DCD8" strokeWidth={9} />}
              {n < 3 && <path d={`M 880 ${wy + 20} L 1040 ${wy + 232} M 1040 ${wy + 20} L 880 ${wy + 232}`} stroke="#E8DCB0" strokeWidth={14} opacity={0.75} />}
              {n > 3 && <path d={`M 900 ${wy + 100} l 40 50 l -20 60 M 940 ${wy + 150} l 90 30`} stroke="#BFD0E8" strokeWidth={3} fill="none" />}
              {broken && (<g>{[[862, wy, 46, 70], [1058, wy, -64, 40], [862, wy + 250, 60, -80], [1058, wy + 250, -40, -100], [960, wy, 20, 54], [862, wy + 130, 40, 24]].map(([x, yy, dx, dy], i) => <path key={i} d={`M ${x} ${yy} L ${x + dx} ${yy} L ${x} ${yy + dy} Z`} fill="#CFE2F8" opacity={0.75} stroke="#fff" strokeWidth={2} />)}
                <path d={`M 1062 ${wy - 10} L 1120 ${wy + 60} L 1112 ${wy + 290} L 1062 ${wy + 262} Z`} fill="#B9BEB8" stroke="#5A605C" strokeWidth={5} /></g>)}
              {/* батарея */}
              <g transform={`translate(872 ${y - HALF - 104})`}>{Array.from({ length: 6 }, (_, i) => <rect key={i} x={i * 29} y={0} width={24} height={86} rx={10} fill="#B9BCB4" stroke="#6A6E66" strokeWidth={4} />)}</g>
            </g>)}
            {/* дверь квартиры на площадке */}
            {n >= 1 && (<g transform={`translate(28 ${y})`}>
              <rect x={-8} y={-352} width={186} height={352} fill="#2A2018" />
              {n === 5 && door5 > 0 && <rect x={0} y={-344} width={170} height={344} fill="#04060A" />}
              <g transform={`scale(${n === 5 ? 1 - 0.72 * door5 : 1} 1)`}><rect x={0} y={-344} width={170} height={344} fill={["#5E3A28", "#6A2E2A", "#3E4A5A", "#5A4A34", "#7A4A2A"][n - 1]} stroke="#1A120C" strokeWidth={5} />
                {[60, 170, 280].map((d) => <path key={d} d={`M 14 ${-d} H 156`} stroke="#1A120C" strokeWidth={3} opacity={0.6} />)}{Array.from({ length: 9 }, (_, i) => <circle key={i} cx={20 + (i % 3) * 65} cy={-40 - Math.floor(i / 3) * 110} r={4.5} fill="#C9A24A" />)}
                <circle cx={146} cy={-170} r={9} fill="#C9A24A" /></g>
              <text x={85} y={-366} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={30} fill="#E8E4D8">{n * 4}</text>
            </g>)}
            {n >= 1 && <text x={252} y={y - 230} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={118} fill="#B23A2E" opacity={0.85}>{n}</text>}
            {n === 1 && <g transform={`translate(${560} ${y - 6})`}>{/* почтовые ящики под маршем */}{Array.from({ length: 8 }, (_, i) => <rect key={i} x={110 + (i % 4) * 62} y={-150 + Math.floor(i / 4) * 66} width={56} height={58} fill="#3A5A7A" stroke="#1A2A3A" strokeWidth={4} />)}</g>}
            {n === 0 && <rect x={-60} y={y - FH} width={1200} height={FH} fill="#1A1E25" opacity={0.65} />}
          </g>
        );
      })}
      {/* дальние марши */}
      {fl.map((n) => { const y = -(n - 1) * FH; return <g key={`b${n}`}><Flight y={y - HALF} dir={-1} dark dust={n >= 1 ? [0, 0.15, 0.45, 1, 0.9, 0.7][n] : 0} />{rails && <Rail y={y - HALF} dir={-1} dark />}</g>; })}
      {fl.map((n) => { const y = -(n - 1) * FH, dst = [0, 0.12, 0.35, 0.8, 0.9, 0.7][n]; return <g key={`l${n}`}>
        <rect x={-60} y={y} width={X0 + 66} height={44} fill="#7E8690" stroke="#1A1E24" strokeWidth={5} /><rect x={X1 - 6} y={y - HALF} width={1140 - X1 + 6} height={44} fill="#7E8690" stroke="#1A1E24" strokeWidth={5} />
        {dst > 0 && <><path d={`M -60 ${y + 3} Q 40 ${y - 10 - 26 * dst} 130 ${y - 6 * dst} T ${X0} ${y + 3} Z`} fill={DUST} /><path d={`M ${X1} ${y - HALF + 3} Q ${X1 + 120} ${y - HALF - 16 - (n === 3 ? 74 : 26) * dst} 1140 ${y - HALF - 8 - (n === 3 ? 60 : 8) * dst} V ${y - HALF + 3} Z`} fill={DUST} /></>}
        <Flight y={y} dir={1} dust={dst * 0.9} /></g>; })}
      {hero}
      {rails && fl.map((n) => <Rail key={`r${n}`} y={-(n - 1) * FH} dir={1} />)}
      {/* ветер из выбитого окна третьего этажа */}
      {wind > 0 && Array.from({ length: 90 }, (_, i) => { const ph = (random(`wd${i}`) + frame * (0.014 + 0.014 * random(`we${i}`))) % 1, y0 = -2 * FH - HALF - 370 + random(`wf${i}`) * 230, x = 1050 - ph * 1150, y = y0 + 260 * ph * ph * (0.3 + random(`wg${i}`)) + 24 * Math.sin(ph * 9 + i);
        return i % 3 ? <Flake key={i} x={x} y={y} r={5 + 11 * random(`wh${i}`)} rot={frame * 9 + i * 40} seed={i} o={wind * Math.min(1, ph * 8) * (1 - ph * 0.6)} />
          : <path key={i} d={`M ${x} ${y} q 60 -10 ${120 + 90 * random(`wi${i}`)} -4`} stroke="#E6E4DE" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.5 * wind * (1 - ph)} />; })}
      {/* взвесь */}
      {Array.from({ length: 110 }, (_, i) => { const n = fl[i % fl.length], y0 = -(n - 1) * FH, sp = 0.6 + 1.3 * random(`vs${i}`), y = y0 - ((random(`vy${i}`) * FH - frame * sp) % FH + FH) % FH, k = n < 1 ? 0 : [0.3, 0.6, 1, 1, 0.9][n - 1]; return i / 110 < k ? <Flake key={`v${i}`} x={random(`vx${i}`) * 1080 + 18 * Math.sin(frame / 20 + i)} y={y} r={3 + 6 * random(`vr${i}`)} rot={frame * 2 + i * 9} seed={i} o={0.8} /> : null; })}
    </g>
  );
};
/** Темнота подъезда с дыркой от фонаря (экранные координаты). */
export const Dark: React.FC<{ id: string; x: number; y: number; face?: 1 | -1; r?: number; k?: number; a?: number }> = ({ id, x, y, face = 1, r = 520, k = 0.8, a = -12 }) => (
  <g>
    <defs><mask id={id}><rect width={1080} height={1920} fill="#fff" /><circle cx={x} cy={y} r={r} fill="url(#stHole)" /><g transform={`translate(${x} ${y}) scale(${face} 1) rotate(${a})`}><path d="M 0 -20 L 900 -330 L 900 330 L 0 20 Z" fill="#000" opacity={0.75} filter="url(#stBlur30)" /></g></mask></defs>
    <rect width={1080} height={1920} fill="#050912" opacity={k} mask={`url(#${id})`} />
    <g transform={`translate(${x} ${y}) scale(${face} 1) rotate(${a})`} style={{ mixBlendMode: "screen" }}><path d="M 40 -16 L 860 -290 L 860 290 L 40 16 Z" fill="url(#stBeam)" opacity={0.5} filter="url(#stBlur12)" /></g>
    <circle cx={x} cy={y} r={r * 0.9} fill="url(#stWarm)" opacity={0.35} style={{ mixBlendMode: "screen" }} />
  </g>
);

/* ---------- Вставка: перчатка над пыльными перилами ---------- */
export const RailInsert: React.FC<{ frame: number; k: number }> = ({ frame, k }) => (
  <g>
    <rect width={1080} height={1920} fill="#2E4A42" /><rect width={1080} height={760} fill="#6A706A" /><rect y={740} width={1080} height={16} fill="#1A302A" /><rect width={1080} height={1920} filter="url(#stNoise)" opacity={0.4} />
    {Array.from({ length: 6 }, (_, i) => <rect key={i} x={40 + i * 200} y={1100 + i * -34} width={34} height={1000} fill="#1E242B" stroke="#0A0D12" strokeWidth={5} />)}
    <g transform="rotate(-10 540 1130)"><rect x={-160} y={1080} width={1400} height={104} rx={46} fill="#6E3E22" stroke="#24120A" strokeWidth={8} /><rect x={-160} y={1094} width={1400} height={16} fill="#C98A5A" opacity={0.6} />
      <path d={`M -160 1092 ${Array.from({ length: 24 }, (_, i) => `Q ${-130 + i * 60} ${1040 - 34 * random(`rq${i}`)} ${-100 + i * 60} ${1078 - 12 * random(`rw${i}`)}`).join(" ")} L 1300 1100 L -160 1106 Z`} fill={DUST} /><path d={`M -160 1086 ${Array.from({ length: 24 }, (_, i) => `Q ${-130 + i * 60} ${1052 - 30 * random(`rq${i}`)} ${-100 + i * 60} ${1080 - 10 * random(`rw${i}`)}`).join(" ")}`} stroke="#EDEBE4" strokeWidth={6} fill="none" opacity={0.7} /></g>
    <g transform={`translate(${640 + 40 * k} ${820 - 130 * k}) rotate(${-18 - 10 * k}) scale(1.15)`}>
      {(() => { const G = "#E8C547", D = shade(G, -0.45); return (<g>
        <path d="M 130 -120 L 620 -420 L 760 -180 L 230 80 Z" fill={HERO.hoodie} stroke={shade(HERO.hoodie, -0.5)} strokeWidth={7} /><path d="M 120 -120 L 206 -172 L 300 36 L 214 84 Z" fill="#C9D2DC" stroke="#6A7480" strokeWidth={5} />
        <path d="M -110 -30 Q -90 -130 60 -140 Q 180 -140 226 -40 Q 230 60 150 96 Q 20 120 -70 90 Q -130 50 -110 -30 Z" fill={G} stroke={D} strokeWidth={7} />
        {[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${-96 + i * 58} ${50 + i * 8}) rotate(${14 - i * 5})`}><path d="M -30 -40 L -28 90 Q -20 126 4 126 Q 30 122 30 90 L 32 -40 Z" fill={G} stroke={D} strokeWidth={6} /><path d="M -16 30 q 18 8 34 0" stroke={D} strokeWidth={5} fill="none" opacity={0.6} /></g>)}
        <path d="M -76 -60 Q -10 -112 90 -104" stroke="#FFF6C8" strokeWidth={11} fill="none" opacity={0.7} strokeLinecap="round" /></g>); })()}
    </g>
    {Array.from({ length: 34 }, (_, i) => { const ph = (random(`ri${i}`) + frame * 0.006) % 1; return <Flake key={i} x={random(`rj${i}`) * 1080} y={ph * 1920} r={5 + 12 * random(`rk${i}`)} rot={frame * 2 + i * 30} seed={i} o={0.6} />; })}
    <circle cx={560} cy={900} r={900} fill="url(#stWarm)" opacity={0.35} style={{ mixBlendMode: "screen" }} />
    <g opacity={k} transform={`translate(540 860) scale(${1.5 - 0.5 * k})`}><path d="M -210 -210 L 210 210 M 210 -210 L -210 210" stroke="#FF3B30" strokeWidth={56} strokeLinecap="round" opacity={0.88} /></g>
    <rect width={1080} height={1920} fill="url(#stVig)" opacity={0.85} />
  </g>
);

/* ---------- Дверь квартиры анфас. open 0…1; knock — тряска ---------- */
export const FlatDoor: React.FC<{ frame: number; num: string; open: number; knock?: number; color?: string; inside?: React.ReactNode }> = ({ frame, num, open, knock = 0, color = "#7A4A2A", inside }) => {
  const kx = knock * Math.sin(frame * 2.4) * 7, L = 220, Rr = 860, T = 430, B = 1610, w = (Rr - L) * (1 - open * 0.78);
  return (
    <g>
      <rect width={1080} height={1920} fill="#7E857E" /><rect y={1110} width={1080} height={520} fill="#345A4E" /><rect y={1098} width={1080} height={14} fill="#1E3A34" /><rect width={1080} height={1640} filter="url(#stNoise)" opacity={0.4} />
      <rect y={B} width={1080} height={400} fill="#4A5058" />{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M ${i * 216} ${B} L ${-260 + i * 320} 1920 M 0 ${B + 60 + i * i * 14} H 1080`} stroke="#2A2F36" strokeWidth={5} />)}
      <path d={`M 0 ${B + 6} Q 200 ${B - 40} 420 ${B - 8} T 1080 ${B - 20} V ${B + 40} H 0 Z`} fill={DUST} />
      <rect x={L - 34} y={T - 34} width={Rr - L + 68} height={B - T + 34} fill="#3A2A1C" stroke="#120C06" strokeWidth={8} />
      <rect x={L} y={T} width={Rr - L} height={B - T} fill="#04060A" />
      <g><defs><clipPath id={`fd${num}`}><rect x={L} y={T} width={Rr - L} height={B - T} /></clipPath></defs><g clipPath={`url(#fd${num})`}>{inside}</g></g>
      <g transform={`translate(${kx} 0)`}>
        <path d={`M ${L} ${T} L ${L + w} ${T - 40 * open} L ${L + w} ${B + 56 * open} L ${L} ${B} Z`} fill={color} stroke="#1A0E06" strokeWidth={8} />
        {[0.14, 0.34, 0.54, 0.74, 0.92].map((q) => <path key={q} d={`M ${L + 16} ${T + (B - T) * q} L ${L + w - 16} ${T + (B - T) * q + (q - 0.5) * 80 * open}`} stroke={shade(color, -0.45)} strokeWidth={6} />)}
        {[0.04, 0.24, 0.44, 0.64, 0.83].map((q) => [0.12, 0.38, 0.64, 0.88].map((c) => <circle key={`${q}${c}`} cx={L + w * c} cy={T + (B - T) * q + 60} r={9 * (1 - open * 0.4)} fill="#C9A24A" stroke="#4A3410" strokeWidth={2.5} />))}
        <path d={`M ${L + 22} ${T + 26} L ${L + 22} ${B - 24}`} stroke={shade(color, 0.3)} strokeWidth={8} opacity={0.5} />
        <circle cx={L + w * 0.5} cy={T + 330} r={19} fill="#12161C" stroke="#C9A24A" strokeWidth={8} />
        <rect x={L + w * 0.84} y={T + 560} width={52 * (1 - open * 0.4)} height={150} rx={14} fill="#B98E3A" stroke="#3A280A" strokeWidth={5} /><rect x={L + w * 0.62} y={T + 592} width={w * 0.28} height={34} rx={16} fill="#D8B25A" stroke="#3A280A" strokeWidth={5} />
        <g transform={`translate(${L + w * 0.5} ${T + 200})`}><rect x={-62} y={-42} width={124} height={84} rx={10} fill="#D8B25A" stroke="#3A280A" strokeWidth={5} /><text y={24} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={64} fill="#2A1C06">{num}</text></g>
      </g>
      {knock > 0 && [0, 1, 2].map((i) => { const ph = (frame / 9 + i / 3) % 1; return <circle key={i} cx={540} cy={1010} r={60 + ph * 420} fill="none" stroke="#FFE2A8" strokeWidth={14 * (1 - ph)} opacity={(1 - ph) * knock} />; })}
      {knock > 0 && Array.from({ length: 16 }, (_, i) => { const ph = (frame / 16 + random(`kd${i}`)) % 1; return <circle key={i} cx={L + random(`ke${i}`) * (Rr - L)} cy={T - 20 + ph * 500} r={7} fill={DUST} opacity={(1 - ph) * knock} />; })}
    </g>
  );
};

/* ---------- Квартира: прихожая с соблазнами ---------- */
export const TempItem: React.FC<{ kind: "phone" | "money" | "photo" | "toy" | "sugar" | "laptop"; x: number; y: number; s?: number; x0?: number; frame: number }> = ({ kind, x, y, s = 1, x0 = 0, frame }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {kind === "phone" && <g><rect x={-48} y={-96} width={96} height={180} rx={16} fill="#1B1E26" stroke="#000" strokeWidth={5} /><rect x={-38} y={-80} width={76} height={140} rx={6} fill="#5AA9FF" /><path d="M -30 -70 L 10 -70 L -30 0 Z" fill="#fff" opacity={0.4} /></g>}
    {kind === "money" && [0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${i * 6} ${-i * 15}) rotate(${-6 + i * 5})`}><rect x={-90} y={-38} width={180} height={80} rx={6} fill="#6EA87A" stroke="#2A4A34" strokeWidth={5} /><circle r={24} fill="#CFE8D4" stroke="#2A4A34" strokeWidth={4} /></g>)}
    {kind === "photo" && <g><rect x={-84} y={-104} width={168} height={198} rx={6} fill="#8A5A2E" stroke="#2A180A" strokeWidth={6} /><rect x={-64} y={-84} width={128} height={156} fill="#D8E4EE" />{[[-26, 10, 25, "#8A7A66"], [22, 26, 18, "#D9643A"], [44, 38, 15, "#7A6EC0"]].map(([a, b, r, c], i) => <g key={i}><circle cx={a as number} cy={(b as number) - 34} r={r as number} fill="#EDBE9C" /><path d={`M ${(a as number) - (r as number) * 1.3} 72 Q ${a} ${(b as number) - 24} ${(a as number) + (r as number) * 1.3} 72 Z`} fill={c as string} /></g>)}</g>}
    {kind === "laptop" && <g><path d="M -110 -90 H 110 V 40 H -110 Z" fill="#2B3241" stroke="#0A0D13" strokeWidth={6} /><rect x={-96} y={-76} width={192} height={102} fill="#3E6E9E" /><path d="M -132 40 H 132 L 146 66 H -146 Z" fill="#8A93A2" stroke="#2A2F36" strokeWidth={5} /></g>}
    {kind === "toy" && <g><circle cy={30} r={62} fill="#B9793F" stroke="#5A3416" strokeWidth={6} /><circle cy={-54} r={50} fill="#C98A4E" stroke="#5A3416" strokeWidth={6} />{[-1, 1].map((d) => <g key={d}><circle cx={d * 40} cy={-94} r={19} fill="#B9793F" stroke="#5A3416" strokeWidth={5} /><circle cx={d * 17} cy={-60} r={6} fill="#1A0E06" /></g>)}<ellipse cy={-40} rx={19} ry={14} fill="#EBC9A0" /><circle cy={-45} r={6} fill="#1A0E06" /></g>}
    {kind === "sugar" && <g><path d="M -86 -120 L 86 -120 L 96 120 Q 0 138 -96 120 Z" fill="#F2F0E8" stroke="#8A8E98" strokeWidth={6} /><path d="M -86 -120 Q 0 -150 86 -120 L 80 -92 H -80 Z" fill="#D8DCE6" stroke="#8A8E98" strokeWidth={5} /><rect x={-74} y={-54} width={148} height={96} rx={10} fill="#3A6EB8" /><text y={14} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={37} fill="#fff">САХАР</text><path d="M -70 -84 Q -78 20 -76 104" stroke="#fff" strokeWidth={8} fill="none" opacity={0.8} /></g>}
    {/* пыль на вещи */}
    {[0, 1, 2, 3, 4].map((i) => <Flake key={i} x={-60 + i * 30} y={-104 + 14 * ((i * 7) % 3)} r={13} rot={i * 40} seed={i + 2} />)}
    {x0 > 0 && <path d="M -92 -92 L 92 92 M 92 -92 L -92 92" stroke="#FF3B30" strokeWidth={26} strokeLinecap="round" opacity={x0} transform={`scale(${1.6 - 0.6 * x0})`} />}
    {frame < 0 && null}
  </g>
);
export const FlatHall: React.FC<{ frame: number; children?: React.ReactNode }> = ({ frame, children }) => (
  <g>
    <rect width={1080} height={1920} fill="#5E5644" />
    {Array.from({ length: 12 }, (_, i) => <rect key={i} x={i * 96} y={0} width={44} height={1560} fill="#6A6250" />)}{Array.from({ length: 40 }, (_, i) => <path key={i} d={`M ${70 + (i % 6) * 192} ${90 + Math.floor(i / 6) * 220} q 18 -26 0 -46 q -18 20 0 46 m -20 -10 q 20 -6 40 0`} stroke="#8A7E5E" strokeWidth={5} fill="none" opacity={0.7} />)}
    <rect y={1540} width={1080} height={40} fill="#2E2418" /><rect y={1580} width={1080} height={340} fill="#4A3828" />{Array.from({ length: 7 }, (_, i) => <path key={i} d={`M ${i * 180} 1580 L ${-260 + i * 270} 1920`} stroke="#22180E" strokeWidth={6} />)}
    {/* окно с пылью, осколки */}
    <g transform="translate(700 260)"><rect width={300} height={420} fill="#101828" stroke="#D8D4C6" strokeWidth={20} /><circle cx={150} cy={200} r={200} fill="url(#stCold)" opacity={0.6} /><path d="M 0 0 L 120 0 L 0 160 Z M 300 420 L 170 420 L 300 250 Z M 300 0 L 230 0 L 300 90 Z" fill="#CFE2F8" opacity={0.7} />
      <path d={`M -30 -20 Q ${40 + 30 * Math.sin(frame / 7)} 220 ${-20 + 40 * Math.sin(frame / 9)} 520 L -90 500 Q -40 200 -60 -20 Z`} fill="#A85A4A" opacity={0.9} /></g>
    <rect width={1080} height={1920} filter="url(#stNoise)" opacity={0.35} />
    {children}
    {Array.from({ length: 46 }, (_, i) => { const ph = (random(`fh${i}`) + frame * 0.005) % 1; return <Flake key={i} x={(1000 - ph * 1100 + random(`fi${i}`) * 500) % 1080} y={260 + ph * 1400 * (0.5 + random(`fj${i}`))} r={4 + 10 * random(`fk${i}`)} rot={frame * 3 + i * 9} seed={i} o={0.7} />; })}
  </g>
);

/* ---------- Детская: кровать, подушка поднимается, под ней ингалятор ---------- */
export const Inhaler: React.FC<{ x: number; y: number; s?: number; r?: number; glow?: number }> = ({ x, y, s = 1, r = 0, glow = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>{glow > 0 && <circle r={120} fill="#5AA9FF" opacity={0.5 * glow} filter="url(#stBlur30)" />}
    <rect x={-24} y={-86} width={48} height={50} rx={12} fill="#B9C2CC" stroke="#3A4654" strokeWidth={5} /><path d="M -32 -52 H 32 V 34 H 84 Q 92 36 92 46 V 76 Q 92 84 84 84 H -20 Q -32 82 -32 68 Z" fill="#3E8AE0" stroke="#16365E" strokeWidth={6} strokeLinejoin="round" /><rect x={78} y={36} width={24} height={46} rx={7} fill="#E6ECF5" stroke="#16365E" strokeWidth={5} /><path d="M -20 -38 V 56" stroke="#BFE0FF" strokeWidth={8} strokeLinecap="round" opacity={0.9} />
  </g>
);
export const ZipBag: React.FC<{ x: number; y: number; s?: number; k: number; children?: React.ReactNode }> = ({ x, y, s = 1, k, children }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><g>{children}</g><path d="M -170 -190 H 170 L 160 200 Q 0 222 -160 200 Z" fill="#CFE2F8" opacity={0.28} stroke="#E6F0FF" strokeWidth={6} /><path d="M -140 -120 Q -150 40 -134 170 M 110 -110 L 60 60" stroke="#fff" strokeWidth={9} fill="none" opacity={0.6} strokeLinecap="round" />
    <rect x={-172} y={-196} width={344} height={26} rx={6} fill="#5AA9FF" opacity={0.35} stroke="#BFE0FF" strokeWidth={4} /><rect x={-172} y={-196} width={344 * k} height={26} rx={6} fill="#3E8AE0" /><rect x={-190 + 344 * k} y={-206} width={44} height={46} rx={8} fill="#F2F6FF" stroke="#2A4A74" strokeWidth={5} /></g>
);
export const KidRoom: React.FC<{ frame: number; lift: number; found: number }> = ({ frame, lift, found }) => (
  <g>
    <rect width={1080} height={1920} fill="#33406A" />
    {Array.from({ length: 34 }, (_, i) => { const x = 60 + ((i * 193) % 1000), y = 60 + Math.floor(i / 5) * 160 + (i % 2) * 50; return i % 4 === 0 ? <path key={i} d={`M ${x} ${y} a 26 26 0 1 0 26 32 a 21 21 0 1 1 -26 -32`} fill="#E8D08A" opacity={0.6} /> : <path key={i} d="M 0 -15 L 4 -4 L 15 -4 L 6 3 L 9 14 L 0 7 L -9 14 L -6 3 L -15 -4 L -4 -4 Z" transform={`translate(${x} ${y})`} fill="#E8D08A" opacity={0.5} />; })}
    {/* рисунки, полка с игрушками */}
    <g transform="translate(110 440) rotate(-4)"><rect width={230} height={170} fill="#F2EEE0" /><circle cx={60} cy={50} r={24} fill="#F2C94C" /><path d="M 90 130 V 70 L 140 36 L 190 70 V 130 Z" fill="#D9643A" stroke="#7A2A12" strokeWidth={5} /><path d="M 20 150 H 214" stroke="#4A9A4A" strokeWidth={9} /></g>
    <rect x={560} y={560} width={460} height={24} fill="#8A6B47" stroke="#3A2A18" strokeWidth={5} /><TempItem kind="toy" x={680} y={470} s={0.92} frame={frame} /><g transform="translate(860 560)">{[["#D9534F", 0], ["#3DDC84", 62], ["#5AA9FF", 31]].map(([c, x], i) => <rect key={i} x={x as number} y={i === 2 ? -124 : -62} width={58} height={58} rx={6} fill={c as string} stroke="#1A2030" strokeWidth={5} />)}</g>
    <rect y={1650} width={1080} height={270} fill="#3A3040" />
    {/* кровать */}
    <rect x={-30} y={840} width={70} height={860} rx={20} fill="#A87A4E" stroke="#3E2612" strokeWidth={8} /><rect x={-20} y={1240} width={1180} height={330} rx={26} fill="#C9D2E8" stroke="#4A5678" strokeWidth={8} /><path d="M 380 1210 Q 700 1170 1140 1220 V 1580 H 420 Q 340 1400 380 1210 Z" fill="#D9643A" stroke="#6A2A12" strokeWidth={8} />{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={500 + (i % 3) * 210} cy={1310 + Math.floor(i / 3) * 150} r={34} fill="#F2B24C" opacity={0.85} />)}<rect x={-20} y={1560} width={1180} height={80} fill="#A87A4E" stroke="#3E2612" strokeWidth={8} />
    {/* ингалятор и подушка */}
    <ellipse cx={250} cy={1262} rx={170} ry={24} fill="#7A86A8" opacity={0.8} />{found < 0.05 && <Inhaler x={240} y={1200} s={0.95} r={-14} glow={lift} />}
    <g transform={`rotate(${-52 * lift} 60 1250) translate(0 ${-30 * lift})`}><path d="M 50 1250 Q 20 1130 80 1100 Q 240 1060 410 1100 Q 470 1130 444 1250 Q 250 1290 50 1250 Z" fill="#F2F4FA" stroke="#6A7698" strokeWidth={8} /><path d="M 90 1130 Q 240 1096 390 1130" stroke="#C9D2E8" strokeWidth={9} fill="none" />{[0, 1, 2, 3].map((i) => <Flake key={i} x={110 + i * 80} y={1104} r={14} seed={i} rot={i * 40} />)}</g>
    <rect width={1080} height={1920} filter="url(#stNoise)" opacity={0.3} />
    {Array.from({ length: 40 }, (_, i) => { const ph = (random(`kr${i}`) + frame * 0.004) % 1; return <Flake key={i} x={random(`ks${i}`) * 1080} y={ph * 1920} r={4 + 9 * random(`kt${i}`)} rot={frame * 2 + i * 9} seed={i} o={0.6} />; })}
  </g>
);
/** Рука в перчатке сверху-справа (тянется к точке 0,0). */
export const GloveReach: React.FC<{ x: number; y: number; r?: number; s?: number }> = ({ x, y, r = 0, s = 1 }) => { const G = "#E8C547", D = shade(G, -0.45); return (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><path d="M 180 -70 L 900 -330 L 960 60 L 220 110 Z" fill={HERO.hoodie} stroke={shade(HERO.hoodie, -0.5)} strokeWidth={8} /><path d="M 168 -78 L 262 -112 L 300 104 L 206 122 Z" fill="#C9D2DC" stroke="#6A7480" strokeWidth={6} />
    {[0, 1, 2].map((i) => <g key={i} transform={`translate(20 ${-46 + i * 44}) rotate(${-4 + i * 5})`}><path d="M 90 -24 L -70 -22 Q -102 -16 -102 2 Q -100 22 -70 24 L 90 26 Z" fill={G} stroke={D} strokeWidth={6} /><path d="M -10 -18 q 8 20 0 38" stroke={D} strokeWidth={4} fill="none" /></g>)}
    <path d="M 40 -80 Q 130 -120 196 -76 Q 238 10 206 112 Q 120 140 50 104 Z" fill={G} stroke={D} strokeWidth={7} /><path d="M 90 60 Q 20 100 -40 116 Q -70 128 -62 150 Q -44 168 4 156 Q 90 138 150 100 Z" fill={G} stroke={D} strokeWidth={6} /><path d="M 70 -78 Q 130 -100 180 -70" stroke="#FFF6C8" strokeWidth={9} fill="none" strokeLinecap="round" opacity={0.7} /></g>); };

/* ---------- Дед за дверью: сидит на полу, нога в шине ---------- */
export const sitGround = (frame: number, extra: Partial<HeroPose> = {}): HeroPose => ({ ...NEUTRAL, y: -20, torso: -16 + 1.6 * Math.sin(frame / 16), head: 12 + 2 * Math.sin(frame / 21),
  legL: { hip: -86, knee: 3, foot: -78 }, legR: { hip: -82, knee: 34, foot: 0 }, armL: { sh: 22, el: -60, wr: 0 }, armR: { sh: 24, el: -20, wr: 0 }, expr: { brow: 0.8, browTilt: 1, mouth: "sad", blink: frame % 80 < 4 ? 1 : 0 }, ...extra });
export const Grandpa: React.FC<{ x: number; y: number; s: number; frame: number; flip?: boolean; reach?: number }> = ({ x, y, s, frame, flip, reach = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}><ellipse cx={30} cy={4} rx={120} ry={11} fill="#000" opacity={0.45} />
    <Hero pose={sitGround(frame, reach > 0 ? { torso: -6, armL: { sh: -72 * reach + 5 * Math.sin(frame / 6), el: -16, wr: 0 }, head: 0, expr: { brow: 1, browTilt: 1, mouth: "o", blink: frame % 70 < 3 ? 1 : 0 } } : {})} look={GRANDPA} rimFilter="rimSt" />
    {/* шина: дощечка и бинты */}
    <g transform="translate(6 -20) rotate(-84)"><rect x={10} y={16} width={9} height={96} rx={3} fill="#A87A4E" stroke="#3E2612" strokeWidth={2} />{[26, 54, 84].map((v) => <rect key={v} x={-17} y={v} width={36} height={13} rx={3} fill="#E8E4DA" stroke="#9A958A" strokeWidth={1.6} />)}</g>
  </g>
);
export { WALK, RUN, heroGait, SRYV };
