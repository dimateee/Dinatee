import React from "react";
import { random } from "remotion";

/*
 * «30 этаж» — рисованные аниме-фоны (SVG): ночное небо с заревом, город в огне, квартира, лифт, лестница, ванна, пролёт.
 * Мягкие градиенты + свечения + тонкий lineart, как фоны аниме-сериалов.
 */
const LINE = "#120C12";

/* Небо: глубокий синий → фиолетовый → оранжевое зарево у горизонта, звёзды, луна в дымке */
export const Sky: React.FC<{ id: string; frame: number; h?: number; glow?: number; moon?: boolean }> = ({ id, frame, h = 1920, glow = 1, moon = true }) => (
  <g>
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#070B1F" /><stop offset="0.45" stopColor="#1B1640" /><stop offset="0.72" stopColor="#5A2346" />
        <stop offset="0.9" stopColor={glow > 0.5 ? "#D8562E" : "#3A2040"} /><stop offset="1" stopColor={glow > 0.5 ? "#FFA04A" : "#4A2A40"} />
      </linearGradient>
      <radialGradient id={`${id}-moon`}><stop offset="0" stopColor="#FFF6E0" /><stop offset="0.35" stopColor="#FFE6B8" stopOpacity={0.55} /><stop offset="1" stopColor="#FFE6B8" stopOpacity={0} /></radialGradient>
    </defs>
    <rect x={-200} y={-200} width={1480} height={h + 400} fill={`url(#${id}-sky)`} />
    {Array.from({ length: 90 }, (_, i) => {
      const x = random(`sx${i}`) * 1080, y = random(`sy${i}`) * h * 0.55, tw = 0.5 + 0.5 * Math.sin(frame / 12 + i);
      return <circle key={i} cx={x} cy={y} r={0.8 + random(`sr${i}`) * 1.8} fill="#FFFFFF" opacity={0.25 + 0.55 * tw * random(`so${i}`)} />;
    })}
    {moon && (<g>
      <circle cx={790} cy={h * 0.16} r={260} fill={`url(#${id}-moon)`} />
      <circle cx={790} cy={h * 0.16} r={78} fill="#FFF3D6" />
      <circle cx={762} cy={h * 0.16 - 12} r={14} fill="#EADBB8" opacity={0.7} /><circle cx={812} cy={h * 0.16 + 22} r={9} fill="#EADBB8" opacity={0.6} />
      <path d={`M 560 ${h * 0.16 + 40} q 160 -40 420 10 q -200 10 -420 -10 Z`} fill="#3A2550" opacity={0.7} />
    </g>)}
  </g>
);

/* Слой города: силуэты зданий с сеткой окон (часть горит), антенны, водонапорки */
export const Skyline: React.FC<{ seed: string; base: number; minH: number; maxH: number; color: string; win: string; lit: number; scale?: number; fade?: number; dead?: boolean; eyes?: number; frame?: number }> =
  ({ seed, base, minH, maxH, color, win, lit, scale = 1, fade = 0, dead, eyes = 0, frame = 0 }) => {
  const out: React.ReactNode[] = [];
  let x = -40, i = 0;
  while (x < 1120) {
    const w = (70 + random(`${seed}w${i}`) * 130) * scale, h = minH + random(`${seed}h${i}`) * (maxH - minH);
    const top = base - h;
    out.push(<rect key={`b${i}`} x={x} y={top} width={w} height={h + 400} fill={color} stroke={LINE} strokeWidth={2} />);
    if (random(`${seed}a${i}`) > 0.6) out.push(<path key={`a${i}`} d={`M ${x + w * 0.5} ${top} l 0 ${-40 * scale} M ${x + w * 0.5 - 8} ${top - 26 * scale} l 16 0`} stroke={color} strokeWidth={3} />);
    if (random(`${seed}t${i}`) > 0.8) out.push(<rect key={`t${i}`} x={x + w * 0.2} y={top - 30 * scale} width={w * 0.3} height={30 * scale} fill={color} stroke={LINE} strokeWidth={2} />);
    const cw = 16 * scale, ch = 22 * scale, gx = 12 * scale, gy = 16 * scale;
    for (let wy = top + 18 * scale; wy < base + 300; wy += ch + gy) {
      for (let wx = x + 12 * scale; wx < x + w - cw - 6; wx += cw + gx) {
        const r = random(`${seed}${i}-${Math.round(wx)}-${Math.round(wy)}`);
        const on = !dead && r < lit;
        const eye = dead && eyes > 0 && r < eyes;
        if (on) out.push(<rect key={`w${i}-${wx}-${wy}`} x={wx} y={wy} width={cw} height={ch} fill={win} opacity={0.7 + 0.3 * r / lit} />);
        else if (eye) {
          const bl = Math.sin(frame / 9 + r * 50) > 0.85 ? 0.1 : 1;
          out.push(<g key={`e${i}-${wx}-${wy}`} opacity={bl}><circle cx={wx + cw * 0.3} cy={wy + ch * 0.5} r={2.6 * scale} fill="#E9FFE0" /><circle cx={wx + cw * 0.7} cy={wy + ch * 0.5} r={2.6 * scale} fill="#E9FFE0" /></g>);
        } else out.push(<rect key={`w${i}-${wx}-${wy}`} x={wx} y={wy} width={cw} height={ch} fill="#000" opacity={0.25} />);
      }
    }
    x += w + random(`${seed}g${i}`) * 20 * scale; i++;
  }
  return <g>{out}{fade > 0 && <rect x={-100} y={base - maxH - 80} width={1300} height={maxH + 500} fill="#8A3A3A" opacity={fade} />}</g>;
};

