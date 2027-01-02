// Описание и хэштеги к посту. Если подключён ИИ с ролью «Описание», пишет он.
// Иначе текст собирается сам из того, что сказано в клипе, названия видео, игры и ника автора
export const MAX_TAGS = 5; // больше пяти TikTok в один пост не пускает

const L = "\\p{L}\\p{N}", w = (...parts) => new RegExp(`(?<![${L}])(?:${parts.join("|")})(?![${L}])`, "giu"), any = "\\p{L}*";
// Игры: как их называют вслух и в названиях → хэштег
const GAMES = [
  ["minecraft", w("minecraft", "майнкрафт" + any, "майн[еау]?")], ["cs2", w("cs ?2", "cs:? ?go", "counter[- ]?strike(?: 2)?", "кс ?2", "кс ?го", "контр[ау]")], ["dota2", w("dota ?2?", "дот[аеуы] ?2?")],
  ["gta", w("gta ?(?:5|6|v|vi|rp|online)?", "grand theft auto.*", "гта ?[56]?")], ["roblox", w("roblox", "роблокс" + any)], ["fortnite", w("fortnite", "фортна[ий]т" + any)], ["valorant", w("valorant", "валорант" + any)],
  ["pubg", w("pubg.*", "пабг" + any, "пубг" + any)], ["brawlstars", w("brawl ?stars", "бравл" + any, "бравл старс")], ["standoff2", w("stand ?off ?2?", "стандофф?" + any)], ["leagueoflegends", w("league of legends", "лига легенд")],
  ["apexlegends", w("apex legends", "апекс" + any)], ["worldoftanks", w("world of tanks", "мир танков")], ["rust", w("rust")], ["eafc", w("ea ?(?:sports )?fc ?\\d*", "фифа", "фиф[уеы]", "fifa ?\\d*")], ["eldenring", w("elden ring.*", "элден ринг")], ["amongus", w("among us", "амонг ?ас")],
];
// Разговорные разделы Twitch и Kick: это не игры
const TALK = [[/^just chatting$|^общение$/i, ["общение", "talk"]], [/^irl$/i, ["irl", "irl"]], [/^music$|^музыка$/i, ["музыка", "music"]], [/^sports?$/i, ["спорт", "sport"]], [/^(slots|casino|slots & casino|virtual casino)$/i, null], [/^(art|asmr|talk shows & podcasts|special events|other|entertainment|gaming|people & blogs|comedy|howto & style|news & politics|education)$/i, null]];
// Темы: [хэштег по-русски, по-английски, слова, вопросы к зрителю]
const TOPICS = [
  ["юмор", "funny", w("смешн" + any, "ржу", "рж[её](?:м|т|шь|те)", "ха(?:-?ха)+", "ахах" + any, "прикол" + any, "шут(?:к|ит|ишь|ил|ят)" + any, "угар" + any, "funny", "lol", "laugh" + any, "jok(?:e|es|ing)"), ["Смешно или нет?", "Кому отправишь?"]],
  ["хоррор", "horror", w("страшн" + any, "жутк" + any, "хоррор" + any, "скример" + any, "испуга" + any, "призрак" + any, "scar(?:y|ed)", "horror", "ghosts?"), ["Страшно или нет?", "Рискнёшь зайти туда в одиночку?"]],
  ["победа", "win", w("побед(?:а|ы|у|ил|или|ила|им|ить)", "выигра" + any, "чемпион" + any, "клатч" + any, "won", "victory", "clutch", "champions?"), ["Красиво или повезло?", "Сможешь так же?"]],
  ["фейл", "fail", w("проигра" + any, "фейл" + any, "слил(?:и|а|ся)?", "облажал" + any, "провал" + any, "fail(?:ed|s)?", "lost"), ["Что пошло не так?", "С тобой такое было?"]],
  ["босс", "bossfight", w("босс(?:а|у|ом|е|ы|ов)?", "boss(?:es)?"), ["Сколько попыток нужно тебе?", "Это самый сложный босс?"]],
  ["донат", "donation", w("донат" + any, "задонат" + any, "donat" + any), ["Как тебе такой донат?", "Щедро или мало?"]],
  ["спор", "debate", w("спор(?:а|у|им|ит|ят|ить|ил|или)?", "поспор" + any, "прав(?:а|ы)? или", "не прав(?:а|ы)?", "argu(?:e|ing|ment)", "debate"), ["Кто прав?", "А ты за кого?"]],
  ["отношения", "relationship", w("отношени" + any, "девушк" + any, "парн(?:ем|ём|я|ю)", "свидани" + any, "влюб" + any, "бывш(?:ая|ий|ей|им|его|ую)", "girlfriend", "boyfriend", "dating"), ["Кто тут прав?", "Твои действия?"]],
  ["школа", "school", w("школ(?:а|ы|е|у|ой|ьн" + any + ")", "учител" + any, "урок(?:а|и|е|ов|ах)?", "экзамен" + any, "егэ", "огэ", "school", "teachers?", "exams?"), ["У тебя было так же?", "Знакомо?"]],
  ["семья", "family", w("мам(?:а|ы|е|у|ой)", "пап(?:а|ы|е|у|ой)", "родител" + any, "бабушк" + any, "дедушк" + any, "батя", "mom", "dad", "parents"), ["У тебя дома так же?", "Твои сказали бы то же самое?"]],
  ["деньги", "money", w("деньг" + any, "денег", "зарплат" + any, "заработ" + any, "миллион" + any, "рубл(?:ь|я|ей|и|ях)", "money", "salary", "million(?:s|aire)?", "dollars?"), ["Согласишься на такое?", "Много это или мало?"]],
  ["еда", "food", w("пицц" + any, "бургер" + any, "шаурм" + any, "суши", "пельмен" + any, "борщ" + any, "вкусн" + any, "готовлю", "рецепт" + any, "pizza", "burgers?", "delicious", "recipes?"), ["Рискнёшь попробовать?", "А ты что любишь больше?"]],
  ["животные", "pets", w("кот(?:а|у|ом|е|ы|ов|ик" + any + "|ан" + any + "|ёнок|енок|ят" + any + ")?", "кошк" + any, "кошек", "собак" + any, "п[её]с(?:ик" + any + ")?", "щен(?:ок|к" + any + ")", "cats?", "dogs?", "puppy"), ["У тебя есть такой дома?", "Милота или нет?"]],
  ["авто", "cars", w("машин(?:а|ы|е|у|ой|ам|ах)?", "тачк" + any, "бмв", "мерседес" + any, "дрифт" + any, "cars?", "bmw", "drift(?:ing)?"), ["Какая у тебя машина мечты?", "Топ или нет?"]],
  ["футбол", "football", w("футбол" + any, "голы", "пенальти", "football", "soccer", "penalty"), ["Был гол или нет?", "За кого болеешь?"]],
  ["музыка", "music", w("музык" + any, "песн(?:я|ю|и|ей|е)", "трек(?:а|и|ов|е)?", "гитар" + any, "songs?", "guitar"), ["Забираешь в плейлист?", "Угадаешь трек?"]],
  ["история", "storytime", w("расска(?:жу|зал|зала|зыва" + any + ")", "истори(?:я|ю|и|ей)", "однажды", "прикинь(?:те)?", "представля(?:ешь|ете)", "story", "one time"), ["У тебя такое бывало?", "Твои действия?"]],
  ["реакция", "reaction", w("реакци" + any, "реагир" + any, "что это было", "не может быть", "да ладно", "reaction", "no way", "what was that"), ["Твоя реакция?", "Неожиданно?"]],
];
const ASK = { ru: ["Как тебе момент?", "Оцени от 1 до 10", "Что скажешь?", "Знакомо?", "Кому отправишь?"], uk: ["Як тобі момент?", "Оціни від 1 до 10", "Що скажеш?", "Кому надішлеш?"], en: ["Rate it from 1 to 10", "Thoughts?", "Did you expect that?", "Who needs to see this?"] };
const BASE = { ru: [["стрим", "стример", "клипы", "моменты"], ["клип", "моменты", "видео", "рекомендации"]], uk: [["стрім", "стрімер", "кліпи", "моменти"], ["кліп", "моменти", "відео", "рекомендації"]], en: [["stream", "streamer", "clips", "moments"], ["clip", "moments", "video", "foryou"]] };
const BY = { ru: (w) => `Момент с канала ${w}.`, uk: (w) => `Момент з каналу ${w}.`, en: (w) => `A moment from ${w}.` };
// Настроение слышно и по одному слову, а остальные темы должны прозвучать хотя бы дважды или стоять в заголовке
const MOOD = new Set(["юмор", "хоррор", "победа", "фейл", "босс", "донат", "реакция"]);
const LATIN = new Set(["de", "es", "tr", "fr", "pt", "pl", "it"]);

