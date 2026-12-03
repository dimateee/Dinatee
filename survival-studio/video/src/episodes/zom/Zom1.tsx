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
import { Barricade, Bathtub, BiteReveal, BurningCity, ElevatorDoors, LookDown, Shaft, SoundStairs, Thermo, TowerHUD } from "../../scenes/Zom";
import { idxIn, merge, ramp, sm, Stamp, wordAt } from "../svet/shared";

/*
 * «30 этаж». Серия 1 «Лифт» — формула А6, TikTok А7, хук-удар Б27, страшно Б25, детальная графика Б26, риг Figure Б29.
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
  tPaper = W("бумаге"), tFort = W("крепость."), tProblem = W("была"), tNight = W("ночью", 2), tUnwrap = W("разматывает"), tTeeth = W("следы"),
  tForehead = W("лоб"), tStare = W("он"), tChoice = W("что"), tA = W("запер"), tB = W("или"), tWrite = W("пиши."), tNext = W("следующая");

type Scene = "cold" | "shaft" | "safe" | "chars" | "r1" | "r2" | "r3" | "r4" | "fort" | "problem" | "bite" | "fever" | "stare" | "choice";
const SCENES: [number, Scene][] = [
  [0, "cold"], [tLight - 0.1, "shaft"], [tSafe - 0.1, "safe"], [tUs - 0.1, "chars"], [tR1 - 0.1, "r1"], [tR2 - 0.1, "r2"], [tR3 - 0.1, "r3"], [tR4 - 0.1, "r4"],
  [tPaper - 0.2, "fort"], [tProblem - 0.1, "problem"], [tNight - 0.1, "bite"], [tForehead - 0.1, "fever"], [tStare - 0.1, "stare"], [tChoice - 0.1, "choice"],
];
const sceneAt = (t: number) => { let cur: Scene = "cold", start = 0; for (const [a, s] of SCENES) if (t >= a) { cur = s; start = a; } return { s: cur, f: t - start }; };
const waveAt = (t: number) => interpolate(t, [tLight, tSafe, tInside, tInside + 1, VOICE_END + TAIL], [3, 5, 5, 6, 6.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/* Квартира: окно на горящий город, герои у окна */
const GY = 1650, ME_X = 250, MI_X = 470, AR_X = 790, SC = 1.7;
type Cam = { x: number; y: number; z: number };
const lerpCam = (a: Cam, b: Cam, k: number): Cam => { const q = sm(Math.min(1, Math.max(0, k))); return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, z: a.z + (b.z - a.z) * q }; };
const WIDE: Cam = { x: 540, y: 960, z: 1 };
const Apartment: React.FC<{ frame: number; cam: Cam; misha: "sit" | "sleep"; arturExpr?: HeroExprLike }> = ({ frame, cam, misha, arturExpr }) => (
  <div style={{ position: "absolute", inset: 0, transformOrigin: `${cam.x}px ${cam.y}px`, transform: `translate(${540 - cam.x}px, ${900 - cam.y}px) scale(${cam.z})` }}>
    <div style={{ position: "absolute", inset: 0, filter: "brightness(0.75)" }}><BurningCity frame={frame} zoom={1.1} /></div>
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs><linearGradient id="apF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A1416" /><stop offset="1" stopColor="#0A0809" /></linearGradient></defs>
      {/* рама окна */}
      <path d="M 0 0 L 1080 0 L 1080 1920 L 0 1920 Z M 60 160 L 60 1380 L 1020 1380 L 1020 160 Z" fill="#0E0B0C" fillRule="evenodd" />
      <rect x={530} y={160} width={20} height={1220} fill="#0E0B0C" />
      <rect x={0} y={1380} width={1080} height={540} fill="url(#apF)" />
      <rect x={0} y={1380} width={1080} height={14} fill="#2A2026" />
      {/* отсвет пожара на полу */}
      <ellipse cx={540} cy={1500} rx={520} ry={60} fill="#FF6A2A" opacity={0.12 + 0.05 * Math.sin(frame / 4)} />
      <Person x={ME_X} y={GY} s={SC} look={F_ME} pose={{ ...NEUTRAL, torso: 4, head: 6, expr: { brow: 0.5, browTilt: 0.8, mouth: "flat", blink: frame % 120 < 3 ? 1 : 0 } }} />
      {misha === "sit"
        ? <Person x={MI_X} y={GY} s={SC} look={F_MISHA} pose={sitPose(frame + 20, { expr: { brow: 0.6, browTilt: 1, mouth: "sad", blink: frame % 90 < 3 ? 1 : 0 } })} />
        : <Person x={MI_X + 260} y={GY - 6} s={SC} look={F_MISHA} lie pose={{ ...NEUTRAL, expr: { brow: 0, browTilt: 0, mouth: "flat", blink: 1 }, armL: { sh: 20, el: -10, wr: 0 }, armR: { sh: 10, el: -20, wr: 0 } }} />}
      <Person x={AR_X} y={GY} s={SC} look={F_ARTUR} flip
        pose={{ ...NEUTRAL, torso: 8, head: misha === "sleep" ? 22 : 2, armL: { sh: -30, el: -60, wr: 0 }, armR: { sh: 6, el: -10, wr: 0 },
          expr: arturExpr ?? { brow: -0.3, browTilt: 0.4, mouth: "flat", blink: frame % 100 < 3 ? 1 : 0 } }} />
    </svg>
  </div>
);
type HeroExprLike = { brow: number; browTilt: number; mouth: "flat" | "smile" | "sad" | "open" | "o"; blink: number };

