import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame } from "remotion";
import { useFonts } from "../../useFonts";

/*
 * Новогоднее милое видео для Киры (личное, не для канала). Фото/видео — в public/kira/ (gitignore, в репозиторий не кладём).
 * Музыка своя: tools/xmas_music.py → public/audio/kira_music.wav (96 BPM, такт 2,5 с).
 */
const FPS = 30, BEAT = 60 / 96;
export const KIRA_FRAMES = 84 * FPS;

type Item = { src: string; beats: number; video?: boolean; land?: boolean; note?: string };
type Sec = { key: "intro" | "A" | "B" | "C" | "F"; label: string; items: Item[] };
const P = (n: number, beats: number, land = false, note?: string): Item => ({ src: `kira/p${n}.jpg`, beats, land, note });
const V = (n: number, beats: number, land = false): Item => ({ src: `kira/v${n}.mp4`, beats, video: true, land });
const SECS: Sec[] = [
  { key: "intro", label: "", items: [{ src: "", beats: 4 }, P(45, 8, false, "28.10.2025"), V(2, 4)] },
  { key: "A", label: "как всё начиналось ♡", items: [P(2, 3, true), P(12, 3), P(13, 3), P(14, 3), P(9, 3), V(1, 6), P(3, 3, true), P(4, 3, true), P(18, 3), P(27, 2, true)] },
  { key: "B", label: "мы — самые смешные", items: [P(29, 2, true), P(54, 2), P(61, 2), P(62, 2), P(63, 2), P(65, 2), V(3, 6, true), P(57, 2, true, "☀"), P(58, 2, true), P(66, 2), P(90, 2, true), P(94, 2), P(47, 2), P(46, 2)] },
  { key: "C", label: "и самые нежные", items: [P(21, 4), P(23, 4), P(35, 4), P(33, 4, true), P(41, 4), P(56, 4, true), P(51, 4), P(42, 4)] },
  { key: "F", label: "впереди — ещё больше", items: [P(68, 3), P(16, 3, true), P(98, 3), P(40, 3, true), P(39, 4)] },
];
type Slot = Item & { sec: Sec["key"]; label: string; t0: number; t1: number; idx: number };
const SLOTS: Slot[] = (() => {
  const out: Slot[] = []; let t = 0;
  for (const s of SECS) s.items.forEach((it, i) => { out.push({ ...it, sec: s.key, label: s.label, t0: t, t1: t + it.beats * BEAT, idx: i }); t += it.beats * BEAT; });
  return out;
})();
const END = SLOTS[SLOTS.length - 1].t1; // ≈80 с — финальная открытка

const sm = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
const spring = (x: number) => { const c = Math.min(1, Math.max(0, x)); return 1 - Math.exp(-6 * c) * Math.cos(9 * c); };
const HAND = "Caveat";

