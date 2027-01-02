// Картинки поверх клипа в браузере: обычные и живые (GIF, видео), с вырезанным фоном.
// Здесь вариант для редактора: видео играет само. Точный покадровый для монтажа — в local/video.js
import { keyOut } from "../../shared/compose.js";

export const isVideo = (name) => /\.(mp4|webm|mov|m4v)$/i.test(name || ""), isGif = (name) => /\.(gif|webp)$/i.test(name || "");
// Однотонный ли фон у картинки: смотрим углы. Отдаёт его цвет и насколько он похож на хромакей
function flat(g, w, h) { const P = [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].map(([x, y]) => g.getImageData(Math.max(0, x), Math.max(0, y), 1, 1).data), m = [0, 1, 2].map((i) => Math.round(P.reduce((a, p) => a + p[i], 0) / 4)); if (P.some((p) => p[3] < 250 || [0, 1, 2].some((i) => Math.abs(p[i] - m[i]) > 24))) return null; return { color: "#" + m.map((v) => v.toString(16).padStart(2, "0")).join(""), key: Math.max(m[1], m[2]) - m[0] > 90 && Math.max(...m) - Math.min(...m) > 110 }; }
// Холст, на который ложится кадр: уменьшает и убирает фон
export function keyed(w, h, chroma, max = 1080) {
  const k = Math.min(1, max / w), c = new OffscreenCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), g = c.getContext("2d", { willReadFrequently: true });
  return { width: c.width, height: c.height, frame: c, chroma, back: undefined, paint(pic) { g.clearRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0, c.width, c.height); if (this.back === undefined) this.back = flat(g, c.width, c.height); if (this.chroma?.on) { const d = g.getImageData(0, 0, c.width, c.height); keyOut(d.data, this.chroma); g.putImageData(d, 0, 0); } }, close() {} };
}
export async function openPicture(blob, name, chroma, max) {
  if (isGif(name) && "ImageDecoder" in window) {
    const dec = new window.ImageDecoder({ data: await blob.arrayBuffer(), type: blob.type || (/webp$/i.test(name) ? "image/webp" : "image/gif") }); await dec.tracks.ready; await dec.completed; const n = Math.min(300, dec.tracks.selectedTrack.frameCount);
    if (n > 1) {
      const list = []; let t = 0; for (let i = 0; i < n; i++) { const { image } = await dec.decode({ frameIndex: i }); const d = (image.duration || 1e5) / 1e6; list.push({ t, pic: await createImageBitmap(image, { resizeWidth: Math.round(image.displayWidth * Math.min(1, (max || 1080) / image.displayWidth)), resizeQuality: "high" }) }); t += d; image.close(); } dec.close();
      const a = keyed(list[0].pic.width, list[0].pic.height, chroma, max); let last = -1, was = "", dead = false; Object.assign(a, { seek(x) { if (dead) return; const q = ((x % t) + t) % t; let i = list.length - 1; while (i && list[i].t > q) i--; const k = JSON.stringify(a.chroma); if (i === last && k === was) return; last = i; was = k; a.paint(list[i].pic); }, close: () => { dead = true; list.forEach((f) => f.pic.close()); } }); a.seek(0); return a;
    }
    dec.close();
  }
  const pic = await createImageBitmap(blob), a = keyed(pic.width, pic.height, chroma, max); let was = null; a.seek = () => { const k = JSON.stringify(a.chroma); if (k !== was) { was = k; a.paint(pic); } }; a.seek(); return a;
}
export async function openPreview(url, name, chroma) {
  if (!isVideo(name)) return openPicture(await (await fetch(url)).blob(), name, chroma, 540);
  const v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, src: url }); await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error("Это видео не читается")); }); v.play().catch(() => {});
  // Первый кадр иногда ещё пустой, а по нему узнаём цвет фона: ждём настоящий
  if (v.requestVideoFrameCallback) await new Promise((ok) => { v.requestVideoFrameCallback(ok); setTimeout(ok, 800); });
  const a = keyed(v.videoWidth, v.videoHeight, chroma, 540); let was = "", dead = false; a.seek = () => { if (dead) return; const k = v.currentTime + JSON.stringify(a.chroma); if (k !== was) { was = k; a.paint(v); } }; a.seek(); a.close = () => { dead = true; v.pause(); v.removeAttribute("src"); }; return a;
}
