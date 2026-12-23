import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame } from "remotion";
import { useFonts } from "../../useFonts";
import { Check, Glass, IconDefs, Runner, Slash, Snow, Star4 } from "../elka/Elka";
import data from "./zima_data.json";

/*
 * «Безопасность на зимних дорогах» — переделка второго ролика владельца (ВСКС, две ведущие). Исходник 848×464 →
 * public/zima/base.mp4 (1974×1080 с обрезкой до 1920, вшитый заголовок стёрт delogo). Вшитые имена перекрываем плашками.
 * Кадр занят ведущими, поэтому советы — карточки-стикеры между их головами (x≈800–1190, y 150–480).
 * Медиа и zima_data.json (имена, расшифровка) — в .gitignore.
 */
const FPS = 30;
const INTRO = 2.0;
const SRC = 63.83;
export const ZIMA_FRAMES = Math.round((INTRO + SRC) * FPS);
const CUT_B = 9.0, CUT_C = 27.93, END = 57.62;
const MONT = "Montserrat", OSW = "Oswald";
const NAVY = "#0D1838", ORANGE = "#FF8A2A", RED = "#FF4B3A", YEL = "#FFD54A", GREEN = "#3FD37A", ICE = "#8AD8FF";
const cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (x: number) => { const c = cl(x); return c * c * (3 - 2 * c); };
const ease = (x: number) => 1 - Math.pow(1 - cl(x), 3);
const spring = (x: number) => { const c = cl(x); return 1 - Math.exp(-7 * c) * Math.cos(9 * c); };

type W = { w: string; s: number; e: number; c?: string };
const D = data as { names: string[]; role: string; words: W[] };

