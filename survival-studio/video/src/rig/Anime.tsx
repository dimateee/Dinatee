import React from "react";

/*
 * Аниме-персонаж (бюст/по пояс), анфас. Lineart + cel-shading (2 тона), блики в глазах, «кольцо» бликов на волосах,
 * контровой свет (rim) с одной стороны. Координаты: центр головы (0,0), низ кадра бюста y≈430.
 * LESSONS Б33: 2D, но новый проработанный стиль персонажей.
 */
export type AnimeLook = {
  skin: string; skinShade: string; hair: string; hairShade: string; hairHi: string; iris: string; irisDark: string;
  hairStyle: "spiky" | "swept" | "kid"; outfit: "hoodie" | "jacket" | "tshirt"; cloth: string; clothShade: string; cloth2?: string;
  age: "teen" | "kid" | "adult"; zombie?: boolean;
};
export type Expr = "neutral" | "fear" | "shock" | "determined" | "sad" | "smile" | "sleep" | "pain" | "zombie" | "blank";

export const A_ME: AnimeLook = { skin: "#F6D9C4", skinShade: "#D9A792", hair: "#2B2A3A", hairShade: "#17161F", hairHi: "#7A84B8", iris: "#6FA8DC", irisDark: "#1D3A66",
  hairStyle: "spiky", outfit: "hoodie", cloth: "#3E4A5E", clothShade: "#262E3D", cloth2: "#C9D2E0", age: "teen" };
export const A_MISHA: AnimeLook = { skin: "#F8DCC8", skinShade: "#DDAA94", hair: "#7A4A2A", hairShade: "#4E2C16", hairHi: "#E0A46E", iris: "#8BC97A", irisDark: "#2C5A22",
  hairStyle: "kid", outfit: "tshirt", cloth: "#D9534F", clothShade: "#A23431", cloth2: "#F3E3C0", age: "kid" };
export const A_ARTUR: AnimeLook = { skin: "#EBC8AE", skinShade: "#C69479", hair: "#4A3B33", hairShade: "#2A211C", hairHi: "#9C8676", iris: "#9C7A4A", irisDark: "#3D2A12",
  hairStyle: "swept", outfit: "jacket", cloth: "#5B6B4A", clothShade: "#3A4630", cloth2: "#D8D2C4", age: "adult" };
export const A_ZOMBIE: AnimeLook = { skin: "#A9B3A2", skinShade: "#717D70", hair: "#3A3A36", hairShade: "#1E1E1B", hairHi: "#6E6E66", iris: "#D9E0D6", irisDark: "#9AA59A",
  hairStyle: "swept", outfit: "jacket", cloth: "#4A4440", clothShade: "#2C2825", cloth2: "#8A7E70", age: "adult", zombie: true };

const LINE = "#24161A";
const W = 3.6;

/* Плавный «шипастый» контур через Q-кривые, контрольные точки выпячены от центра */
const spikePath = (pts: [number, number][], cx = 0, cy = -60, bulge = 0.12) => {
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const qx = mx + (mx - cx) * bulge, qy = my + (my - cy) * bulge;
    d += ` Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x1} ${y1}`;
  }
  return d + " Z";
};
/* Прядь чёлки: от корня (шириной w) к острому кончику, слегка изогнута */
const lock = (rx: number, ry: number, tx: number, ty: number, w: number, curl = 0) => {
  const l = rx - w / 2, r = rx + w / 2, my = ry * 0.45 + ty * 0.55;
  return `M ${l} ${ry} Q ${l * 0.62 + tx * 0.38 - curl} ${my} ${tx} ${ty} Q ${r * 0.62 + tx * 0.38 + curl} ${my} ${r} ${ry} Z`;
};

