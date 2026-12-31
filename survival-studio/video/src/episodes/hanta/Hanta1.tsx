import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/hanta1.words.json";
import shots from "../../captions/hanta1.shots.json";
import { useFonts } from "../../useFonts";
import { idxIn, merge } from "../svet/shared";

/*
 * «Хантавирус: убийца без имени». 3D (Blender) → клипы 24 к/с (post.py), здесь — монтаж, титры, счётчики, субтитры.
 * Титры живут сверху (y 170–520), субтитры — y ≈ 1400, правый край (кнопки TikTok) и низ свободны.
 */
export const FPS = 24;
const WORDS = (data as { words: Word[] }).words;
type Shot = { id: string; t0: number; t1: number };
const SH = shots as Shot[];
const END = SH[SH.length - 1].t1;
export const HANTA1_FRAMES = Math.round(END * FPS);
const F = (t: number) => Math.round(t * FPS);

const CW = (() => {
  const o = WORDS.map((w) => ({ ...w }));
  merge(o, "девяносто", 2, "1993.");
  merge(o, "девятнадцать", 1, "19,");
  merge(o, "десять", 1, "10");
  merge(o, "пятьдесят", 2, "1959.");
  merge(o, "тридцать", 2, "34");
  merge(o, "двадцать", 2, "2026-м");
  merge(o, "тринадцать", 1, "13");
  merge(o, "пять", 1, "5");
  merge(o, "а", 2, "а там…", 3);
  const p = idxIn(o, "помёт —"); if (p >= 0) o[p] = { ...o[p], word: "помёт…" };
  return o;
})();
const ACC: [string, number, "yellow" | "red"][] = [
  ["веник", 1, "red"], ["половина", 1, "red"], ["1993", 1, "yellow"], ["19", 1, "yellow"], ["невесту", 1, "red"], ["воздуха", 1, "yellow"], ["бесполезно", 1, "yellow"],
  ["жидкости", 1, "red"], ["утонул", 1, "red"], ["невеста", 1, "red"], ["тупике", 1, "yellow"], ["навахо", 1, "yellow"], ["мышей", 1, "red"], ["10", 1, "yellow"], ["дома", 1, "red"],
  ["есть", 1, "yellow"], ["хантавирус", 1, "red"], ["следы", 1, "yellow"], ["дышишь", 1, "red"], ["имени»", 1, "yellow"], ["новый", 1, "red"], ["1959", 1, "yellow"], ["34", 1, "yellow"], ["знал", 1, "red"],
  ["лайнер", 1, "yellow"], ["погибших", 1, "red"], ["лихорадка", 1, "red"], ["тысячи", 1, "yellow"], ["запомни", 1, "yellow"], ["полчаса", 1, "yellow"], ["маска", 1, "yellow"], ["хлорки", 1, "yellow"], ["5", 1, "yellow"], ["тряпка", 1, "yellow"],
  ["дача", 1, "yellow"], ["дверь", 1, "red"],
];
const ACCENTS = Object.fromEntries(ACC.map(([w, n, c]) => {
  const i = idxIn(CW, w, n); if (i < 0) throw new Error(`нет слова «${w}»`); return [i, c];
})) as Record<number, "yellow" | "red">;

/* ---------- Переходы: что происходит НА ВХОДЕ в план ---------- */
type Tr = "cut" | "cross" | "whip" | "whipL" | "zoom" | "flash" | "red" | "dip";
const TR: Record<string, Tr> = {
  s02: "whip", s03: "flash", s03b: "zoom", s04: "dip", s05: "flash", s06b: "cut", s07: "cross", s09: "whipL", s11: "flash", s12: "cross", s14: "zoom", s17: "dip", s18: "cross",
  s19: "flash", s20: "cross", s22: "cross", s24: "dip", s26b: "red", s27: "cross", s29: "zoom", s32: "red", s33: "dip", s35: "cross", s37: "cross", s39: "flash", s41: "cross", s43: "whip",
  s46: "cross", s47: "dip",
};
const tr = (id: string): Tr => TR[id] ?? "cut";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out3 = Easing.bezier(0.16, 1, 0.3, 1), in3 = Easing.bezier(0.7, 0, 0.84, 0);
const CROSS = 6;

