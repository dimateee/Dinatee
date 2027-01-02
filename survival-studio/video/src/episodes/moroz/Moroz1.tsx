import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { chunk, Word } from "../../captions/Karaoke";
import data from "../../captions/moroz1.words.json";
import shots from "../../captions/moroz1.shots.json";
import { SUB } from "../../style/palette";
import { useFonts } from "../../useFonts";

/*
 * «Дед Мороз ушёл час назад». Клипы из Blender (blender/moroz/shots.py → clips.py), здесь — склейки, субтитры, звук.
 * Субтитры: y 1080–1260, x 120–900, белые с тёмной обводкой, не больше одного цветного слова на фразу.
 */
export const FPS = 30;
type W = Word & { who: "K" | "D" };
const RAW = (data as { words: W[] }).words;
const SH = shots as { id: string; t0: number; t1: number }[];
const F = (t: number) => Math.round(t * FPS);
export const MOROZ1_FRAMES = F(SH[SH.length - 1].t1);

// реплики гостя — с тире в начале
const WORDS: W[] = RAW.map((w, i) => ({ ...w, word: w.who === "D" && RAW[i - 1]?.who !== "D" ? `— ${w.word}` : w.word }));
const ACC: [string, number, "yellow" | "red"][] = [
  ["звонит", 1, "yellow"], ["шуба", 1, "yellow"], ["мешок", 1, "yellow"], ["валенки", 1, "yellow"], ["мокрые", 1, "yellow"], ["остались", 1, "red"], ["всё", 1, "red"],
  ["шёпот", 1, "yellow"], ["ещё", 2, "red"], ["шапке", 1, "red"], ["замок", 1, "yellow"], ["улыбается", 1, "yellow"], ["босиком", 1, "red"],
];
const clean = (s: string) => s.toLowerCase().replace(/[^а-яё-]/g, "");
const ACCENTS: Record<number, "yellow" | "red"> = Object.fromEntries(ACC.map(([w, n, c]) => {
  let k = 0; const i = WORDS.findIndex((x) => clean(x.word) === w && ++k === n);
  if (i < 0) throw new Error(`нет слова «${w}» №${n}`);
  return [i, c];
}));
// фраза не тянется через склейку: слова договорены — на следующем плане её уже нет
const CUTS = SH.map((s) => F(s.t0));
const PH = chunk(WORDS, FPS).map((p, i) => {
  const end = F(WORDS[p.lines.flat().slice(-1)[0]].end), cut = CUTS.find((c) => c >= end - 2 && c < p.to);
  return { ...p, from: i === 0 ? 0 : p.from, to: cut ?? p.to };
});
// для subtitles.srt: ровно те фразы и кадры, что на экране (scripts/srt.mjs)
export const PHRASES = PH.map((p) => ({ from: p.from, to: p.to, lines: p.lines.map((l) => l.map((i) => WORDS[i].word).join(" ")) }));
PH.forEach((p) => { if (p.lines.flat().filter((i) => ACCENTS[i]).length > 1) throw new Error("два цветных слова: " + p.lines.flat().map((i) => WORDS[i].word).join(" ")); });
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out3 = Easing.bezier(0.16, 1, 0.3, 1);

const Subs: React.FC = () => {
  const f = useCurrentFrame();
  const k = PH.findIndex((p) => f >= p.from && f < p.to);
  if (k < 0) return null;
  const p = PH[k], text = p.lines.map((l) => l.map((i) => WORDS[i].word).join(" "));
  const longest = Math.max(...text.map((t) => t.length));
  const size = Math.min(k === 0 ? 92 : 82, Math.floor(760 / (longest * 0.655)));
  const sc = k === 0 ? 1 : interpolate(f - p.from, [0, 4], [0.93, 1], { ...clamp, easing: out3 });
  return (
    <div style={{ position: "absolute", left: 120, width: 780, top: 1080, height: 180, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, transform: `scale(${sc})` }}>
      {p.lines.map((line, li) => (
        <div key={li} style={{ display: "flex", gap: size * 0.26, lineHeight: 1, whiteSpace: "nowrap" }}>
          {line.map((i) => (
            <span key={i} style={{
              fontFamily: "Inter Display", fontWeight: 900, fontSize: size, textTransform: "uppercase", letterSpacing: 0.3,
              color: ACCENTS[i] ? SUB[ACCENTS[i]] : "#FFFFFF", WebkitTextStroke: "9px #0A0C12", paintOrder: "stroke fill", textShadow: "0 4px 16px rgba(0,0,0,.75)",
            }}>{WORDS[i].word}</span>
          ))}
        </div>
      ))}
    </div>
  );
};

// толчки картинки: звонок, обрыв света, «босиком», последний звонок
const HITS: [number, number][] = [[2.06, 0.5], [20.9, 0.8], [43.68, 1], [46.2, 0.9]];
const Clip: React.FC<{ id: string; t0: number }> = ({ id, t0 }) => {
  const f = useCurrentFrame() + F(t0);
  const h = HITS.reduce((a, [t, p]) => { const q = f - F(t); return q >= 0 && q < 10 ? a + p * Math.exp(-q / 2.6) * Math.cos(q * 2.3) : a; }, 0);
  return (
    <AbsoluteFill style={{ transform: `translate(0px, ${h * 9}px) scale(${1 + Math.abs(h) * 0.016})` }}>
      <OffthreadVideo muted src={staticFile(`moroz/clips/${id}.mp4`)} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
    </AbsoluteFill>
  );
};

export const Moroz1: React.FC<{ withAudio: boolean }> = ({ withAudio }) => {
  useFonts();
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {SH.map((s) => (
        <Sequence key={s.id} from={F(s.t0)} durationInFrames={F(s.t1) - F(s.t0)} name={s.id}><Clip id={s.id} t0={s.t0} /></Sequence>
      ))}
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0) 50%, rgba(0,0,0,.30) 60%, rgba(0,0,0,.30) 66%, rgba(0,0,0,0) 78%)" }} />
      <Subs />
      {withAudio && <Audio src={staticFile("moroz/mix.wav")} />}
    </AbsoluteFill>
  );
};
