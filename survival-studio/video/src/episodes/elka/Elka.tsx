import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame } from "remotion";
import { useFonts } from "../../useFonts";
import data from "./elka_data.json";

/*
 * «Как поставить ёлку, чтобы не было пожара» — переделка ролика владельца (ВСКС). Исходник 960×540 → public/elka/base.mp4
 * (апскейл 1920×1080, вшитый список стёрт delogo; вшитые имя и заголовок перекрываются нашими плашками ровно по месту).
 * Вся новая графика — здесь: интро-хук, плашка имени, бейдж-заголовок, карточки правил, иллюстрации, караоке, концовка.
 * Медиа и elka_data.json (имя, расшифровка) — в .gitignore.
 */
const FPS = 25;
const INTRO = 2.0;
const SRC = 58.4;
export const ELKA_FRAMES = Math.round((INTRO + SRC) * FPS);
const END = 52.0; // в исходнике с 52 с — статичная заставка с эмблемой, заменяем своей
const CUT_A2 = 6.56, CUT_B = 13.96, CUT_C = 48.8;

const MONT = "Montserrat", OSW = "Oswald";
const NAVY = "#0D1838", ORANGE = "#FF8A2A", RED = "#FF4B3A", YEL = "#FFD54A", GREEN = "#3FD37A";
const cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (x: number) => { const c = cl(x); return c * c * (3 - 2 * c); };
const ease = (x: number) => 1 - Math.pow(1 - cl(x), 3);
const spring = (x: number) => { const c = cl(x); return 1 - Math.exp(-7 * c) * Math.cos(9 * c); };
const win = (v: number, a: number, b: number, fi = 0.35, fo = 0.3) => sm((v - a) / fi) * (1 - sm((v - b + fo) / fo));

type W = { w: string; s: number; e: number; c?: string };
const WORDS = (data as { words: W[] }).words.filter((w) => w.w !== "—");

/* ---------- общие слои ---------- */
export const Snow: React.FC<{ frame: number; n: number; seed: string; size?: number; op?: number }> = ({ frame, n, seed, size = 1, op = 1 }) => (
  <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: op }}>
    {Array.from({ length: n }, (_, i) => {
      const sp = 1.2 + random(`${seed}v${i}`) * 2.4, r = (1.6 + random(`${seed}r${i}`) * 3.6) * size;
      const y = ((random(`${seed}y${i}`) * 1180 + frame * sp) % 1180) - 50, x = random(`${seed}x${i}`) * 1920 + Math.sin(frame / (24 + (i % 13)) + i) * 26;
      return <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.35 + 0.45 * random(`${seed}o${i}`)} />;
    })}
  </svg>
);
export const Star4: React.FC<{ x: number; y: number; s: number; c?: string; o?: number; rot?: number }> = ({ x, y, s, c = "#FFF6C8", o = 1, rot = 0 }) => (
  <path transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} d="M0 -20 C2 -6 6 -2 20 0 C6 2 2 6 0 20 C-2 6 -6 2 -20 0 C-6 -2 -2 -6 0 -20 Z" fill={c} opacity={o} />
);
export const Glass: React.FC<{ style: React.CSSProperties; children?: React.ReactNode; glow?: string }> = ({ style, children, glow }) => (
  <div style={{ position: "absolute", borderRadius: 28, background: "linear-gradient(160deg, rgba(24,40,88,0.97) 0%, rgba(10,18,44,0.97) 100%)",
    border: "2px solid rgba(255,255,255,0.14)", boxShadow: `0 18px 50px rgba(0,0,0,0.45)${glow ? `, 0 0 0 3px ${glow}, 0 0 40px ${glow}` : ""}`, ...style }}>{children}</div>
);

