// Расчёты версии, которая работает в браузере: звук и поиск вебки
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { join, level, limit, lufs, meter, pieces, stretch } from "../web/src/local/sound.js";
import { faces, look } from "../web/src/local/look.js";

const R = 48000, tone = (sec, hz, amp, rate = R) => Float32Array.from({ length: sec * rate }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / rate));
const top = (x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0), rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);

test("громкость считается так же, как в ffmpeg", () => {
  const x = join([tone(4, 220, 0.08), tone(3, 900, 0.3), tone(2, 60, 0.02)]), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "dc-")), "a.f32"); fs.writeFileSync(f, Buffer.from(x.buffer));
  const r = spawnSync("ffmpeg", ["-hide_banner", "-f", "f32le", "-ar", String(R), "-ac", "1", "-i", f, "-af", "ebur128", "-f", "null", "-"]).stderr.toString(), want = +r.match(/I:\s+(-[\d.]+) LUFS\s+Threshold/)[1]; fs.rmSync(path.dirname(f), { recursive: true });
  assert.ok(Math.abs(lufs([x]) - want) < 0.3, `${lufs([x])} и ${want}`);
});
test("звук выравнивается до −14 LUFS, пики не превышают потолок, тишина остаётся тишиной", () => {
  const quiet = level([tone(5, 400, 0.05), tone(5, 400, 0.05)]); assert.ok(Math.abs(lufs(quiet) + 14) < 0.5, String(lufs(quiet)));
  const loud = tone(3, 400, 0.2); for (let i = 50000; i < 51000; i++) loud[i] *= 9; limit([loud]); assert.ok(top(loud) <= 0.9, String(top(loud)));
  const none = level([new Float32Array(R * 2)]); assert.equal(top(none[0]), 0);
});
test("ускорение меняет длину, но не высоту голоса", () => {
  const [y] = stretch([tone(4, 300, 0.5)], 1.25), mid = y.subarray(R / 2, R * 2.5); let cross = 0; for (let i = 1; i < mid.length; i++) if (mid[i - 1] < 0 && mid[i] >= 0) cross++;
  assert.ok(Math.abs(y.length / R - 3.2) < 0.01); assert.ok(Math.abs(cross / 2 - 300) < 6, String(cross / 2)); assert.ok(Math.abs(rms(mid) - 0.354) < 0.04, String(rms(mid)));
});
test("шкала громкости по полсекунды", () => { const m = meter(0.5); m.add([tone(1, 500, 0.5)], R, 0); m.add([tone(1, 500, 0.05)], R, 1); const r = m.done(); assert.equal(r.length, 4); assert.ok(Math.abs(r[0] - r[2] - 20) < 0.2); });
test("речь делится по тихим местам, тишина пропускается", () => {
  const r = 16000, x = join([tone(25, 300, 0.2, r), new Float32Array(r), tone(20, 300, 0.2, r), new Float32Array(40 * r)]), p = pieces(x); assert.ok(p.length === 2 || p.length === 3); assert.ok(p[0][1] >= 25 * r - 1600 && p[0][1] <= 26 * r + 1600, String(p[0][1] / r)); assert.ok(p.every(([a, b]) => b - a <= 29 * r + 1600)); assert.ok(p.at(-1)[1] < 76 * r);
});
test("лица: повторы схлопываются, слабые ответы отбрасываются", () => {
  const out = {}; for (const s of [8, 16, 32]) { const n = (640 / s) ** 2; Object.assign(out, { ["cls_" + s]: { data: new Float32Array(n) }, ["obj_" + s]: { data: new Float32Array(n) }, ["bbox_" + s]: { data: new Float32Array(n * 4) } }); }
  const put = (i, p) => { out.cls_16.data[i] = out.obj_16.data[i] = p; out.bbox_16.data.set([0.5, 0.5, Math.log(4), Math.log(5)], i * 4); }; put(40 * 10 + 10, 0.95); put(40 * 10 + 11, 0.9); put(40 * 30 + 30, 0.5);
  const f = faces(out, 640, 2); assert.equal(f.length, 1); assert.deepEqual(f[0].slice(0, 4).map(Math.round), [84, 84, 32, 40]);
});
test("вебка в углу находится по рамке, лицо во весь кадр вебкой не считается", async () => {
  const W = 960, H = 540, cam = { x: 640, y: 320, w: 320, h: 180 }, frames = Array.from({ length: 8 }, (_, k) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const inside = x >= cam.x && y >= cam.y && y < cam.y + cam.h, v = inside ? 200 : 60 + 40 * Math.sin((x + k * 37) / 23) * Math.cos((y + k * 19) / 17), i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } return d; });
  const r = await look(frames, W, H, async () => [[800, 400, 55, 72, 0.95]]); assert.ok(r.cam, "вебка не нашлась"); for (const [k, v] of [["x", 640 / W], ["y", 320 / H], ["w", 320 / W], ["h", 180 / H]]) assert.ok(Math.abs(r.cam[k] - v) < 0.02, `${k}: ${r.cam[k]} и ${v}`);
  const big = await look(frames, W, H, async () => [[480, 260, 200, 260, 0.95]]); assert.equal(big.cam, null); assert.ok(big.focus.x === 0.5); assert.equal((await look(frames, W, H, async () => [])).focus, null);
});
