import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/tur2.words.json";
import { useFonts } from "../../useFonts";
import { runPose, STAND, T_EGOR, T_ILHA, T_JUDGE, T_PINK, T_RED, T_SBORNIK, Toon, ToonLook, ToonPose } from "../../rig/Toon";
import { Bush, FlagAlley, Forest, Hill, River, Splash, StartArch, WaterOver } from "../../scenes/Tur";
import { idxIn, ramp, sm, wordAt } from "../svet/shared";
import { blink, Bubble, Cam, Intro, Lay, Title } from "./Tur1";

/*
 * «Без компаса». Серия 2 «Переправа» — подростковая, с матом (LESSONS Б35: мат в озвучке глушится сигналом, в субтитрах звёздочки;
 * казино → споры на дошики, алкоголь → квас).
 */
export const FPS = 30;
const WORDS = (data as { words: Word[] }).words;
const VOICE_END = WORDS[WORDS.length - 1].end, TAIL = 1.6;
export const TUR2_FRAMES = Math.round((VOICE_END + TAIL) * FPS);
const W = wordAt(WORDS);
/* мат в субтитрах — со звёздочкой */
const MASK: [RegExp, string][] = [[/бляд/g, "бл*д"], [/Бляд/g, "Бл*д"], [/нахуй/g, "нах*й"], [/ебанут/g, "еб*нут"], [/хуенн/g, "х*енн"], [/Пиздец/g, "Пи*дец"], [/пиздец/g, "пи*дец"]];
const CW = WORDS.map((w) => ({ ...w, word: MASK.reduce((s, [re, to]) => s.replace(re, to), w.word) }));
const ACC: [string, number, "yellow" | "red"][] = [
  ["карабин.", 1, "red"], ["«Переправа».", 1, "yellow"], ["проигрывает.", 1, "red"], ["кваса.", 1, "yellow"], ["кустах.", 1, "yellow"],
  ["перила!»", 1, "red"], ["верёвки.", 1, "red"], ["капюшон.", 1, "yellow"], ["день.", 1, "red"], ["Понятно».", 1, "red"],
  ["жалобы.", 1, "yellow"], ["Пиши.", 1, "yellow"],
];
const ACCENTS = Object.fromEntries(ACC.map(([w, n, c]) => [idxIn(CW, w, n), c]).filter(([i]) => (i as number) >= 0)) as Record<number, "yellow" | "red">;

const tNever = W("никогда"), tCup = W("кубок"), tStage = W("этап"), tFive = W("пять"), tRope = W("верёвка"), tZero = W("ноль"),
  tEgor = W("егор"), tBet0 = W("спорит"), tLose0 = W("проигрывает"), tIlha = W("ильха"), tLover = W("любитель"), tKvass = W("кваса"), tThree = W("три"),
  tPink = W("розовый", 2), tSb = W("челик"), tJust = W("просто"), tRed = W("рыжий"), tStart = W("старт"), tFly = W("вылетает"), tThrough = W("через"),
  tBush = W("кустах"), tKv = W("квас"), tOther = W("иначе"), tRiver = W("река"), tFirst = W("сначала"), tPink3 = W("розовый", 3), tDa = W("да"),
  tJump = W("прыгает"), tWater = W("воду"), tWithC = W("карабином"), tNoRope = W("без"), tEgor2 = W("егор", 2), tBet = W("спорим"), tRed2 = W("рыжий", 2),
  tDive = W("ныряет"), tPull = W("вытаскивает"), tPink4 = W("розовый", 4), tSwam = W("охуенно"), tMinus = W("минус"), tThird = W("третий"),
  tEgor3 = W("егор", 3), tFrom = W("кустов"), tOut = W("выходит"), tMiss = W("пропустил"), tJudge2 = W("судья", 2), tWho = W("кто"),
  tSb3 = W("челик", 3), tIam = W("я", 2), tJudge3 = W("судья", 3), tFck = W("пиздец"), tClear = W("понятно"), tLast = W("последнем"), tDead = W("сдох"),
  tRed3 = W("рыжий", 3), tSixty = W("шестьдесят"), tNo = W("ни"), tSum = W("итог"), tTwo = W("два"), tMinus2 = W("минус", 2),
  tWet = W("мокрый"), tBut = W("но"), tBest = W("лучшая"), tChoose = W("кого"), tPinkC = W("розового"), tIlhaC = W("ильху"), tWrite = W("пиши");

type Scene = "hook" | "cup" | "five" | "egor" | "ilha" | "pink" | "sb" | "red" | "start" | "bush" | "river" | "rant" | "jump" | "bet" | "dive" | "swam"
  | "minus" | "back" | "cap" | "judge" | "climb" | "carry" | "score" | "team" | "choice";
