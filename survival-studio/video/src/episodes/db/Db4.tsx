import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { chunk, Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/db4.words.json";
import { Grain } from "../../ui/Grain";
import { useFonts } from "../../useFonts";
import { HeroPose, NEUTRAL } from "../../rig/Hero";
import { ANYA, Creature, DbDefs, DbMeter, Foreground, Library, ME, Person, Rings, sitPose, STRANGER, TapBucket, Vent, walkPose } from "../../scenes/Db";
import { Archive, Book, CreatureFront, CreatureRun, DoorInsert, DoorSlit, EarView, figHand, FloorHit, HingeInsert, Pages, Rain, RoofStorm } from "../../scenes/Db4";
import { idxIn, merge, ramp, sm, Stamp, wordAt } from "../svet/shared";

/*
 * «40 дБ». Серия 4 «Книга» — ответ зрителей (TikTok): швырнуть книгу. Кашель под удар, тварь проносится мимо, ливень прячет шаги,
 * архив. Улика: глухой чужак вздрогнул от удара. Поворот: под бинтом у него перепонки. Выбор: пойти за ним / запереть дверь.
 */
export const FPS = 30;
const WORDS = (data as { words: Word[] }).words;
const VOICE_END = WORDS[WORDS.length - 1].end, TAIL = 1.6;
export const DB4_FRAMES = Math.round((VOICE_END + TAIL) * FPS);
const W = wordAt(WORDS);
const CW = (() => {
  const out = WORDS.map((w) => ({ ...w }));
  merge(out, "пяти", 1, "5"); merge(out, "шестьдесят", 2, "65."); merge(out, "пятьдесят", 1, "50"); merge(out, "двадцать", 1, "20");
  merge(out, "десять.", 1, "10."); merge(out, "пять.", 1, "5.");
  return out;
})();
const ACC: [string, number, "yellow" | "red"][] = [
  ["книгу.", 1, "yellow"], ["попытка.", 1, "red"], ["пол.", 1, "yellow"], ["65.", 1, "red"], ["удара.", 1, "yellow"], ["тихое.", 1, "yellow"], ["удар!", 1, "red"],
  ["метре.", 1, "red"], ["вздрогнул.", 1, "yellow"], ["глухой.", 1, "red"], ["обман.", 1, "red"], ["дождь.", 1, "yellow"], ["шумит.", 1, "yellow"], ["нет.", 1, "red"],
  ["ручку.", 1, "yellow"], ["спасены.", 1, "yellow"], ["проблема.", 1, "red"], ["зале.", 1, "yellow"], ["трогает.", 1, "red"], ["бинт.", 1, "yellow"], ["перепонки.", 1, "red"],
  ["нее.", 1, "red"], ["рукой.", 1, "yellow"], ["стихает.", 1, "red"],
];
const ACCENTS = (() => {
  const all = Object.fromEntries(ACC.map(([w, n, c]) => [idxIn(CW, w, n), c]).filter(([i]) => (i as number) >= 0)) as Record<number, "yellow" | "red">;
  for (const p of chunk(CW, FPS)) p.lines.flat().filter((i) => all[i]).slice(0, -1).forEach((i) => delete all[i]); // одно цветное слово на фразу
  return all;
})();

/* ---------- Ключевые моменты ---------- */
const tNot = W("не"), tChose = W("вы"), tAnya = W("аня"), tTry = W("у"), tR1 = W("правило", 1), tThrowTo = W("кидай"), tRug = W("ковер"), tWood = W("паркет"),
  tR2 = W("правило", 2), tSync = W("кашляй"), tLoud = W("громкое"), tThrow = W("бросок."), tHit = W("удар!"), tHug = W("аня", 2), tCough = W("кашляет"), tDash = W("тварь", 2),
  tPass = W("проносится"), tMeter1 = W("в", 4), tFlinch = W("чужак", 1), tOdd = W("странно."), tTear = W("она"), tLie = W("сейчас"), tRain = W("и", 3), tRoof = W("бьет", 2), t50 = W("пятьдесят"),
  tR3 = W("правило", 3), tGo = W("идем"), tSteps = W("шаги"), tVoice = W("голос"), t20 = W("до"), t10 = W("десять."), t5 = W("пять.", 2), tR4 = W("правило", 4),
  tPush = W("скрипучую"), tLift = W("приподними"), tHinge = W("петли"), tIn = W("мы"), tPaper = W("на", 4), tProblem = W("была"), tLeft = W("чужак", 2), tLean = W("тварь", 3), tNoTouch = W("и", 4),
  tBand = W("он", 3), tNoWound = W("под"), tFins = W("там"), tSame = W("такие"), tLook = W("он", 4), tFade = W("дождь", 2),
  tChoice = W("что", 2), tA = W("пошел"), tB = W("или"), tNext = W("следующая");

type Scene = "hook" | "hookA" | "recap" | "anya" | "try" | "r1" | "rug" | "wood" | "ear" | "throw" | "hit" | "hug" | "dash" | "pass" | "flinch" | "odd" | "tear" | "lie" | "roof"
  | "r3" | "steps" | "voice" | "far" | "mid" | "near" | "push" | "lift" | "hinge" | "in" | "paper" | "problem" | "slit" | "lean" | "face" | "band" | "wound" | "fins" | "same" | "wave" | "fade" | "choice";
const P = 0.08;
const SCENES: [number, Scene][] = [
  [0, "hook"], [tNot - P, "hookA"], [tChose - P, "recap"], [tAnya - P, "anya"], [tTry - P, "try"], [tR1 - P, "r1"], [tRug - P, "rug"], [tWood - P, "wood"], [tR2 - P, "ear"],
  [tThrow - P, "throw"], [tHit - 0.04, "hit"], [tHug - P, "hug"], [tDash - P, "dash"], [tPass - P, "pass"], [tFlinch - P, "flinch"], [tOdd - P, "odd"], [tTear - P, "tear"], [tLie - P, "lie"],
  [tRain - P, "roof"], [tR3 - P, "r3"], [tSteps - P, "steps"], [tVoice - P, "voice"], [t20 - P, "far"], [t10 - P, "mid"], [t5 - P, "near"], [tR4 - P, "push"], [tLift - P, "lift"], [tHinge - P, "hinge"],
  [tIn - P, "in"], [tPaper - P, "paper"], [tProblem - P, "problem"], [tLeft - P, "slit"], [tLean - P, "lean"], [tNoTouch - P, "face"], [tBand - P, "band"], [tNoWound - P, "wound"], [tFins - P, "fins"],
  [tSame - P, "same"], [tLook - P, "wave"], [tFade - P, "fade"], [tChoice - P, "choice"],
];
const sceneAt = (t: number) => { let cur: Scene = "hook", start = 0, end = DB4_FRAMES / FPS; for (const [a, s] of SCENES) { if (t >= a) { cur = s; start = a; } else { end = a; break; } } return { s: cur, f: t - start, d: end - start }; };

type Cam = { x: number; y: number; z: number };
const lerpCam = (a: Cam, b: Cam, k: number): Cam => { const q = sm(Math.min(1, Math.max(0, k))); return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, z: a.z + (b.z - a.z) * q }; };
const camT = (c: Cam) => `translate(540 900) scale(${c.z}) translate(${-c.x} ${-c.y})`;
const cl = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/* Мир зала: дверь архива слева, кран у 60, Аня −150, чужак 420, голый паркет справа (книга) */
const GY = 1450, S = 1.5, ANX = -150, ME0 = 235, MEHUG = -42, STX = 640, LAND = 1500, DOOR = -560;
const rad = Math.PI / 180;
/** Рука Figure к точке (координаты корпуса: 0,0 — таз, корпус вертикален): углы плеча и локтя. */
const armTo = (tx: number, ty: number, kid = false, bend = -1) => {
  const U = kid ? 42 : 62, F = kid ? 48 : 68, sy = kid ? -70 : -102;
  const X = tx - 8, Y = ty - sy;
  const D = Math.min(U + F - 1, Math.max(Math.abs(U - F) + 1, Math.hypot(X, Y)));
  const el = bend * Math.acos(Math.max(-1, Math.min(1, (D * D - U * U - F * F) / (2 * U * F))));
  const th = Math.atan2(-X, Y) - Math.atan2(F * Math.sin(el), U + F * Math.cos(el));
  return { sh: th / rad, el: el / rad, wr: 0 };
};
const fear = { brow: 1, browTilt: 1, mouth: "sad" as const, blink: 0 };

