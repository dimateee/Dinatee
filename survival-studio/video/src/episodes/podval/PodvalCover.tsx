import React from "react";
import { AbsoluteFill } from "remotion";
import { useFonts } from "../../useFonts";
import { Flake, GEAR, idleP, P, ShaftUp, StairDefs } from "../../scenes/Stair";
import { ALL_IN, GUESTS, PodvalState, PodvalWorld } from "../../scenes/Podval";

/* Обложка 1080×1920 и превью 1280×720: подвал с жильцами + «ПОДВАЛ НА ВОСЬМЕРЫХ» + «15 МИНУТ ДО УДАРА». Правый низ свободен. */
const ST: PodvalState = { siren: 0.4, film: 1, tape: 1, bags: 1, oilcloth: 1, buckets: 1, pots: 1, bath: 1, radio: 1, zinaJar: true };
const ST2: PodvalState = { film: 1, tape: 1, bags: 1, oilcloth: 1, buckets: 1, pots: 1, bath: 1, toilet: 1, doorClosed: 1, power: 0, torches: 1, neighbor: 1, pipeGlow: 1, groundDust: 1 };
const ST2B: PodvalState = { film: 1, tape: 1, bags: 1, oilcloth: 1, buckets: 1, pots: 1, bath: 1, toilet: 1, doorClosed: 1, power: 0, torches: 1, groundDust: 1, sonyaWheeze: 1, svetaBag: 2, radio: 1 };
const IN2B: Record<string, number> = { ...ALL_IN, ...Object.fromEntries(GUESTS.map((g) => [g.key, -100])) };
const EP = {
  1: { tag: "СЕРИЯ 1", l1: "ПОДВАЛ", l2: "НА ВОСЬМЕРЫХ", plate: "15 МИНУТ ДО УДАРА", st: ST, cam: { x: 960, y: 640, z: 0.82 }, tcam: { x: 1100, y: 900, z: 0.95 } },
  2: { tag: "СЕРИЯ 2 · ВЫ РЕШИЛИ", l1: "«ЗАКРЫТО»", l2: "А ЗА СТЕНОЙ — ДЕТИ", plate: "ДЕЛИМСЯ ВОДОЙ?", st: ST2, cam: { x: 120, y: 640, z: 0.85 }, tcam: { x: 60, y: 900, z: 0.95 } },
  "2b": { tag: "СЕРИЯ 2 · ВЫ РЕШИЛИ", l1: "«ВПУСКАЕМ»", l2: "ИНГАЛЯТОР — НА 5 ЭТАЖЕ", plate: "СЕЙЧАС ИЛИ ЖДЁМ?", st: ST2B, cam: { x: 760, y: 830, z: 1.5 }, tcam: { x: 760, y: 930, z: 1.25 } },
} as const;
type Ep = keyof typeof EP;
const Title: React.FC<{ size: number; plate: number; align: "center" | "flex-start"; ep: Ep }> = ({ size, plate, align, ep }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: align, gap: Math.round(size * 0.06) }}>
    <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: Math.round(size * 0.3), letterSpacing: 8, color: "#FF6B5E" }}>{EP[ep].tag}</div>
    <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: size, lineHeight: 0.95, color: "#FFFFFF", textShadow: "0 4px 18px rgba(0,0,0,.8)" }}>{EP[ep].l1}</div>
    <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: size, lineHeight: 0.95, color: "#FF3B30", textShadow: "0 0 18px rgba(255,59,48,.65), 0 0 40px rgba(255,59,48,.35)" }}>{EP[ep].l2}</div>
    <div style={{ marginTop: Math.round(size * 0.22), transform: "rotate(-2.5deg)", background: "#FFD43B", padding: `${Math.round(plate * 0.28)}px ${Math.round(plate * 0.4)}px`,
      borderRadius: 10, boxShadow: "0 8px 24px rgba(0,0,0,.4)" }}>
      <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: plate, lineHeight: 1, color: "#000", whiteSpace: "nowrap" }}>{EP[ep].plate}</div>
    </div>
  </div>
);
export const PodvalCover: React.FC<{ variant: "cover" | "thumb"; ep?: Ep }> = ({ variant, ep = 1 }) => {
  const e = EP[ep];
  useFonts();
  if (variant === "cover") return (
    <AbsoluteFill style={{ backgroundColor: "#07090D" }}>
      <PodvalWorld frame={40} cam={e.cam} st={e.st} entries={ep === "2b" ? IN2B : ALL_IN} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 980, height: 940, background: "linear-gradient(180deg, rgba(7,9,13,0) 0%, rgba(7,9,13,.85) 30%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1060, display: "flex", justifyContent: "center" }}><Title size={ep === 1 ? 124 : ep === "2b" ? 64 : 82} plate={52} align="center" ep={ep} /></div>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ backgroundColor: "#07090D", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: ep === "2b" ? 420 : 300, top: -190, width: 1080, height: 1920, transform: "scale(0.92)", transformOrigin: "0 0" }}>
        <PodvalWorld frame={40} cam={e.tcam} st={e.st} entries={ep === "2b" ? IN2B : ALL_IN} />
      </div>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(7,9,13,.95) 0%, rgba(7,9,13,.7) 42%, rgba(7,9,13,0) 70%)" }} />
      <div style={{ position: "absolute", left: 64, top: 120 }}><Title size={ep === 1 ? 100 : ep === "2b" ? 62 : 76} plate={44} align="flex-start" ep={ep} /></div>
    </AbsoluteFill>
  );
};

