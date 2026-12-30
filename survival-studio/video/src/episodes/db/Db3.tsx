import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/db3.words.json";
import { Grain } from "../../ui/Grain";
import { useFonts } from "../../useFonts";
import { NEUTRAL } from "../../rig/Hero";
import { ANYA, Creature, DbDefs, DbMeter, ExitSign, Foreground, Library, ME, Person, Rings, sitPose, STRANGER, TapBucket, Vent } from "../../scenes/Db";
import { idxIn, merge, ramp, sm, Stamp, wordAt } from "../svet/shared";

/*
 * «40 дБ». Серия 3 «Вентиль» — ответ зрителей (TikTok): закрыть вентиль. Ползком к крану, крутить только под её шаги,
 * замирать вместе с ней, заяц Ани в ведре глушит капли. Поворот: Аня не может сдержать кашель. Выбор: куртка / книга.
 */
export const FPS = 30;
const WORDS = (data as { words: Word[] }).words;
const VOICE_END = WORDS[WORDS.length - 1].end, TAIL = 1.6;
export const DB3_FRAMES = Math.round((VOICE_END + TAIL) * FPS);
const W = wordAt(WORDS);
const CW = (() => {
  const out = WORDS.map((w) => ({ ...w }));
  merge(out, "двадцати", 1, "20");
  merge(out, "сорок", 2, "41");
  merge(out, "тридцать", 2, "38.");
  merge(out, "шестидесяти.", 1, "60.");
  merge(out, "сорок", 2, "45,");
  merge(out, "тридцать", 2, "36.");
  merge(out, "тридцать.", 1, "30.");
  merge(out, "сорока.", 1, "40.");
  merge(out, "восемнадцать.", 1, "18.");
  merge(out, "семьдесят.", 1, "70.");
  merge(out, "пяти", 1, "5");
  merge(out, "сорока?", 1, "40?");
  return out;
})();
const ACC: [string, number, "yellow" | "red"][] = [
  ["стоит.", 1, "red"], ["вентиль.", 1, "yellow"], ["слушает.", 1, "red"], ["ковёр.", 1, "yellow"], ["совсем.", 1, "red"], ["скрип.", 1, "yellow"],
  ["замираю", 1, "yellow"], ["кашель.", 1, "red"], ["ноль.", 1, "yellow"], ["зайца.", 1, "yellow"], ["проблема.", 1, "red"], ["70.", 1, "red"], ["метрах.", 2, "red"],
];
const ACCENTS = Object.fromEntries(ACC.map(([w, n, c]) => [idxIn(CW, w, n), c]).filter(([i]) => (i as number) >= 0)) as Record<number, "yellow" | "red">;

/* ---------- Ключевые моменты ---------- */
const tStop = W("не"), tChose = W("вы"), tJet = W("струя", 1), tListen = W("тварь", 2), tCrawl = W("я"), tR1 = W("правило", 1), tParq = W("паркет"),
  tStr = W("чужак"), tMeter = W("шумомер", 1), tZero = W("совсем."), tR2 = W("правило", 2), tSqueal = W("визжит"), tSlow = W("поэтому"), tHer = W("ее"),
  tS1 = W("шаг", 1), tT1 = W("поворот", 1), tS2 = W("шаг", 2), tT2 = W("поворот", 2), tThin = W("струя", 2), t36 = W("тридцать", 2),
  tFreeze = W("она", 3), tR3 = W("правило", 3), tCount = W("считаю"), tSis = W("сестра"), tR4 = W("правило", 4), tCloth = W("капля", 2), tRabbit = W("аня", 1),
  tLast = W("последний"), tQuiet = W("тишина."), tProblem = W("была"), tAnya = W("аня", 2), tCough = W("кашель", 2), tNear = W("а"),
  tChoice = W("что"), tA = W("прижал"), tB = W("или"), tWrite = W("пиши."), tNext = W("следующая");

type Scene = "cold" | "coldV" | "recap" | "listen" | "r1" | "stranger" | "r2" | "squeal" | "steps" | "stepA" | "turnA" | "stepB" | "turnB" | "thin"
  | "freeze" | "sis" | "r4" | "rabbit" | "last" | "quiet" | "problem" | "anya" | "near" | "choice";