const Night: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 30%, #23305E 0%, #121A3A 55%, #070B1C 100%)" }}>
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs><filter id="bk"><feGaussianBlur stdDeviation="14" /></filter></defs>
      {Array.from({ length: 26 }, (_, i) => {
        const x = random(`bx${i}`) * 1080, y = 300 + random(`by${i}`) * 1500, r = 30 + random(`br${i}`) * 70;
        const c = ["#FFC86A", "#FF7A8A", "#8AE0A0", "#FFE6A8", "#C8A0FF"][i % 5];
        return <circle key={i} cx={x + Math.sin(frame / 90 + i) * 20} cy={y} r={r} fill={c} opacity={0.12 + 0.1 * Math.sin(frame / 25 + i * 1.7)} filter="url(#bk)" />;
      })}
    </svg>
  </AbsoluteFill>
);
const Garland: React.FC<{ frame: number }> = ({ frame }) => {
  const pts = Array.from({ length: 13 }, (_, i) => { const x = -40 + i * 97; return [x, 70 + Math.sin((i / 12) * Math.PI * 3) * 0 + 70 * Math.sin(((i % 4) / 4) * Math.PI)] as const; });
  const cols = ["#FF4A5A", "#FFD24A", "#4AD88A", "#4AB0FF", "#FF8AD0"];
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs><filter id="gl"><feGaussianBlur stdDeviation="9" /></filter></defs>
      <path d={`M -60 60 Q 75 190 210 70 T 480 70 T 750 70 T 1020 70 T 1290 70`} fill="none" stroke="#1E2A1E" strokeWidth={5} />
      {pts.map(([x], i) => {
        const y = 60 + 64 * Math.sin(((x + 60) / 270) * Math.PI) ** 2;
        const on = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(frame / 6 - i * 0.9));
        const c = cols[i % 5];
        return (<g key={i} transform={`translate(${x + 60}, ${y + 14})`}>
          <circle r={28} fill={c} opacity={0.55 * on} filter="url(#gl)" />
          <rect x={-6} y={-16} width={12} height={10} rx={2} fill="#3A3A40" />
          <ellipse rx={10} ry={15} cy={4} fill={c} opacity={0.5 + 0.5 * on} />
          <ellipse rx={3.5} ry={6} cx={-3} cy={-1} fill="#FFFFFF" opacity={0.7 * on} />
        </g>);
      })}
    </svg>
  );
};
const Snow: React.FC<{ frame: number; n?: number }> = ({ frame, n = 140 }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
    {Array.from({ length: n }, (_, i) => {
      const sp = 1.2 + random(`sv${i}`) * 2.6, r = 2 + random(`sr${i}`) * 5;
      const y = ((random(`sy${i}`) * 2000 + frame * sp) % 2000) - 40;
      const x = random(`sx${i}`) * 1080 + Math.sin(frame / (30 + i % 20) + i) * 26;
      return <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.45 + 0.45 * random(`so${i}`)} />;
    })}
  </svg>
);
const Hearts: React.FC<{ frame: number; k: number }> = ({ frame, k }) => k <= 0 ? null : (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: k }}>
    {Array.from({ length: 14 }, (_, i) => {
      const p = ((frame / 160 + random(`hp${i}`)) % 1), x = 80 + random(`hx${i}`) * 920 + Math.sin(frame / 20 + i) * 30, y = 1950 - p * 2100, s = 0.6 + random(`hs${i}`) * 1.0;
      return <path key={i} transform={`translate(${x}, ${y}) scale(${s})`} d="M 0 12 C -30 -10 -18 -34 0 -18 C 18 -34 30 -10 0 12 Z" fill={i % 2 ? "#FF6A8A" : "#FFB0C4"} opacity={0.75 * Math.sin(p * Math.PI)} />;
    })}
  </svg>
);
const Media: React.FC<{ it: Slot; w: number; h: number; kb: number }> = ({ it, w, h, kb }) => (
  <div style={{ width: w, height: h, overflow: "hidden", background: "#111", position: "relative" }}>
    {it.video
      ? <Sequence from={Math.round(it.t0 * FPS)} layout="none"><OffthreadVideo src={staticFile(it.src)} muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.02 + 0.06 * kb})` }} /></Sequence>
      : <Img src={staticFile(it.src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.02 + 0.08 * kb})` }} />}
  </div>
);
/* полароид: белая рамка, широкое поле снизу с подписью от руки */
const Polaroid: React.FC<{ it: Slot; t: number; x: number; y: number; rot: number; scale?: number; from?: number }> = ({ it, t, x, y, rot, scale = 1, from = 1 }) => {
  const w = it.land ? 860 : 720, h = it.land ? 645 : 960;
  const e = spring((t - it.t0) / 0.55), kb = (t - it.t0) / Math.max(1.2, it.t1 - it.t0);
  return (
    <div style={{ position: "absolute", left: x - (w + 48) / 2, top: y - (h + 170) / 2, transform: `translate(${(1 - e) * 900 * from}px, ${(1 - e) * 200}px) rotate(${rot + (1 - e) * 18 * from}deg) scale(${scale})`,
      background: "#FBF8F2", padding: "24px 24px 0 24px", boxShadow: "0 24px 50px rgba(0,0,0,.45)", borderRadius: 6 }}>
      <Media it={it} w={w} h={h} kb={kb} />
      <div style={{ height: 146, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: HAND, fontWeight: 700, fontSize: 78, color: "#C8324A" }}>
        {it.note ?? "♡"}
      </div>
      <div style={{ position: "absolute", left: "50%", top: -26, width: 170, height: 52, marginLeft: -85, background: "rgba(255,230,160,.75)", transform: `rotate(${-rot * 1.5 - 3}deg)` }} />
    </div>
  );
};
const Label: React.FC<{ text: React.ReactNode; k: number; top?: number; size?: number }> = ({ text, k, top = 230, size = 96 }) => k <= 0 ? null : (
  <div style={{ position: "absolute", left: 40, right: 40, top, textAlign: "center", fontFamily: HAND, fontWeight: 700, fontSize: size, lineHeight: 1.0, color: "#FFFFFF",
    opacity: Math.min(1, k), transform: `translateY(${(1 - sm(k)) * 30}px)`, textShadow: "0 0 24px rgba(255,180,200,.8), 0 4px 0 rgba(0,0,0,.35)" }}>{text}</div>
);
const Fireworks: React.FC<{ t: number }> = ({ t }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
    {[[END, 300, 520, "#FFD24A"], [END + 0.5, 780, 420, "#FF7AA0"], [END + 1.1, 520, 640, "#8AE0FF"], [END + 1.8, 240, 380, "#FFFFFF"], [END + 2.4, 840, 600, "#FFD24A"]].map(([t0, cx, cy, c], j) => {
      const p = (t - (t0 as number)) / 1.6;
      if (p <= 0 || p >= 1) return null;
      return <g key={j}>{Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2, r = 260 * Math.sqrt(p) * (0.7 + 0.3 * random(`fw${j}${i}`));
        return <circle key={i} cx={(cx as number) + Math.cos(a) * r} cy={(cy as number) + Math.sin(a) * r + 140 * p * p} r={7 * (1 - p) + 2} fill={c as string} opacity={1 - p} />;
      })}</g>;
    })}
  </svg>
);

