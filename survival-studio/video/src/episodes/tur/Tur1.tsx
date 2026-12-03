import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/tur1.words.json";
import { useFonts } from "../../useFonts";
import { runPose, STAND, T_COACH, T_GIRL, T_MALOY, T_ME, T_RYZHIY, T_SHTURMAN, Toon, ToonPose } from "../../rig/Toon";
import { FlagAlley, Forest, Podium, StartArch } from "../../scenes/Tur";
import { idxIn, merge, ramp, sm, wordAt } from "../svet/shared";

/*
 * «Без компаса». Серия 1 — смешная история с Кубка Кондратьева (LESSONS Б34: мультяшный стиль, герои по фото владельца).
 */
export const FPS = 30;
const WORDS = (data as { words: Word[] }).words;
const VOICE_END = WORDS[WORDS.length - 1].end, TAIL = 1.6;
export const TUR1_FRAMES = Math.round((VOICE_END + TAIL) * FPS);
const W = wordAt(WORDS);
const CW = (() => {
  const out = WORDS.map((w) => ({ ...w }));
  merge(out, "сорок", 2, "40 кг"); merge(out, "сорок", 2, "40 минут");
  return out;
})();
const ACC: [string, number, "yellow" | "red"][] = [
  ["лес.", 1, "red"], ["фаворитами.", 1, "yellow"], ["минуты.", 1, "red"], ["нет.", 1, "red"], ["тучами.", 1, "yellow"], ["болоту.", 1, "yellow"],
  ["болото».", 1, "yellow"], ["старт.", 2, "red"], ["этап.", 1, "red"], ["капюшона", 1, "yellow"], ["привезли.", 1, "yellow"], ["комментариях.", 1, "yellow"],
];
const ACCENTS = Object.fromEntries(ACC.map(([w, n, c]) => [idxIn(CW, w, n), c]).filter(([i]) => (i as number) >= 0)) as Record<number, "yellow" | "red">;

const tLost = W("потерял"), tNever = W("никогда"), tCup = W("кубок"), tTeam = W("сборная"), tFour = W("четыре"), tForty = W("сорок"), tMap = W("одна"),
  tFav = W("мы"), tExactly = W("ровно"), tMeet = W("знакомься"), tSh = W("штурман", 2), tRy = W("рыжий"), tMa = W("малой"), tMe = W("я") - 0.7,
  tStart = W("старт"), tFly = W("вылетает"), tPat = W("хлопает"), tPale = W("бледнеет"), tNone = W("компаса"), tCalm = W("спокойно"), tSun = W("солнце"),
  tKm1 = W("первый"), tKm2 = W("второй"), tKm3 = W("на", 2), tSame = W("это"), tCoach = W("тренер"), tLick = W("облизывает"), tUp = W("поднимает"),
  tLead = W("уверенно"), tStart2 = W("старт", 2), tFine = W("сорок", 2), tLose = W("проиграли"), tEve = W("вечером"), tHood = W("капюшона"),
  tBut = W("но", 2), tBrought = W("привезли"), tWithout = W("без"), tWho = W("кого"), tCheck = W("проверяет"), tWrite = W("пиши");

type Scene = "hook" | "drop" | "lost" | "cup" | "kit" | "fav" | "meet" | "sh" | "ry" | "ma" | "me" | "start" | "none" | "calm" | "sun" | "km1" | "km2" | "same"
  | "coach" | "lick" | "back" | "fine" | "eve" | "podium" | "choice";
const SCENES: [number, Scene][] = [
  [0, "hook"], [tLost - 0.1, "drop"], [tNever - 0.15, "lost"], [tCup - 0.15, "cup"], [tFour - 0.15, "kit"], [tFav - 0.15, "fav"], [tMeet - 0.15, "meet"],
  [tSh - 0.15, "sh"], [tRy - 0.15, "ry"], [tMa - 0.15, "ma"], [tMe - 0.1, "me"], [tStart - 0.15, "start"], [tNone - 0.15, "none"], [tCalm - 0.15, "calm"],
  [tSun - 0.15, "sun"], [tKm1 - 0.15, "km1"], [tKm2 - 0.15, "km2"], [tKm3 - 0.15, "same"], [tCoach - 0.15, "coach"], [tLick - 0.15, "lick"],
  [tLead - 0.15, "back"], [tFine - 0.15, "fine"], [tEve - 0.15, "eve"], [tBut - 0.15, "podium"], [tWho - 0.15, "choice"],
];
const sceneAt = (t: number) => {
  let cur: Scene = "hook", start = 0, end = VOICE_END + TAIL;
  for (let i = 0; i < SCENES.length; i++) if (t >= SCENES[i][0]) { cur = SCENES[i][1]; start = SCENES[i][0]; end = SCENES[i + 1]?.[0] ?? VOICE_END + TAIL; }
  return { s: cur, f: t - start, d: end - start };
};
/* «Шанс на победу» — бегущий индикатор */
const chanceAt = (t: number): number => {
  const pts: [number, number][] = [[0, 99], [tExactly + 0.6, 99], [tNone, 60], [tSun + 0.8, 45], [tKm2, 30], [tSame + 2, 15], [tCoach + 1, 8], [tStart2, 0]];
  let v = 99;
  for (let i = 0; i < pts.length - 1; i++) if (t >= pts[i][0]) { const [a, va] = pts[i], [b, vb] = pts[i + 1]; v = t >= b ? vb : va + (vb - va) * sm(Math.min(1, (t - a) / 0.6)); }
  return Math.round(v);
};