const SCENES: [number, Scene][] = [
  [0, "hook"], [tCup - 0.15, "cup"], [tFive - 0.15, "five"], [tEgor - 0.15, "egor"], [tIlha - 0.15, "ilha"], [tPink - 0.15, "pink"], [tSb - 0.15, "sb"],
  [tRed - 0.4, "red"], [tStart - 0.15, "start"], [tThrough - 0.15, "bush"], [tRiver - 0.15, "river"], [tPink3 - 0.15, "rant"], [tJump - 0.15, "jump"],
  [tEgor2 - 0.15, "bet"], [tRed2 - 0.15, "dive"], [tPink4 - 0.15, "swam"], [tMinus - 0.15, "minus"], [tFrom - 0.4, "back"], [tJudge2 - 0.15, "cap"],
  [tJudge3 - 0.15, "judge"], [tLast - 0.4, "climb"], [tRed3 - 0.15, "carry"], [tSum - 0.15, "score"], [tBut - 0.15, "team"], [tChoose - 0.15, "choice"],
];
const sceneAt = (t: number) => {
  let cur: Scene = "hook", start = 0, end = VOICE_END + TAIL;
  for (let i = 0; i < SCENES.length; i++) if (t >= SCENES[i][0]) { cur = SCENES[i][1]; start = SCENES[i][0]; end = SCENES[i + 1]?.[0] ?? VOICE_END + TAIL; }
  return { s: cur, f: t - start, d: end - start };
};
/* бегущие счётчики: дошики Егора и штрафы */
const doshikAt = (t: number) => 3 - (t >= tLose0 ? 1 : 0) - (t >= tOther ? 1 : 0) - (t >= tMinus ? 1 : 0);
const fineAt = (t: number) => (t >= tJump + 0.3 ? 1 : 0) + (t >= tClear ? 1 : 0);

const WET: ToonLook = { ...T_PINK, hair: "#6E5034", hairShade: "#4A3420", tee: "#E07AA4" };
const SB_ = T_SBORNIK;

