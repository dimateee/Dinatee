// Настройки монтажа (пресет), роли ИИ и общие справочники
export const W = 1080, H = 1920, FPS = 30;

export const FONTS = [
  { id: "Montserrat Black", file: "Montserrat_900Black.ttf" },
  { id: "Montserrat Italic", file: "Montserrat_800ExtraBold_Italic.ttf" },
  { id: "Unbounded", file: "Unbounded_800ExtraBold.ttf" },
  { id: "Rubik Black", file: "Rubik_900Black.ttf" },
  { id: "Oswald", file: "Oswald_700Bold.ttf" },
];

export const DEFAULT_PRESET = {
  name: "Стандарт",
  layout: { mode: "auto", split: 0.45, camZoom: 1 },
  hypno: { pick: "random" },
  title: { on: true, font: "Montserrat Black", size: 62, color: "#ffffff", accent: "#39e07a", box: false, boxColor: "#0b0b0d", y: 150, upper: true, seconds: 0 },
  subs: { on: true, font: "Montserrat Italic", size: 66, color: "#ffffff", accent: "#39e07a", box: true, boxColor: "#123322", y: 900, upper: false, words: 3 },
  hook: { on: false, seconds: 2 },
  fx: { zoom: "slow", mirror: false, speed: 1, brightness: 0, contrast: 1, saturation: 1.08, hue: 0, vignette: true, grain: false, flash: true },
  particles: { on: false, type: "snow", density: 40 },
  banner: { on: false, file: null, x: 340, y: 620, w: 400, opacity: 1 },
  mark: { on: false, text: "@мой_канал", x: 540, y: 1700, size: 36, opacity: 0.55 },
  pause: { on: false, file: null, at: 0.5, seconds: 2 },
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

export const STRICT = { soft: ["Мягче", 50], normal: ["Стандарт", 65], hard: ["Строже", 78], custom: ["Своё", null] };
export const LENGTHS = { "10-30": [10, 30], "30-60": [30, 60], "61-70": [61, 70] };
export const DEFAULT_CHANNEL = { mode: null, presetId: "tpl-стандарт", limit: 0, strict: "normal", minScore: 65, lengths: [], accounts: [], cam: null, game: null, blur: [] };
export const threshold = (ch) => (ch.strict === "custom" ? Number(ch.minScore) || 0 : (STRICT[ch.strict] || STRICT.normal)[1]);
export const lengthRange = (ch) => { const b = (ch.lengths || []).map((k) => LENGTHS[k]).filter(Boolean); return b.length ? b : [[10, 70]]; };

export const PLATFORMS = { tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", telegram: "Telegram", webhook: "Вебхук" };

// Шаги конвейера, на которые можно поставить свои ИИ
export const ROLES = {
  stt: { name: "Слух", does: "Превращает речь в текст с таймкодами", many: false, without: "Без него моменты ищутся только по громкости, субтитров нет" },
  finder: { name: "Охотник", does: "Читает расшифровку и находит моменты для клипов", many: true, without: "Без него берутся самые громкие места" },
  judge: { name: "Судья", does: "Ставит клипу балл от 0 до 100", many: true, without: "Без него балл считается по громкости и темпу речи" },
  titler: { name: "Заголовки", does: "Придумывает надпись на клипе", many: false, without: "Без него надписью станет фраза из клипа" },
  caption: { name: "Описание", does: "Пишет подпись и хэштеги к посту", many: false, without: "Без него подписью станет заголовок" },
  voice: { name: "Голос", does: "Озвучивает заголовок в начале клипа", many: false, without: "Без него клип идёт с исходным звуком" },
};
export const PROVIDERS = {
  local: { name: "Встроенный, бесплатно", roles: ["stt"] },
  anthropic: { name: "Claude", roles: ["finder", "judge", "titler", "caption"], key: true },
  openai: { name: "Совместимый с OpenAI", roles: ["stt", "finder", "judge", "titler", "caption", "voice"], key: true, url: true },
  elevenlabs: { name: "ElevenLabs", roles: ["stt", "voice"], key: true },
  webhook: { name: "Мой ИИ по ссылке", roles: ["stt", "finder", "judge", "titler", "caption", "voice"], url: true, key: true },
};
// Модели встроенного слуха: чем больше, тем точнее и медленнее
export const SPEECH = [["small", "Быстрая: 0,5 ГБ на диске"], ["large-v3-turbo", "Точная: 1,6 ГБ на диске, нужно 8 ГБ памяти"]];
// То же для версии, которая работает в браузере
export const SPEECH_WEB = [["small", "Точная: до 0,6 ГБ, скачается один раз"], ["base", "Быстрая: до 0,2 ГБ, чаще ошибается"]];
export const LANGS = [["ru", "Русский"], ["uk", "Украинский"], ["kk", "Казахский"], ["en", "Английский"], ["de", "Немецкий"], ["es", "Испанский"], ["tr", "Турецкий"], ["fr", "Французский"], ["pt", "Португальский"], ["pl", "Польский"], ["it", "Итальянский"]];
export const OPENAI_BASES = [
  ["OpenAI", "https://api.openai.com/v1"], ["OpenRouter", "https://openrouter.ai/api/v1"], ["DeepSeek", "https://api.deepseek.com/v1"],
  ["Groq", "https://api.groq.com/openai/v1"], ["Mistral", "https://api.mistral.ai/v1"], ["Ollama на этом сервере", "http://localhost:11434/v1"], ["LM Studio на этом сервере", "http://localhost:1234/v1"],
];
