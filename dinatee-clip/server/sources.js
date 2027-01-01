// Каналы и записи. Скачивание и эфиры идут через yt-dlp
import fs from "node:fs";
import { spawn } from "node:child_process";
import { at, cfg } from "./config.js";
import { run, running } from "./media.js";

// YouTube просит решить JS-задачу, yt-dlp делает это через уже установленный Node
const YT = ["--js-runtimes", `node:${process.execPath}`, "--no-warnings", "--no-playlist", "--socket-timeout", "30", ...(fs.existsSync(at("cookies.txt")) ? ["--cookies", at("cookies.txt")] : [])];
// Разбираем ссылку или ник. Ник без адреса считаем каналом Twitch
export function parseChannel(input) {
  let s = String(input || "").trim(); if (/^@?[\w-]{2,40}$/.test(s)) s = "https://www.twitch.tv/" + s.replace(/^@/, ""); if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  let u; try { u = new URL(s); } catch { throw new Error("Не похоже на ссылку"); } const h = u.hostname.replace(/^(www|m)\./, ""), p = u.pathname.split("/").filter(Boolean);
  if (h === "twitch.tv" && p[0] === "videos" && p[1]) return { kind: "video", platform: "twitch", url: `https://www.twitch.tv/videos/${p[1]}` };
  if ((h === "clips.twitch.tv" && p[0]) || (h === "twitch.tv" && p[1] === "clip" && p[2])) return { kind: "video", platform: "twitch", url: u.href.split("?")[0] };
  if (h === "twitch.tv" && p[0]) return { kind: "channel", platform: "twitch", name: p[0], live: `https://www.twitch.tv/${p[0]}`, vods: `https://www.twitch.tv/${p[0]}/videos?filter=archives&sort=time` };
  if (h === "kick.com" && p[1] === "videos" && p[2]) return { kind: "video", platform: "kick", url: u.href }; if (h === "kick.com" && p[0]) return { kind: "channel", platform: "kick", name: p[0], live: `https://kick.com/${p[0]}`, vods: null };
  if (h === "youtu.be" || (h === "youtube.com" && ["watch", "live", "shorts"].includes(p[0]) && (u.searchParams.get("v") || p[1]))) return { kind: "video", platform: "youtube", url: u.href };
  if (h === "youtube.com" && p[0]) { const b = p[0].startsWith("@") ? p[0] : ["channel", "c", "user"].includes(p[0]) && p[1] ? `${p[0]}/${p[1]}` : null; if (b) return { kind: "channel", platform: "youtube", name: b.replace(/^.*[/@]/, ""), live: `https://www.youtube.com/${b}/live`, vods: `https://www.youtube.com/${b}/streams`, more: `https://www.youtube.com/${b}/videos` }; }
  if (!h.includes(".")) throw new Error("Не похоже на ссылку"); return { kind: "video", platform: "link", url: u.href };
}
const json = async (args, ms = 60000) => JSON.parse((await run("yt-dlp", [...YT, "-J", ...args], { collect: true, signal: AbortSignal.timeout(ms) })).toString());
const grabber = (n) => async (u, kind) => { const j = await json(["--yes-playlist", "--flat-playlist", "--playlist-end", String(n), "--", u]); return (j.entries || []).filter((e) => e && e.live_status !== "is_live" && e.live_status !== "is_upcoming").map((e) => ({ url: e.url?.startsWith("http") ? e.url : e.webpage_url || e.url, title: e.title || "Запись", duration: e.duration || null, kind })); };
// Многие стримеры закрывают прошлые эфиры на Twitch. Тогда берём хайлайты, а если и их нет, лучшие клипы зрителей за месяц
export const VIEWER = "Клип зрителей";
export async function extras(ch, grab = grabber(20), both = false) { const out = []; if (ch.platform !== "twitch") return []; for (const [q, kind] of [["videos?filter=highlights&sort=time", "Хайлайт"], ["clips?filter=clips&range=30d", VIEWER]]) { const l = await grab(`${ch.live}/${q}`, kind).catch(() => []); out.push(...l); if (out.length && !both) break; } return out; }
export async function vods(ch, n = 20) {
  if (ch.platform === "kick") { const r = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(ch.name)}/videos`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) }).catch(() => null); if (!r?.ok) throw new Error("Kick не отдал список записей. Вставь ссылку на конкретную запись"); return (await r.json()).slice(0, n).map((v) => ({ url: `https://kick.com/${ch.name}/videos/${v.video?.uuid || v.uuid}`, title: v.session_title || "Запись", duration: (v.duration || 0) / 1000 })); }
  const grab = grabber(n);
  // На YouTube сначала обычные видео канала, потом прошедшие эфиры
  const r = await Promise.allSettled([ch.more && grab(ch.more, "Видео"), ch.vods && grab(ch.vods, "Эфир")].filter(Boolean)), list = r.flatMap((x) => x.value || []), fail = r.find((x) => x.reason)?.reason;
  if (!list.length) list.push(...(await extras(ch, grab)));
  if (!list.length && fail) throw new Error("Не удалось получить видео канала: " + fail.message.replace(/^yt-dlp: (ERROR: )?/, "")); return list;
}
export async function isLive(ch) { try { const j = await json(["--", ch.live], 45000); return j.is_live ? { title: j.title || j.description || "Эфир" } : null; } catch { return null; } }
export async function download(url, out, onProgress = () => {}) {
  if (!/^https?:\/\//i.test(url)) throw new Error("Нужна ссылка http");
  await run("yt-dlp", [...YT, "-f", "bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b", "--merge-output-format", "mkv", "--concurrent-fragments", "4", "--newline", "--progress-template", "download:P %(progress._percent_str)s", "-o", out.replace(/%/g, "%%") + ".%(ext)s", "--", url], { onLine: (l) => { const m = l.match(/^P\s+([\d.]+)%/); if (m) onProgress(m[1] / 100); } });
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
