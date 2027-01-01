// Плейлисты HLS: так Twitch и Kick отдают записи и эфиры, кусками по несколько секунд
const attrs = (l) => Object.fromEntries([...l.slice(l.indexOf(":") + 1).matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)].map((m) => [m[1], m[2].replace(/^"|"$/g, "")]));
const lines = (t) => String(t).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

// Список качеств. Звук без картинки у Twitch лежит отдельным пунктом
export function parseMaster(text, base) {
  const out = []; let a = null;
  for (const l of lines(text)) {
    if (l.startsWith("#EXT-X-STREAM-INF")) a = attrs(l);
    else if (!l.startsWith("#") && a) { out.push({ url: new URL(l, base).href, name: a.VIDEO || a.NAME || "", height: +(a.RESOLUTION?.split("x")[1] || 0), fps: +a["FRAME-RATE"] || 0, rate: +a.BANDWIDTH || 0, codecs: a.CODECS || "" }); a = null; }
  }
  return { video: out.filter((v) => v.height).sort((x, y) => y.height - x.height || y.rate - x.rate), audio: out.find((v) => !v.height) || null };
}
// Куски по порядку: адрес, начало и длина в секундах, общий заголовок файла (init), вставка рекламы
export function parseMedia(text, base) {
  const segs = []; let t = 0, dur = 0, title = "", init = null, seq = 0, ended = false, jump = false;
  for (const l of lines(text)) {
    if (l.startsWith("#EXT-X-MEDIA-SEQUENCE")) seq = +l.split(":")[1] || 0;
    else if (l.startsWith("#EXT-X-MAP")) init = new URL(attrs(l).URI, base).href;
    else if (l.startsWith("#EXTINF")) { const m = l.slice(8).match(/^([\d.]+),?(.*)$/); dur = +m?.[1] || 0; title = m?.[2] || ""; }
    else if (l === "#EXT-X-DISCONTINUITY") jump = true;
    else if (l === "#EXT-X-ENDLIST") ended = true;
    else if (!l.startsWith("#")) { segs.push({ url: new URL(l, base).href, n: seq + segs.length, from: t, dur, init, jump, ad: /^Amazon|stitched/i.test(title) }); t += dur; dur = 0; jump = false; }
  }
  return { segs, duration: t, ended, master: /#EXT-X-STREAM-INF/.test(text) };
}
// Лучшее качество не выше 1080p: больше для вертикального клипа не нужно
export const best = (video, max = 1080) => video.find((v) => v.height <= max) || video.at(-1);