/* ---------- иконки (viewBox -100..100) ---------- */
const Car: React.FC<{ frame: number; lights?: boolean; color?: string }> = ({ frame, lights = true, color = "#E8404A" }) => (
  <g>
    {lights && <path d="M 78 -6 L 150 -30 L 150 26 Z" fill="#FFF3B0" opacity={0.35 + 0.15 * Math.sin(frame / 4)} />}
    <path d="M -86 10 Q -86 -12 -64 -14 L -40 -16 L -22 -42 Q -16 -48 -6 -48 L 36 -48 Q 46 -48 52 -40 L 68 -16 Q 86 -14 88 4 L 88 18 Q 88 26 80 26 L -80 26 Q -86 26 -86 18 Z" fill={color} />
    <path d="M -14 -40 L 30 -40 L 44 -18 L -30 -18 Z" fill="#BFE6FF" /><line x1={8} y1={-40} x2={6} y2={-18} stroke={color} strokeWidth={5} />
    <path d="M -86 -2 Q -60 -24 0 -26" stroke="#FFFFFF" strokeWidth={6} fill="none" opacity={0.25} />
    {[-50, 52].map((x, i) => <g key={i} transform={`translate(${x} 26)`}><circle r={19} fill="#222" /><circle r={9} fill="#9AA4B4" /></g>)}
    <rect x={80} y={-8} width={9} height={10} rx={3} fill="#FFF3B0" /><rect x={-88} y={-6} width={6} height={10} rx={2} fill="#FF3A3A" />
    <path d="M -60 -15 Q -40 -22 -20 -16 L 60 -16" stroke="#FFFFFF" strokeWidth={4} fill="none" opacity={0.8} />
  </g>
);
const Walker: React.FC<{ frame: number; s?: number; c?: string }> = ({ frame, s = 1, c = "#FFFFFF" }) => {
  const p = Math.sin(frame / 4);
  return (<g transform={`scale(${s})`} stroke={c} strokeWidth={10} strokeLinecap="round" fill="none">
    <circle cx={0} cy={-62} r={13} fill={c} stroke="none" />
    <line x1={0} y1={-44} x2={0} y2={2} /><line x1={0} y1={-36} x2={16 * p} y2={-12} /><line x1={0} y1={-36} x2={-16 * p} y2={-12} />
    <line x1={0} y1={2} x2={14 * p} y2={40} /><line x1={0} y1={2} x2={-14 * p} y2={40} /></g>);
};
const Zebra: React.FC<{ frame: number }> = ({ frame }) => (
  <g><path d="M -90 60 L -50 -40 L 50 -40 L 90 60 Z" fill="#3A4256" />
    {[0, 1, 2, 3, 4].map((i) => { const x = -70 + i * 30; return <path key={i} d={`M ${x} 56 L ${x + 16} 56 L ${x * 0.6 + 14} -36 L ${x * 0.6 + 4} -36 Z`} fill="#FFFFFF" opacity={0.9} />; })}
    <g transform={`translate(${-60 + ((frame * 1.6) % 120)} -20) scale(0.7)`}><Walker frame={frame} c={YEL} /></g>
    {[-80, 80].map((x, i) => <rect key={i} x={x - 4} y={-90} width={8} height={70} fill="#AEB8C8" />)}
    {[-80, 80].map((x, i) => <g key={i} transform={`translate(${x} -96)`}><rect x={-16} y={-16} width={32} height={32} fill="#1E6AE0" stroke="#FFF" strokeWidth={3} /><path d="M -8 8 L 0 -8 L 8 8 Z" fill="#FFF" /></g>)}
  </g>
);
const Light: React.FC<{ frame: number; blink: boolean; timer?: number }> = ({ frame, blink, timer }) => (
  <g><rect x={-34} y={-90} width={68} height={170} rx={18} fill="#1E2432" stroke="#5A6478" strokeWidth={4} />
    <circle cy={-56} r={20} fill="#FF3A3A" opacity={timer !== undefined ? 1 : 0.25} />
    <circle cy={0} r={20} fill={YEL} opacity={0.25} />
    <circle cy={56} r={20} fill={GREEN} opacity={timer !== undefined ? 0.2 : blink ? (Math.floor(frame / 8) % 2 ? 1 : 0.15) : 1} />
    {timer !== undefined && <text x={62} y={12} fontFamily={MONT} fontWeight={900} fontSize={40} fill="#FF5A5A">{timer}</text>}
  </g>
);
const Eyes: React.FC<{ frame: number }> = ({ frame }) => {
  const dx = Math.sin(frame / 12) * 14;
  return (<g>{[-38, 38].map((x, i) => <g key={i} transform={`translate(${x} 0)`}>
    <ellipse rx={32} ry={22} fill="#FFFFFF" /><circle cx={dx} r={13} fill="#2A5AB0" /><circle cx={dx} r={6} fill="#111" /><circle cx={dx + 4} cy={-4} r={3} fill="#FFF" /></g>)}
    <path d="M -96 0 L -78 -10 M -96 0 L -78 10" stroke={YEL} strokeWidth={6} strokeLinecap="round" opacity={dx < 0 ? 1 : 0.3} />
    <path d="M 96 0 L 78 -10 M 96 0 L 78 10" stroke={YEL} strokeWidth={6} strokeLinecap="round" opacity={dx > 0 ? 1 : 0.3} /></g>);
};
const Blocked: React.FC<{ frame: number }> = ({ frame }) => (
  <g><path d="M -95 40 Q -60 -30 -10 -20 Q 20 -50 50 -10 Q 90 -10 95 40 Z" fill="#EAF6FF" stroke="#BFE0F6" strokeWidth={4} />
    <g transform="translate(-30 -30) scale(0.35)"><Eyes frame={frame} /></g>
    <path d="M 40 60 Q 70 20 100 30" stroke={GREEN} strokeWidth={6} fill="none" strokeDasharray="10 8" strokeDashoffset={-frame} /></g>
);
const Ear: React.FC<{ frame: number }> = ({ frame }) => (
  <g><path d="M -30 -60 Q 30 -80 40 -20 Q 44 10 16 30 Q 0 42 4 62 Q 6 78 -12 76 Q -28 74 -26 56" fill="#F2C4A8" stroke="#C8907A" strokeWidth={5} />
    <path d="M -10 -30 Q 18 -40 20 -10 Q 20 6 4 14" stroke="#C8907A" strokeWidth={6} fill="none" />
    {[0, 1, 2].map((i) => { const p = ((frame / 20 + i / 3) % 1); return <path key={i} d={`M ${-60 - p * 40} ${-40 - p * 20} Q ${-80 - p * 50} 0 ${-60 - p * 40} ${40 + p * 20}`} stroke={ICE} strokeWidth={6} fill="none" opacity={1 - p} />; })}
  </g>
);
const SnowCloud: React.FC<{ frame: number }> = ({ frame }) => (
  <g><path d="M -70 -10 Q -80 -50 -40 -50 Q -30 -80 10 -70 Q 50 -86 60 -46 Q 92 -40 80 -10 Z" fill="#DCE8F6" />
    {Array.from({ length: 14 }, (_, i) => { const x = -70 + (i % 7) * 23 + (i > 6 ? 11 : 0), y = ((frame * 2 + i * 23) % 90);
      return <circle key={i} cx={x} cy={-4 + y} r={5} fill="#FFFFFF" opacity={1 - y / 90} />; })}
    <rect x={-90} y={40} width={180} height={40} rx={10} fill="rgba(255,255,255,.55)" /></g>
);
const Reflector: React.FC<{ frame: number }> = ({ frame }) => {
  const sw = Math.sin(frame / 10) * 14, flash = 0.5 + 0.5 * Math.sin(frame / 3);
  return (<g><line x1={0} y1={-90} x2={0} y2={-46} stroke="#AEB8C8" strokeWidth={4} />
    <g transform={`rotate(${sw} 0 -90)`}>
      {Array.from({ length: 10 }, (_, i) => <line key={i} transform={`rotate(${i * 36})`} x1={0} y1={-52} x2={0} y2={-80} stroke="#FFF6B0" strokeWidth={5} strokeLinecap="round" opacity={flash} />)}
      <path d="M 0 -44 L 13 -12 L 46 -10 L 20 12 L 30 44 L 0 26 L -30 44 L -20 12 L -46 -10 L -13 -12 Z" fill={YEL} stroke="#FFF" strokeWidth={4} />
      <circle r={40} fill="#FFFFFF" opacity={0.25 * flash} /></g></g>);
};
const IceIcon: React.FC<{ frame: number }> = ({ frame }) => {
  const sk = Math.sin(frame / 6) * 14;
  return (<g><ellipse cy={44} rx={98} ry={20} fill={ICE} opacity={0.7} /><ellipse cx={-30} cy={40} rx={30} ry={5} fill="#FFFFFF" opacity={0.7} />
    <g transform={`translate(${sk} -4) rotate(${sk * 0.6}) scale(0.72)`}><Car frame={frame} lights={false} color="#3A7AE0" /></g>
    {[0, 1, 2].map((i) => <path key={i} d={`M ${-96 + i * 8} ${-10 + i * 16} q 14 -6 28 0`} stroke="#FFFFFF" strokeWidth={4} fill="none" opacity={0.7} />)}</g>);
};
const Cross: React.FC<{ frame: number }> = ({ frame }) => (
  <g><rect x={-30} y={-96} width={60} height={192} fill="#3A4256" /><rect x={-96} y={-30} width={192} height={60} fill="#3A4256" />
    {[-14, 0, 14].map((d, i) => <g key={i}><rect x={36} y={-26 + i * 18} width={22} height={10} fill="#FFF" /><rect x={-58} y={-26 + i * 18} width={22} height={10} fill="#FFF" /></g>)}
    <g transform={`translate(${-80 + ((frame * 3) % 160)} 12) scale(0.28)`}><Car frame={frame} lights={false} /></g>
    <g transform="translate(66 -64)"><rect x={-4} y={-6} width={8} height={40} fill="#AEB8C8" /><rect x={-24} y={-36} width={48} height={32} rx={6} fill="#1E6AE0" stroke="#FFF" strokeWidth={3} />
      <text y={-12} textAnchor="middle" fontFamily={OSW} fontWeight={700} fontSize={22} fill="#FFF">A</text></g></g>
);
const Family: React.FC<{ frame: number }> = ({ frame }) => (
  <g><g transform="translate(-26 0)"><Walker frame={frame / 2} s={1.15} c="#FFFFFF" /></g><g transform="translate(36 22)"><Walker frame={frame / 2 + 3} s={0.75} c={YEL} /></g>
    <line x1={-8} y1={-22} x2={24} y2={8} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" />
    <path d="M 60 -60 q 6 -6 12 0 q 6 6 0 12" stroke={GREEN} strokeWidth={5} fill="none" /></g>
);
const Road: React.FC<{ frame: number }> = ({ frame }) => (
  <g><path d="M -96 70 L -26 -60 L 26 -60 L 96 70 Z" fill="#3A4256" />
    {[0, 1, 2, 3].map((i) => { const p = ((frame / 30 + i / 4) % 1); const y = -60 + p * 130, w = 3 + p * 8; return <rect key={i} x={-w / 2} y={y} width={w} height={6 + p * 14} fill={YEL} opacity={0.9} />; })}
    <path d="M -96 70 L -26 -60 L -40 -60 L -110 70 Z" fill="#FFFFFF" opacity={0.85} /><path d="M 96 70 L 26 -60 L 40 -60 L 110 70 Z" fill="#FFFFFF" opacity={0.85} />
    <g transform="translate(0 -80)"><path d="M 0 -30 L 0 30 M -26 -15 L 26 15 M -26 15 L 26 -15" stroke={ICE} strokeWidth={7} strokeLinecap="round" /></g></g>
);
const Heart: React.FC<{ frame: number }> = ({ frame }) => (
  <path transform={`scale(${2.2 * (1 + 0.07 * Math.sin(frame / 5))})`} d="M0 22 C-40 0 -26 -34 0 -14 C26 -34 40 0 0 22 Z" fill={RED} />
);

