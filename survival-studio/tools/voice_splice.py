"""Починка слова: кусок src_a–src_b того же голоса встаёт на место dst_a–dst_b, лишние миллисекунды убираем в тишине у --quiet.
python3 tools/voice_splice.py голос.wav выход.wav src_a src_b dst_a dst_b тишина_с"""
import subprocess, sys, numpy as np
inp, out = sys.argv[1:3]; sa, sb, da, db_, q = map(float, sys.argv[3:8]); SR = 48000; n = int(.012*SR); h = n//2; w = np.linspace(0, 1, n)
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', inp, '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype(float)
def zc(t): i = int(t*SR); r = np.arange(i-240, i+240); z = r[(x[r] <= 0)&(x[r+1] > 0)]; return int(z[np.abs(z-i).argmin()]) if len(z) else i
def join(a, b): return np.concatenate([a[:-n], a[-n:]*(1-w)+b[:n]*w, b[n:]])
a, b, c, d, k = int(sa*SR), zc(sb), int(da*SR), zc(db_), int(q*SR)
y = join(join(x[:c+h], x[a-h:b+h]), x[d-h:]); e = len(y)-len(x); y = join(y[:k+h], y[k+e-h:]) if e else y; y = y[:len(x)]
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s24le', out], input=y.astype('f4').tobytes(), check=True); print('сдвиг', round(e/SR*1000), 'мс, длина', len(y)/SR, 'макс. разница после тишины', abs(y[k+n:]-x[k+n:]).max())
