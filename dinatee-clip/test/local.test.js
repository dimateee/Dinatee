// Встроенный помощник: протокол, ошибки и остановка. Настоящие модели тут не нужны, их заменяет маленький скрипт
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dc-local-")); process.env.DATA_DIR = dir;
process.env.PYTHON_BIN = path.join(dir, "py"); // вместо Python: первый аргумент (worker.py) не используется
fs.writeFileSync(process.env.PYTHON_BIN, `#!/usr/bin/env node
require("readline").createInterface({ input: process.stdin }).on("line", (l) => { const q = JSON.parse(l), out = (o) => console.log(JSON.stringify({ id: q.id, ...o }));
  if (q.op === "check") return out({ r: { ok: true } });
  if (q.op === "look") return q.start < 0 ? out({ error: "ModuleNotFoundError: No module named 'cv2'" }) : out({ r: { cam: null, focus: { x: 0.2, y: 0.4, h: 0.3 } } });
  if (q.file === "slow") return; if (q.file === "crash") { console.error("упал"); process.exit(3); }
  out({ stage: "Скачиваю модель речи, это один раз" }); console.log("мусор в выводе"); out({ r: { words: [{ word: "привет", start: 0.1, end: 0.5 }], model: q.model } }); });
`, { mode: 0o755 });
const { hear, look, ready, stopLocal } = await import("../server/local.js"), { task } = await import("../server/media.js"), { transcribe, team } = await import("../server/ai.js"), { AIs } = await import("../server/db.js");
test.after(() => { stopLocal(); fs.rmSync(dir, { recursive: true, force: true }); });

test("слова приходят в общем формате, этапы доходят до задачи", async () => {
  assert.deepEqual(await ready(), { ok: true }); const st = [];
  assert.deepEqual(await transcribe({ provider: "local", model: "small" }, "a.mp3", (s) => st.push(s)), [{ t: "привет", s: 0.1, e: 0.5 }]); assert.equal(st.length, 1);
});
test("ошибка библиотеки понятна, поиск вебки не роняет монтаж", async () => { assert.equal(await look("x", -1, 5), null); assert.equal((await look("x", 1, 5)).focus.x, 0.2); });
test("падение помощника — ошибка, следующий вызов поднимает его заново", async () => { await assert.rejects(hear("crash"), /упал/); assert.equal((await hear("ok")).words.length, 1); });
test("остановка задачи прерывает распознавание", async () => { const ac = new AbortController(); setTimeout(() => ac.abort(), 150); await assert.rejects(task.run(ac.signal, () => hear("slow")), /abort/i); assert.equal((await hear("ok")).words.length, 1); });
test("встроенный слух уступает подключённому сервису", () => { AIs.add({ name: "свой", provider: "local", roles: ["stt"], enabled: true }); AIs.add({ name: "облако", provider: "openai", roles: ["stt"], enabled: true }); assert.deepEqual(team("stt").map((a) => a.name), ["облако", "свой"]); });