type HairDef = { back: [number, number][]; locks: [number, number, number, number, number, number][]; ahoge?: boolean };
const HAIR: Record<AnimeLook["hairStyle"], HairDef> = {
  spiky: {
    back: [[-104, 70], [-122, 10], [-146, -40], [-118, -66], [-140, -118], [-96, -128], [-92, -178], [-46, -160], [-14, -204], [22, -166], [66, -190],
      [76, -148], [128, -150], [108, -108], [142, -70], [116, -50], [128, 8], [104, 70]],
    locks: [[-96, -95, -108, 96, 34, 6], [-80, -110, -66, 12, 40, 4], [-48, -122, -40, 30, 42, -4], [-14, -128, 2, 6, 40, 3], [18, -126, 28, 34, 40, -3],
      [50, -118, 62, 4, 40, 4], [82, -104, 76, 24, 36, -4], [98, -90, 110, 96, 30, -6]],
  },
  swept: {
    back: [[-102, 40], [-114, -20], [-120, -80], [-96, -132], [-50, -162], [0, -170], [52, -164], [96, -138], [118, -88], [116, -20], [102, 40]],
    locks: [[-96, -96, -102, 30, 30, 4], [-70, -118, -84, -20, 40, 6], [-36, -132, -64, -40, 44, 8], [0, -138, -30, -50, 46, 8], [36, -136, 10, -56, 46, 6],
      [70, -122, 60, -40, 44, 4], [96, -100, 104, 20, 32, -4]],
  },
  kid: {
    back: [[-104, 40], [-120, -10], [-130, -60], [-112, -110], [-74, -150], [-30, -168], [10, -172], [50, -166], [92, -140], [124, -96], [130, -40], [118, 10], [104, 40]],
    locks: [[-98, -90, -104, 50, 32, 4], [-72, -112, -70, -6, 40, 4], [-40, -126, -34, 10, 40, -3], [-8, -130, 0, -4, 38, 3], [24, -128, 30, 12, 40, -3],
      [56, -118, 66, -6, 40, 4], [88, -100, 102, 46, 32, -4]],
    ahoge: true,
  },
};

const EXPR: Record<Expr, { iris: number; brow: number; mouth: "line" | "smile" | "frown" | "open" | "o" | "grit" | "zombie"; lid: number; closed?: boolean }> = {
  neutral: { iris: 1, brow: 0, mouth: "line", lid: 0 },
  fear: { iris: 0.72, brow: 1, mouth: "open", lid: 0 },
  shock: { iris: 0.55, brow: 1.2, mouth: "o", lid: 0 },
  determined: { iris: 0.95, brow: -1, mouth: "frown", lid: 0.22 },
  sad: { iris: 1, brow: 0.8, mouth: "frown", lid: 0.15 },
  smile: { iris: 1, brow: 0.2, mouth: "smile", lid: 0.1 },
  sleep: { iris: 1, brow: 0.3, mouth: "line", lid: 0, closed: true },
  pain: { iris: 0.9, brow: 1, mouth: "grit", lid: 0.3 },
  zombie: { iris: 1, brow: -0.6, mouth: "zombie", lid: 0.05 },
  blank: { iris: 1, brow: 0, mouth: "line", lid: 0.35 },
};

type Props = {
  id: string; x: number; y: number; s?: number; look: AnimeLook; expr?: Expr; talk?: number; blink?: number;
  lookX?: number; lookY?: number; tilt?: number; rim?: string; light?: 1 | -1; sweat?: boolean; blush?: boolean; tear?: boolean;
  bandage?: boolean; body?: boolean; glowEyes?: boolean; flip?: boolean;
};