/* Пожары: свечение + языки пламени + дым */
export const Fires: React.FC<{ id: string; frame: number; pts: [number, number, number][] }> = ({ id, frame, pts }) => (
  <g>
    <defs>
      <radialGradient id={`${id}-fg`}><stop offset="0" stopColor="#FFD27A" stopOpacity={0.95} /><stop offset="0.3" stopColor="#FF7A2A" stopOpacity={0.6} /><stop offset="1" stopColor="#FF3A10" stopOpacity={0} /></radialGradient>
      <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
    </defs>
    {pts.map(([x, y, s], i) => {
      const f = 1 + 0.12 * Math.sin(frame / 3 + i * 2) + 0.08 * Math.sin(frame / 1.7 + i);
      return (
        <g key={i}>
          {[0, 1, 2].map((j) => {
            const p = ((frame / 90 + j / 3 + i * 0.13) % 1);
            return <ellipse key={j} cx={x + Math.sin(p * 3 + i) * 30 * s} cy={y - 60 * s - p * 520 * s} rx={(60 + p * 160) * s} ry={(40 + p * 110) * s} fill="#2A1A22" opacity={(1 - p) * 0.55} filter={`url(#${id}-blur)`} />;
          })}
          <circle cx={x} cy={y} r={170 * s * f} fill={`url(#${id}-fg)`} />
          <path d={`M ${x - 40 * s} ${y + 10 * s} Q ${x - 30 * s} ${y - 60 * s * f} ${x - 6 * s} ${y - 110 * s * f} Q ${x} ${y - 50 * s} ${x + 10 * s} ${y - 90 * s * f} Q ${x + 30 * s} ${y - 40 * s} ${x + 40 * s} ${y + 10 * s} Z`} fill="#FFB347" />
          <path d={`M ${x - 18 * s} ${y + 10 * s} Q ${x - 10 * s} ${y - 40 * s * f} ${x} ${y - 60 * s * f} Q ${x + 12 * s} ${y - 30 * s} ${x + 18 * s} ${y + 10 * s} Z`} fill="#FFF2B0" />
        </g>
      );
    })}
  </g>
);

/* Полный ночной город в огне (вид из окна/с крыши) */
export const BurningCity: React.FC<{ id: string; frame: number; horizon?: number; dead?: boolean; eyes?: number }> = ({ id, frame, horizon = 1250, dead, eyes = 0 }) => (
  <g>
    <Sky id={id} frame={frame} />
    <Skyline seed={`${id}far`} base={horizon} minH={120} maxH={380} color="#2A1D36" win="#FFB36B" lit={dead ? 0 : 0.18} scale={0.55} fade={0.12} />
    <Fires id={`${id}f1`} frame={frame} pts={[[180, horizon - 40, 0.7], [640, horizon - 70, 0.9], [960, horizon - 30, 0.6]]} />
    <Skyline seed={`${id}mid`} base={horizon + 260} minH={260} maxH={620} color="#1C1426" win="#FFC27A" lit={dead ? 0 : 0.12} scale={0.85} dead={dead} eyes={eyes} frame={frame} />
    <Fires id={`${id}f2`} frame={frame} pts={[[420, horizon + 200, 1.1]]} />
    <Skyline seed={`${id}near`} base={horizon + 700} minH={500} maxH={900} color="#120D1A" win="#FFD08A" lit={dead ? 0 : 0.06} scale={1.25} dead={dead} eyes={eyes} frame={frame} />
  </g>
);

