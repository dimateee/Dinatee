// Встроенный помощник на Python: слух (GigaAM и Whisper), поиск вебки и лиц. Работает на этом же сервере, без ключей и оплаты
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { at } from "./config.js";
import { joinPieces } from "../shared/gigaam.js";
import { FPS } from "../shared/preset.js";
import { GH, GW, corner, cuts, plan, refine } from "../shared/track.js";
import { ff, withTask } from "./media.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const python = () => process.env.PYTHON_BIN || [at("py/bin/python"), "/opt/py/bin/python"].find((p) => fs.existsSync(p)) || "python3";
export const defaultSpeech = () => process.env.WHISPER_MODEL || (os.totalmem() > 7e9 ? "large-v3-turbo" : "small");
const IDLE = 10 * 60e3;

let proc = null, seq = 0, idle = null; const wait = new Map();
function start() {
  if (proc) return proc;
  const p = spawn(python(), [path.join(here, "worker.py")], { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", HF_HUB_DISABLE_TELEMETRY: "1", ORT_DISABLE_TELEMETRY: "1", HF_HUB_DISABLE_XET: "1" } }); proc = p; let err = "";
  const fail = (m) => { if (proc === p) proc = null; for (const [id, w] of wait) if (w.p === p) { wait.delete(id); w.no(new Error(m)); } };
  p.stderr.on("data", (d) => (err = (err + d).slice(-2000))); p.stdin.on("error", () => {});
  p.on("error", () => fail("На сервере нет Python")); p.on("close", (c, sig) => fail(sig === "SIGKILL" ? "Встроенному помощнику не хватило памяти. Выбери модель «Быстрая»" : `Встроенный помощник остановился: ${err.trim().split("\n").at(-1)?.slice(0, 200) || "код " + c}`));
  readline.createInterface({ input: p.stdout }).on("line", (l) => { let m; try { m = JSON.parse(l); } catch { return; } const w = wait.get(m.id); if (!w) return; if (m.stage) return w.stage?.(m.stage); wait.delete(m.id); rest(); m.error ? w.no(new Error(human(m.error))) : w.ok(m.r); });
  return p;
}
const human = (e) => (/No module named/.test(e) ? "На сервере не установлены библиотеки для распознавания речи" : /ConnectionError|LocalEntryNotFound|Max retries|ConnectError|HfHubHTTPError/.test(e) ? "Не удалось скачать модель речи с huggingface.co" : e);
// Без работы помощник закрывается и освобождает память
const rest = () => { clearTimeout(idle); if (!wait.size) { idle = setTimeout(stopLocal, IDLE); idle.unref(); } };
export function stopLocal() { clearTimeout(idle); const p = proc; proc = null; p?.stdin.end(); if (p) { const t = setTimeout(() => p.kill("SIGTERM"), 1500); t.unref(); p.on("close", () => clearTimeout(t)); } }

export function call(op, data, { stage } = {}) {
  const signal = withTask(); signal?.throwIfAborted(); clearTimeout(idle);
  return new Promise((ok, no) => {
    const p = start(), id = ++seq, stop = () => { if (wait.delete(id)) { no(signal.reason); if (proc === p) proc = null; p.kill("SIGTERM"); } };
    const end = (f) => (v) => { signal?.removeEventListener("abort", stop); f(v); };
    wait.set(id, { p, stage, ok: end(ok), no: end(no) }); signal?.addEventListener("abort", stop, { once: true }); p.stdin.write(JSON.stringify({ id, op, ...data }) + "\n");
  });
}
const models = () => { const d = at("models"); fs.mkdirSync(d, { recursive: true }); return d; };
export const hear = async (file, model, stage, lang = process.env.SPEECH_LANG || "ru") => {
  const r = await call("stt", { file, model: model || defaultSpeech(), lang, models: models(), threads: Math.max(1, Math.min(8, os.availableParallelism())) }, { stage }); if (!r.pieces) return r;
  return { words: r.pieces.flatMap((x) => joinPieces(x.t, x.s, x.p, x.end).map((w) => ({ ...w, s: +(w.s + x.at).toFixed(2), e: +(w.e + x.at).toFixed(2) }))) };
};
export const ready = () => call("check", {});
// Вебка и лицо в отрезке записи. Не получилось — монтируем по центру, как раньше
export async function look(file, start, dur) { try { return await call("look", { file, start, dur }); } catch (e) { withTask()?.throwIfAborted(); console.error("[вебка]", e.message); return null; } }
// Путь камеры на весь клип: лица 3 раза в секунду и точные места, где сменился план
export async function follow(file, start, dur, { w, h, cam, again }) {
  try {
    const { seen } = await call("faces", { file, start, dur }), size = GW * GH, from = Math.round(start * FPS) / FPS, buf = await ff(["-ss", (Math.max(0, from - 0.004)).toFixed(3), "-t", dur.toFixed(3), "-i", file, "-vf", `scale=${GW}:${GH}:flags=area,format=gray`, "-f", "rawvideo", "-"], { collect: true }), n = Math.floor(buf.length / size), pic = (i) => ({ t: from + i / FPS, g: buf.subarray(i * size, (i + 1) * size) }), all = Array.from({ length: n }, (_, i) => pic(i)), grid = all.filter((_, i) => i % 5 === 0), num = (t) => Math.round((t - from) * FPS);
    const scene = { seen, grid, joints: cuts(grid).map(([a, b]) => refine(all.slice(num(a), num(b) + 1))).filter(Boolean), from: start, to: start + dur, w, h }, track = plan({ ...scene, cam }), part = !cam && w > h && corner(track), found = part && (await look(file, part.from, part.to - part.from)); if (found?.cam) { again?.(found); return plan({ ...scene, cam: found.cam }); } return track;
  } catch (e) { withTask()?.throwIfAborted(); console.error("[лица]", e.message); return null; }
}
