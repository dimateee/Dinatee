"""Звук серии «Бункер»: тревожный эмбиент (гул, сердцебиение), 4 эффекта, сведение.

.venv/bin/python tools/mix_bunker.py [1|2]
Голос: episodes/bunker-N/voice/voice_final.wav + хвост 1 с.
Музыка под голосом ≈ −25 LUFS, сайдчейн 6–8 дБ, вырез 250–500 Гц. Итог −14 LUFS, TP −1.
"""
import json, os, subprocess, sys, wave
import numpy as np
ARG = sys.argv[1] if len(sys.argv) > 1 else "1"
EP = int(ARG) if ARG.isdigit() else ARG

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
rng = np.random.default_rng(15)
CFG = {
    1: dict(end=71.43, beat=(12.0, 45.2), tick=(12.0, 45.2), radio=(58.3, 64.0),
            mood=[(0.0, "dread"), (4.2, "calm"), (6.5, "alarm"), (11.6, "silence"), (12.0, "run"), (45.2, "shelter"), (67.4, "end")],
            sfx=[(0.00, "boom"), (6.60, "siren"), (19.28, "rumble"), (45.20, "door")]),
    2: dict(end=66.25, beat=(0.0, 0.0), tick=(12.9, 24.2), radio=(8.7, 12.9),
            mood=[(0.0, "dread"), (5.6, "shelter"), (12.8, "calm"), (24.2, "shelter"), (56.6, "end")],
            sfx=[(0.05, "rumble"), (8.74, "static"), (27.14, "tape"), (52.70, "click")]),
    3: dict(end=55.54, tail=5.0, beat=(0.0, 0.0), tick=(0.0, 0.0), radio=(1.3, 2.4),
            mood=[(0.0, "dread"), (6.6, "shelter"), (13.0, "calm"), (28.0, "dread"), (37.8, "shelter"), (46.8, "end")],
            sfx=[(1.40, "static"), (2.30, "creak"), (43.80, "knock")]),
    # «Подвал на восьмерых», серия 1: сирена с начала, сердцебиение под таймер, дверь, стук
    "podval-1": dict(end=88.09, tail=1.6, beat=(20.5, 73.3), tick=(20.5, 73.3), radio=(69.5, 72.6),
            mood=[(0.0, "alarm"), (11.0, "run"), (72.9, "silence"), (74.0, "dread"), (79.8, "end")],
            sfx=[(0.00, "siren"), (31.40, "tape"), (73.40, "door"), (75.20, "knock")]),
    "podval-2": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "podval-3": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "svet-1": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "svet-2": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "svet-4": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "svet-3": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "zom-1": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "podval-2b": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "podval-3b": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "db-4": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "db-3": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "db-2": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "db-1": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
    "cam-1": dict(end=0, tail=1.6, beat=(0, 0), tick=(0, 0), radio=(0, 0), mood=[], sfx=[]),
}[EP]
if EP == "podval-2":  # времена — из слов текущего голоса (голос может смениться)
    _w = json.load(open(os.path.join(ROOT, "episodes", "podval-2", "words.json")))["words"]
    _n = lambda s: s.lower().replace("ё", "е").strip(".,:;!?—«»\"")
    def _t(word, k=1):
        c = 0
        for x in _w:
            if _n(x["word"]) == word:
                c += 1
                if c == k: return x["start"]
        raise KeyError(word)
    z = _t("ноль"); CFG.update(end=_w[-1]["end"], beat=(z + 1.5, _t("ночь")), tick=(0.5, z), radio=(_t("оставайтесь") - 1.2, _t("оставайтесь") + 2.0),
        mood=[(0.0, "dread"), (z - 0.4, "silence"), (z, "run"), (_t("ночь"), "dread"), (_t("делимся"), "end")],
        sfx=[(z, "boom"), (z + 0.15, "rumble"), (_t("включаем"), "click"), (_t("откроешь"), "creak")])
if EP == "podval-3":
    _w = json.load(open(os.path.join(ROOT, "episodes", "podval-3", "words.json")))["words"]
    _n = lambda s: s.lower().replace("ё", "е").strip(".,:;!?—«»\"")
    def _t3(word, k=1):
        c = 0
        for x in _w:
            if _n(x["word"]) == word:
                c += 1
                if c == k: return x["start"]
        raise KeyError(word)
    t30 = _t3("тридцать"); CFG.update(end=_w[-1]["end"], beat=(0, 0), tick=(t30, _t3("пленка") + 0.6), radio=(0, 0),
        mood=[(0.0, "calm"), (t30, "run"), (_t3("правило", 3), "shelter"), (_t3("стука"), "dread"), (_t3("белая"), "shelter"), (_t3("идем"), "end")],
        sfx=[(_t3("открыта"), "creak"), (_t3("скотч"), "tape"), (_t3("стука") - 0.5, "knock")])
if EP.startswith("svet-") or EP.startswith("cam-") or EP.startswith("db-") or EP.startswith("zom-") or EP in ("podval-2b", "podval-3b"):
    _w = json.load(open(os.path.join(ROOT, "episodes", EP, "words.json")))["words"]
    _n = lambda s: s.lower().replace("ё", "е").strip(".,:;!?—«»\" ")
    def _ts(word, k=1):
        c = 0
        for x in _w:
            if _n(x["word"]) == word:
                c += 1
                if c == k: return x["start"]
        raise KeyError(word)
    def _te(word, k=1):  # конец слова
        t = _ts(word, k)
        return next(x["end"] for x in _w if x["start"] == t)
