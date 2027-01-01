import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Обычная сборка идёт в dist/, её раздаёт сервер. Режим demo собирает один HTML-файл
// без сервера: интерфейс целиком, данные вымышленные.
export default defineConfig(({ mode }) => ({
  root: "web",
  publicDir: false,
  plugins: [react(), ...(mode === "demo" ? [viteSingleFile()] : [])],
  define: { __DEMO__: JSON.stringify(mode === "demo") },
  build: { outDir: mode === "demo" ? "../dist-demo" : "../dist", emptyOutDir: true, chunkSizeWarningLimit: 1500, ...(mode === "demo" ? { assetsInlineLimit: 1e8 } : {}) },
  server: { proxy: Object.fromEntries(["/api", "/media"].map((p) => [p, "http://localhost:8080"])) },
}));