export const Zom1: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const { s, f } = sceneAt(t);
  const cuts = [0, tNo - 0.1, tLight - 0.1];
  const flash = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.1 ? 1 - (t - c) / 0.1 : 0), 0);
  const punch = cuts.reduce((m, c) => Math.max(m, t >= c && t < c + 0.35 ? 1 - (t - c) / 0.35 : 0), 0);
  const shake = s === "cold" ? Math.sin(frame * 2.7) * 9 : s === "shaft" && t >= tScream ? Math.sin(frame * 3) * 6 : 0;
  const dip = Math.max(0, 1 - f / 0.15) * (s === "cold" ? 0 : 0.85);
  const charsCam = (): Cam => {
    if (t < tMe - 0.2) return lerpCam({ x: 540, y: 1000, z: 0.95 }, WIDE, f / 1.2);
    if (t < tMisha - 0.2) return lerpCam(WIDE, { x: ME_X + 40, y: GY - 420, z: 2.2 }, (t - tMe + 0.3) / 0.7);
    if (t < tArtur - 0.4) return lerpCam({ x: ME_X + 40, y: GY - 420, z: 2.2 }, { x: MI_X + 40, y: GY - 260, z: 2.4 }, (t - tMisha + 0.3) / 0.7);
    if (t < tBand - 0.1) return lerpCam({ x: MI_X + 40, y: GY - 260, z: 2.4 }, { x: AR_X - 30, y: GY - 440, z: 2.2 }, (t - tArtur + 0.4) / 0.8);
    return lerpCam({ x: AR_X - 30, y: GY - 440, z: 2.2 }, { x: AR_X - 120, y: GY - 300, z: 3.6 }, (t - tBand + 0.1) / 0.8);
  };
  return (
    <AbsoluteFill style={{ backgroundColor: "#05060A", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, 0)` }}>
        {s === "cold" && <ElevatorDoors frame={frame} close={sm(ramp(t, 0.2, tNo))} hands={ramp(t, 0.3, 0.5)} flicker={1} />}
        {s === "shaft" && <Shaft frame={frame} t={t} dark={t >= tOff ? 1 : 0} scream={ramp(t, tScream, 0.3)} />}
        {s === "safe" && <BurningCity frame={frame} zoom={1 + 0.25 * sm(ramp(t, tSafe, 6))} topGlow={0.6} />}
        {s === "chars" && <Apartment frame={frame} cam={charsCam()} misha="sit" />}
        {s === "r1" && <Barricade frame={frame} push={sm(ramp(t, tTwo - 0.3, 2.4))} labels={ramp(t, t300, 0.3)} />}
        {s === "r2" && <Bathtub frame={frame} level={sm(ramp(t, tFill - 0.5, tR3 - tFill))} />}
        {s === "r3" && <SoundStairs frame={frame} t={t} k={ramp(t, W("звук,") , 0.3)} />}
        {s === "r4" && <LookDown frame={frame} crowd={ramp(t, W("внизу"), 0.6)} />}
        {s === "fort" && <BurningCity frame={frame} zoom={1.45} topGlow={0.2} />}
        {s === "problem" && <div style={{ position: "absolute", inset: 0, background: "#000" }} />}
        {s === "bite" && <BiteReveal frame={frame} unwrap={sm(ramp(t, tUnwrap, tTeeth - tUnwrap - 0.2))} bite={ramp(t, tTeeth - 0.2, 0.4)} />}
        {s === "fever" && <div style={{ position: "absolute", inset: 0, transform: "translateY(160px) scale(0.85)" }}><Thermo k={0.3 + 0.62 * sm(ramp(t, tForehead, 1.2))} /></div>}
        {(s === "stare" || s === "choice") && (
          <Apartment frame={frame} cam={s === "stare" ? lerpCam({ x: AR_X - 40, y: GY - 460, z: 2.2 }, { x: AR_X - 60, y: GY - 470, z: 3.0 }, f / 2.4) : { x: 620, y: 1150, z: 1.3 }}
            misha="sleep" arturExpr={{ brow: -0.7, browTilt: -0.4, mouth: "flat", blink: 0 }} />
        )}
        {s === "choice" && <div style={{ position: "absolute", inset: 0, background: "rgba(3,4,8,0.6)" }} />}
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.8) 100%)" }} />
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
      {s === "chars" && t >= tBand && <Stamp k={ramp(t, tBand, 0.25)} color="#E8C547" top={300} size={46}>«ПОРЕЗАЛСЯ О СТЕКЛО»</Stamp>}
      {s === "r1" && <Stamp k={ramp(t, tR1, 0.25)} color="#E8C547" top={300} size={44}>1 · БАРРИКАДА НА 28-м · 300 кг</Stamp>}
      {s === "r2" && <Stamp k={ramp(t, tR2, 0.25)} color="#E8C547" top={300} size={44}>2 · ВАННА = 200 л · 3 × 30 ДНЕЙ</Stamp>}
      {s === "r2" && t >= t200 && <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 130,
        color: "#9CC2FF", textShadow: "0 0 20px #000" }}>{Math.round(200 * sm(ramp(t, tFill - 0.5, tR3 - tFill)))} л</div>}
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
            const k = ramp(t, at - 0.3, 0.3);
            return (
              <React.Fragment key={txt}>
                {i === 1 && <div style={{ opacity: k, fontFamily: "Inter Display", fontWeight: 900, fontSize: 42, color: "#C9D2E0" }}>ИЛИ</div>}
                <div style={{ transform: `scale(${0.88 + 0.12 * k})`, opacity: 0.25 + 0.75 * k, width: 720, textAlign: "center", padding: "20px 16px", borderRadius: 22,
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