/* Квартира на 30 этаже: панорамное окно с городом, шторы, диван, лампа выключена, свет пожара на полу */
export const Room: React.FC<{ id: string; frame: number; dark?: number; dead?: boolean; eyes?: number }> = ({ id, frame, dark = 0, dead, eyes }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <defs>
      <clipPath id={`${id}-win`}><rect x={90} y={260} width={900} height={1000} /></clipPath>
      <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1A1422" /><stop offset="0.5" stopColor="#2A1C2A" /><stop offset="1" stopColor="#1A1422" /></linearGradient>
      <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A2420" /><stop offset="1" stopColor="#120C10" /></linearGradient>
      <linearGradient id={`${id}-ray`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF9A4A" stopOpacity={0.35} /><stop offset="1" stopColor="#FF9A4A" stopOpacity={0} /></linearGradient>
    </defs>
    <rect width={1080} height={1920} fill={`url(#${id}-wall)`} />
    <g clipPath={`url(#${id}-win)`}><g transform="translate(90,170) scale(0.84)"><BurningCity id={`${id}c`} frame={frame} horizon={1150} dead={dead} eyes={eyes} /></g></g>
    {/* рама окна */}
    <rect x={90} y={260} width={900} height={1000} fill="none" stroke="#0C080C" strokeWidth={26} />
    {[390, 690].map((x) => <rect key={x} x={x - 9} y={260} width={18} height={1000} fill="#0C080C" />)}
    <rect x={90} y={760} width={900} height={14} fill="#0C080C" />
    <path d="M 120 300 L 260 300 L 140 520 Z" fill="#FFFFFF" opacity={0.05} /><path d="M 720 300 L 800 300 L 700 470 L 660 470 Z" fill="#FFFFFF" opacity={0.04} />
    {/* подоконник */}
    <path d="M 60 1260 L 1020 1260 L 1050 1300 L 30 1300 Z" fill="#2C2026" stroke={LINE} strokeWidth={3} />
    {/* шторы */}
    {[-1, 1].map((sd) => (
      <g key={sd} transform={sd > 0 ? "translate(1080,0) scale(-1,1)" : undefined}>
        <path d={`M 0 200 L 170 200 Q ${150 + Math.sin(frame / 40) * 6} 700 190 1300 Q 120 1340 0 1320 Z`} fill="#4A1E2A" stroke={LINE} strokeWidth={3} />
        {[40, 80, 120].map((x) => <path key={x} d={`M ${x} 210 Q ${x + 12} 760 ${x + 20} 1310`} stroke="#2A0E16" strokeWidth={6} fill="none" opacity={0.8} />)}
        <path d="M 160 210 Q 152 700 180 1300" stroke="#FF9A4A" strokeWidth={4} fill="none" opacity={0.6} />
      </g>
    ))}
    <rect x={0} y={180} width={1080} height={30} fill="#0C080C" />
    {/* пол и свет из окна */}
    <path d="M 0 1300 L 1080 1300 L 1080 1920 L 0 1920 Z" fill={`url(#${id}-floor)`} />
    <path d="M 90 1300 L 990 1300 L 1180 1920 L -100 1920 Z" fill={`url(#${id}-ray)`} />
    {[1360, 1450, 1570, 1720].map((y, i) => <path key={i} d={`M 0 ${y} L 1080 ${y}`} stroke="#000" strokeWidth={2} opacity={0.35} />)}
    {/* мебель на переднем плане */}
    <path d="M -20 1500 L 300 1500 Q 330 1500 330 1540 L 330 1700 L -20 1700 Z" fill="#1A1218" stroke={LINE} strokeWidth={3} />
    <path d="M -20 1440 L 260 1440 Q 290 1440 290 1470 L 290 1510 L -20 1510 Z" fill="#241820" stroke={LINE} strokeWidth={3} />
    <path d="M 0 1452 L 280 1452" stroke="#FF9A4A" strokeWidth={3} opacity={0.5} />
    <path d="M 860 1360 L 900 1360 L 900 1700 M 820 1700 L 940 1700 M 830 1360 L 930 1360 L 905 1250 L 855 1250 Z" fill="#1A1218" stroke={LINE} strokeWidth={4} />
    {dark > 0 && <rect width={1080} height={1920} fill="#05030A" opacity={dark} />}
  </svg>
);

const SVG: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>{children}</svg>
);

/* Рука зомби (аниме): рваный рукав, серая кожа, когти, кровь. Начало — плечо (0,0), тянется вдоль +x */
export const ZHand: React.FC<{ x: number; y: number; a: number; s?: number; frame: number; seed?: number }> = ({ x, y, a, s = 1, frame, seed = 0 }) => {
  const w = Math.sin(frame / 5 + seed * 2) * 6, c = Math.sin(frame / 4 + seed) * 8;
  return (
    <g transform={`translate(${x}, ${y}) rotate(${a + w * 0.3}) scale(${s})`}>
      <path d="M -40 -34 L 150 -26 L 160 26 L -40 34 Z" fill="#3A332E" stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
      <path d="M 150 -30 l 14 12 l -8 10 l 16 10 l -10 12 l 12 14 L 150 30 Z" fill="#3A332E" stroke={LINE} strokeWidth={3} />
      <path d="M 156 -22 L 290 -18 L 296 18 L 156 22 Z" fill="#A9B3A2" stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
      <path d="M 160 4 L 292 8 L 296 18 L 156 22 Z" fill="#717D70" />
      <path d="M 200 -12 q 20 6 40 -2 M 230 -6 q 10 10 26 6" stroke="#5E3A5C" strokeWidth={2} fill="none" />
      <path d="M 286 -30 Q 340 -40 360 -10 Q 368 20 340 34 Q 300 40 288 24 Z" fill="#A9B3A2" stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
      {[-24, -8, 8, 22].map((fy, i) => (
        <g key={i} transform={`translate(352, ${fy}) rotate(${c + i * 4 - 8})`}>
          <path d={`M 0 -6 L 34 -6 Q 52 -4 56 12 L 46 14 Q 40 4 30 6 L 0 6 Z`} fill="#A9B3A2" stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
          <path d="M 50 8 L 64 22 L 48 16 Z" fill="#2A2420" />
        </g>
      ))}
      <path d="M 296 -30 Q 290 -56 316 -58 Q 330 -44 316 -26 Z" fill="#A9B3A2" stroke={LINE} strokeWidth={3} />
      <path d="M 300 10 q 10 14 4 30 q 8 -2 12 4 q 0 -18 -10 -32 Z" fill="#7A0E16" />
    </g>
  );
};