const ShotLayer: React.FC<{ s: Shot; next?: Shot; stills: boolean }> = ({ s, next, stills }) => {
  const f = useCurrentFrame();                       // от начала плана
  const n = F(s.t1) - F(s.t0), tin = tr(s.id), tout = next ? tr(next.id) : "cut";
  let op = 1, x = 0, sc = 1, blur = 0, mb = 0;
  if (tin === "cross") op = interpolate(f, [0, CROSS], [0, 1], clamp);
  if (tin === "whip" || tin === "whipL") { const d = tin === "whip" ? 1 : -1; const k = interpolate(f, [0, 5], [1, 0], { ...clamp, easing: out3 }); x = 170 * k * d; mb = 90 * k; sc = 1 + 0.34 * k; }
  if (tin === "zoom") { const k = interpolate(f, [0, 6], [1, 0], { ...clamp, easing: out3 }); sc = 1 + 0.35 * k; blur = 12 * k; }
  if (tin === "flash" || tin === "red") sc = 1 + 0.06 * interpolate(f, [0, 9], [1, 0], { ...clamp, easing: out3 });
  if (tin === "cut") sc = 1 + 0.018 * interpolate(f, [0, 8], [1, 0], { ...clamp, easing: out3 });
  const r = n - f;                                   // кадров до склейки
  if (tout === "whip" || tout === "whipL") { const d = tout === "whip" ? -1 : 1; const k = interpolate(r, [0, 4], [1, 0], { ...clamp, easing: in3 }); x += 170 * k * d; mb += 90 * k; sc += 0.34 * k; }
  if (tout === "zoom") { const k = interpolate(r, [0, 5], [1, 0], { ...clamp, easing: in3 }); sc += 0.45 * k; blur += 10 * k; }
  // толчок от удара
  const hit = HITS.reduce((a, [t, p]) => { const q = f + F(s.t0) - F(t); return q >= 0 && q < 9 ? a + p * Math.exp(-q / 2.6) * Math.cos(q * 2.4) : a; }, 0);
  const style: React.CSSProperties = { width: 1080, height: 1920, objectFit: "cover" };
  return (
    <AbsoluteFill style={{ opacity: op, transform: `translate(${x}px, ${hit * 16}px) scale(${sc + Math.abs(hit) * 0.02})`, filter: mb > 1 ? `url(#mb-${s.id})` : blur > 0.4 ? `blur(${blur}px)` : undefined }}>
      {mb > 1 && <svg width={0} height={0} style={{ position: "absolute" }}><filter id={`mb-${s.id}`} x="-20%" y="0" width="140%" height="100%"><feGaussianBlur stdDeviation={`${mb} 0`} edgeMode="duplicate" /></filter></svg>}
      {stills ? <Img src={staticFile(`hanta/stills/${s.id}.jpg`)} style={style} /> : <OffthreadVideo muted src={staticFile(`hanta/clips/${s.id}.mp4`)} style={style} />}
    </AbsoluteFill>
  );
};
const HITS: [number, number][] = [[2.68, 1.1], [6.84, .8], [18.32, .9], [21.9, .6], [30.07, .7], [30.88, .7], [31.74, .7], [45.88, 1], [46.62, 1.1], [51.9, .9], [62.52, .5], [66.92, .5]];

const FlashLayer: React.FC<{ f: number }> = ({ f }) => {
  let w = 0, red = 0, b = 0;
  for (const s of SH) {
    const q = f - F(s.t0), k = tr(s.id);
    if (k === "flash" && q >= -1 && q < 8) w = Math.max(w, q < 0 ? .35 : .85 * Math.exp(-q / 2.2));
    if (k === "red" && q >= -1 && q < 9) red = Math.max(red, q < 0 ? .4 : .8 * Math.exp(-q / 2.6));
    if (k === "dip") b = Math.max(b, q < 0 ? interpolate(q, [-5, -1], [0, 1], clamp) : interpolate(q, [0, 7], [1, 0], clamp));
  }
  return (<>
    {b > 0 && <AbsoluteFill style={{ background: "#000", opacity: b }} />}
    {w > .01 && <AbsoluteFill style={{ background: "#FFF6E6", opacity: w }} />}
    {red > .01 && <AbsoluteFill style={{ background: "#E8261C", opacity: red }} />}
  </>);
};