/* Дверь архива в мире зала */
const HallDoor: React.FC<{ open: number }> = ({ open }) => (
  <g transform={`translate(${DOOR} ${GY})`}>
    <rect x={-118} y={-640} width={236} height={640} fill="#120C08" stroke="#3A2A1C" strokeWidth={14} />
    <g transform={`translate(-104 0) scale(${1 - 0.72 * open} 1)`}><rect x={0} y={-626} width={208} height={626} fill="#5A402A" stroke="#1E1208" strokeWidth={6} />
      {[[26, -590], [26, -280]].map(([x, y]) => <rect key={y} x={x} y={y} width={156} height={y === -590 ? 240 : 230} fill="#4A3422" stroke="#241608" strokeWidth={6} />)}
      <rect x={166} y={-330} width={26} height={70} rx={8} fill="#C2933E" /></g>
    <rect x={-74} y={-716} width={148} height={50} rx={6} fill="#C2933E" stroke="#3A280A" strokeWidth={4} /><text x={0} y={-680} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={32} fill="#2A1C06">АРХИВ</text>
  </g>
);

const dbAt = (t: number) => {
  if (t < tNot - P) return 26;
  if (t < tChose - P) return 70 - 10 * Math.min(1, Math.abs(Math.sin(t * 7)));
  if (t < tRug) return 20 + 5 * Math.max(0, Math.sin(t * 6)) * (t > tAnya && t < tTry ? 2.4 : 0.4);
  if (t < tWood) return t > tRug + 0.35 ? 28 : 20;
  if (t < tR2) return t > tWood + 0.3 ? 65 : 20;
  if (t < tHit) return 24;
  if (t < tDash) return 65 - 9 * Math.min(1, (t - tHit) / 2);
  if (t < tTear) return interpolate(t, [tDash, tPass, tMeter1, tFlinch], [66, 72, 72, 44], cl);
  if (t < tRoof) return 52 + 6 * Math.sin(t * 9);
  if (t < tVoice) return 50 + 1.6 * Math.sin(t * 8);
  if (t < t20) return 60;
  if (t >= tPush && t < tLift) return 60;
  if (t < tFade) return 50 + 1.6 * Math.sin(t * 8);
  return interpolate(t, [tFade, tFade + 1.6, tChoice + 4], [50, 34, 21], cl);
};
const distAt = (t: number) => t < tDash ? 5 : interpolate(t, [tDash, tPass + 0.5, tFlinch - 0.5, tFlinch + 0.6, tLean, tLean + 0.6], [5, 1, 1, 25, 25, 15], cl);
const rainAt = (t: number) => t < tRoof ? 0 : interpolate(t, [tRoof, tRoof + 0.4, tFade, tFade + 2.2], [0, 1, 1, 0.12], cl);

/* Пробег твари мимо: рывок → замедление у самых лиц → уход */
const passX = (f: number, d: number) => interpolate(f / d, [0, 0.16, 0.86, 1], [-1500, -480, -190, 1700], cl);

