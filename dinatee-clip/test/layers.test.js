// Слои монтажа: вырезанный фон, живой баннер, свои места вебки и залипалки, звук залипалки
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = (process.env.DATA_DIR = process.env.LAYERS_DIR || fs.mkdtempSync(path.join(os.tmpdir(), "dcl-"))); after(() => process.env.LAYERS_DIR || fs.rmSync(dir, { recursive: true, force: true }));
const { Files } = await import("../server/db.js"), { at } = await import("../server/config.js"), { DEMO_CAM, demoSource, render } = await import("../server/render.js"), { DEFAULT_PRESET, merge, unique } = await import("../shared/preset.js"), { keyOut, layout } = await import("../shared/compose.js"), { READY } = await import("../shared/hypno.js");
const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]), px = (file, t, x, y) => [...execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-vf", `format=rgb24,crop=8:8:${x}:${y},scale=1:1`, "-f", "rawvideo", "-"])].slice(0, 3);
const near = (a, b, d = 40) => a.every((v, i) => Math.abs(v - b[i]) <= d);

test("хромакей убирает фон, не трогает предмет и снимает цветной ореол", () => {
  const C = DEFAULT_PRESET.pause.chroma, d = new Uint8ClampedArray([0, 255, 0, 255, 10, 200, 20, 255, 255, 40, 40, 255, 255, 255, 255, 255, 20, 20, 20, 255, 120, 190, 110, 255, 30, 60, 220, 255]); keyOut(d, { ...C, on: true });
  assert.equal(d[3], 0); assert.equal(d[7], 0); assert.deepEqual([...d.slice(8, 12)], [255, 40, 40, 255]); assert.deepEqual([...d.slice(12, 16)], [255, 255, 255, 255]); assert.equal(d[19], 255); assert.ok(d[21] <= 120, "зелёный ореол остался"); assert.deepEqual([...d.slice(24, 28)], [30, 60, 220, 255]);
});
test("отличия у клипов небольшие и всегда одинаковые для одного клипа", () => {
  const p = merge(DEFAULT_PRESET, { vary: { on: true, power: 1 } }), a = unique(p, 7), b = unique(p, 8); assert.deepEqual(a, unique(p, 7)); assert.notDeepEqual(a.fx, b.fx); assert.ok(Math.abs(a.fx.speed - 1) <= 0.05 && Math.abs(a.fx.hue) <= 9); assert.equal(unique(DEFAULT_PRESET, 7), DEFAULT_PRESET);
});
test("своё место слоя не выходит за кадр", () => { const L = layout(merge(DEFAULT_PRESET, { layout: { mode: "hypno", camBox: { x: 900, y: -50, w: 501, h: 20 } } })); assert.ok(L.free); assert.deepEqual(L.cam, { x: 578, y: 0, w: 502, h: 120 }); });
test("живой баннер с вырезанным фоном, свои места слоёв и звук залипалки в готовом клипе", { timeout: 180000 }, async () => {
  const raw = at("tmp", "src.mp4"); await demoSource(raw, { seconds: 8, game: false });
  // Баннер: зелёный фон, красный квадрат в середине первую секунду, дальше синий. Пауза: GIF с жёлтым квадратом
  ff("-f", "lavfi", "-i", "color=0x00ff00:s=320x320:r=30:d=2,drawbox=x=80:y=80:w=160:h=160:color=red:t=fill:enable='lt(t,1)',drawbox=x=80:y=80:w=160:h=160:color=blue:t=fill:enable='gte(t,1)'", "-c:v", "libx264", "-pix_fmt", "yuv420p", at("files", "b.mp4")); ff("-f", "lavfi", "-i", "color=0x00ff00:s=200x200:r=10:d=1,drawbox=x=50:y=50:w=100:h=100:color=yellow:t=fill", at("files", "p.gif"));
  const b = Files.add({ kind: "banner", name: "b.mp4", file: "b.mp4" }), g = Files.add({ kind: "banner", name: "p.gif", file: "p.gif" }), key = { ...DEFAULT_PRESET.banner.chroma, on: true }, out = at("tmp", "out.mp4");
  const preset = merge(DEFAULT_PRESET, { layout: { mode: "hypno", camBox: { x: 600, y: 100, w: 400, h: 400 }, lowBox: { x: 0, y: 300, w: 1080, h: 1400 } }, hypno: { sound: true, volume: 0.5 }, title: { on: false }, subs: { on: false }, fx: { vignette: false, flash: false, saturation: 1 }, banner: { on: true, file: b.id, x: 100, y: 1200, w: 320, chroma: key }, pause: { on: true, file: g.id, at: 0.5, seconds: 1, x: 340, y: 800, w: 400, chroma: key } });
  const r = await render({ raw, clip: { start: 0.5, end: 7.5, peak: 4, title: "", words: [] }, channel: { cam: null, blur: [] }, preset, hypno: READY[0], out }); assert.equal(r.mode, "hypno"); assert.ok(Math.abs(r.duration - 8) < 0.05);
  assert.ok(near(px(out, 0.5, 256, 1356), [254, 0, 0], 60), "баннер не красный: " + px(out, 0.5, 256, 1356)); assert.ok(near(px(out, 1.5, 256, 1356), [0, 0, 254], 60), "баннер не сменил кадр: " + px(out, 1.5, 256, 1356)); assert.ok(near(px(out, 2.5, 256, 1356), [254, 0, 0], 60), "баннер не пошёл по кругу");
  const back = px(out, 0.5, 110, 1210); assert.ok(back[1] < 190 || back[0] > 60, "фон баннера остался зелёным: " + back);
  assert.ok(near(px(out, 4.3, 536, 996), [254, 254, 0], 70), "нет баннер-паузы: " + px(out, 4.3, 536, 996)); const empty = px(out, 1, 40, 1850); assert.ok(empty.some((v) => v > 12), "пустое место чёрное: " + empty);
  assert.match(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", out]).toString(), /audio/); assert.ok(!fs.existsSync(out + ".toy.wav"));
});
