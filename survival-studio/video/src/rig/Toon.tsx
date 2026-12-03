import React from "react";

/*
 * Мультяшный детальный персонаж (НЕ аниме, LESSONS Б34): крупная голова (~0.4 роста), толстая обводка, объём градиентами,
 * блики, выразительные глаза/брови/рот. Анфас, ноги в (0,0), рост ~430. Используется в серии «Без компаса».
 */
export type ToonLook = {
  skin: string; skinShade: string; hair: string; hairShade: string; hairStyle: "curly" | "spiky" | "bowl" | "side" | "buzz" | "long";
  eyes: string; outfit: "moscow" | "blue" | "tee" | "coach" | "hoodie" | "jersey"; tee?: string; pants: string; shoes: string; stubble?: boolean; freckles?: boolean;
  helmet?: string; cap?: boolean; glasses?: boolean;
  backCap?: string; bag?: string; thin?: number; num?: string;
};
export type ToonExpr = "neutral" | "smile" | "grin" | "smug" | "panic" | "shock" | "angry" | "tired" | "proud" | "tongue" | "facepalm";
export type Arm = { sh: number; el: number };
export type Leg = { hip: number; knee: number; lift?: number };
export type ToonPose = { lean?: number; head?: number; armL: Arm; armR: Arm; legL: Leg; legR: Leg; bob?: number };
export type Prop = "none" | "map" | "compass" | "cup" | "rope" | "finger" | "doshik" | "kvass" | "carabiner";

export const STAND: ToonPose = { armL: { sh: 8, el: 6 }, armR: { sh: 8, el: 6 }, legL: { hip: 4, knee: 0 }, legR: { hip: 4, knee: 0 } };
export const runPose = (frame: number, speed = 1, lean = 6): ToonPose => {
  const p = Math.sin(frame * 0.45 * speed), q = Math.cos(frame * 0.45 * speed);
  return {
    lean, bob: Math.abs(q) * 10, head: p * 3,
    armL: { sh: 20 + p * 22, el: 70 + p * 30 }, armR: { sh: 20 - p * 22, el: 70 - p * 30 },
    legL: { hip: 6, knee: Math.max(0, p) * 70, lift: Math.max(0, p) * 0.45 }, legR: { hip: 6, knee: Math.max(0, -p) * 70, lift: Math.max(0, -p) * 0.45 },
  };
};

export const T_SHTURMAN: ToonLook = { skin: "#F7D2BC", skinShade: "#E2A88E", hair: "#C9A46A", hairShade: "#8E6A3A", hairStyle: "curly", eyes: "#5C7A3A",
  outfit: "moscow", pants: "#2A2A33", shoes: "#F2F2F2", freckles: true };
export const T_RYZHIY: ToonLook = { skin: "#F5D6C6", skinShade: "#DFA894", hair: "#B8322A", hairShade: "#7A1C18", hairStyle: "spiky", eyes: "#4A7FB0",
  outfit: "blue", pants: "#D42A2A", shoes: "#E8503A" };
export const T_MALOY: ToonLook = { skin: "#F8D9C4", skinShade: "#E3AE92", hair: "#A87A4A", hairShade: "#6E4C28", hairStyle: "bowl", eyes: "#6A8A9A",
  outfit: "moscow", pants: "#1E1E26", shoes: "#F2F2F2" };
export const T_ME: ToonLook = { skin: "#F4CDB4", skinShade: "#DDA286", hair: "#9A7556", hairShade: "#6A4A32", hairStyle: "side", eyes: "#6A5A3A",
  outfit: "tee", tee: "#F4A6C0", pants: "#2E3A55", shoes: "#2A2A2A", freckles: true };
export const T_COACH: ToonLook = { skin: "#E8BFA0", skinShade: "#C99478", hair: "#5A4636", hairShade: "#3A2C20", hairStyle: "buzz", eyes: "#4A3A2A",
  outfit: "coach", pants: "#1A1A20", shoes: "#3A3A44", stubble: true };
// «Без компаса» с2 — подростковый состав
export const T_EGOR: ToonLook = { skin: "#F8D9C4", skinShade: "#E3AE92", hair: "#B08A5A", hairShade: "#755430", hairStyle: "bowl", eyes: "#6A8A9A",
  outfit: "moscow", pants: "#1E1E26", shoes: "#F2F2F2", thin: 0.78 };
export const T_ILHA: ToonLook = { skin: "#EFC6A8", skinShade: "#D49A7C", hair: "#3A2A20", hairShade: "#20160F", hairStyle: "buzz", eyes: "#4A3A2A",
  outfit: "hoodie", pants: "#2A2E3A", shoes: "#F0F0F0", backCap: "#F4F4F6", bag: "#2A2A30" };
export const T_PINK: ToonLook = { skin: "#F4CDB4", skinShade: "#DDA286", hair: "#A88360", hairShade: "#6E5034", hairStyle: "side", eyes: "#5A6A3A",
  outfit: "tee", tee: "#F79CC0", pants: "#2E3A55", shoes: "#2A2A2A" };