/* ---------- иконки ---------- */
export const TreeIcon: React.FC<{ fire?: number; lights?: number; frame: number; flames?: number }> = ({ fire = 0, lights = 1, frame, flames = 0 }) => (
  <g>
    <rect x={-12} y={78} width={24} height={30} rx={4} fill="#7A4A26" />
    {[[-95, 88, 40], [-78, 40, 0], [-60, -8, -42]].map(([w, yb, yt], i) => (
      <path key={i} d={`M ${w} ${yb} L 0 ${yt - 50} L ${-w} ${yb} Q 0 ${yb + 14} ${w} ${yb} Z`} fill={`url(#tg${i})`} stroke="#0E5A34" strokeWidth={3} />
    ))}
    {Array.from({ length: 9 }, (_, i) => {
      const xs = [-50, 30, -20, 55, -60, 10, 40, -35, 0][i], ys = [70, 66, 30, 40, 50, 0, 10, -20, 40][i];
      const on = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(frame / 5 + i * 1.7));
      return <circle key={i} cx={xs} cy={ys} r={7} fill={["#FF4A5A", YEL, "#4AB0FF", "#FF8AD0"][i % 4]} opacity={lights * on} />;
    })}
    <Star4 x={0} y={-96} s={1.1} c={YEL} />
    {flames > 0 && [[-60, 60], [50, 50], [-30, 10], [35, -5], [0, -40]].map(([fx, fy], i) => {
      const k = sm(flames * 5 - i);
      if (k <= 0) return null;
      const fl = 1 + 0.15 * Math.sin(frame / 2 + i * 2);
      return <path key={i} transform={`translate(${fx} ${fy}) scale(${k * fl})`} d="M0 10 C-16 6 -14 -12 -4 -22 C-4 -12 4 -12 2 -30 C16 -18 18 0 0 10 Z" fill="url(#flame)" />;
    })}
    {fire > 0 && <path transform={`translate(70 70) scale(${fire * (1 + 0.1 * Math.sin(frame / 2))})`} d="M0 26 C-34 20 -32 -14 -10 -38 C-10 -18 6 -20 4 -52 C34 -30 40 6 0 26 Z" fill="url(#flame)" />}
  </g>
);
export const IconDefs: React.FC = () => (
  <defs>
    <linearGradient id="tg0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2FBF6B" /><stop offset="1" stopColor="#127A42" /></linearGradient>
    <linearGradient id="tg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#38CC74" /><stop offset="1" stopColor="#168A4A" /></linearGradient>
    <linearGradient id="tg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#45DA82" /><stop offset="1" stopColor="#1A9A52" /></linearGradient>
    <linearGradient id="flame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#FF3A1A" /><stop offset="0.55" stopColor="#FF9A1A" /><stop offset="1" stopColor="#FFE85A" /></linearGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2F5FA" /><stop offset="1" stopColor="#AEB8C8" /></linearGradient>
    <linearGradient id="brick" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C8643C" /><stop offset="1" stopColor="#8A3A20" /></linearGradient>
  </defs>
);
export const Flame: React.FC<{ x: number; y: number; s: number; frame: number; seed?: number }> = ({ x, y, s, frame, seed = 0 }) => (
  <path transform={`translate(${x} ${y}) scale(${s * (1 + 0.1 * Math.sin(frame / 2 + seed))}, ${s * (1 + 0.14 * Math.sin(frame / 1.6 + seed))})`} d="M0 26 C-34 20 -32 -14 -10 -38 C-10 -18 6 -20 4 -52 C34 -30 40 6 0 26 Z" fill="url(#flame)" />
);
const Radiator: React.FC = () => (
  <g>{Array.from({ length: 6 }, (_, i) => <rect key={i} x={-66 + i * 23} y={-46} width={18} height={92} rx={9} fill="url(#metal)" stroke="#7A8698" strokeWidth={2} />)}
    <rect x={-74} y={30} width={148} height={10} rx={5} fill="#8A96A8" />
    {[0, 1, 2].map((i) => <path key={i} d={`M ${-30 + i * 30} -60 q 8 -10 0 -20 q -8 -10 0 -20`} stroke="#FF7A5A" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.8} />)}</g>
);
const Fireplace: React.FC<{ frame: number }> = ({ frame }) => (
  <g><rect x={-80} y={-60} width={160} height={110} rx={6} fill="url(#brick)" /><rect x={-92} y={-74} width={184} height={18} rx={4} fill="#5A2A18" />
    <path d="M -46 50 L -46 -10 Q 0 -44 46 -10 L 46 50 Z" fill="#1A0E0A" />
    <Flame x={-12} y={34} s={0.7} frame={frame} /><Flame x={14} y={36} s={0.55} frame={frame} seed={2} /></g>
);
const Stove: React.FC<{ frame: number }> = ({ frame }) => (
  <g><rect x={-70} y={-40} width={140} height={100} rx={10} fill="url(#metal)" stroke="#7A8698" strokeWidth={2} />
    <rect x={-52} y={-8} width={104} height={54} rx={6} fill="#2A3242" />
    <rect x={-74} y={-54} width={148} height={16} rx={5} fill="#5A6478" />
    {[-36, 36].map((x, i) => <ellipse key={i} cx={x} cy={-60} rx={24} ry={7} fill="none" stroke="#FF5A2A" strokeWidth={5} opacity={0.6 + 0.4 * Math.sin(frame / 4 + i)} />)}</g>
);
const Candle: React.FC<{ frame: number }> = ({ frame }) => (
  <g><rect x={-18} y={-30} width={36} height={90} rx={6} fill="#F4E6D0" stroke="#C8B490" strokeWidth={2} /><rect x={-2} y={-42} width={4} height={14} fill="#333" />
    <Flame x={0} y={-50} s={0.55} frame={frame} /></g>
);
const Sparkler: React.FC<{ frame: number }> = ({ frame }) => (
  <g><line x1={-40} y1={60} x2={20} y2={-30} stroke="#8A8A90" strokeWidth={6} strokeLinecap="round" />
    {Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2 + frame / 3, r = 18 + 22 * random(`sp${i}${Math.floor(frame / 2)}`);
      return <line key={i} x1={20} y1={-30} x2={20 + Math.cos(a) * r} y2={-30 + Math.sin(a) * r} stroke={i % 2 ? YEL : "#FFFFFF"} strokeWidth={3} strokeLinecap="round" />; })}
    <circle cx={20} cy={-30} r={9} fill="#FFF6C0" /></g>
);
const Door: React.FC<{ open: number }> = ({ open }) => (
  <g><rect x={-62} y={-96} width={124} height={190} rx={6} fill="#3A2A1E" />
    <rect x={-56} y={-90} width={112} height={180} fill="#FFF2C8" opacity={open} />
    <path d={`M -56 -90 L ${-56 + 112 * (1 - open * 0.7)} ${-90 + open * 12} L ${-56 + 112 * (1 - open * 0.7)} ${90 - open * 12} L -56 90 Z`} fill="#9A6A40" stroke="#6A4628" strokeWidth={3} />
    <rect x={-48} y={-132} width={96} height={30} rx={5} fill={GREEN} /><text x={0} y={-110} textAnchor="middle" fontFamily={OSW} fontWeight={700} fontSize={22} fill="#FFFFFF">ВЫХОД</text></g>
);
export const Runner: React.FC<{ frame: number }> = ({ frame }) => {
  const p = Math.sin(frame / 2.5);
  return (<g stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" fill="none">
    <circle cx={6} cy={-58} r={12} fill="#FFFFFF" stroke="none" />
    <line x1={2} y1={-42} x2={-6} y2={4} />
    <line x1={0} y1={-34} x2={22 * p} y2={-12} /><line x1={0} y1={-34} x2={-22 * p} y2={-14} />
    <line x1={-6} y1={4} x2={18 * p} y2={40} /><line x1={-6} y1={4} x2={-18 * p} y2={40} />
  </g>);
};
export const Slash: React.FC<{ k: number; r?: number }> = ({ k, r = 92 }) => k <= 0 ? null : (
  <g opacity={cl(k * 3)}><circle r={r} fill="none" stroke={RED} strokeWidth={12} strokeDasharray={`${Math.PI * 2 * r * ease(k)} 9999`} transform="rotate(-90)" />
    <line x1={-r * 0.7} y1={-r * 0.7} x2={-r * 0.7 + r * 1.4 * ease((k - 0.3) / 0.7)} y2={-r * 0.7 + r * 1.4 * ease((k - 0.3) / 0.7)} stroke={RED} strokeWidth={12} strokeLinecap="round" /></g>
);
export const Check: React.FC<{ k: number; r?: number }> = ({ k, r = 40 }) => (
  <g transform={`scale(${spring(k)})`}><circle r={r} fill={GREEN} /><path d={`M ${-r * 0.45} 0 L ${-r * 0.1} ${r * 0.35} L ${r * 0.5} ${-r * 0.35}`} stroke="#FFFFFF" strokeWidth={r * 0.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
);

/* ---------- интро ---------- */
const Intro: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  if (t > INTRO + 0.35) return null;
  const out = sm((t - 1.55) / 0.5);
  const w1 = ["КАК", "ПОСТАВИТЬ", "ЁЛКУ,"], w2 = ["ЧТОБЫ", "НЕ", "БЫЛО"];
  const word = (s: string, i: number, d: number, col = "#FFFFFF") => {
    const k = spring((t - d - i * 0.07) / 0.45);
    return <span key={s} style={{ display: "inline-block", margin: "0 14px", color: col, opacity: cl(k * 2), transform: `translateY(${(1 - k) * 60}px) scale(${0.6 + 0.4 * k})` }}>{s}</span>;
  };
  const fk = spring((t - 0.75) / 0.45), shake = t > 0.75 && t < 1.15 ? Math.sin(t * 90) * 10 * (1.15 - t) / 0.4 : 0;
  const slash = (t - 1.05) / 0.35;
  return (
    <AbsoluteFill style={{ opacity: 1 - out, transform: `translate(${out * 560 + shake}px, ${-out * 420}px) scale(${1 - 0.6 * out})`, transformOrigin: "50% 50%" }}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <IconDefs />
        <circle cx={960} cy={300} r={230 * spring(t / 0.6)} fill="url(#flame)" opacity={0.12 + 0.1 * fk} />
        <g transform={`translate(960 320) scale(${1.65 * spring(t / 0.55)})`}><TreeIcon frame={frame} fire={fk} /></g>
        <g transform="translate(1075 410)"><Slash k={slash} r={70} /></g>
        {Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, p = cl((t - 0.1) / 0.9), r = 120 + 260 * ease(p);
          return <Star4 key={i} x={960 + Math.cos(a) * r} y={320 + Math.sin(a) * r * 0.8} s={0.7 * (1 - p)} c={i % 2 ? YEL : "#FFFFFF"} rot={p * 180} />; })}
      </svg>
      <div style={{ position: "absolute", top: 600, left: 0, right: 0, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: 108, lineHeight: 1.05, textShadow: "0 8px 0 rgba(0,0,0,.35), 0 0 40px rgba(0,0,0,.5)" }}>
        <div>{w1.map((s, i) => word(s, i, 0.05))}</div>
        <div>{w2.map((s, i) => word(s, i, 0.3))}{word("ПОЖАРА", 3, 0.3, ORANGE)}</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- плашки ---------- */
