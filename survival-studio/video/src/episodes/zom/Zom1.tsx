import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/zom1.words.json";
import { Grain } from "../../ui/Grain";
import { useFonts } from "../../useFonts";
import { SRYV } from "../../style/palette";
import { F_ARTUR, F_ME, F_MISHA } from "../../rig/Figure";
import { NEUTRAL } from "../../rig/Hero";
import { Person, sitPose } from "../../scenes/Db";
import { TowerHUD } from "../../scenes/Zom";
import { Embers, Flicker, FogDrift, Plate, SilDefs, Vignette } from "../../scenes/Zom3d";
import { idxIn, merge, ramp, sm, Stamp, wordAt } from "../svet/shared";

/*
 * «30 этаж». Серия 1 «Лифт» — v2: 3D-кадры из Blender (LESSONS Б32), люди силуэтами в контровом свете.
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
  tMe = W("я,"), tMisha = W("миша"), tArtur = W("артур."), tBand = W("перебинтована."), tR1 = W("правило"), tTwo = W("два"), t300 = W("триста"),
  tR2 = W("второе."), tFill = W("набираем"), t200 = W("двести"), tR3 = W("третье."), tTen = W("десять"), tR4 = W("четвёртое."), tInside = W("внутри."),
  tPaper = W("бумаге"), tFort = W("крепость."), tProblem = W("была"), tNight = W("ночью", 2), tTeeth = W("следы"),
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

/* Силуэты в квартире на фоне окна */
const GY = 1580;
const Silhouettes: React.FC<{ frame: number; mode: "three" | "stare" }> = ({ frame, mode }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    <SilDefs />
    <g filter="url(#silRim)">
      {mode === "three" ? (<>
        <Person x={250} y={GY} s={1.9} look={F_ME} pose={{ ...NEUTRAL, torso: 3, head: 4 + Math.sin(frame / 40) * 2, expr: { ...NEUTRAL.expr } }} />
        <Person x={500} y={GY} s={1.9} look={F_MISHA} pose={sitPose(frame + 20)} />
        <Person x={820} y={GY} s={1.9} look={F_ARTUR} flip pose={{ ...NEUTRAL, torso: 8, head: 2, armL: { sh: -40, el: -70, wr: 0 }, armR: { sh: 6, el: -10, wr: 0 }, expr: { ...NEUTRAL.expr } }} />
      </>) : (<>
        <Person x={520} y={GY + 10} s={1.9} look={F_MISHA} lie pose={{ ...NEUTRAL, expr: { ...NEUTRAL.expr, blink: 1 }, armL: { sh: 20, el: -10, wr: 0 }, armR: { sh: 10, el: -20, wr: 0 } }} />
        <Person x={760} y={GY} s={2.1} look={F_ARTUR} flip pose={{ ...NEUTRAL, torso: 14, head: 26 + Math.sin(frame / 50) * 2, armL: { sh: 4, el: -8, wr: 0 }, armR: { sh: 8, el: -6, wr: 0 }, expr: { ...NEUTRAL.expr } }} />
      </>)}
    </g>
  </svg>
);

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
  const zoomChar = (): { s: number; x: number; y: number } => {
    if (t < tMe - 0.2) return { s: 1.05, x: 0, y: 0 };
    if (t < tMisha - 0.2) return { s: 1.8, x: 520, y: -300 };
    if (t < tArtur - 0.4) return { s: 1.8, x: 70, y: -120 };
    return { s: 1.8, x: -500, y: -280 };
  };
  const zc = zoomChar();
  return (
    <AbsoluteFill style={{ backgroundColor: "#05060A", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, 0)` }}>
        {s === "cold" && (<><Plate src="zom1/elev.jpg" k={t / tLight} from={{ s: 1.05, x: 0, y: 0 }} to={{ s: 1.35, x: 0, y: 60 }} /><Flicker frame={frame} amount={0.6} /></>)}
        {s === "shaft" && (<>
          <Plate src="zom1/shaft.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.3, x: 0, y: 0 }} filter={t >= tOff ? "brightness(0.6)" : undefined} />
          {t >= tScream && <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
            {[0, 1, 2, 3].map((i) => { const p = ((t * 0.8 + i / 4) % 1); return <circle key={i} cx={540} cy={960} r={60 + p * 900} fill="none" stroke="#FF3B30" strokeWidth={10 * (1 - p)} opacity={(1 - p) * 0.9} />; })}
          </svg>}
          {t >= tOff && <Flicker frame={frame} amount={0.4} />}
        </>)}
        {s === "safe" && (<><Plate src="zom1/city.jpg" k={k} from={{ s: 1.05, x: 0, y: 40 }} to={{ s: 1.25, x: 0, y: -40 }} /><Embers frame={frame} n={60} /><FogDrift frame={frame} opacity={0.15} color="255,140,80" /></>)}
        {s === "chars" && (
          <div style={{ position: "absolute", inset: 0, transition: "none", transform: `translate(${zc.x * sm(ramp(f, 0, 0.6))}px, ${zc.y * sm(ramp(f, 0, 0.6))}px) scale(${zc.s})`, transformOrigin: "50% 50%" }}>
            <Plate src="zom1/apartment.jpg" k={k} from={{ s: 1.02, x: 0, y: 0 }} to={{ s: 1.06, x: 0, y: 0 }} />
            <Silhouettes frame={frame} mode="three" /><Embers frame={frame} n={20} />
          </div>
        )}
        {s === "band" && <Plate src="zom1/arm0.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.2, x: -40, y: 0 }} />}
        {s === "r1" && (t < tTwo - 0.1
          ? <Plate src="zom1/stairs.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.1, x: 0, y: -40 }} />
          : <Plate src="zom1/stairs_w.jpg" k={(t - tTwo) / (tR2 - tTwo)} from={{ s: 1.12, x: 0, y: -40 }} to={{ s: 1.2, x: 0, y: -60 }} />)}
        {s === "r1" && <FogDrift frame={frame} opacity={0.12} />}
        {s === "r2" && (<>
          <Plate src="zom1/bath0.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.12, x: 0, y: 0 }} />
          <Plate src="zom1/bath1.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.12, x: 0, y: 0 }} opacity={sm(ramp(t, tFill - 0.3, tR3 - tFill))} />
        </>)}
        {s === "r3" && (<>
          <Plate src="zom1/well.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.4, x: 0, y: 0 }} />
          <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
            {[0, 1, 2].map((i) => { const p = ((t * 0.7 + i / 3) % 1); return <rect key={i} x={540 - (1 - p) * 500} y={960 - (1 - p) * 500} width={(1 - p) * 1000} height={(1 - p) * 1000} fill="none" stroke="#FF6B5E" strokeWidth={8 * (1 - p) + 1} opacity={0.8 * (1 - p)} />; })}
          </svg>
        </>)}
        {s === "r4" && (<><Plate src="zom1/facade.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.25, x: 0, y: 120 }} /><Embers frame={frame} n={50} /></>)}
        {s === "fort" && (<><Plate src="zom1/fort.jpg" k={k} from={{ s: 1.1, x: 0, y: 60 }} to={{ s: 1.2, x: 0, y: 0 }} /><Embers frame={frame} n={50} /><FogDrift frame={frame} opacity={0.12} color="255,140,80" /></>)}
        {s === "problem" && <div style={{ position: "absolute", inset: 0, background: "#000" }} />}
        {s === "bite" && (<>
          <Plate src="zom1/arm0.jpg" k={k} from={{ s: 1.05, x: 0, y: 0 }} to={{ s: 1.3, x: 0, y: 0 }} />
          <Plate src="zom1/arm1.jpg" k={k} from={{ s: 1.05, x: 0, y: 0 }} to={{ s: 1.3, x: 0, y: 0 }} opacity={sm(ramp(t, tTeeth - 1.0, 1.0))} />
        </>)}
        {s === "fever" && <Plate src="zom1/thermo.jpg" k={k} from={{ s: 1.0, x: 0, y: 0 }} to={{ s: 1.2, x: 0, y: 0 }} />}
        {(s === "stare" || s === "choice") && (
          <div style={{ position: "absolute", inset: 0, transform: s === "stare" ? `scale(${1.05 + 0.15 * sm(k)})` : "scale(1.2)", transformOrigin: "62% 70%" }}>
            <Plate src="zom1/apartment.jpg" k={0} />
            <Silhouettes frame={frame} mode="stare" />
          </div>
        )}
        {s === "choice" && <div style={{ position: "absolute", inset: 0, background: "rgba(3,4,8,0.6)" }} />}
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
