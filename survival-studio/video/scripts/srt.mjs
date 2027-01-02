// node scripts/srt.mjs <модуль эпизода> <куда.srt> — субтитры файлом из экспорта PHRASES, 30 к/с
import { build } from "esbuild"; import fs from "fs"; import path from "path"; import { pathToFileURL } from "url";
const [mod, out] = process.argv.slice(2), tmp = path.resolve(`node_modules/.srt_${process.pid}.mjs`);
await build({ entryPoints: [mod], bundle: true, platform: "node", format: "esm", packages: "external", jsx: "automatic", outfile: tmp, loader: { ".json": "json" }, logLevel: "error" });
const { PHRASES } = await import(pathToFileURL(tmp).href).finally(() => fs.unlinkSync(tmp));
const ts = (f) => { const ms = Math.round((f * 1000) / 30), p = (n, l = 2) => String(n).padStart(l, "0"); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
fs.writeFileSync(out, PHRASES.map((p, i) => `${i + 1}\n${ts(p.from)} --> ${ts(p.to)}\n${p.lines.join("\n")}\n`).join("\n")); console.log("фраз", PHRASES.length); process.exit(0);   // шрифты в node не грузятся, ждать их незачем