export const AnimeChar: React.FC<Props> = ({ id, x, y, s = 1, look, expr = "neutral", talk = 0, blink = 0, lookX = 0, lookY = 0, tilt = 0,
  rim = "#FF9A4A", light = 1, sweat, blush, tear, bandage, body = true, glowEyes, flip }) => {
  const E = EXPR[look.zombie && expr === "neutral" ? "zombie" : expr];
  const age = look.age;
  const J = age === "kid" ? 118 : age === "adult" ? 146 : 134; // подбородок
  const CW = age === "kid" ? 98 : age === "adult" ? 90 : 93;
  const face = `M ${-CW - 3} -70 C ${-CW - 5} 0 ${-CW + 2} 40 ${-CW + 26} 82 C ${-CW + 50} 112 -18 ${J - 6} 0 ${J} C 18 ${J - 6} ${CW - 50} 112 ${CW - 26} 82 C ${CW - 2} 40 ${CW + 5} 0 ${CW + 3} -70 C ${CW + 3} -150 ${-CW - 3} -150 ${-CW - 3} -70 Z`;
  const hair = HAIR[look.hairStyle];
  const ex = age === "kid" ? 46 : age === "adult" ? 41 : 43, ey = age === "kid" ? 26 : age === "adult" ? 10 : 16;
  const ew = age === "kid" ? 64 : age === "adult" ? 50 : 58, eh = (age === "kid" ? 74 : age === "adult" ? 44 : 62) * (1 - E.lid * 0.5);
  const closed = E.closed || blink > 0.55;
  const L = (n: string) => `${id}-${n}`;
  const shoulder = age === "kid" ? 150 : age === "adult" ? 190 : 175;
  const neckW = age === "kid" ? 28 : age === "adult" ? 36 : 31;

  const Eye: React.FC<{ sx: number }> = ({ sx }) => {
    const w = ew, h = eh;
    const sclera = `M ${-w / 2} 0 C ${-w * 0.3} ${-h * 0.52} ${w * 0.25} ${-h * 0.54} ${w / 2 + 2} ${-h * 0.08} C ${w / 2} ${h * 0.35} ${w * 0.2} ${h * 0.5} 0 ${h * 0.5} C ${-w * 0.3} ${h * 0.5} ${-w / 2} ${h * 0.3} ${-w / 2} 0 Z`;
    const lash = `M ${-w / 2 - 3} ${-h * 0.02} C ${-w * 0.3} ${-h * 0.62} ${w * 0.26} ${-h * 0.66} ${w / 2 + 9} ${-h * 0.16} L ${w / 2 + 15} ${-h * 0.03} L ${w / 2 + 2} ${-h * 0.02} C ${w * 0.22} ${-h * 0.46} ${-w * 0.28} ${-h * 0.44} ${-w / 2 + 3} ${h * 0.04} Z`;
    const ir = E.iris, irx = w * 0.34 * ir, iry = h * 0.44 * (0.85 + 0.15 * ir);
    const icx = lookX * w * 0.13 * sx, icy = h * 0.06 + lookY * h * 0.1;
    const z = !!look.zombie;
    return (
      <g transform={`translate(${sx * ex}, ${ey}) scale(${sx}, 1)`}>
        {closed ? (
          <>
            <path d={`M ${-w / 2} ${-h * 0.05} Q 0 ${h * 0.28} ${w / 2 + 4} ${-h * 0.12}`} fill="none" stroke={LINE} strokeWidth={5} strokeLinecap="round" />
            <path d={`M ${w / 2 + 4} ${-h * 0.12} l 9 -4`} stroke={LINE} strokeWidth={4} strokeLinecap="round" />
          </>
        ) : (
          <>
            <clipPath id={L(`sc${sx}`)}><path d={sclera} /></clipPath>
            <path d={sclera} fill={z ? "#D6DDD0" : "#FFFBF7"} />
            <g clipPath={`url(#${L(`sc${sx}`)})`}>
              {!z && (<>
                <ellipse cx={icx} cy={icy} rx={irx} ry={iry} fill={`url(#${L("iris")})`} stroke={look.irisDark} strokeWidth={2} />
                <ellipse cx={icx} cy={icy + iry * 0.08} rx={irx * 0.42} ry={iry * 0.46} fill={look.irisDark} />
                <ellipse cx={icx} cy={icy + iry * 0.55} rx={irx * 0.7} ry={iry * 0.28} fill="#FFFFFF" opacity={0.22} />
                <ellipse cx={icx - irx * 0.38} cy={icy - iry * 0.4} rx={w * 0.1} ry={w * 0.12} fill="#FFFFFF" />
                <circle cx={icx + irx * 0.4} cy={icy + iry * 0.38} r={w * 0.045} fill="#FFFFFF" opacity={0.9} />
              </>)}
              {z && (<>
                <ellipse cx={icx} cy={icy} rx={irx} ry={iry} fill="#E9EEE6" stroke="#AAB5AA" strokeWidth={1.5} opacity={0.9} />
                <ellipse cx={icx} cy={icy} rx={irx * 0.35} ry={iry * 0.35} fill="#C9D2C6" />
                {[0, 1, 2].map((i) => <path key={i} d={`M ${-w / 2} ${h * (0.05 + i * 0.12)} q ${w * 0.12} ${-h * 0.05} ${w * 0.2} ${h * 0.02} t ${w * 0.1} ${-h * 0.04}`} stroke="#B3263A" strokeWidth={1.4} fill="none" opacity={0.8} />)}
              </>)}
              <path d={`M ${-w / 2 - 4} ${-h * 0.6} L ${w / 2 + 6} ${-h * 0.6} L ${w / 2 + 6} ${-h * 0.05} C ${w * 0.2} ${-h * 0.32} ${-w * 0.3} ${-h * 0.3} ${-w / 2 - 4} ${h * 0.1} Z`}
                fill="#6B4A5A" opacity={0.22} />
              {glowEyes && <ellipse cx={icx} cy={icy} rx={irx * 1.2} ry={iry * 1.2} fill="#F2FFF0" opacity={0.6} />}
            </g>
            <path d={lash} fill={LINE} />
            <path d={`M ${w * 0.02} ${h * 0.49} Q ${w * 0.3} ${h * 0.46} ${w * 0.46} ${h * 0.24}`} fill="none" stroke={LINE} strokeWidth={2.4} strokeLinecap="round" />
            {E.lid > 0.12 && <path d={`M ${-w / 2} ${-h * 0.32} Q 0 ${-h * 0.7} ${w / 2 + 4} ${-h * 0.4}`} fill="none" stroke={LINE} strokeWidth={1.6} opacity={0.6} />}
          </>
        )}
        {/* бровь: brow>0 — внутренний край вверх (страх/грусть), <0 — вниз (решимость/злость) */}
        <path d={`M ${-w * 0.48} ${-h * 0.98 - E.brow * 16} Q ${w * 0.05} ${-h * 1.12 - E.brow * 6} ${w * 0.52} ${-h * 0.9 + E.brow * 2}`}
          fill="none" stroke={look.hairShade} strokeWidth={age === "adult" ? 6 : 4.5} strokeLinecap="round" />
        {look.zombie && <ellipse cx={0} cy={h * 0.62} rx={w * 0.5} ry={h * 0.18} fill="#4A2E44" opacity={0.45} />}
      </g>
    );
  };

  const my = J * 0.7;
  const mouth = () => {
    const m = E.mouth;
    if (talk > 0.05 && (m === "line" || m === "frown" || m === "smile" || m === "open")) {
      const o = 6 + 16 * talk + (m === "open" ? 6 : 0);
      return (<g>
        <path d={`M -15 ${my} Q 0 ${my - 3} 15 ${my} Q 0 ${my + o * 1.5} -15 ${my} Z`} fill="#5A1E26" stroke={LINE} strokeWidth={2.4} strokeLinejoin="round" />
        <path d={`M -9 ${my + o * 0.9} Q 0 ${my + o * 0.5} 9 ${my + o * 0.9} Q 0 ${my + o * 1.3} -9 ${my + o * 0.9} Z`} fill="#D96A72" />
      </g>);
    }
    switch (m) {
      case "smile": return <path d={`M -16 ${my} Q 0 ${my + 10} 16 ${my - 2}`} fill="none" stroke={LINE} strokeWidth={3} strokeLinecap="round" />;
      case "frown": return <path d={`M -13 ${my + 3} Q 0 ${my - 3} 13 ${my + 3}`} fill="none" stroke={LINE} strokeWidth={3} strokeLinecap="round" />;
      case "open": return <path d={`M -14 ${my} Q 0 ${my - 4} 14 ${my} Q 0 ${my + 22} -14 ${my} Z`} fill="#5A1E26" stroke={LINE} strokeWidth={2.4} />;
      case "o": return <ellipse cx={0} cy={my + 6} rx={9} ry={13} fill="#5A1E26" stroke={LINE} strokeWidth={2.4} />;
      case "grit": return (<g><path d={`M -18 ${my} L 18 ${my} L 15 ${my + 10} L -15 ${my + 10} Z`} fill="#F4F0EA" stroke={LINE} strokeWidth={2.4} />
        <path d={`M -16 ${my + 5} L 16 ${my + 5}`} stroke={LINE} strokeWidth={1.4} /></g>);
      case "zombie": return (<g>
        <path d={`M -22 ${my - 2} Q 0 ${my - 8} 22 ${my - 2} Q 4 ${my + 30 + talk * 10} -22 ${my - 2} Z`} fill="#2A0A0E" stroke={LINE} strokeWidth={2.4} />
        {[-16, -9, -2, 5, 12].map((tx, i) => <path key={i} d={`M ${tx} ${my - 4} l 3 ${7 + (i % 2) * 3} l 3 ${-7 - (i % 2) * 3} Z`} fill="#D8D0B8" />)}
        <path d={`M 8 ${my + 14} q 2 14 -1 26 q 4 -4 5 -2 q -1 -12 -4 -24`} fill="#7A0E16" />
      </g>);
      default: return <path d={`M -11 ${my} Q 0 ${my + 2.5} 11 ${my}`} fill="none" stroke={LINE} strokeWidth={3} strokeLinecap="round" />;
    }
  };

  const shadeSide = -light;
  return (
    <g transform={`translate(${x}, ${y}) scale(${flip ? -s : s}, ${s})`}>
      <defs>
        <linearGradient id={L("iris")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={look.irisDark} /><stop offset="0.55" stopColor={look.iris} /><stop offset="1" stopColor="#FFFFFF" stopOpacity={0.9} /></linearGradient>
        <linearGradient id={L("hairg")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={look.hair} /><stop offset="1" stopColor={look.hairShade} /></linearGradient>
        <linearGradient id={L("rimg")} x1={light > 0 ? "0" : "1"} y1="0" x2={light > 0 ? "1" : "0"} y2="0">
          <stop offset="0.55" stopColor="#000" /><stop offset="0.8" stopColor="#FFF" /></linearGradient>
        <mask id={L("rim")} maskUnits="userSpaceOnUse" x={-300} y={-300} width={600} height={800}><rect x={-300} y={-300} width={600} height={800} fill={`url(#${L("rimg")})`} /></mask>
        <clipPath id={L("face")}><path d={face} /></clipPath>
        <clipPath id={L("body")}><path d={`M ${-neckW - 14} 168 C ${-shoulder * 0.62} 182 ${-shoulder * 0.95} 205 ${-shoulder} 262 L ${-shoulder - 40} 1000 L ${shoulder + 40} 1000 L ${shoulder} 262 C ${shoulder * 0.95} 205 ${shoulder * 0.62} 182 ${neckW + 14} 168 Z`} /></clipPath>
      </defs>

      {/* задние волосы */}
      <g transform={`rotate(${tilt}, 0, 120)`}>
        <path d={spikePath(hair.back)} fill={look.hairShade} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
      </g>

      {/* тело */}
      {body && (
        <g>
          <path d={`M ${-neckW} 70 L ${-neckW} 200 L ${neckW} 200 L ${neckW} 70 Z`} fill={look.skin} stroke={LINE} strokeWidth={W} />
          <path d={`M ${-neckW} 96 Q 0 ${J + 30} ${neckW} 96 L ${neckW} 160 Q 0 175 ${-neckW} 150 Z`} fill={look.skinShade} />
          <g>
            <path d={`M ${-neckW - 14} 168 C ${-shoulder * 0.62} 182 ${-shoulder * 0.95} 205 ${-shoulder} 262 L ${-shoulder - 40} 1000 L ${shoulder + 40} 1000 L ${shoulder} 262 C ${shoulder * 0.95} 205 ${shoulder * 0.62} 182 ${neckW + 14} 168 Z`}
              fill={look.cloth} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
            <g clipPath={`url(#${L("body")})`}>
              <path d={`M ${shadeSide * 400} 140 L ${shadeSide * 40} 140 C ${shadeSide * 70} 260 ${shadeSide * 20} 360 ${shadeSide * 60} 470 L ${shadeSide * 400} 470 Z`} fill={look.clothShade} />
              {look.outfit === "hoodie" && (<>
                <path d={`M ${-neckW - 40} 172 C ${-neckW - 30} 230 ${neckW + 30} 230 ${neckW + 40} 172`} fill="none" stroke={LINE} strokeWidth={W} />
                <path d={`M ${-neckW - 40} 172 C ${-neckW - 30} 230 ${neckW + 30} 230 ${neckW + 40} 172 L ${neckW + 26} 168 C ${neckW} 200 ${-neckW} 200 ${-neckW - 26} 168 Z`} fill={look.clothShade} />
                <path d="M -16 214 L -20 300" stroke={look.cloth2} strokeWidth={5} strokeLinecap="round" /><path d="M 16 214 L 22 296" stroke={look.cloth2} strokeWidth={5} strokeLinecap="round" />
                <path d={`M -90 380 Q 0 360 90 380 L 96 460 L -96 460 Z`} fill="none" stroke={LINE} strokeWidth={2.5} opacity={0.7} />
                <path d="M -120 300 q 20 30 10 70 M 118 290 q -14 40 -6 80" fill="none" stroke={LINE} strokeWidth={2} opacity={0.5} />
              </>)}
              {look.outfit === "jacket" && (<>
                <path d={`M ${-neckW - 6} 168 L -30 300 L 0 460 L 30 300 L ${neckW + 6} 168`} fill={look.cloth2} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
                <path d={`M ${-neckW - 10} 166 L -70 250 L -40 262 L -22 210 Z M ${neckW + 10} 166 L 70 250 L 40 262 L 22 210 Z`} fill={look.clothShade} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
                <path d="M 34 300 L 34 460" stroke={LINE} strokeWidth={2} strokeDasharray="5 4" opacity={0.7} />
                <path d="M -130 320 q 14 40 4 90 M 126 330 q -10 30 -2 80" fill="none" stroke={LINE} strokeWidth={2} opacity={0.5} />
              </>)}
              {look.outfit === "tshirt" && (<>
                <path d={`M ${-neckW - 8} 170 Q 0 ${210} ${neckW + 8} 170`} fill="none" stroke={look.clothShade} strokeWidth={10} />
                <path d={`M -60 300 L 60 300 L 54 360 L -54 360 Z`} fill={look.cloth2} opacity={0.9} />
                <path d="M -40 322 L 40 322 M -30 340 L 30 340" stroke={look.clothShade} strokeWidth={5} />
              </>)}
              {look.zombie && (<>
                <path d="M -150 300 l 30 20 l -10 30 l 25 10" fill="none" stroke={LINE} strokeWidth={2.5} />
                <path d="M 60 240 q 20 40 4 90 q 10 -30 30 -20 q -6 -40 -34 -70 Z" fill="#6A0E16" opacity={0.85} />
                <path d="M -80 400 q 30 -10 50 10 l -10 30 l -50 -4 Z" fill="#6A0E16" opacity={0.7} />
              </>)}
            </g>
            <path d={`M ${-neckW - 14} 168 C ${-shoulder * 0.62} 182 ${-shoulder * 0.95} 205 ${-shoulder} 262 L ${-shoulder - 40} 1000 L ${shoulder + 40} 1000 L ${shoulder} 262 C ${shoulder * 0.95} 205 ${shoulder * 0.62} 182 ${neckW + 14} 168`}
              fill="none" stroke={rim} strokeWidth={7} mask={`url(#${L("rim")})`} transform={`translate(${-light * 3}, 0)`} opacity={0.9} />
          </g>
          {bandage && (
            <g>
              <path d="M -200 470 L -40 360 Q -20 350 -8 366 L 6 384 Q 10 400 -6 410 L -150 500 Z" fill={look.skin} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
              <path d="M -170 455 L -60 378 L -30 420 L -140 496 Z" fill="#F2EEE4" stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
              {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M ${-160 + i * 24} ${448 - i * 16} l 28 42`} stroke="#C9C1B0" strokeWidth={2.4} />)}
              <ellipse cx={-92} cy={426} rx={18} ry={11} fill="#9C1622" opacity={0.85} transform="rotate(-34 -92 426)" />
              <ellipse cx={-96} cy={430} rx={8} ry={5} fill="#5E0A10" transform="rotate(-34 -96 430)" />
            </g>
          )}
        </g>
      )}

      {/* голова */}
      <g transform={`rotate(${tilt}, 0, 120)`}>
        <path d={`M ${-CW - 2} -5 q -18 -6 -16 18 q 2 22 18 26 Z M ${CW + 2} -5 q 18 -6 16 18 q -2 22 -18 26 Z`} fill={look.skin} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
        <path d={face} fill={look.skin} />
        <g clipPath={`url(#${L("face")})`}>
          <path d={`M ${shadeSide * 160} -200 L ${shadeSide * 42} -200 C ${shadeSide * 60} -60 ${shadeSide * 74} 40 ${shadeSide * 14} 170 L ${shadeSide * 160} 170 Z`} fill={look.skinShade} opacity={0.85} />
          {/* тень от чёлки */}
          <path d={`M -140 -200 L 140 -200 L 140 -20 ${[...hair.locks].reverse().map(([, , tx, ty]) => `L ${tx} ${ty + 16}`).join(" ")} L -140 -20 Z`} fill={look.skinShade} opacity={0.75} />
          {(blush || age === "kid") && [-1, 1].map((sx) => (
            <g key={sx} transform={`translate(${sx * (ex + 6)}, ${ey + eh * 0.72})`}>
              <ellipse rx={22} ry={9} fill="#F08A8A" opacity={blush ? 0.55 : 0.28} />
              {[0, 1, 2].map((i) => <path key={i} d={`M ${-10 + i * 8} 4 l 5 -8`} stroke="#D95F67" strokeWidth={1.8} opacity={blush ? 0.9 : 0.5} />)}
            </g>
          ))}
          {look.zombie && (<>
            <path d="M -86 40 q 14 6 18 22 q 6 -12 16 -10 M -70 62 q -4 14 6 26" fill="none" stroke="#5E3A5C" strokeWidth={2} opacity={0.8} />
            <path d="M 70 -10 q -10 12 -6 28 q 10 -4 18 4 M 64 18 q -8 10 -2 22" fill="none" stroke="#5E3A5C" strokeWidth={2} opacity={0.8} />
            <path d="M 30 100 q 10 20 6 44 q 6 -6 10 -2 q 0 -20 -8 -42 Z" fill="#7A0E16" opacity={0.9} />
          </>)}
        </g>
        <path d={face} fill="none" stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
        <path d={face} fill="none" stroke={rim} strokeWidth={6} mask={`url(#${L("rim")})`} transform={`translate(${-light * 3}, 0)`} opacity={0.95} />
        <Eye sx={-1} /><Eye sx={1} />
        <path d={`M ${3 * light} ${ey + eh * 0.75 + 6} l ${4 * light} 14 l ${-6 * light} 2`} fill="none" stroke={LINE} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />
        {mouth()}
        {tear && <path d={`M ${-ex + 10} ${ey + eh * 0.5} q -6 20 -2 36 q 6 4 8 -4 q 0 -14 -6 -32`} fill="#BFE3FF" opacity={0.85} />}

        {/* чёлка и шапка волос */}
        <path d={`M ${-CW - 12} -40 C ${-CW - 22} -150 ${CW + 22} -150 ${CW + 12} -40 L ${CW} -96 C ${CW - 20} -128 ${-CW + 20} -128 ${-CW} -96 Z`} fill={`url(#${L("hairg")})`} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
        {hair.locks.map(([rx, ry, tx, ty, w, c], i) => (
          <g key={i}>
            <path d={lock(rx, ry, tx, ty, w, c)} fill={`url(#${L("hairg")})`} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />
            <path d={lock(rx + w * 0.22 * shadeSide, ry + 14, tx, ty, w * 0.36, c * 0.5)} fill={look.hairShade} opacity={0.6} />
          </g>
        ))}
        <path d={`M ${-CW - 12} -40 C ${-CW - 22} -150 ${CW + 22} -150 ${CW + 12} -40`} fill="none" stroke={look.hair} strokeWidth={14} opacity={0.0} />
        {/* «кольцо» блика */}
        {Array.from({ length: 9 }, (_, i) => {
          const a = -2.55 + i * 0.13, cx = Math.cos(a) * 92, cy = -88 + Math.sin(a) * 40;
          return <path key={i} d={`M ${cx - 5} ${cy + 2} L ${cx} ${cy - 8} L ${cx + 5} ${cy + 2} L ${cx} ${cy + 12} Z`} fill={look.hairHi} opacity={0.7} />;
        })}
        <path d={spikePath(hair.back)} fill="none" stroke={rim} strokeWidth={7} mask={`url(#${L("rim")})`} transform={`translate(${-light * 3}, 0)`} opacity={0.9} />
        {hair.ahoge && <path d="M 6 -160 C 20 -220 60 -220 50 -190 C 44 -205 24 -200 18 -160 Z" fill={look.hair} stroke={LINE} strokeWidth={W} strokeLinejoin="round" />}
        {sweat && (<g>
          <path d={`M ${CW - 6} -40 q -12 22 -6 34 q 10 6 14 -4 q 2 -12 -8 -30 Z`} fill="#CDEBFF" stroke="#6FA8DC" strokeWidth={2} />
          <path d={`M ${CW - 2} -26 q -2 6 0 10`} stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" />
        </g>)}
      </g>
    </g>
  );
};

/* Плашка-представление героя в стиле аниме-опенинга */
export const NameCard: React.FC<{ k: number; name: string; sub: string; color: string; y?: number; side?: 1 | -1 }> = ({ k, name, sub, color, y = 1240, side = 1 }) => {
  const e = Math.min(1, Math.max(0, k)), q = 1 - Math.pow(1 - e, 3);
  const x = side > 0 ? 60 : 1080 - 60 - 620;
  return (
    <g transform={`translate(${x + (1 - q) * 300 * side * -1}, ${y})`} opacity={q}>
      <path d="M 0 0 L 640 -30 L 620 90 L -20 110 Z" fill={color} opacity={0.92} />
      <path d="M 10 118 L 600 96 L 596 112 L 6 134 Z" fill="#FFFFFF" opacity={0.85} />
      <text x={30} y={66} fontFamily="Inter Display" fontWeight={900} fontSize={84} fill="#FFFFFF" style={{ letterSpacing: 2 }} transform="rotate(-2.6)">{name}</text>
      <text x={34} y={170} fontFamily="JetBrains Mono" fontWeight={700} fontSize={30} fill="#FFFFFF" transform="rotate(-2.6)">{sub}</text>
    </g>
  );
};
