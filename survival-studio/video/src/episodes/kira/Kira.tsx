import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame } from "remotion";
import { useFonts } from "../../useFonts";

import data from "./kira_timeline.json";
import story from "./kira_story.json";

/*
 * Новогоднее милое видео для Киры (личное, не для канала). Фото/видео — в public/kira/ (gitignore, в репозиторий не кладём).
 * Музыка — из kira_timeline.json (`audio`): сейчас «Баста — Сансара» (public/audio/kira_sansara.mp3, не в репозитории);
 * раскладку строит tools/kira_timeline.py (пресеты ukrast / sansara). Раньше — «МАЯК X — Украсть тебя», 123 BPM;
 * смены кадров стоят на битах (kira_timeline.json, собран librosa). Старая своя мелодия: tools/xmas_music.py.
 */
const FPS = 30;
type Slot = { sec: string; kind: "title" | "single" | "full" | "pile"; label: string; src: string; video: boolean; land: boolean; note: string | null; t0: number; t1: number; idx: number };
type TL = { items: unknown[]; end: number; total: number; beats: number[]; audio?: string; audioStart?: number; fade?: number };
export const KIRA_FRAMES = Math.round(data.total * FPS);
export const KIRA_STORY_FRAMES = Math.round(story.total * FPS);
const FAV = [35, 69, 33, 41, 21, 9, 40, 56, 57, 71, 23, 65];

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
const Fireworks: React.FC<{ t: number; END: number; TOTAL: number }> = ({ t, END, TOTAL }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
    {Array.from({ length: Math.ceil((TOTAL - END) / 0.7) }, (_, j) => {
      const t0 = END + j * 0.7, cx = 180 + random(`fx${j}`) * 720, cy = 300 + random(`fy${j}`) * 1100, c = ["#FFD24A", "#FF7AA0", "#8AE0FF", "#FFFFFF", "#C8A0FF"][j % 5];
      const p = (t - t0) / 1.6;
      if (p <= 0 || p >= 1) return null;
      return <g key={j}>{Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2, r = 260 * Math.sqrt(p) * (0.7 + 0.3 * random(`fw${j}${i}`));
        return <circle key={i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r + 140 * p * p} r={7 * (1 - p) + 2} fill={c} opacity={(1 - p) * 0.9} />;
      })}</g>;
    })}
  </svg>
);
export const KiraStory: React.FC = () => <Kira tl={story as TL} />;
export const Kira: React.FC<{ tl?: TL }> = ({ tl = data as TL }) => {
  const SLOTS = tl.items as Slot[], END = tl.end, TOTAL = tl.total, BEATS = tl.beats, FADE = tl.fade ?? 8;
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const cur = SLOTS.find((x) => t >= x.t0 && t < x.t1);
  const last = SLOTS[SLOTS.length - 1];
  const sec = cur?.sec ?? last.sec, kind = cur?.kind ?? "pile";
  const secStart = SLOTS.find((x) => x.sec === sec)!.t0;
  const lk = (t - secStart - 0.2) / 0.6;
  let lb = 0; for (const b of BEATS) { if (b <= t) lb = b; else break; }
  const pulse = (kind === "pile" ? 0.025 : 0.012) * Math.exp(-(t - lb) * 9);
  const singleLike = cur && (cur.kind === "single" || (cur.kind === "title" && cur.src));
  return (
    <AbsoluteFill style={{ background: "#070B1C", overflow: "hidden" }}>
      <Night frame={frame} />
      {cur && cur.kind === "title" && !cur.src && (<>
        <Label text="это наша история" k={(t - 0.3) / 0.8} top={760} size={120} />
        <Label text="❄" k={(t - 1.0) / 0.6} top={920} size={110} />
      </>)}
      <AbsoluteFill style={{ transform: `scale(${1 + pulse})` }}>
        {singleLike && (() => {
          const prev = SLOTS[SLOTS.indexOf(cur!) - 1];
          return (<>
            {prev && prev.src && (prev.kind === "single" || prev.kind === "title") && t - cur!.t0 < 0.5 && <Polaroid it={prev} t={t} x={540} y={1010} rot={prev.idx % 2 ? 3 : -3} />}
            <Polaroid it={cur!} t={t} x={540} y={1010} rot={cur!.idx % 2 ? 3 : -3} from={cur!.idx % 2 ? -1 : 1} />
          </>);
        })()}
        {kind === "pile" && SLOTS.filter((x) => x.sec === sec && t >= x.t0).slice(-9).map((x) => (
          <Polaroid key={x.src + x.t0} it={x} t={t} x={540 + (random(`px${x.src}${x.t0}`) - 0.5) * 160} y={1010 + (random(`py${x.src}${x.t0}`) - 0.5) * 140} rot={(random(`pr${x.src}${x.t0}`) - 0.5) * 18}
            scale={0.88} from={x.idx % 2 ? -1 : 1} />
        ))}
        {kind === "full" && cur && (() => {
          const prev = SLOTS[SLOTS.indexOf(cur) - 1];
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
          const same = prev && prev.sec === cur.sec;
          return (<>{same && full(prev, 1)}{full(cur, same ? sm((t - cur.t0) / 0.8) : sm((t - cur.t0) / 0.5))}
            <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(20,0,20,.55) 100%)" }} /></>);
        })()}
      </AbsoluteFill>
      <Garland frame={frame} />
      <Hearts frame={frame} k={kind === "full" ? sm(lk) : t >= END ? 1 : 0} />
      {cur && cur.label && <Label text={cur.label} k={lk} top={kind === "full" ? 190 : 230} size={kind === "full" ? 88 : 92} />}
      {t >= END - 3.5 && t < END && (() => {
        const p = sm((t - (END - 3.5)) / 2.4), n = Math.round(429 * p);
        return <div style={{ position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", fontFamily: HAND, fontWeight: 700, color: "#FFFFFF", textShadow: "0 0 24px rgba(255,180,200,.9)" }}>
          <span style={{ fontSize: 150 }}>{n}</span><span style={{ fontSize: 80 }}> {n % 10 === 1 && n % 100 !== 11 ? "день" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дня" : "дней"} вместе</span></div>;
      })()}
      {t >= END && (<>
        {Array.from({ length: Math.ceil((TOTAL - END) / 2.4) }, (_, i) => FAV[i % FAV.length]).map((n, i) => {
          const t0 = END + 1.0 + i * 2.4, o = sm((t - t0) / 0.8) * (1 - sm((t - t0 - 2.4) / 0.8));
          return o > 0 && <Img key={i} src={staticFile(`kira/p${n}.jpg`)} style={{ position: "absolute", inset: 0, width: 1080, height: 1920, objectFit: "cover", opacity: o,
            transform: `scale(${1.05 + 0.05 * (t - t0) / 3.2})` }} />;
        })}
        <AbsoluteFill style={{ background: `rgba(7,11,28,${0.8 * sm((t - END) / 0.6) - 0.15 * sm((t - END - 1.0) / 1.0)})` }} />
        <Fireworks t={t} END={END} TOTAL={TOTAL} />
        <Label text="С Новым годом," k={(t - END) / 0.6} top={640} size={130} />
        <Label text={<>Кира <span style={{ color: "#FF4A6A", textShadow: "0 0 30px rgba(255,60,100,.9)" }}>♥</span></>} k={(t - END - 0.4) / 0.6} top={790} size={190} />
        <Label text="ты — мой самый лучший подарок" k={(t - END - 1.3) / 0.7} top={1080} size={84} />
        <Label text="429 дней вместе — и это только начало" k={(t - END - 2.0) / 0.7} top={1290} size={66} />
      </>)}
      <Snow frame={frame} />
      <AbsoluteFill style={{ background: "#000", opacity: 1 - sm(t / 0.8) + sm((t - (TOTAL - 2.0)) / 1.8), pointerEvents: "none" }} />
      <Audio src={staticFile(tl.audio ?? "audio/kira_song.mp3")} trimBefore={Math.round((tl.audioStart ?? 0) * FPS)} volume={(f) => 1 - sm((f / FPS - (TOTAL - FADE - 1)) / FADE)} />
    </AbsoluteFill>
  );
};
