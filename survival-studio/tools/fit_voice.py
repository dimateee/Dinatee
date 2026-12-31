"""Новый голос под уже смонтированный ролик: фразы нового диктора ложатся на тайминги старого.
Режем только в паузах, темп фразы меняем не больше чем на ±LIM, ключевые слова (--key) держим точнее остальных.
python3 tools/fit_voice.py голос.wav слова_нового.json слова_старого.json выход.wav выход_слова.json --end 92.66 --key веник,половина"""
import argparse, json, subprocess, sys
import numpy as np
from scipy.optimize import minimize
ap = argparse.ArgumentParser(); [ap.add_argument(x) for x in ('wav', 'new', 'ref', 'out', 'outw')]; ap.add_argument('--end', type=float); ap.add_argument('--key', default=''); ap.add_argument('--lim', type=float, default=.11); ap.add_argument("--refwav"); ap.add_argument("--gap", type=float, default=.12); ap.add_argument('--db', type=float, default=22)
a = ap.parse_args(); SR = 48000; L = lambda p: (lambda d: d if isinstance(d, list) else d['words'])(json.load(open(p, encoding='utf-8')))
B, A = L(a.new), L(a.ref); assert len(A) == len(B), (len(A), len(B)); key = [k.lower() for k in a.key.split(',') if k]
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', a.wav, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype(float)
def rd(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype(float)
def onsets(x, ws):
    """Whisper ставит начало фразы с ошибкой до 0,4 с — берём настоящее начало звука после паузы ≥ 45 мс."""
    h = int(.005*SR); q = 20*np.log10(np.sqrt(np.convolve(x**2, np.ones(h*2)/(h*2), 'same')[::h])+1e-7); q = q < np.percentile(q, 95)-a.db
    for i, w in enumerate(ws):
        if i and ws[i-1]['word'][-1] not in '.!?:;,—…': continue
        j = int((w['start']*.4+w['end']*.6)*SR/h); lim = int(((ws[i-1]['start']+ws[i-1]['end'])/2 if i else 0)*SR/h); run = 0
        while j > lim:
            run = run+1 if q[j] else 0
            if run >= 9: w['start'] = round((j+run)*h/SR, 3); break
            j -= 1
if a.refwav: A = [dict(w) for w in A]; onsets(rd(a.refwav), A)
H = int(.005*SR); e = 20*np.log10(np.sqrt(np.convolve(x**2, np.ones(H*2)/(H*2), 'same')[::H])+1e-7); thr = np.percentile(e, 95)-a.db; T = lambda i: i*H/SR
# паузы на стыках слов: самый длинный тихий кусок между серединами соседних слов
units, st = [], 0; sil = {}
for i in range(len(B)-1):
    if B[i]['word'][-1] not in '.!?:;,—…': continue
    m0, m1 = (B[i]['start']+2*B[i]['end'])/3, (2*B[i+1]['start']+B[i+1]['end'])/3; j0, j1 = int(m0*SR/H), int(m1*SR/H); q = e[j0:j1] < thr; best = (0, 0); k = 0
    while k < len(q):
        if q[k]:
            n = k
            while n < len(q) and q[n]: n += 1
            if n-k > best[1]-best[0]: best = (k, n)
            k = n
        k += 1
    if T(best[1]-best[0]) >= .045: sil[i] = (T(j0+best[0]), T(j0+best[1])); units.append((st, i)); st = i+1
units.append((st, len(B)-1)); on = np.where(e > thr)[0]; U = []
for a0, b0 in units: U.append((a0, b0, sil[a0-1][1] if a0 else T(on[0]), sil[b0][0] if b0 in sil else T(on[-1])))
n = len(U); D = np.array([u[3]-u[2] for u in U]); lo, hi = 1-a.lim*.55, 1+a.lim           # длительность × 1/темп
def pos(s, r, k, t): return s[k]+(t-U[k][2])/r[k]
W = []                                      # (блок, время в исходнике, цель, вес)
for k, (i0, i1, u0, u1) in enumerate(U):
    for i in range(i0, i1+1):
        w = B[i]['word'].lower().strip('«».,!?:;—… '); tb = u0 if i == i0 else max(u0, B[i]['start']); W.append((k, tb, A[i]['start'], 6. if w in key else 1.4 if i == i0 else .5))
Wk, Wt, Wg, Ww = map(np.array, zip(*W)); u0 = np.array([u[2] for u in U])
def cost(v):
    s, r = v[:n], v[n:]; d = s[Wk]+(Wt-u0[Wk])/r[Wk]-Wg; g = s[1:]-(s[:-1]+D[:-1]/r[:-1]); c = (Ww*d**2).sum()+2.2*((r-1)**2).sum()*4+400*(np.minimum(0, g-a.gap)**2).sum()
    return c+400*max(0, s[-1]+D[-1]/r[-1]-(a.end-.04))**2+400*min(0, s[0])**2
s0 = np.array([A[u[0]]['start'] for u in U]); R = minimize(cost, np.r_[s0, np.ones(n)], method='L-BFGS-B', bounds=[(0, a.end)]*n+[(lo, hi)]*n, options=dict(maxiter=4000, maxfun=10**7)); s, r = R.x[:n], R.x[n:]
for k in range(1, n): s[k] = max(s[k], s[k-1]+D[k-1]/r[k-1]+.03)
y = np.zeros(int(a.end*SR)); pad = .075; OUT = [dict(w) for w in B]
for k, (i0, i1, t0, t1) in enumerate(U):
    p0 = min(pad, (t0-U[k-1][3])/2) if k else min(pad, t0); p1 = min(.09, (U[k+1][2]-t1)/2) if k+1 < n else .1; c = x[int((t0-p0)*SR):int((t1+p1)*SR)].copy(); q = min(int(.008*SR), len(c)//4); c[:q] *= np.linspace(0, 1, q); q2 = min(int(max(.008, p1*.8)*SR), len(c)//4); c[-q2:] *= np.linspace(1, 0, q2)
    if abs(r[k]-1) > .004: c = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={r[k]:.4f}:pitchq=quality:transients=smooth:formant=preserved' if RB else f'atempo={r[k]:.4f}', '-f', 'f32le', '-'], input=c.astype('f4').tobytes(), capture_output=True, check=True).stdout, 'f4').astype(float) if (RB := b'rubberband' in subprocess.run(['ffmpeg', '-hide_banner', '-filters'], capture_output=True).stdout) or True else c
    i = max(0, int((s[k]-p0/r[k])*SR)); c = c[:len(y)-i]; y[i:i+len(c)] += c
    for j in range(i0, i1+1): OUT[j]['start'] = round(max(0, pos(s, r, k, t0 if j == i0 else max(t0, B[j]['start']))), 3); OUT[j]['end'] = round(pos(s, r, k, min(t1, max(B[j]['end'], B[j]['start']+.05))), 3)
y *= min(1, .97/abs(y).max()); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s24le', a.out], input=y.astype('f4').tobytes(), check=True)
json.dump({'source': a.new, 'words': OUT}, open(a.outw, 'w', encoding='utf-8'), ensure_ascii=False)
print(f'блоков {n}, темп {r.min():.3f}…{r.max():.3f}, средний сдвиг слов {np.mean([abs(o["start"]-w["start"]) for o, w in zip(OUT, A)]):.3f} с')
for k, (i0, i1, t0, t1) in enumerate(U): g = (s[k+1]-(s[k]+D[k]/r[k])) if k+1 < n else 0; print(f'{s[k]:6.2f}–{s[k]+D[k]/r[k]:6.2f} ×{r[k]:.3f} пауза {g:.2f}  '+' '.join(b['word'] for b in B[i0:i1+1]))
for o, w in zip(OUT, A):
    if o['word'].lower().strip('«».,!?:;—… ') in key or abs(o['start']-w['start']) > .28: print(f"  {'КЛЮЧ' if o['word'].lower().strip('«».,!?:;—… ') in key else 'сдвиг'} {o['word']} {w['start']:.2f} → {o['start']:.2f} ({o['start']-w['start']:+.2f})")