/* Коридор 30 этажа: двери лифта с щелью, табло, аварийная лампа, руки из щели */
export const Elevator: React.FC<{ frame: number; gap: number; hands: number; red?: number }> = ({ frame, gap, hands, red = 0 }) => {
  const g = gap * 120, pulse = 0.5 + 0.5 * Math.sin(frame / 6);
  return (
    <SVG>
      <defs>
        <linearGradient id="el-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1C1A24" /><stop offset="1" stopColor="#0B0A10" /></linearGradient>
        <linearGradient id="el-door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5C6270" /><stop offset="0.3" stopColor="#9AA2B2" /><stop offset="0.45" stopColor="#6A7080" /><stop offset="0.8" stopColor="#B3BAC8" /><stop offset="1" stopColor="#4A505E" /></linearGradient>
        <radialGradient id="el-red"><stop offset="0" stopColor="#FF3B30" stopOpacity={0.8} /><stop offset="1" stopColor="#FF3B30" stopOpacity={0} /></radialGradient>
        <radialGradient id="el-gap" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#3A0A10" /><stop offset="1" stopColor="#020103" /></radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#el-wall)" />
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={i * 180} y={0} width={4} height={1500} fill="#000" opacity={0.3} />)}
      <path d="M 0 1500 L 1080 1500 L 1080 1920 L 0 1920 Z" fill="#141218" />
      {[1540, 1600, 1680, 1790].map((y) => <path key={y} d={`M 0 ${y} L 1080 ${y}`} stroke="#2A2630" strokeWidth={3} />)}
      {[-600, -300, 0, 300, 600, 900, 1200, 1500].map((x) => <path key={x} d={`M ${540 + (x - 540) * 0.35} 1500 L ${x} 1920`} stroke="#2A2630" strokeWidth={3} />)}
      {/* портал */}
      <rect x={150} y={300} width={780} height={1210} fill="#2E2C36" stroke={LINE} strokeWidth={6} />
      <rect x={190} y={340} width={700} height={1170} fill="url(#el-gap)" />
      {/* глаза в щели */}
      {gap > 0.15 && [[540, 760], [520, 1020], [570, 1180]].map(([ex, ey], i) => (
        <g key={i} opacity={Math.min(1, gap * 3) * (Math.sin(frame / 10 + i * 2) > 0.9 ? 0.1 : 1)}>
          <ellipse cx={ex - 16} cy={ey} rx={9} ry={5} fill="#E9FFE0" /><ellipse cx={ex + 16} cy={ey} rx={9} ry={5} fill="#E9FFE0" />
          <ellipse cx={ex} cy={ey} rx={60} ry={30} fill="#E9FFE0" opacity={0.08} />
        </g>
      ))}
      {/* створки */}
      {[-1, 1].map((sd) => (
        <g key={sd} transform={`translate(${sd * g / 2}, 0)`}>
          <rect x={sd < 0 ? 190 : 540} y={340} width={350} height={1170} fill="url(#el-door)" stroke={LINE} strokeWidth={4} />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M ${sd < 0 ? 200 : 550} ${400 + i * 160} l 330 ${10 - i * 3}`} stroke="#FFFFFF" strokeWidth={1.4} opacity={0.15} />)}
          <path d={`M ${sd < 0 ? 230 : 600} 360 L ${sd < 0 ? 300 : 670} 360 L ${sd < 0 ? 220 : 590} 1500 L ${sd < 0 ? 200 : 560} 1500 Z`} fill="#FFFFFF" opacity={0.12} />
        </g>
      ))}
      {/* кровавые отпечатки */}
      <g opacity={0.85} transform={`translate(${-g / 2}, 0)`}>
        <path d="M 330 880 q -14 -60 -4 -90 q 6 30 10 60 q 0 -70 14 -96 q 4 50 2 92 q 10 -60 26 -80 q 0 50 -10 96 q 16 -40 30 -46 q -6 40 -24 70 q -10 40 -30 40 q -14 -10 -14 -46 Z" fill="#7A0E16" />
        <path d="M 340 960 l -4 120 M 360 950 l 2 80" stroke="#7A0E16" strokeWidth={5} strokeLinecap="round" />
      </g>
      {/* руки */}
      {hands > 0 && [[-20, 640, -18, 0], [60, 900, 10, 1], [-30, 1150, -6, 2], [70, 1300, 16, 3]].map(([dx, hy, ang, sd], i) => {
        const k = Math.min(1, Math.max(0, hands * 4 - i));
        const fromL = i % 2 === 0;
        return k > 0 && <ZHand key={i} x={540 + dx * 0.2 + (fromL ? -1 : 1) * 40} y={hy} a={(fromL ? 180 + ang : ang) } s={0.8 + 0.45 * k} frame={frame} seed={sd} />;
      })}
      {/* табло + лампа */}
      <rect x={440} y={170} width={200} height={100} rx={10} fill="#0A0508" stroke="#3A3640" strokeWidth={6} />
      <text x={540} y={248} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={84} fill="#FF3B30" style={{ filter: "drop-shadow(0 0 12px #FF3B30)" }}>30</text>
      <circle cx={980} cy={180} r={260} fill="url(#el-red)" opacity={0.4 + 0.5 * pulse * (0.4 + red)} />
      <rect x={950} y={160} width={60} height={40} rx={8} fill="#FF3B30" opacity={0.6 + 0.4 * pulse} />
      <rect x={960} y={760} width={50} height={110} rx={8} fill="#2E2C36" stroke={LINE} strokeWidth={4} />
      <circle cx={985} cy={795} r={14} fill="#3A3640" stroke="#8A8E9A" strokeWidth={3} /><circle cx={985} cy={840} r={14} fill="#3A3640" stroke="#8A8E9A" strokeWidth={3} />
      {red > 0 && <rect width={1080} height={1920} fill="#FF1A10" opacity={0.18 * red * pulse} />}
    </SVG>
  );
};

/* Шахта снизу вверх из кабины: тросы, красные щели дверей, крик кольцами */
export const ShaftUp: React.FC<{ frame: number; dark: number; scream: number }> = ({ frame, dark, scream }) => (
  <SVG>
    <defs><radialGradient id="sh-top"><stop offset="0" stopColor="#8AA0D8" stopOpacity={0.5} /><stop offset="1" stopColor="#8AA0D8" stopOpacity={0} /></radialGradient></defs>
    <rect width={1080} height={1920} fill="#07060A" />
    {Array.from({ length: 14 }, (_, i) => {
      const k = Math.pow(0.82, i), w = 1300 * k, h = 2300 * k;
      return (
        <g key={i}>
          <rect x={540 - w / 2} y={960 - h / 2} width={w} height={h} fill="none" stroke="#2E2A36" strokeWidth={10 * k + 1} />
          <rect x={540 - w * 0.18} y={960 - h / 2 + 4} width={w * 0.36} height={6 * k + 1} fill="#FF3B30" opacity={(0.4 + 0.6 * Math.abs(Math.sin(frame / 8 + i))) * (1 - dark * 0.6)} />
        </g>
      );
    })}
    {[-1, 0, 1].map((c) => <path key={c} d={`M ${540 + c * 40} 1920 L ${540 + c * 4} 960`} stroke="#5A5E6A" strokeWidth={5} />)}
    <circle cx={540} cy={960} r={200} fill="url(#sh-top)" opacity={1 - dark} />
    {[-1, 1].map((sd) => <path key={sd} d={`M ${540 + sd * 650} -200 L ${540 + sd * 20} 960 M ${540 + sd * 650} 2120 L ${540 + sd * 20} 960`} stroke="#1A1820" strokeWidth={6} />)}
    {scream > 0 && [0, 1, 2, 3].map((i) => {
      const p = ((frame / 30 * 0.9 + i / 4) % 1);
      return <rect key={i} x={540 - 600 * (1 - p)} y={960 - 1060 * (1 - p)} width={1200 * (1 - p)} height={2120 * (1 - p)} fill="none" stroke="#FF5A4A" strokeWidth={14 * p + 2} opacity={p * 0.9 * scream} />;
    })}
    {dark > 0 && <rect width={1080} height={1920} fill="#000" opacity={dark * 0.5} />}
  </SVG>
);

/* Шкаф (для баррикады) */
const Wardrobe: React.FC<{ x: number; y: number; w: number; h: number; r: number }> = ({ x, y, w, h, r }) => (
  <g transform={`translate(${x}, ${y}) rotate(${r})`}>
    <rect x={-w / 2} y={-h} width={w} height={h} fill="#6A4026" stroke={LINE} strokeWidth={5} />
    <rect x={-w / 2} y={-h} width={w * 0.18} height={h} fill="#4A2A18" />
    <path d={`M 0 ${-h + 20} L 0 -20`} stroke={LINE} strokeWidth={4} />
    <rect x={-w / 2 + 20} y={-h + 20} width={w / 2 - 30} height={h - 40} fill="none" stroke="#4A2A18" strokeWidth={4} />
    <rect x={10} y={-h + 20} width={w / 2 - 30} height={h - 40} fill="none" stroke="#4A2A18" strokeWidth={4} />
    <circle cx={-12} cy={-h / 2} r={6} fill="#D8B060" /><circle cx={12} cy={-h / 2} r={6} fill="#D8B060" />
    <path d={`M ${w / 2 - 10} ${-h + 10} L ${w / 2 - 10} -10`} stroke="#FF9A4A" strokeWidth={4} opacity={0.5} />
  </g>
);

/* Лестничная клетка 28 этажа: ступени вниз, перила, табличка «28», зелёный «выход», шкафы */
export const Stairwell: React.FC<{ frame: number; wardrobes: number; shake?: number }> = ({ frame, wardrobes, shake = 0 }) => (
  <SVG>
    <defs>
      <linearGradient id="st-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A3A3A" /><stop offset="0.55" stopColor="#1A2424" /><stop offset="0.56" stopColor="#2A2A30" /><stop offset="1" stopColor="#101014" /></linearGradient>
      <radialGradient id="st-exit"><stop offset="0" stopColor="#3AFF8A" stopOpacity={0.55} /><stop offset="1" stopColor="#3AFF8A" stopOpacity={0} /></radialGradient>
      <radialGradient id="st-torch" cx="0.5" cy="0.6" r="0.6"><stop offset="0" stopColor="#FFF3D0" stopOpacity={0.35} /><stop offset="1" stopColor="#FFF3D0" stopOpacity={0} /></radialGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#st-wall)" />
    <text x={300} y={560} fontFamily="Inter Display" fontWeight={900} fontSize={260} fill="#C9C2B0" opacity={0.75} stroke={LINE} strokeWidth={4}>28</text>
    <rect x={720} y={300} width={220} height={90} rx={8} fill="#0E3A20" stroke="#3AFF8A" strokeWidth={4} />
    <text x={830} y={362} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={46} fill="#7AFFB0">ВЫХОД</text>
    <circle cx={830} cy={345} r={240} fill="url(#st-exit)" opacity={0.6 + 0.2 * Math.sin(frame / 5)} />
    {/* ступени вниз */}
    {Array.from({ length: 9 }, (_, i) => {
      const y = 1180 + i * 80, l = 120 + i * 30, r = 1000 - i * 10;
      return (<g key={i}>
        <path d={`M ${l} ${y} L ${r} ${y} L ${r} ${y + 22} L ${l} ${y + 22} Z`} fill="#6A6A70" stroke={LINE} strokeWidth={3} />
        <path d={`M ${l} ${y + 22} L ${r} ${y + 22} L ${r} ${y + 80} L ${l} ${y + 80} Z`} fill="#3A3A42" stroke={LINE} strokeWidth={3} />
      </g>);
    })}
    <path d="M 60 900 L 60 1920 M 60 1000 L 300 1920" stroke="#8A8E9A" strokeWidth={10} />
    {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M ${60 + i * 34} ${1000 + i * 130} l 0 -130`} stroke="#6A6E7A" strokeWidth={6} />)}
    <rect width={1080} height={1920} fill="url(#st-torch)" />
    {/* шкафы */}
    {wardrobes > 0 && (
      <g transform={`translate(${Math.sin(frame * 3) * shake * 10}, 0)`}>
        <Wardrobe x={380 - (1 - Math.min(1, wardrobes * 2)) * 500} y={1300} w={300} h={620} r={-4} />
        {wardrobes > 0.5 && <Wardrobe x={720 + (1 - Math.min(1, (wardrobes - 0.5) * 2)) * 500} y={1320} w={300} h={600} r={5} />}
      </g>
    )}
  </SVG>
);

