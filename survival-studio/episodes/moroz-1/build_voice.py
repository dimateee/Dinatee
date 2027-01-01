"""Сборка голоса: фразы рассказчика (K) и Деда Мороза (D) с паузами из сценария → voice/k.wav, voice/d.wav, voice/voice_final.wav, words.json
python3 build_voice.py [k.mp3]   — при замене голоса на Ивана достаточно передать его mp3."""
import sys, json, subprocess, re, os
import numpy as np
from faster_whisper import WhisperModel
H = os.path.dirname(os.path.abspath(__file__)) + '/'; SR = 48000
KF = sys.argv[1] if len(sys.argv) > 1 else H + 'voice/k_adam_v3.mp3'
def rd(f, af='anull'): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').copy()
AF = 'highpass=f=70,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=140,loudnorm=I=-17:TP=-2:LRA=9'
# (кто, фраза, пауза ПОСЛЕ неё)
PL = [('K', 'Дед Мороз ушёл час назад.', .12), ('K', 'И снова звонит.', .42), ('K', 'Смотрю в глазок.', .22), ('K', 'Та же шуба.', .18), ('K', 'Тот же мешок.', .30),
      ('D1', 'Простите, пробки. Я только доехал.', .38), ('K', 'Только доехал?', .25), ('K', 'А кому я стих читал?', .45),
      ('K', 'Опускаю глаза.', .28), ('K', 'У порога — валенки.', .25), ('K', 'Белые.', .22), ('K', 'Ещё мокрые.', .38), ('K', 'Он ушёл.', .22), ('K', 'А валенки остались.', .42),
      ('K', 'И тут гаснет всё.', .30), ('K', 'Ёлка.', .22), ('K', 'Кухня.', .22), ('K', 'Холодильник замолкает.', .60), ('K', 'За дверью — шёпот.', .28),
      ('D2', 'Хозяин. Он ещё у вас. Выходите. Только тихо.', .40), ('K', 'Я оборачиваюсь.', .35), ('K', 'В темноте — кто-то в шапке.', .42), ('K', 'Рука сама находит замок.', .28),
      ('K', 'Последний раз смотрю в глазок.', 1.0), ('K', 'Он улыбается.', .45), ('K', 'И стоит… босиком.', 1.4)]
TEMPO = {'K': 1.03, 'D1': 1.0, 'D2': 1.03}
M = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4)
N = lambda s: re.sub(r'[^\wа-я]', '', s.lower().replace('ё', 'е'))
def words(x):
    import subprocess as sp
    y = np.interp(np.arange(0, len(x), SR / 16000), np.arange(len(x)), np.convolve(x, np.ones(3) / 3, 'same')).astype('f4')
    s, _ = M.transcribe(y, language='ru', beam_size=5, word_timestamps=True); return [w for g in s for w in g.words]
def voiced(x):  # участки речи: [(a,b)] в секундах, паузы > 0.12 c разделяют
    h = SR // 100; e = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(h * 2) / (h * 2), 'same')[::h]) + 1e-7); on = e > np.percentile(e, 95) - 27
    r = []; i = 0
    while i < len(on):
        if on[i]:
            j = i
            while j < len(on) and on[j:j + 12].any(): j += 1
            if j - i > 4: r.append([i / 100, j / 100])
            i = j
        i += 1
    return r
src = {'K': rd(KF, AF + f',atempo={TEMPO["K"]},aresample={SR}'), 'D1': rd(H + 'voice/d_bill.mp3', AF + f',aresample={SR}'), 'D2': rd(H + 'voice/w_bill.mp3', AF + f',atempo={TEMPO["D2"]},aresample={SR}')}
# границы фраз K: первое слово фразы по Whisper, начало и конец — по звуку
kw = words(src['K']); segs = voiced(src['K']); pos = 0; cut = []
phr = [p for p in PL if p[0] == 'K']; flat = [(i, N(t)) for i, p in enumerate(phr) for t in re.findall(r'[\w-]+', p[1])]
got = [(N(w.word), w) for w in kw if N(w.word)]
from difflib import SequenceMatcher
T = {}
for tag, a0, a1, b0, b1 in SequenceMatcher(None, [g[0] for g in got], [N(f[1]) for f in flat], autojunk=False).get_opcodes():
    if tag == 'equal' or (tag == 'replace' and a1 - a0 == b1 - b0):
        for k in range(a1 - a0): T[b0 + k] = (got[a0 + k][1].start, got[a0 + k][1].end)
    if tag != 'equal': print('расхождение:', [g[0] for g in got[a0:a1]], '->', [f[1] for f in flat[b0:b1]])