if EP == "podval-2b":  # ветка «Впускаем»: стук, засов, гости, удар, свист Сони
    z = _ts("ноль")
    CFG.update(end=_w[-1]["end"], beat=(_ts("две"), z - 0.4), tick=(0.3, z - 0.4), radio=(_ts("оставайтесь") - 1.2, _ts("оставайтесь") + 2.0),
        mood=[(0.0, "alarm"), (_ts("засов"), "run"), (z - 0.4, "silence"), (z, "dread"), (_ts("правило"), "shelter"), (_ts("ночь"), "dread"), (_ts("идешь"), "end")],
        sfx=[(0.0, "siren"), (0.1, "knock"), (_ts("засов") + 0.2, "creak"), (_ts("дверь") + 0.1, "steps:1.6"), (_ts("засов", 2) + 0.2, "door"),
             (z, "boom"), (z + 0.15, "rumble"), (_ts("включаем"), "click"), (_ts("соня", 2) + 0.3, "inhale"), (_ts("соня", 2) + 1.3, "inhale"), (_ts("приступ"), "inhale")])
if EP == "podval-3b":  # «Сейчас»: пролёт, экипировка, забег на пятый, ветер, стук соседа
    end = _w[-1]["end"]
    go, f3, two = _ts("пошел"), _ts("третий"), _ts("осталось")
    CFG.update(end=end, beat=(go, _ts("детская")), tick=(two, _ts("что")), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("не") - 0.05, "silence"), (_ts("это"), "dread"), (_ts("правило"), "shelter"), (_ts("баба"), "silence"), (_ts("ей"), "shelter"), (go, "run"),
              (_ts("пятый"), "dread"), (_ts("детская"), "silence"), (two, "run"), (_ts("была"), "dread"), (_ts("стук") - 0.3, "silence"), (_ts("голос"), "dread"), (_ts("одному"), "run"), (_ts("что"), "end")],
        sfx=[(0.0, "boom"), (0.1, "wind:2.6"), (_te("дыши") + 0.02, "inhale"), (_ts("это") - 0.1, "geiger:1.0"), (_te("хрипит") - 0.05, "inhale"), (_te("этаже") + 0.05, "inhale"), (_ts("минут"), "click"),
             (_ts("капюшон"), "flap:0.3"), (_ts("маска"), "breath"), (_ts("перчатки"), "whoosh"), (_ts("скотч"), "tape"), (_ts("скотч") + 0.6, "tape"), (_ts("от"), "whine:1.6"), (_ts("включает") + 0.35, "click"),
             (_ts("наверху") + 0.05, "steps:1.5"), (go - 0.1, "door"), (go + 0.2, "run:6.6"), (_ts("первый"), "geiger:2.2"), (_ts("второй") - 0.1, "geiger:1.8"), (_ts("второй") + 0.4, "geiger:1.6"), (f3 - 0.1, "geiger:4.0"), (f3 + 0.3, "geiger:4.0"),
             (f3 + 0.4, "wind:8.6"), (_ts("окно"), "glass"), (_ts("дверь") - 0.1, "creak"), (_ts("пакет"), "zip"), (_ts("есть"), "flap:0.4"), (_ts("есть") + 0.5, "zip"), (two - 0.1, "breath"), (two + 0.7, "breath"),
             (_ts("стук") - 0.08, "knock"), (_ts("стук") + 1.0, "knock"), (_ts("одному"), "run:1.2"), (_ts("потащил"), "breath"), (_te("потом") + 0.02, "inhale")])
if EP == "db-4":  # «Книга»: ковёр/паркет, «ухо твари», бросок, пробег, ливень, дверь, бинт
    end = _w[-1]["end"]
    hit, rain, fade = _ts("удар"), _ts("дождь"), _ts("дождь", 2)
    CFG.update(end=end, beat=(_ts("бросок"), _ts("рвет")), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("правило", 2), "silence"), (_ts("бросок") - 0.3, "silence"), (hit, "run"), (_ts("чужак"), "silence"), (_ts("она"), "dread"),
              (_ts("правило", 3), "shelter"), (_ts("была"), "silence"), (_ts("тварь", 3), "dread"), (_ts("что", 2), "end")],
        sfx=[(0.0, "boom"), (0.1, "growl"), (0.3, "clicks"), (_ts("не") + 0.1, "cough"), (_ts("аня"), "cough_m"), (_ts("ковер") + 0.32, "thud_rug"), (_ts("паркет") + 0.3, "thud"),
             (_ts("кашляй") + 0.2, "cough_m"), (_ts("удара"), "thud"), (_ts("бросок") + 0.25, "whoosh"), (_ts("бросок") + 0.4, "flap:0.5"), (hit, "thud"), (_ts("кашляет") + 0.1, "cough_m"),
             (_ts("тварь", 2), "growl"), (_ts("срывается"), "gallop:2.6"), (_ts("проносится") - 0.1, "whoosh"), (_ts("проносится") + 0.4, "clicks"), (_te("вздрогнул") + 0.03, "inhale"),
             (_ts("рвет") - 0.1, "rip"), (_ts("рвет") + 0.5, "rip"), (_ts("части"), "rip"), (_ts("поймет"), "clicks"), (_ts("и", 3) + 0.1, "rumble"),
             (_ts("бьет", 2) - 0.1, f"rain:{fade - rain + 3.2:.1f}:2.6"), (_ts("пятьдесят") + 0.4, "rumble"), (_ts("идем"), "steps:2.4"), (_ts("скрипучую") + 0.35, "creak"),
             (_ts("петли"), "click"), (_ts("мы"), "door"), (_te("лицу") + 0.05, "clicks"), (_te("трогает") + 0.05, "growl"), (_ts("снимает"), "tape"), (_ts("там") + 0.0, "boom"), (_ts("там") + 0.1, "flap:0.8"),
             (_ts("такие"), "clicks"), (_ts("пиши"), "clicks")])
