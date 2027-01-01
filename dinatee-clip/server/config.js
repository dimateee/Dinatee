import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const env = process.env;
export const DATA = path.resolve(env.DATA_DIR || "data");
for (const d of ["clips", "files", "tmp", "rec"]) fs.mkdirSync(path.join(DATA, d), { recursive: true });
export const at = (...p) => path.join(DATA, ...p);

// Секрет для подписи и шифрования ключей. Если не задан в .env, создаётся один раз и хранится рядом с базой
function secret() {
  if (env.APP_SECRET) return env.APP_SECRET;
  const f = at("secret.key");
  if (!fs.existsSync(f)) fs.writeFileSync(f, randomBytes(32).toString("hex"), { mode: 0o600 });
  return fs.readFileSync(f, "utf8").trim();
}
export const cfg = {
  port: Number(env.PORT) || 8080,
  secret: secret(),
  password: env.PASSWORD || "",
  publicUrl: (env.PUBLIC_URL || "").replace(/\/+$/, ""),
  tz: env.TZ_OFFSET ? Number(env.TZ_OFFSET) : 180,
  clipDays: Number(env.CLIP_DAYS) || 14,
  keepSource: env.KEEP_SOURCE === "1",
  liveChunk: Number(env.LIVE_CHUNK_MIN) || 20,
  botToken: (env.TELEGRAM_BOT_TOKEN || "").trim(),
  allowed: (env.TELEGRAM_ALLOWED_IDS || "").split(",").map((s) => s.trim()).filter(Boolean),
  oauth: {
    youtube: { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET },
    tiktok: { id: env.TIKTOK_CLIENT_KEY, secret: env.TIKTOK_CLIENT_SECRET },
    instagram: { id: env.INSTAGRAM_APP_ID, secret: env.INSTAGRAM_APP_SECRET },
  },
};
if (!cfg.password) {
  const f = at("password.txt");
  if (!fs.existsSync(f)) fs.writeFileSync(f, randomBytes(6).toString("base64url"), { mode: 0o600 });
  cfg.password = fs.readFileSync(f, "utf8").trim(); cfg.generated = true;
}
