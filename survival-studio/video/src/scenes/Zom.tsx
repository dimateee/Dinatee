import React from "react";
import { random } from "remotion";
import { Figure, F_ZOMBIE } from "../rig/Figure";
import { HeroPose, NEUTRAL } from "../rig/Hero";

/*
 * «30 этаж» — зомби-апокалипсис. Тёмная детальная графика (Б26), риг Figure (Б29), маркер «ОНИ: N ЭТАЖ ↑» слева (не под кнопками TikTok).
 */

/* ---------- Высотка-маркер (экранный HUD слева) ---------- */
export const TowerHUD: React.FC<{ frame: number; wave: number; us?: number }> = ({ frame, wave, us = 30 }) => {
  const H = 840, fh = H / 30, top = 360;
  return (
    <div style={{ position: "absolute", left: 22, top, width: 120, height: H + 90 }}>
      <svg width={120} height={H + 90}>
        <rect x={30} y={0} width={60} height={H} fill="rgba(10,12,18,.85)" stroke="#5A6070" strokeWidth={3} />
        {Array.from({ length: 30 }, (_, i) => <line key={i} x1={30} x2={90} y1={i * fh} y2={i * fh} stroke="#2A2E38" strokeWidth={1} />)}
        <rect x={32} y={H - wave * fh} width={56} height={wave * fh} fill="#E53935" opacity={0.75 + 0.2 * Math.sin(frame / 4)} />
        <rect x={32} y={H - wave * fh - 4} width={56} height={6} fill="#FF8A7A" />
        <rect x={32} y={H - us * fh} width={56} height={fh} fill="#3DDC84" />
        <text x={60} y={H + 30} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={18} fill="#FF6B5E">ОНИ: {Math.round(wave)}</text>
        <text x={60} y={H + 54} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={18} fill="#3DDC84">МЫ: {us}</text>
        <text x={60} y={H - wave * fh - 10} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={22} fill="#FF6B5E">↑</text>
      </svg>
    </div>
  );
};

/* ---------- Зомби (риг Figure, руки вперёд, дёрганые движения) ---------- */
export const zombiePose = (frame: number, seed = 0): HeroPose => {
  const j = Math.sin(frame / 3 + seed) * 4 + (random(`zj${seed}${Math.floor(frame / 7)}`) - 0.5) * 10;
  return { ...NEUTRAL, torso: 14 + j * 0.4, head: 18 + j,
    armL: { sh: -78 + Math.sin(frame / 5 + seed) * 8, el: -14, wr: 10 }, armR: { sh: -70 + Math.cos(frame / 6 + seed) * 8, el: -20, wr: 6 },
    legL: { hip: -8 + Math.sin(frame / 8 + seed) * 10, knee: 18, foot: 0 }, legR: { hip: 8 - Math.sin(frame / 8 + seed) * 10, knee: 10, foot: 0 },
    expr: { brow: -0.8, browTilt: -0.6, mouth: "open", blink: 0 } };
};
export const Zombie: React.FC<{ x: number; y: number; s: number; frame: number; seed?: number; flip?: boolean }> = ({ x, y, s, frame, seed = 0, flip }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <ellipse cx={0} cy={2} rx={50} ry={9} fill="#000" opacity={0.5} />
    <Figure pose={zombiePose(frame, seed)} look={{ ...F_ZOMBIE, id: `z${seed}` }} frame={frame + seed * 17} />
  </g>
);

