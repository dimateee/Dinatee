// Netlify: /api/ping — «это сайт RITM, проект такой-то». По нему бот проверяет, что свой домен
// (ritmru.ru) действительно открывает этот сайт, а не заглушку регистратора (см. netlify/lib/site-url.mjs).
export default async (req, context) => Response.json(
  { ok: true, app: "ritm", site: context?.site?.id || null },
  { headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } },
);

export const config = { path: "/api/ping", method: ["GET", "HEAD"] };