const PALE = { ...T_SHTURMAN, skin: "#DCE6EE", skinShade: "#B4C2D0" };
export const blink = (f: number, seed = 0) => ((f + seed * 41) % 83 < 4 ? 1 : 0);
export const Lay: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, ...style }}>{children}</svg>
);
export const Cam: React.FC<{ s?: number; x?: number; y?: number; ox?: string; children: React.ReactNode }> = ({ s = 1, x = 0, y = 0, ox = "50% 50%", children }) => (
  <div style={{ position: "absolute", inset: 0, transform: `translate(${x}px, ${y}px) scale(${s})`, transformOrigin: ox }}>{children}</div>
);
export const Title: React.FC<{ k: number; top?: number; size?: number; color?: string; rot?: number; children: React.ReactNode }> = ({ k, top = 300, size = 80, color = "#FFFFFF", rot = -3, children }) => k > 0 ? (
  <div style={{ position: "absolute", left: 40, right: 150, top, textAlign: "center", transform: `scale(${0.6 + 0.4 * Math.min(1, k * 1.5)}) rotate(${rot}deg)`, opacity: Math.min(1, k * 2),
    fontFamily: "Inter Display", fontWeight: 900, fontSize: size, lineHeight: 1.0, color, WebkitTextStroke: "3px #1E1418", textShadow: "0 7px 0 #1E1418" }}>{children}</div>
) : null;
export const Bubble: React.FC<{ k: number; x: number; y: number; w?: number; tail?: "l" | "r"; children: React.ReactNode }> = ({ k, x, y, w = 620, tail = "l", children }) => k > 0 ? (
  <div style={{ position: "absolute", left: x, top: y, width: w, transform: `scale(${0.5 + 0.5 * Math.min(1, k * 1.6)})`, transformOrigin: tail === "l" ? "10% 100%" : "90% 100%", opacity: Math.min(1, k * 2) }}>
    <div style={{ background: "#FFFFFF", border: "6px solid #1E1418", borderRadius: 40, padding: "22px 30px", fontFamily: "Inter Display", fontWeight: 900, fontSize: 52, lineHeight: 1.05, color: "#1E1418", textAlign: "center" }}>{children}</div>
    <svg width={80} height={60} style={{ position: "absolute", [tail === "l" ? "left" : "right"]: 70, bottom: -52 } as React.CSSProperties}><path d={tail === "l" ? "M 0 0 L 60 0 L 10 56 Z" : "M 20 0 L 80 0 L 70 56 Z"} fill="#FFFFFF" stroke="#1E1418" strokeWidth={6} /><rect x={6} y={0} width={66} height={8} fill="#FFFFFF" /></svg>
  </div>
) : null;
export const Intro: React.FC<{ k: number; name: string; sub: string; color: string }> = ({ k, name, sub, color }) => {
  const q = 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
  return (
    <div style={{ position: "absolute", left: 40, top: 270, transform: `translateX(${(1 - q) * -700}px) rotate(-4deg)` }}>
      <div style={{ background: color, border: "6px solid #1E1418", borderRadius: 18, padding: "10px 30px", fontFamily: "Inter Display", fontWeight: 900, fontSize: 96, color: "#FFFFFF", WebkitTextStroke: "3px #1E1418", boxShadow: "10px 10px 0 #1E1418" }}>{name}</div>
      <div style={{ marginTop: 14, marginLeft: 20, background: "#FFFFFF", border: "5px solid #1E1418", borderRadius: 14, padding: "8px 20px", fontFamily: "Inter Display", fontWeight: 900, fontSize: 40, color: "#1E1418", display: "inline-block" }}>{sub}</div>
    </div>
  );
};
const Hud: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const c = chanceAt(t), col = c > 70 ? "#4AC86A" : c > 30 ? "#F2C437" : "#E53935";
  const comp = t < tPat ? "?" : t < tEve + 1.2 ? "✕" : "✓";
  return (
    <div style={{ position: "absolute", left: 30, top: 150, background: "rgba(20,16,24,.82)", border: "4px solid #1E1418", borderRadius: 18, padding: "10px 16px", width: 300,
      transform: c === 0 && t < tStart2 + 1 ? `translateX(${Math.sin(frame * 2) * 6}px)` : undefined }}>
      <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 22, color: "#C9D2E0" }}>ШАНС НА ПОБЕДУ</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
        <div style={{ flex: 1, height: 18, background: "#2A2430", borderRadius: 9, overflow: "hidden" }}><div style={{ width: `${c}%`, height: "100%", background: col }} /></div>
        <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: 36, color: col, width: 80, textAlign: "right" }}>{c}%</div>
      </div>
      <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 22, color: comp === "✕" ? "#FF6A5A" : comp === "✓" ? "#4AC86A" : "#C9D2E0", marginTop: 4 }}>КОМПАС: {comp}</div>
    </div>
  );
};
const BigCompass: React.FC<{ frame: number; x: number; y: number; s: number; spin?: number }> = ({ frame, x, y, s, spin = 0 }) => (
  <g transform={`translate(${x}, ${y}) scale(${s}) rotate(${spin})`}>
    <circle r={120} fill="#C8D2DA" stroke="#1E1418" strokeWidth={10} />
    <circle r={100} fill="#FFFFFF" stroke="#8A9AA8" strokeWidth={4} />
    {["С", "В", "Ю", "З"].map((l, i) => <text key={l} x={Math.sin(i * Math.PI / 2) * 74} y={-Math.cos(i * Math.PI / 2) * 74 + 12} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={34} fill="#1E1418">{l}</text>)}
    <g transform={`rotate(${Math.sin(frame / 4) * 70})`}><path d="M 0 -70 L 16 0 L 0 70 L -16 0 Z" fill="#D42A2A" stroke="#1E1418" strokeWidth={4} /><path d="M 0 0 L 16 0 L 0 70 L -16 0 Z" fill="#2A3A55" /></g>
    <circle r={10} fill="#1E1418" /><rect x={-14} y={-146} width={28} height={30} rx={8} fill="#C8D2DA" stroke="#1E1418" strokeWidth={6} />
    <path d="M -60 -70 Q -20 -96 30 -90" stroke="#FFFFFF" strokeWidth={14} fill="none" opacity={0.7} strokeLinecap="round" />
  </g>
);
const Frog: React.FC<{ x: number; y: number; s: number; wave: number; frame: number }> = ({ x, y, s, wave, frame }) => (
  <g transform={`translate(${x}, ${y}) scale(${s})`}>
    <ellipse cx={0} cy={30} rx={110} ry={30} fill="#3E8A3A" stroke="#1E1418" strokeWidth={5} />
    <ellipse cx={0} cy={0} rx={60} ry={44} fill="#6AC84A" stroke="#1E1418" strokeWidth={5} />
    {[-1, 1].map((sd) => <g key={sd}><circle cx={sd * 28} cy={-40} r={20} fill="#6AC84A" stroke="#1E1418" strokeWidth={5} /><circle cx={sd * 28} cy={-40} r={11} fill="#FFFFFF" /><circle cx={sd * 28 + 2} cy={-38} r={6} fill="#1E1418" /></g>)}
    <path d="M -26 8 Q 0 24 26 8" stroke="#1E1418" strokeWidth={5} fill="none" strokeLinecap="round" />
    <g transform={`translate(52, -4) rotate(${-40 - wave * 30 * Math.sin(frame / 3)})`}><rect x={0} y={-8} width={50} height={16} rx={8} fill="#6AC84A" stroke="#1E1418" strokeWidth={4} /><circle cx={54} cy={0} r={12} fill="#6AC84A" stroke="#1E1418" strokeWidth={4} /></g>
  </g>
);
const SadSun: React.FC<{ frame: number; hide: number }> = ({ frame, hide }) => (
  <g transform={`translate(${540 + hide * 120}, ${380 + hide * 30})`}>
    {Array.from({ length: 12 }, (_, i) => <rect key={i} x={-10} y={-210} width={20} height={56} rx={10} fill="#FFC83A" stroke="#1E1418" strokeWidth={4} transform={`rotate(${i * 30 + frame})`} />)}
    <circle r={140} fill="#FFD84A" stroke="#1E1418" strokeWidth={7} />
    {[-1, 1].map((sd) => <path key={sd} d={`M ${sd * 50 - 20} -20 Q ${sd * 50} ${-6} ${sd * 50 + 20} -20`} stroke="#1E1418" strokeWidth={8} fill="none" strokeLinecap="round" />)}
    <path d="M -40 60 Q 0 30 40 60" stroke="#1E1418" strokeWidth={8} fill="none" strokeLinecap="round" />
    <path d="M 52 0 q -6 20 0 30 q 8 4 10 -4 q 0 -12 -10 -26" fill="#BFE6FF" stroke="#1E1418" strokeWidth={3} />
  </g>
);
const Clouds: React.FC<{ k: number }> = ({ k }) => (
  <g transform={`translate(${-500 + 500 * k}, 0)`}>
    {[[300, 420, 1.6], [700, 360, 1.9], [520, 520, 1.5]].map(([cx, cy, s], i) => (
      <g key={i} transform={`translate(${cx}, ${cy}) scale(${s})`}>
        {[[-80, 10, 70], [-10, -20, 90], [70, 6, 74], [0, 30, 80]].map(([bx, by, r], j) => <circle key={j} cx={bx} cy={by} r={r + 5} fill="#1E1418" />)}
        {[[-80, 10, 70], [-10, -20, 90], [70, 6, 74], [0, 30, 80]].map(([bx, by, r], j) => <circle key={`c${j}`} cx={bx} cy={by} r={r} fill="#A8B2C0" />)}
        <ellipse cx={-20} cy={-40} rx={60} ry={24} fill="#C8D0DA" />
      </g>
    ))}
  </g>
);
const Tape: React.FC = () => (
  <g>{Array.from({ length: 24 }, (_, i) => <rect key={i} x={i * 50 - 20} y={1290} width={50} height={26} fill={i % 2 ? "#FFFFFF" : "#D42A2A"} stroke="#1E1418" strokeWidth={3} />)}
    {[100, 980].map((x) => <rect key={x} x={x - 8} y={1200} width={16} height={330} fill="#8A8A94" stroke="#1E1418" strokeWidth={4} />)}</g>
);

