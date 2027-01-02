// Звук ударов залипалки в предпросмотре. В готовом клипе те же звуки собирает hypnoSound
import { PLINK, plink } from "../../shared/hypno.js";
let cx = null, last = 0;
export function ping(v, n, volume) {
  cx ||= new AudioContext(); if (cx.state === "suspended") cx.resume(); if (cx.currentTime - last < 0.045) return; last = cx.currentTime;
  const b = cx.createBuffer(1, Math.ceil(PLINK * cx.sampleRate), cx.sampleRate), s = cx.createBufferSource(), g = cx.createGain(); plink(b.getChannelData(0), 0, cx.sampleRate, v, n); g.gain.value = Math.min(1.5, volume); s.buffer = b; s.connect(g).connect(cx.destination); s.start();
}