/* ---------- Лифт: двери закрываются, сквозь щель лезут руки ---------- */
export const ElevatorDoors: React.FC<{ frame: number; close: number; hands: number; flicker?: number }> = ({ frame, close, hands, flicker = 0 }) => {
  const gap = 260 * (1 - close) + 26;
  const dark = flicker > 0 && random(`fl${Math.floor(frame / 2)}`) > 0.6 ? 0.6 : 0;
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs><linearGradient id="elD" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5A6068" /><stop offset="0.5" stopColor="#9AA3AE" /><stop offset="1" stopColor="#4A5058" /></linearGradient></defs>
      <rect x={0} y={0} width={1080} height={1920} fill="#1A1C20" />
      <rect x={120} y={300} width={840} height={1300} fill="#2A2E34" stroke="#0A0B0D" strokeWidth={16} />
      {/* табло этажа */}
      <rect x={440} y={200} width={200} height={80} rx={10} fill="#0A0B0D" />
      <text x={540} y={262} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={64} fill="#FF3B30">30 ▼</text>
      {/* тёмная кабина в щели */}
      <rect x={540 - gap / 2} y={320} width={gap} height={1260} fill="#050506" />
      <rect x={140} y={320} width={400 - gap / 2} height={1260} fill="url(#elD)" stroke="#0A0B0D" strokeWidth={6} />
      <rect x={540 + gap / 2} y={320} width={400 - gap / 2} height={1260} fill="url(#elD)" stroke="#0A0B0D" strokeWidth={6} />
      {/* руки сквозь щель */}
      {hands > 0 && [[700, -1], [950, 1], [1150, -1]].map(([yy, d], i) => {
        const reach = hands * (90 + 40 * Math.sin(frame / 3 + i)) ;
        return <g key={i} transform={`translate(540 ${yy}) scale(${d * 1.9} 1.9)`}>
          <path d={`M 0 -18 L ${reach} -26 L ${reach + 30} -12 L ${reach + 40} 6 L ${reach} 22 L 0 18 Z`} fill="#8E9A86" stroke="#3A4436" strokeWidth={4} />
          {[0, 1, 2, 3].map((f) => <path key={f} d={`M ${reach + 20} ${-16 + f * 10} l ${30 + Math.sin(frame / 2 + f) * 8} ${-4 + f * 3}`} stroke="#8E9A86" strokeWidth={9} strokeLinecap="round" />)}
          <path d={`M 20 -8 q 30 6 50 -2`} stroke="#6A1A16" strokeWidth={4} fill="none" />
        </g>;
      })}
      {/* кровавый след */}
      <path d="M 300 700 q 40 120 10 260 q -20 80 30 160" stroke="#6A1A16" strokeWidth={22} fill="none" opacity={0.7} strokeLinecap="round" />
      <rect x={0} y={0} width={1080} height={1920} fill="#000" opacity={dark} />
    </svg>
  );
};

/* ---------- Шахта лифта: кабина застряла, крик разносится по этажам ---------- */
export const Shaft: React.FC<{ frame: number; dark: number; scream: number; t: number }> = ({ frame, dark, scream, t }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <rect x={0} y={0} width={1080} height={1920} fill="#0E1014" />
    <rect x={380} y={0} width={320} height={1920} fill="#07080A" stroke="#2A2E34" strokeWidth={8} />
    {[440, 640].map((x) => <line key={x} x1={x} y1={0} x2={x} y2={1920} stroke="#3A3E46" strokeWidth={5} />)}
    {Array.from({ length: 7 }, (_, i) => {
      const y = 100 + i * 280, n = 21 - i;
      const heard = scream > 0 && Math.abs(y - 900) / 280 < (t % 2) * 3 + 0.5;
      return <g key={i}>
        <rect x={160} y={y} width={220} height={240} fill="#1A1D22" stroke="#2A2E34" strokeWidth={4} />
        <text x={200} y={y + 60} fontFamily="JetBrains Mono" fontWeight={700} fontSize={40} fill="#5A6070">{n}</text>
        <rect x={700} y={y} width={220} height={240} fill="#1A1D22" stroke="#2A2E34" strokeWidth={4} />
        {heard && <g transform={`translate(${820 + Math.sin(frame / 2 + i) * 6} ${y + 230}) scale(0.62)`}><Figure pose={zombiePose(frame, i)} look={{ ...F_ZOMBIE, id: `zs${i}` }} frame={frame} /></g>}
      </g>;
    })}
    {/* кабина между этажами */}
    <g transform={`translate(400 ${820 + Math.sin(frame / 9) * 2})`}>
      <rect x={0} y={0} width={280} height={300} fill="#3A3E46" stroke="#1A1C20" strokeWidth={8} />
      <rect x={20} y={20} width={240} height={260} fill={dark > 0.5 ? "#0A0B0D" : "#C9C2A8"} opacity={0.9} />
      <line x1={140} y1={0} x2={140} y2={-900} stroke="#5A6068" strokeWidth={6} />
    </g>
    {scream > 0 && [0, 1, 2, 3].map((i) => { const p = ((t * 0.9 + i / 4) % 1); return <ellipse key={i} cx={540} cy={970} rx={140 + p * 60} ry={160 + p * 900} fill="none" stroke="#FF3B30" strokeWidth={8} opacity={(1 - p) * scream} />; })}
    <rect x={0} y={0} width={1080} height={1920} fill="#000" opacity={0.55 * dark} />
  </svg>
);