/* ---------- советы ---------- */
type Tip = { at: number; n?: number; icon: string; l1: string; l2: string; c?: string };
const TIPS: Tip[] = [
  { at: 4.3, icon: "road", l1: "ЗИМНЯЯ", l2: "ДОРОГА", c: ICE },
  { at: 9.06, n: 1, icon: "zebra", l1: "Переходи", l2: "осторожно" },
  { at: 11.38, n: 2, icon: "carstop", l1: "Машина", l2: "остановилась?" },
  { at: 13.28, n: 3, icon: "blink", l1: "Не на мигающий", l2: "зелёный", c: RED },
  { at: 15.5, n: 3, icon: "wait", l1: "Дождись", l2: "следующего" },
  { at: 17.2, n: 4, icon: "brake", l1: "Тормозной путь", l2: "длиннее", c: RED },
  { at: 22.32, n: 5, icon: "norun", l1: "Зимой", l2: "не бегай", c: RED },
  { at: 26.34, n: 6, icon: "eyes", l1: "Смотри", l2: "по сторонам" },
  { at: 28.02, n: 6, icon: "blocked", l1: "Обзор закрыт —", l2: "ищи другое место" },
  { at: 32.66, n: 7, icon: "ear", l1: "Прислушайся", l2: "машину слышно" },
  { at: 36.56, n: 8, icon: "snow", l1: "Снегопад —", l2: "плохо видно", c: ICE },
  { at: 39.64, n: 9, icon: "reflector", l1: "Носи", l2: "световозвращатели", c: YEL },
  { at: 41.98, n: 10, icon: "ice", l1: "Гололёд —", l2: "скользко", c: ICE },
  { at: 44.08, n: 10, icon: "ice2", l1: "Тормозной путь", l2: "непредсказуем", c: RED },
  { at: 46.78, n: 11, icon: "cross", l1: "Внимание:", l2: "перекрёстки, дворы" },
  { at: 51.2, n: 12, icon: "family", l1: "Не торопи", l2: "детей", c: GREEN },
  { at: 54.7, icon: "heart", l1: "Берегите", l2: "себя и близких", c: RED },
];
const TOTAL_TIPS = 12;
const TipIcon: React.FC<{ id: string; frame: number; k: number }> = ({ id, frame, k }) => {
  switch (id) {
    case "road": return <Road frame={frame} />;
    case "zebra": return <Zebra frame={frame} />;
    case "carstop": return <g><g transform={`translate(${-60 * (1 - ease(k * 1.4))} 10)`}><Car frame={frame} /></g><g transform="translate(70 -60)"><Check k={(k - 0.6) / 0.4} r={26} /></g></g>;
    case "blink": return <g><Light frame={frame} blink /><g transform="translate(0 56)"><Slash k={(k - 0.3) / 0.4} r={34} /></g></g>;
    case "wait": return <Light frame={frame} blink={false} timer={Math.max(1, 9 - Math.floor(frame / 30) % 9)} />;
    case "brake": return <g><g transform="translate(-30 0) scale(0.8)"><Car frame={frame} /></g>
      <path d={`M -96 40 L ${-96 + 190 * ease(k * 1.2)} 40`} stroke={RED} strokeWidth={8} strokeLinecap="round" />
      <path d={`M ${-96 + 190 * ease(k * 1.2)} 40 l -18 -12 m 18 12 l -18 12`} stroke={RED} strokeWidth={8} strokeLinecap="round" /></g>;
    case "norun": return <g><g transform="translate(0 6) scale(1.2)"><Runner frame={frame} /></g><Slash k={(k - 0.3) / 0.4} r={86} /></g>;
    case "eyes": return <g transform="scale(1.3)"><Eyes frame={frame} /></g>;
    case "blocked": return <Blocked frame={frame} />;
    case "ear": return <Ear frame={frame} />;
    case "snow": return <SnowCloud frame={frame} />;
    case "reflector": return <Reflector frame={frame} />;
    case "ice": return <IceIcon frame={frame} />;
    case "ice2": return <g><IceIcon frame={frame} /><text y={-56} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={64} fill={YEL}>?</text></g>;
    case "cross": return <Cross frame={frame} />;
    case "family": return <Family frame={frame} />;
    case "heart": return <Heart frame={frame} />;
  }
  return null;
};
const TipCard: React.FC<{ v: number; frame: number }> = ({ v, frame }) => {
  const idx = TIPS.reduce((a, tp, i) => (v >= tp.at ? i : a), -1);
  if (idx < 0 || v >= END - 0.1) return null;
  const tp = TIPS[idx], prev = idx > 0 ? TIPS[idx - 1] : undefined;
  const k = spring((v - tp.at) / 0.55), sameNum = prev && prev.n !== undefined && prev.n === tp.n;
  const outK = 1 - sm((v - (END - 0.45)) / 0.35);
  const W = v >= CUT_C ? 372 : 440, X = 992 - W / 2, Y = 150;
  const maxLen = Math.max(tp.l1.length, tp.l2.length), fs = Math.min(42, (W - 40) / (maxLen * 0.7));
  const wob = Math.sin((v - tp.at) * 6) * 3 * Math.exp(-(v - tp.at) * 2.5);
  return (
    <div style={{ position: "absolute", left: X, top: Y, width: W, height: 340, opacity: outK, transform: `scale(${(sameNum ? 0.92 + 0.08 * k : 0.5 + 0.5 * k) * outK}) rotate(${wob}deg)`, transformOrigin: "50% 40%" }}>
      <Glass glow={tp.c ? `${tp.c}88` : "rgba(255,138,42,.5)"} style={{ inset: 0, borderRadius: 34 }} />
      {tp.n !== undefined && (
        <div style={{ position: "absolute", left: W / 2 - 115, top: -24, width: 230, height: 46, whiteSpace: "nowrap", borderRadius: 23, background: `linear-gradient(90deg, ${ORANGE}, ${RED})`, boxShadow: "0 6px 16px rgba(0,0,0,.4)",
          fontFamily: OSW, fontWeight: 700, fontSize: 28, letterSpacing: 2, color: "#FFF", display: "flex", alignItems: "center", justifyContent: "center" }}>СОВЕТ {tp.n} / {TOTAL_TIPS}</div>
      )}
      <svg viewBox="-110 -110 220 220" width={210} height={210} style={{ position: "absolute", left: W / 2 - 105, top: 18, opacity: cl(k * 2) }}>
        <IconDefs /><g transform={`scale(${0.6 + 0.4 * k})`}><TipIcon id={tp.icon} frame={frame} k={cl((v - tp.at) / 1.0)} /></g>
      </svg>
      <div style={{ position: "absolute", left: 10, right: 10, top: 232, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: fs, lineHeight: 1.12, color: "#FFFFFF", whiteSpace: "nowrap",
        opacity: cl((v - tp.at - 0.1) * 4), transform: `translateY(${(1 - ease((v - tp.at - 0.1) / 0.4)) * 16}px)` }}>
        <div>{tp.l1}</div><div style={{ color: tp.c ?? YEL }}>{tp.l2}</div>
      </div>
      {/* прогресс советов */}
      {tp.n !== undefined && <div style={{ position: "absolute", left: 40, right: 40, bottom: 14, height: 6, borderRadius: 3, background: "rgba(255,255,255,.15)" }}>
        <div style={{ width: `${(tp.n / TOTAL_TIPS) * 100}%`, height: "100%", borderRadius: 3, background: `linear-gradient(90deg, ${GREEN}, ${YEL})` }} /></div>}
    </div>
  );
};