if EP == "db-3":  # «Вентиль»: струя, шаги твари, визг, замирание, капли в ткань, кашель
    end = _w[-1]["end"]
    t2 = _ts("поворот", 2)
    CFG.update(end=end, beat=(_ts("шаг"), end), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("я"), "silence"), (_ts("правило", 2), "dread"), (_ts("она", 3), "silence"), (_ts("правило", 4), "dread"),
              (_ts("тишина"), "silence"), (_ts("была"), "dread"), (_ts("что"), "end")],
        sfx=[(0.0, "boom"), (0.05, "clicks"), (0.2, f"stream:{t2 + 0.6:.1f}"), (_ts("тварь", 2), "clicks"), (_ts("паркет") + 0.3, "creak"),
             (_ts("визжит") + 0.2, "whine:1.0"), (_ts("ее"), "steps:1.6"), (_ts("шаг") - 0.1, "steps:0.8"), (_ts("шаг", 2) - 0.1, "steps:0.8"),
             (_ts("струя", 2), f"drip:{_ts('капля', 2) - _ts('струя', 2):.1f}:1.0:1.2"), (_ts("она", 3), "clicks"), (_ts("кашель"), "cough_m"),
             (_ts("поднимаются"), "inhale"), (_ts("а"), "clicks"), (_ts("а") + 0.6, "growl")])
if EP == "zom-1":
    end = _w[-1]["end"]
    CFG.update(end=end, beat=(_ts("была"), end), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("правило"), "shelter"), (_ts("четвертое"), "dread"), (_ts("была") - 0.2, "silence"), (_ts("ночью", 2), "dread"), (_ts("что"), "end")],
        sfx=[(0.0, "boom"), (0.2, "growl"), (_ts("вырубят"), "click"), (_ts("застрянешь"), "rumble"), (_ts("крик"), "growl"),
             (_ts("два"), "scrape:2.2"), (_ts("набираем"), "stream:4"), (_ts("телевизор"), "static"), (_ts("внутри"), "growl"),
             (_ts("разматывает"), "scrape:1.0"), (_ts("смотрит"), "whisper")])
if EP == "db-2":
    end = _w[-1]["end"]
    land, step = _ts("удар"), _ts("наступает")
    CFG.update(end=end, beat=(_ts("была"), end), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("тишина"), "silence"), (_ts("правило"), "dread"), (_ts("была") - 0.2, "silence"), (_ts("тот"), "dread"), (_ts("что"), "end")],
        sfx=[(0.0, "boom"), (0.05, "clicks"), (_ts("шесть"), f"alarm:{step - _ts('шесть'):.1f}"), (land + 0.6, "glass"),
             (_ts("скребется"), "creak"), (_ts("падает") - 0.1, "bonk"), (_ts("спускается"), "rumble"), (step + 0.4, "glass"),
             (_ts("капает"), "drip:7.5:3.0:3.0"), (_ts("двигается"), "steps:3.2"), (_ts("замирает", 2), "clicks"),
             (_ts("кап"), "drip:3.0:1.4:0.5"), (_ts("вода"), "stream:9"), (_ts("поворачивает"), "clicks")])
if EP == "db-1":
    end = _w[-1]["end"]
    CFG.update(end=end, beat=(_ts("шесть"), end), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("правило"), "silence"), (_ts("бумаге") - 0.3, "dread"), (_ts("пять"), "silence"), (_ts("шесть"), "alarm"), (_ts("что", 2), "end")],
        sfx=[(0.0, "boom"), (0.05, "clicks"), (_ts("звук") - 0.1, "rumble"), (_ts("вдох") , "inhale"), (_ts("они", 2), "clicks"), (_ts("ходим"), "steps:3.0"), (_ts("труба"), "hum:1.8"),
             (_ts("кашель"), "cough"), (_ts("подушку"), "cough_m"), (_ts("шесть") + 0.2, "alarm:9.5"), (_ts("стеной"), "clicks")])
if EP == "svet-4":
    CFG.update(end=_w[-1]["end"], beat=(_ts("генератор", 2), _ts("семь", 2)), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("тишина"), "silence"), (_ts("шаги"), "dread"), (_ts("коля"), "shelter"), (_ts("пять"), "dread"),
              (_ts("подвал"), "silence"), (_ts("джек", 2), "calm"), (_ts("генератор", 2), "dread"), (_ts("коля", 2), "alarm"),
              (_ts("лампа"), "dread"), (_ts("семь", 2), "calm"), (_ts("это"), "end")],
        sfx=[(0.0, "knock"), (_ts("шаги"), "steps:1.8"), (_ts("пять"), "steps:3.5"), (_ts("печатает"), "buzz"), (_ts("из-за") - 0.2, "knock"),
             (_ts("плач"), "cry"), (_ts("генератор", 2), "hum:10"), (_ts("рычагу"), "creak"), (_ts("скрежет"), "scrape:3.2"),
             (_ts("скрежет", 2) - 0.3, "scrape:1.0"), (_ts("лампочки"), "click"), (_ts("лампочки") + 0.3, "click"), (_ts("загорается"), "hum:3")])
