import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { chunk, Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/podval3b.words.json";
import { Grain } from "../../ui/Grain";
import { useFonts } from "../../useFonts";
import { ARTYOM, HeroPose, Look } from "../../rig/Hero";
import { LOOKS, PodvalWorld, toScreen, W_GROUND } from "../../scenes/Podval";
import { Cellar, CuffInsert, Dark, Dosimeter, DUST, FlatDoor, FlatHall, Flake, GEAR, GloveReach, Grandpa, heroGait, idleP, Inhaler, KidRoom, P, PalmMacro, RailInsert, RUN, ShaftUp, StairDefs, stairPos, StairWorld, TempItem, WALK, ZipBag, FH, HALF } from "../../scenes/Stair";
import { idxIn, merge, ramp, sm, Stamp, wordAt } from "../svet/shared";

/*
 * «Подвал на восьмерых». Серия 3, ветка TikTok — «Сейчас». Артём за 5 минут поднимается на пятый за ингалятором.
 * Улика: баба Зина слышит шаги наверху. Поворот: за дверью напротив сосед со сломанной ногой. Выбор: тащить деда / бежать к Соне.
 */
export const FPS = 30;
const WORDS = (data as { words: Word[] }).words;
const VOICE_END = WORDS[WORDS.length - 1].end, TAIL = 1.6;
export const PODVAL3B_FRAMES = Math.round((VOICE_END + TAIL) * FPS);
const W = wordAt(WORDS);
const CW = (() => { const out = WORDS.map((w) => ({ ...w })); merge(out, "пять", 1, "5"); merge(out, "восемьдесят", 1, "80"); merge(out, "две", 1, "2"); return out; })();
const ACC: [string, number, "yellow" | "red"][] = [
  ["«сейчас».", 1, "yellow"], ["этаже.", 1, "yellow"], ["минут.", 1, "red"], ["все:", 1, "yellow"], ["спасет,", 1, "red"], ["кожу.", 1, "yellow"], ["доза.", 1, "red"], ["меньше.", 1, "yellow"],
  ["секундомер.", 1, "yellow"], ["ходит».", 1, "red"], ["верят.", 1, "red"], ["ступеней.", 1, "yellow"], ["щелчки.", 1, "yellow"], ["треск.", 1, "red"], ["выбито,", 1, "red"], ["лестницу.", 1, "red"],
  ["трогать.", 1, "red"], ["нараспашку.", 1, "red"], ["пакет.", 1, "yellow"], ["вниз.", 1, "red"], ["обойдется.", 1, "yellow"], ["есть!", 1, "yellow"], ["минуты.", 1, "yellow"], ["проблема.", 1, "red"],
  ["напротив.", 1, "red"], ["бросай».", 1, "red"], ["минута.", 1, "yellow"], ["четыре.", 1, "red"], ["себе?", 1, "yellow"], ["потом?", 1, "yellow"],
];
const ACCENTS = (() => {
  const all = Object.fromEntries(ACC.map(([w, n, c]) => [idxIn(CW, w, n), c]).filter(([i]) => (i as number) >= 0)) as Record<number, "yellow" | "red">;
  for (const p of chunk(CW, FPS)) p.lines.flat().filter((i) => all[i]).slice(0, -1).forEach((i) => delete all[i]);
  return all;
})();

/* ---------- Ключевые моменты ---------- */
const tNo = W("не"), tThis = W("это"), tNow = W("сейчас"), tSonya = W("соня"), tInh = W("ингалятор"), tGoes = W("идет"), tFive = W("у"), tR1 = W("правило", 1), tHood = W("капюшон"), tMask = W("маска"),
  tGlove = W("перчатки"), tTape = W("скотч"), tRay = W("от"), tDust = W("зато"), tR2 = W("правило", 2), tTime = W("время"), tHalf2 = W("вдвое", 2), tVit = W("витя"), tWatch = W("включает"),
  tZina = W("баба", 1), tUp = W("наверху"), tNoB = W("ей"), tGo = W("пошел"), tSteps = W("восемьдесят"), tF1 = W("первый"), tF2 = W("второй"), tF3 = W("третий"), tWin = W("окно"), tR3 = W("правило", 3),
  tRail = W("перила"), tF5 = W("пятый"), tDoor = W("дверь"), tR4 = W("правило", 4), tTake = W("бери"), tBag = W("пакет"), tEach = W("каждая"), tSug = W("баба", 2), tNope = W("обойдется"), tKid = W("детская"),
  tFound = W("есть"), tTwo = W("осталось"), tProb = W("была"), tKnock = W("стук"), tVoice = W("голос"), tAlone = W("одному"), tWith = W("дедом"), tFour = W("четыре"), tChoice = W("что"), tA = W("потащил"), tB = W("или"), tNext = W("следующая");

type Scene = "hook" | "hookA" | "macro" | "title" | "sonya" | "house" | "goes" | "five" | "r1" | "hood" | "mask" | "glove" | "tape" | "rays" | "dust" | "r2" | "race" | "vitya" | "watch" | "zina" | "ceil" | "nob"
  | "go" | "whip" | "f1" | "f2" | "f3" | "win" | "r3" | "rail" | "f5" | "door" | "r4" | "each" | "sugar" | "kid" | "two" | "prob" | "knock" | "voice" | "route" | "choice";
const Q = 0.08;
const SCENES: [number, Scene][] = [
  [0, "hook"], [tNo - Q, "hookA"], [tThis - Q, "macro"], [tNow - Q, "title"], [tSonya - Q, "sonya"], [tInh - Q, "house"], [tGoes - Q, "goes"], [tFive - Q, "five"], [tR1 - Q, "r1"], [tHood - Q, "hood"], [tMask - Q, "mask"],
  [tGlove - Q, "glove"], [tTape - Q, "tape"], [tRay - Q, "rays"], [tDust - Q, "dust"], [tR2 - Q, "r2"], [tTime - Q, "race"], [tVit - Q, "vitya"], [tWatch - Q, "watch"], [tZina - Q, "zina"], [tUp - Q, "ceil"], [tNoB - Q, "nob"],
  [tGo - Q, "go"], [tSteps - Q, "whip"], [tF1 - Q, "f1"], [tF2 - Q, "f2"], [tF3 - Q, "f3"], [tWin - Q, "win"], [tR3 - Q, "r3"], [tRail - Q, "rail"], [tF5 - Q, "f5"], [tDoor - Q, "door"], [tR4 - Q, "r4"],
  [tEach - Q, "each"], [tSug - Q, "sugar"], [tKid - Q, "kid"], [tTwo - Q, "two"], [tProb - Q, "prob"], [tKnock - Q, "knock"], [tVoice - Q, "voice"], [tAlone - Q, "route"], [tChoice - Q, "choice"],
];
const sceneAt = (t: number) => { let cur: Scene = "hook", start = 0, end = PODVAL3B_FRAMES / FPS; for (const [a, s] of SCENES) { if (t >= a) { cur = s; start = a; } else { end = a; break; } } return { s: cur, f: t - start, d: end - start }; };
const cl = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const mix = (a: number, b: number, k: number) => a + (b - a) * sm(Math.min(1, Math.max(0, k)));

/* таймер и дозиметр */
const leftAt = (t: number) => interpolate(t, [tGo, tF3, tF5, tFound, tTwo, tChoice, tChoice + 8], [300, 252, 205, 126, 120, 112, 106], cl);
const mmss = (s: number) => { const q = Math.max(0, Math.ceil(s)); return `${Math.floor(q / 60)}:${String(q % 60).padStart(2, "0")}`; };
const doseAt = (t: number) => { const b = interpolate(t, [tGo, tF1, tF2, tF3, tWin + 0.6, tR3 + 2, tF5, tDoor + 1, tKid, tProb], [0.4, 6, 24, 58, 99.99, 99.99, 74, 68, 52, 71], cl); return b >= 99.9 ? 99.99 : b * (1 + 0.05 * Math.sin(t * 9)); };
/* высота Артёма по лестнице */
const uAt = (t: number) => t < tSteps ? interpolate(t, [tGo - Q, tSteps], [-0.46, -0.06], cl) : t < tF2 ? interpolate(t, [tF1 - Q, tF2], [0.05, 0.86], cl) : t < tF3 ? interpolate(t, [tF2 - Q, tF3], [0.98, 1.7], cl)
  : t < tWin ? interpolate(t, [tF3 - Q, tWin], [1.86, 2.1], cl) : t < tR3 ? interpolate(t, [tWin - Q, tWin + 1.7], [2.1, 2.4], cl) : t < tF5 ? interpolate(t, [tR3 - Q, tRail], [2.5, 2.8], cl) : interpolate(t, [tF5 - Q, tDoor], [3.72, 3.97], cl);
const fear = { brow: 0.6, browTilt: 1, mouth: "flat" as const, blink: 0 };
const cough = (frame: number) => Math.max(0, Math.sin(frame / 5)) ** 2;
const kidWheeze = (frame: number, extra: Partial<HeroPose> = {}): HeroPose => idleP(frame, 12, { torso: 9 + 5 * cough(frame), head: 8 - 5 * cough(frame), armL: { sh: -34, el: -104, wr: 0 }, expr: { brow: 1, browTilt: 1, mouth: "o", blink: cough(frame) > 0.7 ? 1 : 0 }, ...extra });

const Tag: React.FC<{ x: number; y: number; k: number; c?: string; size?: number; children: React.ReactNode }> = ({ x, y, k, c = "#FFFFFF", size = 46, children }) => (
  <div style={{ position: "absolute", left: x - 300, width: 600, top: y, display: "flex", justifyContent: "center", opacity: k, transform: `scale(${1.25 - 0.25 * k})` }}><div style={{ padding: "8px 20px", borderRadius: 14, background: "rgba(8,11,17,.88)", border: `4px solid ${c}`, fontFamily: "Inter Display", fontWeight: 900, fontSize: size, lineHeight: 1.05, color: "#FFFFFF", textAlign: "center", whiteSpace: "nowrap" }}>{children}</div></div>
);
const Say: React.FC<{ x: number; y: number; k: number; w?: number; tail?: number; children: React.ReactNode }> = ({ x, y, k, w = 560, tail = 0.3, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, opacity: k, transform: `scale(${0.8 + 0.2 * k})`, transformOrigin: `${tail * 100}% 100%` }}>
    <div style={{ position: "relative", padding: "22px 28px", borderRadius: 30, background: "#F6F2E7", border: "6px solid #12161E", fontFamily: "Inter Display", fontWeight: 900, fontSize: 52, lineHeight: 1.05, color: "#12161E", textAlign: "center" }}>{children}
      <svg width={70} height={56} style={{ position: "absolute", left: `${tail * 100}%`, bottom: -50 }}><path d="M 6 0 L 56 0 L 14 50 Z" fill="#F6F2E7" stroke="#12161E" strokeWidth={6} /><rect x={4} y={-8} width={56} height={12} fill="#F6F2E7" /></svg></div></div>
);