/* ---------- плашки ---------- */
const NamePlates: React.FC<{ t: number; v: number }> = ({ t, v }) => {
  const out = ease((v - CUT_B - 0.05) / 0.3);
  if (out >= 1) return null;
  const plate = (i: number, left: number, width: number) => {
    const k = spring((t - 1.45 - i * 0.12) / 0.5);
    if (k <= 0) return null;
    return (
      <Glass key={i} style={{ left, top: 846, width, height: 176, overflow: "hidden", opacity: 1 - out, transform: `translateX(${(1 - k) * (i ? 1000 : -1000)}px) translateY(${out * 240}px)` }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 14, background: `linear-gradient(${ORANGE}, ${RED})` }} />
        <Img src={staticFile("zima/emblem.png")} style={{ position: "absolute", left: 34, top: 22, width: 132, height: 132 }} />
        <div style={{ position: "absolute", left: 186, top: 26, fontFamily: MONT, fontWeight: 900, fontSize: 60, color: "#FFF", whiteSpace: "nowrap" }}>{D.names[i]}</div>
        <div style={{ position: "absolute", left: 189, top: 108, fontFamily: OSW, fontWeight: 600, fontSize: 36, letterSpacing: 3, color: ORANGE, textTransform: "uppercase" }}>{D.role}</div>
        <div style={{ position: "absolute", top: 0, bottom: 0, width: 140, left: -200 + ((t * 420 + i * 500) % 1600), background: "linear-gradient(90deg, transparent, rgba(255,255,255,.12), transparent)", transform: "skewX(-20deg)" }} />
      </Glass>
    );
  };
  return <>{plate(0, 36, 640)}{plate(1, 1000, 896)}</>;
};
const TitleBadge: React.FC<{ t: number; v: number; frame: number }> = ({ t, v, frame }) => {
  const k = spring((t - 1.75) / 0.5), out = sm((v - END) / 0.3);
  if (k <= 0 || out >= 1) return null;
  const sweep = ((t - 3) % 7) / 1.2;
  return (
    <Glass style={{ left: 1140, top: 14, width: 766, height: 134, transform: `scale(${0.7 + 0.3 * k})`, transformOrigin: "100% 0%", opacity: cl(k * 2) * (1 - out), overflow: "hidden" }}>
      <svg viewBox="-110 -110 220 220" width={110} height={110} style={{ position: "absolute", left: 14, top: 12 }}><g transform="scale(0.95)"><Road frame={frame} /></g></svg>
      <div style={{ position: "absolute", left: 138, top: 20, fontFamily: MONT, fontWeight: 800, fontSize: 40, lineHeight: 1.14, color: "#FFF", whiteSpace: "nowrap" }}>
        Безопасность на дорогах<br /><span style={{ color: ICE }}>в зимний период</span>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 5, background: `linear-gradient(90deg, ${ICE}, #FFFFFF, ${ICE}, ${ORANGE}, ${ICE})`, backgroundSize: "200% 100%", backgroundPosition: `${(frame * 2) % 200}% 0` }} />
      {sweep > 0 && sweep < 1 && <div style={{ position: "absolute", top: -20, bottom: -20, width: 120, left: -160 + sweep * 1000, background: "linear-gradient(90deg, transparent, rgba(255,255,255,.18), transparent)", transform: "skewX(-20deg)" }} />}
    </Glass>
  );
};