if EP == "svet-3":
    CFG.update(end=_w[-1]["end"], beat=(_ts("снизу"), _ts("что")), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("удар"), "silence"), (_ts("а"), "dread"), (_ts("дядя"), "shelter"), (_ts("его"), "dread"),
              (_ts("это", 2) - 0.2, "silence"), (_ts("джек", 2), "dread"), (_ts("что"), "end")],
        sfx=[(_ts("пол") + 0.05, "glass"), (_ts("ручка", 2) + 0.2, "creak"), (_ts("осколки"), "whine:3"), (_ts("три", 2) - 0.1, "knock"),
             (_ts("выходишь"), "steps:1.6"), (_ts("лаз") + 0.1, "creak"), (_ts("вздрагивает"), "buzz"), (_ts("стучат"), "knock")])
if EP == "cam-1":
    end = _w[-1]["end"]
    CFG.update(end=end, beat=(_ts("тридцать"), end), tick=(_ts("шестьдесят"), end), radio=(0, 0),
        mood=[(0.0, "alarm"), (_ts("камера", 2), "dread"), (_ts("тридцать"), "alarm"), (_ts("что"), "end")],
        sfx=[(0.0, "siren"), (_ts("стучит") + 0.8, "knock"), (_ts("голове") + 0.7, "bonk"), (_ts("кнопку") + 0.1, "click"),
             (_ts("пустите") - 0.15, "static"), (_ts("включаешь") + 0.3, "click"), (_ts("дозиметр"), "geiger:4.5"), (_ts("десять") , "click")])
if EP == "svet-2":
    CFG.update(end=_w[-1]["end"], beat=(_ts("яркость"), _ts("тебе")), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("яркость"), "alarm"), (_ts("цепочка"), "dread"), (_ts("но") - 0.2, "silence"), (_ts("входящий"), "dread"),
              (_ts("яркость", 2), "alarm"), (_ts("что"), "end")],
        sfx=[(_ts("погас"), "rumble"), (_ts("голос") , "whisper"), (_ts("проверить") + 0.3, "click"),
             (_ts("вспыхивает"), "click"), (_ts("вспыхивает") + 0.1, "whine:7"), (_ts("кнопка") + 0.2, "click"), (_ts("кнопка") + 0.6, "click"),
             (_ts("цепочка") + 0.3, "chain"), (_ts("ручка") + 0.2, "creak"), (_ts("скрипят"), "steps:2.4"), (_ts("скрипят") + 0.2, "creak"),
             (_ts("входящий"), "buzz"), (_ts("входящий") + 1.1, "buzz"), (_ts("тот") , "static"), (_ts("зря") - 0.1, "whisper"),
             (_ts("яркость", 2), "whine:3"), (_ts("ручка", 2) + 0.2, "creak"), (_ts("ручка", 2) + 0.5, "chain")])
if EP == "svet-1":
    up, stop = _ts("поднимаются"), _ts("тишина")
    CFG.update(end=_w[-1]["end"], beat=(up, stop), tick=(0, 0), radio=(0, 0),
        mood=[(0.0, "dread"), (_ts("правила"), "shelter"), (_ts("внизу"), "dread"), (stop + 0.2, "silence"), (_ts("вибрация"), "dread"),
              (_ts("три", 2) - 0.4, "silence"), (_ts("шепот"), "dread"), (_ts("что", 2), "end")],
        sfx=[(0.1, "buzz"), (_ts("хлопает") + 0.1, "door"), (up - 0.3, f"steps:{stop - up + 0.2:.2f}"), (_ts("вибрация"), "buzz"),
             (_ts("плачет") - 0.3, "cry"), (_ts("три", 2), "knock"), (_ts("шепот") + 0.2, "whisper")])
VOICE_END, TAIL = CFG["end"], CFG.get("tail", 1.0)
TOTAL = VOICE_END + TAIL
N = int(TOTAL * SR)
t = np.arange(N) / SR
# настроение: dread — гул после вспышки, calm — обычный вечер, alarm — сирена, silence — вдох перед правилами,
# run — сердцебиение и пульс (15 минут), shelter — подвал: низкий гул и лампа, end — финальный подъём
MOOD = CFG["mood"]
SFX = CFG["sfx"]


def lp(x, fc):
    # скользящее среднее дважды — через накопленную сумму (в десятки раз быстрее свёртки, результат тот же)
    n = max(1, int(SR / fc / 2)); L = len(x)
    for _ in range(2):
        c = np.concatenate([[0.0], np.cumsum(x, dtype=np.float64)]); j = np.arange(L) + (n - 1) // 2
        x = (c[np.minimum(j + 1, L)] - c[np.clip(j - n + 1, 0, L)]) / n
    return x