/* ---------- Горящий город и наша высотка ---------- */
export const BurningCity: React.FC<{ frame: number; zoom?: number; topGlow?: number }> = ({ frame, zoom = 1, topGlow = 0 }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <defs>
      <linearGradient id="bcSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0A0608" /><stop offset="0.7" stopColor="#3A1410" /><stop offset="1" stopColor="#7A2A14" /></linearGradient>
      <radialGradient id="bcFire"><stop offset="0" stopColor="#FFD27A" stopOpacity={0.9} /><stop offset="0.5" stopColor="#FF6A2A" stopOpacity={0.5} /><stop offset="1" stopColor="#FF3A1A" stopOpacity={0} /></radialGradient>
      <filter id="bcBlur"><feGaussianBlur stdDeviation="18" /></filter>
    </defs>
    <g transform={`translate(540 1100) scale(${zoom}) translate(-540 -1100)`}>
      <rect x={-400} y={-400} width={1880} height={2800} fill="url(#bcSky)" />
      {/* дым */}
      {Array.from({ length: 6 }, (_, i) => { const p = ((frame / 300 + i / 6) % 1);
        return <ellipse key={i} cx={150 + i * 170 + p * 60} cy={1100 - p * 900} rx={120 + p * 160} ry={80 + p * 90} fill="#1A1416" opacity={0.6 * (1 - p)} filter="url(#bcBlur)" />; })}
      {/* дальние дома */}
      {Array.from({ length: 9 }, (_, i) => { const x = -60 + i * 140, h = 500 + ((i * 137) % 380);
        return <g key={i}><rect x={x} y={1500 - h} width={120} height={h + 400} fill="#120D10" />
          {Array.from({ length: Math.floor(h / 60) }, (_, r) => <rect key={r} x={x + 20 + (r % 2) * 50} y={1530 - h + r * 60} width={24} height={30} fill={random(`bw${i}${r}`) > 0.85 ? "#FF8A3A" : "#0A0708"} opacity={0.8} />)}</g>; })}
      {/* пожары */}
      {[[180, 1180], [520, 1300], [880, 1120], [700, 1420]].map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y} r={130 + 20 * Math.sin(frame / 4 + i)} fill="url(#bcFire)" />
          {Array.from({ length: 8 }, (_, e) => { const p = ((frame / 40 + e / 8 + i) % 1); return <circle key={e} cx={x + Math.sin(e * 3 + frame / 10) * 60} cy={y - p * 400} r={3} fill="#FFB45A" opacity={1 - p} />; })}</g>
      ))}
      {/* наша высотка */}
      <rect x={430} y={260} width={220} height={1700} fill="#1A1C22" stroke="#2A2E38" strokeWidth={6} />
      {Array.from({ length: 30 }, (_, r) => Array.from({ length: 3 }, (_, c) => (
        <rect key={`${r}${c}`} x={450 + c * 70} y={290 + r * 55} width={40} height={30} fill={r === 0 ? `rgba(255,210,122,${0.25 + 0.5 * topGlow})` : r === 25 ? "#FF6A2A" : "#0A0B0E"} />
      )))}
      <rect x={430} y={1500} width={220} height={60} fill="#FF6A2A" opacity={0.25 + 0.15 * Math.sin(frame / 3)} filter="url(#bcBlur)" />
    </g>
  </svg>
);

