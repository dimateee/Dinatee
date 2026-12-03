import React from "react";
import { Img, random, staticFile } from "remotion";

/*
 * «30 этаж» в 3D: кадры из Blender (public/zom1/*.jpg) + движение камеры, частицы, мигание; люди — силуэты в контровом свете.
 */
type KB = { s: number; x: number; y: number };
export const Plate: React.FC<{ src: string; k: number; from?: KB; to?: KB; opacity?: number; filter?: string }> = ({ src, k, from = { s: 1.05, x: 0, y: 0 }, to = { s: 1.15, x: 0, y: 0 }, opacity = 1, filter }) => {
  const q = Math.min(1, Math.max(0, k)), e = q * q * (3 - 2 * q);
  const s = from.s + (to.s - from.s) * e, x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e;
  return (
    <div style={{ position: "absolute", inset: 0, opacity, overflow: "hidden" }}>
      <Img src={staticFile(src)} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, objectFit: "cover",
        transform: `translate(${x}px, ${y}px) scale(${s})`, transformOrigin: "50% 50%", filter }} />
    </div>
  );
};

/* Искры/пепел, дрейфующий туман, мигание света, виньетка */
export const Embers: React.FC<{ frame: number; n?: number; color?: string; up?: boolean }> = ({ frame, n = 40, color = "#FFB45A", up = true }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
    {Array.from({ length: n }, (_, i) => {
      const sp = 1 + random(`es${i}`) * 3, x = (random(`ex${i}`) * 1080 + Math.sin(frame / 20 + i) * 30) % 1080;
      const y = up ? 1920 - ((random(`ey${i}`) * 1920 + frame * sp) % 2100) : ((random(`ey${i}`) * 1920 + frame * sp) % 2100) - 100;
      return <circle key={i} cx={x} cy={y} r={1.5 + random(`er${i}`) * 3} fill={color} opacity={0.4 + 0.5 * random(`eo${i}`)} />;
    })}
  </svg>
);
export const FogDrift: React.FC<{ frame: number; opacity?: number; color?: string }> = ({ frame, opacity = 0.18, color = "200,205,220" }) => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity }}>
    {[0, 1, 2].map((i) => (
      <div key={i} style={{ position: "absolute", left: ((frame * (0.8 + i * 0.4) + i * 500) % 2200) - 900, top: 400 + i * 450, width: 1400, height: 500, borderRadius: "50%",
        background: `radial-gradient(closest-side, rgba(${color},.6), rgba(${color},0))`, filter: "blur(20px)" }} />
    ))}
  </div>
);
export const Flicker: React.FC<{ frame: number; amount?: number }> = ({ frame, amount = 0.5 }) => {
  const r = random(`fk${Math.floor(frame / 2)}`);
  return <div style={{ position: "absolute", inset: 0, background: "#000", opacity: r > 0.82 ? amount : r > 0.7 ? amount * 0.4 : 0, pointerEvents: "none" }} />;
};
export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.85 }) => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,${strength}) 100%)` }} />
);

/* Фильтр «силуэт в контровом свете»: чёрная фигура + тёплая светящаяся кромка */
export const SilDefs: React.FC<{ rim?: string }> = ({ rim = "#FF9A4A" }) => (
  <defs>
    <filter id="silRim" x="-20%" y="-20%" width="140%" height="140%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="2.5" result="d" />
      <feFlood floodColor={rim} result="c" />
      <feComposite in="c" in2="d" operator="in" result="rim" />
      <feGaussianBlur in="rim" stdDeviation="4" result="rimb" />
      <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0.015  0 0 0 0 0.012  0 0 0 0 0.014  0 0 0 1 0" result="black" />
      <feMerge><feMergeNode in="rimb" /><feMergeNode in="black" /></feMerge>
    </filter>
  </defs>
);
