// Настройки монтажа (пресет), роли ИИ и общие справочники
export const W = 1080, H = 1920, FPS = 30;

export const FONTS = [
  { id: "Montserrat Black", file: "Montserrat_900Black.ttf" },
  { id: "Montserrat Italic", file: "Montserrat_800ExtraBold_Italic.ttf" },
  { id: "Unbounded", file: "Unbounded_800ExtraBold.ttf" },
  { id: "Rubik Black", file: "Rubik_900Black.ttf" },
  { id: "Oswald", file: "Oswald_700Bold.ttf" },
];

// Вырезать однотонный фон: какой цвет убрать, насколько похожие оттенки и насколько мягко
export const CHROMA = { on: false, color: "#00ff00", tol: 0.3, soft: 0.1, spill: true };
export const DEFAULT_PRESET = {
  name: "Стандарт",
  // auto у надписей: сами уходят от лица, пока их не передвинули руками. fx.tight: вырезать тихие паузы
  // camBox и lowBox — свои места вебки и нижней части {x, y, w, h}. Пока их нет, кадр делит граница split
  layout: { mode: "auto", split: 0.45, camZoom: 1, camBox: null, lowBox: null },
  hypno: { on: true, pick: "random", sound: false, volume: 0.25 },
  title: { on: true, font: "Montserrat Black", size: 62, color: "#ffffff", accent: "#39e07a", box: false, boxColor: "#0b0b0d", x: 540, y: 150, upper: true, seconds: 0, auto: true },
  subs: { on: true, font: "Montserrat Italic", size: 66, color: "#ffffff", accent: "#39e07a", box: true, boxColor: "#123322", x: 540, y: 900, upper: false, words: 3, auto: true },
  hook: { on: false, seconds: 2 },
  fx: { zoom: "slow", mirror: false, speed: 1, brightness: 0, contrast: 1, saturation: 1.08, hue: 0, vignette: true, grain: false, flash: true, tight: true },
  particles: { on: false, type: "snow", density: 40 },
  vary: { on: false, power: 0.5, mirror: false }, // небольшие отличия у каждого клипа
  banner: { on: false, file: null, x: 340, y: 620, w: 400, opacity: 1, chroma: CHROMA },
  mark: { on: false, text: "@мой_канал", x: 540, y: 1700, size: 36, opacity: 0.55 },
  pause: { on: false, file: null, at: 0.5, seconds: 2, x: null, y: null, w: null, dim: 0.55, chroma: CHROMA },
  music: { on: false, file: null, volume: 0.12 },
  voice: { on: false },
};

const P = (name, over) => ({ id: "tpl-" + name.toLowerCase(), builtin: true, ...merge(DEFAULT_PRESET, { name, ...over }) });
export const TEMPLATES = [
  P("Стандарт", {}),
  P("Импульс", { title: { font: "Unbounded", size: 54, accent: "#ff4a3d", box: true }, subs: { font: "Montserrat Black", accent: "#ffd23d", box: false, size: 78, upper: true, words: 2 }, hook: { on: true, seconds: 2 }, fx: { zoom: "punch", contrast: 1.08, saturation: 1.2 } }),
  P("Чисто", { layout: { mode: "full" }, title: { font: "Rubik Black", y: 260, size: 66 }, subs: { font: "Rubik Black", box: false, y: 1380, accent: "#ffe14a" }, fx: { zoom: "none", vignette: false, flash: false } }),
];

export function merge(a, b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return b === undefined ? structuredClone(a) : b;
  const out = a && typeof a === "object" && !Array.isArray(a) ? structuredClone(a) : {};
  for (const k of Object.keys(b)) { if (k === "__proto__") continue; out[k] = out[k] && typeof out[k] === "object" && !Array.isArray(out[k]) ? merge(out[k], b[k]) : structuredClone(b[k]); }
  return out;
}

// У каждого клипа чуть свои цвет, скорость и кадр. Отличия зависят только от номера клипа, поэтому перемонтаж их не меняет
const noise = (seed) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function unique(preset, seed) {
  const v = preset.vary; if (!v?.on) return preset; const r = noise(seed), k = Math.min(1, Math.max(0, v.power)), d = (n) => (r() * 2 - 1) * n * k, lim = (x, a, b) => +Math.min(b, Math.max(a, x)).toFixed(3), fx = preset.fx;
  return merge(preset, { layout: { camZoom: lim(preset.layout.camZoom + r() * 0.14 * k, 1, 2.6) }, fx: { speed: lim(fx.speed + d(0.05), 0.75, 1.35), brightness: lim(fx.brightness + d(0.04), -0.3, 0.3), contrast: lim(fx.contrast + d(0.08), 0.7, 1.5), saturation: lim(fx.saturation + d(0.16), 0, 2), hue: lim(fx.hue + d(9), -40, 40), mirror: v.mirror && r() < 0.5 ? !fx.mirror : fx.mirror } });
}
// Кнопка «Рандом»: новый стиль целиком, файлы и раскладка остаются на месте
export function randomPreset(p, rand = Math.random) {
  const pick = (a) => a[Math.floor(rand() * a.length)], font = () => pick(FONTS).id, hot = () => pick(["#39e07a", "#ffd23d", "#ff4a3d", "#35d6ff", "#ff6ac1", "#b58cff", "#ff9a3d", "#c6ff3d"]), dark = () => pick(["#0b0b0d", "#123322", "#2a0d10", "#0d1c33", "#25103a"]), yes = (k) => rand() < k, num = (a, b, s) => +(a + Math.round((rand() * (b - a)) / s) * s).toFixed(3), a = hot();
  return merge(p, { title: { font: font(), size: num(52, 74, 2), accent: a, box: yes(0.4), boxColor: dark(), upper: yes(0.7) }, subs: { font: font(), size: num(58, 84, 2), accent: yes(0.6) ? a : hot(), box: yes(0.5), boxColor: dark(), upper: yes(0.4), words: num(1, 4, 1) }, fx: { zoom: pick(["none", "slow", "slow", "punch"]), contrast: num(1, 1.12, 0.01), saturation: num(1, 1.3, 0.02), hue: num(-6, 6, 1), vignette: yes(0.6), flash: yes(0.6), grain: yes(0.2) }, hook: { on: yes(0.4) }, particles: { on: yes(0.3), type: pick(["snow", "sparks", "dust", "hearts", "confetti", "bubbles"]), density: num(20, 70, 5) } });
}