def ramp(n, a, r):
    e = np.ones(n); a, r = min(a, n // 2), min(r, n // 2)
    e[:a] = np.linspace(0, 1, a); e[n - r:] = np.linspace(1, 0, r); return e


def curve(name):
    c = np.zeros(N); marks = MOOD + [(TOTAL + 1, None)]
    for (a, m), (b, _) in zip(marks, marks[1:]):
        if m == name: c[int(a * SR):int(min(b, TOTAL) * SR)] = 1
    k = int(0.5 * SR); q = np.concatenate([[0.0], np.cumsum(c)]); j = np.arange(N) + (k - 1) // 2
    return (q[np.minimum(j + 1, N)] - q[np.clip(j - k + 1, 0, N)]) / k


dread, calm, alarm, sil, run, shelter, end = (curve(m) for m in ("dread", "calm", "alarm", "silence", "run", "shelter", "end"))

# гул: низкие квинты с биением + шум ветра
drone = (np.sin(2 * np.pi * 41.2 * t) + 0.7 * np.sin(2 * np.pi * 61.7 * t) + 0.4 * np.sin(2 * np.pi * 82.9 * t)) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.11 * t))
air = lp(rng.standard_normal(N), 500) * 4 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.07 * t))
# высокий тревожный тон (диссонанс), медленно «плывёт»
eerie = 0.18 * np.sin(2 * np.pi * (622 + 6 * np.sin(2 * np.pi * 0.2 * t)) * t) + 0.12 * np.sin(2 * np.pi * 659 * t)
# сердцебиение: «лаб-даб», темп растёт 72 → 96 уд/мин к укрытию
beat = np.zeros(N)
b0, b1 = CFG["beat"]
tt = b0
while tt < b1:
    bpm = 72 + 24 * (tt - b0) / max(1, b1 - b0)
    for off, amp in ((0, 1.0), (0.16, 0.65)):
        n0 = int((tt + off) * SR); n = int(0.18 * SR)
        if n0 + n < N:
            x = np.arange(n) / SR; beat[n0:n0 + n] += amp * np.sin(2 * np.pi * (45 + 30 * np.exp(-x * 25)) * x) * np.exp(-x * 18)
    tt += 60 / bpm
# тиканье часов в «15 минутах» — тихо, на долю
tick = np.zeros(N)
for i in range(int(CFG["tick"][0] / 0.5), int(CFG["tick"][1] / 0.5)):
    n0 = int(i * 0.5 * SR); n = int(0.03 * SR); x = np.arange(n) / SR
    tick[n0:n0 + n] += np.sin(2 * np.pi * 3000 * x) * np.exp(-x * 160) * (0.35 if i % 2 else 0.2)
# подвал: гул лампы 100 Гц + радиошум под «Правило пятое»
hum = 0.25 * np.sin(2 * np.pi * 100 * t) + 0.1 * np.sin(2 * np.pi * 200 * t)
radio = np.zeros(N); a, b = int(CFG["radio"][0] * SR), int(CFG["radio"][1] * SR)
if b - a > 4000:
    w = rng.standard_normal(b - a); radio[a:b] = (w - lp(w, 3000)) * 0.12 * ramp(b - a, 4000, 20000)
# пэд для «обычного вечера» и финала (Dm add9)
pad = np.zeros(N)
for f0 in (146.83, 220.0, 293.66, 329.63):
    pad += np.sin(2 * np.pi * f0 * t) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.3 * t + f0))
pad /= 4

mus = (drone * (dread * 1.0 + alarm * 0.7 + run * 0.6 + shelter * 0.5 + end * 0.9)
       + air * (dread * 0.6 + run * 0.4 + end * 0.5)
       + eerie * (dread * 0.8 + run * 0.5 + end * 1.0)
       + pad * (calm * 0.6 + shelter * 0.25 + end * 0.45)
       + beat * run * 1.3 + tick * (run * 0.8 + (calm * 0.5 if EP == 2 else 0)) + hum * shelter * 0.6 + radio * 3)
mus *= (1 - 0.95 * sil)
mus *= ramp(N, int(0.05 * SR), int(1.2 * SR))
mus /= np.max(np.abs(mus)) + 1e-9
mus = np.stack([mus, np.roll(mus, int(0.012 * SR))], 1)


