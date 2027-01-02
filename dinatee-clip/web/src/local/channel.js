// Каналы Twitch и Kick без сервера: список записей, клипы зрителей, эфир
import { LANGS } from "../../../shared/preset.js";
import { VIEWER, parseChannel } from "../../../shared/links.js";
import { best, parseMaster, parseMedia } from "../../../shared/hls.js";
import { grab, relay } from "./net.js";

// Открытый номер сайта Twitch: с ним канал виден так же, как любому зрителю без входа
const ID = "kimne78kx3ncx6brgo4mv6wki5h1ko", PLAYER = '{platform:"web",playerBackend:"mediaplayer",playerType:"site"}';
async function gql(query) {
  let r; try { r = await fetch("https://gql.twitch.tv/gql", { method: "POST", headers: { "client-id": ID, "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(20000) }); } catch { throw new Error("Twitch не отвечает. Проверь интернет или отключи блокировщик рекламы для этого сайта"); }
  const j = await r.json().catch(() => ({})); if (!j.data) throw new Error("Twitch не отдал данные канала"); return j.data;
}
// На каком языке говорят: так указал сам автор канала
const tongue = (l) => { const k = String(l || "").slice(0, 2).toLowerCase(); return LANGS.some(([x]) => x === k) ? { lang: k } : {}; };
const q = JSON.stringify, VID = "edges{node{id title lengthSeconds game{displayName}}}";
const vod = (kind) => ({ node: v }) => ({ url: `https://www.twitch.tv/videos/${v.id}`, title: v.title || "Запись", duration: v.lengthSeconds, game: v.game?.displayName, kind });
async function kick(path) { const u = "https://kick.com/api/v2/" + path; try { return await grab(u, { as: "json", open: true, tries: 1 }); } catch (e) { if (e.status === 404) throw new Error("Такого канала на Kick нет"); if (!relay.on) throw new Error("Kick не отдал список. Попробуй позже"); return grab(u, { as: "json", tries: 2 }); } }

export const NO_YOUTUBE = "YouTube не отдаёт видео другим сайтам и облачным серверам. Вставь канал этого автора на Twitch или Kick, а видео с YouTube добавь файлом";
// Разобрать ссылку и проверить, что этот канал есть
export async function check(input) {
  const c = parseChannel(input); if (c.platform === "youtube") throw new Error(NO_YOUTUBE); if (c.kind !== "channel") return c;
  if (c.platform === "twitch") { const { user: u } = await gql(`{user(login:${q(c.name.toLowerCase())}){displayName broadcastSettings{language}}}`); if (!u) throw new Error(`Канала «${c.name}» на Twitch нет`); return { ...c, name: u.displayName || c.name, ...tongue(u.broadcastSettings?.language), login: c.name.toLowerCase() }; }
  if (c.platform === "kick") { const k = await kick(`channels/${encodeURIComponent(c.name)}`); return { ...c, name: k.user?.username || c.name, ...tongue(k.livestream?.lang_iso), login: c.name.toLowerCase() }; }
  return c;
}
const nick = (ch) => ch.login || ch.name.toLowerCase();
// Записи эфиров и хайлайты. Без посредника их не скачать, поэтому тогда список пустой
export async function vods(ch) {
  if (ch.platform !== "twitch" || !relay.on) return []; const { user: u } = await gql(`{user(login:${q(nick(ch))}){a:videos(first:20,type:ARCHIVE,sort:TIME){${VID}} h:videos(first:10,type:HIGHLIGHT,sort:TIME){${VID}}}}`); if (!u) return [];
  const on = await live(ch).catch(() => null); return [...u.a.edges.map(vod("Эфир")).filter((v) => !on?.vod || !v.url.endsWith(on.vod)), ...u.h.edges.map(vod("Хайлайт"))];
}
export async function viewerClips(ch) {
  if (ch.platform === "kick") { if (!relay.on) throw new Error("Клипы Kick идут через посредника. Выложи сайт на Netlify через GitHub, шаги на главной"); let list = []; for (const time of ["month", "all"]) { list = (await kick(`channels/${encodeURIComponent(nick(ch))}/clips?cursor=0&sort=view&time=${time}`)).clips || []; if (list.length) break; } return list.map((c) => ({ url: `https://kick.com/${nick(ch)}/clips/${c.id}`, title: c.title || "Клип", duration: c.duration, game: c.category?.name, kind: VIEWER, src: c.clip_url })); }
  if (ch.platform !== "twitch") return []; for (const period of ["LAST_MONTH", "ALL_TIME"]) { const { user: u } = await gql(`{user(login:${q(nick(ch))}){clips(first:20,criteria:{period:${period},sort:VIEWS_DESC}){edges{node{slug title durationSeconds game{displayName}}}}}}`), l = (u?.clips?.edges || []).map(({ node: c }) => ({ url: `https://www.twitch.tv/${nick(ch)}/clip/${c.slug}`, title: c.title || "Клип", duration: c.durationSeconds, game: c.game?.displayName, kind: VIEWER })); if (l.length) return l; } return [];
}
// Идёт ли эфир. vod — номер записи, которая пишется прямо сейчас: по ней эфир режется дешевле всего
export async function live(ch) {
  if (ch.platform === "kick") { const k = await kick(`channels/${encodeURIComponent(nick(ch))}`); return k.livestream?.is_live ? { title: k.livestream.session_title || "Эфир", game: k.livestream.categories?.[0]?.name, hls: k.playback_url } : null; }
  const { user: u } = await gql(`{user(login:${q(nick(ch))}){stream{title game{displayName}} videos(first:1,type:ARCHIVE,sort:TIME){edges{node{id status}}}}}`); if (!u?.stream) return null; const v = u.videos?.edges?.[0]?.node; return { title: u.stream.title || "Эфир", game: u.stream.game?.displayName, vod: v?.status === "RECORDING" ? v.id : null };
}
const usher = (path, t) => `https://usher.ttvnw.net/${path}.m3u8?` + new URLSearchParams({ allow_source: "true", allow_audio_only: "true", supported_codecs: "h264", player: "twitchweb", sig: t.signature, token: t.value });
// Плейлисты записи: звук отдельно, картинка отдельно
export async function openVod(id, signal) {
  const { t, v: info } = await gql(`{t:videoPlaybackAccessToken(id:${q(id)},params:${PLAYER}){value signature} v:video(id:${q(id)}){title language game{displayName} owner{displayName}}}`); if (!t || !info) throw new Error("Эту запись уже удалили");
  const u = usher("vod/" + id, t), m = parseMaster(await grab(u, { as: "text", signal }).catch((e) => { throw e.status === 403 ? new Error("Эта запись только для подписчиков канала") : e; }), u), v = best(m.video); if (!v) throw new Error("У записи нет картинки"); return { video: v.url, audio: (m.audio || m.video.at(-1)).url, title: [info.owner?.displayName, info.title].filter(Boolean).join(": "), game: info.game?.displayName, by: info.owner?.displayName, ...tongue(info.language) };
}
export async function openLive(ch, on, signal) {
  let u = on.hls; if (ch.platform === "twitch") { const { t } = await gql(`{t:streamPlaybackAccessToken(channelName:${q(nick(ch))},params:${PLAYER}){value signature}}`); u = usher("api/channel/hls/" + nick(ch), t); }
  // В эфире качество 720p: он весь идёт через Netlify, а трафик там не бесконечный
  const m = parseMaster(await grab(u, { as: "text", signal }), u), v = best(m.video, 720); if (!v) throw new Error("Эфир не открылся"); return v.url;
}
// Клип зрителей целиком
export async function clipFile(url, signal) {
  if (/kick\.com/.test(url)) { const id = url.split("/").pop().split("?")[0], k = await kick("clips/" + encodeURIComponent(id)), src = k.clip?.clip_url || k.clip_url; if (!src) throw new Error("Kick не отдал этот клип"); let list = parseMedia(await grab(src, { as: "text", signal }), src); if (list.master) { const v = best(parseMaster(await grab(src, { as: "text", signal }), src).video); list = parseMedia(await grab(v.url, { as: "text", signal }), v.url); } const parts = []; for (const s of list.segs) parts.push(await grab(s.url, { range: s.range, signal })); return Object.assign(new Blob([...(list.segs[0]?.init ? [await grab(list.segs[0].init, { signal })] : []), ...parts]), { title: (k.clip || k).title, game: (k.clip || k).category?.name, by: (k.clip || k).channel?.username }); }
  const { c } = await gql(`{c:clip(slug:${q(url.split("/").pop())}){playbackAccessToken(params:${PLAYER}){value signature} videoQualities{quality sourceURL} title language game{displayName} broadcaster{displayName}}}`); if (!c) throw new Error("Этот клип уже удалили");
  const list = (c.videoQualities || []).filter((v) => +v.quality <= 1080).sort((a, b) => /h264/.test(b.sourceURL) - /h264/.test(a.sourceURL) || b.quality - a.quality); if (!list.length) throw new Error("Twitch не отдал видео этого клипа");
  return grab(`${list[0].sourceURL}?` + new URLSearchParams({ sig: c.playbackAccessToken.signature, token: c.playbackAccessToken.value }), { open: true, signal }).then((b) => Object.assign(b, { title: c.title, game: c.game?.displayName, by: c.broadcaster?.displayName }, tongue(c.language)));
}
