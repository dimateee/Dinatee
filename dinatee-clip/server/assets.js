// Картинки поверх клипа: обычные и живые (GIF, видео), с вырезанным фоном
import { spawn } from "node:child_process";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { FPS } from "../shared/preset.js";
import { keyOut } from "../shared/compose.js";
import { probe, run, running, withTask } from "./media.js";

export const moving = (name) => /\.(gif|mp4|webm|mov|m4v)$/i.test(name || "");
const MAX = 1080;
// width — ширина на клипе: крупнее читать незачем
export async function openAsset(file, chroma, width = MAX) {
  if (!moving(file)) { const i = await loadImage(file), c = createCanvas(i.width, i.height), g = c.getContext("2d"); g.drawImage(i, 0, 0); if (chroma?.on) { const d = g.getImageData(0, 0, c.width, c.height); keyOut(d.data, chroma); g.putImageData(d, 0, 0); } return { width: c.width, height: c.height, frame: c, close() {} }; }
  const info = await probe(file), w = Math.max(2, Math.round(Math.min(info.w, width, MAX) / 2) * 2), h = Math.max(2, Math.round((w * info.h) / info.w / 2) * 2), c = createCanvas(w, h), g = c.getContext("2d"), pic = g.createImageData(w, h), size = w * h * 4;
  // Прозрачность в webm видит только отдельный декодер
  const codec = /\.webm$/i.test(file) ? (await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", file], { collect: true })).toString().trim() : "", alpha = { vp9: "libvpx-vp9", vp8: "libvpx" }[codec];
  let p = null, parts = [], have = 0, at = -1, over = false, wake = null;
  const start = () => { p = spawn("ffmpeg", ["-v", "error", "-nostdin", "-stream_loop", "-1", ...(alpha ? ["-c:v", alpha] : []), "-i", file, "-an", "-vf", `fps=${FPS},scale=${w}:${h}`, "-f", "rawvideo", "-pix_fmt", "rgba", "pipe:1"], { stdio: ["ignore", "pipe", "ignore"], signal: withTask() }); running.add(p); const me = p; p.on("error", () => {}); p.on("close", () => { running.delete(me); over = true; wake?.(); }); p.stdout.on("data", (d) => { parts.push(d); have += d.length; if (have > size * 3) me.stdout.pause(); wake?.(); }); };
  const next = async () => { while (have < size) { if (over) return null; p.stdout.resume(); await new Promise((r) => (wake = r)); wake = null; } const all = parts.length > 1 ? Buffer.concat(parts) : parts[0], f = all.subarray(0, size), rest = all.subarray(size); parts = rest.length ? [rest] : []; have = rest.length; return f; };
  return {
    width: w, height: h, frame: c,
    async seek(t) { if (!p) start(); const k = Math.max(0, Math.floor(t * FPS + 1e-6)); let f = null; while (at < k) { const n = await next(); if (!n) break; f = n; at++; } if (!f) return; pic.data.set(f); if (chroma?.on) keyOut(pic.data, chroma); g.putImageData(pic, 0, 0); },
    close() { p?.kill("SIGKILL"); },
  };
}
// Звук залипалки в файл WAV: моно, 16 бит
export function wav(samples, rate) { const b = Buffer.alloc(44 + samples.length * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(samples.length * 2, 40); samples.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); return b; }