const SCENES: [number, Scene][] = [
  [0, "cold"], [tStop - 0.1, "coldV"], [tChose - 0.1, "recap"], [tListen - 0.1, "listen"], [tCrawl - 0.1, "r1"], [tStr - 0.1, "stranger"],
  [tR2 - 0.1, "r2"], [tSqueal - 0.1, "squeal"], [tSlow - 0.1, "steps"], [tS1 - 0.1, "stepA"], [tT1 - 0.1, "turnA"], [tS2 - 0.1, "stepB"], [tT2 - 0.1, "turnB"],
  [tThin - 0.1, "thin"], [tFreeze - 0.1, "freeze"], [tSis - 0.1, "sis"], [tR4 - 0.1, "r4"], [tRabbit - 0.1, "rabbit"], [tLast - 0.1, "last"], [tQuiet - 0.1, "quiet"],
  [tProblem - 0.1, "problem"], [tAnya - 0.1, "anya"], [tNear - 0.1, "near"], [tChoice - 0.1, "choice"],
];
const sceneAt = (t: number) => { let cur: Scene = "cold", start = 0; for (const [a, s] of SCENES) if (t >= a) { cur = s; start = a; } return { s: cur, f: t - start }; };

type Cam = { x: number; y: number; z: number };
const lerpCam = (a: Cam, b: Cam, k: number): Cam => { const q = sm(Math.min(1, Math.max(0, k))); return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, z: a.z + (b.z - a.z) * q }; };
const camT = (c: Cam) => `translate(540 900) scale(${c.z}) translate(${-c.x} ${-c.y})`;

/* Мир: кран с ведром у левой стены зала, Аня слева от ведра, я ползу справа; тварь — у дальних стеллажей слева */
const ANX = -150, MEX0 = 480, MEX1 = 235, STX0 = 760, STX1 = 420, GY = 1450, S = 1.5;
const VENT = { x: -330, y: 330 }, TAP = { x: 60, y: GY }, EXIT = { x: 1560, y: GY - 520 };
const HALL: Cam = { x: 420, y: 1000, z: 0.52 };
const FACE_ANYA = { x: ANX + 60, y: GY - 205 };
const TAPCAM: Cam = { x: 40, y: GY - 200, z: 2.2 };

