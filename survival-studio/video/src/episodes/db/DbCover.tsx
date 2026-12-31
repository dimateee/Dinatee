import React from "react";
import { AbsoluteFill } from "remotion";
import { ANYA, Creature, DbDefs, Library, Person, Rings, sitPose, TapBucket } from "../../scenes/Db";
import { Book, CreatureFront } from "../../scenes/Db4";
import { useFonts } from "../../useFonts";

/* Обложки «40 дБ»: 9:16 и 16:9, без субтитров. */
const Scene2: React.FC = () => {
  const frame = 40, GY = 1450;
  return (
    <g>
      <Library frame={frame}>
        <TapBucket x={600} y={GY} frame={frame} t={1} rate={2} stream={1} />
        <Person x={800} y={GY} s={2.0} look={ANYA} tremble={0} pose={sitPose(frame, { expr: { brow: 1, browTilt: 1, mouth: "o", blink: 0 } })} flip />
        <Rings x={640} y={GY - 30} db={41} age={0.5} scale={1.1} />
        <Rings x={640} y={GY - 30} db={41} age={1.2} label={false} scale={1.1} />
        <Creature x={70} y={GY + 160} s={1.2} frame={frame} turn={0.8} lean={1} flare={1} mouth={0.75} boil={false} />
      </Library>
    </g>
  );
};
export const Db2Cover: React.FC<{ wide?: boolean; tiktok?: boolean }> = ({ wide, tiktok }) => {
  const o = tiktok ? { top: 280, sub: 500, b1: 1380, b2: 1480 } : { top: 90, sub: 330, b1: 1590, b2: 1690 };
  useFonts();
  const T: React.CSSProperties = { fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1, textShadow: "0 0 30px #000, 0 6px 0 #000" };
  return (
    <AbsoluteFill style={{ background: "#05070B" }}>
      <svg viewBox="0 0 1080 1920" width={wide ? 640 : 1080} height={wide ? 1138 : 1920} style={{ position: "absolute", left: wide ? 0 : 0, top: wide ? -260 : 0, filter: "saturate(0.65)" }}>
        <DbDefs frame={40} />
        <g transform={wide ? "translate(-60 -40) scale(1.05)" : (tiktok ? "translate(-20 -40) scale(1.0)" : "translate(-20 40) scale(1.0)")}><Scene2 /></g>
        <rect x={0} y={0} width={1080} height={1920} fill="url(#dbVig)" />
      </svg>
      {!wide && (<>
        <div style={{ ...T, position: "absolute", left: 0, right: 0, top: o.top, textAlign: "center", fontSize: 220, color: "#FF3B30" }}>40 дБ</div>
        <div style={{ ...T, position: "absolute", left: 0, right: 0, top: o.sub, textAlign: "center", fontSize: 46, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>СЕРИЯ 2 · КАПЛЯ</div>
        <div style={{ ...T, position: "absolute", left: 60, right: 60, top: o.b1, textAlign: "center", fontSize: 84, color: "#FFFFFF" }}>МОНСТР, КОТОРЫЙ</div>
        <div style={{ ...T, position: "absolute", left: 60, right: 60, top: o.b2, textAlign: "center", fontSize: 92, color: "#FF3B30" }}>ИДЁТ НА ЗВУК</div>
      </>)}
      {wide && (<>
        <div style={{ ...T, position: "absolute", left: 660, top: 60, fontSize: 170, color: "#FF3B30" }}>40 дБ</div>
        <div style={{ ...T, position: "absolute", left: 670, top: 250, fontSize: 36, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>СЕРИЯ 2 · КАПЛЯ</div>
        <div style={{ ...T, position: "absolute", left: 670, top: 340, fontSize: 64, color: "#FFFFFF" }}>Монстр, который</div>
        <div style={{ ...T, position: "absolute", left: 670, top: 420, fontSize: 64, color: "#FF3B30" }}>идёт на звук</div>
        <div style={{ ...T, position: "absolute", left: 670, top: 540, fontSize: 54, color: "#F2C94C" }}>41 дБ</div>
      </>)}
    </AbsoluteFill>
  );
};

/* Серия 3 «Вентиль»: Аня зажимает рот у ведра, вентиль на трубе, тварь нависает слева. */
const Scene3: React.FC = () => {
  const frame = 40, GY = 1450;
  return (
    <Library frame={frame}>
      <TapBucket x={600} y={GY} frame={frame} t={1} rate={1} stream={0} />
      <g transform={`translate(601 ${GY - 245})`}>
        <circle r={24} fill="none" stroke="#B2463C" strokeWidth={8} />
        {[0, 72, 144, 216, 288].map((a) => <rect key={a} x={-2.5} y={-24} width={5} height={24} fill="#B2463C" transform={`rotate(${a})`} />)}
      </g>
      <Person x={810} y={GY} s={2.0} look={ANYA} tremble={0} flip
        pose={sitPose(frame, { armL: { sh: -88, el: -108, wr: 0 }, torso: 20, head: 6, expr: { brow: 1, browTilt: 1, mouth: "flat", blink: 0 } })} />
      <Rings x={860} y={GY - 330} db={70} age={0.6} scale={0.9} />
      <Creature x={120} y={GY + 380} s={1.2} frame={frame} turn={0.8} lean={1} flare={1} mouth={0.55} boil={false} />
    </Library>
  );
};
export const Db3Cover: React.FC<{ wide?: boolean }> = ({ wide }) => {
  useFonts();
  const T: React.CSSProperties = { fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1, textShadow: "0 0 30px #000, 0 6px 0 #000" };
  return (
    <AbsoluteFill style={{ background: "#05070B" }}>
      <svg viewBox="0 0 1080 1920" width={wide ? 640 : 1080} height={wide ? 1138 : 1920} style={{ position: "absolute", left: 0, top: wide ? -260 : 0, filter: "saturate(0.65)" }}>
        <DbDefs frame={40} />
        <g transform={wide ? "translate(-60 -40) scale(1.05)" : "translate(-20 -40) scale(1.0)"}><Scene3 /></g>
        <rect x={0} y={0} width={1080} height={1920} fill="url(#dbVig)" />
      </svg>
      {!wide && (<>
        <div style={{ ...T, position: "absolute", left: 0, right: 0, top: 280, textAlign: "center", fontSize: 220, color: "#FF3B30" }}>40 дБ</div>
        <div style={{ ...T, position: "absolute", left: 0, right: 0, top: 500, textAlign: "center", fontSize: 46, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>СЕРИЯ 3 · ВЕНТИЛЬ</div>
        <div style={{ ...T, position: "absolute", left: 60, right: 60, top: 1380, textAlign: "center", fontSize: 84, color: "#FFFFFF" }}>КАШЕЛЬ — 70 дБ</div>
        <div style={{ ...T, position: "absolute", left: 60, right: 60, top: 1480, textAlign: "center", fontSize: 92, color: "#FF3B30" }}>ОНА В 5 МЕТРАХ</div>
      </>)}
      {wide && (<>
        <div style={{ ...T, position: "absolute", left: 660, top: 60, fontSize: 170, color: "#FF3B30" }}>40 дБ</div>
        <div style={{ ...T, position: "absolute", left: 670, top: 250, fontSize: 36, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>СЕРИЯ 3 · ВЕНТИЛЬ</div>
        <div style={{ ...T, position: "absolute", left: 670, top: 340, fontSize: 64, color: "#FFFFFF" }}>Кашель — 70 дБ.</div>
        <div style={{ ...T, position: "absolute", left: 670, top: 420, fontSize: 64, color: "#FF3B30" }}>Она в 5 метрах</div>
      </>)}
    </AbsoluteFill>
  );
};

/* Серия 4 «Книга»: морда твари анфас. */
export const Db4Cover: React.FC<{ wide?: boolean }> = ({ wide }) => {
  useFonts();
  const T: React.CSSProperties = { fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1, textShadow: "0 0 30px #000, 0 6px 0 #000", position: "absolute" };
  const W = wide ? 1280 : 1080, H = wide ? 720 : 1920;
  return (
    <AbsoluteFill style={{ background: "#05070B", overflow: "hidden" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <DbDefs frame={40} />
        <rect width={W} height={H} fill="#07080C" /><circle cx={wide ? 420 : 860} cy={wide ? 560 : 1300} r={wide ? 640 : 900} fill="url(#dbCandle)" opacity={0.9} />
        {wide ? <CreatureFront frame={40} x={300} y={330} s={0.62} mouth={0.75} flare={1} rot={-5} /> : <CreatureFront frame={40} x={540} y={1010} s={0.98} mouth={0.72} flare={1} rot={-4} />}
        <g transform={wide ? "translate(560 610) rotate(-16) scale(1.5)" : "translate(850 1740) rotate(-18) scale(2.4)"}><Book x={0} y={0} open={0.85} frame={40} /></g>
      </svg>
      {!wide && (<>
        <div style={{ ...T, left: 0, right: 0, top: 220, textAlign: "center", fontSize: 200, color: "#FF3B30" }}>40 дБ</div>
        <div style={{ ...T, left: 0, right: 0, top: 420, textAlign: "center", fontSize: 46, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>СЕРИЯ 4 · КНИГА</div>
        <div style={{ ...T, left: 40, right: 40, top: 1370, textAlign: "center", fontSize: 104, color: "#FFFFFF" }}>НЕ СДЕРЖИВАЙ</div>
        <div style={{ ...T, left: 40, right: 40, top: 1476, textAlign: "center", fontSize: 150, color: "#FF3B30" }}>КАШЕЛЬ</div>
      </>)}
      {wide && (<>
        <div style={{ ...T, left: 690, top: 60, fontSize: 170, color: "#FF3B30" }}>40 дБ</div>
        <div style={{ ...T, left: 698, top: 250, fontSize: 36, color: "#F2C94C", fontFamily: "JetBrains Mono" }}>СЕРИЯ 4 · КНИГА</div>
        <div style={{ ...T, left: 696, top: 340, fontSize: 62, color: "#FFFFFF" }}>НЕ СДЕРЖИВАЙ</div>
        <div style={{ ...T, left: 696, top: 420, fontSize: 120, color: "#FF3B30" }}>КАШЕЛЬ</div>
      </>)}
    </AbsoluteFill>
  );
};
