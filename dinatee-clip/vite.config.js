import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Обычная сборка идёт в dist/, её раздаёт сервер. Ещё две собирают интерфейс без сервера, с вымышленными данными:
// demo — один HTML-файл, netlify — обычный сайт из нескольких файлов для Netlify и похожих хостингов.
const OUT = { demo: "../dist-demo", netlify: "../dist-netlify" };

// Пока код грузится, видна надпись. Если не загрузился, на странице будет причина, а не пустой экран
const BOOT = `<div style="display:grid;place-content:center;justify-items:center;gap:10px;height:100vh;padding:24px;box-sizing:border-box;text-align:center;background:#17181d;color:#f6f4ee;font:16px/1.5 system-ui,sans-serif"><b style="font-size:24px">Dinatee Clip</b><span id="boot">Загружаю…</span></div>`;
const GUARD = `<script>(function(){function s(t){var e=document.getElementById("boot");if(e)e.textContent=t}
addEventListener("error",function(e){var f=e.target&&(e.target.src||e.target.href);s(f?"Не загрузился файл "+f.split("/").pop()+". Обнови страницу":"Ошибка: "+(e.message||"неизвестная")+". Обнови браузер")},true);
setTimeout(function(){s("Загрузка идёт слишком долго. Обнови страницу или открой её в Chrome")},15000)})()</script>`;
const site = { name: "netlify", transformIndexHtml: (h) => h.replace(/<meta name="claude:search"[^>]*>/, `<meta name="description" content="Dinatee Clip: вертикальные клипы из стримов. Демо с вымышленными данными." />\n    ${GUARD}`).replace('<div id="root"></div>', `<div id="root">${BOOT}</div>`), generateBundle() { this.emitFile({ type: "asset", fileName: "_redirects", source: "/* /index.html 200\n" }); } };

export default defineConfig(({ mode }) => ({
  root: "web",
  publicDir: false,
  plugins: [react(), ...(mode === "demo" ? [viteSingleFile()] : []), ...(mode === "netlify" ? [site] : [])],
  define: { __DEMO__: JSON.stringify(mode in OUT) },
  build: { outDir: OUT[mode] || "../dist", emptyOutDir: true, chunkSizeWarningLimit: 1500, ...(mode === "demo" ? { assetsInlineLimit: 1e8 } : {}), ...(mode === "netlify" ? { target: "es2020", modulePreload: false } : {}) },
  server: { proxy: Object.fromEntries(["/api", "/media"].map((p) => [p, "http://localhost:8080"])) },
}));
