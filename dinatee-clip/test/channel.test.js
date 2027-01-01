// Главный сценарий: вставили ссылку на канал, получили клипы из видео этого канала
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dcc-")), bin = path.join(dir, "bin"), log = path.join(dir, "log"), vid = path.join(dir, "src.mkv"); let srv; after(() => srv?.kill("SIGTERM")); fs.mkdirSync(bin);
// Поддельный yt-dlp: отдаёт список видео канала и «скачивает» подготовленный файл
fs.writeFileSync(path.join(bin, "yt-dlp"), `#!${process.execPath}
const fs = require("fs"), a = process.argv.slice(2), url = a.at(-1); fs.appendFileSync(${JSON.stringify(log)}, url + "\\n");
const yt = (id, title) => ({ url: "https://www.youtube.com/watch?v=" + id, title, duration: 30 });
if (a.includes("-J")) console.log(JSON.stringify(url.endsWith("/videos") ? { entries: [yt("new", "Свежее видео"), yt("old", "Старое видео")] } : url.endsWith("/streams") ? { entries: [yt("air", "Эфир"), yt("slow", "Долгий эфир")] } : { is_live: false }));
else if (url.endsWith("slow")) { fs.writeFileSync(a[a.indexOf("-o") + 1].replace("%(ext)s", "mkv.part"), "x"); setTimeout(() => {}, 60000); }
else fs.copyFileSync(${JSON.stringify(vid)}, a[a.indexOf("-o") + 1].replace("%(ext)s", "mkv"));
`, { mode: 0o755 });

test("ссылка на канал → его последнее видео → клипы", { timeout: 180000 }, async () => {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=640x360:r=15:d=30", "-f", "lavfi", "-i", "aevalsrc=0.5*sin(2*PI*300*t)*between(t\\,14\\,17)+0.01*sin(2*PI*200*t):d=30", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", vid]);
  const port = 20000 + Math.floor(Math.random() * 2000), base = `http://127.0.0.1:${port}`; srv = spawn(process.execPath, ["--no-warnings", "server/index.js"], { env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH, DATA_DIR: path.join(dir, "data"), PORT: String(port), PASSWORD: "pw" }, stdio: "inherit" }); for (let i = 0; i < 60; i++) { if (await fetch(base + "/api/state").catch(() => null)) break; await new Promise((r) => setTimeout(r, 200)); }
  const cookie = (await fetch(base + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: '{"password":"pw"}' })).headers.get("set-cookie").split(";")[0], api = async (method, p, body) => { const r = await fetch(base + "/api" + p, { method, headers: { cookie, "x-app": "1", "content-type": "application/json" }, body: body && JSON.stringify(body) }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
  const until = async (ok) => { let s; for (let i = 0; i < 400; i++) { s = await api("GET", "/state"); if (ok(s)) return s; await new Promise((r) => setTimeout(r, 250)); } assert.fail("не дождались: " + JSON.stringify(s.jobs)); }, idle = (s) => s.jobs.every((j) => !["wait", "run"].includes(j.status));

  const ch = await api("POST", "/channels", { url: "https://www.youtube.com/@my_streamer" }); assert.equal(ch.name, "my_streamer");
  let s = await until(idle); assert.equal(s.jobs[0].status, "done", s.jobs[0].error); assert.equal(s.jobs[0].title, "my_streamer: Свежее видео"); assert.equal(s.recordings[0].url, "https://www.youtube.com/watch?v=new");
  assert.ok(s.clips.length >= 1); assert.ok(s.clips.every((c) => c.channelId === ch.id && c.recordingId === s.recordings[0].id && c.status === "ready")); assert.ok(s.clips[0].start + s.clips[0].end > 0);
  // Та же ссылка второй раз не создаёт второй канал и не режет видео заново
  assert.equal((await api("POST", "/channels", { url: "youtube.com/@My_Streamer/videos" })).id, ch.id); assert.equal((await api("GET", "/state")).jobs.length, 1);
  // «Последнее видео» ещё раз берёт следующее, которое не резали
  await api("POST", `/channels/${ch.id}/latest`, {}); s = await until(idle); assert.equal(s.recordings[1].url, "https://www.youtube.com/watch?v=old");
  const list = await api("GET", `/channels/${ch.id}/vods`); assert.deepEqual(list.map((v) => v.kind), ["Видео", "Видео", "Эфир", "Эфир"]);

  // Остановка во время скачивания: программа завершена, недокачанный файл убран, очередь идёт дальше
  await api("POST", `/channels/${ch.id}/process`, { url: "https://www.youtube.com/watch?v=slow", title: "Долгий эфир" }); await until(() => fs.readFileSync(log, "utf8").includes("v=slow")); await new Promise((r) => setTimeout(r, 400)); const j = (await api("GET", "/state")).jobs.at(-1); await api("DELETE", `/jobs/${j.id}`); s = await until(idle); assert.equal(s.jobs.at(-1).status, "stop"); assert.equal(s.recordings.at(-1).status, "stop"); assert.deepEqual(fs.readdirSync(path.join(dir, "data", "rec")).filter((f) => f.includes(".")), []);
});
