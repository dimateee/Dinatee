// Посредник на стороне Netlify. Браузер не может сам забрать записи Twitch и отправить ролик в TikTok:
// эти адреса не отвечают чужим сайтам. Посредник только передаёт запрос и ответ, ничего не хранит
// и ходит лишь по адресам из списка, поэтому открытым прокси не становится.
const READ = [
  [/^usher\.ttvnw\.net$/, /^\/(vod\/|api\/channel\/hls\/)/],
  [/^[\w-]+\.cloudfront\.net$/, /^\/[\w-]+_\d+_\d+\/[\w-]+\/[\w.-]+\.(m3u8|ts|mp4|m4s)$/],
  [/^[\w.-]+\.(ttvnw\.net|live-video\.net)$/, /./],
  [/^(clips|stream)\.kick\.com$/, /\.(m3u8|ts|mp4|m4s)$/],
  [/^kick\.com$/, /^\/api\/v2\/(channels|clips)\/[\w-]+(\/(clips|videos))?$/],
];
const SEND = [
  [/^oauth2\.googleapis\.com$/, /^\/token$/],
  [/^open\.tiktokapis\.com$/, /^\/v2\//],
  [/^open-upload[\w-]*\.tiktokapis\.com$/, /^\//],
  [/^api\.instagram\.com$/, /^\/oauth\/access_token$/],
  [/^graph\.instagram\.com$/, /./],
  [/^rupload\.facebook\.com$/, /^\/ig-api-upload\//],
];
const PASS = ["range", "accept", "content-type", "authorization", "content-range", "offset", "file_size", "user-agent"], BACK = ["content-type", "content-range", "accept-ranges", "retry-after"];
const ok = (list, u) => list.some(([h, p]) => h.test(u.hostname) && p.test(u.pathname));
const say = (status, error) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

export default async function relay(req) {
  const here = new URL(req.url); if (here.pathname === "/relay/ping") return Response.json({ relay: 1 }, { headers: { "cache-control": "no-store" } });
  if (req.headers.get("sec-fetch-site") !== "same-origin") return say(403, "Посредник отвечает только своему сайту");
  let u; try { u = new URL(here.searchParams.get("u")); } catch { return say(400, "Нет адреса"); }
  const read = req.method === "GET", send = ["GET", "POST", "PUT"].includes(req.method) && ok(SEND, u); if (u.protocol !== "https:" || u.port || u.username || !(send || (read && ok(READ, u)))) return say(403, "Этого адреса нет в списке");
  const headers = new Headers(); for (const k of PASS) { const v = req.headers.get(k); if (v) headers.set(k, v); }
  // Площадкам нужен точный размер ролика, поэтому отправляем его целым куском, а не потоком
  const body = read ? undefined : await req.arrayBuffer();
  let r; try { r = await fetch(u, { method: req.method, headers, body, redirect: "manual" }); } catch { return say(502, "Площадка не ответила"); }
  const out = new Headers({ "cache-control": "no-store", "cross-origin-resource-policy": "same-origin", "x-content-type-options": "nosniff" }); for (const k of BACK) { const v = r.headers.get(k); if (v) out.set(k, v); }
  // Ответ показываем только как данные: чужая страница не должна открыться под адресом этого сайта
  if (/html|svg|xml|javascript/i.test(out.get("content-type") || "")) out.set("content-type", "text/plain; charset=utf-8");
  return new Response(r.body, { status: r.status >= 300 && r.status < 400 ? 502 : r.status, headers: out });
}
export const config = { path: ["/relay", "/relay/ping"] };