export const Podval3b: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame(), t = frame / FPS;
  const { s, f, d } = sceneAt(t);
  const hits = [0, tNo - Q, tFive - Q, tGo - Q, tWin - Q, tFound, tTwo - Q, tKnock - Q, tKnock + 0.22, tKnock + 0.44];
  const punch = hits.reduce((m, c) => Math.max(m, t >= c && t < c + 0.4 ? 1 - (t - c) / 0.4 : 0), 0);
  const flash = [tNo - Q, tFound].reduce((m, c) => Math.max(m, t >= c && t < c + 0.12 ? 1 - (t - c) / 0.12 : 0), 0);
  const run = ["go", "f1", "f2", "f3"].includes(s) ? 1 : 0;
  const shake = { x: Math.sin(frame * 2.7) * 14 * punch + run * Math.sin(frame * 0.8) * 5, y: Math.cos(frame * 3.1) * 11 * punch + run * Math.abs(Math.sin(frame * 0.4)) * 7 };
  const quick = ["hook", "hookA", "hood", "mask", "glove", "tape", "five"].includes(s);
  const dip = quick ? 0 : Math.max(0, 1 - f / 0.12) * 0.75;
  const gait = (o = 0, extra = {}): HeroPose => ({ ...heroGait(frame + o, RUN, { expr: { brow: -0.3, browTilt: -0.5, mouth: "flat", blink: 0 } }), x: 0, ...extra });

  /* ---- лестница ---- */
  const stairScene = ["go", "whip", "f1", "f2", "f3", "win", "r3", "f5", "prob"].includes(s);
  const u = uAt(t), pos = s === "prob" ? { x: 150, y: -4 * FH, face: -1 as 1 | -1, flat: true } : stairPos(u);
  const cam = s === "whip" ? { x: 540, y: mix(-100, -4 * FH - 300, (f - 0.1) / (d - 0.3)), z: 0.92 }
    : s === "win" ? { x: mix(640, 700, f / d), y: -2 * FH - HALF - 150, z: mix(1.15, 1.42, f / d) } : s === "r3" ? { x: 610, y: -2 * FH - HALF - 220, z: 1.06 }
      : s === "prob" ? { x: mix(330, 250, f / d), y: -4 * FH - 210, z: mix(1.6, 2.0, f / d) } : { x: 540 + (pos.x - 540) * 0.45, y: pos.y - 200, z: 1.45 };
  const CY = 1010, toS = (x: number, y: number) => ({ x: 540 + (x - cam.x) * cam.z, y: CY + (y - cam.y) * cam.z });
  const heroScr = toS(pos.x, pos.y - 230);
  const windHit = s === "win" ? sm(ramp(f, 1.2, 0.4)) : 0;
  const stairPose: HeroPose = s === "prob" ? idleP(frame, 3, { torso: 6, head: -4, armL: { sh: -30, el: -70, wr: 0 }, expr: { brow: 0.9, browTilt: 0.6, mouth: "flat", blink: 0 } })
    : windHit > 0.5 ? idleP(frame, 3, { torso: -13 + 2 * Math.sin(frame / 2), head: -10, armL: { sh: -118, el: -46, wr: 0 }, armR: { sh: -90, el: -40, wr: 0 }, legR: { hip: 22, knee: 10, foot: 0 }, legL: { hip: -14, knee: 24, foot: 0 }, expr: { ...fear, blink: 0.8 } })
      : gait(0, {});

  const doseNow = doseAt(t);
  const headShot = (look: Look, s0: number, pose: HeroPose, x = 500, y = 0) => <P x={x} y={y} s={s0} look={look} pose={pose} />;
  const still = (extra: Partial<HeroPose> = {}) => idleP(frame, 3, { torso: 2, head: 0, ...extra });
  const hoodK = s === "hood" ? sm(ramp(f, 0.06, 0.3)) : 0, maskK = s === "mask" ? sm(ramp(f, 0.04, 0.2)) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070B", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake.x}px, ${shake.y}px) scale(${1.02 + 0.05 * punch})` }}>
        {s === "house" && (() => { const k = sm(ramp(f, 0.1, 0.9)), c = { x: mix(1500, 1700, k), y: mix(330, -440, k), z: mix(1.0, 1.25, k) }; return (<>
          <PodvalWorld frame={frame} cam={c} st={{ film: 1, power: 0, torches: 1, doorClosed: 1, groundDust: 1 }} />
          <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}><g transform={`translate(540 760) scale(${c.z}) translate(${-c.x} ${-c.y})`}>
            <path d={`M 1690 940 L 1840 ${W_GROUND - 40} L 1840 -620`} stroke="#E8C547" strokeWidth={18} strokeDasharray="40 26" strokeDashoffset={-frame * 6} fill="none" />
            {[0, 1, 2, 3, 4].map((i) => <text key={i} x={1990} y={500 - i * 255} fontFamily="Inter Display" fontWeight={900} fontSize={92} fill={i === 4 ? "#E8C547" : "#8A94A6"}>{i + 1}</text>)}
            <rect x={1778} y={-692} width={114} height={144} fill="none" stroke="#E8C547" strokeWidth={13} opacity={0.6 + 0.4 * Math.sin(frame / 4)} /></g>
            <defs><radialGradient id="p3g"><stop offset="0" stopColor="#5AA9FF" stopOpacity={0.6} /><stop offset="1" stopColor="#5AA9FF" stopOpacity={0} /></radialGradient></defs>
            {(() => { const w = toScreen(c, 1835, -620); return <g transform={`translate(${w.x} ${w.y}) scale(${1.1 + 0.08 * Math.sin(frame / 5)})`}><circle r={150} fill="url(#p3g)" /><rect x={-22} y={-62} width={44} height={76} rx={12} fill="#3E8AE0" stroke="#16365E" strokeWidth={6} /><rect x={-22} y={8} width={76} height={34} rx={9} fill="#3E8AE0" stroke="#16365E" strokeWidth={6} /></g>; })()}</svg></>); })()}
        {s !== "house" && (
          <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
            <StairDefs />
            {s === "hook" && <ShaftUp frame={frame + 60} f={f} />}
            {s === "hookA" && (<g>
              <g transform="translate(0 0)"><ShaftUp frame={frame} f={f + 2} spin={-1} /></g><rect width={1080} height={1920} fill="#05070B" opacity={0.62} />
              <circle cx={760} cy={1120} r={760} fill="url(#stWarm)" opacity={0.6} />
              {headShot(GEAR, mix(7.2, 7.9, f / d), idleP(0, 3, { torso: 0, head: -6 + 2 * Math.sin(frame / 20), armL: { sh: -14, el: -20, wr: 0 }, expr: { brow: 1, browTilt: 0.8, mouth: "flat", blink: 0 } }), 420, 3050)}
              {Array.from({ length: 26 }, (_, i) => <Flake key={i} x={(i * 211 + frame * (3 + i % 4)) % 1180 - 50} y={(i * 337 + frame * (7 + i % 5)) % 2000 - 40} r={14 + (i % 5) * 9} rot={frame * 3 + i * 30} seed={i} o={0.9} blur={i % 5 > 2} />)}
              <rect width={1080} height={1920} fill="url(#stVig)" />
            </g>)}
            {s === "macro" && (<><PalmMacro frame={frame} f={f} /><Dosimeter x={250} y={640 + 40 * (1 - sm(ramp(f, 0.05, 0.25)))} s={1.9} r={-10} val={99.99 * sm(ramp(f, 0, 0.35))} frame={frame} /></>)}
            {s === "title" && (<Cellar frame={frame}><g transform={`translate(540 1000) scale(${mix(1, 1.1, f / d)}) translate(-540 -1000)`}>
              <P x={130} y={1640} s={2.7} look={LOOKS.zina} pose={idleP(frame, 1, { torso: 8, expr: { brow: 0.6, browTilt: 1, mouth: "sad", blink: 0 } })} /><P x={330} y={1610} s={2.6} look={LOOKS.guest} pose={idleP(frame, 11, { armL: { sh: -50, el: -100, wr: 0 }, expr: { brow: 1, browTilt: 1, mouth: "o", blink: 0 } })} />
              <P x={950} y={1640} s={2.75} look={LOOKS.petrov} pose={idleP(frame, 4)} flip /><P x={760} y={1610} s={2.6} look={LOOKS.vitya} pose={idleP(frame, 2)} flip />
              <P x={530} y={1790} s={3.7} look={ARTYOM} pose={idleP(frame, 3, { armL: { sh: 18, el: -40, wr: 0 }, expr: { brow: -0.6, browTilt: -0.9, mouth: "flat", blink: 0 } })} /></g></Cellar>)}
            {s === "sonya" && <Cellar frame={frame} lamp={0.8}><P x={450} y={2030} s={mix(4.4, 4.8, f / d)} look={LOOKS.kidB} pose={kidWheeze(frame)} />
              {[0, 1, 2].map((i) => { const ph = (frame / 15 + i / 3) % 1; return <path key={i} d={`M ${770 + ph * 150} ${960 - ph * 70} q 22 -18 44 0 t 44 0 t 44 0`} stroke="#BFE3FF" strokeWidth={11} fill="none" strokeLinecap="round" opacity={1 - ph} />; })}</Cellar>}
            {s === "goes" && <Cellar frame={frame}><P x={880} y={1690} s={2.35} look={LOOKS.kidB} pose={kidWheeze(frame)} flip /><P x={mix(230, 370, f / d)} y={1760} s={3.6} look={ARTYOM} pose={{ ...heroGait(frame, WALK, { expr: { brow: -0.5, browTilt: -0.8, mouth: "flat", blink: 0 } }), x: 0 }} /></Cellar>}
            {s === "five" && <Cellar frame={frame} dim={0.6}><P x={540} y={2500} s={5.6} look={ARTYOM} pose={still({ expr: { brow: -0.5, browTilt: -0.8, mouth: "flat", blink: 0 } })} /></Cellar>}
            {s === "r1" && <Cellar frame={frame}><P x={430} y={1740} s={3.6} look={ARTYOM} pose={still({ armL: { sh: 20 + 6 * Math.sin(frame / 8), el: -60, wr: 0 } })} /></Cellar>}
            {s === "hood" && <Cellar frame={frame}>{headShot({ ...ARTYOM, hoodUp: hoodK }, 6.6, still({ armL: { sh: -168 + 22 * hoodK, el: -20, wr: 0 } }), 470, 2760)}</Cellar>}
            {s === "mask" && <Cellar frame={frame}>{headShot({ ...ARTYOM, hoodUp: 1, facemask: maskK > 0.9 ? "#D8D2C2" : undefined, respirator: true }, 8.2, still({ armL: { sh: -14, el: -20, wr: 0 } }), 420, 3240)}
              {maskK <= 0.9 && <g transform={`translate(${420 + 8.2 * 60 + 420 * (1 - maskK)} ${3240 - 8.2 * 250}) scale(8.2)`}><path d="M -44 -14 Q -18 -20 14 -12 L 10 16 Q -18 28 -40 20 Z" fill="#D8D2C2" stroke="#8A8474" strokeWidth={2} /><circle cx={2} cy={3} r={11} fill="#A29C8C" stroke="#5E5848" strokeWidth={2} /></g>}</Cellar>}
            {(s === "glove" || s === "tape") && <Cellar frame={frame}><CuffInsert frame={frame} glove={s === "glove" ? ramp(f, 0.02, 0.36) : 1} tape={s === "tape" ? ramp(f, 0.05, 1.0) : 0} /></Cellar>}
            {(s === "rays" || s === "dust") && (<Cellar frame={frame} lamp={0.5} dim={0.15}>
              <P x={430} y={1700} s={3.7} look={GEAR} pose={still({ armL: { sh: 16, el: -24, wr: 0 }, armR: { sh: -24, el: -18, wr: 0 } })} />
              {/* лёгкие «на просвет» */}
              <g transform="translate(446 1010) scale(1.5)" opacity={0.92}><path d="M -8 -70 V -20 M -8 -20 L -34 0 M -8 -20 L 20 0" stroke="#fff" strokeWidth={8} strokeLinecap="round" /><path d="M -22 -34 Q -78 -10 -76 66 Q -70 92 -30 74 Q -14 60 -20 -10 Z M 8 -34 Q 62 -10 60 66 Q 54 92 16 74 Q 0 60 6 -10 Z" fill={s === "rays" ? "#FF7A5A" : "#3DDC84"} stroke="#fff" strokeWidth={4} opacity={s === "rays" ? 0.55 + 0.35 * Math.sin(frame / 3) : 0.85} /></g>
              {s === "rays" && Array.from({ length: 9 }, (_, i) => { const y = 560 + i * 118, off = frame * 26 + i * 170; return <g key={i}><path d={Array.from({ length: 60 }, (_, j) => `${j ? "L" : "M"} ${1100 - j * 20} ${y + 40 - j * 1.4 + 17 * Math.sin((j * 20 + off) / 26)}`).join(" ")} stroke="#FFB02E" strokeWidth={8} fill="none" strokeDasharray="190 70" strokeDashoffset={-frame * 30} opacity={0.85} strokeLinecap="round" /></g>; })}
              {s === "dust" && Array.from({ length: 70 }, (_, i) => { const ph = ((i * 0.618) % 1 + frame * (0.009 + 0.004 * (i % 5))) % 1, y = 200 + ph * 1500, x0 = (i * 173) % 1080, inside = Math.abs(x0 - 450) < 230 && y > 560, push = inside ? (x0 < 450 ? -1 : 1) * Math.min(250 - Math.abs(x0 - 450), (y - 560) * 1.6) : 0; return <Flake key={i} x={x0 + push} y={y} r={9 + (i % 4) * 6} rot={frame * 3 + i * 30} seed={i} />; })}
              {s === "dust" && <path d="M 450 520 Q 740 560 720 900 Q 730 1500 640 1700 H 250 Q 170 1500 180 900 Q 160 560 450 520 Z" fill="none" stroke="#3DDC84" strokeWidth={12} strokeDasharray="44 22" strokeDashoffset={-frame * 2} opacity={0.8} />}
            </Cellar>)}
            {(s === "r2" || s === "race") && (() => { const k = s === "r2" ? 0 : ramp(t, tTime, tHalf2 + 0.7 - tTime); const kl = Math.min(1, k * 1.05), kr = 0.5 * Math.min(1, k * 1.05);
              const Col = (x: number, v: number, lab: string, c: string, spd: number, o: number) => (<g transform={`translate(${x} 0)`}>
                <defs><clipPath id={`cc${x}`}><rect x={0} y={0} width={540} height={1920} /></clipPath></defs><g clipPath={`url(#cc${x})`}>
                  <rect width={540} height={1920} fill={o ? "#22403A" : "#3A2A2A"} />
                  <g transform={`translate(${-((frame * spd) % 110)} ${((frame * spd) % 110) * 0.55})`}>{Array.from({ length: 12 }, (_, i) => <rect key={i} x={-220 + i * 110} y={1560 - (i - 4) * 60.5} width={124} height={1000} fill="#6A717B" stroke="#1A1E24" strokeWidth={6} />)}</g>
                  <P x={168} y={1475} s={2.15} look={GEAR} pose={o ? gait(0) : { ...heroGait(frame * 0.7, WALK, {}), x: 0, torso: 8 }} />
                  {/* трубка дозы */}
                  <rect x={400} y={560} width={96} height={900} rx={48} fill="#0B0E14" stroke="#E6ECF5" strokeWidth={8} /><rect x={414} y={574 + 872 * (1 - v)} width={68} height={872 * v} rx={30} fill={c} />{[0.25, 0.5, 0.75].map((q) => <path key={q} d={`M 400 ${574 + 872 * q} h 34`} stroke="#E6ECF5" strokeWidth={6} />)}
                  <text x={448} y={530} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={60} fill={c}>{Math.round(v * 100)}%</text>
                  <text x={200} y={530} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={76} fill="#fff">{lab}</text></g></g>);
              return (<g>{Col(0, kl, "10 МИН", "#FF5A4A", 5, 0)}{Col(540, kr, "5 МИН", "#3DDC84", 10, 1)}<path d="M 540 0 V 1920" stroke="#05070B" strokeWidth={14} /><rect width={1080} height={1920} fill="url(#stVig)" opacity={0.7} /></g>); })()}
            {s === "vitya" && (() => { const k = sm(ramp(f, 0.35, 0.7)); return <Cellar frame={frame}><P x={200} y={1740} s={3.05} look={LOOKS.vitya} pose={idleP(frame, 2, { torso: 4 + 6 * k, armL: { sh: -40 - 40 * k, el: -30 + 20 * k, wr: 0 } })} /><P x={905} y={1740} s={3.1} look={GEAR} pose={idleP(frame, 3, { armL: { sh: -30 - 34 * k, el: -44, wr: 0 } })} flip />
              <Dosimeter x={mix(400, 570, k)} y={mix(1400, 1190, k)} s={1.35} r={mix(-24, 6, k)} val={0.42} frame={frame} /></Cellar>; })()}
            {s === "watch" && <Cellar frame={frame} dim={0.45}><g transform={`translate(540 960) scale(${mix(0.92, 1.02, f / 0.3)})`}><rect x={-60} y={-430} width={120} height={90} rx={14} fill="#B9C2CC" stroke="#1A2028" strokeWidth={10} /><rect x={-90} y={-470 + 26 * (f > 0.35 ? 1 : 0)} width={180} height={56} rx={16} fill="#E5533D" stroke="#1A2028" strokeWidth={10} />
              <circle r={350} fill="#D8DEE6" stroke="#1A2028" strokeWidth={16} /><circle r={296} fill="#F6F4EC" stroke="#8A94A2" strokeWidth={8} />{Array.from({ length: 60 }, (_, i) => <path key={i} d={`M 0 ${-286} V ${i % 5 ? -266 : -240}`} stroke="#1A2028" strokeWidth={i % 5 ? 5 : 11} transform={`rotate(${i * 6})`} />)}
              <path d="M 0 0 L 0 -290 A 290 290 0 0 1 276 -90 Z" fill="#FF5A4A" opacity={0.25} /><text y={130} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={112} fill="#1A2028">{f > 0.4 ? mmss(300 - (f - 0.4)) : "5:00"}</text><path d="M 0 40 L 0 -262" stroke="#E53935" strokeWidth={14} strokeLinecap="round" transform={`rotate(${Math.max(0, f - 0.4) * 40})`} /><circle r={24} fill="#1A2028" /></g></Cellar>}
            {s === "zina" && <Cellar frame={frame} lamp={0.55}><P x={470} y={2060} s={mix(4.9, 5.3, f / d)} look={LOOKS.zina} pose={idleP(frame, 1, { torso: 10, head: 4, armL: { sh: -44, el: -112, wr: 0 }, expr: { brow: 1, browTilt: 0.6, mouth: "o", blink: 0 } })} /></Cellar>}
            {s === "ceil" && (() => { const st = [0.12, 0.55, 0.98, 1.4]; return (<g>
              <g transform="translate(0 760)"><Cellar frame={frame} lamp={0.7} /></g>
              <rect width={1080} height={790} fill="#07090D" /><rect y={560} width={1080} height={230} fill="#4E5560" />{Array.from({ length: 24 }, (_, i) => <circle key={i} cx={(i * 97) % 1080} cy={580 + (i * 53) % 190} r={9} fill="#3A4048" />)}<rect y={548} width={1080} height={26} fill="#7A5A3A" stroke="#241608" strokeWidth={5} />
              <circle cx={540} cy={430} r={520} fill="url(#stCold)" opacity={0.28} />
              {/* чьи-то ноги наверху — только тени */}
              {st.map((a, i) => { const x = 170 + i * 230, q = f - a, k = q > -0.25 ? Math.min(1, (q + 0.25) / 0.25) : 0, up = i === st.length - 1 || f < st[i + 1] + 0.18 ? 1 : 0; return k > 0 ? <g key={i}>
                {up > 0 && <g transform={`translate(${x} ${548 - 120 * (1 - k)})`} fill="#000" stroke="#5A7AA8" strokeWidth={5}><path d="M -40 -560 L 40 -560 L 34 -40 Q 90 -34 96 0 L -40 0 Z" /></g>}
                {q > 0 && [0, 1].map((j) => { const ph = Math.min(1, q * 1.6 - j * 0.25); return ph > 0 ? <ellipse key={j} cx={x + 20} cy={640} rx={60 + 200 * ph} ry={20 + 60 * ph} fill="none" stroke="#FFD9A0" strokeWidth={12 * (1 - ph)} opacity={1 - ph} /> : null; })}
                {q > 0 && Array.from({ length: 14 }, (_, j) => <circle key={j} cx={x - 60 + ((j * 37) % 150)} cy={800 + (q * (420 + (j % 5) * 110)) + 500 * q * q} r={5 + (j % 3) * 3} fill={DUST} opacity={Math.max(0, 1 - q * 0.8)} />)}</g> : null; })}
              <rect width={1080} height={1920} fill="url(#stVig)" opacity={0.7} /></g>); })()}
            {s === "nob" && <Cellar frame={frame} lamp={0.8}><P x={840} y={1760} s={3.35} look={LOOKS.petrov} pose={idleP(frame, 4, { head: 8 * Math.sin(frame / 3), armL: { sh: -70 + 18 * Math.sin(frame / 4), el: -50, wr: 0 }, expr: { brow: -0.4, browTilt: -0.3, mouth: "smile", blink: 0.5 } })} flip /><P x={215} y={1760} s={3.0} look={LOOKS.zina} pose={idleP(frame, 1, { torso: 14, head: 16, expr: { brow: 0.2, browTilt: 1, mouth: "sad", blink: 0 } })} /></Cellar>}
            {stairScene && (<g>
              <g transform={`translate(540 ${CY}) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`}>
                <StairWorld frame={frame} from={s === "go" ? 0 : s === "f1" ? 0 : s === "whip" ? 1 : s === "f2" ? 1 : s === "f5" || s === "prob" ? 4 : 2} to={s === "go" ? 1 : s === "f1" ? 2 : s === "whip" ? 5 : s === "f2" ? 3 : s === "f5" || s === "prob" ? 5 : 4} wind={["win", "r3", "f3"].includes(s) ? 1 : 0} door5={1}
                  hero={s !== "whip" ? <P x={pos.x} y={pos.y} s={1.28} look={GEAR} pose={stairPose} flip={pos.face < 0} /> : undefined} />
                {s === "whip" && <path d={Array.from({ length: 120 }, (_, i) => { const p = stairPos(i / 30); return `${i ? "L" : "M"} ${p.x} ${p.y - 40}`; }).join(" ")} stroke="#E8C547" strokeWidth={22} fill="none" strokeDasharray="46 30" strokeDashoffset={-frame * 9} strokeLinejoin="round" />}
                {s === "r3" && <g opacity={ramp(f, 0.4, 0.3)}><path d={`M 1140 ${-2 * FH - HALF - 420} H 850 V ${-2 * FH - HALF} H 1140 Z`} fill="#FF3B30" opacity={0.3 + 0.1 * Math.sin(frame / 4)} stroke="#FF3B30" strokeWidth={9} strokeDasharray="30 18" /><path d={`M 830 ${-2 * FH - HALF - 40} L 420 ${-3 * FH + 90}`} stroke="#3DDC84" strokeWidth={20} strokeDasharray="42 26" strokeDashoffset={-frame * 6} /></g>}
              </g>
              {s === "whip" ? <rect width={1080} height={1920} fill="#050912" opacity={0.35} /> : <Dark id="dk" x={heroScr.x} y={heroScr.y} face={pos.face} r={s === "win" || s === "r3" ? 760 : 620} k={0.8} a={s === "prob" ? 0 : pos.flat ? 0 : -22} />}
              <rect width={1080} height={1920} fill="url(#stVig)" opacity={0.75} /></g>)}
            {s === "rail" && <RailInsert frame={frame} k={sm(ramp(f, 0.3, 0.22))} />}
            {s === "door" && (<g transform={`translate(540 1000) scale(${mix(1, 1.32, f / d)}) translate(-540 -1000)`}><FlatDoor frame={frame} num="20" open={0.72 + 0.1 * Math.sin(frame / 9)} inside={<g><rect x={220} y={430} width={640} height={1200} fill="#0A0E16" /><path d="M 480 430 H 860 V 1610 H 480 Z" fill="#1A2230" /><rect x={600} y={760} width={190} height={420} fill="#0E1626" stroke="#3A4456" strokeWidth={10} /><circle cx={695} cy={950} r={200} fill="url(#stCold)" opacity={0.45} /><path d={`M 580 1610 L 660 1200 H 760 L 850 1610 Z`} fill="#2A2018" />{Array.from({ length: 24 }, (_, i) => { const ph = ((i * 0.37) % 1 + frame * 0.012) % 1; return <Flake key={i} x={840 - ph * 420} y={620 + ((i * 137) % 900)} r={7 + (i % 4) * 4} rot={frame * 4 + i * 20} seed={i} o={1 - ph} />; })}</g>} />
              <Dark id="dk2" x={540} y={1180} r={760} k={0.62} a={0} face={1} /><rect width={1080} height={1920} fill="url(#stVig)" /></g>)}
            {s === "r4" && (<g><FlatHall frame={frame}>
              <rect x={90} y={980} width={900} height={36} fill="#7A5634" stroke="#2A180A" strokeWidth={7} /><path d="M 130 1016 V 1590 M 950 1016 V 1590" stroke="#4A3018" strokeWidth={30} />
              <g opacity={1 - 0.75 * ramp(t, tBag - 0.1, 0.3)}>{([["phone", 200, 884], ["money", 400, 934], ["laptop", 640, 906], ["photo", 880, 874]] as const).map(([k, x, y], i) => <TempItem key={k} kind={k} x={x} y={y} s={1.02} x0={ramp(t, tTake + 0.35 + i * 0.22, 0.14)} frame={frame} />)}</g></FlatHall>
              <Dark id="dk3" x={540} y={960} r={820} k={0.6} a={0} />
              {t >= tBag - 0.2 && (() => { const k = sm(ramp(t, tBag - 0.2, 0.3)); return <g opacity={k}><rect width={1080} height={1920} fill="#05070B" opacity={0.45} /><ZipBag x={540} y={980 + 200 * (1 - k)} s={1.7} k={sm(ramp(t, tBag + 0.25, 0.35))}><Inhaler x={-20} y={40} s={1.5} glow={0.8} /></ZipBag></g>; })()}
            </g>)}
            {s === "each" && (<Cellar frame={frame}><P x={300} y={1980} s={3.6} look={LOOKS.kidB} pose={kidWheeze(frame)} />
              <g transform={`translate(${mix(1000, 640, f / 0.7)} ${mix(420, 640, f / 0.7)}) rotate(${-8 + 3 * Math.sin(frame / 3)})`}><TempItem kind="laptop" x={0} y={0} s={1.9} frame={frame} /><GloveReach x={250} y={90} r={-24} s={0.95} /></g>
              {f > 0.3 && Array.from({ length: 80 }, (_, i) => { const ph = ((i * 0.618) % 1 + frame * 0.016) % 1; return <Flake key={i} x={420 + ((i * 97) % 460) + 60 * Math.sin(ph * 5 + i)} y={740 + ph * 1000} r={8 + (i % 5) * 6} rot={frame * 4 + i * 20} seed={i} o={ramp(f, 0.3, 0.3) * (1 - ph * 0.6)} />; })}
              <ellipse cx={600} cy={1200} rx={430} ry={420} fill={DUST} opacity={0.3 * ramp(f, 0.5, 0.8)} filter="url(#stBlur30)" /></Cellar>)}
            {s === "sugar" && (<g><FlatHall frame={frame}><rect x={90} y={1230} width={900} height={40} fill="#7A5634" stroke="#2A180A" strokeWidth={7} /><TempItem kind="sugar" x={540} y={960} s={2.05} x0={ramp(t, tNope, 0.16)} frame={frame} /></FlatHall><Dark id="dk4" x={540} y={960} r={760} k={0.55} a={0} />
              <g transform={`translate(${mix(-260, 0, f / 0.35)} 0)`}><circle cx={210} cy={620} r={176} fill="#2A2F37" stroke="#E8C547" strokeWidth={12} /><clipPath id="zc"><circle cx={210} cy={620} r={170} /></clipPath><g clipPath="url(#zc)"><P x={190} y={1190} s={2.1} look={LOOKS.zina} pose={idleP(frame, 1, { torso: 4, expr: { brow: 0.6, browTilt: 0.4, mouth: t < tNope ? "smile" : "sad", blink: 0 } })} rim={false} /></g></g></g>)}
            {s === "kid" && (() => { const l = sm(ramp(t, W("подушкой") + 0.1, 0.45)), got = sm(ramp(t, tFound + 0.12, 0.4)), zip = sm(ramp(t, tFound + 0.5, 0.3)); return (<g>
              <g transform={`translate(540 1100) scale(${mix(1, 1.18, f / d)}) translate(-540 -1100)`}><KidRoom frame={frame} lift={l} found={got} /></g><Dark id="dk5" x={mix(760, 330, f / 1.0)} y={1160} r={820} k={0.66} a={0} />
              {got < 0.5 && <GloveReach x={mix(700, 330, (f - 0.3) / 0.6)} y={mix(900, 1070, (f - 0.3) / 0.6) - 90 * l} r={-14} s={0.9} />}
              {got > 0.05 && <g><rect width={1080} height={1920} fill="#05070B" opacity={0.5 * got} /><ZipBag x={540} y={990} s={1.9} k={zip}><Inhaler x={mix(-250, -20, got)} y={mix(190, 40, got)} s={mix(0.9, 1.7, got)} glow={1} r={mix(-30, 0, got)} /></ZipBag></g>}</g>); })()}
            {s === "two" && <g><ShaftUp frame={frame} f={f + 1} /><rect width={1080} height={1920} fill="#05070B" opacity={0.55} /><circle cx={300} cy={1300} r={760} fill="url(#stWarm)" opacity={0.5} />{headShot(GEAR, 6.4, idleP(frame, 3, { torso: 4 + 3 * Math.sin(frame / 5), head: 2, expr: { ...fear, brow: 1 } }), 420, 2960)}<rect width={1080} height={1920} fill="url(#stVig)" /></g>}
            {s === "knock" && (() => { const kn = [0, 0.22, 0.44, 1.05, 1.27].reduce((m, a) => Math.max(m, t >= tKnock + a && t < tKnock + a + 0.2 ? 1 - (t - tKnock - a) / 0.2 : 0), 0); return (<g transform={`translate(540 1000) scale(${mix(1.0, 1.25, f / d)}) translate(-540 -1000)`}><FlatDoor frame={frame} num="19" open={0} knock={kn} color="#5A4A34" /><Dark id="dk6" x={540} y={980} r={760} k={0.72} a={0} /><rect width={1080} height={1920} fill="url(#stVig)" /></g>); })()}
            {s === "voice" && (<g><rect width={1080} height={1920} fill="#2A2C30" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x={i * 96} width={46} height={1560} fill="#33363A" />)}<rect y={1550} width={1080} height={370} fill="#33261A" />{Array.from({ length: 7 }, (_, i) => <path key={i} d={`M ${i * 180} 1550 L ${-260 + i * 270} 1920`} stroke="#160E08" strokeWidth={6} />)}
              <g transform="translate(90 480)"><rect width={250} height={330} fill="#4A3018" stroke="#1A0E06" strokeWidth={10} /><rect x={24} y={24} width={202} height={282} fill="#8A8474" /><circle cx={125} cy={130} r={54} fill="#D8B49A" /><path d="M 40 306 Q 125 160 210 306 Z" fill="#4A5A3A" /></g>
              {/* перевёрнутая табуретка */}<g transform="translate(880 1540) rotate(104)"><rect x={-90} y={-20} width={180} height={30} rx={8} fill="#8A5A32" stroke="#2A160A" strokeWidth={6} />{[-70, 60].map((x) => <rect key={x} x={x} y={10} width={18} height={170} fill="#8A5A32" stroke="#2A160A" strokeWidth={5} />)}</g>
              <Grandpa x={mix(330, 350, f / d)} y={1640} s={mix(3.7, 4.1, f / d)} frame={frame} reach={sm(ramp(t, W("не", 7) - 0.1, 0.4))} />
              <Dark id="dk7" x={470} y={1120} r={700} k={0.7} a={0} face={-1} /><rect width={1080} height={1920} fill="url(#stVig)" /></g>)}
            {s === "route" && (<g><g transform={`translate(540 ${CY}) scale(0.92) translate(-540 ${4 * FH + 520 - 400 * (f / d)})`}><StairWorld frame={frame} from={3} to={5} door5={1} /></g><rect width={1080} height={1920} fill="#050912" opacity={0.72} />
              {(() => { const L = (y: number, k: number, max: number, col: string, who: React.ReactNode) => { const W0 = 860, w = W0 * k * max; return <g transform={`translate(110 ${y})`}><rect width={W0} height={90} rx={45} fill="#0B0E14" stroke="#5A6474" strokeWidth={6} /><rect width={Math.max(90, w)} height={90} rx={45} fill={col} /><g transform={`translate(${Math.max(70, Math.min(w - 20, W0 - 90))} 74)`}>{who}</g></g>; };
                const k1 = sm(ramp(t, tAlone, 0.6)), k2 = sm(ramp(t, tWith - 0.1, 0.9));
                return (<>{L(860, k1, 0.25, "#3DDC84", <P x={0} y={0} s={0.95} look={GEAR} pose={gait(0)} rim={false} />)}{L(1210, k2, 1, "#FF3B30", <><P x={0} y={0} s={0.95} look={GEAR} pose={{ ...heroGait(frame * 0.5, WALK, {}), x: 0, torso: 26 }} rim={false} /><g transform="translate(-62 -120) rotate(58)"><P x={0} y={0} s={0.72} look={{ ...LOOKS.petrov, hairColor: "#C9CCD2", beard: "#C9CCD2", hoodie: "#5E6350" }} pose={idleP(frame, 5)} rim={false} /></g></>)}
                  <path d="M 540 820 V 990 M 540 1170 V 1340" stroke="#E8C547" strokeWidth={12} strokeDasharray="30 18" /></>); })()}</g>)}
            {s === "choice" && (<g>
              <defs><clipPath id="chL"><path d="M 0 0 H 640 L 440 1920 H 0 Z" /></clipPath><clipPath id="chR"><path d="M 640 0 H 1080 V 1920 H 440 Z" /></clipPath></defs>
              <g clipPath="url(#chL)"><rect width={1080} height={1920} fill="#3A3E42" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x={i * 96} width={46} height={1700} fill="#44484C" />)}<rect y={1640} width={1080} height={300} fill="#33261A" /><Grandpa x={150} y={1700} s={3.0} frame={frame} reach={0.9 + 0.1 * Math.sin(frame / 7)} /><Dark id="dk8" x={250} y={1300} r={640} k={0.55} a={0} /><rect width={640} height={1920} fill="#FF3B30" opacity={0.16 * ramp(t, tA, 0.3) * (1 - ramp(t, tB, 0.3))} /></g>
              <g clipPath="url(#chR)"><g transform="translate(330 0)"><Cellar frame={frame} lamp={0.9}><P x={545} y={1960} s={3.9} look={LOOKS.kidB} pose={kidWheeze(frame)} flip /></Cellar></g><rect width={1080} height={1920} fill="#3E8AE0" opacity={0.2 * ramp(t, tB, 0.3)} /></g>
              <path d="M 640 -10 L 440 1930" stroke="#05070B" strokeWidth={26} /><path d="M 640 -10 L 440 1930" stroke="#E8C547" strokeWidth={8} />
            </g>)}
          </svg>)}
      </AbsoluteFill>
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: dip }} />
      <div style={{ position: "absolute", inset: 0, background: "#FFF3D6", opacity: 0.7 * flash }} />

      {/* ---- надписи ---- */}
      {s === "hook" && <div style={{ position: "absolute", left: 60, right: 60, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 124, lineHeight: 0.98, color: "#FFFFFF", textShadow: "0 0 40px #000, 0 7px 0 #000", transform: `scale(${1 + 0.16 * punch})` }}>СЕРЫЙ СНЕГ<br /><span style={{ color: "#F2C94C", fontSize: 96 }}>В ПОДЪЕЗДЕ?</span></div>}
      {s === "hookA" && <div style={{ position: "absolute", left: 60, right: 60, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 176, lineHeight: 0.98, color: "#FF3B30", textShadow: "0 0 44px rgba(255,59,48,.8), 0 8px 0 #000", transform: `scale(${1 + 0.3 * punch}) rotate(-3deg)` }}>НЕ ДЫШИ</div>}
      {s === "macro" && <Stamp k={ramp(f, 0.1, 0.15)} top={300} size={92}>ЭТО НЕ СНЕГ</Stamp>}
      {s === "title" && (<><div style={{ position: "absolute", left: 0, right: 0, top: 250, display: "flex", justifyContent: "center" }}><div style={{ padding: "8px 22px", borderRadius: 10, background: "rgba(10,12,18,.88)", border: "4px solid #9AA6BA", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 36, color: "#FFFFFF", letterSpacing: 4 }}>СЕРИЯ 3 · ВЫ РЕШИЛИ</div></div><Stamp k={ramp(f, 0.05, 0.18)} color="#F2C94C" top={340} size={120}>«СЕЙЧАС»</Stamp></>)}
      {s === "sonya" && <Stamp k={ramp(f, 0.3, 0.2)} top={330} size={72}>СОНЯ: ПРИСТУП</Stamp>}
      {s === "house" && <Stamp k={ramp(f, 0.6, 0.2)} color="#F2C94C" top={330} size={76}>ИНГАЛЯТОР — 5 ЭТАЖ</Stamp>}
      {s === "five" && <div style={{ position: "absolute", left: 0, right: 0, top: 420, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 330, lineHeight: 1, color: "#FF3B30", textShadow: "0 0 60px rgba(255,59,48,.7), 0 10px 0 #000", transform: `scale(${1 + 0.4 * punch})` }}>5:00</div>}
      {s === "r1" && <Stamp k={ramp(f, 0.05, 0.25)} color="#F2C94C" top={320} size={74}>1 · ЗАКРЫТЬ ВСЁ</Stamp>}
      {(s === "hood" || s === "mask" || s === "glove" || s === "tape") && (<div style={{ position: "absolute", left: 0, right: 0, top: 300, display: "flex", justifyContent: "center", gap: 16 }}>{(["КАПЮШОН", "МАСКА", "ПЕРЧАТКИ", "СКОТЧ"] as const).map((n, i) => { const on = ["hood", "mask", "glove", "tape"].indexOf(s) >= i, now = ["hood", "mask", "glove", "tape"][i] === s; return <div key={n} style={{ padding: "12px 14px", borderRadius: 14, border: `5px solid ${on ? "#3DDC84" : "#5A6474"}`, background: on ? "rgba(20,60,40,.92)" : "rgba(10,12,18,.8)", fontFamily: "Inter Display", fontWeight: 900, fontSize: 32, color: on ? "#FFFFFF" : "#7A8494", transform: `scale(${now ? 1.12 : 1})` }}>{on ? "✓ " : ""}{n}</div>; })}</div>)}
      {s === "rays" && <Stamp k={ramp(f, 0.15, 0.2)} top={320} size={68}>ИЗЛУЧЕНИЕ — НАСКВОЗЬ</Stamp>}
      {s === "dust" && <Stamp k={ramp(f, 0.15, 0.2)} color="#3DDC84" top={320} size={68}>ПЫЛЬ — СНАРУЖИ</Stamp>}
      {(s === "r2" || s === "race") && <Stamp k={ramp(t, tR2, 0.25)} color="#F2C94C" top={300} size={78}>2 · ВРЕМЯ = ДОЗА</Stamp>}
      {s === "race" && t >= tHalf2 && <Tag x={730} y={640} k={ramp(t, tHalf2, 0.2)} c="#3DDC84" size={44}>ДОЗА ÷ 2</Tag>}
      {s === "vitya" && <Tag x={560} y={330} k={ramp(f, 0.5, 0.2)} c="#E8C547">ДОЗИМЕТР С БАРАХОЛКИ</Tag>}
      {s === "zina" && <Tag x={540} y={330} k={ramp(f, 0.2, 0.2)} c="#9AA6BA">БАБА ЗИНА — ШЁПОТОМ</Tag>}
      {s === "ceil" && <Say x={120} y={980} w={840} k={ramp(f, 0.05, 0.2)} tail={0.2}>«Наверху кто-то ходит»</Say>}
      {s === "nob" && <Say x={430} y={430} w={420} k={ramp(f, 0.1, 0.2)} tail={0.6}>Это трубы!</Say>}
      {s === "go" && <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 190, color: "#F2C94C", textShadow: "0 0 40px #000, 0 8px 0 #000", transform: `scale(${1 + 0.3 * punch}) rotate(-4deg)` }}>ПОШЁЛ!</div>}
      {s === "whip" && <div style={{ position: "absolute", left: 0, right: 0, top: 640, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, color: "#FFFFFF", textShadow: "0 0 50px #000, 0 9px 0 #000" }}><div style={{ fontSize: 330, lineHeight: 0.95 }}>{Math.round(mix(0, 80, (f - 0.1) / (d - 0.4)))}</div><div style={{ fontSize: 84, color: "#F2C94C" }}>СТУПЕНЕЙ</div></div>}
      {s === "f1" && <Tag x={540} y={330} k={ramp(f, 0.1, 0.2)} c="#3DDC84" size={64}>1 ЭТАЖ · щёлк… щёлк…</Tag>}
      {s === "f2" && <Tag x={540} y={330} k={ramp(f, 0.1, 0.15)} c="#F2C94C" size={64}>2 ЭТАЖ · ТР-Р-РЕСК</Tag>}
      {(s === "win" || s === "f3") && <Stamp k={s === "f3" ? ramp(f, 0.05, 0.2) : 1} top={320} size={76}>{s === "f3" ? "3 ЭТАЖ" : "ОКНО ВЫБИТО"}</Stamp>}
      {s === "r3" && <Stamp k={ramp(t, tR3, 0.25)} color="#F2C94C" top={320} size={70}>3 · ДАЛЬШЕ ОТ ОКОН</Stamp>}
      {s === "rail" && <Stamp k={ramp(f, 0.05, 0.2)} top={320} size={76}>ПЕРИЛА НЕ ТРОГАТЬ</Stamp>}
      {(s === "f5" || s === "door") && <Stamp k={s === "f5" ? ramp(f, 0.05, 0.2) : 1} top={320} size={s === "f5" ? 90 : 72} color={s === "f5" ? "#F2C94C" : "#FF3B30"}>{s === "f5" ? "5 ЭТАЖ" : "ДВЕРЬ НАРАСПАШКУ"}</Stamp>}
      {s === "r4" && <Stamp k={ramp(t, tR4, 0.25)} color="#F2C94C" top={320} size={70}>{t < tBag - 0.1 ? "4 · БЕРИ ТОЛЬКО ОДНО" : "4 · И СРАЗУ В ПАКЕТ"}</Stamp>}
      {s === "each" && <Stamp k={ramp(f, 0.3, 0.2)} top={320} size={64}>ВЕЩЬ = ПЫЛЬ В ПОДВАЛЕ</Stamp>}
      {s === "sugar" && t < tNope && <Say x={400} y={400} w={560} k={ramp(f, 0.25, 0.2)} tail={0.05}>Сахарку захвати!</Say>}
      {s === "sugar" && t >= tNope && <Stamp k={ramp(t, tNope, 0.15)} top={330} size={110}>ОБОЙДЁТСЯ</Stamp>}
      {s === "kid" && t < tFound && <Stamp k={ramp(f, 0.1, 0.2)} color="#5AA9FF" top={320} size={80}>ДЕТСКАЯ</Stamp>}
      {s === "kid" && t >= tFound && <Stamp k={ramp(t, tFound, 0.15)} color="#3DDC84" top={320} size={130}>ЕСТЬ!</Stamp>}
      {s === "two" && <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 300, lineHeight: 1, color: "#FF3B30", textShadow: "0 0 60px rgba(255,59,48,.7), 0 10px 0 #000", transform: `scale(${1 + 0.35 * punch})` }}>2:00</div>}
      {s === "prob" && <Stamp k={ramp(f, 0.25, 0.25)} top={330} size={84}>ОДНА ПРОБЛЕМА</Stamp>}
      {s === "knock" && <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 150, color: "#FFFFFF", textShadow: "0 0 40px #000, 0 8px 0 #000" }}>{["ТУК", "ТУК", "ТУК"].map((w, i) => <span key={i} style={{ opacity: ramp(t, tKnock + i * 0.22, 0.08), marginRight: i < 2 ? 26 : 0 }}>{w}</span>)}</div>}
      {s === "voice" && <Tag x={540} y={330} k={ramp(f, 0.1, 0.2)} c="#E8C547" size={56}>СОСЕД ИЗ 19-Й</Tag>}
      {s === "route" && (<>
        <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 84, color: "#F2C94C", textShadow: "0 5px 0 #000" }}>ОСТАЛОСЬ 2 МИНУТЫ</div>
        <div style={{ position: "absolute", left: 120, right: 90, top: 560, display: "flex", justifyContent: "space-between", fontFamily: "Inter Display", fontWeight: 900, fontSize: 60, color: "#3DDC84", textShadow: "0 4px 0 #000" }}><span style={{ opacity: ramp(t, tAlone, 0.2) }}>ОДИН — 1 МИН ✓</span></div>
        <div style={{ position: "absolute", left: 120, right: 60, top: 1000, fontFamily: "Inter Display", fontWeight: 900, fontSize: 60, color: "#FF5A4A", textShadow: "0 4px 0 #000", opacity: ramp(t, tWith - 0.15, 0.2) }}>С ДЕДОМ — <span style={{ opacity: ramp(t, tFour, 0.15) }}>4 МИН ✗</span></div></>)}
      {s === "choice" && (<>
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 560, background: "linear-gradient(rgba(5,7,11,.92), rgba(5,7,11,.7) 60%, rgba(5,7,11,0))" }} />
        <div style={{ position: "absolute", left: 60, right: 60, top: 220, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 84, color: "#FFFFFF", textShadow: "0 5px 0 #000", opacity: ramp(f, 0, 0.2) }}>ЧТО БЫ ТЫ СДЕЛАЛ?</div>
        {([["ТАЩИТЬ ДЕДА", "может не хватить времени", "#FF3B30", tA, 50], ["БЕЖАТЬ К СОНЕ", "за дедом — потом", "#3E8AE0", tB, 550]] as const).map(([a, b, c, at, x]) => { const k = ramp(t, at - 0.25, 0.3); return (
          <div key={a} style={{ position: "absolute", left: x, width: 480, top: 380, opacity: k, transform: `scale(${0.85 + 0.15 * k})`, padding: "26px 8px", borderRadius: 24, textAlign: "center", border: `8px solid ${c}`, background: "rgba(10,12,18,.94)", boxShadow: `0 0 40px ${c}88` }}>
            <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: 53, lineHeight: 1, color: "#FFFFFF", whiteSpace: "nowrap" }}>{a}</div><div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 27, color: "#C9D2E0", marginTop: 12 }}>{b}</div></div>); })}
        <div style={{ position: "absolute", left: 0, right: 0, top: 600, textAlign: "center", opacity: ramp(t, tNext, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 38, color: "#F2C94C", textShadow: "0 3px 10px #000" }}>СЕРИЯ 4 — С ВАШЕГО ОТВЕТА</div></>)}

      {/* ---- HUD ---- */}
      {t >= tGo && s !== "choice" && s !== "two" && (
        <div style={{ position: "absolute", left: 60, right: 60, top: 150, display: "flex", justifyContent: "space-between", alignItems: "center", opacity: ramp(t, tGo, 0.3) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 24px", borderRadius: 18, background: "rgba(8,11,17,.9)", border: `5px solid ${leftAt(t) < 130 ? "#FF3B30" : "#E8C547"}` }}><div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 74, lineHeight: 1, color: leftAt(t) < 130 ? "#FF6A5A" : "#FFFFFF" }}>{mmss(leftAt(t))}</div></div>
          <div style={{ padding: "10px 22px", borderRadius: 18, background: "rgba(8,11,17,.9)", border: `5px solid ${doseNow > 60 ? "#FF3B30" : doseNow > 20 ? "#E8C547" : "#3DDC84"}`, width: 430 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: "JetBrains Mono", fontWeight: 700, color: "#FFFFFF" }}><span style={{ fontSize: 46, lineHeight: 1 }}>{doseNow >= 99.9 ? "99.99" : doseNow.toFixed(2)}</span><span style={{ fontSize: 25, color: doseNow >= 99.9 ? "#FF6A5A" : "#9AA6BA" }}>{doseNow >= 99.9 ? "ПРЕДЕЛ!" : "мкЗв/ч"}</span></div>
            <div style={{ display: "flex", gap: 5, marginTop: 9 }}>{Array.from({ length: 14 }, (_, i) => <div key={i} style={{ flex: 1, height: 16, borderRadius: 4, background: i / 14 < doseNow / 100 + 0.02 ? (i < 5 ? "#3DDC84" : i < 9 ? "#E8C547" : "#FF3B30") : "#2A303A" }} />)}</div></div>
        </div>)}
      {!["hook", "hookA", "whip"].includes(s) && <Karaoke words={CW} accents={ACCENTS} pendingColor="#C3C8D2" centerY={1400} fontSize={88} />}
      <Grain />
      {withAudio && <Audio src={staticFile("audio/podval3b_mix.wav")} />}
    </AbsoluteFill>
  );
};