/* Тварь: стоит у стеллажей → шаги к нам → замерла → ещё ближе к финалу */
const crX = (t: number) => interpolate(t, [tS1, tT2 + 0.8, tLast, tAnya, tNear + 0.6], [-820, -620, -620, -560, -420], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const stepping = (t: number) => (t >= tHer && t < tS1 + 0.1) || (t >= tS1 - 0.1 && t < tT1 - 0.1) || (t >= tS2 - 0.1 && t < tT2 - 0.1);
/* Угол вентиля и струя */
const valveAng = (t: number) => interpolate(t, [tT1 - 0.1, tT1 + 0.6, tT2 - 0.1, tT2 + 0.6, tLast, tLast + 1.2], [0, 50, 50, 100, 100, 190], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const streamAt = (t: number) => interpolate(t, [tT1, tT1 + 0.6, tT2, tT2 + 0.6, tThin, tR4], [1, 0.6, 0.6, 0.3, 0.3, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const dbAt = (t: number) => {
  if (t < tChose - 0.1) return 41 + Math.sin(t * 5) * 1.5;
  if (t >= tParq + 0.3 && t < tParq + 0.9) return 38;
  if (t >= tMeter + 0.3 && t < tR2) return 0;
  if (t < tS1 - 0.1) return stepping(t) && ((t - tHer) % 0.8) < 0.4 ? 45 : 41;
  if (t < t36) return ((t * 1.25) % 1) < 0.5 ? 45 : 41;
  if (t < tRabbit + 0.8) return 36;
  if (t < tQuiet) return interpolate(t, [tRabbit + 0.8, tLast + 1.2], [12, 18], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return 18 + Math.sin(t * 2) * 0.6;
};
const distAt = (t: number) => interpolate(t, [tS1, tT2 + 0.8, tLast, tAnya, tNear + 0.6], [20, 12, 12, 8, 5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/* ---------- Крупно: вентиль и рука ---------- */
const ValveInsert: React.FC<{ frame: number; ang: number; stream: number; grip: number; tremble: number; squeal?: number; age: number; oy?: number }> = ({ frame, ang, stream, grip, tremble, squeal = 0, age, oy = 0 }) => {
  const tr = Math.sin(frame * 2.1) * 3 * tremble;
  return (
    <g>
      <defs>
        <radialGradient id="vWall" cx="0.5" cy="0.45" r="0.7"><stop offset="0" stopColor="#2A2E36" /><stop offset="1" stopColor="#07080B" /></radialGradient>
        <linearGradient id="vPipe" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3A414C" /><stop offset="0.45" stopColor="#9AA3AE" /><stop offset="1" stopColor="#2A3038" /></linearGradient>
        <radialGradient id="vWheel" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stopColor="#D2564A" /><stop offset="1" stopColor="#6A1E18" /></radialGradient>
        <linearGradient id="vSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E8B898" /><stop offset="1" stopColor="#A8705A" /></linearGradient>
      </defs>
      <rect x={0} y={0} width={1080} height={1920} fill="url(#vWall)" />
      {Array.from({ length: 9 }, (_, r) => <rect key={r} x={(r % 2) * -120} y={260 + r * 170} width={1400} height={4} fill="#000" opacity={0.25} />)}
      <g transform={`translate(0 ${oy})`}>
      {/* труба сверху вниз и кран */}
      <rect x={470} y={0} width={110} height={1080} fill="url(#vPipe)" />
      <rect x={455} y={560} width={140} height={60} rx={10} fill="#5E6670" />
      <path d="M 525 1080 L 525 1180 Q 525 1250 600 1250 L 700 1250" stroke="url(#vPipe)" strokeWidth={70} fill="none" strokeLinecap="round" />
      <rect x={690} y={1215} width={40} height={70} rx={8} fill="#6E7680" />
      {/* струя / капли */}
      {stream > 0 && <rect x={708 - 6 * stream} y={1285} width={6 + 26 * stream} height={640} fill="#9CC2FF" opacity={0.5} />}
      {stream > 0 && <rect x={712 - 2 * stream} y={1285} width={4 + 6 * stream} height={640} fill="#E6F0FF" opacity={0.45} />}
      {stream <= 0 && grip >= 0 && <ellipse cx={711} cy={1300 + ((frame % 40) / 40) * 620} rx={7} ry={12} fill="#9CC2FF" opacity={0.85} />}
      {/* вентиль-маховик */}
      <g transform={`translate(${525 + tr} 880) rotate(${ang})`}>
        <circle r={190} fill="none" stroke="url(#vWheel)" strokeWidth={46} />
        <circle r={190} fill="none" stroke="#000" strokeWidth={3} opacity={0.5} />
        {[0, 72, 144, 216, 288].map((a) => <rect key={a} x={-14} y={-190} width={28} height={190} rx={10} fill="url(#vWheel)" transform={`rotate(${a})`} />)}
        <circle r={46} fill="#8A2A22" stroke="#3A0E0A" strokeWidth={6} />
        <circle r={14} fill="#C9CED6" />
        <path d="M -150 -100 A 180 180 0 0 1 -40 -186" stroke="#FFB0A0" strokeWidth={8} fill="none" opacity={0.45} strokeLinecap="round" />
      </g>
      {/* рука сжимает обод справа */}
      {grip > 0 && (
        <g transform={`translate(${tr + 40 * (1 - grip)} ${40 * (1 - grip)})`} opacity={grip}>
          <path d="M 1120 1250 L 860 980 Q 820 940 790 960 L 760 1000 L 1040 1330 Z" fill="#3A4A3A" />
          <path d="M 1120 1250 L 860 980 Q 840 960 820 966" stroke="#5E705A" strokeWidth={8} fill="none" opacity={0.7} />
          <ellipse cx={760} cy={930} rx={78} ry={92} fill="url(#vSkin)" transform="rotate(-30 760 930)" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={690 + i * 4} y={770 + i * 52} width={110} height={44} rx={22} fill="url(#vSkin)" stroke="#7A4A38" strokeWidth={3} transform={`rotate(${-20 + i * 6} ${745} ${790 + i * 52})`} />
          ))}
          <rect x={800} y={980} width={90} height={42} rx={21} fill="url(#vSkin)" stroke="#7A4A38" strokeWidth={3} transform="rotate(-60 840 1000)" />
        </g>
      )}
      {squeal > 0 && <g opacity={squeal}><Rings x={525} y={880} db={60} age={age % 1.6} scale={1.6} /></g>}
      </g>
    </g>
  );
};

/* Плюшевый заяц Ани */
const Plush: React.FC<{ x: number; y: number; r?: number; s?: number }> = ({ x, y, r = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <ellipse cx={-9} cy={-46} rx={7} ry={20} fill="#ECE6DC" stroke="#8A8278" strokeWidth={2} transform="rotate(-12 -9 -46)" />
    <ellipse cx={9} cy={-46} rx={7} ry={20} fill="#ECE6DC" stroke="#8A8278" strokeWidth={2} transform="rotate(12 9 -46)" />
    <circle cx={0} cy={-22} r={16} fill="#F2EDE4" stroke="#8A8278" strokeWidth={2} />
    <ellipse cx={0} cy={6} rx={20} ry={22} fill="#F2EDE4" stroke="#8A8278" strokeWidth={2} />
    <circle cx={-6} cy={-24} r={2.5} fill="#222" /><circle cx={6} cy={-24} r={2.5} fill="#222" />
  </g>
);

export const Db3: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const { s, f } = sceneAt(t);
  const db = dbAt(t);
  const insert = s === "coldV" || s === "squeal" || s === "turnA" || s === "turnB" || s === "last";
  const cuts = [0, tStop - 0.1, tChose - 0.1];
  const flash = cuts.slice(1).reduce((m, c) => Math.max(m, t >= c && t < c + 0.1 ? 1 - (t - c) / 0.1 : 0), 0);
  const punch = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.35 ? 1 - (t - c) / 0.35 : 0), 0);
  const shake = (s === "cold" ? Math.sin(frame * 2.7) * 10 : 0) + (s === "squeal" ? Math.sin(frame * 3.3) * 6 : 0);
  const dip = Math.max(0, 1 - f / 0.15) * (s === "cold" ? 0 : 0.85);
  const stream = streamAt(t);

  /* камера */
  const cam = ((): Cam => {
    switch (s) {
      case "cold": return lerpCam({ x: crX(t) + 160, y: GY - 760, z: 2.0 }, { x: crX(t) + 160, y: GY - 760, z: 2.3 }, f / 3);
      case "recap": return lerpCam({ x: TAP.x + 60, y: GY - 220, z: 3.0 }, { x: TAP.x + 60, y: GY - 240, z: 2.5 }, f / 4);
      case "listen": return lerpCam({ x: crX(t) + 140, y: GY - 700, z: 1.5 }, { x: crX(t) + 160, y: GY - 760, z: 1.9 }, f / 3);
      case "r1": return lerpCam({ x: 420, y: GY - 230, z: 1.6 }, { x: 260, y: GY - 230, z: 1.8 }, f / 6);
      case "stranger": return lerpCam({ x: 560, y: GY - 260, z: 1.3 }, { x: 460, y: GY - 260, z: 1.5 }, f / 5);
      case "r2": return { x: 120, y: GY - 260, z: 1.5 + 0.03 * f };
      case "steps": return lerpCam({ x: crX(t) + 100, y: GY - 300, z: 1.2 }, { x: crX(t) + 120, y: GY - 250, z: 1.5 }, f / 3);
      case "stepA": case "stepB": return { x: crX(t) + 120, y: GY - 120, z: 2.2 };
      case "thin": return { x: TAP.x + 60, y: GY - 200, z: 2.8 };
      case "freeze": return t < tCount ? lerpCam({ x: crX(t) + 140, y: GY - 760, z: 1.7 }, { x: crX(t) + 160, y: GY - 780, z: 2.2 }, f / 2) : lerpCam({ x: 150, y: GY - 240, z: 2.0 }, { x: 150, y: GY - 240, z: 2.4 }, (t - tCount) / 4);
      case "sis": return lerpCam({ x: FACE_ANYA.x, y: FACE_ANYA.y + 30, z: 3.6 }, { x: FACE_ANYA.x, y: FACE_ANYA.y + 20, z: 4.3 }, f / 4);
      case "r4": return { x: TAP.x + 50, y: GY - 40, z: 3.2 };
      case "rabbit": return lerpCam({ x: -20, y: GY - 100, z: 2.2 }, { x: 40, y: GY - 30, z: 2.7 }, f / 3);
      case "quiet": return lerpCam({ x: 200, y: 1150, z: 0.9 }, HALL, f / 4);
      case "anya": return lerpCam({ x: FACE_ANYA.x, y: FACE_ANYA.y + 40, z: 4.6 }, { x: FACE_ANYA.x, y: FACE_ANYA.y + 30, z: 3.6 }, f / 5);
      case "near": return lerpCam({ x: -200, y: GY - 420, z: 1.3 }, { x: -220, y: GY - 460, z: 1.5 }, f / 3);
      case "choice": return { x: -120, y: GY - 360, z: 1.2 };
      default: return HALL;
    }
  })();
  const inLib = !insert && s !== "problem";
  const meX = interpolate(t, [tCrawl, tStr + 0.5], [MEX0, MEX1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const meCrawl = t >= tCrawl && t < tStr + 0.5;
  const meReach = t >= tR2 - 0.1;
  const stX = interpolate(t, [tStr, tR2], [STX0, STX1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stCrawl = t >= tStr && t < tR2;
  const crFlare = s === "listen" || s === "freeze" || s === "cold" ? 1 : s === "near" || s === "choice" ? 0.8 + 0.2 * Math.sin(frame / 5) : 0.4;
  const crTurn = s === "near" || s === "choice" ? 0.5 : s === "listen" ? 0.2 + 0.2 * Math.sin(frame / 20) : 0.3;
  const plushOut = t >= tRabbit + 0.2;
  const rabbitK = ramp(t, tRabbit + 0.2, 0.9);
  const anyaMouth = t >= tSis && t < tR4 || s === "anya" || s === "near" || s === "choice";
  const count = s === "freeze" && t >= tCount ? Math.min(40, 1 + Math.floor((t - tCount) * 4)) : 0;
  const coughRise = s === "anya" || s === "near" || s === "choice" ? 0.5 + 0.5 * Math.sin(frame / 6) : 0;
  const anyaPose = sitPose(frame + 30, anyaMouth
    ? { armL: { sh: -88, el: -108, wr: 0 }, torso: 14 + 8 * coughRise, head: 10 - 6 * coughRise,
        expr: { brow: 1, browTilt: 1, mouth: "flat", blink: s === "anya" && frame % 50 < 4 ? 1 : 0 } }
    : { expr: { brow: 0.6, browTilt: 1, mouth: "sad", blink: frame % 95 < 3 ? 1 : 0 } });
  const mePose = meReach
    ? sitPose(frame, { armL: { sh: -54, el: -98, wr: 0 }, expr: { brow: 0.8, browTilt: 1, mouth: "flat", blink: 0 } })
    : sitPose(frame, { torso: meCrawl ? 34 + Math.sin(frame / 4) * 4 : 14, expr: { brow: 0.7, browTilt: 1, mouth: "flat", blink: frame % 120 < 3 ? 1 : 0 } });

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070B", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, 0)`, filter: "saturate(0.6)" }}>
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <DbDefs frame={frame} />
          {inLib && (
            <g transform={camT(cam)}>
              <Library frame={frame} shadows={<>
                <Person x={meX} y={GY} s={S} look={ME} pose={mePose} flip />
                <Person x={ANX} y={GY} s={S * 0.95} look={ANYA} pose={anyaPose} />
              </>}>
                <Vent x={VENT.x} y={VENT.y} open={1} frame={frame} />
                <ExitSign x={EXIT.x} y={EXIT.y} glow={0.3} />
                <TapBucket x={TAP.x} y={TAP.y} frame={frame} t={t} rate={t >= tLast + 1.2 ? 0 : 0.9} stream={stream} />
                {/* вентиль на трубе */}
                <g transform={`translate(${TAP.x + 1} ${GY - 245}) rotate(${valveAng(t)})`}>
                  <circle r={24} fill="none" stroke="#B2463C" strokeWidth={8} />
                  {[0, 72, 144, 216, 288].map((a) => <rect key={a} x={-2.5} y={-24} width={5} height={24} fill="#B2463C" transform={`rotate(${a})`} />)}
                  <circle r={6} fill="#5A1A14" />
                </g>
                {/* заяц в ведре */}
                {plushOut && rabbitK < 1 && <Plush x={ANX + 40 + (TAP.x + 40 - ANX - 40) * rabbitK} y={GY - 150 - Math.sin(Math.PI * rabbitK) * 90 + 120 * rabbitK} r={rabbitK * 160} s={1.1} />}
                {rabbitK >= 1 && <Plush x={TAP.x + 40} y={GY - 34} r={170} s={0.9} />}
                {/* Аня и я */}
                <Person x={ANX} y={GY} s={S * 0.95} look={plushOut ? { ...ANYA, plush: false } : ANYA} pose={anyaPose} tremble={s === "anya" || s === "near" || s === "choice" ? 1 : 0.35} />
                <Person x={meX} y={GY + (meCrawl ? 14 : 0)} s={S} look={ME} pose={mePose} flip />
                {/* чужак ползёт следом — бесшумно */}
                {t >= tStr
                  ? <Person x={stX} y={GY + 10} s={S} look={STRANGER} flip pose={sitPose(frame + 50, { torso: stCrawl ? 32 + Math.sin(frame / 5) * 4 : 16, expr: { brow: -0.3, browTilt: 0.2, mouth: "flat", blink: 0 } })} />
                  : <Person x={1150} y={GY - 8} s={S} look={STRANGER} lie pose={{ ...NEUTRAL, expr: { brow: 0, browTilt: 0, mouth: "flat", blink: 1 }, armL: { sh: 20, el: -10, wr: 0 }, armR: { sh: 10, el: -20, wr: 0 } }} />}
                {/* тварь */}
                <Creature x={crX(t)} y={GY} s={0.78} frame={frame} step={stepping(t) ? (t * 0.7) % 1 : 0} flare={crFlare} turn={crTurn}
                  mouth={s === "cold" ? 0.3 : s === "near" || s === "choice" ? 0.25 + 0.1 * Math.sin(frame / 7) : 0} />
                {/* кольца */}
                {(s === "recap" || s === "r1" || s === "r2" || s === "listen") && stream > 0 && <Rings x={TAP.x + 40} y={TAP.y - 30} db={41} age={(t - tJet) % 1.6} scale={0.8} />}
                {(s === "steps" || s === "stepA" || s === "stepB") && stepping(t) && <Rings x={crX(t) + 20} y={GY} db={45} age={(t - tHer) % 0.8} scale={0.9} />}
                {s === "thin" && <Rings x={TAP.x + 40} y={TAP.y - 30} db={36} age={(t - tThin) % 1.6} scale={0.7} />}
                {s === "r4" && t < tCloth && <Rings x={TAP.x + 40} y={TAP.y - 30} db={30} age={(t - tR4) % 1.1} scale={0.6} />}
                {s === "r1" && t >= tParq && (
                  <g opacity={ramp(t, tParq, 0.2)}>
                    <rect x={meX - 160} y={GY + 30} width={110} height={16} fill="#8A6A44" stroke="#F2C94C" strokeWidth={4} />
                    <Rings x={meX - 105} y={GY + 38} db={38} age={(t - tParq) % 1.6} scale={0.6} />
                  </g>
                )}
              </Library>
            </g>
          )}
          {inLib && <Foreground frame={frame} />}
          {insert && <ValveInsert frame={frame} ang={s === "coldV" ? Math.sin(frame / 3) * 3 : valveAng(t)} stream={s === "last" ? Math.max(0, 0.25 - 0.25 * ramp(t, tLast, 1.2)) : stream}
            grip={s === "coldV" ? 1 : ramp(t, (s === "squeal" ? tSqueal : s === "last" ? tLast : s === "turnA" ? tT1 : tT2) - 0.1, 0.3)}
            tremble={s === "coldV" ? 1 : 0.4} oy={s === "coldV" ? 300 : 0} squeal={s === "squeal" ? ramp(t, tSqueal + 0.2, 0.2) : 0} age={t - tSqueal} />}
          {s === "problem" && <rect x={0} y={0} width={1080} height={1920} fill="#000" />}
          {s === "r4" && t >= tCloth && (
            <g opacity={ramp(t, tCloth, 0.3)}>
              <rect x={0} y={0} width={1080} height={1920} fill="#05070B" opacity={0.55} />
            </g>
          )}
          <rect x={0} y={0} width={1080} height={1920} fill="url(#dbVig)" />
        </svg>
      </AbsoluteFill>
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: dip }} />

      {/* хук-удар */}
      {(s === "cold" || s === "coldV") && (
        <div style={{ position: "absolute", left: 50, right: 150, top: 430, fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1.0, textShadow: "0 0 24px #000, 0 4px 0 #000",
          transform: `scale(${1 + 0.25 * punch}) rotate(${-2 * punch}deg)`, transformOrigin: "30% 50%" }}>
          <div style={{ fontSize: 66, color: "#FFFFFF" }}>ЕСЛИ ТВАРЬ<br />В 20 МЕТРАХ —</div>
          {s === "coldV" && <div style={{ fontSize: 92, color: "#FF3B30", marginTop: 14, textShadow: "0 0 30px rgba(255,59,48,.8), 0 4px 0 #000" }}>НЕ ТРОГАЙ<br />ВЕНТИЛЬ,<br />ПОКА ОНА<br />СТОИТ</div>}
        </div>
      )}
      {s === "recap" && (<>
        <div style={{ position: "absolute", left: 60, top: 320, padding: "8px 20px", borderRadius: 10, background: "rgba(10,12,18,.85)", border: "4px solid #9AA6BA",
          fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 34, color: "#FFFFFF", letterSpacing: 4 }}>СЕРИЯ 3</div>
        <Stamp k={ramp(t, tChose, 0.25)} color="#F2C94C" top={420} size={50}>ВЫ ВЫБРАЛИ:<br />ЗАКРЫТЬ ВЕНТИЛЬ</Stamp>
      </>)}
      {s === "listen" && <Stamp k={ramp(t, tListen, 0.25)} top={420} size={52}>ОНА СЛУШАЕТ</Stamp>}
      {s === "r1" && <Stamp k={ramp(t, tR1, 0.25)} color="#F2C94C" top={420} size={44}>1 · КОЛЕНИ И ЛОКТИ — НА КОВЁР</Stamp>}
      {s === "stranger" && t >= tZero && <Stamp k={ramp(t, tZero, 0.25)} top={420} size={60}>ЧУЖАК: 0 дБ ?!</Stamp>}
      {(s === "r2" || s === "squeal") && <Stamp k={ramp(t, tR2, 0.25)} color="#F2C94C" top={420} size={44}>2 · КРУТИТЬ ТОЛЬКО ПОД ЕЁ ШАГИ</Stamp>}
      {s === "squeal" && <Stamp k={ramp(t, tSqueal + 0.2, 0.25)} top={540} size={50}>РЕЗКО — ВИЗГ 60 дБ</Stamp>}
      {(s === "stepA" || s === "stepB") && <Stamp k={1} color="#F2C94C" top={420} size={70}>ШАГ</Stamp>}
      {(s === "turnA" || s === "turnB") && <Stamp k={1} color="#3DDC84" top={420} size={70}>ПОВОРОТ</Stamp>}
      {s === "freeze" && <Stamp k={ramp(t, tR3, 0.25)} color="#F2C94C" top={420} size={44}>3 · ЗАМЕРЛА ОНА — ЗАМИРАЮ Я</Stamp>}
      {s === "freeze" && count > 0 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 150, color: "#E6ECF5", textShadow: "0 0 30px #000" }}>{count}</div>
      )}
      {s === "sis" && <Stamp k={ramp(t, tSis + 0.4, 0.25)} top={420} size={50}>КАШЕЛЬ — ВТОРОЙ ДЕНЬ</Stamp>}
      {s === "r4" && <Stamp k={ramp(t, tR4, 0.25)} color="#F2C94C" top={420} size={44}>4 · КАПЛЯ В ТКАНЬ ≈ 0</Stamp>}
      {s === "r4" && (
        <div style={{ position: "absolute", left: 90, right: 90, top: 600, display: "flex", justifyContent: "space-between", fontFamily: "Inter Display", fontWeight: 900 }}>
          <div style={{ padding: "18px 26px", borderRadius: 18, background: "rgba(10,12,18,.9)", border: "5px solid #F2C94C", color: "#FFFFFF", fontSize: 48, textAlign: "center", opacity: ramp(t, tR4 + 0.6, 0.3) }}>
            В ВОДУ<br /><span style={{ color: "#F2C94C", fontSize: 72 }}>30 дБ</span></div>
          <div style={{ padding: "18px 26px", borderRadius: 18, background: "rgba(10,12,18,.9)", border: "5px solid #3DDC84", color: "#FFFFFF", fontSize: 48, textAlign: "center", opacity: ramp(t, tCloth, 0.3) }}>
            В ТКАНЬ<br /><span style={{ color: "#3DDC84", fontSize: 72 }}>≈ 0</span></div>
        </div>
      )}
      {s === "quiet" && <Stamp k={ramp(t, tQuiet, 0.25)} color="#3DDC84" top={420} size={56}>ЗАКРЫТО · 18 дБ</Stamp>}
      {s === "problem" && <Stamp k={ramp(t, tProblem, 0.3)} size={56} top={800}>БЫЛА ЛИШЬ ОДНА ПРОБЛЕМА</Stamp>}
      {s === "anya" && t >= tCough && <Stamp k={ramp(t, tCough, 0.25)} top={420} size={60}>КАШЕЛЬ = 70 дБ</Stamp>}
      {s === "near" && <Stamp k={ramp(t, tNear + 0.4, 0.25)} top={420} size={60}>ОНА — В 5 МЕТРАХ</Stamp>}
      {s === "choice" && (
        <div style={{ position: "absolute", left: 100, width: 820, top: 420, display: "flex", flexDirection: "column", alignItems: "center", gap: 18,
          background: "rgba(3,4,8,.55)", padding: "20px 0", borderRadius: 24 }}>
          {([["ПРИЖАТЬ К КУРТКЕ", "в ткань тише, но не до 40", "#F2C94C", tA], ["ШВЫРНУТЬ КНИГУ", "в дальний конец зала", "#FF3B30", tB]] as const).map(([txt, sub, c, at], i) => {
            const k = ramp(t, at - 0.3, 0.3);
            return (
              <React.Fragment key={txt}>
                {i === 1 && <div style={{ opacity: k, fontFamily: "Inter Display", fontWeight: 900, fontSize: 42, color: "#C9D2E0" }}>ИЛИ</div>}
                <div style={{ transform: `scale(${0.88 + 0.12 * k})`, opacity: 0.25 + 0.75 * k, width: 780, textAlign: "center", padding: "20px 16px", borderRadius: 22,
                  border: `6px solid ${c}`, background: "rgba(10,12,18,.92)", boxShadow: `0 0 30px ${c}55` }}>
                  <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: 56, color: "#FFFFFF", lineHeight: 1 }}>{txt}</div>
                  <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 28, color: "#9AA6BA", marginTop: 8 }}>{sub}</div>
                </div>
              </React.Fragment>
            );
          })}
          <div style={{ opacity: ramp(t, tWrite, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 38, color: "#F2C94C" }}>ЧТО БЫ ТЫ СДЕЛАЛ? ↓</div>
          <div style={{ opacity: ramp(t, tNext, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 30, color: "#C9D2E0" }}>СЕРИЯ 4 — С ТВОЕГО ОТВЕТА</div>
        </div>
      )}
      <div style={{ position: "absolute", inset: 0, background: "#FFFFFF", opacity: 0.8 * flash, pointerEvents: "none" }} />
      <DbMeter db={db} frame={frame} dist={distAt(t)} time="06:02" />
      {s !== "cold" && s !== "coldV" && <Karaoke words={CW} accents={ACCENTS} pendingColor="#C3C8D2" />}
      <Grain />
      {withAudio && <Audio src={staticFile("audio/db3_mix.wav")} />}
    </AbsoluteFill>
  );
};