/* Ванная: плитка, ванна, кран со струёй, уровень воды */
export const Bathroom: React.FC<{ frame: number; level: number }> = ({ frame, level }) => {
  const top = 1180, bot = 1420, wl = bot - (bot - top - 20) * level;
  return (
    <SVG>
      <defs>
        <linearGradient id="bt-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A2A36" /><stop offset="1" stopColor="#0A1218" /></linearGradient>
        <linearGradient id="bt-tub" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4F2EC" /><stop offset="1" stopColor="#9AA0A8" /></linearGradient>
        <linearGradient id="bt-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8FD0F0" stopOpacity={0.9} /><stop offset="1" stopColor="#2A6A9A" stopOpacity={0.95} /></linearGradient>
        <radialGradient id="bt-l" cx="0.3" cy="0.3" r="0.8"><stop offset="0" stopColor="#CFE8FF" stopOpacity={0.25} /><stop offset="1" stopColor="#CFE8FF" stopOpacity={0} /></radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#bt-wall)" />
      {Array.from({ length: 14 }, (_, r) => Array.from({ length: 8 }, (_, c) => (
        <rect key={`${r}-${c}`} x={c * 140 + (r % 2) * 0 + 4} y={r * 110 + 4} width={132} height={102} rx={6} fill="#2A4456" opacity={0.55 + 0.25 * random(`tl${r}${c}`)} />
      )))}
      <rect width={1080} height={1920} fill="url(#bt-l)" />
      {/* кран */}
      <rect x={760} y={880} width={40} height={140} fill="#B8C0CC" stroke={LINE} strokeWidth={4} />
      <path d="M 700 900 L 800 900 L 800 940 L 740 940 L 740 990 L 700 990 Z" fill="#D0D6E0" stroke={LINE} strokeWidth={4} />
      {level < 0.98 && <rect x={712} y={990} width={16} height={wl - 990} fill="#BFE6FF" opacity={0.75 + 0.2 * Math.sin(frame)} />}
      {/* ванна */}
      <path d={`M 100 ${top} L 980 ${top} Q 1000 ${top} 990 ${top + 40} L 950 1640 Q 940 1680 900 1680 L 180 1680 Q 140 1680 130 1640 L 90 ${top + 40} Q 80 ${top} 100 ${top} Z`} fill="url(#bt-tub)" stroke={LINE} strokeWidth={6} />
      <path d={`M 130 ${top + 20} L 950 ${top + 20} L 940 ${bot} L 140 ${bot} Z`} fill="#C8CCD2" stroke={LINE} strokeWidth={3} />
      <path d={`M 140 ${wl} L 940 ${wl} L 940 ${bot} L 140 ${bot} Z`} fill="url(#bt-water)" />
      <path d={`M 140 ${wl} ${Array.from({ length: 16 }, (_, i) => `Q ${165 + i * 50} ${wl - 6 * Math.sin(frame / 4 + i)} ${190 + i * 50} ${wl}`).join(" ")}`} fill="none" stroke="#E8F8FF" strokeWidth={4} opacity={0.8} />
      {level < 0.98 && [0, 1, 2].map((i) => { const p = ((frame / 20 + i / 3) % 1); return <ellipse key={i} cx={720} cy={wl} rx={20 + p * 140} ry={6 + p * 30} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={(1 - p) * 0.7} />; })}
      <path d="M 200 1300 L 240 1600" stroke="#FFFFFF" strokeWidth={10} opacity={0.3} strokeLinecap="round" />
    </SVG>
  );
};

