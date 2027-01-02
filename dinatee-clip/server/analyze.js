// Поиск моментов на сервере: звук достаёт ffmpeg, остальное делает shared/moments.js
import fs from "node:fs";
import { ff, loudness, probe } from "./media.js";
import { all, first, ask, transcribe, team } from "./ai.js";
import { findMoments } from "../shared/moments.js";
import { at } from "./config.js";

export { consensus, energy, fit, peaks } from "../shared/moments.js";
let n = 0;
export async function analyze(file, channel, opts) {
  const info = await probe(file);
  const hear = async (a, b, stage) => {
    const mp3 = at("tmp", `stt-${process.pid}-${Date.now()}-${n++}.mp3`);
    try { await ff(["-ss", String(a), "-t", String(b - a), "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", mp3]); return await first("stt", (ai) => transcribe(ai, mp3, stage, channel.lang)); } finally { fs.rmSync(mp3, { force: true }); }
  };
  return findMoments({ duration: info.duration, audio: info.audio, loudness: () => loudness(file), hear, ai: { team, all, first, ask } }, channel, opts);
}
