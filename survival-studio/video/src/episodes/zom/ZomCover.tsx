import React from "react";
import { AbsoluteFill } from "remotion";
import { Figure, F_ZOMBIE } from "../../rig/Figure";
import { zombiePose } from "../../scenes/Zom";
import { useFonts } from "../../useFonts";

/* Обложка «30 этаж» с1 под TikTok: весь текст в центральной зоне 3:4 (y 260–1660). */
export const Zom1Cover: React.FC = () => {
  useFonts();
  const T: React.CSSProperties = { position: "absolute", left: 0, right: 0, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, lineHeight: 1, textShadow: "0 0 30px #000, 0 6px 0 #000" };
  const gap = 300;
  return (
    <AbsoluteFill style={{ background: "#0A0B0E" }}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="zcD" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4A5058" /><stop offset="0.5" stopColor="#9AA3AE" /><stop offset="1" stopColor="#3A4048" /></linearGradient>
          <radialGradient id="zcR"><stop offset="0" stopColor="#FF3B30" stopOpacity={0.35} /><stop offset="1" stopColor="#FF3B30" stopOpacity={0} /></radialGradient>
        </defs>
        <rect x={0} y={0} width={1080} height={1920} fill="#121418" />
        <rect x={540 - gap / 2} y={420} width={gap} height={1240} fill="#050506" />
        <circle cx={540} cy={900} r={420} fill="url(#zcR)" />
        {/* зомби в щели */}
        <g transform="translate(470 1900) scale(4.2)"><Figure pose={{ ...zombiePose(12, 3), head: 10, torso: 6 }} look={F_ZOMBIE} frame={12} /></g>
        <rect x={100} y={420} width={440 - gap / 2} height={1240} fill="url(#zcD)" stroke="#0A0B0D" strokeWidth={8} />
        <rect x={540 + gap / 2} y={420} width={440 - gap / 2} height={1240} fill="url(#zcD)" stroke="#0A0B0D" strokeWidth={8} />
        {/* руки сквозь двери */}
        {[[820, -1], [1080, 1], [1300, -1]].map(([yy, d], i) => (
          <g key={i} transform={`translate(${540 + (d as number) * gap / 2 - (d as number) * 10} ${yy}) scale(${(d as number) * 2.2} 2.2)`}>
            <path d="M 0 -18 L 110 -26 L 140 -12 L 150 6 L 110 22 L 0 18 Z" fill="#8E9A86" stroke="#3A4436" strokeWidth={4} />
            {[0, 1, 2, 3].map((f) => <path key={f} d={`M 130 ${-16 + f * 10} l ${34} ${-4 + f * 3}`} stroke="#8E9A86" strokeWidth={9} strokeLinecap="round" />)}
          </g>
        ))}
        <path d="M 260 760 q 40 120 10 260 q -20 80 30 160" stroke="#6A1A16" strokeWidth={24} fill="none" opacity={0.8} strokeLinecap="round" />
        <rect x={440} y={330} width={200} height={76} rx={10} fill="#0A0B0D" />
        <text x={540} y={390} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={60} fill="#FF3B30">30 ▼</text>
        <rect x={0} y={1656} width={1080} height={264} fill="#121418" />
        <rect x={80} y={1650} width={920} height={16} fill="#2A2E34" />
      </svg>
      <div style={{ ...T, top: 270, fontSize: 150, color: "#FFFFFF" }}>30 ЭТАЖ</div>
      <div style={{ ...T, top: 430, fontSize: 40, color: "#E8C547", fontFamily: "JetBrains Mono" }}>СЕРИЯ 1 · ЛИФТ</div>
      <div style={{ ...T, top: 1400, fontSize: 100, color: "#FF3B30" }}>НЕ БЕГИ</div>
      <div style={{ ...T, top: 1510, fontSize: 100, color: "#FF3B30" }}>К ЛИФТУ</div>
    </AbsoluteFill>
  );
};