/* ---------- Титры ---------- */
const HOT = "#FF4B33", SAND = "#FFC36B", INK = "rgba(8,10,14,.62)";
const TS = "0 4px 26px rgba(0,0,0,.65), 0 0 4px rgba(0,0,0,.5)";
const useT = () => useCurrentFrame() / FPS;
const vis = (t: number, a: number, b: number, i = .28, o = .2) => Math.min(interpolate(t, [a, a + i], [0, 1], { ...clamp, easing: out3 }), interpolate(t, [b - o, b], [1, 0], clamp));
const type = (s: string, t: number, a: number, cps = 26) => s.slice(0, Math.max(0, Math.floor((t - a) * cps)));

const Stampf: React.FC<{ a: number; b: number; big: string; small: string; color?: string }> = ({ a, b, big, small, color = SAND }) => {
  const t = useT(); if (t < a || t > b) return null; const o = interpolate(t, [b - .2, b], [1, 0], clamp);
  const s1 = type(big, t, a), s2 = type(small, t, a + big.length / 26 + .05, 34), cur = Math.floor(t * 3) % 2 ? "▌" : " ";
  return (
    <div style={{ position: "absolute", left: 60, top: 176, opacity: o, textShadow: TS }}>
      <div style={{ position: "absolute", left: 0, top: 6, bottom: 4, width: 7, background: color, transform: `scaleY(${interpolate(t, [a, a + .25], [0, 1], clamp)})`, transformOrigin: "top" }} />
      <div style={{ paddingLeft: 28, fontFamily: "Oswald", fontWeight: 700, fontSize: 88, lineHeight: 1.05, color: "#fff", letterSpacing: 2, whiteSpace: "pre" }}>{s1}{s1.length < big.length ? cur : ""}</div>
      <div style={{ paddingLeft: 28, fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, lineHeight: 1.35, color, whiteSpace: "pre" }}>{s2}{s1.length >= big.length ? cur : ""}</div>
    </div>
  );
};

/** Крупный удар: слово влетает из увеличения. */
const Slam: React.FC<{ a: number; b: number; y: number; size: number; color?: string; children: React.ReactNode; ls?: number; font?: string }> = ({ a, b, y, size, color = "#fff", children, ls = 2, font = "Oswald" }) => {
  const t = useT(); if (t < a || t > b) return null;
  const k = interpolate(t, [a, a + .16], [0, 1], { ...clamp, easing: out3 }), o = interpolate(t, [b - .16, b], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", opacity: Math.min(1, k * 2) * o, transform: `scale(${1.7 - .7 * k + .012 * (t - a)})`, filter: k < .9 ? `blur(${(1 - k) * 14}px)` : undefined,
      fontFamily: font, fontWeight: 700, fontSize: size, lineHeight: 1.02, color, letterSpacing: ls, textShadow: TS, whiteSpace: "pre" }}>{children}</div>
  );
};

const Survive: React.FC = () => {
  const t = useT(), a = 5.95, b = 7.62; if (t < a || t > b) return null;
  const v = Math.round(interpolate(t, [6.35, 7.0], [100, 50], { ...clamp, easing: Easing.inOut(Easing.cubic) })), o = vis(t, a, b);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 190, textAlign: "center", opacity: o, textShadow: TS }}>
      <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 48, color: SAND, letterSpacing: 8 }}>ВЫЖИЛИ</div>
      <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 250, lineHeight: 1.05, color: v <= 60 ? HOT : "#fff" }}>{v}%</div>
      <div style={{ margin: "14px auto 0", width: 620, height: 14, borderRadius: 7, background: "rgba(255,255,255,.18)" }}><div style={{ width: `${v}%`, height: 14, borderRadius: 7, background: v <= 60 ? HOT : "#fff" }} /></div>
    </div>
  );
};

