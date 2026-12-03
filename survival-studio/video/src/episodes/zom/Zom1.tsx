import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/zom1.words.json";
import { Grain } from "../../ui/Grain";
import { useFonts } from "../../useFonts";
import { SRYV } from "../../style/palette";
import { AnimeChar, A_ARTUR, A_ME, A_MISHA, NameCard } from "../../rig/Anime";
import { TowerHUD } from "../../scenes/Zom";
import { Embers, Flicker, Vignette } from "../../scenes/Zom3d";
import { ArmClose, Bathroom, BurningCity, Elevator, Room, ShaftUp, Stairwell, TowerOutside, Well } from "../../scenes/ZomAnime";
import { idxIn, merge, ramp, sm, Stamp, wordAt } from "../svet/shared";

/*
 * «30 этаж». Серия 1 «Лифт» — v3: аниме-стиль (LESSONS Б33): рисованные фоны + аниме-персонажи (rig/Anime).
 */
export const FPS = 30;
const WORDS = (data as { words: Word[] }).words;
const VOICE_END = WORDS[WORDS.length - 1].end, TAIL = 1.6;
export const ZOM1_FRAMES = Math.round((VOICE_END + TAIL) * FPS);
const W = wordAt(WORDS);
const CW = (() => {
  const out = WORDS.map((w) => ({ ...w }));
  merge(out, "двадцать", 2, "29-го —"); merge(out, "двадцать", 2, "28-м."); merge(out, "тридцать", 2, "39.");
  return out;
})();
const ACC: [string, number, "yellow" | "red"][] = [
  ["лифту.", 1, "red"], ["дому.", 1, "red"], ["ошибку.", 1, "red"], ["стекло.", 1, "yellow"], ["толпа.", 1, "yellow"], ["месяц.", 1, "yellow"],
  ["вниз.", 1, "red"], ["внутри.", 1, "red"], ["проблема.", 1, "red"], ["зубов.", 1, "red"], ["молчит.", 1, "red"],
];
const ACCENTS = Object.fromEntries(ACC.map(([w, n, c]) => [idxIn(CW, w, n), c]).filter(([i]) => (i as number) >= 0)) as Record<number, "yellow" | "red">;

const tNo = W("не"), tLight = W("свет"), tOff = W("вырубят"), tScream = W("крик"), tSafe = W("сами"), tMistake = W("ошибку."), tUs = W("нас"),
  tStuck = W("застрянешь"), tMe = W("я,"), tMisha = W("миша"), tArtur = W("артур."), tBand = W("перебинтована."), tR1 = W("правило"), tTwo = W("два"), t300 = W("триста"),
  tR2 = W("второе."), tFill = W("набираем"), t200 = W("двести"), tR3 = W("третье."), tTen = W("десять"), tR4 = W("четвёртое."), tBelow = W("внизу"), tInside = W("внутри."),
  tPaper = W("бумаге"), tFort = W("крепость."), tProblem = W("была"), tNight = W("ночью", 2), tUnwrap = W("разматывает"), tTeeth = W("следы"),
  tForehead = W("лоб"), tStare = W("он"), tChoice = W("что"), tA = W("запер"), tB = W("или"), tWrite = W("пиши."), tNext = W("следующая");

type Scene = "cold" | "shaft" | "safe" | "chars" | "band" | "r1" | "r2" | "r3" | "r4" | "fort" | "problem" | "bite" | "fever" | "stare" | "choice";
const SCENES: [number, Scene][] = [
  [0, "cold"], [tLight - 0.1, "shaft"], [tSafe - 0.1, "safe"], [tUs - 0.1, "chars"], [tBand - 0.2, "band"], [tR1 - 0.1, "r1"], [tR2 - 0.1, "r2"],
  [tR3 - 0.1, "r3"], [tR4 - 0.1, "r4"], [tPaper - 0.2, "fort"], [tProblem - 0.1, "problem"], [tNight - 0.1, "bite"], [tForehead - 0.1, "fever"],
  [tStare - 0.1, "stare"], [tChoice - 0.1, "choice"],
];
const sceneAt = (t: number) => { let cur: Scene = "cold", start = 0, end = VOICE_END + TAIL;
  for (let i = 0; i < SCENES.length; i++) if (t >= SCENES[i][0]) { cur = SCENES[i][1]; start = SCENES[i][0]; end = SCENES[i + 1]?.[0] ?? VOICE_END + TAIL; }
  return { s: cur, f: t - start, d: end - start }; };
