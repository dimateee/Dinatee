// Встроенный помощник на Python: слух (Whisper) и поиск вебки. Работает на этом же сервере, без ключей и оплаты
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { at } from "./config.js";
import { withTask } from "./media.js";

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
export const hear = (file, model, stage) => call("stt", { file, model: model || defaultSpeech(), models: models(), threads: Math.max(1, Math.min(8, os.availableParallelism())) }, { stage });
export const ready = () => call("check", {});
// Вебка и лицо в отрезке записи. Не получилось — монтируем по центру, как раньше
export async function look(file, start, dur) { try { return await call("look", { file, start, dur }); } catch (e) { withTask()?.throwIfAborted(); console.error("[вебка]", e.message); return null; } }