const NamePlate: React.FC<{ t: number; v: number }> = ({ t, v }) => {
  const k = spring((t - 1.5) / 0.5), out = ease((v - CUT_A2) / 0.3);
  if (k <= 0 || out >= 1) return null;
  const name = (data as { name: string }).name, role = (data as { role: string }).role;
  return (
    <Glass style={{ left: 68, top: 794, width: 996, height: 208, transform: `translateX(${(1 - k) * -1100}px) translateY(${out * 260}px)`, opacity: 1 - out, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 16, background: `linear-gradient(${ORANGE}, ${RED})` }} />
      <Img src={staticFile("elka/emblem.png")} style={{ position: "absolute", left: 44, top: 26, width: 156, height: 156, transform: `rotate(${(1 - k) * -90}deg)` }} />
      <div style={{ position: "absolute", left: 228, top: 38, fontFamily: MONT, fontWeight: 900, fontSize: 66, color: "#FFFFFF", whiteSpace: "nowrap" }}>{name}</div>
      <div style={{ position: "absolute", left: 230, top: 128, fontFamily: OSW, fontWeight: 600, fontSize: 44, letterSpacing: 3, color: ORANGE, textTransform: "uppercase" }}>{role}</div>
      <div style={{ position: "absolute", top: 0, bottom: 0, width: 160, left: -200 + ((t * 420) % 1600), background: "linear-gradient(90deg, transparent, rgba(255,255,255,.12), transparent)", transform: "skewX(-20deg)" }} />
    </Glass>
  );
};
const TitleBadge: React.FC<{ t: number; v: number; frame: number }> = ({ t, v, frame }) => {
  const k = spring((t - 1.75) / 0.5), out = sm((v - END) / 0.3);
  if (k <= 0 || out >= 1) return null;
  const sweep = ((t - 3) % 7) / 1.2;
  return (
    <Glass style={{ left: 1172, top: 12, width: 736, height: 152, transform: `scale(${0.7 + 0.3 * k})`, transformOrigin: "100% 0%", opacity: cl(k * 2) * (1 - out), overflow: "hidden" }}>
      <svg viewBox="0 0 160 160" width={128} height={128} style={{ position: "absolute", left: 14, top: 12 }}>
        <IconDefs /><g transform="translate(80 92) scale(0.62)"><TreeIcon frame={frame} /></g>
        <g transform="translate(118 118)"><circle r={26} fill={RED} /><path d="M -11 -11 L 11 11 M 11 -11 L -11 11" stroke="#FFF" strokeWidth={7} strokeLinecap="round" /></g>
      </svg>
      <div style={{ position: "absolute", left: 150, top: 22, fontFamily: MONT, fontWeight: 800, fontSize: 44, lineHeight: 1.14, color: "#FFFFFF" }}>
        Как поставить ёлку,<br />чтобы не было <span style={{ color: ORANGE }}>пожара</span>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 5, background: `linear-gradient(90deg, ${ORANGE}, ${YEL}, ${GREEN}, #4AB0FF, ${ORANGE})`, backgroundSize: "200% 100%", backgroundPosition: `${(frame * 2) % 200}% 0` }} />
      {sweep > 0 && sweep < 1 && <div style={{ position: "absolute", top: -20, bottom: -20, width: 120, left: -160 + sweep * 1000, background: "linear-gradient(90deg, transparent, rgba(255,255,255,.18), transparent)", transform: "skewX(-20deg)" }} />}
    </Glass>
  );
};