export const Db4: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame(), t = frame / FPS;
  const { s, f, d } = sceneAt(t);
  const rain = rainAt(t);
  const hits = [0, tNot - P, tHit, tPass + 0.2, tFins];
  const punch = hits.reduce((m, c) => Math.max(m, t >= c && t < c + 0.4 ? 1 - (t - c) / 0.4 : 0), 0);
  const flash = [tNot - P, tHit, tFins].reduce((m, c) => Math.max(m, t >= c && t < c + 0.12 ? 1 - (t - c) / 0.12 : 0), 0);
  const shake = { x: Math.sin(frame * 2.7) * 16 * punch + (s === "hook" ? Math.sin(frame * 1.9) * 5 : 0), y: Math.cos(frame * 3.1) * 12 * punch };
  const hot = new Set<Scene>(["hook", "hookA", "hit", "pass", "fins"]);
  const dip = hot.has(s) ? 0 : Math.max(0, 1 - f / 0.13) * 0.8;
  const cough = Math.max(0, Math.sin(t * 7)) ** 2;

  /* позы */
  const anyaCough = sitPose(frame + 30, { armL: armTo(33, -101, true), torso: 16 + 9 * cough, head: 12 - 8 * cough, expr: { ...fear, mouth: "flat", blink: cough > 0.6 ? 1 : 0 } });
  const throwK = s === "throw" ? sm(ramp(f, 0.14, 0.26)) : s === "hit" ? 1 : 0;
  const aim: HeroPose = { ...NEUTRAL, torso: -10 + 26 * throwK, head: 4, armL: { sh: 148 + 142 * throwK, el: -52 + 44 * throwK, wr: 0 }, armR: { sh: -70 + 90 * throwK, el: -20, wr: 0 },
    legL: { hip: -20 - 8 * throwK, knee: 22, foot: 0 }, legR: { hip: 20 + 10 * throwK, knee: 12, foot: 0 }, expr: { brow: -0.6, browTilt: -0.6, mouth: "flat", blink: 0 } };
  const hugMe = sitPose(frame, { torso: 10, head: 14, armL: armTo(66, -64), armR: { sh: 12, el: -24, wr: 0 }, expr: { ...fear, mouth: "flat", blink: 0 } });
  const hugAnya = sitPose(frame + 12, { torso: 26 + 5 * cough, head: 6, armL: { sh: -84, el: -20, wr: 0 }, armR: { sh: -88, el: -16, wr: 0 }, expr: { ...fear, mouth: "flat", blink: 1 } });
  const strSit = (tw: number) => sitPose(frame + 50, { torso: 14 - 14 * tw, head: 4 - 18 * tw, expr: { brow: 0.2 + 0.8 * tw, browTilt: 0, mouth: tw > 0.4 ? "o" : "flat", blink: 0 } });
  const tip = (o: number): HeroPose => { const g = walkPose(frame * 0.62 + o); return { ...g, torso: 20, head: -6, armL: { sh: -44 + 8 * Math.sin(frame / 9 + o), el: -58, wr: 0 }, expr: { ...fear, blink: (frame + o * 9) % 80 < 3 ? 1 : 0 } }; };
  const stStand: HeroPose = { ...NEUTRAL, torso: 1 + Math.sin(frame / 30), head: 2, expr: { brow: 0, browTilt: 0, mouth: "flat", blink: 0 } };

  /* зал: персонажи и камера по сцене */
  const walkX = interpolate(t, [tGo - 0.2, tR4], [-60, DOOR + 130], cl);
  const hall = (() => {
    switch (s) {
      case "anya": return lerpCam({ x: ANX + 40, y: GY - 215, z: 3.6 }, { x: ANX + 40, y: GY - 225, z: 4.3 }, f / d);
      case "try": return lerpCam({ x: -30, y: GY - 430, z: 1.04 }, { x: -10, y: GY - 440, z: 1.2 }, f / d);
      case "r1": return lerpCam({ x: 330, y: GY - 470, z: 1.12 }, { x: 1340, y: GY - 330, z: 1.12 }, (f - 1.0) / (d - 1.3));
      case "throw": return lerpCam({ x: ME0 + 20, y: GY - 400, z: 1.7 }, { x: ME0 + 60, y: GY - 410, z: 1.95 }, f / 0.45);
      case "hug": return lerpCam({ x: -84, y: GY - 240, z: 3.0 }, { x: -84, y: GY - 250, z: 3.5 }, f / d);
      case "dash": { const x = interpolate(f, [0, 0.35, d], [-420, -380, -180], cl); return { x: x + 190, y: GY - 420, z: 1.35 + 0.1 * punch }; }
      case "pass": return lerpCam({ x: -84, y: GY - 270, z: 2.0 }, { x: -84, y: GY - 270, z: 2.25 }, f / d);
      case "flinch": return lerpCam({ x: STX + 40, y: GY - 300, z: 2.6 }, { x: STX + 40, y: GY - 310, z: 3.1 }, f / d);
      case "odd": return lerpCam({ x: STX + 56, y: GY - 315, z: 3.6 }, { x: STX + 64, y: GY - 322, z: 6.4 }, (f - 0.25) / 1.0);
      case "tear": return lerpCam({ x: LAND - 130, y: GY - 330, z: 1.35 }, { x: LAND - 60, y: GY - 320, z: 1.6 }, f / d);
      case "r3": return lerpCam({ x: -90, y: GY - 330, z: 1.35 }, { x: walkX + 20, y: GY - 330, z: 1.55 }, f / d);
      case "steps": return { x: walkX - 14 - 30 * (f / d), y: GY - 34, z: 5.0 };
      case "voice": return lerpCam({ x: walkX - 168, y: GY - 430, z: 3.4 }, { x: walkX - 176, y: GY - 440, z: 4.2 }, f / d);
      case "far": return lerpCam({ x: walkX - 60, y: GY - 420, z: 0.95 }, { x: walkX - 70, y: GY - 400, z: 1.1 }, f / d);
      case "mid": return { x: walkX - 40, y: GY - 360, z: 1.5 };
      case "near": return { x: walkX - 70, y: GY - 330, z: 2.0 };
      case "slit": return lerpCam({ x: STX + 20, y: GY - 350, z: 1.25 }, { x: STX + 60, y: GY - 390, z: 1.7 }, f / d);
      case "lean": return lerpCam({ x: STX + 90, y: GY - 440, z: 1.7 }, { x: STX + 78, y: GY - 470, z: 2.5 }, f / d);
      case "face": return lerpCam({ x: STX + 70, y: GY - 476, z: 3.3 }, { x: STX + 66, y: GY - 478, z: 3.8 }, f / d);
      case "band": return lerpCam({ x: STX + 14, y: GY - 450, z: 3.9 }, { x: STX + 8, y: GY - 466, z: 5.0 }, f / d);
      case "wound": return lerpCam({ x: STX + 4, y: GY - 470, z: 5.4 }, { x: STX - 2, y: GY - 470, z: 7.0 }, f / d);
      case "fins": return lerpCam({ x: STX - 4, y: GY - 474, z: 7.6 }, { x: STX - 8, y: GY - 480, z: 6.2 }, f / 0.5);
      case "same": return lerpCam({ x: STX + 64, y: GY - 490, z: 2.9 }, { x: STX + 70, y: GY - 500, z: 2.5 }, f / d);
      case "wave": return lerpCam({ x: STX, y: GY - 360, z: 1.35 }, { x: STX - 10, y: GY - 370, z: 1.6 }, f / d);
      default: return lerpCam({ x: STX - 60, y: GY - 520, z: 1.75 }, { x: STX - 50, y: GY - 520, z: 1.95 }, f / d);
    }
  })();
  const inHall = (s === "throw" && f < 0.46) || ["anya", "try", "r1", "hug", "dash", "pass", "flinch", "odd", "tear", "r3", "steps", "voice", "far", "mid", "near", "slit", "lean", "face", "band", "wound", "fins", "same", "wave", "choice"].includes(s);
  const slitScenes = ["slit", "wave", "choice"].includes(s);
  const late = t >= tLeft - P; // чужак один в зале, тварь рядом
  const walk = t >= tR3 - P && t < tR4 - P;
  const hugging = ["hug", "dash", "pass", "flinch", "odd"].includes(s);
  /* бинт и перепонки */
  const unwrap = t < tBand ? 0 : t < tNoWound ? 0.72 * ramp(t, tBand + 0.25, 1.0) : 0.72 + 0.28 * ramp(t, tNoWound, 0.5);
  const fins = t < tNoWound + 0.5 ? 0 : t < tFins ? 0.12 : 0.12 + 0.88 * sm(ramp(t, tFins, 0.22));
  const twitch = s === "flinch" ? Math.max(0, 1 - f / 0.5) + 0.35 * Math.max(0, Math.sin(frame * 1.4)) * (f > 0.6 ? 1 : 0) : 0;
  const strLook = { ...STRANGER, unwrap: late ? unwrap : 0.0, fins: late ? fins : 0 };
  const strPose: HeroPose = s === "band" || s === "wound"
    ? { ...stStand, armL: armTo(-6 - 12 * Math.sin(ramp(t, tBand + 0.2, 1.1) * 9), -172 + 46 * unwrap) }
    : s === "wave" || s === "choice" || s === "fade" ? { ...stStand, armL: { sh: -92 + 8 * Math.sin(frame / 7), el: -46 - 34 * Math.max(0, Math.sin(frame / 7)), wr: 0 } } : stStand;
  /* тварь */
  const crNearS = 0.62, leanK = s === "slit" ? 0 : s === "lean" ? sm(ramp(f, 0.1, 0.9)) : 1;
  const crFace = late ? { x: STX + 330 - 62 * leanK, y: GY + 60 + 26 * leanK } : null;
  const bookK = s === "throw" ? ramp(f, 0.34, 0.5) : 0;
  const hand = figHand(aim), bh = { x: ME0 + hand.x * S, y: GY + hand.y * S };

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070B", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake.x}px, ${shake.y}px) scale(${1.02 + 0.05 * punch})`, filter: s === "ear" ? undefined : "saturate(0.74) brightness(1.16)" }}>
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <DbDefs frame={frame} />
          {s === "hook" && (<>
            <rect width={1080} height={1920} fill="#07080C" /><circle cx={900} cy={1250} r={900} fill="url(#dbCandle)" opacity={0.8} />
            <CreatureFront frame={frame} y={1060 + 26 * f} s={0.98 + 0.34 * sm(Math.min(1, f / d))} mouth={0.18 + 0.82 * sm(ramp(f, 0.35, 0.8))} flare={0.35 + 0.65 * ramp(f, 0.2, 0.5)} rot={Math.sin(frame / 5) * 3} />
          </>)}
          {s === "hookA" && (
            <g transform={camT(lerpCam({ x: ANX + 34, y: GY - 190, z: 4.9 }, { x: ANX + 34, y: GY - 196, z: 5.7 }, f / d))}>
              <Library frame={frame} candle={1}><Person x={ANX} y={GY} s={S * 0.95} look={{ ...ANYA, plush: false }} pose={anyaCough} tremble={1} />
                <Rings x={ANX + 88} y={GY - 192} db={70} age={(t - tNot + 0.3) % 1.6} scale={0.45} label={false} /></Library>
            </g>)}
          {s === "recap" && (() => { const k = sm(ramp(f, 0.5, 0.7)); return (
            <g>
              <g transform="translate(540 900) scale(3.1) translate(-866 -1010)"><Library frame={frame} candle={0} /></g>
              <rect width={1080} height={1920} fill="#05070B" opacity={0.25} /><circle cx={760} cy={1000} r={620} fill="url(#dbCandle)" />
              <g transform={`translate(${540 + 60 * k} ${1010 + 20 * k}) rotate(${-7 + 14 * k}) scale(${3.4 + 0.9 * k})`}><Book x={0} y={0} /></g>
              <g transform={`translate(${690 + 90 * k} ${1230 + 60 * k}) rotate(${-24 + 14 * k}) scale(${1.15 + 0.2 * k})`}><HandHold /></g>
            </g>); })()}
          {(s === "rug" || s === "wood") && <FloorHit frame={frame} kind={s === "rug" ? "carpet" : "parquet"} hit={f - 0.32} />}
          {s === "ear" && <EarView frame={frame} t={t} cough={ramp(t, tSync, 0.2)} bang={ramp(t, W("удара.") - 0.05, 0.25)} merge={sm(ramp(t, tLoud, 1.1))} />}
          {s === "throw" && f >= 0.46 && (() => { const q = f - 0.46; return (
            <g>
              <g filter="url(#dbBlur14)" transform={`translate(${-900 - 2600 * q} 0)`}><g transform="translate(540 900) scale(1.6) translate(-540 -900)"><Library frame={frame} candle={0} /></g></g>
              <rect width={1080} height={1920} fill="#05070B" opacity={0.35} />
              {Array.from({ length: 26 }, (_, i) => <rect key={i} x={((i * 331 - frame * 190) % 1700 + 1700) % 1700 - 320} y={300 + ((i * 173) % 1300)} width={280 + (i % 4) * 90} height={4 + (i % 3) * 3} fill="#DDE8F8" opacity={0.22} />)}
              <circle cx={540} cy={900} r={620} fill="url(#dbCandle)" />
              <Book x={470 + 220 * q} y={900 - 90 * Math.sin(q * 5)} r={-40 + 330 * q} s={5.2} open={0.75} frame={frame} />
              <Pages x={330} y={1010} t={t} n={9} s={1.5} />
            </g>); })()}
          {s === "hit" && <FloorHit frame={frame} kind="parquet" hit={f + 0.02} />}
          {s === "lie" && (<>
            <g transform="translate(540 900) scale(1.9) translate(-1330 -1080)"><Library frame={frame} candle={0.6} /></g><rect width={1080} height={1920} fill="#05070B" opacity={0.45} />
            <CreatureFront frame={frame} x={540} y={930 - 20 * f} s={0.86 + 0.16 * (f / d)} mouth={0.12 + 0.1 * Math.sin(frame / 6)} flare={0.3 + 0.7 * sm(ramp(f, 0.4, 0.5))} rot={-26 + 26 * sm(ramp(f, 0.35, 0.35))} />
            <Pages x={540} y={1500} t={t} n={14} s={1.5} />
          </>)}
          {(s === "roof" || s === "fade") && <RoofStorm frame={frame} t={t} f={f} k={rain} bolt={s === "roof" ? [tRoof + 0.05, t50 + 0.4].reduce((m, c) => Math.max(m, t >= c && t < c + 0.35 ? (Math.floor((t - c) * 16) % 2 ? 0.35 : 1) * (1 - (t - c) / 0.35) : 0), 0) : 0} />}
          {s === "roof" && t >= t50 && <Rings x={540} y={560} db={50} age={(t - t50) % 1.6} scale={2} />}
          {(s === "push" || s === "lift") && <DoorInsert frame={frame} t={t} push={s === "push" && t >= tPush ? ramp(t, tPush + 0.35, 0.15) * (1 - ramp(t, tLift - 0.35, 0.2)) : 0} lift={s === "lift" ? sm(ramp(f, 0.25, 0.5)) : 0} open={s === "lift" ? sm(ramp(f, 0.8, 0.7)) : 0} />}
          {s === "hinge" && <HingeInsert frame={frame} k={sm(ramp(f, 0.05, 0.4))} />}
          {(s === "in" || s === "paper") && (
            <g transform={`translate(540 960) scale(${s === "in" ? 1.0 + 0.06 * (f / d) : 1.22 + 0.1 * (f / d)}) translate(${s === "in" ? -540 : -470} ${s === "in" ? -960 : -1080})`}>
              <Archive frame={frame} slit={1}>
                <Person x={560} y={1500} s={2.0} look={{ ...ANYA, plush: false }} flip pose={sitPose(frame + 20, { expr: { brow: 0.4, browTilt: 1, mouth: "flat", blink: frame % 70 < 4 ? 1 : 0 } })} />
                <Person x={330} y={1500} s={2.05} look={ME} pose={{ ...NEUTRAL, torso: 6 + 2 * Math.sin(frame / 10), head: 12, armL: { sh: 34, el: -72, wr: 0 }, expr: { brow: 0.5, browTilt: 1, mouth: "o", blink: frame % 60 < 5 ? 1 : 0 } }} flip />
              </Archive>
            </g>)}
          {s === "problem" && <DoorSlit gap={50 + 230 * sm(ramp(f, 0.25, 0.8))}><g transform={camT({ x: STX + 20, y: GY - 350, z: 1.25 })}><Library frame={frame} sign={false}><Person x={STX} y={GY} s={S} look={STRANGER} pose={stStand} /></Library></g></DoorSlit>}
          {inHall && (() => {
            const w = (
              <g transform={camT(hall)}>
                <Library frame={frame} sign={false} shadows={late ? <Person x={STX} y={GY} s={S} look={strLook} pose={strPose} /> : undefined}>
                  <Vent x={-330} y={330} open={1} frame={frame} />
                  {/* пол ниже кадра зала — чтобы низ не был пустым */}
                  <rect x={-900} y={1849} width={3000} height={420} fill="#0E0B09" /><path d="M -139 1818 L 1219 1818 L 1486 2230 L -406 2230 Z" fill="#431B1B" />
                  <HallDoor open={t > tIn ? 0.6 : 0} />
                  {!late && <TapBucket x={60} y={GY} frame={frame} t={t} rate={0} stream={0} />}
                  {/* протечки: дождь пробивается сквозь крышу */}
                  {rain > 0.3 && hall.z < 2.4 && [-420, -210, 40, 330, 620].map((x, i) => { const ph = ((t * 1.3 + i * 0.37) % 1); return <g key={x}><rect x={x} y={-200 + ph * 1640} width={3} height={46} fill="#BFD4F0" opacity={0.7} /><ellipse cx={x} cy={GY + 14} rx={26 * ph} ry={5 * ph} fill="none" stroke="#BFD4F0" strokeWidth={2} opacity={1 - ph} /></g>; })}
                  {/* траектория броска */}
                  {s === "r1" && (<g>
                    <path d={`M ${ME0} ${GY - 430} Q 860 ${GY - 1050} ${LAND} ${GY - 10}`} stroke="#F2C94C" strokeWidth={14} strokeDasharray="34 26" strokeDashoffset={-frame * 5} fill="none" opacity={ramp(t, tThrowTo, 0.4)} />
                    <path d={`M 984 ${GY} H 2000 V ${GY + 760} H 1476 Z`} fill="#7A4E2A" opacity={0.6 * ramp(t, W("голый"), 0.3)} />
                    {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M ${1000 + i * 150} ${GY} L ${1500 + i * 230} ${GY + 760}`} stroke="#2A180A" strokeWidth={6} opacity={0.7 * ramp(t, W("голый"), 0.3)} />)}
                    <g transform={`translate(${LAND} ${GY - 40})`} opacity={ramp(t, W("голый"), 0.25)}><circle r={74 + 10 * Math.sin(frame / 4)} fill="none" stroke="#FF3B30" strokeWidth={12} /><path d="M -100 0 H 100 M 0 -100 V 100" stroke="#FF3B30" strokeWidth={8} /></g>
                  </g>)}
                  {/* тварь до броска — позади Ани */}
                  {["anya", "try", "r1", "throw"].includes(s) && <Creature x={-470} y={GY} s={0.8} frame={frame} step={0} flare={0.55 + 0.3 * Math.sin(frame / 8)} turn={0.4} mouth={0.2} boil={s !== "anya"} />}
                  {/* Аня и я */}
                  {!late && !hugging && !walk && s !== "tear" && (<>
                    <Person x={ANX} y={GY} s={S * 0.95} look={{ ...ANYA, plush: false }} pose={anyaCough} tremble={1} />
                    <Person x={ME0} y={GY} s={S} look={ME} pose={aim} />
                    {bookK <= 0 && <Book x={bh.x} y={bh.y} r={30 + 110 * throwK} s={0.62} />}
                  </>)}
                  {s === "throw" && bookK > 0 && <Book x={bh.x + 760 * bookK} y={bh.y - 330 * bookK + 210 * bookK * bookK} r={frame * 14} s={0.72} open={1} frame={frame} />}
                  {hugging && (<>
                    <Person x={ANX + 14} y={GY} s={S * 0.95} look={{ ...ANYA, plush: false }} pose={hugAnya} tremble={1} />
                    <Person x={MEHUG} y={GY} s={S} look={ME} pose={hugMe} flip />
                    {s === "hug" && <Rings x={-86} y={GY - 226} db={38} age={(t - tCough) % 1.6} scale={0.5} label={false} />}
                  </>)}
                  {!late && !walk && <Person x={STX} y={GY} s={S} look={STRANGER} pose={strSit(Math.min(1, twitch))} tremble={twitch > 0.3 ? 1.4 : 0} />}
                  {s === "dash" && <CreatureRun x={interpolate(f, [0, 0.35, d], [-420, -380, 60], cl)} y={GY} s={0.8} frame={frame} t={t} ghosts={f > 0.35 ? 3 : 0} mouth={0.3 + 0.7 * ramp(f, 0.15, 0.2)} />}
                  {s === "tear" && (<>
                    <g transform={`translate(${LAND - 470} ${GY + 130}) rotate(${37 + 4 * Math.sin(frame / 2.2)})`}><Creature x={0} y={0} s={0.86} frame={frame} step={0} flare={0.75} turn={0.9 + 0.3 * Math.sin(frame / 2.4)} lean={2.4} mouth={0.5 + 0.5 * Math.abs(Math.sin(frame / 3))} /></g>
                    <Book x={LAND + 90 + 10 * Math.sin(frame / 1.8)} y={GY - 210 + 16 * Math.sin(frame / 2.2)} r={Math.sin(frame / 2) * 26} s={1.2} open={0.9} frame={frame} />
                    <Pages x={LAND + 80} y={GY - 230} t={t} n={26} s={1} /><Rings x={LAND + 80} y={GY - 200} db={55} age={(t - tTear) % 1.6} scale={0.9} />
                  </>)}
                  {/* крадёмся к архиву */}
                  {walk && (<>
                    <Person x={walkX - 92} y={GY} s={S} look={ME} pose={tip(0)} flip />
                    <Person x={walkX + 62} y={GY} s={S * 0.95} look={{ ...ANYA, plush: false }} pose={tip(7)} flip />
                    {s === "steps" && [0, 1].map((i) => <Rings key={i} x={walkX - 100 + i * 150} y={GY} db={30} age={(t * 1.0 + i * 0.7) % 1.6} scale={0.38} />)}
                    {s === "voice" && <Rings x={walkX - 236} y={GY - 424} db={60} age={(t - tVoice) % 1.6} scale={0.5} label={false} />}
                  </>)}
                  {/* чужак и тварь лицом к лицу */}
                  {late && (<>
                    {crFace && (s === "wave" || s === "choice"
                      ? <Creature x={STX - 250} y={GY} s={0.8} frame={frame} step={0} flare={0.4 + 0.2 * Math.sin(frame / 9)} turn={0.2} mouth={0.05} />
                      : <g transform={`translate(${crFace.x} ${crFace.y}) rotate(${-9 * leanK})`}><Creature x={0} y={0} s={crNearS + 0.06} frame={frame} step={0} flare={s === "same" || s === "fins" ? 0.75 : 0.25 + 0.15 * Math.sin(frame / 8)} turn={0} lean={0.6} mouth={0.05} flip boil={!["face", "band", "wound", "fins"].includes(s)} /></g>)}
                    <Person x={STX} y={GY} s={S} look={strLook} pose={strPose} flip={s === "wave" || s === "choice"} />
                  </>)}
                </Library>
              </g>);
            return slitScenes ? <DoorSlit gap={s === "slit" ? 236 + 330 * sm(ramp(f, 0, 0.7)) : 640}>{w}</DoorSlit> : w;
          })()}
          {/* пробег: голова твари между камерой и нами */}
          {s === "pass" && (() => { const x = passX(f, d), v = f / d < 0.16 || f / d > 0.86; return (
            <g>
              <rect width={1080} height={1920} fill="#05070B" opacity={0.3} />
              <g filter={v ? "url(#dbBlur14)" : undefined} transform={`translate(${x} ${1930 + 14 * Math.sin(t * 9)}) rotate(13)`}><Creature x={0} y={0} s={1.62} frame={frame} step={(t * (v ? 2.6 : 0.5)) % 1} flare={1} turn={0.7} lean={1.5} mouth={0.75} boil={false} /></g>
            </g>); })()}
          {["r3", "far", "mid", "near", "try", "tear", "dash"].includes(s) && <Foreground frame={frame} />}
          {s === "slit" && rain > 0 && <Rain frame={frame} k={0} />}
          {s !== "ear" && <rect width={1080} height={1920} fill="url(#dbVig)" opacity={0.85} />}
        </svg>
      </AbsoluteFill>
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: dip }} />
      {s === "fins" && <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 45% 48%, rgba(255,59,48,0) 25%, rgba(120,10,12,.55) 100%)" }} />}

      {/* хук-удар */}
      {(s === "hook" || s === "hookA") && (
        <div style={{ position: "absolute", left: 60, right: 60, top: s === "hook" ? 356 : 350, fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1.0, textAlign: "center", textShadow: "0 0 24px #000, 0 5px 0 #000, 0 0 60px #000", transform: `scale(${1 + 0.16 * punch})` }}>
          {s === "hook" ? <div style={{ fontSize: 96, color: "#FFFFFF" }}>ЕСЛИ ТВАРЬ<br />В <span style={{ color: "#F2C94C" }}>5 МЕТРАХ</span> —</div>
            : <div style={{ fontSize: 112, color: "#FF3B30", textShadow: "0 0 34px rgba(255,59,48,.7), 0 5px 0 #000" }}>НЕ СДЕРЖИВАЙ<br />КАШЕЛЬ</div>}
        </div>)}
      {s === "recap" && (<>
        <div style={{ position: "absolute", left: 0, right: 0, top: 320, display: "flex", justifyContent: "center" }}><div style={{ padding: "8px 22px", borderRadius: 10, background: "rgba(10,12,18,.85)", border: "4px solid #9AA6BA", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 36, color: "#FFFFFF", letterSpacing: 4 }}>СЕРИЯ 4 · ВЫ ВЫБРАЛИ</div></div>
        <Stamp k={ramp(t, W("швырнуть") - 0.1, 0.2)} color="#F2C94C" top={410} size={76}>ШВЫРНУТЬ КНИГУ</Stamp></>)}
      {s === "try" && <Stamp k={ramp(t, W("одна"), 0.2)} top={360} size={72}>ОДНА ПОПЫТКА</Stamp>}
      {s === "r1" && <Stamp k={ramp(t, tR1, 0.25)} color="#F2C94C" top={350} size={54}>1 · ДАЛЕКО И НА ГОЛЫЙ ПОЛ</Stamp>}
      {s === "rug" && <Stamp k={ramp(f, 0.36, 0.2)} color="#F2C94C" top={350} size={76}>КОВЁР · 28 дБ</Stamp>}
      {s === "wood" && <Stamp k={ramp(f, 0.36, 0.2)} top={350} size={76}>ПАРКЕТ · 65 дБ</Stamp>}
      {s === "ear" && (<>
        <div style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 34, letterSpacing: 6, color: "#C2605A" }}>ТАК СЛЫШИТ ТВАРЬ</div>
        <Stamp k={ramp(t, tR2, 0.25)} color="#F2C94C" top={200} size={56}>2 · КАШЕЛЬ — В МОМЕНТ УДАРА</Stamp>
        <Tag x={310} y={810 - 0} k={ramp(t, tSync, 0.2) * (1 - ramp(t, tLoud, 0.5))} c="#F2C94C">КАШЕЛЬ</Tag><Tag x={770} y={590} k={ramp(t, W("удара."), 0.2)} c="#FF3B30">УДАР 65 дБ</Tag></>)}
      {s === "hit" && <div style={{ position: "absolute", left: 0, right: 0, top: 340, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 190, color: "#FF3B30", textShadow: "0 0 50px rgba(255,59,48,.8), 0 8px 0 #000", transform: `scale(${1 + 0.35 * punch}) rotate(-4deg)` }}>БАХ!</div>}
      {s === "pass" && t >= tMeter1 && <Stamp k={ramp(t, tMeter1, 0.15)} top={350} size={110}>1 МЕТР</Stamp>}
      {s === "odd" && t >= W("он") && <Stamp k={ramp(t, W("он"), 0.2)} top={350} size={84}>ОН ЖЕ ГЛУХОЙ?!</Stamp>}
      {s === "roof" && t >= t50 && <Stamp k={ramp(t, t50, 0.2)} color="#5AA9FF" top={350} size={84}>ДОЖДЬ = 50 дБ</Stamp>}
      {s === "r3" && <Stamp k={ramp(t, tR3, 0.25)} color="#F2C94C" top={350} size={54}>3 · ИДЁМ, ПОКА ЛЬЁТ ДОЖДЬ</Stamp>}
      {s === "steps" && <Stamp k={ramp(t, tSteps, 0.2)} color="#3DDC84" top={350} size={66}>ШАГИ 30 &lt; ДОЖДЬ 50</Stamp>}
      {s === "voice" && <Stamp k={ramp(t, tVoice, 0.15)} top={350} size={66}>ГОЛОС 60 &gt; ДОЖДЬ 50</Stamp>}
      {(s === "far" || s === "mid" || s === "near") && (
        <div key={s} style={{ position: "absolute", left: 470, right: 40, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, color: "#FFFFFF", textShadow: "0 0 40px #000, 0 6px 0 #000", transform: `scale(${1 + 0.3 * Math.max(0, 1 - f / 0.2)})` }}>
          <div style={{ fontSize: 44, letterSpacing: 6, color: "#E8C547" }}>ДО АРХИВА</div><div style={{ fontSize: 200, lineHeight: 1 }}>{s === "far" ? "20" : s === "mid" ? "10" : "5"}<span style={{ fontSize: 90 }}> м</span></div></div>)}
      {(s === "push" || s === "lift") && <Stamp k={ramp(t, tR4, 0.25)} color="#F2C94C" top={350} size={54}>4 · НЕ ТОЛКАЙ — ПРИПОДНИМИ</Stamp>}
      {s === "push" && t >= tPush + 0.3 && <Stamp k={ramp(t, tPush + 0.3, 0.15)} top={690} size={84}>СКРИП 60 дБ</Stamp>}
      {s === "hinge" && <Stamp k={ramp(t, tHinge, 0.2)} color="#3DDC84" top={360} size={80}>ПЕТЛЯ МОЛЧИТ</Stamp>}
      {s === "paper" && <Stamp k={ramp(t, tPaper + 0.2, 0.2)} color="#3DDC84" top={360} size={70}>СПАСЕНЫ?</Stamp>}
      {s === "problem" && <Stamp k={ramp(t, tProblem, 0.3)} size={62} top={430}>ОДНА ПРОБЛЕМА</Stamp>}
      {s === "face" && <Stamp k={ramp(f, 0.1, 0.2)} top={350} size={72}>НЕ ТРОГАЕТ. ПОЧЕМУ?</Stamp>}
      {s === "same" && <Stamp k={ramp(f, 0.1, 0.2)} top={350} size={84}>ОН — КАК ОНА</Stamp>}
      {s === "fade" && <Stamp k={ramp(f, 0.1, 0.2)} top={350} size={76}>ДОЖДЬ СТИХАЕТ</Stamp>}
      {s === "choice" && (
        <div style={{ position: "absolute", left: 100, width: 880, top: 350, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          {([["ПОЙТИ ЗА НИМ", "он знает, как не умереть снаружи", "#F2C94C", tA], ["ЗАПЕРЕТЬ ДВЕРЬ", "остаться с Аней в архиве", "#FF3B30", tB]] as const).map(([txt, sub, c, at], i) => {
            const k = ramp(t, at - 0.3, 0.3);
            return (<React.Fragment key={txt}>
              {i === 1 && <div style={{ opacity: k, fontFamily: "Inter Display", fontWeight: 900, fontSize: 46, color: "#FFFFFF", textShadow: "0 3px 10px #000" }}>ИЛИ</div>}
              <div style={{ transform: `scale(${0.88 + 0.12 * k})`, opacity: k, width: 800, textAlign: "center", padding: "24px 16px", borderRadius: 24, border: `7px solid ${c}`, background: "rgba(10,12,18,.93)", boxShadow: `0 0 34px ${c}66` }}>
                <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: 72, color: "#FFFFFF", lineHeight: 1 }}>{txt}</div>
                <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 30, color: "#B8C2D4", marginTop: 10 }}>{sub}</div></div></React.Fragment>);
          })}
          <div style={{ opacity: ramp(t, tNext, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 34, color: "#F2C94C", textShadow: "0 2px 8px #000" }}>СЕРИЯ 5 — С ТВОЕГО ОТВЕТА</div>
        </div>)}
      <div style={{ position: "absolute", inset: 0, background: s === "fins" ? "#FF5A4A" : "#FFFFFF", opacity: 0.75 * flash, pointerEvents: "none" }} />
      {s !== "ear" && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 380, background: "linear-gradient(rgba(5,7,11,.92) 55%, rgba(5,7,11,0))" }} />}
      {s !== "ear" && <DbMeter db={dbAt(t)} frame={frame} dist={distAt(t)} time="06:04" />}
      {s !== "hook" && s !== "hookA" && s !== "hit" && <Karaoke words={CW} accents={ACCENTS} pendingColor="#C3C8D2" centerY={s === "choice" ? 1330 : 1330} fontSize={88} />}
      <Grain />
      {withAudio && <Audio src={staticFile("audio/db4_mix.wav")} />}
    </AbsoluteFill>
  );
};

const Tag: React.FC<{ x: number; y: number; k: number; c: string; children: React.ReactNode }> = ({ x, y, k, c, children }) => (
  <div style={{ position: "absolute", left: x - 250, width: 500, top: y, textAlign: "center", opacity: k, transform: `scale(${1.2 - 0.2 * k})`, fontFamily: "Inter Display", fontWeight: 900, fontSize: 52, color: c, textShadow: "0 0 18px #000, 0 3px 0 #000" }}>{children}</div>
);
/* Кисть, держащая книгу за корешок (крупно, хук-рекап) */
const HandHold: React.FC = () => (
  <g>
    <path d="M 60 90 Q 170 230 330 430 L 560 430 L 560 250 Q 330 90 190 -10 Z" fill="#3E4A36" stroke="#0E120C" strokeWidth={6} />
    <path d="M -70 -60 Q 20 -110 130 -60 Q 216 10 170 90 Q 90 140 -10 90 Q -80 40 -70 -60 Z" fill="#D9A78A" stroke="#5E3A2C" strokeWidth={5} />
    {[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${-86 + i * 10} ${-84 + i * 50}) rotate(${-14 + i * 5})`}><rect x={-70} y={-24} width={138} height={48} rx={24} fill="#DDAE92" stroke="#5E3A2C" strokeWidth={4.5} /><path d="M -34 -12 q 4 12 0 24 M 10 -14 q 4 14 0 28" stroke="#A8735C" strokeWidth={3.5} fill="none" /><rect x={-66} y={-13} width={22} height={26} rx={9} fill="#F2D2BE" /></g>)}
    <path d="M 70 -84 Q 20 -160 -36 -176 Q -66 -170 -56 -142 Q -14 -110 24 -54 Z" fill="#DDAE92" stroke="#5E3A2C" strokeWidth={5} />
  </g>
);