/* ---------- интро ---------- */
const Intro: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  if (t > INTRO + 0.35) return null;
  const out = sm((t - 1.55) / 0.5);
  const word = (s: string, i: number, d: number, col = "#FFFFFF") => {
    const k = spring((t - d - i * 0.08) / 0.45);
    return <span key={s + i} style={{ display: "inline-block", margin: "0 14px", color: col, opacity: cl(k * 2), transform: `translateY(${(1 - k) * 60}px) scale(${0.6 + 0.4 * k})` }}>{s}</span>;
  };
  const carX = -700 + 1300 * ease(t / 1.1), skid = t > 0.8 ? Math.sin((t - 0.8) * 30) * 8 * (1 - cl((t - 0.8) / 0.6)) : 0;
  return (
    <AbsoluteFill style={{ opacity: 1 - out, transform: `translate(${out * 560}px, ${-out * 430}px) scale(${1 - 0.6 * out})` }}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <IconDefs />
        <rect x={0} y={470} width={1920} height={150} fill="rgba(40,48,70,.85)" />
        {Array.from({ length: 9 }, (_, i) => <rect key={i} x={760 + i * 48} y={480} width={28} height={130} fill="#FFFFFF" opacity={0.9 * sm((t - 0.1 - i * 0.04) / 0.2)} />)}
        <rect x={0} y={462} width={1920} height={10} fill="#EAF6FF" /><rect x={0} y={618} width={1920} height={10} fill="#EAF6FF" />
        <g transform={`translate(${960 + carX} ${520 + skid}) rotate(${skid}) scale(1.6)`}><Car frame={frame} /></g>
        {t > 0.8 && t < 1.6 && [0, 1, 2].map((i) => <path key={i} d={`M ${960 + carX - 170 - i * 40} ${580 + i * 6} l -120 0`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.6 - i * 0.15} />)}
        {Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, p = cl((t - 0.2) / 1.0), r = 100 + 420 * ease(p);
          return <Star4 key={i} x={960 + Math.cos(a) * r} y={380 + Math.sin(a) * r * 0.5} s={0.8 * (1 - p)} c={i % 2 ? ICE : "#FFFFFF"} rot={p * 180} />; })}
      </svg>
      <div style={{ position: "absolute", top: 180, left: 0, right: 0, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: 118, lineHeight: 1, textShadow: "0 8px 0 rgba(0,0,0,.35), 0 0 40px rgba(0,0,0,.5)" }}>
        {["ЗИМНЯЯ", "ДОРОГА"].map((s, i) => word(s, i, 0.05, i ? ICE : "#FFFFFF"))}
      </div>
      <div style={{ position: "absolute", top: 690, left: 0, right: 0, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: 84, lineHeight: 1.05, textShadow: "0 6px 0 rgba(0,0,0,.35), 0 0 30px rgba(0,0,0,.5)" }}>
        {word("12", 0, 0.45, YEL)}{word("ПРАВИЛ", 1, 0.45)}{word("БЕЗОПАСНОСТИ", 2, 0.45, ORANGE)}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- караоке ---------- */