/* Пролёт лестницы сверху вниз: перила-прямоугольники уходят в темноту, внизу красное зарево */
export const Well: React.FC<{ frame: number; rings: number; floors: number }> = ({ frame, rings, floors }) => (
  <SVG>
    <defs><radialGradient id="wl-red"><stop offset="0" stopColor="#FF3B20" stopOpacity={0.9} /><stop offset="0.4" stopColor="#8A1010" stopOpacity={0.4} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient></defs>
    <rect width={1080} height={1920} fill="#0A090D" />
    {Array.from({ length: 16 }, (_, i) => {
      const k = Math.pow(0.8, i), w = 1500 * k, h = 2400 * k, lit = i < floors;
      return (
        <g key={i}>
          <rect x={540 - w / 2} y={960 - h / 2} width={w} height={h} fill="none" stroke={i % 2 ? "#3A3640" : "#4A4652"} strokeWidth={30 * k + 2} />
          <rect x={540 - w / 2} y={960 - h / 2} width={w} height={h} fill="none" stroke="#8A8E9A" strokeWidth={5 * k + 1} />
          {Array.from({ length: 6 }, (_, j) => <rect key={j} x={540 - w / 2 + (j + 0.5) * w / 6} y={960 - h / 2 - 20 * k} width={4 * k + 1} height={40 * k} fill="#8A8E9A" />)}
          {lit && <circle cx={540 + w / 2 - 20 * k} cy={960 - h / 2 + 20 * k} r={10 * k + 2} fill="#FF5A3A" opacity={0.8} />}
        </g>
      );
    })}
    <circle cx={540} cy={960} r={260} fill="url(#wl-red)" opacity={0.7 + 0.2 * Math.sin(frame / 6)} />
    {rings > 0 && [0, 1, 2].map((i) => {
      const p = ((frame / 30 * 0.7 + i / 3) % 1), k = 1 - p;
      return <rect key={i} x={540 - 650 * k} y={960 - 1040 * k} width={1300 * k} height={2080 * k} fill="none" stroke="#FFD08A" strokeWidth={10 * k + 1} opacity={0.85 * k * rings} />;
    })}
  </SVG>
);