/* ---------- правила ---------- */
const RULES = [
  { at: 14.1, text: "Подальше от горячего" },
  { at: 29.55, text: "Никакого огня рядом" },
  { at: 39.55, text: "Не загораживай выход" },
];
const RulesPanel: React.FC<{ v: number; frame: number }> = ({ v, frame }) => {
  const vis = win(v, CUT_B, CUT_C + 0.05, 0.4, 0.3);
  if (vis <= 0) return null;
  const active = RULES.reduce((a, r, i) => (v >= r.at ? i : a), -1);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: vis }}>
      <div style={{ position: "absolute", left: 1196, top: 196, fontFamily: OSW, fontWeight: 700, fontSize: 40, letterSpacing: 6, color: YEL, textShadow: "0 3px 10px rgba(0,0,0,.6)", opacity: sm((v - CUT_B) / 0.4) }}>
        3 ПРАВИЛА ДЛЯ ЁЛКИ
      </div>
      {RULES.map((r, i) => {
        const k = spring((v - r.at) / 0.55);
        if (k <= 0) return null;
        const on = i === active, done = i < active;
        const pulse = on && v > 41.8 && v < 42.8 && i === 2 ? 1 + 0.04 * Math.sin((v - 41.8) * 18) : 1;
        return (
          <Glass key={i} glow={on ? "rgba(255,138,42,0.55)" : undefined}
            style={{ left: 1196, top: 256 + i * 146, width: 690, height: 124, opacity: (done ? 0.78 : 1) * cl(k * 2), transform: `translateX(${(1 - k) * 420}px) scale(${pulse})` }}>
            <svg viewBox="-50 -50 100 100" width={92} height={92} style={{ position: "absolute", left: 18, top: 16 }}>
              {done ? <Check k={(v - RULES[i + 1].at) / 0.4} r={44} /> : (<g>
                <circle r={44} fill={on ? ORANGE : "#46506A"} /><text y={17} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={50} fill="#FFFFFF">{i + 1}</text></g>)}
            </svg>
            <div style={{ position: "absolute", left: 128, top: 34, fontFamily: MONT, fontWeight: 900, fontSize: 39, color: "#FFFFFF", whiteSpace: "nowrap" }}>{r.text}</div>
          </Glass>
        );
      })}
      <Stage v={v} frame={frame} />
    </div>
  );
};
/* иллюстрации под карточками: x 1196..1886, y 712..930 */
const Stage: React.FC<{ v: number; frame: number }> = ({ v, frame }) => {
  const X = 1196, Y = 712, Wd = 690, H = 220;
  const scene = (a: number, b: number) => win(v, a, b, 0.35, 0.35);
  const pop = (at: number) => spring((v - at) / 0.45);
  const label = (txt: string, x: number, y: number, k: number, col = "#FFFFFF", size = 30) =>
    <text x={x} y={y} textAnchor="middle" fontFamily={OSW} fontWeight={700} fontSize={size} fill={col} opacity={cl(k * 2)} letterSpacing={1}>{txt}</text>;
  const s1 = scene(16.4, 19.75), s2 = scene(19.6, 26.35), s3 = scene(26.35, 29.45), s4 = scene(31.45, 35.4), s5 = scene(35.45, 39.5), s6 = scene(39.9, 48.8);
  const any = Math.max(s1, s2, s3, s4, s5, s6);
  return (
    <div style={{ position: "absolute", left: X, top: Y, width: Wd, height: H, opacity: any }}>
      <Glass style={{ inset: 0, borderRadius: 30 }} />
      <svg viewBox={`0 0 ${Wd} ${H}`} width={Wd} height={H} style={{ position: "absolute", inset: 0 }}>
        <IconDefs />
        {s1 > 0 && <g opacity={s1}>
          {label("НЕ СТАВЬ РЯДОМ С:", Wd / 2, 40, 1, YEL, 32)}
          {[["батареей", 17.9], ["камином", 18.56], ["плитой", 19.1]].map(([n, at], i) => {
            const k = pop(at as number), x = 115 + i * 230;
            return <g key={i}><g transform={`translate(${x} 116) scale(${0.82 * k})`}>{i === 0 ? <Radiator /> : i === 1 ? <Fireplace frame={frame} /> : <Stove frame={frame} />}</g>
              {label(n as string, x, 206, k)}</g>;
          })}
        </g>}
        {s2 > 0 && <g opacity={s2}>
          {v < 20.4 ? <text x={Wd / 2} y={140} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={84 * spring((v - 19.62) / 0.4)} fill={YEL}>ПОЧЕМУ?</text> : <g>
            {/* градусник → реакция → ёлка горит */}
            <g transform="translate(110 110)" opacity={cl(pop(20.9) * 2)}>
              <rect x={-14} y={-70} width={28} height={120} rx={14} fill="#FFFFFF" /><circle cy={62} r={26} fill={RED} />
              <rect x={-7} y={60 - 120 * sm((v - 21.0) / 1.2)} width={14} height={120 * sm((v - 21.0) / 1.2)} rx={7} fill={RED} />
              {label("жар", 0, 112, 1, "#FFB0A0", 26)}
            </g>
            <path d="M 175 100 L 245 100" stroke="#FFFFFF" strokeWidth={6} strokeDasharray={`${70 * ease((v - 22.0) / 0.4)} 99`} />
            <g transform="translate(345 105)" opacity={cl(pop(22.4) * 2)}>
              <path d="M -22 -60 L -22 -14 L -60 56 Q -62 70 -46 70 L 46 70 Q 62 70 60 56 L 22 -14 L 22 -60 Z" fill="rgba(255,255,255,.12)" stroke="#FFFFFF" strokeWidth={5} />
              <path d="M -40 30 L 40 30 L 56 60 Q 58 66 48 66 L -48 66 Q -58 66 -56 60 Z" fill="#FF7A3A" />
              {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={-24 + i * 12} cy={40 - ((frame * 2 + i * 13) % 60)} r={5} fill="#FFD0A0" opacity={0.8} />)}
              {label("реакция", 0, 107, 1, "#FFD0A0", 26)}
            </g>
            <path d="M 420 100 L 490 100" stroke="#FFFFFF" strokeWidth={6} strokeDasharray={`${70 * ease((v - 24.0) / 0.4)} 99`} />
            <g transform="translate(580 118) scale(0.72)" opacity={cl(pop(24.2) * 2)}><TreeIcon frame={frame} flames={sm((v - 25.6) / 0.8)} /></g>
          </g>}
        </g>}
        {s3 > 0 && <g opacity={s3} transform={`translate(${v < 27.2 ? Math.sin(v * 80) * 6 * (27.2 - v) : 0} 0)`}>
          <g transform={`translate(345 58) scale(${0.62 * spring((v - 26.5) / 0.4)})`}>
            <path d="M 0 -56 L 54 44 L -54 44 Z" fill={YEL} stroke="#C89A10" strokeWidth={5} strokeLinejoin="round" />
            <rect x={-6} y={-24} width={12} height={40} rx={5} fill="#2A2A2A" /><circle cy={30} r={7} fill="#2A2A2A" /></g>
          <text x={345} y={150} textAnchor="middle" fontFamily={OSW} fontWeight={700} fontSize={60 * (0.8 + 0.2 * spring((v - 26.95) / 0.4))} fill={RED} opacity={cl((v - 26.95) * 4)}
            style={{ filter: `drop-shadow(0 0 ${10 + 8 * Math.sin(frame / 3)}px rgba(255,80,40,.8))` }}>САМОВОСПЛАМЕНЕНИЕ</text>
          {label("это реально опасно", 345, 200, cl((v - 28.3) * 3), "#FFFFFF", 32)}
        </g>}
        {s4 > 0 && <g opacity={s4}>
          {[["свечи", 31.6], ["бенгальские огни", 32.1]].map(([n, at], i) => {
            const k = pop(at as number), x = 190 + i * 310;
            return <g key={i}><g transform={`translate(${x} 100) scale(${0.85 * k})`}>{i === 0 ? <Candle frame={frame} /> : <Sparkler frame={frame} />}<Slash k={(v - 32.8 - i * 0.15) / 0.45} r={80} /></g>
              {label(n as string, x, 200, k, "#FFFFFF", 30)}</g>;
          })}
        </g>}
        {s5 > 0 && <g opacity={s5}>
          <g transform="translate(140 118) scale(0.85)"><TreeIcon frame={frame} flames={sm((v - 36.8) / 2.0)} /></g>
          {label("одно неловкое движение —", 440, 76, cl((v - 35.6) * 3), "#FFFFFF", 34)}
          {label("и огонь уже на ветках", 440, 132, cl((v - 36.8) * 3), ORANGE, 44)}
          {label("за считаные секунды", 440, 182, cl((v - 37.6) * 3), "#FFB0A0", 30)}
        </g>}
        {s6 > 0 && <g opacity={s6}>
          {(() => {
            const push = ease((v - 40.6) / 0.8), run = cl((v - 43.5) / 1.8);
            return <g>
              <g transform={`translate(600 124) scale(${0.95 * spring((v - 39.9) / 0.5)})`}><Door open={sm((v - 41.2) / 0.6)} /></g>
              <path d="M 300 196 L 560 196" stroke={GREEN} strokeWidth={6} strokeDasharray="16 14" opacity={push} strokeDashoffset={-frame * 2} />
              <g transform={`translate(${600 - push * 215} ${122}) scale(${0.58 * spring((v - 39.9) / 0.5)})`}><TreeIcon frame={frame} /></g>
              {push >= 1 && <g transform="translate(445 40)"><Check k={(v - 41.5) / 0.4} r={20} /></g>}
              {run > 0 && run < 1 && <g transform={`translate(${300 + run * 290} 150) scale(0.85)`} opacity={1 - sm((run - 0.85) / 0.15)}><Runner frame={frame} /></g>}
              {label("путь к выходу —", 150, 84, push, "#FFFFFF", 32)}
              {label("СВОБОДЕН", 150, 136, push, GREEN, 50)}
            </g>;
          })()}
        </g>}
      </svg>
    </div>
  );
};

