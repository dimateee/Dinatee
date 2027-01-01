import { DatabaseSync } from "node:sqlite";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { at, cfg } from "./config.js";

const db = new DatabaseSync(at("app.db"));
db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000");

// Каждая коллекция — таблица с JSON-документами. Объёмы тут в тысячах строк, этого достаточно
function col(name) {
  db.exec(`CREATE TABLE IF NOT EXISTS ${name} (id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL)`);
  const q = { all: db.prepare(`SELECT id, data FROM ${name} ORDER BY id`), one: db.prepare(`SELECT id, data FROM ${name} WHERE id = ?`), ins: db.prepare(`INSERT INTO ${name} (data) VALUES (?)`), upd: db.prepare(`UPDATE ${name} SET data = ? WHERE id = ?`), del: db.prepare(`DELETE FROM ${name} WHERE id = ?`) };
  const un = (r) => r && { ...JSON.parse(r.data), id: r.id }, pack = ({ id, ...d }) => JSON.stringify(d);
  const api = {
    list: (f) => { const a = q.all.all().map(un); return f ? a.filter(f) : a; },
    get: (id) => (Number.isInteger(+id) ? un(q.one.get(+id)) : undefined),
    add: (d) => { const doc = { created: Date.now(), ...d }; return { ...doc, id: Number(q.ins.run(pack(doc)).lastInsertRowid) }; },
    set: (id, patch) => { const o = api.get(id); if (!o) return null; const n = { ...o, ...patch, id: o.id }; q.upd.run(pack(n), o.id); return n; },
    del: (id) => q.del.run(+id).changes > 0,
  };
  return api;
}
export const Channels = col("channels"), Recordings = col("recordings"), Clips = col("clips"), Accounts = col("accounts"), Posts = col("posts"), Presets = col("presets"), Hypnos = col("hypnos"), AIs = col("ais"), Offers = col("offers"), Files = col("files"), Jobs = col("jobs");

db.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)");
const kg = db.prepare("SELECT v FROM kv WHERE k = ?"), ks = db.prepare("INSERT INTO kv VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v");
export const kv = { get: (k, d) => { const r = kg.get(k); return r ? JSON.parse(r.v) : d; }, set: (k, v) => ks.run(k, JSON.stringify(v)) };

// Ключи API и токены соцсетей лежат в базе только зашифрованными
const key = createHash("sha256").update("vault:" + cfg.secret).digest();
export function seal(v) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv), b = Buffer.concat([c.update(JSON.stringify(v), "utf8"), c.final()]); return [iv, c.getAuthTag(), b].map((x) => x.toString("base64url")).join("."); }
export function unseal(s) { if (!s) return null; const [iv, tag, b] = s.split(".").map((x) => Buffer.from(x, "base64url")), d = createDecipheriv("aes-256-gcm", key, iv); d.setAuthTag(tag); return JSON.parse(Buffer.concat([d.update(b), d.final()]).toString("utf8")); }
