// Хранилище в браузере: настройки и список клипов отдельно, сами ролики и картинки отдельно
const NAME = "dinatee-clip";
let db = null; const mem = new Map(), urls = new Map();
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const at = (store, mode = "readonly") => db.transaction(store, mode).objectStore(store);

export async function openStore() {
  try { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("blobs"); }; db = await req(r); } catch { db = null; return null; } // приватное окно: работаем без сохранения
  const keys = await req(at("blobs").getAllKeys()), all = await req(at("blobs").getAll()); keys.forEach((k, i) => show(k, all[i])); return req(at("kv").get("state"));
}
export const saveState = async (s) => { if (db) await req(at("kv", "readwrite").put(s, "state")); };
const show = (k, blob) => { const old = urls.get(k); if (old) URL.revokeObjectURL(old); mem.set(k, blob); urls.set(k, URL.createObjectURL(blob)); };
export async function put(k, blob) {
  show(k, blob); if (!db) return;
  try { await req(at("blobs", "readwrite").put(blob, k)); } catch (e) { throw new Error(e?.name === "QuotaExceededError" ? "На диске не хватает места для клипов. Удали старые клипы и попробуй снова" : "Браузер не сохранил клип"); }
}
export async function drop(...keys) { for (const k of keys) { const u = urls.get(k); if (u) URL.revokeObjectURL(u); urls.delete(k); mem.delete(k); if (db) await req(at("blobs", "readwrite").delete(k)).catch(() => {}); } }
export const blobOf = (k) => mem.get(k) || null;
export const urlOf = (k) => urls.get(k) || "";