export const STRICT = { soft: ["Мягче", 50], normal: ["Стандарт", 65], hard: ["Строже", 78], custom: ["Своё", null] };
export const LENGTHS = { "10-30": [10, 30], "30-60": [30, 60], "61-70": [61, 70] };
export const DEFAULT_CHANNEL = { mode: null, presetId: "tpl-стандарт", limit: 0, strict: "normal", minScore: 65, lengths: [], accounts: [], cam: null, game: null, blur: [] };
export const threshold = (ch) => (ch.strict === "custom" ? Number(ch.minScore) || 0 : (STRICT[ch.strict] || STRICT.normal)[1]);
export const lengthRange = (ch) => { const b = (ch.lengths || []).map((k) => LENGTHS[k]).filter(Boolean); return b.length ? b : [[10, 70]]; };

export const PLATFORMS = { tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", telegram: "Telegram", webhook: "Вебхук" };

// Шаги конвейера, на которые можно поставить свои ИИ
export const ROLES = {
  stt: { name: "Слух", does: "Превращает речь в текст с таймкодами", many: false, without: "Без него моменты ищутся только по громкости, субтитров нет" },
  finder: { name: "Охотник", does: "Читает расшифровку и находит моменты для клипов", many: true, without: "Без него сервис сам берёт законченные мысли: вопросы, споры, истории, эмоции" },
  judge: { name: "Судья", does: "Ставит клипу балл от 0 до 100", many: true, without: "Без него балл считается по началу, концу и живости речи" },
  titler: { name: "Заголовки", does: "Придумывает надпись на клипе", many: false, without: "Без него надписью станет фраза из клипа" },
  caption: { name: "Описание", does: "Пишет подпись и хэштеги к посту", many: false, without: "Без него текст и хэштеги собираются сами: по словам из клипа, игре и каналу" },
  voice: { name: "Голос", does: "Озвучивает заголовок в начале клипа", many: false, without: "Без него клип идёт с исходным звуком" },
};
export const PROVIDERS = {
  local: { name: "Встроенный, бесплатно", roles: ["stt"] },
  anthropic: { name: "Claude", roles: ["finder", "judge", "titler", "caption"], key: true },
  openai: { name: "Совместимый с OpenAI", roles: ["stt", "finder", "judge", "titler", "caption", "voice"], key: true, url: true },
  elevenlabs: { name: "ElevenLabs", roles: ["stt", "voice"], key: true },
  webhook: { name: "Мой ИИ по ссылке", roles: ["stt", "finder", "judge", "titler", "caption", "voice"], url: true, key: true },
};
// Русскую и английскую речь всегда слушает GigaAM: она и точнее, и быстрее. Выбор ниже касается остальных языков
export const SPEECH = [["small", "Быстрая: ещё 0,5 ГБ на диске"], ["large-v3-turbo", "Точная: ещё 1,6 ГБ на диске, нужно 8 ГБ памяти"]];
// То же для версии, которая работает в браузере
export const SPEECH_WEB = [["small", "Точная: ещё до 0,6 ГБ, скачается один раз"], ["base", "Быстрая: ещё до 0,2 ГБ, чаще ошибается"]];
export const LANGS = [["ru", "Русский"], ["uk", "Украинский"], ["kk", "Казахский"], ["en", "Английский"], ["de", "Немецкий"], ["es", "Испанский"], ["tr", "Турецкий"], ["fr", "Французский"], ["pt", "Португальский"], ["pl", "Польский"], ["it", "Итальянский"]];
export const OPENAI_BASES = [
  ["OpenAI", "https://api.openai.com/v1"], ["OpenRouter", "https://openrouter.ai/api/v1"], ["DeepSeek", "https://api.deepseek.com/v1"],
  ["Groq", "https://api.groq.com/openai/v1"], ["Mistral", "https://api.mistral.ai/v1"], ["Ollama на этом сервере", "http://localhost:11434/v1"], ["LM Studio на этом сервере", "http://localhost:1234/v1"],
];
