import React from "react";
import { ang, Btn, Cut, ik, INK, P2, tube, tufts, Tufts } from "./lib";
import { Face, FaceP } from "./Face"; import { Tricorn } from "./Hats"; import { Hand, HandK, Musket } from "./Props";

/* Фигуры спереди. Начало координат — основание шеи. Кисть задаётся точкой, локоть считает IK. */
export type ArmP = { h: P2; k: HandK; b?: number; r?: number; s?: 1 | -1; z?: number };
export type BodyP = { face: FaceP; L: ArmP; R: ArmP; hx?: number; hy?: number; hr?: number; br?: number; lean?: number; gun?: { x: number; y: number; r: number; front?: "L" | "R" | "both"; s?: 1 | -1 } | null; hat?: { dy?: number; r?: number; snow?: number }; f: number; legs?: boolean; step?: { lx: number; ly: number; rx: number; ry: number; ls?: number; rs?: number }; drop?: React.ReactNode; squash?: number };

const Arm: React.FC<{ sh: P2; a: ArmP; len: [number, number]; w: [number, number, number]; fill: string; cuff: string; bend: number; big?: boolean }> = ({ sh, a, len, w, fill, cuff, bend, big }) => {
  const { el, h } = ik(sh, a.h, len[0], len[1], a.b ?? bend), t = ang(el, h), dr = Math.hypot(h[0] - el[0], h[1] - el[1]) || 1, he: P2 = [h[0] - ((h[0] - el[0]) / dr) * (big ? 62 : 52), h[1] - ((h[1] - el[1]) / dr) * (big ? 62 : 52)], d = tube(sh, el, he, w), c = w[2] * 0.78, L = big ? 104 : 84;
  return (
    <g>
      <Hand k={a.k} x={h[0]} y={h[1]} r={t + (a.r ?? 0)} s={a.s ?? 1} z={(a.z ?? 1) * (big ? 1.25 : 1)} />
      <Cut d={d} fill={fill} tex="wv" sw={8}><path d={tube([sh[0] - 12, sh[1] - 6], [el[0] - 12, el[1] - 8], [he[0] - 8, he[1] - 10], [w[0] * 0.28, w[1] * 0.26, w[2] * 0.26])} fill="#fff" opacity={0.1} /></Cut>
      <g transform={`translate(${h[0]},${h[1]}) rotate(${t})`}>
        <path d={`M-6,${-c * 0.62} q16,-8 20,6 q12,6 4,18 q10,12 0,20 q6,14 -6,20 q-4,12 -18,8 Z`} fill="url(#linen)" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <Cut d={`M${-L},${-c} C${-L * 0.5},${-c * 1.12} ${-10},${-c * 1.06} 4,${-c * 0.86} V${c * 0.86} C-10,${c * 1.06} ${-L * 0.5},${c * 1.12} ${-L},${c} C${-L - 10},${c * 0.4} ${-L - 10},${-c * 0.4} ${-L},${-c} Z`} fill={cuff} tex="wv" sw={8}>{big && <path d={`M${-L + 12},${-c} C${-L + 2},${-c * 0.4} ${-L + 2},${c * 0.4} ${-L + 12},${c}`} fill="none" stroke="url(#gold)" strokeWidth={9} />}</Cut>
        {[-0.5, 0, 0.5].map((q) => <Btn key={q} x={-L + (big ? 34 : 22)} y={q * c * 1.15} r={big ? 11 : 9} />)}
      </g>
    </g>
  );
};
export const Boot: React.FC<{ x: number; y: number; s: 1 | -1; tall?: boolean; r?: number; k?: number }> = ({ x, y, s, tall, r = 0, k = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s * k},${k}) rotate(${r})`}>
    <Cut d={tall ? "M-46,-214 H50 L44,-60 C64,-44 118,-40 124,-8 C124,4 116,8 104,8 H-46 C-54,8 -56,2 -54,-8 Z" : "M-38,-128 H42 L38,-54 C58,-42 100,-38 106,-8 C106,4 98,8 88,8 H-40 C-48,8 -50,2 -48,-8 Z"} fill="url(#boot)" tex="wvd" sw={8}><path d={tall ? "M-26,-190 L-30,-40 M20,-64 C36,-44 80,-38 98,-22" : "M-22,-110 L-26,-36 M16,-56 C32,-42 66,-38 84,-24"} fill="none" stroke="#8d7f92" strokeWidth={6} opacity={0.55} strokeLinecap="round" /></Cut>
    <path d={tall ? "M-56,-4 H124" : "M-50,-4 H106"} stroke="#6b4327" strokeWidth={8} /><path d={tall ? "M-54,10 H112" : "M-48,10 H96"} stroke={INK} strokeWidth={7} strokeLinecap="round" />
    {tall && <Cut d="M-66,-262 H70 L56,-186 C20,-172 -20,-172 -54,-186 Z" fill="url(#boot)" tex="wvd" sw={8} />}
    <path d={tall ? "M30,-2 C50,-22 84,-26 112,-6" : "M26,-2 C44,-20 72,-24 96,-6"} fill="none" stroke="#fff" strokeWidth={9} opacity={0.75} strokeLinecap="round" />
  </g>
);

const CAPE_S = "M-120,20 C-210,60 -236,160 -250,330 C-262,440 -272,500 -262,540 L-120,560 H120 L262,540 C272,500 262,440 250,330 C236,160 210,60 120,20 Z";
const COAT_S = "M-116,8 C-166,20 -190,58 -192,110 L-186,318 L-232,548 C-150,584 150,584 232,548 L186,318 L192,110 C190,58 166,20 116,8 Q0,52 -116,8 Z";
/** ЧАСОВОЙ */
export const Sentry: React.FC<{ id: string; p: BodyP }> = ({ id, p }) => {
  const b = p.br ?? 0, s = p.step ?? { lx: 0, ly: 0, rx: 0, ry: 0 }, gun = p.gun && <g transform={`translate(${p.gun.x},${p.gun.y}) rotate(${p.gun.r}) scale(1,${p.gun.s ?? 1})`}><Musket /></g>, fr = p.gun?.front ?? "R";
  const aL = <Arm sh={[-158, 74 - b * 3]} a={p.L} len={[138, 132]} w={[104, 96, 84]} fill="url(#greenS)" cuff="url(#red)" bend={1} />, aR = <Arm sh={[158, 74 - b * 3]} a={p.R} len={[138, 132]} w={[104, 96, 84]} fill="url(#greenS)" cuff="url(#red)" bend={-1} />;
  return (
    <g transform={`rotate(${p.lean ?? 0} 0 660)`}>
      {p.legs !== false && <g transform={`rotate(${-(p.lean ?? 0)} 0 660)`}><Boot x={-84 + s.lx} y={672 + s.ly} s={-1} /><Boot x={84 + s.rx} y={672 + s.ry} s={1} /></g>}
      <g transform={`translate(0,${(p.squash ?? 0) * 40})`}>
        <Cut d={CAPE_S} fill="url(#redD)" tex="wvd" sw={9} />
        <g transform={`translate(0,${-b * 2}) scale(${1 + b * 0.008},${1 - (p.squash ?? 0) * 0.06})`}>
          <Cut d={COAT_S} fill="url(#green)" tex="wv" sw={9}>
            <path d="M-64,24 C-40,40 40,40 64,24 L44,330 L96,566 L-96,566 L-44,330 Z" fill="url(#red)" /><path d="M-64,24 C-40,40 40,40 64,24 L44,330 L96,566 L-96,566 L-44,330 Z" fill="url(#wv)" /><path d="M-64,24 L-44,330 L-96,568 M64,24 L44,330 L96,568" fill="none" stroke={INK} strokeWidth={7} />
            <path d="M-228,530 C-180,546 -130,554 -94,557 M228,530 C180,546 130,554 94,557" fill="none" stroke="#d8463c" strokeWidth={11} /><path d="M-176,110 C-150,190 -160,260 -170,300 M176,110 C150,190 160,260 170,300 M-150,350 C-160,430 -176,500 -186,540 M150,350 C160,430 176,500 186,540" fill="none" stroke="#0c2c20" strokeWidth={6} opacity={0.7} strokeLinecap="round" />
            <path d="M-130,400 L-176,412 L-182,446 L-136,436 Z M130,400 L176,412 L182,446 L136,436 Z" fill="url(#greenS)" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          </Cut>
          {[90, 146, 202, 258].map((y) => <Btn key={y} x={0} y={y} r={10} />)}{[96, 158, 220, 282].map((y) => <React.Fragment key={y}><Btn x={-78 + y * 0.06} y={y} r={10} /><Btn x={78 - y * 0.06} y={y} r={10} /></React.Fragment>)}
          <Btn x={-156} y={428} r={9} /><Btn x={156} y={428} r={9} />
          {/* перевязь и сумка */}
          <Cut d="M104,18 L140,34 L-120,336 L-168,318 Z" fill="url(#buff)" tex="wvd" to={0.6} sw={7}><path d="M114,26 L-152,322" stroke="#fff6dd" strokeWidth={4} opacity={0.8} strokeDasharray="12 7" /></Cut>
          <Cut d="M-188,312 C-60,344 60,344 188,312 L190,352 C60,386 -60,386 -190,352 Z" fill="url(#leather)" tex="wvd" sw={7} /><rect x={-34} y={326} width={68} height={56} rx={8} fill="url(#gold)" stroke={INK} strokeWidth={6.5} /><rect x={-17} y={341} width={34} height={26} rx={4} fill="#5b3518" stroke={INK} strokeWidth={5} />
          <g transform="translate(-142,392) rotate(6)"><Cut d="M-52,-40 H52 V34 C52,46 44,52 34,52 H-34 C-44,52 -52,46 -52,34 Z" fill="url(#leather)" tex="wvd" sw={7} /><path d="M-54,-42 H54 V2 C20,16 -20,16 -54,2 Z" fill="url(#felt)" stroke={INK} strokeWidth={6.5} strokeLinejoin="round" /><circle cx={0} cy={-14} r={15} fill="url(#gold)" stroke={INK} strokeWidth={5} /></g>
        </g>
        {fr === "both" ? <>{aL}{aR}{gun}<Arm sh={[-158, 74 - b * 3]} a={p.L} len={[138, 132]} w={[104, 96, 84]} fill="url(#greenS)" cuff="url(#red)" bend={1} /><Arm sh={[158, 74 - b * 3]} a={p.R} len={[138, 132]} w={[104, 96, 84]} fill="url(#greenS)" cuff="url(#red)" bend={-1} /></> : fr === "R" ? <>{aL}{gun}{aR}</> : <>{aR}{gun}{aL}</>}
        {/* шейный платок и воротник */}
        <g transform={`translate(0,${-b * 2})`}><Cut d="M-112,-6 C-60,34 60,34 112,-6 L126,30 C60,78 -60,78 -126,30 Z" fill="url(#red)" tex="wv" sw={8} /><Cut d="M-70,-22 C-30,14 30,14 70,-22 L76,22 C30,54 -30,54 -76,22 Z" fill="url(#linen)" sw={7}><path d="M-50,6 C-20,26 20,26 50,6" fill="none" stroke="#8f8aa2" strokeWidth={4} /></Cut><path d="M-8,40 L-44,104 L-10,92 L2,112 L14,90 L44,98 L10,40 Z" fill="url(#linen)" stroke={INK} strokeWidth={6} strokeLinejoin="round" /></g>
        <g transform={`translate(${p.hx ?? 0},${-196 + (p.hy ?? 0) - b * 3}) rotate(${p.hr ?? 0} 0 190)`}><Face who="S" id={id} p={p.face} hat={<g transform={`translate(0,${p.hat?.dy ?? 0}) rotate(${p.hat?.r ?? 0})`}><Tricorn kind="S" trim="linen" yaw={p.face.yaw} snow={p.hat?.snow} /></g>} /></g>
      </g>
    </g>
  );
};

/* ---- ПЁТР ---- */
const FUR = ["#6b4a33", "#8a6344", "#4a3122", "#a67c57", "#3a251a"];
const fur = (s: 1 | -1, seed: number) => [0, 1, 2].flatMap((j) => tufts([[s * (60 + j * 4), 64 - j * 26], [s * (150 - j * 2), 84 - j * 28], [s * (212 - j * 14), 130 - j * 30], [s * (236 - j * 16), 190 - j * 34]], (t) => [s * (0.25 + t * 0.25), 0.95], { n: 15, rows: 1, len: 78, w: 17, colors: FUR, seed: seed + j * 7, spread: 0.55 }));
const FC_L = fur(-1, 51), FC_R = fur(1, 63), FURB = (s: number) => `M${s * 40},10 C${s * 120},4 ${s * 200},40 ${s * 236},110 C${s * 262},160 ${s * 262},210 ${s * 240},232 C${s * 190},220 ${s * 176},170 ${s * 130},132 C${s * 96},112 ${s * 60},104 ${s * 44},92 Z`;
const CLOAK = "M-130,20 C-230,60 -262,170 -276,330 C-292,560 -318,800 -330,940 C-200,990 200,990 330,940 C318,800 292,560 276,330 C262,170 230,60 130,20 Z";
const COAT_P = "M-120,10 C-172,24 -200,64 -202,120 L-180,420 L-250,860 C-160,900 160,900 250,860 L180,420 L202,120 C200,64 172,24 120,10 Q0,56 -120,10 Z";
export type TsarP = BodyP & { hid?: number; cloak?: "closed" | "open"; front?: "L" | "R" | "both"; hide?: "L" | "R"; only?: "L" | "R"; al?: number };
/** hid=1 — закутан: шарф до глаз, шляпа надвинута; cloak closed — запахнут в епанчу */
export const Tsar: React.FC<{ id: string; p: TsarP }> = ({ id, p }) => {
  const b = p.br ?? 0, hid = p.hid ?? 0, s = p.step ?? { lx: 0, ly: 0, rx: 0, ry: 0 }, cl = p.cloak ?? "open", y = p.face.yaw ?? 0;
  const al = p.al ?? 1, A = { len: [190 * al, 184 * al] as [number, number], w: [112, 102, 88] as [number, number, number], fill: "url(#greenS)", cuff: "url(#red)", big: true };
  const aL = <Arm sh={[-164, 92 - b * 3]} a={p.L} bend={1} {...A} />, aR = <Arm sh={[164, 92 - b * 3]} a={p.R} bend={-1} {...A} />, fr = p.front;
  const arms = <>{p.hide !== "L" && fr !== "L" && fr !== "both" && aL}{p.hide !== "R" && fr !== "R" && fr !== "both" && aR}</>;
  if (p.only) return <g transform={`rotate(${p.lean ?? 0} 0 1120)`}>{p.only === "L" ? aL : aR}</g>;
  return (
    <g transform={`rotate(${p.lean ?? 0} 0 1120)`}>
      {p.legs !== false && <g transform={`rotate(${-(p.lean ?? 0)} 0 1120)`}><Boot x={-96 + s.lx} y={1120 + s.ly} s={-1} tall k={s.ls} /><Boot x={96 + s.rx} y={1120 + s.ry} s={1} tall k={s.rs} /></g>}
      <Cut d={CLOAK} fill="url(#cloakD)" tex="wvd" sw={9} />
      <g transform={`translate(0,${-b * 2.5}) scale(${1 + b * 0.007},1)`}>
        <Cut d={COAT_P} fill="url(#green)" tex="wv" sw={9}>
          <path d="M-66,26 C-40,46 40,46 66,26 L46,430 L110,884 H-110 L-46,430 Z" fill="url(#red)" /><path d="M-66,26 C-40,46 40,46 66,26 L46,430 L110,884 H-110 L-46,430 Z" fill="url(#wv)" />
          <path d="M-66,26 L-46,430 L-110,888 M66,26 L46,430 L110,888" fill="none" stroke={INK} strokeWidth={30} /><path d="M-76,26 L-56,430 L-120,888 M76,26 L56,430 L120,888" fill="none" stroke="url(#gold)" strokeWidth={18} /><path d="M-76,26 L-56,430 L-120,888 M76,26 L56,430 L120,888" fill="none" stroke="#9a5c12" strokeWidth={4} strokeDasharray="4 11" />
          <path d="M-246,838 C-190,862 -150,870 -118,874 M246,838 C190,862 150,870 118,874" fill="none" stroke="url(#gold)" strokeWidth={14} />
          <path d="M-128,520 L-196,534 L-206,588 L-138,572 Z M128,520 L196,534 L206,588 L138,572 Z" fill="url(#greenS)" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        </Cut>
        {[96, 156, 216, 276, 336, 396].map((v) => <Btn key={v} x={0} y={v} r={12} />)}{[110, 178, 246, 314, 382].map((v) => <React.Fragment key={v}><Btn x={-98 + v * 0.05} y={v} r={12} /><Btn x={98 - v * 0.05} y={v} r={12} /></React.Fragment>)}
        {/* голубая лента и звезда */}
        <Cut d="M-150,24 L-96,10 L176,372 L164,436 Z" fill="url(#sash)" tex="wvf" sw={7}><path d="M-122,20 L168,404" stroke="#dcecff" strokeWidth={5} opacity={0.7} /></Cut>
        <g transform="translate(-120,232)">{Array.from({ length: 16 }, (_, i) => <path key={i} d={`M-9,-20 L0,${i % 2 ? -46 : -60} L9,-20 Z`} transform={`rotate(${i * 22.5})`} fill={i % 2 ? "#f0bd45" : "#f6f3ee"} stroke={INK} strokeWidth={4} strokeLinejoin="round" />)}<circle r={25} fill="#3f83dc" stroke={INK} strokeWidth={5} /><path d="M-11,-11 L11,11 M11,-11 L-11,11" stroke="#fff" strokeWidth={7} strokeLinecap="round" /></g>
        <Cut d="M-184,420 C-60,456 60,456 184,420 L188,466 C60,502 -60,502 -188,466 Z" fill="url(#leather)" tex="wvd" sw={8} /><rect x={-42} y={434} width={84} height={66} rx={9} fill="url(#gold)" stroke={INK} strokeWidth={7} /><rect x={-22} y={452} width={44} height={30} rx={4} fill="#5b3518" stroke={INK} strokeWidth={5} />
      </g>
      {/* епанча: полы */}
      {cl === "closed" ? <g>{<Cut d="M-130,20 C-232,60 -264,170 -278,330 C-294,560 -320,800 -332,940 C-220,985 -60,990 46,972 C20,760 16,420 30,120 L20,40 Z" fill="url(#cloak)" tex="wv" sw={9}><path d="M-190,160 C-216,380 -230,660 -246,930 M-110,180 C-120,440 -126,700 -130,960 M-40,200 C-46,500 -40,760 -24,970" fill="none" stroke="#150c20" strokeWidth={8} opacity={0.6} strokeLinecap="round" /><path d="M-206,170 C-232,390 -246,670 -262,920" fill="none" stroke="#a08bbd" strokeWidth={6} opacity={0.35} strokeLinecap="round" /></Cut>}<Cut d="M130,20 C232,60 264,170 278,330 C294,560 320,800 332,940 C220,985 120,990 40,974 C16,760 12,420 22,120 L30,40 Z" fill="url(#cloak)" tex="wv" sw={9}><path d="M190,160 C216,380 230,660 246,930 M110,180 C120,440 130,700 140,960" fill="none" stroke="#150c20" strokeWidth={8} opacity={0.6} strokeLinecap="round" /></Cut></g>
        : ([-1, 1] as const).map((q) => <g key={q} transform={`scale(${q},1)`}><Cut d="M124,18 C232,60 264,170 278,330 C294,560 320,800 332,940 C300,958 270,964 244,968 C262,720 244,420 206,210 C190,130 160,70 124,18 Z" fill="url(#cloak)" tex="wv" sw={9}><path d="M236,200 C262,400 280,660 290,940" fill="none" stroke="#150c20" strokeWidth={8} opacity={0.6} strokeLinecap="round" /></Cut></g>)}
      {cl !== "closed" && arms}
      <g><path d={FURB(-1)} fill="#4a3122" stroke={INK} strokeWidth={9} strokeLinejoin="round" /><path d={FURB(1)} fill="#4a3122" stroke={INK} strokeWidth={9} strokeLinejoin="round" /><Tufts t={FC_L} sw={3.4} ink="#24120a" /><Tufts t={FC_R} sw={3.4} ink="#24120a" /></g>
      <g transform={`translate(0,${-b * 2})`}><Cut d="M-74,-26 C-30,14 30,14 74,-26 L82,26 C30,62 -30,62 -82,26 Z" fill="url(#linen)" sw={7} />{!hid && <path d="M-10,42 L-62,136 L-24,122 L0,150 L22,120 L60,132 L12,42 Z" fill="url(#linen)" stroke={INK} strokeWidth={7} strokeLinejoin="round" />}</g>
      <g transform={`translate(${p.hx ?? 0},${-208 + (p.hy ?? 0) - b * 3}) rotate(${p.hr ?? 0} 0 200)`}>
        <Face who="P" id={id} p={p.face} muffled={hid > 0} bald={hid > 0} back={hid > 0 ? <path d="M-150,300 C-250,250 -286,80 -262,-70 C-250,-150 -190,-190 0,-196 C190,-190 250,-150 262,-70 C286,80 250,250 150,300 Z" fill="url(#cloakD)" stroke={INK} strokeWidth={9} /> : undefined} over={hid > 0 ? <><path d="M-178,-112 H178 L172,50 C90,74 -90,74 -172,50 Z" fill="#170b14" opacity={0.93} />{([-1, 1] as const).map((q) => { const o = 1 - Math.min(1, p.face.lid ?? 0); return <g key={q} transform={`translate(${q * 72 + y * 44 + (p.face.gx ?? 0) * 12},${-6 + (p.face.gy ?? 0) * 9}) rotate(${q * (p.face.browA ?? 0) * 12})`}><ellipse rx={25} ry={11 * o} fill="#fff3d6" /><circle r={8.5 * Math.min(1, o * 1.4)} fill="#3a1a0a" /></g>; })}<Scarf y={y} f={p.f} open={p.face.mouth?.open ?? 0} /></> : undefined} hat={<g transform={`translate(0,${(p.hat?.dy ?? 0) + hid * 92}) rotate(${p.hat?.r ?? 0})`}><Tricorn kind="P" trim="gold" yaw={y} snow={p.hat?.snow} /></g>} />
      </g>
      {(fr === "L" || fr === "both") && aL}{(fr === "R" || fr === "both") && aR}
    </g>
  );
};
/** шарф на лице: вязка, два витка и хвост */
export const Scarf: React.FC<{ y: number; f: number; open: number }> = ({ y, f, open }) => {
  const m = y * 30, o = open * 20;
  const A = `M-206,${62} C-150,${30} ${-60 + m},${36} ${m},${26} C${60 + m},${36} 150,30 206,62 C216,110 204,150 190,172 C110,${206 + o} -110,${206 + o} -190,172 C-204,150 -216,110 -206,62 Z`;
  const B = `M-198,${150} C-120,${186 + o} 120,${186 + o} 198,150 C220,190 214,236 190,262 C110,${304 + o} -110,${304 + o} -190,262 C-214,236 -220,190 -198,150 Z`;
  return <g><g transform={`rotate(${Math.sin(f * 0.11) * 3} 130 250)`}><Cut d="M84,246 L188,232 C206,330 200,420 214,520 L112,534 C96,440 100,340 84,246 Z" fill="url(#scarf)" tex="knit" sw={9}><path d="M98,420 L210,408 M102,456 L212,444" stroke="#a5261f" strokeWidth={17} /></Cut>{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${118 + i * 18},${532 - i * 2} l${3 - i},46`} stroke={INK} strokeWidth={13} strokeLinecap="round" />)}{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${118 + i * 18},${532 - i * 2} l${3 - i},44`} stroke="#e29a38" strokeWidth={6.5} strokeLinecap="round" />)}</g>
    <Cut d={B} fill="url(#scarf)" tex="knit" sw={9}><path d={`M-196,206 C-110,${246 + o} 110,${246 + o} 196,206`} fill="none" stroke="#a5261f" strokeWidth={20} opacity={0.85} /></Cut>
    <Cut d={A} fill="url(#scarf)" tex="knit" sw={9}><path d={`M-206,112 C-110,${92 + o * 0.5} 110,${92 + o * 0.5} 206,112`} fill="none" stroke="#a5261f" strokeWidth={20} opacity={0.85} /><path d={`M-180,70 C-120,50 ${-50 + m},54 ${m},44`} fill="none" stroke="#ffe3a8" strokeWidth={6} opacity={0.6} strokeLinecap="round" /></Cut></g>;
};

/** часовой со спины — передний план */
export const SentryBack: React.FC<{ br?: number; hr?: number; snow?: number }> = ({ br = 0, hr = 0, snow = 1 }) => (
  <g>
    <g transform={`translate(0,${-br * 2})`}><g transform="translate(236,150) rotate(-85)"><Musket /></g><Cut d="M-130,0 C-230,40 -256,150 -272,330 C-286,470 -298,620 -300,760 H300 C298,620 286,470 272,330 C256,150 230,40 130,0 Z" fill="url(#red)" tex="wv" sw={10}><path d="M-120,120 C-150,330 -166,560 -170,760 M0,150 V760 M120,120 C150,330 166,560 170,760" fill="none" stroke="#5a0d17" strokeWidth={10} opacity={0.6} strokeLinecap="round" /></Cut><Cut d="M-130,-14 C-60,20 60,20 130,-14 L150,40 C70,92 -70,92 -150,40 Z" fill="url(#redD)" tex="wv" sw={9} /></g>
    <g transform={`translate(0,${-196 - br * 3}) rotate(${hr} 0 190)`}>
      <Cut d="M-186,-60 C-196,-230 196,-230 186,-60 C196,70 134,206 0,214 C-134,206 -196,70 -186,-60 Z" fill="#c56c22" sw={9}>{[-140, -100, -60, -20, 20, 60, 100, 140].map((x) => <path key={x} d={`M${x},-120 C${x * 1.1},0 ${x * 0.7},110 ${x * 0.16},190`} fill="none" stroke={x % 80 ? "#8d4416" : "#f0b060"} strokeWidth={7} opacity={0.75} strokeLinecap="round" />)}</Cut>
      {([-1, 1] as const).map((s) => <path key={s} d={`M${s * 180},-44 C${s * 214},-66 ${s * 240},-40 ${s * 236},0 C${s * 232},44 ${s * 200},64 ${s * 172},50 Z`} fill="url(#skinS)" stroke={INK} strokeWidth={8} strokeLinejoin="round" />)}
      <Cut d="M-26,170 C-40,250 -30,340 0,400 C30,340 40,250 26,170 Z" fill="#c56c22" sw={8}><path d="M-10,190 C-16,260 -10,320 0,370 M12,190 C18,260 10,310 4,350" fill="none" stroke="#8d4416" strokeWidth={5} /></Cut><path d="M-8,192 C-30,160 -84,164 -74,196 C-84,232 -30,226 -8,200 C14,226 84,232 74,196 C84,164 30,160 8,192 Z" fill="url(#felt)" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <g transform="translate(0,-4)"><Tricorn kind="S" trim="linen" snow={snow} bare /></g>
    </g>
  </g>
);

/** Пётр со спины: епанча, кудри, треуголка */
export const TsarBack: React.FC<{ br?: number; hr?: number; lean?: number; step?: { lx: number; ly: number; rx: number; ry: number } }> = ({ br = 0, hr = 0, lean = 0, step: s = { lx: 0, ly: 0, rx: 0, ry: 0 } }) => (
  <g transform={`rotate(${lean} 0 1120)`}>
    <Boot x={-90 + s.lx} y={1120 + s.ly} s={-1} tall /><Boot x={90 + s.rx} y={1120 + s.ry} s={1} tall />
    <Cut d={CLOAK} fill="url(#cloak)" tex="wv" sw={9}><path d="M-170,160 C-206,420 -226,700 -240,950 M-70,180 C-84,460 -90,720 -92,970 M60,180 C76,460 82,720 86,970 M166,160 C204,420 226,700 240,950" fill="none" stroke="#150c20" strokeWidth={9} opacity={0.6} strokeLinecap="round" /><path d="M-186,180 C-222,430 -242,700 -256,930" fill="none" stroke="#a08bbd" strokeWidth={6} opacity={0.35} strokeLinecap="round" /></Cut>
    <g><path d={FURB(-1)} fill="#4a3122" stroke={INK} strokeWidth={9} /><path d={FURB(1)} fill="#4a3122" stroke={INK} strokeWidth={9} /><path d="M-130,20 C-60,-10 60,-10 130,20 L120,140 C60,170 -60,170 -120,140 Z" fill="#6b4a33" stroke={INK} strokeWidth={9} strokeLinejoin="round" /><Tufts t={FC_L} sw={3.4} ink="#24120a" /><Tufts t={FC_R} sw={3.4} ink="#24120a" /></g>
    <g transform={`translate(0,${-208 - br * 3}) rotate(${hr} 0 200)`}><Cut d="M-210,-90 C-214,-230 214,-230 210,-90 C262,-52 262,18 232,44 C284,76 280,142 240,162 C288,192 276,256 222,264 C206,300 150,304 120,276 C80,306 30,302 0,280 C-30,302 -80,306 -120,276 C-150,304 -206,300 -222,264 C-276,256 -288,192 -240,162 C-280,142 -284,76 -232,44 C-262,18 -262,-52 -210,-90 Z" fill="url(#hairP)" sw={9}>{[-170, -110, -50, 10, 70, 130, 184].map((x, i) => <g key={x} fill="none" strokeLinecap="round"><path d={`M${x * 0.8},-120 C${x + 24},-40 ${x - 30},20 ${x + 8},90 C${x + 36},150 ${x - 20},190 ${x + 6},252`} stroke="#120805" strokeWidth={9} opacity={0.7} /><path d={`M${x * 0.8 + 8},-116 C${x + 32},-40 ${x - 22},20 ${x + 16},90 C${x + 44},150 ${x - 12},190 ${x + 12},246`} stroke="#8a5a3c" strokeWidth={4} opacity={i % 2 ? 0.9 : 0.5} /></g>)}</Cut><Tricorn kind="P" trim="gold" bare /></g>
  </g>
);