/* Башня снаружи снизу: окна тёмные, горит 5-й этаж, толпа с горящими глазами у подъезда */
export const TowerOutside: React.FC<{ frame: number; fire?: boolean; crowd?: number }> = ({ frame, fire = true, crowd = 1 }) => (
  <SVG>
    <Sky id="tw" frame={frame} moon={false} />
    <Skyline seed="twbg" base={1500} minH={200} maxH={600} color="#1E1528" win="#FFB36B" lit={0.08} scale={0.6} />
    <path d="M 300 1700 L 330 -40 L 750 -40 L 780 1700 Z" fill="#17121E" stroke={LINE} strokeWidth={5} />
    <path d="M 330 -40 L 420 -40 L 400 1700 L 300 1700 Z" fill="#0E0A14" />
    {Array.from({ length: 30 }, (_, r) => Array.from({ length: 6 }, (_, c) => {
      const y = -20 + r * 56, t = y / 1700, l = 330 - 30 * t, rr = 750 + 30 * t, w = (rr - l) / 6;
      const burning = fire && r >= 26 && r <= 27;
      return <rect key={`${r}-${c}`} x={l + c * w + w * 0.2} y={y} width={w * 0.6} height={30} fill={burning ? "#FFB347" : "#05040A"} opacity={burning ? 0.7 + 0.3 * Math.sin(frame / 3 + c) : 0.9} />;
    }))}
    {fire && <Fires id="twf" frame={frame} pts={[[440, 1480, 0.9], [640, 1470, 0.8]]} />}
    <rect x={0} y={1700} width={1080} height={220} fill="#0A080C" />
    {crowd > 0 && Array.from({ length: 34 }, (_, i) => {
      const x = 80 + (i * 29) % 920 + random(`cr${i}`) * 20, y = 1720 + (i % 4) * 46, s = 0.8 + (i % 4) * 0.12, sw = Math.sin(frame / 8 + i) * 4;
      return (
        <g key={i} transform={`translate(${x}, ${y}) scale(${s})`} opacity={crowd}>
          <path d={`M -22 120 L -18 30 Q -20 0 0 -6 Q 20 0 18 30 L 22 120 Z M -14 20 L ${-40 + sw} 50 M 14 20 L ${40 - sw} 46`} fill="#050307" stroke="#050307" strokeWidth={8} strokeLinecap="round" />
          <circle cx={sw * 0.3} cy={-22} r={16} fill="#050307" />
          <circle cx={-5 + sw * 0.3} cy={-24} r={2.6} fill="#E9FFE0" /><circle cx={5 + sw * 0.3} cy={-24} r={2.6} fill="#E9FFE0" />
        </g>
      );
    })}
  </SVG>
);