/** Дыхание: волна, которая становится всё мельче и у «бесполезно» ложится в линию. */
const Breath: React.FC = () => {
  const t = useT(), a = 14.85, b = 19.3; if (t < a || t > b) return null;
  const amp = (u: number) => interpolate(u, [14.8, 16.8, 18.0, 18.32], [1, .55, .28, 0], clamp);
  const pts: string[] = []; for (let i = 0; i <= 150; i++) { const u = t - (150 - i) / 150 * 2.6; pts.push(`${i * 6},${70 - 52 * amp(u) * Math.max(-.35, Math.sin(u * (6.2 + (u - 14.8) * 1.1)))}`); }
  const flat = t > 18.32, c = flat ? HOT : "#9BE7FF";
  return (
    <div style={{ position: "absolute", left: 60, top: 172, width: 960, opacity: vis(t, a, b), textShadow: TS }}>
      <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, color: c, letterSpacing: 6 }}>{flat ? "ДЫХАНИЕ: СТОП" : "ДЫХАНИЕ"}</div>
      <svg width={920} height={150} style={{ overflow: "visible", marginTop: 6 }}>
        <polyline points={pts.join(" ")} fill="none" stroke="rgba(0,0,0,.45)" strokeWidth={14} strokeLinejoin="round" />
        <polyline points={pts.join(" ")} fill="none" stroke={c} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={900} cy={70 - 52 * amp(t) * Math.max(-.35, Math.sin(t * (6.2 + (t - 14.8) * 1.1)))} r={11} fill="#fff" />
      </svg>
    </div>
  );
};

const Cases: React.FC = () => {
  const t = useT(), a = 24.95, b = 29.72; if (t < a || t > b) return null;
  const at = [24.95, 25.42, 27.94, 28.9]; const n = at.filter((x) => t >= x).length;
  return (
    <div style={{ position: "absolute", left: 60, top: 172, opacity: vis(t, a, b), textShadow: TS }}>
      <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, color: SAND, letterSpacing: 5 }}>ОДИНАКОВЫЕ СЛУЧАИ</div>
      <div style={{ display: "flex", gap: 18, marginTop: 16 }}>
        {at.map((x, i) => { const on = t >= x, k = interpolate(t, [x, x + .18], [1.6, 1], { ...clamp, easing: out3 }); return (
          <div key={i} style={{ width: 128, height: 128, borderRadius: 18, border: `5px solid ${on ? HOT : "rgba(255,255,255,.28)"}`, background: on ? "rgba(255,75,51,.9)" : INK, transform: `scale(${on ? k : 1})`,
            display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Oswald", fontWeight: 700, fontSize: 84, color: on ? "#fff" : "rgba(255,255,255,.35)" }}>{on ? i + 1 : "?"}</div>); })}
      </div>
      <div style={{ display: "none" }}>{n}</div>
    </div>
  );
};

const NotIt: React.FC = () => {
  const t = useT(), b = 33.3; const L: [string, number][] = [["ГРИПП", 29.84], ["ЧУМА", 30.65], ["ЯД", 31.6]]; if (t < 29.8 || t > b) return null;
  return (
    <div style={{ position: "absolute", left: 60, top: 168, opacity: interpolate(t, [b - .2, b], [1, 0], clamp), textShadow: TS }}>
      {L.map(([w, x]) => t >= x && (
        <div key={w} style={{ position: "relative", display: "table", fontFamily: "Oswald", fontWeight: 700, fontSize: 92, lineHeight: 1.16, letterSpacing: 3, color: t > x + .32 ? "rgba(255,255,255,.55)" : "#fff",
          transform: `translateX(${interpolate(t, [x, x + .2], [-70, 0], { ...clamp, easing: out3 })}px)`, opacity: interpolate(t, [x, x + .12], [0, 1], clamp) }}>{w}
          <div style={{ position: "absolute", left: -10, right: -10, top: "54%", height: 11, background: HOT, borderRadius: 5, transformOrigin: "left", transform: `rotate(-3deg) scaleX(${interpolate(t, [x + .26, x + .42], [0, 1], { ...clamp, easing: out3 })})` }} />
        </div>))}
      {t > 32.3 && <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 48, color: SAND, marginTop: 10 }}>{type("ПРИЧИНА: ???", t, 32.3, 20)}</div>}
    </div>
  );
};

/** Цепочка причин: плашки появляются по словам. */
const Chain: React.FC<{ items: [string, number, string?][]; b: number; top?: number }> = ({ items, b, top = 184 }) => {
  const t = useT(); if (t < items[0][1] || t > b) return null;
  return (
    <div style={{ position: "absolute", left: 60, top, display: "flex", alignItems: "center", gap: 14, opacity: interpolate(t, [b - .2, b], [1, 0], clamp) }}>
      {items.map(([w, x, c], i) => t >= x && (
        <React.Fragment key={w}>
          {i > 0 && <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 60, color: "#fff", textShadow: TS, opacity: interpolate(t, [x, x + .15], [0, 1], clamp) }}>→</div>}
          <div style={{ padding: "8px 24px 12px", borderRadius: 16, background: c ?? INK, border: "3px solid rgba(255,255,255,.35)", fontFamily: "Oswald", fontWeight: 700, fontSize: 62, lineHeight: 1.15, color: "#fff", letterSpacing: 1,
            transform: `scale(${interpolate(t, [x, x + .2], [1.5, 1], { ...clamp, easing: out3 })})`, opacity: interpolate(t, [x, x + .1], [0, 1], clamp) }}>{w}</div>
        </React.Fragment>))}
    </div>
  );
};