/* ---------- Лестница: баррикада из двух шкафов ---------- */
export const Barricade: React.FC<{ frame: number; push: number; labels: number }> = ({ frame, push, labels }) => {
  const a = 1 - Math.min(1, push * 1.4), b = 1 - Math.min(1, Math.max(0, push * 1.4 - 0.4));
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <rect x={0} y={0} width={1080} height={1920} fill="#15171B" />
      {Array.from({ length: 10 }, (_, i) => <rect key={i} x={160 + i * 30} y={1500 - i * 70} width={700 - i * 60} height={70} fill={i % 2 ? "#22252B" : "#1E2126"} />)}
      <path d="M 160 1500 L 460 800" stroke="#5A6068" strokeWidth={12} />
      <rect x={760} y={520} width={150} height={110} rx={10} fill="#2A2E34" stroke="#5A6070" strokeWidth={4} />
      <text x={835} y={600} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={80} fill="#C9D2E0">28</text>
      {[[-420 * a, "#5A4030"], [1080 + 420 * b - 420, "#4A3828"]].map(([x, c], i) => (
        <g key={i} transform={`translate(${(x as number) + (i ? 0 : 220)} 900)`}>
          <rect x={0} y={0} width={300} height={620} rx={8} fill={c as string} stroke="#1A120C" strokeWidth={8} />
          <line x1={150} y1={10} x2={150} y2={610} stroke="#1A120C" strokeWidth={6} /><circle cx={130} cy={320} r={8} fill="#C9A23A" /><circle cx={170} cy={320} r={8} fill="#C9A23A" />
          {labels > 0 && <g opacity={labels}><rect x={60} y={-90} width={180} height={64} rx={12} fill="#E8C547" /><text x={150} y={-46} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={42} fill="#1A1A1A">150 кг</text></g>}
        </g>
      ))}
      {labels > 0 && random(`bd${Math.floor(frame / 4)}`) > 0.5 && <text x={540} y={1700} textAnchor="middle" fontFamily="Caveat" fontWeight={700} fontSize={64} fill="#C9D2E0" opacity={0.6}>…тук… тук…</text>}
    </svg>
  );
};

/* ---------- Ванна набирается ---------- */
export const Bathtub: React.FC<{ frame: number; level: number }> = ({ frame, level }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <rect x={0} y={0} width={1080} height={1920} fill="#1E2228" />
    {Array.from({ length: 14 }, (_, r) => Array.from({ length: 8 }, (_, c) => <rect key={`${r}${c}`} x={c * 140} y={r * 110} width={136} height={106} fill="#262B33" stroke="#15181C" strokeWidth={4} />))}
    <path d="M 700 600 L 700 760 Q 700 800 660 800 L 620 800" stroke="#9AA3AE" strokeWidth={30} fill="none" strokeLinecap="round" />
    <rect x={608} y={806} width={20 + 10 * Math.sin(frame / 2)} height={560} fill="#9CC2FF" opacity={0.55} />
    <path d="M 120 1100 L 960 1100 L 920 1500 Q 900 1560 840 1560 L 240 1560 Q 180 1560 160 1500 Z" fill="#E6E8EC" stroke="#9AA3AE" strokeWidth={8} />
    <path d={`M 150 ${1540 - 420 * level} L 930 ${1540 - 420 * level} L 900 1530 Q 880 1550 840 1550 L 240 1550 Q 190 1550 175 1520 Z`} fill="#5AA9FF" opacity={0.55} />
    {Array.from({ length: 6 }, (_, i) => <ellipse key={i} cx={620 + Math.sin(frame / 3 + i) * 40} cy={1540 - 420 * level} rx={20 + i * 12} ry={5} fill="none" stroke="#CFE3FF" strokeWidth={3} opacity={0.5} />)}
  </svg>
);