export const Tur1: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const { s, f, d } = sceneAt(t);
  const k = Math.min(1, f / d);
  const cuts = [tLost - 0.1, tNever - 0.15, tCup - 0.15, tStart - 0.15, tNone - 0.15, tStart2 - 0.1, tBrought - 0.1];
  const flash = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.12 ? 1 - (t - c) / 0.12 : 0), 0);
  const punch = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.35 ? 1 - (t - c) / 0.35 : 0), 0);
  const shake = punch * Math.sin(frame * 2.6) * 14;
  const run = (o: number, sp = 1): ToonPose => runPose(frame + o, sp);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, 0)` }}>
        {s === "hook" && (<Cam s={1 + 0.15 * k}>
          <Forest id="hk" frame={frame} />
          <Lay>
            <Toon id="h-r" x={300} y={1320} s={0.8} look={T_RYZHIY} pose={run(8)} expr="tired" rope frame={frame} />
            <Toon id="h-m" x={790} y={1340} s={0.78} look={T_MALOY} pose={run(4)} expr="smile" frame={frame} />
            <Toon id="h-s" x={540} y={1720 + Math.sin(frame / 3) * 4} s={1.45} look={T_SHTURMAN} pose={{ ...run(0), armR: { sh: 120, el: 20 } }} expr="smug" propR="map" frame={frame} blink={blink(frame)} />
          </Lay>
        </Cam>)}
        {s === "drop" && (<>
          <Forest id="dr" frame={frame} path={false} />
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 55%, rgba(0,0,0,0) 20%, rgba(0,0,0,.55) 75%)" }} />
          <Lay><BigCompass frame={frame} x={540} y={700 + 700 * sm(Math.min(1, f / 1.1))} s={2.2 - 0.6 * k} spin={f * 400} /></Lay>
        </>)}
        {s === "lost" && (<Cam s={1.08 + 0.05 * k}>
          <Forest id="ls" frame={frame} cloudy={0.6} />
          <Lay>
            <Toon id="l-r" x={250} y={1500} s={1.0} look={T_RYZHIY} pose={{ ...STAND, head: Math.sin(frame / 6) * 10 }} expr="panic" rope frame={frame} lookX={-1} />
            <Toon id="l-m" x={830} y={1520} s={0.95} look={T_MALOY} pose={{ ...STAND, head: -Math.sin(frame / 7) * 10 }} expr="panic" frame={frame} lookX={1} />
            <Toon id="l-s" x={540} y={1760} s={1.3} look={T_SHTURMAN} pose={{ ...STAND, armL: { sh: 70, el: 20 }, armR: { sh: 70, el: 20 }, head: Math.sin(frame / 5) * 12 }} expr="shock" frame={frame} sweat lookX={Math.sin(frame / 5)} />
          </Lay>
        </Cam>)}
        {s === "cup" && (<Cam s={1.0 + 0.12 * k} y={40 * k}><FlagAlley frame={frame} />
          <Lay>{[[380, T_RYZHIY, 8], [700, T_MALOY, 4], [540, T_SHTURMAN, 0]].map(([x, lk, o], i) => (
            <Toon key={i} id={`c${i}`} x={x as number} y={1500 + i * 60} s={0.7 + i * 0.1} look={lk as typeof T_ME} pose={runPose(frame + (o as number), 0.6, 2)} expr="smile" rope={i === 0} frame={frame} />
          ))}</Lay>
        </Cam>)}
        {s === "kit" && (<>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 45%, #5AB0F0 0%, #2A6AC8 70%)" }} />
          <Lay>
            {Array.from({ length: 16 }, (_, i) => <rect key={i} x={-200} y={-40 + i * 130} width={1500} height={50} fill="#FFFFFF" opacity={0.06} transform="rotate(-12 540 960)" />)}
            {[[200, T_SHTURMAN], [420, T_RYZHIY], [640, T_MALOY], [860, T_ME]].map(([x, lk], i) => {
              const kk = ramp(t, tFour + i * 0.15, 0.3);
              return kk > 0 && <Toon key={i} id={`k${i}`} x={x as number} y={1380 - (1 - kk) * 200} s={0.62} look={lk as typeof T_ME} pose={STAND} expr={i === 1 && t >= tForty ? "tired" : "smile"} rope={i === 1 && t >= tForty} frame={frame} />;
            })}
            {t >= tForty && Array.from({ length: 5 }, (_, i) => {
              const kk = sm(ramp(t, tForty + i * 0.12, 0.35));
              return <g key={i} transform={`translate(${420 + (i - 2) * 26}, ${-200 + 1000 * kk - i * 40})`}><ellipse rx={70} ry={52} fill="none" stroke="#1E1418" strokeWidth={22} /><ellipse rx={70} ry={52} fill="none" stroke={["#E8762A", "#2A9ADF", "#D42A2A", "#F2C437", "#4AC86A"][i]} strokeWidth={14} /></g>;
            })}
          </Lay>
          <Title k={ramp(t, tFour, 0.25)} top={300} size={70}>4 ЧЕЛОВЕКА</Title>
          <Title k={ramp(t, tForty, 0.25)} top={400} size={70} color="#F2C437">40 КГ ВЕРЁВОК</Title>
          <Title k={ramp(t, tMap, 0.25)} top={500} size={70} color="#FF8A7A">1 КАРТА</Title>
        </>)}
        {s === "fav" && (<Cam s={1.0 + 0.08 * k}><StartArch frame={frame} />
          <Lay>
            <Toon id="f1" x={260} y={1640} s={0.95} look={T_RYZHIY} pose={{ ...STAND, armR: { sh: 150, el: 0 } }} expr="smile" rope frame={frame} />
            <Toon id="f2" x={820} y={1640} s={0.9} look={T_MALOY} pose={{ ...STAND, armL: { sh: 150, el: 0 }, armR: { sh: 150, el: 0 } }} expr="grin" frame={frame} />
            <Toon id="f3" x={540} y={1760} s={1.15} look={T_SHTURMAN} pose={{ ...STAND, armL: { sh: 30, el: -110 }, armR: { sh: 30, el: -110 } }} expr={t >= tExactly ? "neutral" : "proud"} frame={frame} />
          </Lay>
          <Title k={ramp(t, tFav, 0.25)} top={300} size={74} color="#F2C437">ФАВОРИТЫ</Title>
          {t >= tExactly && <div style={{ position: "absolute", left: 0, right: 140, top: 430, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 120, color: "#E53935",
            WebkitTextStroke: "3px #1E1418" }}>0{Math.max(0, 3 - Math.floor((t - tExactly) * 2.2))}:00</div>}
        </Cam>)}
        {s === "meet" && (<Cam s={1.0 + 0.05 * k}><FlagAlley frame={frame} />
          <Lay>{[[200, T_SHTURMAN], [420, T_RYZHIY], [640, T_MALOY], [860, T_ME]].map(([x, lk], i) => (
            <Toon key={i} id={`mt${i}`} x={x as number} y={1600} s={0.78} look={lk as typeof T_ME} pose={{ ...STAND, armR: { sh: 130 + Math.sin(frame / 4 + i) * 20, el: 30 } }} expr="grin" frame={frame} rope={i === 1} />
          ))}</Lay>
        </Cam>)}
        {(s === "sh" || s === "ry" || s === "ma" || s === "me") && (<>
          <div style={{ position: "absolute", inset: 0, background: s === "sh" ? "radial-gradient(circle at 50% 40%, #FF8A5A, #C8301E)" : s === "ry" ? "radial-gradient(circle at 50% 40%, #6A9AF0, #1E3A9A)" : s === "ma" ? "radial-gradient(circle at 50% 40%, #FFD86A, #D89A1E)" : "radial-gradient(circle at 50% 40%, #FFB8D0, #C85A8A)" }} />
          <Lay>
            {Array.from({ length: 18 }, (_, i) => <path key={i} d={`M 540 760 L ${540 + Math.cos(i / 18 * Math.PI * 2 + frame / 60) * 1600} ${760 + Math.sin(i / 18 * Math.PI * 2 + frame / 60) * 1600} L ${540 + Math.cos((i + 0.5) / 18 * Math.PI * 2 + frame / 60) * 1600} ${760 + Math.sin((i + 0.5) / 18 * Math.PI * 2 + frame / 60) * 1600} Z`} fill="#FFFFFF" opacity={0.1} />)}
            {s === "sh" && (<>
              {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M ${((frame * 22 + i * 220) % 1400) - 200} ${400 + i * 80} l -160 0`} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.6} />)}
              <Toon id="ish" x={560} y={1720} s={2.4} look={T_SHTURMAN} pose={{ ...STAND, armR: { sh: 30, el: -110 } }} expr="smug" frame={frame * 2} blink={blink(frame)} lookX={0.4} />
            </>)}
            {s === "ry" && <Toon id="iry" x={540} y={1720} s={2.4} look={T_RYZHIY} pose={STAND} expr="tired" rope frame={frame} blink={blink(frame, 1)} />}
            {s === "ma" && <Toon id="ima" x={540} y={1720} s={2.4} look={T_MALOY} pose={{ ...STAND, armR: { sh: 150, el: 10 } }} expr="proud" propR="cup" frame={frame} />}
            {s === "me" && <Toon id="ime" x={540} y={1720} s={2.4} look={T_ME} pose={{ ...STAND, armR: { sh: 160, el: -30 + Math.sin(frame / 3) * 25 } }} expr="smile" frame={frame} blink={blink(frame, 2)} />}
          </Lay>
          {s === "sh" && <Intro k={ramp(t, tSh - 0.1, 0.35)} name="ШТУРМАН" sub="«лес меня чувствует»" color="#D42A2A" />}
          {s === "ry" && <Intro k={ramp(t, tRy - 0.1, 0.35)} name="РЫЖИЙ" sub="все верёвки · 0 слов" color="#2346B8" />}
          {s === "ma" && <Intro k={ramp(t, tMa - 0.1, 0.35)} name="МАЛОЙ" sub="младший · держит кубок" color="#E0A82A" />}
          {s === "me" && <Intro k={ramp(t, tMe, 0.35)} name="И Я" sub="рассказываю" color="#D9609A" />}
        </>)}
        {s === "start" && (() => {
          const out = sm(ramp(t, tFly - 0.2, 0.9));
          const stop = t >= tPat - 0.1;
          return (<Cam s={stop ? 1.0 + 0.5 * sm(ramp(t, tPat - 0.1, 0.6)) : 1} ox="50% 62%"><StartArch frame={frame} flash={t < tStart + 0.2 ? 0.6 * (1 - (t - tStart) / 0.2) : 0} />
            <Lay>
              <Toon id="sr" x={250} y={1700} s={0.9} look={T_RYZHIY} pose={STAND} expr="neutral" rope frame={frame} />
              <Toon id="sm" x={830} y={1700} s={0.9} look={T_MALOY} pose={STAND} expr="neutral" frame={frame} />
              <Toon id="ss" x={540} y={1760 - out * 120} s={1.15 - out * 0.1} look={t >= tPale ? PALE : T_SHTURMAN}
                pose={stop ? { ...STAND, armR: { sh: 18, el: -40 + Math.sin(frame * 1.2) * 20 }, armL: { sh: 18, el: -40 - Math.sin(frame * 1.2) * 20 } } : t >= tFly - 0.2 ? run(0, 1.3) : STAND}
                expr={t >= tPale ? "panic" : stop ? "shock" : "smug"} frame={frame} sweat={t >= tPale} lookY={stop ? 1 : 0} />
            </Lay>
            {t >= tPat && t < tPale && <Title k={ramp(t, tPat, 0.2)} top={420} size={90} color="#F2C437" rot={6}>ХЛОП-ХЛОП</Title>}
          </Cam>);
        })()}
        {s === "none" && (<>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 45%, #FF6A5A, #7A0E16)" }} />
          <Lay>
            <BigCompass frame={frame} x={540} y={700} s={1.6} />
            <path d="M 320 480 L 760 920 M 760 480 L 320 920" stroke="#E53935" strokeWidth={50} strokeLinecap="round" opacity={sm(ramp(t, tNone + 0.4, 0.2))} />
            <Toon id="nn" x={540} y={2200} s={2.0} look={PALE} pose={STAND} expr="panic" frame={frame} sweat />
          </Lay>
          <Title k={ramp(t, tNone + 0.4, 0.2)} top={260} size={96} color="#FFFFFF">КОМПАСА НЕТ</Title>
        </>)}
        {s === "calm" && (<Cam s={1.0 + 0.1 * k}>
          <Forest id="cm" frame={frame} cloudy={0.6} />
          <Lay><Toon id="cs" x={560} y={1760} s={2.3} look={T_SHTURMAN} pose={{ ...STAND, armR: { sh: 165, el: 10 } }} expr="smug" propR="finger" talk={0.3 + 0.3 * Math.abs(Math.sin(frame / 3))} frame={frame} lookY={-1} /></Lay>
          <Bubble k={ramp(t, tCalm, 0.3)} x={60} y={330} w={760}>«Спокойно. Я ориентируюсь <span style={{ color: "#E0A82A" }}>по солнцу</span>»</Bubble>
        </Cam>)}
        {s === "sun" && (<Cam s={1.05} y={-60 + 60 * k}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#8A9AB0, #C8D0DA)" }} />
          <Lay><SadSun frame={frame} hide={sm(ramp(t, tSun + 0.6, 1.0))} /><Clouds k={sm(ramp(t, tSun + 0.4, 1.2))} /></Lay>
          <Title k={ramp(t, tSun + 1.2, 0.25)} top={1000} size={78} color="#FFFFFF">СОЛНЦА НЕТ</Title>
        </Cam>)}
        {(s === "km1" || s === "km2") && (<Cam s={1.05 + 0.08 * k} x={s === "km2" ? 0 : 0}>
          <div style={{ position: "absolute", inset: 0, transform: s === "km2" ? "scaleX(-1)" : undefined }}><Forest id={s} frame={frame} cloudy={0.7} swamp={1} path={false} /></div>
          <Lay>
            <Frog x={760} y={1290} s={0.9} wave={s === "km2" ? 1 : 0} frame={frame} />
            {[[T_SHTURMAN, 0, 540], [T_RYZHIY, 8, 300], [T_MALOY, 4, 800]].map(([lk, o, x], i) => (
              <Toon key={i} id={`${s}${i}`} x={(x as number) + (1 - k) * (s === "km1" ? -200 : 200)} y={1700 + i * 40} s={0.95 - i * 0.05} look={lk as typeof T_ME} pose={run(o as number)} expr={i === 0 ? "smug" : "tired"} rope={i === 1} frame={frame} />
            ))}
          </Lay>
          <Title k={ramp(t, s === "km1" ? tKm1 : tKm2, 0.25)} top={300} size={84} color="#F2C437">{s === "km1" ? "КМ 1 → БОЛОТО" : "КМ 2 → БОЛОТО"}</Title>
          {s === "km2" && <Bubble k={ramp(t, tKm2 + 0.9, 0.3)} x={560} y={900} w={360} tail="r">«ОПЯТЬ ВЫ?»</Bubble>}
        </Cam>)}
        {s === "same" && (<>
          <Forest id="sm" frame={frame} cloudy={0.7} swamp={1} path={false} />
          <Lay>
            <Frog x={820} y={1300} s={0.8} wave={1} frame={frame} />
            <Toon id="sr" x={480} y={1780} s={2.4} look={T_RYZHIY} pose={STAND} expr="tired" rope talk={t >= tSame && t < tSame + 1.2 ? 0.4 + 0.4 * Math.abs(Math.sin(frame / 2.5)) : 0} frame={frame} lookX={0.6} blink={blink(frame, 3)} />
          </Lay>
          <Title k={ramp(t, tKm3, 0.25)} top={260} size={76} color="#F2C437">КМ 3</Title>
          <Bubble k={ramp(t, tSame, 0.3)} x={140} y={380} w={720}>«Это <span style={{ color: "#3E8A3A" }}>то же самое</span> болото»</Bubble>
        </>)}
        {s === "coach" && (<Cam s={1.0 + 0.15 * k} ox="50% 60%"><StartArch frame={frame} />
          <Lay>
            <Tape />
            <Toon id="co" x={540} y={1800} s={1.6} look={T_COACH} pose={{ ...STAND, armL: { sh: 155, el: 120 + Math.sin(frame / 3) * 10 }, armR: { sh: 155, el: 120 - Math.sin(frame / 3) * 10 } }} expr="panic" frame={frame} sweat />
            <Toon id="cg" x={170} y={1720} s={0.9} look={T_GIRL} pose={STAND} expr="shock" frame={frame} />
          </Lay>
        </Cam>)}
        {s === "lick" && (<>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 40%, #9AD86A, #3E7A2A)" }} />
          <Lay>
            {t >= tUp && Array.from({ length: 5 }, (_, i) => <path key={i} d={`M ${((frame * 16 + i * 260) % 1300) - 150} ${260 + i * 60} q 60 -30 120 0 t 120 0`} stroke="#FFFFFF" strokeWidth={7} fill="none" opacity={0.7} strokeLinecap="round" />)}
            <Toon id="lk" x={540} y={1760} s={2.4} look={T_SHTURMAN} pose={t < tUp ? { ...STAND, armR: { sh: 40, el: 110 } } : { ...STAND, armR: { sh: 168, el: 6 } }} expr={t < tUp ? "tongue" : "smug"} propR="finger" frame={frame} lookY={t >= tUp ? -1 : 0} />
          </Lay>
          {t >= tUp && <Title k={ramp(t, tUp + 0.2, 0.25)} top={300} size={70} color="#FFFFFF">ВЕТЕР — С ЮГА!</Title>}
        </>)}
        {s === "back" && (() => {
          const arrive = t >= tStart2 - 0.6;
          return arrive ? (<Cam s={1.0 + 0.1 * sm(ramp(t, tStart2 - 0.6, 1))}><StartArch frame={frame} />
            <Lay>
              <Toon id="b-c" x={850} y={1620} s={0.95} look={T_COACH} pose={{ ...STAND, armL: { sh: 155, el: 120 }, armR: { sh: 155, el: 120 } }} expr="shock" frame={frame} />
              <Toon id="b-g" x={200} y={1620} s={0.9} look={T_GIRL} pose={{ ...STAND, armR: { sh: 120, el: 40 } }} expr="grin" frame={frame} />
              <Toon id="b-s" x={540} y={1780} s={1.2} look={T_SHTURMAN} pose={{ ...STAND, armL: { sh: 150, el: 0 }, armR: { sh: 150, el: 0 } }} expr="proud" frame={frame} />
            </Lay>
            <Title k={ramp(t, tStart2, 0.2)} top={280} size={110} color="#E53935">СТАРТ?!</Title>
          </Cam>) : (<Cam s={1.05 + 0.1 * k}><Forest id="bk" frame={frame} cloudy={0.5} />
            <Lay>
              <Toon id="b1" x={300} y={1520} s={0.85} look={T_RYZHIY} pose={run(8)} expr="tired" rope frame={frame} />
              <Toon id="b2" x={790} y={1530} s={0.8} look={T_MALOY} pose={run(4)} expr="tired" frame={frame} />
              <Toon id="b3" x={540} y={1800} s={1.35} look={T_SHTURMAN} pose={{ ...run(0), armR: { sh: 120, el: 10 } }} expr="proud" propR="finger" frame={frame} />
            </Lay>
            <Title k={ramp(t, tLead, 0.25)} top={300} size={72} color="#FFFFFF">«ЗА МНОЙ!»</Title>
          </Cam>);
        })()}
        {s === "fine" && (<>
          <div style={{ position: "absolute", inset: 0, background: "#141018" }} />
          <div style={{ position: "absolute", left: 90, right: 90, top: 330, background: "#0A0A0E", border: "8px solid #3A3640", borderRadius: 20, padding: 30, fontFamily: "JetBrains Mono", fontWeight: 700, color: "#F2C437" }}>
            <div style={{ fontSize: 40, color: "#C9D2E0", marginBottom: 18 }}>КУБОК КОНДРАТЬЕВА · ЭТАП 1</div>
            {[["ЧУВАШИЯ", "+0:00", "#4AC86A"], ["МАРИЙ ЭЛ", "+0:00", "#4AC86A"], ["МОСКВА", t >= tFine ? "+40:00" : "…", "#E53935"]].map(([n, v, c], i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 56, padding: "8px 0", color: i === 2 ? c : "#F2C437",
                transform: i === 2 && t >= tFine && t < tFine + 0.4 ? `translateX(${Math.sin(frame * 3) * 10}px)` : undefined }}><span>{n}</span><span>{v}</span></div>
            ))}
          </div>
          <Lay>{[[300, T_RYZHIY], [540, T_SHTURMAN], [780, T_MALOY]].map(([x, lk], i) => (
            <Toon key={i} id={`fn${i}`} x={x as number} y={1950} s={1.15} look={lk as typeof T_ME} pose={{ ...STAND, head: 10 }} expr={t >= tLose ? "tired" : "shock"} frame={frame} rope={i === 0} />
          ))}</Lay>
          <Title k={ramp(t, tLose, 0.25)} top={900} size={84} color="#E53935">ЭТАП ПРОИГРАН</Title>
        </>)}
        {s === "eve" && (<Cam s={1.0 + 0.12 * k}>
          <Forest id="ev" frame={frame} path={false} />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(rgba(255,120,40,.35), rgba(60,20,60,.45))" }} />
          <Lay>
            <Toon id="e-s" x={520} y={1850} s={1.6} look={T_SHTURMAN} pose={STAND} expr={t >= tHood + 0.3 ? "shock" : "smile"} frame={frame} lookY={-1} />
            <Toon id="e-m" x={830} y={1700} s={1.1} look={T_MALOY} pose={{ ...STAND, armL: { sh: 120 + 40 * sm(ramp(t, tHood - 0.6, 0.8)), el: 40 } }} expr="grin" propL="compass" frame={frame} />
            {t >= tHood && Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, r = 40 + 50 * ((frame / 10) % 1); return <path key={i} d={`M ${620 + Math.cos(a) * r} ${820 + Math.sin(a) * r} l ${Math.cos(a) * 30} ${Math.sin(a) * 30}`} stroke="#FFF6A0" strokeWidth={8} strokeLinecap="round" />; })}
          </Lay>
          <Title k={ramp(t, tHood, 0.25)} top={300} size={76} color="#F2C437">ИЗ КАПЮШОНА!</Title>
        </Cam>)}
        {s === "podium" && (<>
          <Podium frame={frame} confetti={t >= tBrought ? 1 : 0} />
          <Lay>
            <Toon id="p-m" x={540} y={1260} s={0.95} look={T_MALOY} pose={{ ...STAND, armR: { sh: 165, el: 6 } }} expr="proud" propR="cup" frame={frame} />
            <Toon id="p-r" x={250} y={1350} s={0.9} look={T_RYZHIY} pose={{ ...STAND, armL: { sh: 140, el: 20 } }} expr="smile" frame={frame} />
            <Toon id="p-s" x={830} y={1400} s={0.9} look={T_SHTURMAN} pose={{ ...STAND, armL: { sh: 70, el: 50 } }} expr={t >= tWithout ? "tongue" : "grin"} propL="compass" frame={frame} />
          </Lay>
          <Title k={ramp(t, tBrought, 0.25)} top={300} size={88} color="#F2C437">КУБОК — НАШ</Title>
          {t >= tWithout && <Title k={ramp(t, tWithout, 0.25)} top={430} size={54} color="#FFFFFF">без компаса, зато со Штурманом</Title>}
        </>)}
        {s === "choice" && (<>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, #C8301E 0 50%, #2346B8 50% 100%)" }} />
          <Lay>
            <Toon id="ch-s" x={270} y={1500} s={1.05} look={T_SHTURMAN} pose={{ ...STAND, armR: { sh: 165, el: 6 } }} expr="smug" propR="finger" frame={frame} />
            <Toon id="ch-m" x={800} y={1500} s={1.05} look={T_MALOY} pose={{ ...STAND, armL: { sh: 120, el: 40 } }} expr="grin" propL="compass" frame={frame} />
            <circle cx={540} cy={1000} r={80} fill="#FFFFFF" stroke="#1E1418" strokeWidth={8} />
            <text x={540} y={1028} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={70} fill="#1E1418">ИЛИ</text>
          </Lay>
          <div style={{ position: "absolute", left: 30, width: 460, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 58, color: "#FFFFFF", WebkitTextStroke: "2px #1E1418",
            opacity: ramp(t, tWho, 0.3), lineHeight: 1.05 }}>ЧУВСТВУЕТ<br />ЛЕС</div>
          <div style={{ position: "absolute", right: 150, width: 420, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 58, color: "#FFFFFF", WebkitTextStroke: "2px #1E1418",
            opacity: ramp(t, tCheck, 0.3), lineHeight: 1.05 }}>ПРОВЕРЯЕТ<br />КАПЮШОН</div>
          {t >= tWrite && <Title k={ramp(t, tWrite, 0.25)} top={560} size={64} color="#F2C437">ПИШИ В КОММЕНТАРИЯХ ↓</Title>}
        </>)}
      </AbsoluteFill>

      {s === "hook" && (
        <div style={{ position: "absolute", left: 40, right: 150, top: 300, fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1.0, textAlign: "center",
          transform: `scale(${1 + 0.2 * punch})`, WebkitTextStroke: "3px #1E1418", textShadow: "0 7px 0 #1E1418" }}>
          <div style={{ fontSize: 64, color: "#FFFFFF" }}>ЕСЛИ ШТУРМАН<br />ПОТЕРЯЛ КОМПАС —</div>
        </div>
      )}
      {(s === "drop" || s === "lost") && (
        <div style={{ position: "absolute", left: 40, right: 150, top: 300, fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1.0, textAlign: "center",
          transform: `scale(${1 + 0.25 * punch}) rotate(-3deg)`, WebkitTextStroke: "3px #1E1418", textShadow: "0 7px 0 #1E1418" }}>
          <div style={{ fontSize: 64, color: "#FFFFFF" }}>ЕСЛИ ШТУРМАН<br />ПОТЕРЯЛ КОМПАС —</div>
          {s === "lost" && <div style={{ fontSize: 100, color: "#FF4A3A", marginTop: 14 }}>НЕ ИДИ ЗА НИМ<br />В ЛЕС</div>}
        </div>
      )}
      {s === "cup" && (
        <div style={{ position: "absolute", left: 40, right: 150, top: 290, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, WebkitTextStroke: "3px #1E1418", textShadow: "0 7px 0 #1E1418" }}>
          <div style={{ fontSize: 92, color: "#F2C437", transform: `scale(${0.6 + 0.4 * ramp(t, tCup, 0.3)})` }}>КУБОК<br />КОНДРАТЬЕВА</div>
          {t >= tTeam && <div style={{ display: "inline-block", marginTop: 20, background: "#D42A2A", border: "6px solid #1E1418", borderRadius: 16, padding: "6px 26px", fontSize: 60, color: "#FFFFFF",
            transform: `scale(${0.6 + 0.4 * ramp(t, tTeam, 0.25)}) rotate(-3deg)` }}>СБОРНАЯ МОСКВЫ</div>}
        </div>
      )}
      {!["hook", "drop", "lost", "choice", "sh", "ry", "ma", "me", "none"].includes(s) && <Hud t={t} frame={frame} />}
      <div style={{ position: "absolute", inset: 0, background: "#FFFFFF", opacity: 0.7 * flash, pointerEvents: "none" }} />
      <Karaoke words={CW} accents={ACCENTS} pendingColor="#FFF4C2" />
      {withAudio && <Audio src={staticFile("audio/tur1_mix.wav")} />}
    </AbsoluteFill>
  );
};