export const T_SBORNIK: ToonLook = { skin: "#F7D2BC", skinShade: "#E2A88E", hair: "#D8B878", hairShade: "#9A7A44", hairStyle: "curly", eyes: "#5C7A3A",
  outfit: "moscow", pants: "#2A2A33", shoes: "#F2F2F2" };
export const T_RED: ToonLook = { skin: "#F5D6C6", skinShade: "#DFA894", hair: "#9E2A2E", hairShade: "#5E1418", hairStyle: "curly", eyes: "#4A7FB0",
  outfit: "jersey", pants: "#1E1E26", shoes: "#E8503A", num: "1" };
export const T_JUDGE: ToonLook = { skin: "#E8BFA0", skinShade: "#C99478", hair: "#9A9AA2", hairShade: "#6A6A72", hairStyle: "buzz", eyes: "#4A3A2A",
  outfit: "coach", pants: "#1A1A20", shoes: "#3A3A44", stubble: true, glasses: true };
export const T_GIRL: ToonLook = { skin: "#F8D6C4", skinShade: "#E2A890", hair: "#D9873A", hairShade: "#A85A1E", hairStyle: "long", eyes: "#5A7A4A",
  outfit: "blue", pants: "#D42A2A", shoes: "#F0F0F0", cap: true };

const LN = "#1E1418";
const W = 5;

const Limb: React.FC<{ len: number; w0: number; w1: number; fill: string; shade: string }> = ({ len, w0, w1, fill, shade }) => (
  <g>
    <path d={`M ${-w0 / 2} 0 L ${-w1 / 2} ${len} A ${w1 / 2} ${w1 / 2} 0 0 0 ${w1 / 2} ${len} L ${w0 / 2} 0 A ${w0 / 2} ${w0 / 2} 0 0 0 ${-w0 / 2} 0 Z`} fill={fill} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
    <path d={`M ${w0 * 0.1} 2 L ${w1 * 0.1} ${len} L ${w1 / 2 - 2} ${len} L ${w0 / 2 - 2} 2 Z`} fill={shade} opacity={0.55} />
  </g>
);

const Hand: React.FC<{ skin: string; prop: Prop; frame: number; up?: number }> = ({ skin, prop, frame, up = 0 }) => (
  <g>
    <g transform={`rotate(${up})`}>
    {prop === "map" && (<g transform="translate(0, 14) rotate(-8)">
      <path d="M -40 -6 L 40 -14 L 46 50 L -34 58 Z" fill="#F3EBCF" stroke={LN} strokeWidth={4} strokeLinejoin="round" />
      <path d="M -40 -6 L -14 -10 L -8 54 L -34 58 Z M 14 -12 L 40 -14 L 46 50 L 20 52 Z" fill="#E2D6B0" />
      <path d="M -30 10 q 20 10 30 -4 t 34 6 M -24 34 q 14 -8 26 4 q 10 8 26 0" stroke="#5A9A4A" strokeWidth={3} fill="none" />
      <path d="M 10 20 l 8 8 m 0 -8 l -8 8" stroke="#D42A2A" strokeWidth={3} />
    </g>)}
    {prop === "compass" && (<g transform="translate(0, 22)">
      <circle r={24} fill="#E8EEF2" stroke={LN} strokeWidth={4} /><circle r={18} fill="#FFFFFF" stroke="#8A9AA8" strokeWidth={2} />
      <g transform={`rotate(${Math.sin(frame / 6) * 40})`}><path d="M 0 -15 L 5 0 L 0 15 L -5 0 Z" fill="#D42A2A" /><path d="M 0 0 L 5 0 L 0 15 L -5 0 Z" fill="#2A3A55" /></g>
    </g>)}
    {prop === "doshik" && (<g transform="translate(0, -6)">
      <path d="M -34 -46 L 34 -46 L 26 22 L -26 22 Z" fill="#F4F4F4" stroke={LN} strokeWidth={4} strokeLinejoin="round" />
      <path d="M -32 -28 L 32 -28 L 29 0 L -29 0 Z" fill="#D42A2A" />
      <text x={0} y={-7} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={15} fill="#FFE14A">ДОШИК</text>
      <ellipse cx={0} cy={-46} rx={36} ry={9} fill="#F2C437" stroke={LN} strokeWidth={4} />
      <path d="M -18 -46 q 6 -6 12 0 t 12 0" stroke="#C8962A" strokeWidth={3} fill="none" />
    </g>)}
    {prop === "kvass" && (<g transform="translate(0, -10)">
      <path d="M -24 -100 L 24 -100 Q 30 -80 30 -60 L 30 30 Q 30 40 20 40 L -20 40 Q -30 40 -30 30 L -30 -60 Q -30 -80 -24 -100 Z" fill="#7A3A12" stroke={LN} strokeWidth={4} strokeLinejoin="round" />
      <rect x={-14} y={-126} width={28} height={28} rx={4} fill="#E8B83A" stroke={LN} strokeWidth={4} />
      <rect x={-30} y={-46} width={60} height={42} fill="#F2C437" stroke={LN} strokeWidth={3} />
      <text x={0} y={-17} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={17} fill="#7A1E12">КВАС</text>
      <path d="M -20 -86 L -20 20" stroke="#C87A4A" strokeWidth={6} opacity={0.6} strokeLinecap="round" />
    </g>)}
    {prop === "carabiner" && (<g transform="translate(0, 30)">
      <path d="M -16 -34 Q -30 -34 -30 -14 L -30 18 Q -30 38 -8 38 L 10 38 Q 30 38 30 14 L 30 -18 Q 30 -34 14 -34 Z" fill="none" stroke={LN} strokeWidth={14} />
      <path d="M -16 -34 Q -30 -34 -30 -14 L -30 18 Q -30 38 -8 38 L 10 38 Q 30 38 30 14 L 30 -18 Q 30 -34 14 -34 Z" fill="none" stroke="#F2A43A" strokeWidth={8} />
      <rect x={-6} y={-40} width={12} height={20} fill="#C8C8D0" stroke={LN} strokeWidth={3} />
    </g>)}
    {prop === "cup" && (<g transform="translate(0, -10) scale(1.7)">
      <path d="M -36 -70 L 36 -70 Q 34 -20 0 -10 Q -34 -20 -36 -70 Z" fill="#F2C437" stroke={LN} strokeWidth={4} />
      <path d="M -36 -62 q -24 2 -18 22 q 6 14 22 10 M 36 -62 q 24 2 18 22 q -6 14 -22 10" fill="none" stroke={LN} strokeWidth={4} />
      <path d="M -6 -10 L 6 -10 L 8 20 L -8 20 Z M -24 20 L 24 20 L 24 34 L -24 34 Z" fill="#E0A82A" stroke={LN} strokeWidth={4} />
      <path d="M -22 -64 Q -20 -30 -6 -20" stroke="#FFF6C0" strokeWidth={6} fill="none" opacity={0.8} />
    </g>)}
    </g>
    <circle r={17} fill={skin} stroke={LN} strokeWidth={W} />
    {prop === "finger" ? <rect x={-6} y={-46} width={12} height={36} rx={6} fill={skin} stroke={LN} strokeWidth={4} />
      : <ellipse cx={-14} cy={-6} rx={7} ry={10} fill={skin} stroke={LN} strokeWidth={4} />}
    {prop === "finger" && <ellipse cx={0} cy={-46} rx={6} ry={4} fill="#BFE6FF" opacity={0.9} />}
  </g>
);

