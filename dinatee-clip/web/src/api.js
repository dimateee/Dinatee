// Единая точка обращения к серверу. В демо-сборке вместо сервера работает demo.js,
// а в сборке для Netlify — local/: там видео режет сам браузер
import { demoApi } from "./demo.js";
import { urlOf } from "./local/store.js";
export const DEMO = __DEMO__, LOCAL = __LOCAL__;
const local = async (...a) => (await import("./local/index.js")).localApi(...a);
export async function api(method, path, body) {
  if (LOCAL) return local(method, path, body); if (DEMO) return demoApi(method, path, body);
  const form = body instanceof FormData;
  const r = await fetch("/api" + path, { method, headers: { "x-app": "1", ...(body && !form ? { "content-type": "application/json" } : {}) }, body: form ? body : body && JSON.stringify(body) }).catch(() => { throw new Error("Сервер не отвечает"); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Ошибка ${r.status}`), { status: r.status });
  return j;
}
// Большие видео грузим с прогрессом
export function upload(path, file, onProgress = () => {}) {
  if (LOCAL) return local("POST", path, file); const f = new FormData(); f.append("file", file); if (DEMO) return demoApi("POST", path, f);
  return new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open("POST", "/api" + path); x.setRequestHeader("x-app", "1"); x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total); x.onerror = () => no(new Error("Загрузка прервалась")); x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? ok(j) : no(new Error(j.error || `Ошибка ${x.status}`)); }; x.send(f); });
}
const inPage = { clip: (c) => urlOf("clip-" + c.id), thumb: (c) => urlOf("pic-" + c.id), file: (f) => urlOf("file-" + f.id), frame: (ch) => urlOf("frame-" + ch.id), test: () => urlOf("test") };
export const media = LOCAL ? inPage : { clip: (c) => `/media/clip/${c.id}.mp4?v=${c.rendered || 0}`, thumb: (c) => `/media/clip/${c.id}.jpg?v=${c.rendered || 0}`, file: (f) => (DEMO ? f.data : `/media/file/${f.id}`), frame: (ch) => `/media/frame/${ch.id}?v=${ch.frameAt || 0}`, test: (j) => `/media/test.mp4?${j.id}` };
