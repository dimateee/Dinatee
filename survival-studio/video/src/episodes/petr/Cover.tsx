import React from "react";
import { AbsoluteFill } from "remotion";
import { useFonts } from "../../useFonts";
import { Defs } from "./lib";
import { Sentry, Tsar } from "./Body";
import { Snow } from "./Bg";
import { AIM, Drop, NO, Rays } from "./Common";

/** Обложка: лица и текст в y 480–1200, царя не выдаём */
const Line: React.FC<{ y: number; size: number; c: string; t: string }> = ({ y, size, c, t }) => <div style={{ position: "absolute", left: 0, width: 1080, top: y, textAlign: "center", fontFamily: "Inter Display", fontWeight: 900, fontSize: size, lineHeight: 1, color: c, transform: "scaleX(1.06)", WebkitTextStroke: `${size * 0.2}px #140a10`, paintOrder: "stroke fill", whiteSpace: "nowrap" }}>{t}</div>;
export const PetrCover: React.FC = () => { useFonts(); const g = 400;
  return <AbsoluteFill><svg viewBox="0 0 1080 1920" width={1080} height={1920}><Defs /><Rays a="#7a1a1f" b="#c2402a" f={g} x={720} y={480} />
    <g transform="translate(724,690) scale(1.08)"><Tsar id="b" p={{ f: g, hid: 1, cloak: "closed", lean: -2, hr: 5, face: { f: g, lid: 0, browA: 1, gx: -0.6, gy: 0.6, yaw: -0.35, pitch: 0.5 }, L: NO, R: NO }} /></g>
    <g transform="translate(286,918) scale(.98)"><Sentry id="a" p={{ f: g, hr: -6, lean: -2, hat: { dy: -34, r: -4 }, face: { f: g, gx: 0.75, gy: -0.75, yaw: 0.5, pitch: -0.7, lid: 0, brow: 1.4, browA: -0.9, iris: 0.6, wide: 1.14, mouth: { kind: "grit", open: 0.6 } }, ...AIM(9, 0) }} /><Drop x={-166} y={-292} f={12} k={1.3} /></g><Snow f={g} /></svg>
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,4,16,0) 48%, rgba(10,4,16,.62) 66%, rgba(10,4,16,.8) 100%)" }} />
    <Line y={902} size={106} c="#fff" t="ПУСТИШЬ —" /><Line y={1004} size={188} c="#ffd23c" t="КАЗНЬ!" /></AbsoluteFill>; };
