// Обёртки над ffmpeg
import { spawn } from "node:child_process";
import { AsyncLocalStorage } from "node:async_hooks";
import { STEP } from "../shared/moments.js";

// Сигнал остановки текущей задачи доходит до всех программ и запросов внутри неё
export const task = new AsyncLocalStorage();
export const withTask = (signal) => { const s = [signal, task.getStore()].filter(Boolean); return s.length > 1 ? AbortSignal.any(s) : s[0]; };

export const running = new Set();
export function run(cmd, args, { onLine, stdin = "ignore", collect = false, signal } = {}) {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, args, { stdio: [stdin, "pipe", "pipe"], signal: withTask(signal) }); running.add(p);
    const out = []; let err = "", rest = "";
    p.stdout.on("data", (d) => { if (collect) out.push(d); else if (onLine) { rest += d; const l = rest.split(/\r?\n/); rest = l.pop(); l.forEach(onLine); } });
    p.stderr.on("data", (d) => { err = (err + d).slice(-4000); });
    p.on("error", (e) => { running.delete(p); fail(e.code === "ENOENT" ? new Error(`Не установлена программа ${cmd}`) : e); });
    p.on("close", (code) => { running.delete(p); if (code === 0) ok(collect ? Buffer.concat(out) : ""); else fail(new Error(`${cmd}: ${err.trim().split("\n").slice(-3).join(" ").slice(0, 400) || "код " + code}`)); });
  });
}
export const ff = (args, o) => run("ffmpeg", ["-hide_banner", "-nostdin", "-v", "error", "-y", ...args], o);

export async function probe(file) {
  const j = JSON.parse((await run("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,duration:stream_side_data=rotation", "-of", "json", file], { collect: true })).toString());
  const v = j.streams.find((s) => s.codec_type === "video"), a = j.streams.find((s) => s.codec_type === "audio");
  if (!v) throw new Error("В файле нет видео");
  const turned = Math.abs(v.side_data_list?.find((s) => s.rotation)?.rotation || 0) % 180 === 90;
  return { duration: Number(j.format.duration) || 0, w: turned ? v.height : v.width, h: turned ? v.width : v.height, audio: !!a };
}
export const frame = (file, t, out, w = 960) => ff(["-ss", String(Math.max(0, t)), "-i", file, "-frames:v", "1", "-vf", `scale=${w}:-2`, "-q:v", "4", out]);

// Громкость по шагам 0,5 с, в децибелах
export async function loudness(file) {
  const rate = 8000, n = rate * STEP, res = []; let sum = 0, k = 0, odd = null;
  await new Promise((ok, fail) => {
    const p = spawn("ffmpeg", ["-v", "error", "-nostdin", "-i", file, "-vn", "-ac", "1", "-ar", String(rate), "-f", "s16le", "-"], { stdio: ["ignore", "pipe", "pipe"], signal: withTask() }); running.add(p); let err = "";
    p.stdout.on("data", (d) => { if (odd) { d = Buffer.concat([odd, d]); odd = null; } if (d.length % 2) { odd = d.subarray(-1); d = d.subarray(0, -1); } for (let i = 0; i < d.length; i += 2) { const s = d.readInt16LE(i); sum += s * s; if (++k === n) { res.push(10 * Math.log10(sum / n / 1073741824 + 1e-9)); sum = k = 0; } } });
    p.stderr.on("data", (d) => (err += d)); p.on("error", fail); p.on("close", (c) => { running.delete(p); c ? fail(new Error("ffmpeg: " + err.slice(-300))) : ok(); });
  });
  return res;
}
// Есть ли движение вне вебки: если да, в записи идёт игра
export async function hasGame(file, from, dur, cam) {
  if (!cam) return false;
  const w = 64, h = 36, buf = await ff(["-ss", String(from), "-t", String(Math.min(dur, 20)), "-i", file, "-vf", `fps=2,scale=${w}:${h},format=gray`, "-f", "rawvideo", "-"], { collect: true });
  const size = w * h, n = Math.floor(buf.length / size); let diff = 0, cnt = 0;
  for (let f = 1; f < n; f++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x + 0.5) / w, v = (y + 0.5) / h; if (u >= cam.x && u <= cam.x + cam.w && v >= cam.y && v <= cam.y + cam.h) continue; diff += Math.abs(buf[f * size + y * w + x] - buf[(f - 1) * size + y * w + x]); cnt++; }
  return cnt > 0 && diff / cnt > 2.2;
}
