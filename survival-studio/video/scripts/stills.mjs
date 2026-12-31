// Стоп-кадры одной пачкой: бандл один раз, кадры параллельно.
// node scripts/stills.mjs <Comp> <outDir> <scale> <кадр|секунды с «s»> ...
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import path from "path"; import fs from "fs";
const CH = process.env.REMOTION_CHROME ?? "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const [comp, out, scale, ...fr] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), webpackOverride: (c) => c });
const br = await openBrowser("chrome", { browserExecutable: CH });
const c = await selectComposition({ serveUrl, id: comp, inputProps: { withAudio: false }, puppeteerInstance: br, browserExecutable: CH });
const list = fr.map((f) => Math.min(c.durationInFrames - 1, f.endsWith("s") ? Math.round(parseFloat(f) * c.fps) : parseInt(f)));
let i = 0;
await Promise.all([0, 1, 2, 3].map(async () => { while (i < list.length) { const n = i++; const f = list[n];
  await renderStill({ serveUrl, composition: c, frame: f, output: path.join(out, `${String(n).padStart(3, "0")}_${f}.png`), scale: parseFloat(scale), inputProps: { withAudio: false }, puppeteerInstance: br, overwrite: true }); } }));
await br.close({ silent: true }); console.log("кадров", list.length); process.exit(0);