st = []; c = 0
for p in phr:
    n = len(re.findall(r'[\w-]+', p[1])); s = T.get(c, (None,))[0]; e = T.get(c + n - 1, (0, None))[1]; st.append((s, e, c, n)); c += n
B = []
for i, (s, e, c, n) in enumerate(st):  # тихая точка между фразами
    if i == 0: B.append(0.0); continue
    a, b = st[i - 1][1] - .25, s + .30; gaps = [(segs[k][1], segs[k + 1][0]) for k in range(len(segs) - 1) if segs[k + 1][0] > a and segs[k][1] < b]
    g = max(gaps, key=lambda q: q[1] - q[0]); B.append((g[0] + g[1]) / 2)
B.append(len(src['K']) / SR)
out = {'K': [], 'D': []}; t = 0.0; W = []; ki = 0
pieces = []
for who, txt, gap in PL:
    if who == 'K': x = src['K'][int(B[ki] * SR):int(B[ki + 1] * SR)]; c0, n = st[ki][2], st[ki][3]; base = B[ki]; ki += 1
    else: x = src[who]
    v = voiced(x); a, b = max(0, v[0][0] - .03), min(len(x) / SR, v[-1][1] + .08); x = x[int(a * SR):int(b * SR)].copy(); f = int(.012 * SR); x[:f] *= np.linspace(0, 1, f); x[-f * 3:] *= np.linspace(1, 0, f * 3)
    toks = re.findall(r'[«(]*[\w-]+[»).,!?:;…]*(?: —)?', txt)
    ws = [T.get(c0 + k) for k in range(n)] if who == 'K' else None
    if who == 'K': ws = [(q[0] - base - a, q[1] - base - a) if q else None for q in ws]
    else:
        g = [w for w in words(x) if N(w.word)]; ws = [(w.start, w.end) for w in g] if len(g) == len(toks) else [None] * len(toks); print(who, [w.word for w in g])
    L = len(x) / SR
    for k, tk in enumerate(toks):
        q = ws[k] or (L * k / len(toks), L * (k + 1) / len(toks)); s0 = .03 if k == 0 else max(.03, q[0]); e0 = L - .06 if k == len(toks) - 1 else q[1]
        W.append({'word': tk, 'who': who[0], 'start': round(t + s0, 3), 'end': round(t + max(e0, s0 + .08), 3)})
    pieces.append((who[0], t, x)); t += L + gap
TOT = t
for i in range(len(W) - 1): W[i]['end'] = min(W[i]['end'], W[i + 1]['start'])
for q in 'KD':
    y = np.zeros(int(TOT * SR) + SR, 'f4')
    for who, t0, x in pieces:
        if who == q: i = int(t0 * SR); y[i:i + len(x)] += x
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-t', f'{TOT:.3f}', H + f'voice/{q.lower()}.wav'], input=y.tobytes(), check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', H + 'voice/k.wav', '-i', H + 'voice/d.wav', '-filter_complex', '[1]highpass=f=120,lowpass=f=2600,volume=-1dB[d];[0][d]amix=2:normalize=0', H + 'voice/voice_final.wav'], check=True)
json.dump({'duration': round(TOT, 3), 'words': W}, open(H + 'words.json', 'w'), ensure_ascii=False, indent=1)
print('итого', round(TOT, 2), 'с, слов', len(W)); print(' '.join(f"{w['word']}@{w['start']:.2f}" for w in W))