const Times10: React.FC = () => {
  const t = useT(), a = 40.1, b = 42.0; if (t < a || t > b) return null;
  const v = Math.round(interpolate(t, [40.45, 41.3], [1, 10], { ...clamp, easing: Easing.in(Easing.quad) }));
  return <div style={{ position: "absolute", left: 0, right: 0, top: 165, textAlign: "center", opacity: vis(t, a, b), textShadow: TS }}>
    <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, color: SAND, letterSpacing: 6 }}>МЫШЕЙ ЗА ГОД</div>
    <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 250 + v * 4, lineHeight: 1.06, color: v >= 10 ? HOT : "#fff", transform: `scale(${v >= 10 ? 1 + .1 * Math.exp(-(t - 41.3) * 9) : 1})` }}>×{v}</div></div>;
};

const Name: React.FC = () => {
  const t = useT(), a = 53.95, b = 57.18; if (t < a || t > b) return null; const w = "SIN NOMBRE";
  const ru = interpolate(t, [56.5, 56.75], [0, 1], { ...clamp, easing: out3 });
  return <div style={{ position: "absolute", left: 0, right: 0, top: 190, textAlign: "center", opacity: interpolate(t, [b - .25, b], [1, 0], clamp), textShadow: TS }}>
    <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, color: SAND, letterSpacing: 8, opacity: vis(t, a, b) }}>ИМЯ ВИРУСА</div>
    <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 168, lineHeight: 1.12, color: "#fff", letterSpacing: 6, whiteSpace: "pre" }}>
      {[...w].map((c, i) => { const x = 54.55 + i * .045, k = interpolate(t, [x, x + .25], [0, 1], { ...clamp, easing: out3 }); return <span key={i} style={{ display: "inline-block", opacity: k * (1 - .62 * ru), transform: `translateY(${(1 - k) * 60}px)`, whiteSpace: "pre" }}>{c}</span>; })}
    </div>
    <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 104, lineHeight: 1.1, color: "#FFD23F", opacity: ru, transform: `scale(${1.4 - .4 * ru})` }}>«БЕЗ ИМЕНИ»</div>
  </div>;
};

const Years: React.FC = () => {
  const t = useT(), a = 62.95, b = 67.55; if (t < a || t > b) return null;
  const v = Math.round(interpolate(t, [63.1, 65.2], [1959, 1993], { ...clamp, easing: Easing.inOut(Easing.quad) })), p = (v - 1959) / 34;
  return <div style={{ position: "absolute", left: 60, right: 60, top: 170, opacity: vis(t, a, b), textShadow: TS }}>
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
      <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 150, lineHeight: 1, color: "#fff", fontVariantNumeric: "tabular-nums" }}>{v}</div>
      <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, color: v >= 1993 ? HOT : SAND, paddingBottom: 14, textAlign: "right" }}>{v - 1959} {[11, 12, 13, 14].includes((v - 1959) % 100) ? "лет" : (v - 1959) % 10 === 1 ? "год" : [2, 3, 4].includes((v - 1959) % 10) ? "года" : "лет"}<br />рядом с людьми</div>
    </div>
    <div style={{ height: 12, borderRadius: 6, background: "rgba(255,255,255,.2)", marginTop: 14 }}><div style={{ height: 12, borderRadius: 6, width: `${p * 100}%`, background: HOT }} /></div>
  </div>;
};

