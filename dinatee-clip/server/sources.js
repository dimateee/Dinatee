// Каналы и записи. Скачивание и эфиры идут через yt-dlp
import fs from "node:fs";
import { spawn } from "node:child_process";
import { at, cfg } from "./config.js";
import { run, running } from "./media.js";
import { VIEWER } from "../shared/links.js";
export { VIEWER, parseChannel } from "../shared/links.js";

// YouTube просит решить JS-задачу, yt-dlp делает это через уже установленный Node
const YT = ["--js-runtimes", `node:${process.execPath}`, "--no-warnings", "--no-playlist", "--socket-timeout", "30", ...(fs.existsSync(at("cookies.txt")) ? ["--cookies", at("cookies.txt")] : [])];
const json = async (args, ms = 60000) => JSON.parse((await run("yt-dlp", [...YT, "-J", ...args], { collect: true, signal: AbortSignal.timeout(ms) })).toString());
const grabber = (n) => async (u, kind) => { const j = await json(["--yes-playlist", "--flat-playlist", "--playlist-end", String(n), "--", u]); return (j.entries || []).filter((e) => e && e.live_status !== "is_live" && e.live_status !== "is_upcoming").map((e) => ({ url: e.url?.startsWith("http") ? e.url : e.webpage_url || e.url, title: e.title || "Запись", duration: e.duration || null, kind })); };
// Многие стримеры закрывают прошлые эфиры на Twitch. Тогда берём хайлайты, а если и их нет, лучшие клипы зрителей за месяц
export async function extras(ch, grab = grabber(20), both = false) { const out = []; if (ch.platform !== "twitch") return []; for (const [q, kind] of [["videos?filter=highlights&sort=time", "Хайлайт"], ["clips?filter=clips&range=30d", VIEWER]]) { const l = await grab(`${ch.live}/${q}`, kind).catch(() => []); out.push(...l); if (out.length && !both) break; } return out; }
export async function vods(ch, n = 20) {
  if (ch.platform === "kick") { const r = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(ch.name)}/videos`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) }).catch(() => null); if (!r?.ok) throw new Error("Kick не отдал список записей. Вставь ссылку на конкретную запись"); return (await r.json()).slice(0, n).map((v) => ({ url: `https://kick.com/${ch.name}/videos/${v.video?.uuid || v.uuid}`, title: v.session_title || "Запись", game: v.categories?.[0]?.name, duration: (v.duration || 0) / 1000 })); }
  const grab = grabber(n);
  // На YouTube сначала обычные видео канала, потом прошедшие эфиры
  const r = await Promise.allSettled([ch.more && grab(ch.more, "Видео"), ch.vods && grab(ch.vods, "Эфир")].filter(Boolean)), list = r.flatMap((x) => x.value || []), fail = r.find((x) => x.reason)?.reason;
  if (!list.length) list.push(...(await extras(ch, grab)));
  if (!list.length && fail) throw new Error("Не удалось получить видео канала: " + fail.message.replace(/^yt-dlp: (ERROR: )?/, "")); return list;
}
export async function isLive(ch) { try { const j = await json(["--", ch.live], 45000); return j.is_live ? { title: j.title || j.description || "Эфир", game: j.categories?.[0] } : null; } catch { return null; } }
// onInfo получает игру и автора: они нужны для описания и хэштегов
export async function download(url, out, onProgress = () => {}, onInfo = () => {}) {
  if (!/^https?:\/\//i.test(url)) throw new Error("Нужна ссылка http");
  const note = out + "-about", esc = (s) => s.replace(/%/g, "%%"); fs.rmSync(note, { force: true });
  await run("yt-dlp", [...YT, "--print-to-file", "before_dl:%(.{uploader,channel,categories,chapters,extractor_key})j", esc(note), "-f", "bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b", "--merge-output-format", "mkv", "--concurrent-fragments", "4", "--newline", "--progress-template", "download:P %(progress._percent_str)s", "-o", esc(out) + ".%(ext)s", "--", url], { onLine: (l) => { const m = l.match(/^P\s+([\d.]+)%/); if (m) onProgress(m[1] / 100); } });
  try { const j = JSON.parse(fs.readFileSync(note, "utf8").trim().split("\n")[0]), twitch = /^twitch/i.test(j.extractor_key || ""); onInfo({ game: j.categories?.[0] || (twitch && j.chapters?.[0]?.title) || "", by: j.channel || (/clips/i.test(j.extractor_key || "") ? "" : j.uploader) || "" }); } catch { /* не главное */ } fs.rmSync(note, { force: true });
  const dir = at("rec"), name = out.split("/").pop(), f = fs.readdirSync(dir).find((x) => x.startsWith(name + ".") && !x.endsWith(".part")); if (!f) throw new Error("Файл не скачался"); return at("rec", f);
}
// Пишем эфир кусками и отдаём каждый готовый кусок сразу в работу
export async function recordLive(ch, tag, onChunk, signal) {
  const src = (await run("yt-dlp", [...YT, "-f", "b[height<=1080]/b", "-g", "--", ch.live], { collect: true, signal: AbortSignal.timeout(60000) })).toString().trim().split("\n")[0]; if (!/^https?:/.test(src)) throw new Error("Не удалось открыть эфир");
  return recordUrl(src, tag, onChunk, signal, cfg.liveChunk * 60);
}
export function recordUrl(src, tag, onChunk, signal, seconds) {
  return new Promise((ok, fail) => {
    const list = at("rec", `${tag}.csv`), p = spawn("ffmpeg", ["-v", "error", "-nostdin", "-rw_timeout", "30000000", "-i", src, "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy", "-f", "segment", "-segment_time", String(seconds), "-reset_timestamps", "1", "-segment_list", list, "-segment_list_type", "csv", at("rec", `${tag}-%04d.mkv`)], { stdio: ["ignore", "ignore", "pipe"] }); running.add(p); let err = "", seen = 0;
    const scan = () => { if (!fs.existsSync(list)) return; const l = fs.readFileSync(list, "utf8").split("\n").filter(Boolean); for (; seen < l.length; seen++) onChunk(at("rec", l[seen].split(",")[0])); }, timer = setInterval(scan, 5000);
    signal?.addEventListener("abort", () => p.kill("SIGINT"), { once: true }); p.stderr.on("data", (d) => (err = (err + d).slice(-500))); p.on("error", (e) => { clearInterval(timer); fail(e); }); p.on("close", () => { clearInterval(timer); running.delete(p); scan(); fs.rmSync(list, { force: true }); seen || signal?.aborted ? ok(seen) : fail(new Error("Эфир не записался: " + err.trim().slice(-200))); });
  });
}
