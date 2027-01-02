import React from "react";
import { Btn, Cut, INK } from "./lib";
/* Треуголки. yaw сдвигает складку. */
export const Tricorn: React.FC<{ yaw?: number; trim: "linen" | "gold"; snow?: number; kind: "S" | "P"; tilt?: number; bare?: boolean }> = React.memo(({ yaw = 0, trim, snow = 1, kind, tilt = 0, bare }) => {
  const c = yaw * 46, k = kind === "P" ? 1.06 : 1;
  const top = (o: number) => `M-274,${-166 - o} C-236,${-262 - o} ${-110 + c},${-282 - o} ${c},${-206 - o} C${110 + c},${-282 - o} 236,${-262 - o} 274,${-166 - o}`;
  const brim = `${top(0)} C206,-112 ${92 + c},-84 ${c},-80 C${-92 + c},-84 -206,-112 -274,-166 Z`;
  return (
    <g transform={`translate(0,-62) scale(${k}) rotate(${tilt})`}>
      <Cut d="M-150,-190 C-152,-330 -88,-356 0,-356 C88,-356 152,-330 150,-190 Z" fill="url(#felt)" tex="wvd" sw={8}><path d="M-112,-230 C-112,-310 -70,-332 -20,-334" fill="none" stroke="#8b86a0" strokeWidth={7} opacity={0.5} strokeLinecap="round" /></Cut>
      <Cut d={brim} fill="url(#felt)" tex="wvd" sw={9}>
        <path d={`M-236,-160 C-170,-118 ${-80 + c},-100 ${c},-97 C${80 + c},-100 170,-118 236,-160`} fill="none" stroke="#7d7893" strokeWidth={6} opacity={0.45} strokeLinecap="round" />
        <clipPath id={`trc${kind}${Math.round(yaw * 100)}`}><path d={brim} /></clipPath><g clipPath={`url(#trc${kind}${Math.round(yaw * 100)})`}><path d={top(-13)} fill="none" stroke={INK} strokeWidth={34} strokeLinecap="round" /><path d={top(-13)} fill="none" stroke={trim === "gold" ? "url(#gold)" : "url(#linen)"} strokeWidth={24} strokeLinecap="round" />
        <path d={top(-13)} fill="none" stroke={trim === "gold" ? "#9a5c12" : "#9d98ad"} strokeWidth={4} strokeDasharray="3 10" /></g>
      </Cut>
      {/* бант и пуговица */}
      {!bare && <g transform={`translate(${-96 + c},-172) rotate(-8)`}><path d="M0,0 C-20,-40 -62,-34 -54,0 C-62,34 -20,36 0,0 C20,-40 62,-34 54,0 C62,34 20,36 0,0 Z" fill={kind === "P" ? "url(#sash)" : "url(#linen)"} stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M-14,0 h-26 M14,0 h26 M-16,-8 l-20,-9 M16,-8 l20,-9" stroke={kind === "P" ? "#173a80" : "#8b86a0"} strokeWidth={3.5} strokeLinecap="round" /><Btn x={0} y={0} r={13} /></g>}
      {snow > 0 && <g opacity={snow} fill="url(#snow)" stroke={INK} strokeWidth={5} strokeLinejoin="round"><path d={`M-226,-222 C-214,-262 -184,-256 -172,-270 C-152,-290 -126,-276 -112,-284 C-92,-288 ${-74 + c * 0.6},-268 ${-62 + c * 0.6},-246 C-92,-256 -116,-240 -134,-250 C-158,-254 -170,-228 -226,-222 Z`} /><path d={`M${88 + c * 0.6},-262 C108,-290 130,-274 146,-284 C172,-284 180,-262 202,-256 C214,-250 222,-236 230,-220 C204,-216 192,-244 170,-238 C146,-230 132,-256 ${88 + c * 0.6},-262 Z`} /><path d="M-96,-338 C-88,-366 -56,-362 -40,-378 C-16,-392 8,-372 30,-380 C58,-380 64,-358 92,-340 C70,-322 52,-346 24,-334 C0,-322 -18,-346 -44,-334 C-62,-326 -78,-328 -96,-338 Z" /></g>}
    </g>
  );
});
