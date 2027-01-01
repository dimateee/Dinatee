"""Тест движения: Костя дышит, слышит звонок, моргает, поворачивает голову, делает два шага. python -I test.py <ширина> <spp> <шаг|кадры через запятую>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set import *
from move import *
W, spp, a3 = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; N = 150; BELL = 22   # кадр звонка
reset(W, W*16//9, spp, look='AgX - Medium High Contrast', exposure=.35); hall(front=False); k = kostya()
p, seq = two_steps(k, 72, N); L0 = Vector((.62, 1.9, .72)); L1 = Vector((-.02, -.6, .62)); L2 = Vector((-.02, -.6, .40)); Y0 = 2.78
def fn(p, f):
    t = smooth((f-BELL-11)/13); L = L0.lerp(L1.lerp(L2, smooth((f-64)/30)), t); dip = math.sin(math.pi*max(0, min(1, (f-BELL-9)/16)))   # голова идёт по дуге: чуть вниз и вверх
    b = math.sin(f/30*2*math.pi*.27); p.look(L-Vector((0, 0, .10*dip)), .86 if f < BELL+40 else .80)
    st = smooth((f-BELL-6)/6)*smooth((BELL+46-f)/20); p.lean(-2.2*st+.5*b)   # вздрогнул — корпус назад, потом отпустило
commit(k, p, seq, Vector((.13, Y0, 0)), 0, fn); slide(k, 1, N)
# глаза раньше головы, моргания, испуг
e = BELL+7; face(k, AK_13_EyeLookInLeft=[(1, .5), (e, .5), (e+3, 0)], AK_16_EyeLookOutRight=[(1, .5), (e, .5), (e+3, 0)], AK_14_EyeLookInRight=[(e, 0), (e+3, .55), (e+18, 0)], AK_15_EyeLookOutLeft=[(e, 0), (e+3, .55), (e+18, 0)])
face(k, AK_03_BrowInnerUp=[(1, .1), (e, .1), (e+6, .75), (N, .5)], AK_21_EyeWideLeft=[(e, 0), (e+5, 1.3), (e+40, .8)], AK_22_EyeWideRight=[(e, 0), (e+5, 1.3), (e+40, .8)], AK_25_JawOpen=[(e+2, 0), (e+9, .10), (e+45, .04)]); BK = float(os.environ.get("BK", "1.3")); [face(k, **{f"AK_{n_}": [(f-2, 0), (f, BK), (f+1, BK), (f+4, 0)] for n_ in ("09_EyeBlinkLeft", "10_EyeBlinkRight")}) for f in (9, BELL+13, 88, 131)]
CUT = 66; SHOT = os.environ.get('SHOT', 'wide')   # план 1 (1…66) — крупно: дыхание, моргание, глаза → голова; план 2 (67…150) — общий: два шага
if SHOT == 'close': camera([(1, (-.16, 1.72, 1.52), (.135, 2.78, 1.485)), (CUT, (-.13, 1.80, 1.53), (.135, 2.78, 1.50))], lens=50, fstop=4, shake=.004, focus=(.13, 2.72, 1.62))
else: camera([(CUT, (-.18, -.95, .82), (.30, 2.2, .87)), (N, (-.15, -.84, .84), (.31, 2.1, .88))], lens=30, fstop=4.5, shake=.006, focus=(.13, 2.1, 1.4))
world((.05, .07, .12), .35)
fr = [int(x) for x in a3.split(',')] if ',' in a3 else None; name = os.environ.get('NAME', 'mz_test'); i, n = map(int, os.environ.get('PART', '0/1').split('/'))
fr = fr or [f for f in range(1, N+1, int(a3)) if (f <= CUT) == (SHOT == 'close')]; import time; t = time.time(); render(name, 1, N, frames=[f for j, f in enumerate(fr) if j % n == i and not os.path.exists(D+f'fr/{name}/{f:04d}.jpg')]); print('кадров', len(fr)//n, round(time.time()-t), 'с')