/* до списка (кадр A2, справа от Вари): стикеры */
const Stickers: React.FC<{ v: number; frame: number }> = ({ v, frame }) => {
  const a = win(v, 8.1, 10.7), b = win(v, 10.75, CUT_B + 0.05, 0.35, 0.25), c = win(v, 12.6, CUT_B + 0.05, 0.35, 0.25);
  return (
    <>
      {a > 0 && <Glass style={{ left: 1470, top: 330, width: 410, height: 124, opacity: a, transform: `rotate(-3deg) scale(${0.8 + 0.2 * spring((v - 8.1) / 0.5)})` }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: MONT, fontWeight: 900, fontSize: 40, color: YEL, textAlign: "center", lineHeight: 1.05 }}><div>красиво<br />и празднично</div></div>
      </Glass>}
      {b > 0 && <Glass glow="rgba(255,75,58,.5)" style={{ left: 1470, top: 330, width: 410, height: 124, opacity: b, transform: `rotate(2deg) scale(${0.8 + 0.2 * spring((v - 10.75) / 0.5)})` }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: MONT, fontWeight: 900, fontSize: 38, color: "#FFFFFF", textAlign: "center", lineHeight: 1.05 }}><div>праздник —<br /><span style={{ color: RED }}>не проблема</span></div></div>
      </Glass>}
      {c > 0 && <div style={{ position: "absolute", left: 1470, top: 500, width: 410, height: 150, opacity: c }}>
        <svg viewBox="0 0 410 150" width={410} height={150}>{[0, 1, 2].map((i) => { const k = spring((v - 12.9 - i * 0.22) / 0.45);
          return <g key={i} transform={`translate(${75 + i * 130} 75) scale(${k})`}><circle r={56} fill={ORANGE} stroke="#FFFFFF" strokeWidth={5} />
            <text y={22} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={64} fill="#FFFFFF">{i + 1}</text></g>; })}</svg>
      </div>}
      {/* искры на ёлке слева (кадр A2) */}
      {v > CUT_A2 && v < CUT_B && <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <circle cx={228} cy={418} r={70} fill={YEL} opacity={0.18 + 0.12 * Math.sin(frame / 4)} style={{ filter: "blur(20px)" }} />
        {Array.from({ length: 16 }, (_, i) => { const x = 110 + random(`tx${i}`) * 300, y = 470 + random(`ty${i}`) * 560, tw = Math.sin(frame / 4 + i * 2.3);
          return tw > 0.3 ? <Star4 key={i} x={x} y={y} s={0.5 + 0.6 * tw} o={(tw - 0.3) * 1.4} /> : null; })}
      </svg>}
    </>
  );
};