/* ---------- Звук в подъезде: на 10 этажей вниз ---------- */
export const SoundStairs: React.FC<{ frame: number; k: number; t: number }> = ({ frame, k, t }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <rect x={0} y={0} width={1080} height={1920} fill="#121418" />
    {/* телевизор перечёркнут */}
    <g transform="translate(540 420)">
      <rect x={-200} y={-130} width={400} height={260} rx={16} fill="#0A0B0D" stroke="#3A3E46" strokeWidth={10} />
      <rect x={-180} y={-110} width={360} height={220} fill="#5A6070" opacity={0.25 + 0.2 * random(`tv${frame}`)} />
      <circle cx={0} cy={0} r={190} fill="none" stroke="#FF3B30" strokeWidth={18} /><line x1={-134} y1={134} x2={134} y2={-134} stroke="#FF3B30" strokeWidth={18} />
    </g>
    {Array.from({ length: 11 }, (_, i) => {
      const y = 760 + i * 100, lit = k > 0 && ((t * 4) % 11) >= i;
      return <g key={i}>
        <rect x={340} y={y} width={400} height={90} fill={lit ? "#3A1A1A" : "#1A1D22"} stroke="#2A2E34" strokeWidth={3} />
        <text x={370} y={y + 60} fontFamily="JetBrains Mono" fontWeight={700} fontSize={40} fill={lit ? "#FF6B5E" : "#5A6070"}>{30 - i}</text>
        {lit && <path d={`M 560 ${y + 45} q 40 -20 80 0 q 40 20 80 0`} stroke="#FF6B5E" strokeWidth={5} fill="none" />}
      </g>;
    })}
  </svg>
);

/* ---------- Взгляд вниз из окна: пятый этаж горит, у входа толпа ---------- */
export const LookDown: React.FC<{ frame: number; crowd: number }> = ({ frame, crowd }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <defs><radialGradient id="ldF"><stop offset="0" stopColor="#FFD27A" stopOpacity={0.9} /><stop offset="1" stopColor="#FF3A1A" stopOpacity={0} /></radialGradient></defs>
    <rect x={0} y={0} width={1080} height={1920} fill="#0A0B0E" />
    {/* фасад уходит вниз в перспективе */}
    <path d="M 160 0 L 920 0 L 640 1700 L 440 1700 Z" fill="#1A1C22" />
    {Array.from({ length: 24 }, (_, r) => { const k = r / 24, y = k ** 1.4 * 1700, w = 760 * (1 - 0.74 * k ** 1.4), x0 = 540 - w / 2;
      return Array.from({ length: 3 }, (_, c) => <rect key={`${r}${c}`} x={x0 + 30 * (1 - k) + c * w / 3} y={y + 10} width={w / 3 - 40 * (1 - k)} height={50 * (1 - 0.7 * k)}
        fill={r === 21 ? "#FF6A2A" : "#07080A"} opacity={r === 21 ? 0.8 + 0.2 * Math.sin(frame / 3 + c) : 1} />); })}
    <circle cx={540} cy={1560} r={200 + 20 * Math.sin(frame / 4)} fill="url(#ldF)" />
    {/* толпа у входа */}
    {crowd > 0 && Array.from({ length: 40 }, (_, i) => <circle key={i} cx={420 + random(`cr${i}`) * 240 + Math.sin(frame / 5 + i) * 3} cy={1760 + random(`cy${i}`) * 120} r={8} fill="#2A2E26" opacity={crowd} />)}
    {/* рама окна и шторы */}
    <rect x={0} y={0} width={70} height={1920} fill="#2A2028" /><rect x={1010} y={0} width={70} height={1920} fill="#2A2028" />
  </svg>
);