// Язык берём из самих слов. Где своих заготовок нет, вопрос не ставим, а хэштеги берём английские
const langOf = (s, set) => (!/\p{L}/u.test(s) ? set || "ru" : /[әғқңөұүһ]/i.test(s) ? "kk" : /[іїєґ]/i.test(s) ? "uk" : /\p{Script=Cyrillic}/u.test(s) ? "ru" : LATIN.has(set) ? set : "en");
export const tag = (s) => { const t = String(s || "").normalize("NFC").replace(/^#+/, "").replace(/[^\p{L}\p{M}\p{N}_]+/gu, ""); return /\p{L}/u.test(t) ? t.slice(0, 40) : ""; };
export const cleanTags = (list) => { const seen = new Set(), out = []; for (const x of list) { const t = tag(x), k = t.toLowerCase(); if (!t || seen.has(k)) continue; seen.add(k); out.push(t); } return out.slice(0, MAX_TAGS); };
const turn = (list, k) => list.map((_, i) => list[(i + k) % list.length]);
const count = (re, s) => (s.match(re) || []).length;
const up = (s) => s.replace(/^[^\p{L}]*\p{L}/u, (x) => x.toUpperCase());
// Название видео пригодится, только если его писал человек, а не камера или программа записи
export function headline(source, author = "") {
  let s = String(source || "").trim(); if (author && s.toLowerCase().startsWith(author.toLowerCase() + ":")) s = s.slice(author.length + 1);
  s = s.replace(/, часть \d+$/, "").replace(/\.(mp4|mov|mkv|webm|avi|m4v)$/i, ""); const raw = s.trim(); s = s.replace(/https?:\/\/\S+|[#@]\S+|![\p{L}\d]+/gu, " ").replace(/[_|]+/g, " ").replace(/\s+/g, " ").trim();
  const words = s.match(/\p{L}{2,}/gu) || []; if (words.length < 2 || /^(vid|img|dji|screen|запись|эфир|клип|видео|последнее видео|новое видео|record|video|clip|whatsapp|telegram)([\s\d.\-–:()]|экран|record|video|$)/i.test(s) || count(/\d/g, s) > s.length * 0.4 || /^[\w.-]+\.\w{2,6}\//.test(raw)) return "";
  return s.length > 90 ? s.slice(0, 90).replace(/\s+\S*$/, "") + "…" : s;
}
const gameTag = (game, heard, ru) => {
  if (game) { const t = TALK.find(([re]) => re.test(game.trim())); if (t?.[1]) return t[1][ru ? 0 : 1]; const g = GAMES.find(([, re]) => count(re, game)); if (g) return g[0]; if (!t) return tag(game.toLowerCase()); }
  return GAMES.map(([name, re]) => [name, count(re, heard)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
};

// Законченные фразы из речи: запасные первые строки для кнопки «Другой вариант»
const spoken = (text, title) => (text.match(/[^.!?…]+[.!?…]+/gu) || []).map((x) => x.trim()).filter((x) => { const n = x.split(/\s+/).length; return n >= 4 && n <= 14 && /^\p{Lu}/u.test(x) && !/(\p{L}{3,})[^\p{L}]+\1/iu.test(x) && !x.toLowerCase().includes(title.toLowerCase().slice(0, 20) || "\n"); }).slice(0, 3);

// title — надпись на клипе, text — что сказано, source — название видео, author — ник, platform — откуда, game — раздел на площадке.
// n — номер варианта: кнопка «Другой вариант» просит следующий
export function describe({ title = "", text = "", source = "", author = "", platform = "", game = "", lang: set = "" }, n = 0) {
  const who = author, head = headline(source, author), heard = [title, head, text].join(" \n "), lang = langOf(heard.replaceAll(author || "\n", " "), set), key = ASK[lang] ? lang : "en", ru = lang === "ru";
  // Слово в заголовке весит больше, чем такое же в речи
  const topics = TOPICS.map((t) => [t, count(t[2], text) + 2 * count(t[2], title) + 2 * count(t[2], head)]).filter(([t, x]) => x >= (MOOD.has(t[0]) ? 1 : 2)).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const base = BASE[key][["twitch", "kick"].includes(platform) ? 0 : 1], shift = n % base.length;
  const tags = cleanTags([who, gameTag(game, heard, ru), ...topics.slice(0, 2).map((t) => t[ru ? 0 : 1]), ...base.slice(shift), ...base.slice(0, shift)]);
  const lines = [title || head || (who && BY[key](who)), ...spoken(text, title)].filter(Boolean), line = up((lines[n % (lines.length || 1)] || "").trim()).replace(/[\s.,;:-]+$/, ""), first = line && line + (/[!?…»")]$/.test(line) ? "" : ".");
  // Вопрос зовёт в комментарии. Если сама фраза уже вопрос, второй не нужен. У разных клипов вопросы разные, чтобы лента не повторялась
  const echo = (q) => (q.toLowerCase().match(/\p{L}{5,}/gu) || []).some((x) => line.toLowerCase().includes(x.slice(0, 5)));
  const pool = [...(ru ? topics[0]?.[3] || [] : []), ...turn(ASK[lang] || [], [...heard].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9973, 7))].filter((q, i, l) => !echo(q) && l.indexOf(q) === i), ask = !pool.length || /\?[»"]?$/.test(line) ? "" : pool[n % pool.length];
  return { caption: [first, ask].filter(Boolean).join(" "), tags };
}
// Всё, что известно о клипе
export const factsOf = (clip, ch, rec) => ({ title: clip.title || "", text: clip.text || "", source: rec?.title || "", author: ch?.platform === "link" ? rec?.by || "" : ch?.name || "", platform: ch?.platform === "link" && rec?.by ? "twitch" : ch?.platform || "", game: clip.game || rec?.game || "", lang: ch?.lang || "" });
// Ответ ИИ: хэштеги из самого текста переносим к остальным, пустые места заполняем сами
export function accept(x, facts, n = 0) { const auto = describe(facts, n), inside = []; const t = String(x?.text || "").replace(/(^|\s)#([\p{L}\p{M}\p{N}_]+)/gu, (_, a, b) => (inside.push(b), a)).replace(/[ \t]+\n/g, "\n").trim().slice(0, 1500), tags = cleanTags([...(x?.tags || []), ...inside]); return { caption: t || auto.caption, tags: tags.length ? tags : auto.tags }; }
// «Другой вариант»: сначала спрашиваем ИИ, если он есть, иначе берём следующую заготовку
export async function rewrite(facts, n, was, { team, first, ask }) {
  if (team("caption").length) { const r = await first("caption", (ai) => ask(ai, "caption", { channel: facts.author, game: facts.game, video: headline(facts.source, facts.author), clips: [{ id: 1, title: facts.title, text: facts.text.slice(0, 1500) }], not_like: was })), x = r.value?.captions?.[0]; if (x) return accept(x, facts, n); }
  return describe(facts, n);
}