const Cruise: React.FC = () => {
  const t = useT(), a = 70.8, b = 72.98; if (t < a || t > b) return null;
  const n = Math.round(interpolate(t, [70.94, 71.6], [0, 13], clamp)), m = Math.round(interpolate(t, [72.2, 72.5], [0, 3], clamp));
  const box = (v: number, l: string, c: string, o: number) => <div style={{ opacity: o, flex: 1 }}><div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 190, lineHeight: 1, color: c }}>{v}</div><div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, color: "#fff" }}>{l}</div></div>;
  return <div style={{ position: "absolute", left: 60, width: 860, top: 176, display: "flex", gap: 40, opacity: vis(t, a, b), textShadow: TS }}>
    {box(n, "заболевших", "#fff", 1)}{box(m, "погибших", HOT, interpolate(t, [72.12, 72.25], [0, 1], clamp))}</div>;
};

const Russia: React.FC = () => {
  const t = useT(), a = 76.3, b = 78.15; if (t < a || t > b) return null;
  const v = Math.round(interpolate(t, [76.38, 77.15], [0, 3300], { ...clamp, easing: Easing.out(Easing.quad) }));
  return <div style={{ position: "absolute", left: 60, top: 170, opacity: vis(t, a, b), textShadow: TS }}>
    <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 170, lineHeight: 1.05, color: "#fff" }}>{v.toLocaleString("ru-RU").replace(/\u00a0|\u202f/g, " ")}{v >= 3300 ? "+" : ""}</div>
    <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 44, color: SAND }}>случаев в России · янв–окт 2025</div></div>;
};

const RULES: { a: number; b: number; h: string[]; timer?: [number, number, number, number] }[] = [
  { a: 79.12, b: 81.42, h: ["ОКНА", "НАСТЕЖЬ"], timer: [80.5, 81.4, 30, 0] },
  { a: 81.5, b: 83.12, h: ["МАСКА", "ПЕРЧАТКИ"] },
  { a: 83.2, b: 85.7, h: ["ХЛОРКА"], timer: [84.7, 85.7, 5, 0] },
  { a: 85.8, b: 87.8, h: ["ТРЯПКА"] },
];
const Rules: React.FC = () => {
  const t = useT(), i = RULES.findIndex((r) => t >= r.a && t < r.b); if (t < 79.12 || t > 87.8) return null;
  const cur = RULES.reduce((k, r, j) => (t >= r.a ? j : k), 0);
  const r = i >= 0 ? RULES[i] : null;
  let mm = "";
  if (r?.timer) { const [x, y, from, to] = r.timer; const s = Math.round(interpolate(t, [x, y - .1], [from * 60, to], { ...clamp, easing: Easing.inOut(Easing.quad) })); mm = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }
  return <div style={{ position: "absolute", left: 52, top: 168, textShadow: TS }}>
    <div style={{ display: "flex", gap: 10 }}>{RULES.map((q, j) => <div key={j} style={{ width: 62, height: 12, borderRadius: 6, background: j < cur ? "#fff" : j === cur ? "#5BE08A" : "rgba(255,255,255,.3)" }} />)}</div>
    {r && <div style={{ marginTop: 14, opacity: vis(t, r.a, r.b, .22, .1), transform: `translateX(${interpolate(t, [r.a, r.a + .22], [-60, 0], { ...clamp, easing: out3 })}px)` }}>
      <div style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 150, lineHeight: .98, color: "#5BE08A" }}>{i + 1}</div>
      {r.h.map((l) => <div key={l} style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 68, lineHeight: 1.14, color: "#fff", letterSpacing: 1 }}>{l}</div>)}
      {r.timer && t >= r.timer[0] - .35 && <div style={{ display: "inline-block", marginTop: 12, padding: "4px 18px 6px", borderRadius: 12, background: INK, border: "3px solid #5BE08A", fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 56, color: "#fff" }}>{mm}</div>}
    </div>}
  </div>;
};