/* прощание (кадр C) */
const Farewell: React.FC<{ v: number }> = ({ v }) => {
  const k = win(v, 50.2, END + 0.3, 0.4, 0.3);
  if (k <= 0) return null;
  const s = spring((v - 50.2) / 0.6);
  return (
    <div style={{ position: "absolute", left: 1430, top: 360, width: 470, textAlign: "center", opacity: k, transform: `translateY(${(1 - s) * 50}px)`, fontFamily: MONT, fontWeight: 900, color: "#FFFFFF", textShadow: "0 4px 18px rgba(0,0,0,.6)" }}>
      <div style={{ fontSize: 50, lineHeight: 1.08, whiteSpace: "nowrap" }}>Берегите себя<br />и своих близких</div>
      <svg viewBox="-40 -40 80 70" width={90} height={80} style={{ marginTop: 12, transform: `scale(${1 + 0.08 * Math.sin(v * 8)})` }}><path d="M0 22 C-40 0 -26 -34 0 -14 C26 -34 40 0 0 22 Z" fill={RED} /></svg>
    </div>
  );
};

/* караоке */
const PHRASES: W[][] = (() => {
  const out: W[][] = []; let cur: W[] = [];
  WORDS.forEach((w, i) => {
    cur.push(w);
    const nx = WORDS[i + 1];
    const len = cur.reduce((a, x) => a + x.w.length + 1, 0);
    if (/[.,!?]$/.test(w.w) && cur.length >= 2 || cur.length >= 4 || len + (nx ? nx.w.length : 0) > 27 || !nx || (nx && nx.s - w.e > 0.5)) { out.push(cur); cur = []; }
  });
  return out;
})();
const Captions: React.FC<{ v: number }> = ({ v }) => {
  if (v >= END - 0.05) return null;
  const idx = PHRASES.findIndex((p, i) => v >= p[0].s - 0.12 && v < (PHRASES[i + 1] ? PHRASES[i + 1][0].s - 0.12 : p[p.length - 1].e + 0.6));
  if (idx < 0) return null;
  const p = PHRASES[idx], last = p[p.length - 1];
  if (v > last.e + 0.6) return null;
  const k = spring((v - p[0].s + 0.12) / 0.3);
  const right = v < CUT_A2 + 0.3;
  return (
    <div style={{ position: "absolute", left: right ? 1100 : 160, right: right ? 30 : 160, bottom: 44, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: right ? 46 : 54,
      lineHeight: 1.15, textTransform: "uppercase", transform: `translateY(${(1 - k) * 24}px)`, opacity: cl(k * 2) }}>
      {p.map((w, i) => {
        const said = v >= w.s, now = v >= w.s && v < w.e + 0.05;
        const col = w.c === "r" ? "#FF6A4A" : w.c === "y" ? YEL : "#FFFFFF";
        return <span key={i} style={{ display: "inline-block", margin: "0 15px", color: said ? col : "rgba(255,255,255,.55)",
          transform: `translateY(${now ? -5 : 0}px)`, WebkitTextStroke: "8px rgba(8,12,30,.92)", paintOrder: "stroke fill", textShadow: "0 6px 14px rgba(0,0,0,.5)" }}>{w.w.replace(/[.,!?]+$/, "")}</span>;
      })}
    </div>
  );
};

