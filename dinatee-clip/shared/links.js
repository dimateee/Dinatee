// Разбираем ссылку или ник. Ник без адреса считаем каналом Twitch
export function parseChannel(input) {
  let s = String(input || "").trim(); if (/^@?[\w-]{2,40}$/.test(s)) s = "https://www.twitch.tv/" + s.replace(/^@/, ""); if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  let u; try { u = new URL(s); } catch { throw new Error("Не похоже на ссылку"); } const h = u.hostname.replace(/^(www|m)\./, ""), p = u.pathname.split("/").filter(Boolean);
  if (h === "twitch.tv" && p[0] === "videos" && p[1]) return { kind: "video", platform: "twitch", url: `https://www.twitch.tv/videos/${p[1]}` };
  if ((h === "clips.twitch.tv" && p[0]) || (h === "twitch.tv" && p[1] === "clip" && p[2])) return { kind: "video", platform: "twitch", url: u.href.split("?")[0] };
  if (h === "twitch.tv" && p[0]) return { kind: "channel", platform: "twitch", name: p[0], live: `https://www.twitch.tv/${p[0]}`, vods: `https://www.twitch.tv/${p[0]}/videos?filter=archives&sort=time` };
  if (h === "kick.com" && ["videos", "clips"].includes(p[1]) && p[2]) return { kind: "video", platform: "kick", url: u.href }; if (h === "kick.com" && p[0]) return { kind: "channel", platform: "kick", name: p[0], live: `https://kick.com/${p[0]}`, vods: null };
  if (h === "youtu.be" || (h === "youtube.com" && ["watch", "live", "shorts"].includes(p[0]) && (u.searchParams.get("v") || p[1]))) return { kind: "video", platform: "youtube", url: u.href };
  if (h === "youtube.com" && p[0]) { const b = p[0].startsWith("@") ? p[0] : ["channel", "c", "user"].includes(p[0]) && p[1] ? `${p[0]}/${p[1]}` : null; if (b) return { kind: "channel", platform: "youtube", name: b.replace(/^.*[/@]/, ""), live: `https://www.youtube.com/${b}/live`, vods: `https://www.youtube.com/${b}/streams`, more: `https://www.youtube.com/${b}/videos` }; }
  if (!h.includes(".")) throw new Error("Не похоже на ссылку"); return { kind: "video", platform: "link", url: u.href };
}
// Клип, который сделали сами зрители канала
export const VIEWER = "Клип зрителей";
export const isViewerClip = (url) => /twitch\.tv\/(.*\/clip\/)|clips\.twitch\.tv\/|kick\.com\/[^/]+\/clips\//.test(url);
