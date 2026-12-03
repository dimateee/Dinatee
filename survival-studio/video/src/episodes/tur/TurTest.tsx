import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { runPose, STAND, T_COACH, T_EGOR, T_GIRL, T_ILHA, T_MALOY, T_ME, T_PINK, T_RED, T_RYZHIY, T_SBORNIK, T_SHTURMAN, Toon } from "../../rig/Toon";
import { Forest, Podium, StartArch } from "../../scenes/Tur";
import { useFonts } from "../../useFonts";

/* Пробный кадр стиля «Без компаса» */
export const TurTest: React.FC<{ v?: number }> = ({ v = 0 }) => {
  useFonts();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {v === 0 && (<>
        <Forest id="t0" frame={f} />
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <Toon id="r" x={300} y={1380} s={0.9} look={T_RYZHIY} pose={runPose(f + 8)} expr="tired" rope frame={f} />
          <Toon id="m" x={800} y={1420} s={0.85} look={T_MALOY} pose={runPose(f + 4)} expr="panic" frame={f} />
          <Toon id="me" x={180} y={1700} s={1.05} look={T_ME} pose={runPose(f + 12)} expr="shock" frame={f} />
          <Toon id="sh" x={560} y={1760} s={1.3} look={T_SHTURMAN} pose={{ ...runPose(f), armR: { sh: 150, el: 10 } }} expr="smug" propR="finger" frame={f} />
        </svg>
      </>)}
      {v === 1 && (<>
        <StartArch frame={f} />
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <Toon id="c" x={860} y={1560} s={1.0} look={T_COACH} pose={{ ...STAND, armR: { sh: 150, el: 140 }, armL: { sh: 30, el: -110 } }} expr="angry" frame={f} />
          <Toon id="g" x={200} y={1580} s={0.95} look={T_GIRL} pose={STAND} expr="smile" frame={f} />
          <Toon id="sh" x={540} y={1800} s={1.6} look={T_SHTURMAN} pose={{ ...STAND, armR: { sh: 20, el: -60 }, armL: { sh: 40, el: 40 } }} expr="panic" sweat propL="map" frame={f} />
        </svg>
      </>)}
      {v === 2 && (<>
        <Podium frame={f} confetti={1} />
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <Toon id="m" x={540} y={1260} s={0.85} look={T_MALOY} pose={{ ...STAND, armR: { sh: 160, el: 10 } }} expr="proud" propR="cup" frame={f} />
          <Toon id="sh" x={830} y={1400} s={0.85} look={T_SHTURMAN} pose={{ ...STAND, armL: { sh: 60, el: 60 } }} expr="tongue" propL="compass" frame={f} />
          <Toon id="r" x={250} y={1350} s={0.85} look={T_RYZHIY} pose={STAND} expr="smile" frame={f} />
        </svg>
      </>)}
      {v === 3 && (<>
        <Forest id="t3" frame={f} />
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          {([[190, 1060, T_ILHA, "ИЛЬХА", "smug"], [540, 1020, T_SBORNIK, "ЧЕЛИК ИЗ СБОРНОЙ", "neutral"], [890, 1060, T_PINK, "РОЗОВЫЙ", "grin"],
            [300, 1640, T_EGOR, "ЕГОР", "tired"], [780, 1640, T_RED, "РЫЖИЙ", "smile"]] as const).map(([x, y, lk, nm, ex], i) => (
            <g key={i}>
              <Toon id={`c${i}`} x={x} y={y} s={0.88} look={lk} pose={STAND} expr={ex} frame={f} />
              <rect x={x - 170} y={y + 14} width={340} height={58} rx={14} fill="#1E1418" opacity={0.85} />
              <text x={x} y={y + 56} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={nm.length > 10 ? 28 : 38} fill="#FFE14A">{nm}</text>
            </g>))}
        </svg>
      </>)}
    </AbsoluteFill>
  );
};
