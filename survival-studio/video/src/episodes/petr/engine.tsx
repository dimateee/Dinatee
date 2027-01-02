import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import data from "../../captions/petr1.words.json";
import warp from "../../captions/petr1.warp.json";
import { clamp, lerp, outB, wob } from "./lib";
import type { Mouth } from "./Face";

export const FPS = 30;
export const F = (t: number) => Math.round(t * FPS);
export type Wd = { word: string; who: "N" | "C" | "P"; phrase: number; start: number; end: number };
export const WORDS = (data as { words: Wd[] }).words;
export const PHR = (data as { phrases: { who: string; text: string; start: number; end: number }[] }).phrases;
export const DUR = (data as { duration: number }).duration;
/* Карта времени: планы нарисованы в секундах первого диктора (words_base.json), слова и монтаж — в секундах нынешнего. */
const AW = warp as [number, number][], mp = (x: number, a: 0 | 1, b: 0 | 1) => { let i = AW.findIndex((q) => q[a] > x); if (i < 0) i = AW.length - 1; i = Math.max(1, i); const p = AW[i - 1], q = AW[i]; return p[b] + ((x - p[a]) / Math.max(1e-6, q[a] - p[a])) * (q[b] - p[b]); };
/** кадр анимации → кадр ролика и обратно */
export const toFilm = (f: number) => mp(f / FPS, 0, 1) * FPS, toAnim = (f: number) => mp(f / FPS, 1, 0) * FPS;

/* Губы: буквы раскладываются по длине слова, гласная открывает рот, м/б/п смыкают */
const V: Record<string, [number, number]> = { а: [0.95, 1.05], я: [0.85, 1.05], о: [0.72, 0.72], ё: [0.7, 0.74], у: [0.4, 0.52], ю: [0.4, 0.56], е: [0.55, 1.08], э: [0.6, 1.08], и: [0.36, 1.18], ы: [0.42, 1.1], м: [0, 0.9], б: [0, 0.9], п: [0, 0.9], ф: [0.1, 0.95], в: [0.12, 0.95] };
const SEQ: Record<string, { t: number; o: number; w: number }[]> = { C: [], P: [], N: [] };
WORDS.forEach((w) => { const L = w.word.toLowerCase().replace(/[^а-яё]/g, "").split("").filter((c) => !"ьъ".includes(c)), d = (w.end - w.start) / Math.max(1, L.length); SEQ[w.who].push({ t: w.start - 0.05, o: 0, w: 0.95 }); L.forEach((c, i) => { const v = V[c] ?? [0.2, 0.95]; SEQ[w.who].push({ t: w.start + (i + 0.5) * d, o: v[0], w: v[1] }); }); SEQ[w.who].push({ t: w.end + 0.06, o: 0, w: 0.95 }); });
Object.values(SEQ).forEach((a) => a.sort((p, q) => p.t - q.t));
export const talk = (who: "C" | "P", f: number, loud = 1): Mouth => {
  const at = (t: number) => { const a = SEQ[who]; let i = a.findIndex((q) => q.t > t); if (i <= 0) return { o: 0, w: 0.95 }; const p = a[i - 1], q = a[i]; if (q.t - p.t > 0.4) return { o: 0, w: 0.95 }; const k = (t - p.t) / Math.max(1e-3, q.t - p.t), e = k * k * (3 - 2 * k); return { o: lerp(p.o, q.o, e), w: lerp(p.w, q.w, e) }; };
  const t = toFilm(f) / FPS + 0.03, a = at(t - 0.033), b = at(t), c = at(t + 0.033);
  return { open: ((a.o + 2 * b.o + c.o) / 4) * loud, w: (a.w + 2 * b.w + c.w) / 4 };
};
export const speaking = (who: string, f: number) => PHR.some((p) => p.who === who && f >= F(p.start) - 1 && f <= F(p.end) + 1);

/** камера: центр кадра (540,960), z — крупность, дрожь по желанию */
export const Cam: React.FC<{ x?: number; y?: number; z?: number; r?: number; sh?: number; f: number; children: React.ReactNode }> = ({ x = 540, y = 960, z = 1, r = 0, sh = 0, f, children }) => (
  <g transform={`translate(${540 + wob(f, 2.1) * sh},${960 + wob(f, 2.7, 1.3) * sh}) rotate(${r + wob(f, 1.9, 2) * sh * 0.05}) scale(${z}) translate(${-x},${-y})`}>{children}</g>
);
/** толчок крупности: быстрый вход и затухание */
export const punch = (f: number, at: number, k = 0.12, d = 9) => { const q = f - at; return q < 0 ? 0 : q < 3 ? k * (q / 3) : k * Math.exp(-(q - 3) / d) + 0; };
export const hit = (f: number, at: number, p = 14) => { const q = f - at; return q < 0 || q > 14 ? 0 : p * Math.exp(-q / 3.4); };
export const breathe = (f: number, sp = 0.13, ph = 0) => Math.sin(f * sp + ph);