def sfx(kind):
    if kind == "boom":  # вспышка: низкий удар + раскат
        n = int(3.5 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (np.sin(2 * np.pi * (38 + 40 * np.exp(-x * 6)) * x) * np.exp(-x * 1.6) * 0.9 + lp(w, 180) * 6 * np.exp(-x * 1.2)) * ramp(n, 60, 9000)
    if kind == "rumble":  # ударная волна: нарастающий раскат и дребезг
        n = int(2.6 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        env = np.minimum(1, x / 0.15) * np.exp(-x * 1.4)
        rattle = (w - lp(w, 1500)) * 0.25 * ((np.sin(2 * np.pi * 22 * x) > 0.4) * np.exp(-x * 3))
        return (lp(w, 120) * 8 + np.sin(2 * np.pi * 34 * x) * 0.6) * env + rattle
    if kind == "siren":  # воющая сирена гражданской обороны, вдалеке
        n = int(5.2 * SR); x = np.arange(n) / SR
        f = 420 + 360 * (0.5 - 0.5 * np.cos(2 * np.pi * x / 2.6)); ph = 2 * np.pi * np.cumsum(f) / SR
        s = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
        return lp(s, 2500) * 0.4 * ramp(n, int(0.6 * SR), int(1.5 * SR))
    if kind == "static":  # радио шипит
        n = int(1.4 * SR); w = rng.standard_normal(n)
        return (w - lp(w, 2500)) * 0.5 * ramp(n, 2000, 8000) * (0.7 + 0.3 * (rng.random(n) > 0.97))
    if kind == "tape":  # скотч отрывается
        n = int(0.7 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (w - lp(w, 1800)) * 0.6 * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 38 * x))) * ramp(n, 300, 6000)
    if kind == "click":  # щелчок фонарика
        n = int(0.12 * SR); x = np.arange(n) / SR
        return (np.sin(2 * np.pi * 1800 * x) * np.exp(-x * 90) + rng.standard_normal(n) * np.exp(-x * 140) * 0.3) * 0.9
    if kind == "creak":  # скрип тяжёлой двери
        n = int(1.6 * SR); x = np.arange(n) / SR
        f = 140 + 90 * np.sin(np.pi * x / 1.6) + 25 * np.sin(2 * np.pi * 9 * x)
        ph = 2 * np.pi * np.cumsum(f) / SR
        return 0.5 * (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)) * ramp(n, 3000, 9000) * (0.7 + 0.3 * rng.random(n))
    if kind == "knock":  # три стука в дверь
        out = np.zeros(int(1.0 * SR))
        for k0 in (0.0, 0.22, 0.44):
            n0 = int(k0 * SR); n = int(0.12 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
            out[n0:n0 + n] += (np.sin(2 * np.pi * 160 * x) * 0.8 + lp(w, 900) * 2) * np.exp(-x * 45)
        return out
    if kind == "buzz":  # вибрация телефона
        n = int(1.1 * SR); x = np.arange(n) / SR
        gate = (((x % 0.36) < 0.24)).astype(float)
        return np.sin(2 * np.pi * 150 * x) * lp(gate, 60) * 0.5
    if kind == "growl":  # хрип зомби
        n = int(1.6 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        f0 = 85 + 20 * np.sin(2 * np.pi * 3 * x)
        buzz = np.sign(np.sin(2 * np.pi * np.cumsum(f0) / SR)) * 0.3
        return (lp(buzz + w * 0.4, 900) - lp(buzz + w * 0.4, 150)) * np.sin(np.pi * np.clip(x / 1.5, 0, 1)) * 0.9
    if kind.startswith("drip:"):  # капли: длительность, интервал в начале, интервал в конце
        _, dur, i0, i1 = kind.split(":"); dur, i0, i1 = float(dur), float(i0), float(i1)
        n = int((dur + 0.5) * SR); out = np.zeros(n); tt = 0.0
        while tt < dur:
            a0 = int(tt * SR); m = int(0.12 * SR); x = np.arange(m) / SR
            f = 900 + 600 * rng.random()
            out[a0:a0 + m] += np.sin(2 * np.pi * (f + 900 * x * 8) * x) * np.exp(-x * 45) * 0.35
            tt += i0 + (i1 - i0) * (tt / dur)
        return out
    if kind.startswith("stream:"):  # струйка воды в ведро
        dur = float(kind.split(":")[1]); n = int(dur * SR); w = rng.standard_normal(n); x = np.arange(n) / SR
        return (lp(w, 5000) - lp(w, 1200)) * 0.18 * np.minimum(1, x / 2.5) * ramp(n, 2000, 6000)
    if kind == "inhale":  # резкий вдох после задержки дыхания
        n = int(0.7 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (lp(w, 4500) - lp(w, 700)) * np.sin(np.pi * np.clip(x / 0.55, 0, 1)) ** 0.6 * 0.5
    if kind == "clicks":  # щелчки твари: эхолокация
        n = int(1.6 * SR); out = np.zeros(n)
        for j in range(11):
            i0 = int((0.05 + j * 0.13 + 0.03 * rng.random()) * SR); m = int(0.012 * SR)
            out[i0:i0 + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / (0.003 * SR)) * 0.8
        return lp(out, 3000)
    if kind == "cough":  # кашель
        n = int(0.6 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        env = np.exp(-((x - 0.08) / 0.05) ** 2) + 0.7 * np.exp(-((x - 0.3) / 0.06) ** 2)
        return lp(w, 2500) * env * 0.8
    if kind == "cough_m":  # кашель в подушку
        n = int(0.6 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        env = np.exp(-((x - 0.08) / 0.05) ** 2) + 0.7 * np.exp(-((x - 0.3) / 0.06) ** 2)
        return lp(w, 500) * env * 0.35
    if kind.startswith("hum:"):  # труба гудит
        dur = float(kind.split(":")[1]); n = int(dur * SR); x = np.arange(n) / SR
        return (np.sin(2 * np.pi * 110 * x) + 0.5 * np.sin(2 * np.pi * 220 * x)) * 0.15 * ramp(n, 4000, 8000)
    if kind.startswith("alarm:"):  # будильник телефона: пищит пачками
        dur = float(kind.split(":")[1]); n = int(dur * SR); x = np.arange(n) / SR
        gate = ((x % 1.0) < 0.6) & (((x % 0.15) < 0.09))
        return np.sin(2 * np.pi * 2093 * x) * np.sin(2 * np.pi * 2637 * x + 1) * gate * 0.22 * np.minimum(1, 0.5 + x / dur)
    if kind == "glass":  # телефон разбивается об пол
        n = int(1.0 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        hit = (lp(w, 6000) - lp(w, 1500)) * np.exp(-x * 9) * 0.9 + np.sin(2 * np.pi * 90 * x) * np.exp(-x * 25) * 0.8
        tinkle = sum(np.sin(2 * np.pi * (3000 + 2500 * rng.random()) * (x - d)) * np.exp(-np.clip(x - d, 0, None) * 30) * (x > d) * 0.15 for d in rng.random(10) * 0.7)
        return hit + tinkle
    if kind.startswith("scrape:"):  # скрежет когтей по проводам в стене
        dur = float(kind.split(":")[1]); n = int(dur * SR); w = rng.standard_normal(n); x = np.arange(n) / SR
        env = np.clip(np.sin(2 * np.pi * 2.3 * x) * np.sin(2 * np.pi * 0.7 * x + 0.5), 0, 1)
        return (lp(w, 6000) - lp(w, 1800)) * env * 0.5 + np.sin(2 * np.pi * (300 + 80 * np.sin(2 * np.pi * 9 * x)) * x) * env * 0.05
    if kind == "bonk":  # кастрюля на голове бьётся о дверь
        n = int(1.2 * SR); x = np.arange(n) / SR
        return sum(np.sin(2 * np.pi * f * x) * a for f, a in ((523, 1), (1290, .6), (2210, .4), (3100, .25))) * np.exp(-x * 5) * 0.25
    if kind.startswith("geiger:"):  # дозиметр трещит всё чаще
        dur = float(kind.split(":")[1]); n = int(dur * SR); out = np.zeros(n); tt = 0.0
        while tt < dur:
            i0 = int(tt * SR); m = min(int(0.004 * SR), n - i0); out[i0:i0 + m] += rng.standard_normal(m) * 0.5
            tt += rng.exponential(0.25 / (1 + 12 * tt / dur))
        return out
    if kind == "chain":  # цепочка на двери звенит сама
        n = int(1.9 * SR); out = np.zeros(n)
        for j in range(9):
            n0 = int((0.05 + j * 0.16 + 0.04 * rng.random()) * SR); m = int(0.25 * SR); x = np.arange(m) / SR
            tone = sum(np.sin(2 * np.pi * f * x) for f in (2600 + 400 * rng.random(), 4100 + 500 * rng.random(), 5300))
            out[n0:n0 + m] += tone * np.exp(-x * 28) * 0.08 * (1 - j / 12)
        return out
    if kind.startswith("whine:"):  # электрический писк, растущий по высоте и громкости
        dur = float(kind.split(":")[1]); n = int(dur * SR); x = np.arange(n) / SR
        f = 900 + 1800 * (x / dur) ** 1.5
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * (x / dur) ** 2 * 0.12 * ramp(n, 2000, 4000)
    if kind.startswith("steps:"):  # медленные шаги вверх по лестнице, затем резкая остановка
        dur = float(kind.split(":")[1]); out = np.zeros(int((dur + 0.5) * SR)); tt0 = 0.0; k = 0
        while tt0 < dur:
            n0 = int(tt0 * SR); n = int(0.16 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
            out[n0:n0 + n] += (np.sin(2 * np.pi * (70 + 10 * (k % 2)) * x) * 0.9 + lp(w, 700) * 2) * np.exp(-x * 30) * (0.6 + 0.08 * k)
            tt0 += 0.78 - 0.02 * min(k, 6); k += 1
        return out
    if kind == "cry":  # приглушённый детский плач сквозь пол
        n = int(2.2 * SR); x = np.arange(n) / SR
        f0 = 420 + 120 * np.sin(2 * np.pi * 1.3 * x) - 60 * x
        ph = 2 * np.pi * np.cumsum(f0) / SR
        v = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 0.9 * x)))
        return lp(v, 600) * 0.6 * ramp(n, 4000, 12000)
    if kind == "whisper":  # шёпот за дверью: фильтрованный шум слогами
        n = int(3.0 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        env = np.clip(np.sin(2 * np.pi * 3.1 * x) * np.sin(2 * np.pi * 0.7 * x + 1), 0, 1)
        return (lp(w, 3500) - lp(w, 900)) * env * 0.5 * ramp(n, 3000, 9000)
    if kind in ("thud", "thud_rug"):  # книга о паркет / о ковёр
        n = int(0.9 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        if kind == "thud_rug": return lp(w, 260) * 3.0 * np.exp(-x * 26) * 0.45
        return (np.sin(2 * np.pi * (95 + 60 * np.exp(-x * 40)) * x) * np.exp(-x * 13) * 1.1 + (lp(w, 3200) - lp(w, 300)) * np.exp(-x * 34) * 1.4
                + np.sin(2 * np.pi * 240 * x) * np.exp(-x * 22) * 0.4)
    if kind == "whoosh":  # пролёт
        n = int(0.6 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (lp(w, 2600) - lp(w, 400)) * np.sin(np.pi * x / 0.6) ** 2 * 0.8
    if kind.startswith("flap:"):  # хлопают страницы / перепонки
        dur = float(kind.split(":")[1]); n = int(dur * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (lp(w, 4000) - lp(w, 900)) * np.clip(np.sin(2 * np.pi * 17 * x), 0, 1) ** 2 * 0.6 * ramp(n, 600, 5000)
    if kind.startswith("gallop:"):  # тварь бежит по полу
        dur = float(kind.split(":")[1]); n = int((dur + 0.3) * SR); out = np.zeros(n); tt = 0.0; k = 0
        while tt < dur:
            i0 = int(tt * SR); m = int(0.14 * SR); x = np.arange(m) / SR; w = rng.standard_normal(m)
            out[i0:i0 + m] += (np.sin(2 * np.pi * 62 * x) + lp(w, 1200) * 1.6) * np.exp(-x * 32) * np.exp(-((tt - dur * 0.6) / (dur * 0.35)) ** 2)
            tt += (0.11, 0.17)[k % 2]; k += 1
        return out
    if kind == "rip":  # рвётся бумага
        n = int(0.45 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (w - lp(w, 2200)) * (0.4 + 0.6 * rng.random(n)) * np.clip(np.sin(2 * np.pi * 31 * x) + 0.6, 0, 1) * ramp(n, 900, 5000) * 0.8
    if kind.startswith("rain:"):  # ливень по крыше: длительность, спад в конце
        _, dur, rel = kind.split(":"); dur, rel = float(dur), float(rel); n = int(dur * SR); w = rng.standard_normal(n)
        drops = np.zeros(n); idx = rng.integers(0, n - 400, int(dur * 90)); g = np.exp(-np.arange(400) / 60)
        for i0 in idx: drops[i0:i0 + 400] += g * rng.standard_normal(400) * (0.2 + 0.8 * rng.random())
        return ((lp(w, 5200) - lp(w, 500)) * 0.16 + lp(w, 220) * 0.5 + lp(drops, 2600) * 0.35) * ramp(n, int(0.25 * SR), int(rel * SR))
    if kind.startswith("wind:"):  # ветер в разбитом окне
        dur = float(kind.split(":")[1]); n = int(dur * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return ((lp(w, 900) - lp(w, 250)) * 1.4 + (lp(w, 2400) - lp(w, 1500)) * 0.5) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.6 * x) * np.sin(2 * np.pi * 0.23 * x + 1)) * ramp(n, int(0.3 * SR), int(0.7 * SR)) * 0.7
    if kind.startswith("run:"):  # бегом по ступеням
        dur = float(kind.split(":")[1]); n = int((dur + 0.3) * SR); out = np.zeros(n); tt = 0.0; k = 0
        while tt < dur:
            i0 = int(tt * SR); m = int(0.13 * SR); x = np.arange(m) / SR; w = rng.standard_normal(m)
            out[i0:i0 + m] += (np.sin(2 * np.pi * (88 + 14 * (k % 2)) * x) * 0.7 + lp(w, 1600) * 1.5) * np.exp(-x * 40) * 0.6
            tt += 0.27; k += 1
        return out
    if kind == "zip":  # застёжка пакета
        n = int(0.4 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (w - lp(w, 3000)) * (np.sin(2 * np.pi * (60 + 160 * x) * x) > 0) * ramp(n, 500, 3000) * 0.5
    if kind == "breath":  # дыхание в маске: вдох-выдох
        n = int(1.5 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (lp(w, 1800) - lp(w, 350)) * (np.sin(np.pi * np.clip(x / 0.6, 0, 1)) ** 2 + 0.8 * np.sin(np.pi * np.clip((x - 0.75) / 0.7, 0, 1)) ** 2) * 0.55
    if kind == "door":  # тяжёлая дверь подвала
        n = int(1.2 * SR); x = np.arange(n) / SR; w = rng.standard_normal(n)
        return (np.sin(2 * np.pi * 70 * x) * np.exp(-x * 9) * 0.9 + lp(w, 600) * 2 * np.exp(-x * 14) + np.sin(2 * np.pi * 410 * x) * np.exp(-x * 20) * 0.2)
    return np.zeros(10)


fx = np.zeros(N)
for t0, kind in SFX:
    x = sfx(kind); n0 = int(t0 * SR); n1 = min(N, n0 + len(x)); fx[n0:n1] += x[: n1 - n0]
fx /= np.max(np.abs(fx)) + 1e-9


def write(path, x):
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(data.shape[1] if data.ndim == 2 else 1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())


tmp = os.path.join(ROOT, "episodes", (f"bunker-{EP}" if isinstance(EP, int) else EP), "voice", "mixparts"); os.makedirs(tmp, exist_ok=True)
write(f"{tmp}/music.wav", mus * 0.5)
write(f"{tmp}/fx.wav", np.stack([fx, fx], 1) * 0.7)
vsrc = os.path.join(ROOT, "episodes", (f"bunker-{EP}" if isinstance(EP, int) else EP), "voice", "voice_final.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vsrc, "-af", f"apad=whole_dur={TOTAL},aformat=channel_layouts=stereo,aresample={SR}",
                f"{tmp}/voice_ep.wav"], check=True)
out = os.path.join(ROOT, "video", "public", "audio", (f"bunker{EP}_mix.wav" if isinstance(EP, int) else EP.replace("-", "") + "_mix.wav"))
graph = (
    "[1]equalizer=f=350:t=o:w=1:g=-6,loudnorm=I=-24:TP=-4:LRA=11[m0];"
    "[2]loudnorm=I=-20:TP=-3:LRA=15[f0];"
    "[0]asplit=3[v0][vk][vf];"
    "[m0][vk]sidechaincompress=threshold=0.02:ratio=4:attack=20:release=350:makeup=1[md];"
    + ("[f0][vf]sidechaincompress=threshold=0.03:ratio=3:attack=8:release=160:makeup=1[fd];" if EP in ("db-4", "podval-3b") else "[vf]anullsink;[f0]anull[fd];") +  # эффекты уступают голосу
    "[v0][md][fd]amix=inputs=3:normalize=0:duration=first[mx]"
)
pre = f"{tmp}/premix.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{tmp}/voice_ep.wav", "-i", f"{tmp}/music.wav", "-i", f"{tmp}/fx.wav",
                "-filter_complex", graph, "-map", "[mx]", "-ar", str(SR), pre], check=True)
m = subprocess.run(["ffmpeg", "-hide_banner", "-i", pre, "-af", "loudnorm=I=-14:TP=-1:LRA=7:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
js = json.loads(m[m.rindex("{"):m.rindex("}") + 1])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", pre, "-af",
                f"loudnorm=I=-14:TP=-1:LRA=7:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true",
                "-ar", str(SR), out], check=True)
for name, f in (("итог", out), ("голос", f"{tmp}/voice_ep.wav")):
    q = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    s = q[q.rindex("Summary:"):]
    print(name, [l.strip() for l in s.splitlines() if " I:" in l or "Peak:" in l])