/* Крупно: предплечье Артура. unwrap 0 — бинт целый, 1 — снят; под ним следы зубов */
export const ArmClose: React.FC<{ frame: number; unwrap: number; bite: number; light?: number }> = ({ frame, unwrap, bite, light = 1 }) => (
  <SVG>
    <defs>
      <radialGradient id="ac-bg" cx="0.5" cy="0.45" r="0.7"><stop offset="0" stopColor="#3A2A30" /><stop offset="1" stopColor="#08060A" /></radialGradient>
      <linearGradient id="ac-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2D2BA" /><stop offset="0.55" stopColor="#E3B89C" /><stop offset="0.56" stopColor="#C69479" /><stop offset="1" stopColor="#A87A62" /></linearGradient>
      <clipPath id="ac-arm"><path d="M -100 760 L 1180 620 L 1180 1080 L -100 1220 Z" /></clipPath>
    </defs>
    <rect width={1080} height={1920} fill="url(#ac-bg)" />
    <path d="M -100 760 L 1180 620 L 1180 1080 L -100 1220 Z" fill="url(#ac-skin)" stroke={LINE} strokeWidth={6} />
    <g clipPath="url(#ac-arm)">
      <path d="M 200 820 q 80 30 160 10 q 60 -10 120 20 M 600 760 q 40 40 110 30" stroke="#6A5A8A" strokeWidth={3} fill="none" opacity={0.25 + 0.6 * bite} />
      {/* синяк + следы зубов */}
      <ellipse cx={560} cy={900} rx={220} ry={130} fill="#5A2A4A" opacity={0.55 * bite} />
      <ellipse cx={560} cy={900} rx={150} ry={90} fill="#7A2A3A" opacity={0.5 * bite} />
      {[-1, 1].map((sd) => Array.from({ length: 9 }, (_, i) => {
        const a = (-60 + i * 15) * Math.PI / 180, x = 560 + Math.sin(a) * 140, y = 900 + sd * (34 + Math.cos(a) * 46);
        return <g key={`${sd}${i}`} opacity={bite}><ellipse cx={x} cy={y} rx={11} ry={7} fill="#3A0408" transform={`rotate(${sd * a * 57} ${x} ${y})`} /><ellipse cx={x + 2} cy={y - 2} rx={4} ry={2.5} fill="#B03040" /></g>;
      }))}
      <path d="M 600 960 q 6 60 -4 120" stroke="#7A0E16" strokeWidth={10} strokeLinecap="round" opacity={bite} />
      {/* бинт: витки уезжают вправо по мере размотки */}
      {Array.from({ length: 9 }, (_, i) => {
        const off = Math.max(0, unwrap * 12 - (8 - i)) * 400;
        return (
          <g key={i} transform={`translate(${off}, ${-off * 0.12})`} opacity={off > 0 ? Math.max(0, 1 - off / 700) : 1}>
            <path d={`M ${300 + i * 60} 600 L ${380 + i * 60} 600 L ${340 + i * 60} 1300 L ${260 + i * 60} 1300 Z`} fill="#F2EEE4" stroke="#B9B2A2" strokeWidth={3} />
            <path d={`M ${300 + i * 60} 600 L ${320 + i * 60} 600 L ${280 + i * 60} 1300 L ${260 + i * 60} 1300 Z`} fill="#D9D2C2" />
            {i >= 3 && i <= 5 && <ellipse cx={330 + i * 60 - 10} cy={900} rx={34} ry={60} fill="#8A1A22" opacity={0.7} />}
          </g>
        );
      })}
    </g>
    <path d="M -100 760 L 1180 620" stroke="#FF9A4A" strokeWidth={6} opacity={0.6 * light} />
  </SVG>
);