/* ---------- Крупно: рука, бинт разматывается, под ним укус; градусник ---------- */
export const BiteReveal: React.FC<{ frame: number; unwrap: number; bite: number }> = ({ frame, unwrap, bite }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <defs><radialGradient id="brL"><stop offset="0" stopColor="#FFD27A" stopOpacity={0.35} /><stop offset="1" stopColor="#FFD27A" stopOpacity={0} /></radialGradient></defs>
    <rect x={0} y={0} width={1080} height={1920} fill="#0E0C0E" />
    <circle cx={700} cy={500} r={900} fill="url(#brL)" />
    <g transform={`translate(0 ${Math.sin(frame / 11) * 4})`}>
      <path d="M -40 1400 L 520 900 Q 600 840 680 880 L 900 960 Q 960 1000 920 1060 L 700 1140 L 400 1520 L -40 1700 Z" fill="#D0A084" stroke="#7A4A34" strokeWidth={6} />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${880 - i * 6} ${960 + i * 28} q 70 ${-10 + i * 6} 110 ${4 + i * 10}`} stroke="#D0A084" strokeWidth={42} strokeLinecap="round" fill="none" />)}
      {bite > 0 && <g opacity={bite}>
        <ellipse cx={560} cy={1080} rx={120} ry={80} fill="#7A2A22" opacity={0.35} />
        {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx={470 + i * 26} cy={1030 + Math.sin(i / 7 * Math.PI) * -24} rx={9} ry={12} fill="#4A0E0A" />)}
        {Array.from({ length: 8 }, (_, i) => <ellipse key={`l${i}`} cx={480 + i * 24} cy={1130 + Math.sin(i / 7 * Math.PI) * 20} rx={8} ry={11} fill="#4A0E0A" />)}
        <path d="M 440 1090 q 50 -30 110 -10 q 60 20 110 -10" stroke="#4A5A3A" strokeWidth={4} fill="none" opacity={0.8} />
      </g>}
      {/* бинт: полосы уходят по мере размотки */}
      {Array.from({ length: 8 }, (_, i) => {
        const gone = unwrap * 8 > 7 - i;
        return gone ? null : <path key={i} d={`M ${380 + i * 40} ${1180 - i * 30} L ${520 + i * 40} ${940 - i * 30}`} stroke="#E6E1D6" strokeWidth={44} strokeLinecap="round" />;
      })}
      {unwrap > 0 && unwrap < 1 && <path d={`M ${700 - unwrap * 100} ${900} q ${120} ${-200 + Math.sin(frame / 4) * 40} ${300} ${-260}`} stroke="#E6E1D6" strokeWidth={40} fill="none" strokeLinecap="round" />}
    </g>
  </svg>
);
export const Thermo: React.FC<{ k: number }> = ({ k }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <rect x={0} y={0} width={1080} height={1920} fill="#0E0C0E" />
    <g transform="translate(540 960) rotate(-20)">
      <rect x={-60} y={-520} width={120} height={900} rx={60} fill="#E6E8EC" stroke="#9AA3AE" strokeWidth={8} />
      <rect x={-22} y={300 - 760 * k} width={44} height={760 * k + 60} rx={22} fill="#E53935" />
      <circle cx={0} cy={400} r={80} fill="#E53935" stroke="#9AA3AE" strokeWidth={8} />
      {Array.from({ length: 10 }, (_, i) => <line key={i} x1={30} x2={56} y1={-420 + i * 80} y2={-420 + i * 80} stroke="#5A6070" strokeWidth={5} />)}
    </g>
  </svg>
);