const DoshikIcon: React.FC<{ x: number; y: number; s?: number; gone?: boolean }> = ({ x, y, s = 1, gone }) => (
  <g transform={`translate(${x}, ${y}) scale(${s})`} opacity={gone ? 0.25 : 1}>
    <path d="M -16 -20 L 16 -20 L 12 14 L -12 14 Z" fill="#F4F4F4" stroke="#1E1418" strokeWidth={3} />
    <path d="M -15 -10 L 15 -10 L 13 4 L -13 4 Z" fill="#D42A2A" />
    <ellipse cx={0} cy={-20} rx={17} ry={5} fill="#F2C437" stroke="#1E1418" strokeWidth={3} />
    {gone && <path d="M -20 -26 L 20 18 M 20 -26 L -20 18" stroke="#E53935" strokeWidth={5} strokeLinecap="round" />}
  </g>
);
const Hud: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const dn = doshikAt(t), fn = fineAt(t);
  const hitD = [tLose0, tOther, tMinus].some((c) => t >= c && t < c + 0.5), hitF = [tJump + 0.3, tClear].some((c) => t >= c && t < c + 0.5);
  return (
    <div style={{ position: "absolute", left: 30, top: 150, background: "rgba(20,16,24,.82)", border: "4px solid #1E1418", borderRadius: 18, padding: "10px 16px", width: 300 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", transform: hitD ? `translateX(${Math.sin(frame * 2) * 6}px)` : undefined }}>
        <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 22, color: "#C9D2E0" }}>ДОШИКИ ЕГОРА</div>
        <svg width={120} height={44}>{[0, 1, 2].map((i) => <DoshikIcon key={i} x={20 + i * 40} y={24} gone={i >= dn} />)}</svg>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 4, transform: hitF ? `translateX(${Math.sin(frame * 2) * 6}px) scale(1.1)` : undefined }}>
        <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 22, color: "#C9D2E0" }}>ШТРАФЫ</div>
        <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: 36, color: fn ? "#E53935" : "#4AC86A" }}>{fn}</div>
      </div>
    </div>
  );
};
const Toast: React.FC<{ k: number; children: React.ReactNode }> = ({ k, children }) => k > 0 && k < 1 ? (
  <div style={{ position: "absolute", left: 360, top: 160, width: 540, background: "#E53935", border: "5px solid #1E1418", borderRadius: 16, padding: "10px 18px",
    fontFamily: "Inter Display", fontWeight: 900, fontSize: 34, color: "#FFFFFF", transform: `translateY(${(1 - sm(Math.min(1, k * 5))) * -120}px)`, opacity: k > 0.85 ? (1 - k) / 0.15 : 1 }}>{children}</div>
) : null;
const Drips: React.FC<{ x: number; y: number; s: number; frame: number }> = ({ x, y, s, frame }) => (
  <g>{Array.from({ length: 7 }, (_, i) => { const p = ((frame / 18 + i / 7) % 1); return <path key={i} transform={`translate(${x + (i - 3) * 34 * s}, ${y + p * 260 * s}) scale(${s})`} d="M 0 -14 Q 9 2 0 8 Q -9 2 0 -14 Z" fill="#BFE6FF" stroke="#1E1418" strokeWidth={2} opacity={1 - p} />; })}</g>
);
const BG: React.FC<{ c1: string; c2: string; frame: number }> = ({ c1, c2, frame }) => (<>
  <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 50% 40%, ${c1}, ${c2})` }} />
  <Lay>{Array.from({ length: 18 }, (_, i) => <path key={i} d={`M 540 760 L ${540 + Math.cos(i / 18 * Math.PI * 2 + frame / 60) * 1600} ${760 + Math.sin(i / 18 * Math.PI * 2 + frame / 60) * 1600} L ${540 + Math.cos((i + 0.5) / 18 * Math.PI * 2 + frame / 60) * 1600} ${760 + Math.sin((i + 0.5) / 18 * Math.PI * 2 + frame / 60) * 1600} Z`} fill="#FFFFFF" opacity={0.1} />)}</Lay>
</>);
const talkAt = (t: number, a: number, b: number, frame: number) => (t >= a && t < b ? 0.35 + 0.45 * Math.abs(Math.sin(frame / 2.4)) : 0);

export const Tur2: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const { s, f, d } = sceneAt(t);
  const k = Math.min(1, f / d);
  const cuts = [tNever - 0.1, tCup - 0.15, tStart - 0.15, tJump - 0.15, tDive, tMinus - 0.15, tFck, tDead, tSum - 0.15];
  const flash = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.12 ? 1 - (t - c) / 0.12 : 0), 0);
  const punch = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.35 ? 1 - (t - c) / 0.35 : 0), 0);
  const shake = punch * Math.sin(frame * 2.6) * 14;
  const run = (o: number, sp = 1, lean = 6): ToonPose => runPose(frame + o, sp, lean);
  const team = (o: number) => [[200, T_EGOR, 0], [380, T_ILHA, 6], [560, SB_, 3], [740, T_PINK, 9], [900, T_RED, 12]] as [number, ToonLook, number][];
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, 0)` }}>
        {s === "hook" && (<Cam s={1.05 + 0.12 * k} ox="50% 70%">
          <River frame={frame} rails={0} />
          <Lay>
            <Toon id="h-r" x={250} y={1640} s={0.75} look={T_RED} pose={STAND} expr={t >= tNever ? "shock" : "neutral"} rope frame={frame} lookX={1} />
            <Toon id="h-e" x={850} y={1660} s={0.7} look={T_EGOR} pose={STAND} expr={t >= tNever ? "panic" : "neutral"} frame={frame} lookX={-1} />
            <Toon id="h-p" x={560} y={1830 + Math.sin(frame / 3) * 4} s={1.35} look={T_PINK} pose={{ ...STAND, armR: { sh: 150, el: Math.sin(frame / 2) * 30 } }} expr="grin" propR="carabiner" frame={frame} blink={blink(frame)} lookX={0.5} />
          </Lay>
        </Cam>)}
        {s === "cup" && (<Cam s={1.0 + 0.12 * k} y={40 * k}><FlagAlley frame={frame} />
          <Lay>{[[300, T_EGOR, 0], [780, T_ILHA, 4], [420, SB_, 8], [660, T_PINK, 2], [540, T_RED, 6]].map(([x, lk, o], i) => (
            <Toon key={i} id={`c${i}`} x={x as number} y={1460 + i * 60} s={0.6 + i * 0.08} look={lk as ToonLook} pose={runPose(frame + (o as number), 0.7, 3)} expr={i === 3 ? "grin" : "smile"} rope={i === 4} frame={frame} />
          ))}</Lay>
        </Cam>)}
        {s === "five" && (<>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 45%, #5AB0F0 0%, #2A6AC8 70%)" }} />
          <Lay>
            {Array.from({ length: 16 }, (_, i) => <rect key={i} x={-200} y={-40 + i * 130} width={1500} height={50} fill="#FFFFFF" opacity={0.06} transform="rotate(-12 540 960)" />)}
            {team(0).map(([x, lk], i) => {
              const kk = ramp(t, tFive + i * 0.12, 0.3);
              return kk > 0 && <Toon key={i} id={`k${i}`} x={x - 10} y={1450 - (1 - kk) * 200} s={0.55} look={lk} pose={STAND} expr={t >= tZero ? (i === 3 ? "grin" : "panic") : "smile"} rope={i === 4 && t >= tRope} frame={frame} />;
            })}
          </Lay>
          <Title k={ramp(t, tFive, 0.25)} top={290} size={70}>5 ПАЦАНОВ</Title>
          <Title k={ramp(t, tRope, 0.25)} top={380} size={70} color="#F2C437">1 ВЕРЁВКА</Title>
          <Title k={ramp(t, tZero, 0.25)} top={470} size={62} color="#FF8A7A">0 ИНСТИНКТА<br />САМОСОХРАНЕНИЯ</Title>
        </>)}
        {s === "egor" && (<>
          <BG c1="#FF8A5A" c2="#C8301E" frame={frame} />
          <Lay>
            <Toon id="ie" x={540} y={1740} s={2.35} look={T_EGOR} pose={t >= tBet0 ? { ...STAND, armR: { sh: 120, el: 30 } } : STAND} expr={t >= tLose0 ? "tired" : t >= tBet0 ? "smug" : "neutral"}
              propR={t >= tBet0 && t < tLose0 + 0.2 ? "doshik" : "none"} frame={frame} blink={blink(frame)} />
            {t >= tLose0 && <g transform={`translate(${820 + (t - tLose0) * 300}, ${980 - (t - tLose0) * 500 + (t - tLose0) ** 2 * 900}) rotate(${(t - tLose0) * 400})`}><DoshikIcon x={0} y={0} s={3} /></g>}
          </Lay>
          <Intro k={ramp(t, tEgor - 0.1, 0.35)} name="ЕГОР" sub={t >= tBet0 ? "спорит на всё · проигрывает всё" : "чинит любую технику"} color="#D42A2A" />
        </>)}
        {s === "ilha" && (<>
          <BG c1="#8A8A9A" c2="#2A2A34" frame={frame} />
          <Lay>
            {t < tLover && Array.from({ length: 6 }, (_, i) => <path key={i} d={`M ${((frame * 26 + i * 230) % 1400) - 200} ${700 + i * 70} l -180 0`} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.6} />)}
            <Toon id="ii" x={540} y={1740} s={2.35} look={T_ILHA} pose={t >= tKvass ? { ...STAND, armR: { sh: 150, el: 20 } } : STAND} expr={t >= tKvass ? "grin" : t >= tLover ? "smug" : "smile"}
              propR={t >= tKvass ? "kvass" : "none"} frame={frame} blink={blink(frame, 1)} />
          </Lay>
          <Intro k={ramp(t, tIlha - 0.1, 0.35)} name="ИЛЬХА" sub="деревенский · быстрее лося" color="#2A2A34" />
          {t >= tThree && <Title k={ramp(t, tThree, 0.25)} top={520} size={84} color="#F2C437" rot={5}>3 Л КВАСА С УТРА</Title>}
        </>)}
        {s === "pink" && (<>
          <BG c1="#FFB8D0" c2="#C85A8A" frame={frame} />
          <Lay>
            <Toon id="ip" x={540 + Math.sin(frame / 1.5) * 8} y={1740} s={2.35} look={T_PINK} pose={{ ...STAND, armR: { sh: 160, el: Math.sin(frame / 2) * 40 }, armL: { sh: 60 + Math.sin(frame / 2.5) * 30, el: 40 } }} expr="grin"
              propR="carabiner" frame={frame} lookX={Math.sin(frame / 5)} />
          </Lay>
          <Intro k={ramp(t, tPink - 0.1, 0.35)} name="РОЗОВЫЙ" sub="резвый · опасный · отбитый" color="#D9609A" />
        </>)}
        {s === "sb" && (<>
          <BG c1="#F4F4F4" c2="#9AA2B8" frame={frame} />
          <Lay><Toon id="is" x={540} y={1740} s={2.35} look={SB_} pose={STAND} expr="neutral" frame={frame} blink={blink(frame, 2)} /></Lay>
          <Intro k={ramp(t, tSb - 0.1, 0.35)} name="ЧЕЛИК ИЗ СБОРНОЙ" sub={t >= tJust ? "просто челик из сборной" : "…"} color="#2346B8" />
        </>)}
        {s === "red" && (<>
          <BG c1="#FF7A6A" c2="#9A1A1A" frame={frame} />
          <Lay><Toon id="ir" x={540} y={1740} s={2.35} look={T_RED} pose={{ ...STAND, armL: { sh: 150, el: 120 }, armR: { sh: 150, el: 120 } }} expr="smile" rope frame={frame} blink={blink(frame, 3)} /></Lay>
          <Intro k={ramp(t, tRed - 0.1, 0.35)} name="РЫЖИЙ" sub="спортивная машина · тащит всех" color="#D42A2A" />
        </>)}
        {s === "start" && (() => {
          const out = sm(ramp(t, tFly - 0.1, 1.0));
          return (<Cam s={1.0 + 0.06 * k}><StartArch frame={frame} flash={t < tStart + 0.2 ? 0.6 * (1 - (t - tStart) / 0.2) : 0} />
            <Lay>
              {[[220, T_EGOR], [400, SB_], [700, T_PINK], [880, T_RED]].map(([x, lk], i) => (
                <Toon key={i} id={`st${i}`} x={x as number} y={1700} s={0.85} look={lk as ToonLook} pose={STAND} expr={t >= tFly ? "shock" : "neutral"} rope={i === 3} frame={frame} lookY={-0.5} />
              ))}
              <Toon id="st-i" x={550} y={1800 - out * 420} s={1.1 - out * 0.6} look={T_ILHA} pose={t >= tFly - 0.1 ? run(0, 1.5, 10) : STAND} expr="smug" frame={frame} />
              {t >= tFly && Array.from({ length: 5 }, (_, i) => <path key={i} d={`M ${520 + (i - 2) * 30} ${1800 - out * 300 + 40} l 0 ${120 + i * 20}`} stroke="#FFFFFF" strokeWidth={6} opacity={0.6} strokeLinecap="round" />)}
            </Lay>
            <Title k={ramp(t, tFly, 0.25)} top={300} size={76} color="#F2C437">ИЛЬХА — ПЕРВЫЙ!</Title>
          </Cam>);
        })()}
        {s === "bush" && (() => {
          const dive = sm(ramp(t, tBush - 0.4, 0.5));
          return (<Cam s={1.0 + 0.1 * k}>
            <Forest id="bu" frame={frame} />
            <Lay>
              {dive < 1 && <Toon id="bu-i" x={300 + 380 * dive} y={1720 - 160 * dive} s={1.0 - 0.3 * dive} look={T_ILHA} pose={dive > 0 ? { ...run(0, 1.5), lean: 40 * dive } : run(0, 1.4)} expr={t >= tBush - 0.6 ? "panic" : "smug"} frame={frame} sweat={t >= tBush - 0.6} />}
              <Bush x={700} y={1640} s={1.3} shake={t >= tBush ? 1 : 0} frame={frame} />
            </Lay>
            <Title k={ramp(t, tThrough, 0.25)} top={300} size={64} color="#FFFFFF">100 М СПУСТЯ…</Title>
            {t >= tKv && <Title k={ramp(t, tKv, 0.25)} top={420} size={78} color="#F2C437" rot={4}>КВАС РЕШИЛ ИНАЧЕ</Title>}
            <Toast k={ramp(t, tOther, 1.4)}>−1 ДОШИК: Егор спорил, что Ильха добежит</Toast>
          </Cam>);
        })()}
        {s === "river" && (<Cam s={1.0 + 0.08 * k} ox="50% 70%">
          <River frame={frame} rails={0} />
          <Lay>
            {[[200, T_EGOR], [360, T_PINK], [520, SB_], [680, T_RED]].map(([x, lk], i) => (
              <Toon key={i} id={`rv${i}`} x={x as number} y={1720} s={0.72} look={lk as ToonLook} pose={STAND} expr={i === 1 ? "smug" : "neutral"} rope={i === 3} frame={frame} lookX={1} />
            ))}
            <Toon id="rv-j" x={880} y={1780} s={0.95} look={T_JUDGE} pose={{ ...STAND, armR: { sh: 120, el: 20 } }} expr="angry" propR="finger" talk={talkAt(t, tFirst, tPink3 - 0.3, frame)} frame={frame} lookX={-1} />
          </Lay>
          <Title k={ramp(t, tRiver, 0.25)} top={300} size={92} color="#FFFFFF">РЕКА</Title>
          <Bubble k={ramp(t, tFirst, 0.3)} x={120} y={420} w={640} tail="r">«Сначала навесьте <span style={{ color: "#E8762A" }}>перила</span>»</Bubble>
        </Cam>)}
        {s === "rant" && (<>
          <River frame={frame} />
          <Lay><Toon id="ra" x={540} y={1760} s={2.3} look={T_PINK} pose={{ ...STAND, armR: { sh: 160, el: -20 + Math.sin(frame / 2) * 30 }, armL: { sh: 100, el: 60 } }} expr={t >= tDa ? "grin" : "smug"}
            propR="carabiner" talk={talkAt(t, tDa, tJump - 0.3, frame)} frame={frame} /></Lay>
          <Bubble k={ramp(t, tDa, 0.3)} x={80} y={360} w={700}>«Да <span style={{ color: "#E53935" }}>нах*й</span> эти перила!»</Bubble>
        </>)}
        {s === "jump" && (() => {
          const jk = sm(ramp(t, tJump - 0.1, 0.6)), inW = t >= tWater - 0.05;
          const px = 300 + 260 * jk, py = inW ? 1250 + Math.sin(frame / 4) * 10 : 1720 - Math.sin(jk * Math.PI) * 620 - jk * 300;
          return (<Cam s={1.0 + 0.06 * k} ox="50% 70%">
            <River frame={frame} />
            <Lay>
              {[[160, T_EGOR], [320, SB_], [820, T_RED]].map(([x, lk], i) => (
                <Toon key={i} id={`jp${i}`} x={x as number} y={1730} s={0.72} look={lk as ToonLook} pose={STAND} expr="shock" rope={i === 2} frame={frame} lookX={0.4} lookY={-0.5} />
              ))}
              <Toon id="jp-p" x={px} y={py} s={0.85} look={inW ? WET : T_PINK} pose={inW ? { ...STAND, armR: { sh: 160, el: Math.sin(frame / 2) * 40 }, armL: { sh: 150, el: -Math.sin(frame / 2) * 40 } } : { ...STAND, lean: 30 * jk, armR: { sh: 170, el: 0 }, armL: { sh: 170, el: 0 }, legL: { hip: 20, knee: 40 }, legR: { hip: -10, knee: 60 } }}
                expr={inW ? "grin" : "grin"} propR="carabiner" frame={frame} />
              {inW && <WaterOver y={1070} frame={frame} />}
              <Splash x={px} y={1070} k={ramp(t, tWater - 0.05, 0.8)} />
            </Lay>
            {t >= tWithC && <Title k={ramp(t, tWithC, 0.25)} top={300} size={70} color="#4AC86A">С КАРАБИНОМ ✓</Title>}
            {t >= tNoRope && <Title k={ramp(t, tNoRope, 0.25)} top={400} size={70} color="#E53935">БЕЗ ВЕРЁВКИ ✕</Title>}
          </Cam>);
        })()}
        {s === "bet" && (<>
          <River frame={frame} />
          <div style={{ position: "absolute", inset: 0, background: "rgba(255,200,60,.18)" }} />
          <Lay><Toon id="bt" x={540} y={1760} s={2.3} look={T_EGOR} pose={{ ...STAND, armR: { sh: 120, el: 30 } }} expr="smug" propR="doshik" talk={talkAt(t, tBet, tRed2 - 0.3, frame)} frame={frame} lookX={0.6} /></Lay>
          <Bubble k={ramp(t, tBet, 0.3)} x={80} y={360} w={720}>«Спорим на <span style={{ color: "#D42A2A" }}>дошик</span> — не выплывет?»</Bubble>
        </>)}
        {s === "dive" && (() => {
          const dk = sm(ramp(t, tDive - 0.5, 0.6)), pk = sm(ramp(t, tPull, 1.1));
          const rIn = t >= tDive;
          const rx = rIn ? 470 + 80 * pk : 200 + 270 * dk, ry = rIn ? 1250 + 470 * pk : 1720 - Math.sin(dk * Math.PI) * 520 - dk * 470;
          const px = 600 + 40 * pk, py = 1250 + 480 * pk + (pk < 0.05 ? Math.sin(frame / 3) * 14 : 0);
          const wet = pk < 0.45;
          return (<Cam s={1.0 + 0.05 * k} ox="50% 70%">
            <River frame={frame} />
            <Lay>
              <Toon id="dv-e" x={140} y={1760} s={0.7} look={T_EGOR} pose={{ ...STAND, armR: { sh: 120, el: 30 } }} expr="smug" propR="doshik" frame={frame} lookX={1} />
              <Toon id="dv-p" x={px} y={py} s={0.85} look={WET} pose={{ ...STAND, armR: { sh: 160, el: Math.sin(frame / 2) * 40 }, armL: { sh: 150, el: -Math.sin(frame / 2) * 40 } }} expr={pk > 0.5 ? "grin" : "panic"} frame={frame} />
              {rIn && <Toon id="dv-r" x={rx} y={ry} s={0.85} look={T_RED} pose={rIn ? { ...STAND, armR: { sh: 150, el: 30 } } : { ...STAND, lean: 50 * dk, armR: { sh: 175, el: 0 }, armL: { sh: 175, el: 0 } }} expr="angry" frame={frame} lookX={1} />}

              {wet && <WaterOver y={1070} frame={frame} />}
              {!rIn && <Toon id="dv-r" x={rx} y={ry} s={0.85} look={T_RED} pose={rIn ? { ...STAND, armR: { sh: 150, el: 30 } } : { ...STAND, lean: 50 * dk, armR: { sh: 175, el: 0 }, armL: { sh: 175, el: 0 } }} expr="angry" frame={frame} lookX={1} />}
              <Splash x={470} y={1070} k={ramp(t, tDive, 0.8)} />
            </Lay>
            {t >= tPull && <Title k={ramp(t, tPull, 0.25)} top={300} size={70} color="#F2C437">ЗА КАПЮШОН</Title>}
          </Cam>);
        })()}
        {s === "swam" && (<>
          <River frame={frame} />
          <Lay>
            <Toon id="sw" x={540} y={1760} s={2.3} look={WET} pose={{ ...STAND, armR: { sh: 150, el: 40 }, armL: { sh: 150, el: 40 } }} expr="grin" talk={talkAt(t, tSwam, tMinus - 0.3, frame)} frame={frame} />
            <Drips x={540} y={900} s={1.5} frame={frame} />
          </Lay>
          <Bubble k={ramp(t, tSwam, 0.3)} x={80} y={360} w={700}>«<span style={{ color: "#E53935" }}>Ох*енно</span> поплавал!»</Bubble>
        </>)}
        {s === "minus" && (<>
          <BG c1="#6A6A7A" c2="#1E1E2A" frame={frame} />
          <Lay>
            <Toon id="mn" x={540} y={1760} s={2.3} look={T_EGOR} pose={t >= tEgor3 ? { ...STAND, armR: { sh: 40, el: 120 }, head: 10 } : { ...STAND, armR: { sh: 120, el: 30 } }} expr={t >= tEgor3 ? "angry" : "tired"}
              talk={talkAt(t, tEgor3 + 0.4, tFrom - 0.5, frame)} frame={frame} />
            {t < tMinus + 1.2 && <g transform={`translate(${800 + (t - tMinus) * 500}, ${1000 - (t - tMinus) * 700 + (t - tMinus) ** 2 * 600}) rotate(${(t - tMinus) * 500})`}><DoshikIcon x={0} y={0} s={3.2} /></g>}
          </Lay>
          <Title k={ramp(t, tMinus, 0.25)} top={420} size={96} color="#E53935">−1 ДОШИК</Title>
          {t >= tThird && <Title k={ramp(t, tThird, 0.25)} top={540} size={60} color="#FFFFFF">ТРЕТИЙ ЗА ДЕНЬ</Title>}
          {t >= tEgor3 + 0.4 && <Bubble k={ramp(t, tEgor3 + 0.4, 0.3)} x={160} y={650} w={560}>«Да <span style={{ color: "#E53935" }}>бл*дь</span>…»</Bubble>}
        </>)}
        {s === "back" && (() => {
          const ok = sm(ramp(t, tOut - 0.1, 0.7));
          return (<Cam s={1.0 + 0.08 * k}>
            <Forest id="bk" frame={frame} path={false} />
            <Lay>
              {[[180, T_RED], [330, WET], [880, T_EGOR]].map(([x, lk], i) => (
                <Toon key={i} id={`bk${i}`} x={x as number} y={1760} s={0.8} look={lk as ToonLook} pose={STAND} expr={t >= tMiss ? "tired" : "neutral"} rope={i === 0} frame={frame} lookX={i === 2 ? -1 : 1} />
              ))}
              {ok > 0 && <Toon id="bk-i" x={620} y={1720 - 120 * (1 - ok)} s={1.15} look={T_ILHA} pose={{ ...STAND, armR: { sh: 40, el: 30 } }} expr="smile" talk={talkAt(t, tMiss - 0.5, tJudge2 - 0.3, frame)} frame={frame} lookX={-0.5} />}
              <Bush x={620} y={1830} s={1.2} shake={t < tOut + 0.5 ? 1 : 0} frame={frame} />
            </Lay>
            <Bubble k={ramp(t, tMiss - 0.5, 0.3)} x={150} y={420} w={640} tail="r">«Я чё-то пропустил?»</Bubble>
          </Cam>);
        })()}
        {s === "cap" && (<Cam s={1.0 + 0.05 * k}>
          <River frame={frame} />
          <Lay>
            <Toon id="cp-j" x={260} y={1820} s={1.45} look={T_JUDGE} pose={{ ...STAND, armR: { sh: 70, el: 40 } }} expr="angry" talk={talkAt(t, tWho, tSb3 - 0.2, frame)} frame={frame} lookX={1} />
            <Toon id="cp-s" x={800} y={1820} s={1.45} look={SB_} pose={STAND} expr="neutral" talk={talkAt(t, tIam, tJudge3 - 0.2, frame)} frame={frame} lookX={-1} blink={blink(frame, 4)} />
          </Lay>
          <Bubble k={ramp(t, tWho, 0.3)} x={60} y={330} w={460}>«Кто капитан?»</Bubble>
          {t >= tIam && <Bubble k={ramp(t, tIam, 0.3)} x={420} y={560} w={480} tail="r">«Я из сборной»</Bubble>}
        </Cam>)}
        {s === "judge" && (<>
          <River frame={frame} />
          <Lay><Toon id="jd" x={540} y={1760} s={2.3} look={T_JUDGE} pose={t >= tFck ? { ...STAND, armR: { sh: 150, el: 150 } } : STAND} expr={t >= tFck ? "tired" : "neutral"}
            talk={talkAt(t, tFck, tLast - 0.4, frame)} frame={frame} /></Lay>
          <Bubble k={ramp(t, tFck, 0.3)} x={80} y={360} w={700}>«<span style={{ color: "#E53935" }}>Пи*дец.</span> Понятно»</Bubble>
          {t >= tClear && <Title k={ramp(t, tClear, 0.25)} top={620} size={84} color="#E53935" rot={6}>ШТРАФ +1</Title>}
        </>)}
        {s === "climb" && (() => {
          const fall = sm(ramp(t, tDead - 0.1, 0.4));
          return (<Cam s={1.0 + 0.08 * k} ox="30% 80%">
            <Hill frame={frame} />
            <Lay>
              {[[T_RED, 760, 1260], [SB_, 640, 1350], [T_ILHA, 520, 1430], [T_PINK, 400, 1510]].map(([lk, x, y], i) => (
                <Toon key={i} id={`cl${i}`} x={x as number} y={y as number} s={0.7} look={lk as ToonLook} pose={run(i * 5, 0.6, 14)} expr={i === 0 ? "smile" : "tired"} rope={i === 0} frame={frame} />
              ))}
              <g transform={`rotate(${80 * fall}, 230, 1790)`}>
                <Toon id="cl-e" x={230} y={1790} s={1.0} look={T_EGOR} pose={fall > 0 ? { ...STAND, armL: { sh: 120, el: 20 }, armR: { sh: 120, el: 20 } } : run(0, 0.4, 24)} expr={fall > 0 ? "tired" : "tired"} sweat frame={frame}
                  talk={talkAt(t, tDead + 0.7, tRed3 - 0.3, frame)} />
              </g>
            </Lay>
            {t >= tDead + 0.7 && <Bubble k={ramp(t, tDead + 0.7, 0.3)} x={140} y={360} w={660}>«Всё, я <span style={{ color: "#E53935" }}>нах*й</span> умер»</Bubble>}
            {t >= tDead && <Title k={ramp(t, tDead, 0.2)} top={640} size={72} color="#E53935" rot={-8}>ЕГОР: 0%</Title>}
          </Cam>);
        })()}
        {s === "carry" && (() => {
          const p = Math.min(1, f / d);
          const x = 260 + 420 * p, y = 1760 - 270 * p;
          return (<Cam s={1.0 + 0.05 * k} ox={`${30 + 30 * p}% 70%`}>
            <Hill frame={frame} />
            <Lay>
              <g transform={`rotate(14, ${x + 40}, ${y - 300})`}>
                <Toon id="ca-e" x={x + 70} y={y - 190} s={0.95} look={T_EGOR} pose={{ ...STAND, armL: { sh: 70, el: 60 }, armR: { sh: 70, el: 60 } }} expr="tired" frame={frame} blink={1} />
              </g>
              <Toon id="ca-r" x={x} y={y} s={0.95} look={T_RED} pose={run(0, 0.5, 18)} expr="smile" frame={frame} />
            </Lay>
            {t >= tSixty && <Title k={ramp(t, tSixty, 0.25)} top={300} size={88} color="#F2C437">60 КГ</Title>}
            {t >= tNo && <Title k={ramp(t, tNo, 0.25)} top={410} size={66} color="#FFFFFF">0 ЖАЛОБ</Title>}
          </Cam>);
        })()}
        {s === "score" && (<>
          <div style={{ position: "absolute", inset: 0, background: "#141018" }} />
          <div style={{ position: "absolute", left: 90, right: 150, top: 300, background: "#0A0A0E", border: "8px solid #3A3640", borderRadius: 20, padding: 30, fontFamily: "JetBrains Mono", fontWeight: 700, color: "#F2C437" }}>
            <div style={{ fontSize: 36, color: "#C9D2E0", marginBottom: 18 }}>ЭТАП «ПЕРЕПРАВА» · ИТОГ</div>
            {[["ШТРАФЫ", "2", tTwo], ["ДОШИКИ", "−3", tMinus2], ["РОЗОВЫЙ", "МОКРЫЙ", tWet]].map(([n, v, ts], i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 50, padding: "8px 0", color: "#E53935", opacity: t >= (ts as number) ? 1 : 0.15,
                transform: t >= (ts as number) && t < (ts as number) + 0.4 ? `translateX(${Math.sin(frame * 3) * 10}px)` : undefined }}><span style={{ color: "#F2C437" }}>{n}</span><span>{t >= (ts as number) ? v : "…"}</span></div>
            ))}
          </div>
          <Lay>
            {team(0).map(([x, lk], i) => (
              <Toon key={i} id={`sc${i}`} x={x - 10} y={1980} s={0.95} look={i === 3 ? WET : lk} pose={{ ...STAND, head: 8 }} expr={i === 3 ? "grin" : "tired"} frame={frame} rope={i === 4} />
            ))}
            {t >= tWet && <Drips x={720} y={1350} s={1} frame={frame} />}
          </Lay>
        </>)}
        {s === "team" && (<Cam s={1.0 + 0.1 * k} ox="50% 60%">
          <Hill frame={frame} dusk={1} />
          <Lay>
            {[[T_EGOR, 330, 1600], [T_ILHA, 470, 1560], [WET, 760, 1580], [SB_, 880, 1520]].map(([lk, x, y], i) => (
              <Toon key={i} id={`tm${i}`} x={x as number} y={y as number} s={0.8} look={lk as ToonLook} pose={{ ...STAND, armR: { sh: 150 + Math.sin(frame / 4 + i) * 15, el: 20 } }} expr="grin" frame={frame} />
            ))}
            <Toon id="tm-r" x={600} y={1800} s={1.3} look={T_RED} pose={{ ...STAND, armL: { sh: 110, el: 10 }, armR: { sh: 110, el: 10 } }} expr="smile" talk={talkAt(t, tBest, tChoose - 0.3, frame)} frame={frame} />
          </Lay>
          {t >= tBest && <Bubble k={ramp(t, tBest, 0.3)} x={80} y={340} w={720}>«Лучшая, <span style={{ color: "#E53935" }}>бл*дь</span>, команда»</Bubble>}
        </Cam>)}
        {s === "choice" && (<>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, #D9609A 0 50%, #2A2A34 50% 100%)" }} />
          <Lay>
            <Toon id="ch-p" x={270} y={1500} s={1.05} look={T_PINK} pose={{ ...STAND, armR: { sh: 160, el: Math.sin(frame / 2) * 30 } }} expr="grin" propR="carabiner" frame={frame} />
            <Toon id="ch-i" x={790} y={1500} s={1.05} look={T_ILHA} pose={{ ...STAND, armL: { sh: 150, el: 20 } }} expr="smug" propL="kvass" frame={frame} />
            <circle cx={540} cy={1000} r={80} fill="#FFFFFF" stroke="#1E1418" strokeWidth={8} />
            <text x={540} y={1028} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={70} fill="#1E1418">ИЛИ</text>
          </Lay>
          <div style={{ position: "absolute", left: 30, width: 460, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 58, color: "#FFFFFF", WebkitTextStroke: "2px #1E1418",
            opacity: ramp(t, tPinkC, 0.3), lineHeight: 1.05 }}>РОЗОВЫЙ<br />С КАРАБИНОМ</div>
          <div style={{ position: "absolute", right: 150, width: 420, top: 330, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: 58, color: "#FFFFFF", WebkitTextStroke: "2px #1E1418",
            opacity: ramp(t, tIlhaC, 0.3), lineHeight: 1.05 }}>ИЛЬХА<br />ПОСЛЕ КВАСА</div>
          {t >= tWrite && <Title k={ramp(t, tWrite, 0.25)} top={560} size={64} color="#F2C437">ПИШИ В КОММЕНТАРИЯХ ↓</Title>}
        </>)}
      </AbsoluteFill>

      {s === "hook" && (
        <div style={{ position: "absolute", left: 40, right: 150, top: 290, fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1.0, textAlign: "center",
          transform: `scale(${1 + 0.2 * punch}) rotate(-3deg)`, WebkitTextStroke: "3px #1E1418", textShadow: "0 7px 0 #1E1418" }}>
          <div style={{ fontSize: 62, color: "#FFFFFF" }}>ЕСЛИ В КОМАНДЕ<br />ЕСТЬ <span style={{ color: "#FF8AC0" }}>РОЗОВЫЙ</span> —</div>
          {t >= tNever && <div style={{ fontSize: 86, color: "#FF4A3A", marginTop: 14 }}>НЕ ДАВАЙ ЕМУ<br />КАРАБИН</div>}
        </div>
      )}
      {s === "cup" && (
        <div style={{ position: "absolute", left: 40, right: 150, top: 290, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, WebkitTextStroke: "3px #1E1418", textShadow: "0 7px 0 #1E1418" }}>
          <div style={{ fontSize: 92, color: "#F2C437", transform: `scale(${0.6 + 0.4 * ramp(t, tCup, 0.3)})` }}>КУБОК<br />КОНДРАТЬЕВА</div>
          {t >= tStage && <div style={{ display: "inline-block", marginTop: 20, background: "#2A78B8", border: "6px solid #1E1418", borderRadius: 16, padding: "6px 26px", fontSize: 58, color: "#FFFFFF",
            transform: `scale(${0.6 + 0.4 * ramp(t, tStage, 0.25)}) rotate(-3deg)` }}>ЭТАП «ПЕРЕПРАВА»</div>}
        </div>
      )}
      {!["hook", "cup", "egor", "ilha", "pink", "sb", "red", "choice", "score"].includes(s) && <Hud t={t} frame={frame} />}
      <div style={{ position: "absolute", inset: 0, background: "#FFFFFF", opacity: 0.7 * flash, pointerEvents: "none" }} />
      <Karaoke words={CW} accents={ACCENTS} pendingColor="#FFF4C2" />
      {withAudio && <Audio src={staticFile("audio/tur2_mix.wav")} />}
    </AbsoluteFill>
  );
};
