// Рендер анимаций в видео: кадры из браузера → ffmpeg → MP4 (H.264) + постер JPG.
//   node render.mjs                 — все упражнения и ролик для главной в ./out
//   node render.mjs squat bench     — только перечисленные
//   node render.mjs --install       — после рендера скопировать в public/ сайта
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { openPage } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.resolve(HERE, "../../public");
const OUT = path.join(HERE, "out");
const FPS = 30;
const args = process.argv.slice(2);
const install = args.includes("--install");
const ids = args.filter((a) => !a.startsWith("--"));

const { page, errors, close } = await openPage(chromium);
const list = ids.length ? ids : [...(await page.evaluate(() => window.RITM_ANIM.list())), "landingDemo"];
for (const id of list) {
  const t0 = Date.now();
  const { seconds } = await page.evaluate((id) => window.RITM_ANIM.meta(id), id);
  await page.evaluate((id) => window.RITM_ANIM.setup(id), id);
  const n = Math.round(seconds * FPS);
  const tmp = path.join(OUT, `.frames_${id}`);
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  for (let i = 0; i < n; i++) {
    const url = await page.evaluate((t) => window.RITM_ANIM.frame(t), i / n);
    fs.writeFileSync(path.join(tmp, `${String(i).padStart(4, "0")}.png`), Buffer.from(url.split(",")[1], "base64"));
  }
  const dir = path.join(OUT, id); fs.mkdirSync(dir, { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(tmp, "%04d.png"),
    "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-profile:v", "main", "-movflags", "+faststart", "-an", path.join(dir, "anim.mp4")]);
  // постер — кадр в середине движения (самая показательная фаза), чуть уменьшенный
  const mid = String(Math.round(n * 0.45)).padStart(4, "0");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(tmp, `${mid}.png`), "-vf", "scale=480:-2", "-q:v", "4", path.join(dir, "poster.jpg")]);
  fs.rmSync(tmp, { recursive: true, force: true });
  const kb = (f) => Math.round(fs.statSync(f).size / 1024);
  console.log(`${id}: ${n} кадров, ${((Date.now() - t0) / 1000).toFixed(0)} с, mp4 ${kb(path.join(dir, "anim.mp4"))} КБ, постер ${kb(path.join(dir, "poster.jpg"))} КБ`);
  if (install) {
    if (id === "landingDemo") {
      fs.copyFileSync(path.join(dir, "anim.mp4"), path.join(PUBLIC, "video/demo-exercise.mp4"));
      fs.copyFileSync(path.join(dir, "poster.jpg"), path.join(PUBLIC, "video/demo-exercise.jpg"));
    } else {
      const dst = path.join(PUBLIC, "exercises", id); fs.mkdirSync(dst, { recursive: true });
      for (const f of ["anim.mp4", "poster.jpg"]) fs.copyFileSync(path.join(dir, f), path.join(dst, f));
    }
  }
}
if (errors.length) console.log(errors.join("\n"));
await close();