const WORDS = D.words;
const PHRASES: W[][] = (() => {
  const out: W[][] = []; let cur: W[] = [];
  WORDS.forEach((w, i) => {
    cur.push(w);
    const nx = WORDS[i + 1], len = cur.reduce((a, x) => a + x.w.length + 1, 0);
    if (/[.!?]$/.test(w.w) || /,$/.test(w.w) && cur.length >= 2 || cur.length >= 4 || len + (nx ? nx.w.length : 0) > 27 || !nx || nx.s - w.e > 0.5) { out.push(cur); cur = []; }
  });
  return out;
})();
const Captions: React.FC<{ v: number }> = ({ v }) => {
  if (v >= END - 0.05) return null;
  const idx = PHRASES.findIndex((p, i) => v >= p[0].s - 0.12 && v < (PHRASES[i + 1] ? PHRASES[i + 1][0].s - 0.12 : p[p.length - 1].e + 0.6));
  if (idx < 0) return null;
  const p = PHRASES[idx], last = p[p.length - 1];
  if (v > last.e + 0.6) return null;
  const k = spring((v - p[0].s + 0.12) / 0.3), plates = v < CUT_B + 0.3;
  return (
    <div style={{ position: "absolute", left: 160, right: 160, bottom: plates ? 252 : 40, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: 54, lineHeight: 1.15,
      textTransform: "uppercase", transform: `translateY(${(1 - k) * 24}px)`, opacity: cl(k * 2) }}>
      {p.map((w, i) => {
        const said = v >= w.s, now = v >= w.s && v < w.e + 0.05;
        const col = w.c === "r" ? "#FF6A4A" : w.c === "y" ? YEL : "#FFFFFF";
        return <span key={i} style={{ display: "inline-block", margin: "0 15px", color: said ? col : "rgba(255,255,255,.55)", transform: `translateY(${now ? -5 : 0}px)`,
          WebkitTextStroke: "8px rgba(8,12,30,.92)", paintOrder: "stroke fill", textShadow: "0 6px 14px rgba(0,0,0,.5)" }}>{w.w.replace(/[.,!?]+$/, "")}</span>;
      })}
    </div>
  );
};