/** Шаг на камеру: каждая стопа стоит в своей точке мира, на экране неподвижна, пока опорная. */
export const walk = (f: number, o: { z0: number; step: number; per: number; n: number; t0: number; hor: number; C: number; S: number }) => {
  const k = Math.min(o.n, Math.max(0, (f - o.t0) / o.per)), i = Math.min(o.n - 1, Math.floor(k)), u = k >= o.n ? 1 : k - i, e = u < 0.12 ? 0 : u > 0.82 ? 1 : (() => { const q = (u - 0.12) / 0.7; return q * q * (3 - 2 * q); })();
  const pos = (j: number) => o.z0 - j * o.step; // куда ставит ногу шаг j
  const foot = (par: number) => { const mov = i % 2 === par; const last = mov ? Math.max(0, i - 1) : i; const from = i === 0 ? o.z0 : pos(last); if (!mov) return { z: i === 0 ? o.z0 : pos(i), up: 0 }; return { z: lerp(from, pos(i + 1), e), up: Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.12) / 0.7))) }; };
  const A = foot(0), B = foot(1), zb = (A.z + B.z) / 2, Y = (z: number) => o.hor + o.C / z, s = o.S / zb;
  const ft = (q: { z: number; up: number }, off: number) => ({ dx: off * (o.S / q.z / s - 1), dy: (Y(q.z) - Y(zb)) / s - q.up * 46, k: o.S / q.z / s });
  const a = ft(A, -96), b = ft(B, 96), land = k < o.n ? Math.abs(u - 0.82) < 0.05 : false;
  return { s, y: Y(zb), step: { lx: a.dx, ly: a.dy, rx: b.dx, ry: b.dy, ls: a.k, rs: b.k }, sway: Math.sin(Math.PI * k) * (i % 2 ? 1 : -1) * (k >= o.n ? 0 : 1), bob: Math.abs(Math.sin(Math.PI * k)), land, k };
};

/* Субтитры: y 1080–1260, x 120–900; слово появляется, когда звучит; один цвет на фразу */
const ACC: [number, string, "y" | "r"][] = [[0, "Первого", "y"], [1, "казнь", "r"], [2, "трещит", "y"], [3, "замке", "y"], [4, "снег", "y"], [5, "великан", "y"], [6, "замотано", "y"], [7, "Стой", "r"], [8, "Пароль", "y"], [9, "Забыл", "y"], [10, "Открывай", "y"], [12, "ружьё", "y"], [13, "стреляю", "r"], [14, "шарф", "y"], [15, "Рывок", "r"], [16, "Усы", "y"], [17, "Глаза", "y"], [18, "Царь", "r"], [19, "дрожат", "y"], [20, "стучат", "y"], [21, "Узнал", "y"], [22, "Открывай", "r"], [23, "приказ", "r"], [24, "царю", "r"], [25, "штык", "r"], [26, "закрыл", "y"], [27, "пароля", "y"], [28, "не", "r"], [29, "руку", "y"], [30, "плечу", "y"], [31, "царя", "y"], [32, "врага", "y"], [33, "выдохнул", "y"], [34, "ворота", "y"], [35, "пароль-то", "y"], [36, "сказал", "r"]];
const COL = { y: "#FFD93B", r: "#FF4136" }, cl = (s: string) => s.replace(/[^А-Яа-яЁё-]/g, "");
export const SUBS = PHR.map((p, i) => {
  const ws = WORDS.filter((w) => w.phrase === i).map((w, j) => ({ ...w, txt: (j === 0 && p.who !== "N" && PHR[i - 1]?.who !== p.who ? "— " : "") + w.word.replace(/ —$/, " —") })), tot = ws.reduce((a, w) => a + w.txt.length + 1, 0); let cut = ws.length;
  if (tot > 15 && ws.length > 1) { let best = 1e9, acc = 0; ws.slice(0, -1).forEach((w, j) => { acc += w.txt.length + 1; const m = Math.max(acc, tot - acc); if (m < best) { best = m; cut = j + 1; } }); }
  const ac = ACC.find((a) => a[0] === i); return { i, from: F(p.start), to: F(Math.min(PHR[i + 1]?.start ?? p.end + 0.5, p.end + 0.45)), lines: [ws.slice(0, cut), ws.slice(cut)].filter((l) => l.length), ac };
});
export const Subs: React.FC<{ cuts: number[] }> = ({ cuts }) => {
  const f = useCurrentFrame(), s = SUBS.find((q) => f >= q.from && f < (cuts.find((c) => c >= F(PHR[q.i].end) - 1 && c < q.to) ?? q.to)); if (!s) return null;
  const long = Math.max(...s.lines.map((l) => l.map((w) => w.txt).join(" ").length)), size = Math.min(104, Math.floor(770 / (long * 0.69))), sx = 1.06;
  return <div style={{ position: "absolute", left: 120, width: 780, top: 1076, height: 184, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>{s.lines.map((l, li) => <div key={li} style={{ display: "flex", gap: size * 0.27, lineHeight: 1, whiteSpace: "nowrap", transform: `scaleX(${sx})` }}>{l.map((w, wi) => { const q = f - F(w.start) + 1, on = q >= 0 || s.i === 0 && li === 0 && wi === 0, c = s.ac && cl(w.word) === s.ac[1] ? COL[s.ac[2]] : "#fff"; return <span key={wi} style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: size, textTransform: "uppercase", color: c, opacity: on ? 1 : 0, transform: `scale(${on ? interpolate(q, [0, 4], [0.7, 1], { ...clamp, easing: outB }) : 0.7})`, WebkitTextStroke: `${Math.round(size * 0.17)}px #140a08`, paintOrder: "stroke fill", filter: "drop-shadow(0 6px 0 rgba(20,10,8,.9))" }}>{w.txt}</span>; })}</div>)}</div>;
};

/** для scripts/srt.mjs */
export const PHRASES = SUBS.map((s) => ({ from: s.from, to: s.to, lines: s.lines.map((l) => l.map((w) => w.txt).join(" ")) }));
