"""Голос: рассказчик (N), часовой (C), Пётр (P) → voice/{n,c,p}.wav, voice/voice_final.wav, words.json.
python3 build_voice.py [файл рассказчика]  — для замены голоса рассказчика на другой."""
import sys, json, subprocess, re, os
import numpy as np
from difflib import SequenceMatcher
from faster_whisper import WhisperModel
H = os.path.dirname(os.path.abspath(__file__)) + '/'; SR = 48000
SRC = {'N': sys.argv[1] if len(sys.argv) > 1 else H + 'voice/n_adam.mp3', 'C': H + 'voice/c_liam.mp3', 'P': H + 'voice/p_brian.mp3'}
TEMPO = {'N': 1.10, 'C': 1.04, 'P': 1.03}
EQ = {'N': 'equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3500:t=q:w=1:g=2', 'C': 'equalizer=f=3000:t=q:w=1:g=1.5', 'P': 'equalizer=f=130:t=q:w=1:g=3,equalizer=f=3200:t=q:w=1:g=2'}
# (кто, фраза, пауза ПОСЛЕ неё)
PL = [('N', 'Ты — часовой Петра Первого!', .12), ('N', 'Пустишь чужого — казнь!', .35),
      ('N', 'Мороз трещит.', .12), ('N', 'Ворота на замке.', .12), ('N', 'Скрипит снег.', .30),
      ('N', 'Идёт великан.', .14), ('N', 'Лицо замотано.', .22),
      ('C', 'Стой!', .18), ('C', 'Пароль?', .30), ('P', 'Забыл!', .22), ('P', 'Открывай, замёрз!', .28),
      ('N', 'Он шагнул.', .12), ('N', 'Ты вскинул ружьё.', .15), ('C', 'Ещё шаг — стреляю!', .40),
      ('N', 'Он тянет шарф.', .18), ('N', 'Рывок!', .28), ('N', 'Усы.', .16), ('N', 'Глаза.', .20), ('N', 'Царь?!', .45),
      ('N', 'Руки дрожат.', .12), ('N', 'Зубы стучат.', .25), ('P', 'Узнал?', .28), ('P', 'Открывай!', .30),
      ('N', 'Пустишь — нарушил приказ.', .16), ('N', 'Не пустишь — отказал царю.', .32),
      ('N', 'Царь идёт на штык.', .20), ('N', 'Ты закрыл глаза.', .35), ('C', 'Без пароля…', .28), ('C', 'не пущу!', 1.15),
      ('N', 'Пётр поднял руку…', .55), ('N', 'И хлопнул тебя по плечу!', .28),
      ('P', 'Кто царя не пустил —', .10), ('P', 'тот и врага не пустит!', .35),
      ('N', 'Ты выдохнул.', .18), ('N', 'Открыл ворота.', .60), ('P', 'А пароль-то…', .30), ('P', 'я не сказал!', 1.5)]
M = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4)
N = lambda s: re.sub(r'[^\wа-я]', '', s.lower().replace('ё', 'е'))
TK = lambda s: re.findall(r'[\w]+(?:-то)?', s)
def rd(f, af): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').copy()
def voiced(x):
    h = SR // 100; e = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(h * 2) / (h * 2), 'same')[::h]) + 1e-7); on = e > np.percentile(e, 95) - 30
    r = []; i = 0
    while i < len(on):
        if on[i]:
            j = i
            while j < len(on) and on[j:j + 7].any(): j += 1
            if j - i > 4: r.append([i / 100, j / 100])
            i = j
        i += 1
    return r