/* ---------- концовка ---------- */
const EndCard: React.FC<{ v: number; frame: number }> = ({ v, frame }) => {
  const k = sm((v - END) / 0.3);
  if (k <= 0) return null;
  const e = spring((v - END - 0.2) / 0.9), tx = spring((v - END - 1.0) / 0.6), tx2 = spring((v - END - 1.5) / 0.6);
  return (
    <AbsoluteFill style={{ opacity: k }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #24357A 0%, #121B48 55%, #070B22 100%)" }} />
      <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="zb"><feGaussianBlur stdDeviation="18" /></filter></defs>
        {Array.from({ length: 22 }, (_, i) => <circle key={i} cx={random(`zx${i}`) * 1920} cy={random(`zy${i}`) * 1080} r={40 + random(`zr${i}`) * 90}
          fill={[ICE, "#FF7A8A", YEL, "#7AB8FF"][i % 4]} opacity={0.1 + 0.07 * Math.sin(frame / 20 + i)} filter="url(#zb)" />)}
        <g transform={`translate(960 420) rotate(${frame * 0.4})`} opacity={0.35 * e}>
          {Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5})`} d="M -26 0 L 0 -520 L 26 0 Z" fill={YEL} opacity={0.25} />)}</g>
        <circle cx={960} cy={420} r={300 + 14 * Math.sin(frame / 6)} fill="none" stroke={YEL} strokeWidth={4} opacity={0.5 * e} />
        {Array.from({ length: 6 }, (_, j) => {
          const t0 = END + 0.8 + j * 0.8, p = (v - t0) / 1.4; if (p <= 0 || p >= 1) return null;
          const cx = j % 2 ? 300 + random(`zex${j}`) * 260 : 1360 + random(`zex${j}`) * 260, cy = 200 + random(`zey${j}`) * 500, c = [YEL, "#FF7AA0", ICE][j % 3];
          return <g key={j}>{Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, r = 190 * Math.sqrt(p);
            return <circle key={i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r + 90 * p * p} r={6 * (1 - p) + 2} fill={c} opacity={1 - p} />; })}</g>;
        })}
      </svg>
      <Img src={staticFile("zima/emblem.png")} style={{ position: "absolute", left: 960 - 290, top: 420 - 290, width: 580, height: 580, transform: `scale(${e}) rotate(${(1 - e) * -40}deg)`, filter: "drop-shadow(0 0 30px rgba(255,220,60,.45))" }} />
      <div style={{ position: "absolute", top: 760, left: 0, right: 0, textAlign: "center", fontFamily: MONT, fontWeight: 900, fontSize: 76, color: "#FFF", opacity: cl(tx * 2), transform: `translateY(${(1 - tx) * 40}px)`, textShadow: "0 6px 20px rgba(0,0,0,.5)" }}>
        С наступающим Новым годом!</div>
      <div style={{ position: "absolute", top: 870, left: 0, right: 0, textAlign: "center", fontFamily: OSW, fontWeight: 600, fontSize: 46, letterSpacing: 4, color: ORANGE, opacity: cl(tx2 * 2), transform: `translateY(${(1 - tx2) * 30}px)` }}>
        БЕРЕГИТЕ СЕБЯ И СВОИХ БЛИЗКИХ</div>
      <Snow frame={frame} n={120} seed="ze" size={1.3} />
    </AbsoluteFill>
  );
};

const SFX: { at: number; f: string; vol: number }[] = [
  { at: 0.0, f: "whoosh", vol: 0.5 }, { at: 0.8, f: "boom", vol: 0.45 }, { at: 1.6, f: "whoosh", vol: 0.45 },
  ...TIPS.map((tp, i) => ({ at: INTRO + tp.at, f: i > 0 && TIPS[i - 1].n === tp.n ? "pop" : "ding", vol: i > 0 && TIPS[i - 1].n === tp.n ? 0.3 : 0.38 })),
  { at: INTRO + END + 0.2, f: "whoosh", vol: 0.45 }, { at: INTRO + END + 0.9, f: "ding", vol: 0.5 },
];

export const Zima: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS, v = t - INTRO, total = INTRO + SRC;
  const blur = t < 1.7 ? 26 : t < INTRO ? 26 - 14 * sm((t - 1.7) / 0.3) : 12 * (1 - sm((t - INTRO) / 0.35));
  const dim = t < INTRO + 0.4 ? 0.5 * (1 - sm((t - 1.6) / 0.8)) : 0;
  const shotT0 = v < CUT_B ? 0 : v < CUT_C ? CUT_B : CUT_C, shotT1 = v < CUT_B ? CUT_B : v < CUT_C ? CUT_C : END;
  const zoom = 1 + 0.035 * sm((v - shotT0) / (shotT1 - shotT0));
  return (
    <AbsoluteFill style={{ background: NAVY, overflow: "hidden" }}>
      {t < INTRO + 0.1 && <Img src={staticFile("zima/first.jpg")} style={{ position: "absolute", inset: 0, width: 1920, height: 1080, filter: `blur(${blur}px)`, transform: "scale(1.06)" }} />}
      <Sequence from={Math.round(INTRO * FPS)}>
        <AbsoluteFill style={{ filter: blur > 0.2 ? `blur(${blur}px)` : undefined, transform: `scale(${zoom})`, transformOrigin: "50% 35%" }}>
          <OffthreadVideo src={staticFile("zima/base.mp4")} />
        </AbsoluteFill>
      </Sequence>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 58%, rgba(5,10,30,.42) 100%)" }} />
      <AbsoluteFill style={{ background: "#050A1E", opacity: dim }} />
      <Snow frame={frame} n={t < INTRO + 0.5 || (v > 36.4 && v < 39.6) ? 110 : 36} seed="zm" size={t < INTRO || (v > 36.4 && v < 39.6) ? 1.3 : 0.9} op={0.85} />
      <TipCard v={v} frame={frame} />
      <NamePlates t={t} v={v} />
      <TitleBadge t={t} v={v} frame={frame} />
      <Captions v={v} />
      <Intro t={t} frame={frame} />
      <EndCard v={v} frame={frame} />
      <AbsoluteFill style={{ background: "#000", opacity: sm((t - total + 0.7) / 0.7), pointerEvents: "none" }} />
      {SFX.map((s, i) => <Sequence key={i} from={Math.round(s.at * FPS)} durationInFrames={60}><Audio src={staticFile(`zima/${s.f}.wav`)} volume={s.vol} /></Sequence>)}
      <Audio src={staticFile("audio/kira_music.wav")} volume={(f) => {
        const tt = f / FPS, vv = tt - INTRO;
        const base = tt < INTRO ? 0.5 : vv < END ? 0.09 : 0.09 + 0.36 * sm((vv - END) / 0.8);
        return Math.min(1, f / 8) * base * (1 - sm((tt - total + 1.2) / 1.2));
      }} />
    </AbsoluteFill>
  );
};