export const Kira: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const cur = SLOTS.find((s) => t >= s.t0 && t < s.t1);
  const sec = cur?.sec ?? "F";
  const secStart = SLOTS.find((s) => s.sec === sec)!.t0;
  const lk = (t - secStart - 0.2) / 0.6;
  return (
    <AbsoluteFill style={{ background: "#070B1C", overflow: "hidden" }}>
      <Night frame={frame} />
      {/* интро-титул */}
      {cur && cur.sec === "intro" && cur.idx === 0 && (<>
        <Label text="это наша история" k={(t - 0.3) / 0.8} top={760} size={120} />
        <Label text="❄" k={(t - 1.0) / 0.6} top={920} size={110} />
      </>)}
      {/* интро и A: одна карточка за раз, предыдущая улетает под неё */}
      {cur && (cur.sec === "intro" || cur.sec === "A") && cur.src && (() => {
        const prev = SLOTS[SLOTS.indexOf(cur) - 1];
        const rot = (cur.idx % 2 ? 3 : -3);
        return (<>
          {prev && prev.src && (prev.sec === "intro" || prev.sec === "A") && t - cur.t0 < 0.5 && <Polaroid it={prev} t={t} x={540} y={1000} rot={prev.idx % 2 ? 3 : -3} />}
          <Polaroid it={cur} t={t} x={540} y={1000} rot={rot} from={cur.idx % 2 ? -1 : 1} />
        </>);
      })()}
      {/* B и финал: карточки складываются в стопку */}
      {(sec === "B" || sec === "F" || t >= END) && SLOTS.filter((s) => s.sec === (t >= END ? "F" : sec) && t >= s.t0).map((s) => (
        <Polaroid key={s.src} it={s} t={t} x={540 + (random(`px${s.src}`) - 0.5) * 160} y={1000 + (random(`py${s.src}`) - 0.5) * 140} rot={(random(`pr${s.src}`) - 0.5) * 18}
          scale={sec === "F" || t >= END ? 0.86 : 0.9} from={s.idx % 2 ? -1 : 1} />
      ))}
      {/* C: на весь экран, мягкие наплывы */}
      {sec === "C" && cur && (() => {
        const prev = SLOTS[SLOTS.indexOf(cur) - 1];
        const fk = sm((t - cur.t0) / 0.8);
        const full = (it: Slot, o: number) => (
          <AbsoluteFill style={{ opacity: o }}>
            <Img src={staticFile(it.src)} style={{ position: "absolute", inset: -60, width: 1200, height: 2040, objectFit: "cover", filter: "blur(40px) brightness(.55)" }} />
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 1000, height: it.land ? 750 : 1333, overflow: "hidden", borderRadius: 28, boxShadow: "0 0 80px rgba(255,150,180,.35)" }}>
                <Img src={staticFile(it.src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.03 + 0.07 * (t - it.t0) / (it.t1 - it.t0)})` }} />
              </div>
            </AbsoluteFill>
          </AbsoluteFill>
        );
        return (<>{prev && prev.sec === "C" && full(prev, 1)}{full(cur, prev?.sec === "C" ? fk : sm((t - cur.t0) / 0.5))}
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(20,0,20,.55) 100%)" }} /></>);
      })()}
      <Garland frame={frame} />
      <Hearts frame={frame} k={sec === "C" ? sm(lk) : t >= END ? 1 : 0} />
      {cur && cur.label && <Label text={cur.label} k={lk} top={sec === "C" ? 190 : 230} size={sec === "C" ? 88 : 92} />}
      {/* счётчик дней на последней карточке */}
      {t >= END - 2.5 && t < END && (() => {
        const p = sm((t - (END - 2.5)) / 1.8), n = Math.round(429 * p);
        return <div style={{ position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", fontFamily: HAND, fontWeight: 700, color: "#FFFFFF", textShadow: "0 0 24px rgba(255,180,200,.9)" }}>
          <span style={{ fontSize: 150 }}>{n}</span><span style={{ fontSize: 80 }}> {n % 10 === 1 && n % 100 !== 11 ? "день" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дня" : "дней"} вместе</span></div>;
      })()}
      {/* финальная открытка */}
      {t >= END && (<>
        <AbsoluteFill style={{ background: `rgba(7,11,28,${0.8 * sm((t - END) / 0.6)})` }} />
        <Fireworks t={t} />
        <Label text="С Новым годом," k={(t - END) / 0.6} top={640} size={130} />
        <Label text={<>Кира <span style={{ color: "#FF4A6A", textShadow: "0 0 30px rgba(255,60,100,.9)" }}>♥</span></>} k={(t - END - 0.4) / 0.6} top={790} size={190} />
        <Label text="ты — мой самый лучший подарок" k={(t - END - 1.3) / 0.7} top={1080} size={84} />
        <Label text="429 дней вместе — и это только начало" k={(t - END - 2.0) / 0.7} top={1230} size={66} />
      </>)}
      <Snow frame={frame} />
      <AbsoluteFill style={{ background: "#000", opacity: 1 - sm(t / 0.8) + sm((t - 82.6) / 1.4), pointerEvents: "none" }} />
      <Audio src={staticFile("audio/kira_music.wav")} />
    </AbsoluteFill>
  );
};