def cut(who):  # фразы одного голоса: [(звук, [(начало, конец) слова])]
    x = rd(SRC[who], f'highpass=f=70,{EQ[who]},acompressor=threshold=-20dB:ratio=2.5:attack=8:release=140,loudnorm=I=-17:TP=-2:LRA=9,atempo={TEMPO[who]},aresample={SR}')
    y = np.interp(np.arange(0, len(x), 3), np.arange(len(x)), np.convolve(x, np.ones(3) / 3, 'same')).astype('f4')
    kw = [w for s in M.transcribe(y, language='ru', beam_size=5, word_timestamps=True)[0] for w in s.words]
    got = [(N(w.word), w) for w in kw if N(w.word)]
    g2 = []  # «пароль» + «-то» слить
    for q in got:
        if q[0] == 'то' and g2 and g2[-1][0] in ('пороль', 'пароль'): g2[-1] = (g2[-1][0] + 'то', type('W', (), {'start': g2[-1][1].start, 'end': q[1].end})); continue
        g2.append(q)
    got = g2; phr = [p for p in PL if p[0] == who]; flat = [N(t) for p in phr for t in TK(p[1])]; T = {}
    for tag, a0, a1, b0, b1 in SequenceMatcher(None, [g[0] for g in got], flat, autojunk=False).get_opcodes():
        if tag == 'equal' or a1 - a0 == b1 - b0:
            for k in range(a1 - a0): T[b0 + k] = (got[a0 + k][1].start, got[a0 + k][1].end)
        if tag != 'equal': print(who, 'расхождение:', [g[0] for g in got[a0:a1]], '->', flat[b0:b1])
    segs = voiced(x); st = []; c = 0
    for p in phr: n = len(TK(p[1])); st.append((c, n)); c += n
    B = [0.0]
    for i in range(1, len(st)):
        c0 = st[i][0]; e = T.get(c0 - 1, (None, None))[1]; s = T.get(c0, (None,))[0]; e = e if e is not None else s - .3; s = s if s is not None else e + .3
        gaps = [(segs[k][1], segs[k + 1][0]) for k in range(len(segs) - 1) if segs[k + 1][0] > e - .25 and segs[k][1] < s + .30]
        g = max(gaps, key=lambda q: q[1] - q[0]) if gaps else (e, s); B.append((g[0] + g[1]) / 2)
        if not gaps or g[1] - g[0] < .06: print('!! узкая граница перед', phr[i][1], g)
    B.append(len(x) / SR); out = []
    for i, (c0, n) in enumerate(st):
        z = x[int(B[i] * SR):int(B[i + 1] * SR)]; v = voiced(z); a, b = max(0, v[0][0] - .03), min(len(z) / SR, v[-1][1] + .09); z = z[int(a * SR):int(b * SR)].copy()
        f = int(.010 * SR); z[:f] *= np.linspace(0, 1, f); z[-3 * f:] *= np.linspace(1, 0, 3 * f); L = len(z) / SR
        out.append((z, [(T[c0 + k][0] - B[i] - a, T[c0 + k][1] - B[i] - a) if c0 + k in T else (L * k / n, L * (k + 1) / n) for k in range(n)]))
    return out
Q = {w: iter(cut(w)) for w in 'NCP'}; t = 0.0; W = []; tr = {w: [] for w in 'NCP'}; F = []
for i, (who, txt, gap) in enumerate(PL):
    z, ws = next(Q[who]); L = len(z) / SR; tk = re.findall(r'[«]*[\w]+(?:-то)?[»).,!?:;…]*(?: —)?', txt); assert len(tk) == len(ws), (tk, ws)
    for k, w in enumerate(tk):
        s = .03 if k == 0 else max(.03, ws[k][0]); e = L - .06 if k == len(tk) - 1 else ws[k][1]
        W.append({'word': w, 'who': who, 'phrase': i, 'start': round(t + s, 3), 'end': round(t + max(e, s + .08), 3)})
    F.append({'who': who, 'text': txt, 'start': round(t, 3), 'end': round(t + L, 3)}); tr[who].append((t, z)); t += L + gap
for a, b in zip(W, W[1:]): a['end'] = min(a['end'], b['start'])
for w in 'NCP':
    y = np.zeros(int(t * SR), 'f4')
    for t0, z in tr[w]: i = int(t0 * SR); y[i:i + len(z)] += z[:len(y) - i]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', H + f'voice/{w.lower()}.wav'], input=y.tobytes(), check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', *sum((['-i', H + f'voice/{w}.wav'] for w in 'ncp'), []), '-filter_complex', 'amix=3:normalize=0', H + 'voice/voice_final.wav'], check=True)
json.dump({'duration': round(t, 3), 'phrases': F, 'words': W}, open(H + 'words.json', 'w'), ensure_ascii=False, indent=1)
print('итого', round(t, 2), 'с, слов', len(W))
for f in F: print(f"{f['start']:6.2f}-{f['end']:6.2f} {f['who']} {f['text']}")
