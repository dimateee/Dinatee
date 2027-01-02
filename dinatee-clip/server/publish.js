// Публикация на сервере: ключи из .env, токены зашифрованы в базе, ролики лежат на диске
import { createHmac, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import { Accounts, seal, unseal } from "./db.js";
import { at, cfg } from "./config.js";
import { social } from "../shared/social.js";

/* ---------- Ссылка на файл для площадок, которые скачивают видео сами ---------- */
const sig = (id, until) => createHmac("sha256", cfg.secret).update(`clip:${id}:${until}`).digest("base64url").slice(0, 32);
export const signedUrl = (id, hours = 24) => { if (!cfg.publicUrl) throw new Error("В .env не указан PUBLIC_URL: площадка не сможет скачать ролик"); const u = Date.now() + hours * 36e5; return `${cfg.publicUrl}/s/${id}/${u}/${sig(id, u)}.mp4`; };
export const checkSigned = (id, until, s) => { const a = Buffer.from(sig(id, until)), b = Buffer.from(String(s)); return +until > Date.now() && a.length === b.length && timingSafeEqual(a, b); };

let pause = 5000; export const setPollDelay = (ms) => (pause = ms);
const net = social({ fetch: (...a) => fetch(...a), app: (p) => cfg.oauth[p], cb: (p) => `${cfg.publicUrl}/api/oauth/${p}/callback`, secret: (a) => unseal(a.secret), keep: (a, s) => Accounts.set(a.id, { secret: seal(s) }), file: (c) => fs.openAsBlob(at("clips", `${c.id}.mp4`)), link: (c, h) => signedUrl(c.id, h), bot: () => cfg.botToken, people: () => cfg.allowed, pause: () => pause });
export const OAUTH = net.OAUTH;
export const publish = (acc, clip) => { if (!fs.existsSync(at("clips", `${clip.id}.mp4`))) throw new Error("Файл клипа уже удалён"); return net.send(acc, clip); };
export const remind = (acc, clip) => net.remind(acc, clip);
export const connectManual = async (b) => { const a = await net.manual(b); return { ...a, secret: seal(a.secret) }; };