/* Серия 3, ветка «Сейчас»: пролёт снизу вверх, серые хлопья, Артём в капюшоне и респираторе. */
export const Podval3bCover: React.FC<{ wide?: boolean }> = ({ wide }) => {
  useFonts();
  const T: React.CSSProperties = { fontFamily: "Inter Display", fontWeight: 900, lineHeight: 0.98, textShadow: "0 0 34px #000, 0 7px 0 #000", position: "absolute" };
  const pose = idleP(0, 3, { torso: 0, head: -4, armL: { sh: -14, el: -20, wr: 0 }, expr: { brow: 1, browTilt: 0.8, mouth: "flat", blink: 0 } });
  const flakes = Array.from({ length: 16 }, (_, i) => <Flake key={i} x={(i * 263) % 1080} y={620 + ((i * 337) % 1200)} r={16 + (i % 5) * 9} rot={i * 40} seed={i} o={0.9} />);
  return (
    <AbsoluteFill style={{ background: "#05070B", overflow: "hidden" }}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", left: wide ? -20 : 0, top: wide ? -560 : 0 }}>
        <StairDefs /><ShaftUp frame={70} f={1.2} />
        <rect width={1080} height={1920} fill="#05070B" opacity={0.3} />
        <circle cx={620} cy={1200} r={760} fill="url(#stWarm)" opacity={0.6} />
        {wide ? <P x={330} y={2060} s={4.9} look={GEAR} pose={pose} /> : <P x={420} y={2900} s={6.3} look={GEAR} pose={pose} />}
        {flakes}
      </svg>
      {!wide && (<>
        <div style={{ ...T, left: 40, right: 40, top: 230, textAlign: "center", fontSize: 40, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>ПОДВАЛ НА ВОСЬМЕРЫХ · СЕРИЯ 3</div>
        <div style={{ ...T, left: 40, right: 40, top: 300, textAlign: "center", fontSize: 138, color: "#FFFFFF" }}>СЕРЫЙ СНЕГ</div>
        <div style={{ ...T, left: 40, right: 40, top: 440, textAlign: "center", fontSize: 170, color: "#FF3B30" }}>НЕ ДЫШИ</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 1420, display: "flex", justifyContent: "center" }}><div style={{ transform: "rotate(-2.5deg)", background: "#FFD43B", padding: "18px 30px", borderRadius: 12, fontFamily: "Inter Display", fontWeight: 900, fontSize: 72, lineHeight: 1, color: "#000" }}>5 МИНУТ НА 5 ЭТАЖ</div></div>
      </>)}
      {wide && (<>
        <div style={{ position: "absolute", left: 640, top: 0, width: 640, height: 720, background: "linear-gradient(90deg, rgba(5,7,11,0), rgba(5,7,11,.92) 22%)" }} />
        <div style={{ ...T, left: 740, top: 90, fontSize: 30, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>ПОДВАЛ НА ВОСЬМЕРЫХ · 3</div>
        <div style={{ ...T, left: 736, top: 150, fontSize: 112, color: "#FFFFFF" }}>СЕРЫЙ<br />СНЕГ</div>
        <div style={{ ...T, left: 736, top: 384, fontSize: 100, color: "#FF3B30", whiteSpace: "nowrap" }}>НЕ ДЫШИ</div>
        <div style={{ position: "absolute", left: 740, top: 540, transform: "rotate(-2deg)", background: "#FFD43B", padding: "14px 20px", borderRadius: 10, whiteSpace: "nowrap", fontFamily: "Inter Display", fontWeight: 900, fontSize: 42, lineHeight: 1, color: "#000" }}>5 МИНУТ НА 5 ЭТАЖ</div>
      </>)}
    </AbsoluteFill>
  );
};
