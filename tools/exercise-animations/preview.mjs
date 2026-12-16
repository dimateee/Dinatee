// Быстрая проверка поз: несколько кадров каждого упражнения в одну картинку out/preview.png
//   node preview.mjs squat bench   (моменты задаёт TS=0,0.25,0.5)
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openPage } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = (process.env.TS || "0,0.25,0.5").split(",").map(Number);
const { page, close } = await openPage(chromium);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(() => window.RITM_ANIM.list());
const shots = [];
for (const id of ids) {
  await page.evaluate((id) => window.RITM_ANIM.setup(id), id);
  for (const t of ts) shots.push(await page.evaluate((t) => window.RITM_ANIM.frame(t), t));
}
// Склеиваем кадры сеткой прямо в браузере: строка — упражнение, столбец — момент движения
const sheet = await page.evaluate(async ({ shots, cols }) => {
  const W = 360, H = 240;
  const c = document.createElement("canvas"); c.width = W * cols; c.height = H * Math.ceil(shots.length / cols);
  const g = c.getContext("2d");
  for (let i = 0; i < shots.length; i++) {
    const img = new Image(); img.src = shots[i]; await img.decode();
    g.drawImage(img, (i % cols) * W, Math.floor(i / cols) * H, W, H);
  }
  return c.toDataURL("image/png");
}, { shots, cols: ts.length });
fs.mkdirSync(path.join(HERE, "out"), { recursive: true });
fs.writeFileSync(path.join(HERE, "out/preview.png"), Buffer.from(sheet.split(",")[1], "base64"));
console.log("out/preview.png");
await close();