/* концовка */
const EndCard: React.FC<{ v: number; frame: number }> = ({ v, frame }) => {
  const k = sm((v - END) / 0.5);
  if (k <= 0) return null;
  const e = spring((v - END - 0.2) / 0.9), tx = spring((v - END - 1.0) / 0.6), tx2 = spring((v - END - 1.5) / 0.6);
  return (
    <AbsoluteFill style={{ opacity: k }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #24357A 0%, #121B48 55%, #070B22 100%)" }} />
      <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="eb"><feGaussianBlur stdDeviation="18" /></filter></defs>
        {Array.from({ length: 22 }, (_, i) => <circle key={i} cx={random(`bx${i}`) * 1920} cy={random(`by${i}`) * 1080} r={40 + random(`br${i}`) * 90}
          fill={[YEL, "#FF7A8A", "#8AE0A0", "#7AB8FF"][i % 4]} opacity={0.1 + 0.07 * Math.sin(frame / 20 + i)} filter="url(#eb)" />)}
        <g transform={`translate(960 420) rotate(${frame * 0.4})`} opacity={0.35 * e}>
          {Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5})`} d="M -26 0 L 0 -520 L 26 0 Z" fill={YEL} opacity={0.25} />)}</g>
        <circle cx={960} cy={420} r={300 + 14 * Math.sin(frame / 6)} fill="none" stroke={YEL} strokeWidth={4} opacity={0.5 * e} />
        {Array.from({ length: 6 }, (_, j) => {
          const t0 = END + 0.8 + j * 0.8, p = (v - t0) / 1.4; if (p <= 0 || p >= 1) return null;
          const cx = j % 2 ? 300 + random(`ex${j}`) * 260 : 1360 + random(`ex${j}`) * 260, cy = 200 + random(`ey${j}`) * 500, c = [YEL, "#FF7AA0", "#8AE0FF"][j % 3];
          return <g key={j}>{Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, r = 190 * Math.sqrt(p);
            return <circle key={i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r + 90 * p * p} r={6 * (1 - p) + 2} fill={c} opacity={1 - p} />; })}</g>;
        })}
      </svg>
      <Img src={staticFile("elka/emblem.png")} style={{ position: "absolute", left: 960 - 290, top: 420 - 290, width: 580, height: 580, transform: `scale(${e}) rotate(${(1 - e) * -40}deg)`, filter: "drop-shadow(0 0 30px rgba(255,220,60,.45))" }} />
      <div style={{ position: "absolute", top: 760, left: 0, right: 0, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: 76, color: "#FFFFFF", opacity: cl(tx * 2), transform: `translateY(${(1 - tx) * 40}px)`, textShadow: "0 6px 20px rgba(0,0,0,.5)" }}>
        С наступающим Новым годом!</div>
      <div style={{ position: "absolute", top: 870, left: 0, right: 0, textAlign: "center", fontFamily: OSW, fontWeight: 600, fontSize: 46, letterSpacing: 4, color: ORANGE, opacity: cl(tx2 * 2), transform: `translateY(${(1 - tx2) * 30}px)` }}>
        БЕРЕГИТЕ СЕБЯ И СВОИХ БЛИЗКИХ</div>
      <Snow frame={frame} n={120} seed="e" size={1.3} />
    </AbsoluteFill>
  );
};

/* звуки по событиям */
const SFX: { at: number; f: string; vol: number }[] = [
  { at: 0.0, f: "whoosh", vol: 0.5 }, { at: 0.75, f: "boom", vol: 0.55 }, { at: 1.05, f: "pop", vol: 0.5 }, { at: 1.6, f: "whoosh", vol: 0.45 },
  ...[8.1, 10.75, 12.9, 13.12, 13.34].map((v) => ({ at: INTRO + v, f: "pop", vol: 0.35 })),
  ...RULES.map((r) => ({ at: INTRO + r.at, f: "ding", vol: 0.4 })),
  ...[17.9, 18.56, 19.1, 22.4, 24.2, 31.6, 32.1].map((v) => ({ at: INTRO + v, f: "pop", vol: 0.3 })),
  { at: INTRO + 26.5, f: "boom", vol: 0.45 }, { at: INTRO + 40.6, f: "whoosh", vol: 0.35 },
  { at: INTRO + 50.2, f: "ding", vol: 0.35 }, { at: INTRO + END + 0.2, f: "whoosh", vol: 0.45 }, { at: INTRO + END + 0.9, f: "ding", vol: 0.5 },
];

export const Elka: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS, v = t - INTRO;
  const blur = t < 1.7 ? 26 : t < INTRO ? 26 - 14 * sm((t - 1.7) / 0.3) : 12 * (1 - sm((t - INTRO) / 0.35));
  const dim = t < INTRO + 0.4 ? 0.55 * (1 - sm((t - 1.6) / 0.8)) : 0;
  const total = INTRO + SRC;
  return (
    <AbsoluteFill style={{ background: NAVY, overflow: "hidden" }}>
      {t < INTRO + 0.1 && <Img src={staticFile("elka/first.jpg")} style={{ position: "absolute", inset: 0, width: 1920, height: 1080, filter: `blur(${blur}px)`, transform: "scale(1.06)" }} />}
      <Sequence from={Math.round(INTRO * FPS)}>
        <AbsoluteFill style={{ filter: blur > 0.2 ? `blur(${blur}px)` : undefined, transform: `scale(${1.0 + 0.03 * sm((v - CUT_B) / (CUT_C - CUT_B))})` }}>
          <OffthreadVideo src={staticFile("elka/base.mp4")} />
        </AbsoluteFill>
      </Sequence>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 45% 45%, transparent 55%, rgba(5,10,30,.45) 100%)" }} />
      <AbsoluteFill style={{ background: "#050A1E", opacity: dim }} />
      <Snow frame={frame} n={t < INTRO + 0.5 || v > CUT_C ? 90 : 34} seed="m" size={t < INTRO ? 1.3 : 0.9} op={0.85} />
      <Stickers v={v} frame={frame} />
      <RulesPanel v={v} frame={frame} />
      <Farewell v={v} />
      <NamePlate t={t} v={v} />
      <TitleBadge t={t} v={v} frame={frame} />
      <Captions v={v} />
      <Intro t={t} frame={frame} />
      <EndCard v={v} frame={frame} />
      <AbsoluteFill style={{ background: "#000", opacity: sm((t - total + 0.7) / 0.7), pointerEvents: "none" }} />
      {SFX.map((s, i) => <Sequence key={i} from={Math.round(s.at * FPS)} durationInFrames={50}><Audio src={staticFile(`elka/${s.f}.wav`)} volume={s.vol} /></Sequence>)}
      <Audio src={staticFile("audio/kira_music.wav")} volume={(f) => {
        const tt = f / FPS, vv = tt - INTRO;
        const base = tt < INTRO ? 0.5 : vv < END ? 0.09 : 0.09 + 0.36 * sm((vv - END) / 0.8);
        return Math.min(1, f / 8) * base * (1 - sm((tt - total + 1.2) / 1.2));
      }} />
    </AbsoluteFill>
  );
};