const waveAt = (t: number) => interpolate(t, [tLight, tSafe, tInside, tInside + 1, VOICE_END + TAIL], [3, 5, 5, 6, 6.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/* Аниме-кадр с персонажами поверх фона */
const Chars: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>{children}</svg>
);
const blinkAt = (frame: number, seed = 0) => ((frame + seed * 37) % 97 < 4 ? 1 : 0);

export const Zom1: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const { s, f, d } = sceneAt(t);
  const k = f / d;
  const cuts = [0, tNo - 0.1, tLight - 0.1, tTwo - 0.1];
  const flash = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.1 ? 1 - (t - c) / 0.1 : 0), 0);
  const punch = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.35 ? 1 - (t - c) / 0.35 : 0), 0);
  const shake = s === "cold" ? Math.sin(frame * 2.7) * 9 : s === "shaft" && t >= tScream ? Math.sin(frame * 3) * 6 : s === "r1" && t >= tTwo && t < tTwo + 0.5 ? Math.sin(frame * 3) * 14 : 0;
  const dip = Math.max(0, 1 - f / 0.15) * (s === "cold" ? 0 : 0.85);
  const bob = Math.sin(frame / 22) * 5;
  const who = t < tMe - 0.2 ? "all" : t < tMisha - 0.2 ? "me" : t < tArtur - 0.4 ? "misha" : "artur";
  return (
    <AbsoluteFill style={{ backgroundColor: "#05060A", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, 0)` }}>
        {s === "cold" && (<div style={{ position: "absolute", inset: 0, transform: `scale(${1.0 + 0.25 * sm(Math.min(1, t / tLight))})` }}>
          <Elevator frame={frame} gap={0.2 + 0.6 * sm(ramp(t, 0.2, 1.4))} hands={ramp(t, tNo - 0.3, 1.0)} red={t >= tNo ? 1 : 0.3} /><Flicker frame={frame} amount={0.5} />
        </div>)}
        {s === "shaft" && t < tStuck - 0.1 && (<>
          <Elevator frame={frame} gap={0.8} hands={1} red={1} />
          {t >= tOff && <Flicker frame={frame} amount={0.85} />}
        </>)}
        {s === "shaft" && t >= tStuck - 0.1 && t < tScream - 0.6 && (<>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 20%, #4A0E12 0%, #120406 60%, #050203 100%)" }} />
          <Chars><AnimeChar id="mesh" x={540} y={880 + bob} s={2.3} look={A_ME} expr="fear" sweat lookY={-1} rim="#FF3B30" light={1} blink={blinkAt(frame)} /></Chars>
          <div style={{ position: "absolute", inset: 0, background: "#FF1A10", opacity: 0.12 + 0.08 * Math.sin(frame / 6), mixBlendMode: "multiply" }} />
        </>)}
        {s === "shaft" && t >= tScream - 0.6 && <div style={{ position: "absolute", inset: 0, transform: `scale(${1 + 0.2 * sm(ramp(t, tScream - 0.6, 2))})` }}><ShaftUp frame={frame} dark={0.3} scream={ramp(t, tScream, 0.3)} /></div>}
        {s === "safe" && (<div style={{ position: "absolute", inset: 0, transform: `scale(${1.05 + 0.12 * sm(k)}) translateY(${-30 * k}px)` }}>
          <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}><BurningCity id="safe" frame={frame} horizon={1150} /></svg>
          <Embers frame={frame} n={50} />
        </div>)}
        {s === "chars" && (<>
          <Room id="rm" frame={frame} />
          {who === "all" && (<div style={{ position: "absolute", inset: 0, transform: `scale(${1 + 0.05 * k})` }}><Chars>
            <AnimeChar id="ca" x={810} y={1230 + bob} s={1.15} look={A_ARTUR} expr="smile" light={-1} bandage lookX={-0.6} blink={blinkAt(frame, 2)} />
            <AnimeChar id="cm" x={540} y={1440} s={1.0} look={A_MISHA} expr="neutral" light={1} lookX={0.3} blink={blinkAt(frame, 1)} />
            <AnimeChar id="ce" x={270} y={1300 - bob} s={1.15} look={A_ME} expr="determined" light={1} lookX={0.4} blink={blinkAt(frame)} />
          </Chars></div>)}
          {who !== "all" && (<div style={{ position: "absolute", inset: 0, transform: `scale(${1.04 + 0.04 * sm(ramp(t, who === "me" ? tMe : who === "misha" ? tMisha : tArtur, 1.5))})` }}>
            <div style={{ position: "absolute", inset: 0, background: "rgba(5,3,10,.35)" }} />
            <Chars>
              {who === "me" && <AnimeChar id="z1" x={540} y={900 + bob} s={2.3} look={A_ME} expr="determined" light={1} blink={blinkAt(frame)} />}
              {who === "misha" && <AnimeChar id="z2" x={540} y={950 + bob} s={2.5} look={A_MISHA} expr="neutral" light={1} lookX={-0.3} blink={blinkAt(frame, 1)} />}
              {who === "artur" && <AnimeChar id="z3" x={540} y={880 + bob} s={2.2} look={A_ARTUR} expr="smile" light={-1} bandage lookX={0.2} blink={blinkAt(frame, 2)} />}
              {who === "me" && <NameCard k={ramp(t, tMe - 0.1, 0.35)} name="Я" sub="17 лет · старший брат" color="#2E6FD8" y={300} />}
              {who === "misha" && <NameCard k={ramp(t, tMisha - 0.1, 0.35)} name="МИША" sub="8 лет · младший брат" color="#D9534F" y={300} side={-1} />}
              {who === "artur" && <NameCard k={ramp(t, tArtur - 0.4, 0.35)} name="АРТУР" sub="сосед с 29-го" color="#5B6B4A" y={300} />}
            </Chars>
          </div>)}
        </>)}
        {s === "band" && <div style={{ position: "absolute", inset: 0, transform: `scale(${1.0 + 0.15 * sm(k)})` }}><ArmClose frame={frame} unwrap={0} bite={0} /></div>}
        {s === "r1" && <div style={{ position: "absolute", inset: 0, transform: `scale(${1.02 + 0.06 * k})` }}><Stairwell frame={frame} wardrobes={sm(ramp(t, tTwo - 0.6, t300 - tTwo + 0.6))} shake={t >= t300 && t < t300 + 0.4 ? 1 : 0} /></div>}
        {s === "r2" && <div style={{ position: "absolute", inset: 0, transform: `scale(${1.02 + 0.08 * k})` }}><Bathroom frame={frame} level={0.08 + 0.9 * sm(ramp(t, tFill - 0.3, tR3 - tFill))} /></div>}
        {s === "r3" && <div style={{ position: "absolute", inset: 0, transform: `scale(${1 + 0.35 * sm(k)})` }}><Well frame={frame} rings={ramp(t, tR3 + 1.5, 0.5)} floors={Math.round(10 * ramp(t, tTen - 1.5, 1.5))} /></div>}
        {s === "r4" && t < tBelow - 0.1 && <Room id="rd" frame={frame} dark={0.35} dead eyes={0} />}
        {s === "r4" && t >= tBelow - 0.1 && (<div style={{ position: "absolute", inset: 0, transform: `scale(${1.05 + 0.2 * sm(ramp(t, tBelow, 3))}) translateY(${-160 * sm(ramp(t, tBelow, 3))}px)`, transformOrigin: "50% 90%" }}>
          <TowerOutside frame={frame} fire crowd={1} /><Embers frame={frame} n={30} />
        </div>)}
        {s === "fort" && (<div style={{ position: "absolute", inset: 0, transform: `scale(${1.15 - 0.1 * k}) translateY(${200 - 200 * k}px)` }}><TowerOutside frame={frame} fire crowd={0} /></div>)}
        {s === "problem" && <div style={{ position: "absolute", inset: 0, background: "#000" }} />}
        {s === "bite" && <div style={{ position: "absolute", inset: 0, transform: `scale(${1.0 + 0.25 * sm(ramp(t, tTeeth - 0.5, 2))})` }}><ArmClose frame={frame} unwrap={sm(ramp(t, tUnwrap, tTeeth - tUnwrap))} bite={ramp(t, tTeeth - 0.6, 0.6)} light={0.5} /></div>}
        {s === "fever" && (<>
          <Room id="rf" frame={frame} dark={0.6} />
          <Chars><AnimeChar id="fv" x={540} y={880 + bob} s={2.3} look={A_ARTUR} expr="pain" sweat blush light={-1} rim="#FF6A3A" blink={blinkAt(frame, 2)} /></Chars>
          <div style={{ position: "absolute", inset: 0, background: "#FF2A10", opacity: 0.12, mixBlendMode: "multiply" }} />
        </>)}
        {(s === "stare" || s === "choice") && (
          <div style={{ position: "absolute", inset: 0, transform: s === "stare" ? `scale(${1.0 + 0.12 * sm(k)})` : "scale(1.12)", transformOrigin: "40% 45%" }}>
            <Room id="rs" frame={frame} dark={0.55} />
            <Chars>
              <g transform="translate(760, 1560) rotate(-90)"><AnimeChar id="sm" x={0} y={0} s={1.0} look={A_MISHA} expr="sleep" light={1} body={false} /></g>
              <AnimeChar id="sa" x={380} y={820} s={2.0} look={A_ARTUR} expr="blank" light={-1} rim="#7A8ACF" lookX={0.8} lookY={0.8} tilt={10} />
              <defs><linearGradient id="eyeShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#05030A" stopOpacity={0.9} /><stop offset="0.75" stopColor="#05030A" stopOpacity={0.75} /><stop offset="1" stopColor="#05030A" stopOpacity={0} /></linearGradient></defs>
              <rect x={150} y={380} width={480} height={520} fill="url(#eyeShade)" />
              {[-1, 1].map((sd) => <ellipse key={sd} cx={380 + sd * 82 + 22} cy={846} rx={10} ry={5} fill="#F2FFF0" opacity={0.7 + 0.3 * Math.sin(frame / 7)} transform="rotate(10 380 940)" />)}
            </Chars>
          </div>
        )}
        {s === "choice" && <div style={{ position: "absolute", inset: 0, background: "rgba(3,4,8,0.55)" }} />}
        <Vignette />
        <div style={{ position: "absolute", inset: 0, background: "#000", opacity: dip }} />
      </AbsoluteFill>

      {s === "cold" && (
        <div style={{ position: "absolute", left: 50, right: 150, top: 430, fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1.0, textShadow: "0 0 24px #000, 0 4px 0 #000",
          transform: `scale(${1 + 0.25 * punch}) rotate(${-2 * punch}deg)`, transformOrigin: "30% 50%" }}>
          <div style={{ fontSize: 58, color: "#FFFFFF" }}>ЕСЛИ ЗОМБИ-АПОКАЛИПСИС<br />ЗАСТАЛ ТЕБЯ НА 30 ЭТАЖЕ —</div>
          {t >= tNo - 0.1 && <div style={{ fontSize: 110, color: "#FF3B30", marginTop: 14, textShadow: "0 0 30px rgba(255,59,48,.8), 0 4px 0 #000" }}>НЕ БЕГИ<br />К ЛИФТУ</div>}
        </div>
      )}
      {s === "shaft" && <Stamp k={ramp(t, tOff, 0.25)} top={300} size={48}>СВЕТ ВЫРУБЯТ ЧЕРЕЗ ЧАС</Stamp>}
      {s === "safe" && <Stamp k={ramp(t, tMistake - 0.2, 0.25)} top={300} size={50}>…ЕСЛИ НЕ ОДНА ОШИБКА</Stamp>}
      {s === "band" && <Stamp k={ramp(t, tBand, 0.25)} color="#E8C547" top={300} size={46}>«ПОРЕЗАЛСЯ О СТЕКЛО»</Stamp>}
      {s === "r1" && <Stamp k={ramp(t, tR1, 0.25)} color="#E8C547" top={300} size={44}>1 · БАРРИКАДА НА 28-м · {t >= t300 ? "300 кг" : "…"}</Stamp>}
      {s === "r2" && <Stamp k={ramp(t, tR2, 0.25)} color="#E8C547" top={300} size={44}>2 · ВАННА = 200 л · 3 × 30 ДНЕЙ</Stamp>}
      {s === "r2" && t >= t200 - 1 && <div style={{ position: "absolute", left: 0, right: 0, top: 520, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 130,
        color: "#CFE3FF", textShadow: "0 0 20px #000" }}>{Math.round(200 * sm(ramp(t, tFill - 0.5, tR3 - tFill)))} л</div>}
      {s === "r3" && <Stamp k={ramp(t, tR3, 0.25)} color="#E8C547" top={300} size={44}>3 · НИКАКОГО ЗВУКА · −{Math.min(10, Math.round(ramp(t, tTen - 1.5, 1.5) * 10))} ЭТАЖЕЙ</Stamp>}
      {s === "r4" && <Stamp k={ramp(t, tR4, 0.25)} color="#E8C547" top={300} size={44}>4 · НИ ОДНОГО ОГНЯ В ОКНАХ</Stamp>}
      {s === "r4" && t >= tInside && <Stamp k={ramp(t, tInside, 0.25)} top={500} size={58}>ОНИ ВНУТРИ</Stamp>}
      {s === "fort" && <Stamp k={ramp(t, tFort - 0.2, 0.25)} color="#9AA6BA" top={300} size={64}>КРЕПОСТЬ</Stamp>}
      {s === "problem" && <Stamp k={ramp(t, tProblem, 0.3)} size={56} top={800}>БЫЛА ЛИШЬ ОДНА ПРОБЛЕМА</Stamp>}
      {s === "bite" && t >= tTeeth && <Stamp k={ramp(t, tTeeth, 0.25)} top={300} size={60}>УКУС</Stamp>}
      {s === "fever" && <div style={{ position: "absolute", left: 0, right: 0, top: 250, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 170, color: "#FF3B30",
        textShadow: "0 0 30px rgba(229,57,53,.7)" }}>{(36.6 + 2.4 * sm(ramp(t, tForehead, 1.2))).toFixed(1)}°</div>}
      {s === "choice" && (
        <div style={{ position: "absolute", left: 160, width: 760, top: 400, display: "flex", flexDirection: "column", alignItems: "center", gap: 18,
          background: "rgba(3,4,8,.55)", padding: "20px 0", borderRadius: 24 }}>
          {([["ЗАПЕРЕТЬ ЕГО", "в соседней квартире", "#E8C547", tA], ["ВЫСТАВИТЬ НА ЛЕСТНИЦУ", "к ним", SRYV.fail, tB]] as const).map(([txt, sub, c, at], i) => {
            const kk = ramp(t, at - 0.3, 0.3);
            return (
              <React.Fragment key={txt}>
                {i === 1 && <div style={{ opacity: kk, fontFamily: "Inter Display", fontWeight: 900, fontSize: 42, color: "#C9D2E0" }}>ИЛИ</div>}
                <div style={{ transform: `scale(${0.88 + 0.12 * kk})`, opacity: 0.25 + 0.75 * kk, width: 720, textAlign: "center", padding: "20px 16px", borderRadius: 22,
                  border: `6px solid ${c}`, background: "rgba(10,12,18,.92)", boxShadow: `0 0 30px ${c}55` }}>
                  <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: 54, color: "#FFFFFF", lineHeight: 1 }}>{txt}</div>
                  <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 28, color: "#9AA6BA", marginTop: 8 }}>{sub}</div>
                </div>
              </React.Fragment>
            );
          })}
          <div style={{ opacity: ramp(t, tWrite, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 38, color: "#E8C547" }}>ЧТО БЫ ТЫ СДЕЛАЛ? ↓</div>
          <div style={{ opacity: ramp(t, tNext, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 30, color: "#C9D2E0" }}>СЕРИЯ 2 — С ТВОЕГО ОТВЕТА</div>
        </div>
      )}
      {s !== "cold" && s !== "problem" && <TowerHUD frame={frame} wave={waveAt(t)} />}
      <div style={{ position: "absolute", inset: 0, background: "#FFFFFF", opacity: 0.8 * flash, pointerEvents: "none" }} />
      {s !== "cold" && <Karaoke words={CW} accents={ACCENTS} pendingColor="#C3C8D2" />}
      <Grain />
      {withAudio && <Audio src={staticFile("audio/zom1_mix.wav")} />}
    </AbsoluteFill>
  );
};