export const Toon: React.FC<{ id: string; x: number; y: number; s?: number; look: ToonLook; pose?: ToonPose; expr?: ToonExpr; lookX?: number; lookY?: number;
  blink?: number; talk?: number; propR?: Prop; propL?: Prop; rope?: boolean; frame?: number; flip?: boolean; sweat?: boolean; blush?: boolean }> =
  ({ id, x, y, s = 1, look, pose = STAND, expr = "neutral", lookX = 0, lookY = 0, blink = 0, talk = 0, propR = "none", propL = "none", rope, frame = 0, flip, sweat, blush }) => {
  const L = (n: string) => `${id}-${n}`;
  const O = look.outfit;
  const jacket = O === "moscow" || O === "jersey" ? "#D42A2A" : O === "tee" ? (look.tee ?? "#F4A6C0") : O === "hoodie" ? "#24242C" : "#2346B8";
  const jacketShade = O === "moscow" || O === "jersey" ? "#9A1A1A" : O === "tee" ? "#D9809C" : O === "hoodie" ? "#111116" : "#16307E";
  const sleeve = O === "moscow" ? "#F4F4F4" : O === "tee" ? look.skin : jacket;
  const sleeveShade = O === "moscow" ? "#C8CCD6" : O === "tee" ? look.skinShade : jacketShade;
  const bw = look.thin ?? 1;
  const hipY = -150 - (pose.bob ?? 0), neckY = hipY - 118;
  const armLen = [66, 60], legLen = [74, 72];

  const arm = (a: Arm, side: 1 | -1, prop: Prop) => (
    <g transform={`translate(${side * 52 * bw}, ${neckY + 14}) scale(${side}, 1) rotate(${-a.sh})`}>
      <Limb len={armLen[0]} w0={34 * bw} w1={30 * bw} fill={sleeve} shade={sleeveShade} />
      {O === "jersey" && <rect x={-4} y={4} width={6} height={armLen[0] - 6} fill="#FFFFFF" />}
      {O === "tee" && <Limb len={30} w0={38 * bw} w1={36 * bw} fill={jacket} shade={jacketShade} />}
      {look.outfit === "moscow" && (<g><rect x={-15} y={6} width={6} height={armLen[0] - 8} fill="#FFFFFF" /><rect x={-9} y={6} width={6} height={armLen[0] - 8} fill="#2A5ACF" /><rect x={-3} y={6} width={6} height={armLen[0] - 8} fill="#D42A2A" /></g>)}
      <g transform={`translate(0, ${armLen[0]}) rotate(${-a.el})`}>
        <Limb len={armLen[1]} w0={30 * bw} w1={26 * bw} fill={sleeve} shade={sleeveShade} />
        {O === "jersey" && <rect x={-4} y={0} width={6} height={armLen[1] - 4} fill="#FFFFFF" />}
        {O === "hoodie" && <rect x={-15 * bw} y={armLen[1] - 14} width={30 * bw} height={12} rx={5} fill="#16161C" stroke={LN} strokeWidth={3} />}
        {look.outfit === "moscow" && (<g><rect x={-13} y={0} width={5} height={armLen[1] - 6} fill="#FFFFFF" /><rect x={-8} y={0} width={5} height={armLen[1] - 6} fill="#2A5ACF" /><rect x={-3} y={0} width={5} height={armLen[1] - 6} fill="#D42A2A" /></g>)}
        <g transform={`translate(0, ${armLen[1] + 8}) scale(${side}, 1)`}><Hand skin={look.skin} prop={prop} frame={frame} up={side * (a.sh + a.el)} /></g>
      </g>
    </g>
  );
  const leg = (l: Leg, side: 1 | -1) => {
    const lift = l.lift ?? 0;
    return (
      <g transform={`translate(${side * 24 * bw}, ${hipY}) scale(${side}, 1) rotate(${-l.hip})`}>
        <g transform={`scale(1, ${1 - lift})`}><Limb len={legLen[0]} w0={42 * bw} w1={36 * bw} fill={look.pants} shade="#000" /></g>
        <g transform={`translate(0, ${legLen[0] * (1 - lift)}) rotate(${l.knee * 0.5})`}>
          <Limb len={legLen[1] * (1 - lift * 0.4)} w0={36 * bw} w1={32 * bw} fill={look.pants} shade="#000" />
          {look.pants === "#D42A2A" && <rect x={12} y={0} width={4} height={legLen[1] * (1 - lift * 0.4)} fill="#FFFFFF" />}
          <g transform={`translate(4, ${legLen[1] * (1 - lift * 0.4) + 4})`}>
            <path d="M -22 -6 Q -24 14 -6 16 L 40 16 Q 50 14 46 2 Q 40 -8 20 -10 L -18 -12 Z" fill={look.shoes} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
            <path d="M -22 8 L 46 8" stroke={LN} strokeWidth={3} opacity={0.6} />
          </g>
        </g>
      </g>
    );
  };

  // голова
  const hy = neckY - 78;
  const E = expr;
  const eyeY = 6, eyeX = 30, erx = 19, ery = 24;
  const lid = E === "smug" ? 0.5 : E === "tired" ? 0.55 : E === "angry" ? 0.35 : 0;
  const pupR = E === "panic" || E === "shock" ? 5 : 9;
  const closed = blink > 0.5 || E === "proud";
  const brow = (side: 1 | -1) => {
    const tilt = E === "angry" ? 18 : E === "panic" || E === "shock" ? -22 : E === "smug" ? (side > 0 ? -14 : 6) : E === "tired" ? -8 : E === "proud" ? -6 : 0;
    const up = E === "shock" || E === "panic" ? -12 : E === "angry" ? 6 : 0;
    return <rect x={-20} y={-6} width={40} height={11} rx={5.5} fill={look.hairShade} transform={`translate(${side * eyeX}, ${eyeY - ery - 16 + up}) rotate(${side * tilt})`} />;
  };
  const eye = (side: 1 | -1) => (
    <g transform={`translate(${side * eyeX}, ${eyeY})`}>
      {closed ? <path d={E === "proud" ? `M -16 4 Q 0 -14 16 4` : `M -16 0 Q 0 8 16 0`} fill="none" stroke={LN} strokeWidth={5} strokeLinecap="round" />
        : (<g>
          <clipPath id={L(`e${side}`)}><ellipse rx={erx} ry={ery} /></clipPath>
          <ellipse rx={erx} ry={ery} fill="#FFFFFF" />
          <g clipPath={`url(#${L(`e${side}`)})`}>
            <circle cx={lookX * 8} cy={lookY * 9 + 2} r={pupR + 4} fill={look.eyes} />
            <circle cx={lookX * 8} cy={lookY * 9 + 2} r={pupR} fill="#120C10" />
            <circle cx={lookX * 8 - 4} cy={lookY * 9 - 4} r={pupR * 0.45} fill="#FFFFFF" />
            {lid > 0 && <rect x={-30} y={-ery - 10} width={60} height={(ery * 2 + 10) * lid} fill={look.skin} />}
            {lid > 0 && <path d={`M -24 ${-ery - 10 + (ery * 2 + 10) * lid} L 24 ${-ery - 10 + (ery * 2 + 10) * lid}`} stroke={LN} strokeWidth={4} transform={E === "angry" ? `rotate(${side * 14})` : undefined} />}
          </g>
          <ellipse rx={erx} ry={ery} fill="none" stroke={LN} strokeWidth={4.5} />
        </g>)}
      {look.glasses && <circle r={26} fill="none" stroke="#B89A5A" strokeWidth={3} />}
    </g>
  );
  const my = 52;
  const mouth = () => {
    const o = talk;
    if (E === "grin" || E === "proud") return (<g>
      <path d={`M -30 ${my - 8} Q 0 ${my - 2} 30 ${my - 8} Q 26 ${my + 26} 0 ${my + 28} Q -26 ${my + 26} -30 ${my - 8} Z`} fill="#6A1E24" stroke={LN} strokeWidth={4.5} strokeLinejoin="round" />
      <path d={`M -26 ${my - 6} Q 0 ${my} 26 ${my - 6} L 24 ${my + 2} Q 0 ${my + 7} -24 ${my + 2} Z`} fill="#FFFFFF" />
      <ellipse cx={4} cy={my + 18} rx={13} ry={7} fill="#E36A78" />
    </g>);
    if (E === "tongue") return (<g>
      <path d={`M -24 ${my - 4} Q 0 ${my + 4} 24 ${my - 4} Q 20 ${my + 20} 0 ${my + 22} Q -20 ${my + 20} -24 ${my - 4} Z`} fill="#6A1E24" stroke={LN} strokeWidth={4.5} />
      <path d={`M -12 ${my + 8} Q -14 ${my + 44} 0 ${my + 46} Q 14 ${my + 44} 12 ${my + 8} Z`} fill="#F07A8A" stroke={LN} strokeWidth={4} />
      <path d={`M 0 ${my + 14} L 0 ${my + 34}`} stroke="#C24A5A" strokeWidth={3} />
    </g>);
    if (E === "shock" || E === "panic" || o > 0.05) {
      const h = E === "shock" ? 30 : E === "panic" ? 22 : 8 + 20 * o;
      return (<g>
        <ellipse cx={0} cy={my + h / 3} rx={E === "panic" ? 26 : 16} ry={h / 1.6} fill="#6A1E24" stroke={LN} strokeWidth={4.5} />
        <ellipse cx={0} cy={my + h / 1.6} rx={10} ry={h / 5} fill="#E36A78" />
      </g>);
    }
    if (E === "smug") return <path d={`M -18 ${my + 4} Q 6 ${my + 8} 24 ${my - 8}`} fill="none" stroke={LN} strokeWidth={5} strokeLinecap="round" />;
    if (E === "smile") return <path d={`M -24 ${my - 2} Q 0 ${my + 20} 24 ${my - 2}`} fill="none" stroke={LN} strokeWidth={5} strokeLinecap="round" />;
    if (E === "angry" || E === "tired") return <path d={`M -18 ${my + 8} Q 0 ${my - 2} 18 ${my + 8}`} fill="none" stroke={LN} strokeWidth={5} strokeLinecap="round" />;
    return <path d={`M -14 ${my + 2} Q 0 ${my + 8} 14 ${my + 2}`} fill="none" stroke={LN} strokeWidth={5} strokeLinecap="round" />;
  };

  const hair = (back: boolean) => {
    const st = look.hairStyle;
    if (st === "curly") {
      const blobs: [number, number, number][] = [[-78, -30, 30], [-70, -66, 34], [-44, -92, 36], [-8, -104, 38], [30, -98, 36], [62, -78, 34], [82, -42, 30], [-90, 4, 22], [90, 0, 22], [-22, -120, 24], [52, -112, 22]];
      const wind = Math.sin(frame / 8) * 3;
      if (back) return <g>{blobs.map(([bx, by, r], i) => <circle key={i} cx={bx + wind} cy={by} r={r + 6} fill={look.hairShade} stroke={LN} strokeWidth={W} />)}</g>;
      return (<g>
        {blobs.slice(0, 7).map(([bx, by, r], i) => <circle key={i} cx={bx * 0.92 + wind} cy={by - 4} r={r * 0.72} fill={look.hair} />)}
        {[[-50, -72], [-10, -86], [30, -80], [62, -60], [-74, -40]].map(([bx, by], i) => <path key={i} d={`M ${bx - 14} ${by} q 14 -16 28 0`} fill="none" stroke={look.hairShade} strokeWidth={4} strokeLinecap="round" />)}
        {[[-28, -78], [16, -86]].map(([bx, by], i) => <ellipse key={i} cx={bx} cy={by} rx={14} ry={6} fill="#FFF0C0" opacity={0.6} />)}
        <path d="M -46 -54 q 12 14 -2 30 M 34 -58 q 16 12 6 28" fill="none" stroke={look.hair} strokeWidth={9} strokeLinecap="round" />
      </g>);
    }
    if (st === "spiky") {
      const d = "M -86 -10 Q -96 -70 -60 -98 Q -20 -122 30 -112 Q 80 -100 92 -50 Q 98 -20 88 0 L 70 -36 L 56 -10 L 40 -44 L 18 -16 L 6 -48 L -16 -14 L -26 -48 L -48 -18 L -58 -46 L -78 -8 Z";
      if (back) return <path d="M -94 0 Q -104 -80 -50 -110 Q 10 -134 66 -110 Q 104 -86 98 0 Z" fill={look.hairShade} stroke={LN} strokeWidth={W} />;
      return (<g><path d={d} fill={look.hair} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
        <path d="M -40 -96 Q 0 -112 40 -98" stroke="#FF9A7A" strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.7} />
        <path d="M -60 -60 l 10 -20 M -20 -70 l 8 -24 M 20 -66 l 10 -22 M 56 -56 l 10 -18" stroke={look.hairShade} strokeWidth={4} strokeLinecap="round" /></g>);
    }
    if (st === "bowl") {
      if (back) return <path d="M -96 30 Q -110 -90 0 -118 Q 110 -90 96 30 Z" fill={look.hairShade} stroke={LN} strokeWidth={W} />;
      return (<g><path d="M -94 10 Q -104 -96 0 -114 Q 104 -96 94 10 Q 90 -14 70 -24 Q 40 -34 0 -30 Q -40 -34 -70 -24 Q -90 -14 -94 10 Z" fill={look.hair} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
        <path d="M -50 -92 Q 0 -110 50 -92" stroke="#E8C08A" strokeWidth={9} fill="none" strokeLinecap="round" opacity={0.8} />
        {[-60, -30, 0, 30, 60].map((bx) => <path key={bx} d={`M ${bx} -60 L ${bx + 4} -30`} stroke={look.hairShade} strokeWidth={3.5} strokeLinecap="round" />)}</g>);
    }
    if (st === "side") {
      if (back) return <path d="M -94 20 Q -106 -92 -10 -116 Q 96 -116 100 10 Z" fill={look.hairShade} stroke={LN} strokeWidth={W} />;
      return (<g><path d="M -92 0 Q -100 -96 0 -112 Q 92 -110 98 -20 Q 70 -60 20 -64 Q -30 -60 -60 -20 Q -80 -4 -92 0 Z" fill={look.hair} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
        <path d="M 98 -20 Q 104 30 86 50 Q 80 10 70 -10 Z" fill={look.hair} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
        <path d="M -40 -96 Q 10 -108 60 -88" stroke="#D8B090" strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.7} />
        <path d="M -60 -40 Q 0 -80 70 -60 M -30 -30 Q 20 -66 80 -40" stroke={look.hairShade} strokeWidth={3.5} fill="none" /></g>);
    }
    if (st === "long") {
      if (back) return <path d="M -100 -20 Q -110 -110 0 -118 Q 110 -110 100 -20 L 112 230 Q 60 250 0 240 Q -60 250 -112 230 Z" fill={look.hair} stroke={LN} strokeWidth={W} strokeLinejoin="round" />;
      return (<g><path d="M -96 20 Q -100 -96 0 -110 Q 100 -96 96 20 Q 80 -40 0 -46 Q -80 -40 -96 20 Z" fill={look.hair} stroke={LN} strokeWidth={W} />
        {look.cap && (<g><path d="M -94 -40 Q -90 -126 0 -128 Q 90 -126 94 -40 Z" fill="#1A1A1E" stroke={LN} strokeWidth={W} /><path d="M -60 -120 L -120 -130 L -116 -110 L -64 -100 Z" fill="#1A1A1E" stroke={LN} strokeWidth={4} /></g>)}</g>);
    }
    // buzz
    if (back) return null;
    return <path d="M -88 -20 Q -96 -100 0 -108 Q 96 -100 88 -20 Q 70 -60 0 -64 Q -70 -60 -88 -20 Z" fill={look.hair} stroke={LN} strokeWidth={W} strokeLinejoin="round" />;
  };

  return (
    <g transform={`translate(${x}, ${y}) scale(${flip ? -s : s}, ${s})`}>
      <defs>
        <radialGradient id={L("skin")} cx="0.4" cy="0.35" r="0.75"><stop offset="0" stopColor="#FFFFFF" stopOpacity={0.35} /><stop offset="0.5" stopColor={look.skin} stopOpacity={0} /><stop offset="1" stopColor={look.skinShade} stopOpacity={0.9} /></radialGradient>
        <linearGradient id={L("jk")} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={jacket} /><stop offset="0.65" stopColor={jacket} /><stop offset="1" stopColor={jacketShade} /></linearGradient>
      </defs>
      <ellipse cx={0} cy={6} rx={90} ry={14} fill="#000" opacity={0.25} />
      <g transform={`rotate(${pose.lean ?? 0}, 0, ${hipY})`}>
        {look.hairStyle === "long" && <g transform={`translate(0, ${hy}) rotate(${pose.head ?? 0}, 0, 70)`}>{hair(true)}</g>}
        {leg(pose.legL, -1)}{leg(pose.legR, 1)}
        {rope && <g><ellipse cx={-10} cy={neckY + 60} rx={70} ry={54} fill="none" stroke="#E8762A" strokeWidth={16} /><ellipse cx={-10} cy={neckY + 60} rx={70} ry={54} fill="none" stroke="#F4A04A" strokeWidth={6} strokeDasharray="6 10" /></g>}
        {arm(pose.armL, -1, propL)}
        {/* торс */}
        <g transform={`scale(${bw}, 1)`}>
        {O === "hoodie" && <path d={`M -62 ${neckY + 14} Q -70 ${neckY - 34} 0 ${neckY - 40} Q 70 ${neckY - 34} 62 ${neckY + 14} Z`} fill="#16161C" stroke={LN} strokeWidth={W} strokeLinejoin="round" />}
        <path d={`M -56 ${neckY + 6} Q -64 ${neckY + 60} -50 ${hipY + 6} L 50 ${hipY + 6} Q 64 ${neckY + 60} 56 ${neckY + 6} Q 0 ${neckY - 8} -56 ${neckY + 6} Z`} fill={`url(#${L("jk")})`} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
        {look.outfit === "moscow" && (<g>
          <path d={`M -56 ${neckY + 6} Q -30 ${neckY + 30} -26 ${neckY + 60} L -54 ${neckY + 54} Z M 56 ${neckY + 6} Q 30 ${neckY + 30} 26 ${neckY + 60} L 54 ${neckY + 54} Z`} fill="#F4F4F4" />
          <path d={`M -8 ${neckY + 4} L -18 ${neckY - 10} L 18 ${neckY - 10} L 8 ${neckY + 4} Z`} fill="#F4F4F4" stroke={LN} strokeWidth={4} />
          <path d={`M -40 ${neckY + 70} q 20 40 40 10 q 20 30 36 -6`} fill="none" stroke="#F06A5A" strokeWidth={3} opacity={0.7} />
          <path d={`M 22 ${neckY + 40} l 18 0 l 0 20 q -9 8 -18 0 Z`} fill="#B81A1A" stroke="#F4D26A" strokeWidth={2.5} />
        </g>)}
        {(look.outfit === "blue" || look.outfit === "coach") && (<g>
          <path d={`M -14 ${neckY + 2} L -22 ${neckY - 12} L 22 ${neckY - 12} L 14 ${neckY + 2} Z`} fill={jacket} stroke={LN} strokeWidth={4} />
          <circle cx={-30} cy={neckY + 44} r={11} fill="#F4F4F4" stroke={LN} strokeWidth={2.5} /><path d={`M -36 ${neckY + 44} l 12 0`} stroke="#2A5ACF" strokeWidth={4} />
          <path d={`M 18 ${neckY + 44} l 26 -6 l -6 8 l 8 2 Z`} fill="#F4F4F4" opacity={0.85} />
          {look.outfit === "coach" && <path d={`M -20 ${neckY + 4} L 0 ${neckY + 36} L 20 ${neckY + 4}`} fill="#F4F4F4" stroke={LN} strokeWidth={3} />}
        </g>)}
        {O !== "tee" && O !== "hoodie" && O !== "jersey" && <path d={`M 0 ${neckY + 4} L 0 ${hipY + 4}`} stroke={look.outfit === "moscow" ? "#F4F4F4" : "#E8E8F0"} strokeWidth={4} />}
        {look.outfit === "tee" && <path d={`M -22 ${neckY + 2} Q 0 ${neckY + 24} 22 ${neckY + 2}`} fill="none" stroke="#D9809C" strokeWidth={6} />}
        <path d={`M -48 ${hipY - 4} L 48 ${hipY - 4}`} stroke={jacketShade} strokeWidth={8} opacity={0.6} />
        {O === "hoodie" && (<g>
          <path d={`M -40 ${neckY + 2} Q 0 ${neckY + 30} 40 ${neckY + 2}`} fill="none" stroke="#0A0A0E" strokeWidth={10} strokeLinecap="round" />
          <path d={`M -12 ${neckY + 18} l -2 40 M 12 ${neckY + 18} l 2 40`} stroke="#F2F2F2" strokeWidth={4} strokeLinecap="round" />
          <path d={`M -38 ${hipY - 54} L 38 ${hipY - 54} L 48 ${hipY - 10} L -48 ${hipY - 10} Z`} fill="#1A1A20" stroke={LN} strokeWidth={4} strokeLinejoin="round" />
          <path d={`M -30 ${neckY + 30} Q -40 ${neckY + 70} -30 ${neckY + 90}`} stroke="#3A3A46" strokeWidth={4} fill="none" opacity={0.8} />
        </g>)}
        {O === "jersey" && (<g>
          <path d={`M -24 ${neckY + 2} L 0 ${neckY + 34} L 24 ${neckY + 2}`} fill="none" stroke="#F4F4F4" strokeWidth={8} strokeLinejoin="round" />
          <path d={`M -54 ${neckY + 20} L -50 ${hipY} M 54 ${neckY + 20} L 50 ${hipY}`} stroke="#F4F4F4" strokeWidth={7} />
          <text x={0} y={neckY + 96} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={46} fill="#F4F4F4" stroke={LN} strokeWidth={2.5}>{look.num ?? "7"}</text>
        </g>)}
        </g>
        {look.bag && (<g>
          <path d={`M ${-46 * bw} ${neckY + 4} L ${44 * bw} ${hipY - 18}`} stroke={LN} strokeWidth={14} strokeLinecap="round" />
          <path d={`M ${-46 * bw} ${neckY + 4} L ${44 * bw} ${hipY - 18}`} stroke={look.bag} strokeWidth={8} strokeLinecap="round" />
          <rect x={22 * bw} y={hipY - 40} width={52} height={36} rx={10} fill={look.bag} stroke={LN} strokeWidth={4} />
          <path d={`M ${22 * bw + 6} ${hipY - 28} l 40 0`} stroke="#F2F2F2" strokeWidth={3} opacity={0.7} />
        </g>)}
        <g transform={`translate(0, ${hy}) rotate(${pose.head ?? 0}, 0, 70)`}>
          {look.hairStyle !== "long" && hair(true)}
          <rect x={-18} y={52} width={36} height={34} fill={look.skinShade} stroke={LN} strokeWidth={W} />
          <ellipse cx={-90} cy={10} rx={14} ry={20} fill={look.skin} stroke={LN} strokeWidth={W} /><ellipse cx={90} cy={10} rx={14} ry={20} fill={look.skin} stroke={LN} strokeWidth={W} />
          <path d="M -86 -20 Q -92 60 -40 82 Q 0 96 40 82 Q 92 60 86 -20 Q 84 -96 0 -100 Q -84 -96 -86 -20 Z" fill={look.skin} stroke={LN} strokeWidth={W} />
          <path d="M -86 -20 Q -92 60 -40 82 Q 0 96 40 82 Q 92 60 86 -20 Q 84 -96 0 -100 Q -84 -96 -86 -20 Z" fill={`url(#${L("skin")})`} />
          {look.stubble && <path d="M -70 40 Q -40 92 0 92 Q 40 92 70 40 Q 40 70 0 70 Q -40 70 -70 40 Z" fill="#5A4636" opacity={0.3} />}
          {(blush || look.freckles) && [-1, 1].map((sd) => <g key={sd}>
            <ellipse cx={sd * 52} cy={40} rx={16} ry={9} fill="#F07A7A" opacity={blush ? 0.6 : 0.25} />
            {look.freckles && [[-6, -2], [4, 3], [10, -4], [-2, 6]].map(([fx, fy], i) => <circle key={i} cx={sd * 52 + fx} cy={34 + fy} r={2} fill="#B8704A" opacity={0.7} />)}
          </g>)}
          {eye(-1)}{eye(1)}{brow(-1)}{brow(1)}
          <path d="M -6 22 Q 0 36 10 30" fill="none" stroke={LN} strokeWidth={4} strokeLinecap="round" />
          <ellipse cx={2} cy={24} rx={5} ry={3} fill="#FFFFFF" opacity={0.5} />
          {mouth()}
          {hair(false)}
          {look.backCap && (<g>
            <path d="M 50 -96 Q 120 -110 132 -80 Q 112 -70 70 -74 Z" fill={look.backCap} stroke={LN} strokeWidth={4} strokeLinejoin="round" />
            <path d="M -92 -36 Q -94 -128 0 -130 Q 94 -128 92 -36 Q 50 -54 0 -54 Q -50 -54 -92 -36 Z" fill={look.backCap} stroke={LN} strokeWidth={W} strokeLinejoin="round" />
            <path d="M -30 -50 Q 0 -78 30 -50" fill={look.hair} stroke={LN} strokeWidth={4} />
            <path d="M -36 -52 L 36 -52" stroke="#B8BCC8" strokeWidth={6} strokeLinecap="round" />
            <path d="M -50 -110 Q 0 -126 40 -114" stroke="#FFFFFF" strokeWidth={8} fill="none" opacity={0.5} strokeLinecap="round" />
            <circle cx={0} cy={-130} r={6} fill={look.backCap} stroke={LN} strokeWidth={3} />
          </g>)}
          {look.helmet && (<g><path d="M -96 -30 Q -96 -134 0 -136 Q 96 -134 96 -30 Z" fill={look.helmet} stroke={LN} strokeWidth={W} />
            <path d="M -60 -110 Q 0 -128 60 -110" stroke="#FFFFFF" strokeWidth={8} fill="none" opacity={0.45} strokeLinecap="round" />
            <rect x={-26} y={-80} width={52} height={22} rx={4} fill="#F4F4F4" stroke={LN} strokeWidth={3} /></g>)}
          {sweat && <path d="M 92 -40 q -12 22 -6 34 q 10 6 14 -4 q 2 -12 -8 -30 Z" fill="#BFE6FF" stroke={LN} strokeWidth={3} />}
        </g>
        {arm(pose.armR, 1, propR)}
      </g>
    </g>
  );
};