/** Стрелки к кнопке «Поделиться». */
const Share: React.FC = () => {
  const t = useT(), a = 88.0, b = 90.0; if (t < a || t > b) return null;
  return <div style={{ position: "absolute", right: 150, top: 1140, opacity: vis(t, a, b), display: "flex", gap: 6 }}>
    {[0, 1, 2].map((i) => <svg key={i} width={64} height={96} style={{ opacity: .35 + .65 * Math.max(0, Math.sin((t - a) * 9 - i * .9)) }}><path d="M10 8 L52 48 L10 88" fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" /></svg>)}
  </div>;
};

const Vignette: React.FC = () => (<>
  <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 62% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,.42) 100%)" }} />
  <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.38) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 60%, rgba(0,0,0,.34) 74%, rgba(0,0,0,.30) 100%)" }} />
</>);

/** начало слова сценария № i с запасом в полкадра — положение субтитров не зависит от диктора */
const at = (i: number) => WORDS[i].start - .5 / FPS;
const HIDE_SUB: [number, number][] = [[at(6), at(9)], [at(110), at(112)]]; // здесь слова уже стоят крупным титром

export const Hanta1: React.FC<{ withAudio?: boolean; stills?: boolean }> = ({ withAudio = false, stills = false }) => {
  useFonts();
  const f = useCurrentFrame(), t = f / FPS;
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      {SH.map((s, i) => {
        const next = SH[i + 1], tail = next && tr(next.id) === "cross" ? CROSS : 0;
        const from = F(s.t0), dur = F(s.t1) - from + tail;
        // «cross» кладёт новый план поверх старого — порядок в массиве уже правильный
        return <Sequence key={s.id} from={from} durationInFrames={dur} layout="none"><ShotLayer s={s} next={next} stills={stills} /></Sequence>;
      })}
      <Vignette />
      <FlashLayer f={f} />
      <Slam a={-0.3} b={1.66} y={210} size={132}>НЕ БЕРИ</Slam>
      <Slam a={-0.3} b={1.66} y={336} size={236} color={HOT} ls={4}>ВЕНИК</Slam>
      <Slam a={2.28} b={3.32} y={1262} size={104}>НЕ БЕРИ</Slam>
      <Slam a={2.66} b={3.32} y={1366} size={176} color={HOT} ls={4}>ВЕНИК</Slam>
      <Survive />
      <Stampf a={7.8} b={10.62} big="МАЙ 1993" small="пустыня Нью-Мексико, США" />
      <Stampf a={10.72} b={12.84} big="19 ЛЕТ" small="бегает марафоны" />
      <Stampf a={13.0} b={14.7} big="14 МАЯ" small="дорога на похороны" />
      <Breath />
      <Cases />
      <NotIt />
      <Chain items={[["ДОЖДИ", 36.24, "rgba(40,96,150,.82)"], ["ОРЕХИ", 37.88, "rgba(150,92,30,.88)"], ["МЫШИ", 38.82, "rgba(214,50,34,.92)"]]} b={40.0} />
      <Times10 />
      <Stampf a={44.66} b={45.78} big="ИЮНЬ 1993" small="анализы крови" />
      <Slam a={45.86} b={46.56} y={1296} size={190} color="#F5C518" ls={6}>ЕСТЬ!</Slam>
      <Slam a={46.6} b={47.58} y={206} size={166} color="#fff" ls={2}>ХАНТАВИРУС</Slam>
      <Chain items={[["СЛЕД", 50.44], ["ПЫЛЬ", 51.75, "rgba(150,92,30,.88)"], ["ВДОХ", 52.9, "rgba(214,50,34,.92)"]]} b={53.8} />
      <Name />
      <Stampf a={59.7} b={62.8} big="1959" small="архив тканей" />
      <Years />
      <Stampf a={67.95} b={70.72} big="2026" small="Атлантика, круизный лайнер" />
      <Cruise />
      <Stampf a={73.25} b={76.2} big="РОССИЯ" small="мышиная лихорадка (ГЛПС)" />
      <Russia />
      <Rules />
      <Share />
      {!HIDE_SUB.some(([a, b]) => t >= a && t < b) && <Karaoke words={CW} accents={ACCENTS} centerY={t >= at(197) && t < at(201) ? 1512 : t >= at(215) ? 1440 : t >= at(153) && t < at(159) ? 1285 : 1400} fontSize={74} />}
      {withAudio && <Audio src={staticFile("audio/hanta1.wav")} />}
    </AbsoluteFill>
  );
};
