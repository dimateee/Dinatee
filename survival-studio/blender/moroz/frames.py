"""Пробные кадры: python -I frames.py <calm|face|foot> <ширина> <spp>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import set as st
from set import *
import pose
which, W, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); H = W*16//9
reset(W, H, spp, look='AgX - Medium High Contrast', exposure=float(os.environ.get('EXP', 0)))
if which in ('calm', 'val', 'kface'):
    hall(front=False); k = kostya((.24, 2.0, 0), 0); play(k, 'm_idle_breathe_01', 1, 1.2)
    def fn(p, f): p.look((-.04, -.7, 1.25), .85)
    pose.bake(k, 20, 21, fn); S().frame_set(20); face(k, AK_03_BrowInnerUp=.6, AK_21_EyeWideLeft=1.1, AK_22_EyeWideRight=1.1, AK_25_JawOpen=.06)
    camera([(19, (-.14, -.95, .70), (.07, 2.0, .90)), (21, (-.14, -.95, .70), (.07, 2.0, .90))], lens=27, fstop=4.0, focus=(.2, 1.9, 1.5)); world((.05, .07, .12), .35)
    if which == 'val': camera([(19, (-.05, -.42, .46), (.40, .62, .17)), (21, (-.05, -.42, .46), (.40, .62, .17))], lens=46, fstop=5.6)
    if which == 'kface': camera([(19, (-.10, .95, 1.50), (.22, 2.0, 1.56)), (21, (-.10, .95, 1.50), (.22, 2.0, 1.56))], lens=62, fstop=4)
else:
    landing(); far = which == 'foot'; (footlight(), wet([(.13, -1.14, .10), (-.14, -1.18, .12), (0, -1.34, .16), (.3, -1.6, .07), (.10, -1.75, .06)])) if far else None; m = moroz((0, -1.30 if far else -.64, 0), math.pi); play(m, 'm_idle_breathe_01', 1, .6); sk = sack((.50, -1.50, .0) if far else (-.50, -1.25, 0), .78, .4)
    def fn(p, f):
        if not far: p.lean(15)
        if not far: p.hand('R', (.47, -.30, 1.24), (.45, 1, .1), (0, 0, -1), None)
        p.look((0, -.1, EYE), .95)
    pose.bake(m, 20, 21, fn); S().frame_set(20); face(m, **SMILE); peep(12.9 if far else 9.6, tilt=-26 if far else 0); world((.03, .045, .07), .3)
S().frame_set(20); S().render.filepath = f'{WORK}fr_{which}{os.environ.get("TAG", "")}.jpg'
import time; t = time.time()
with quiet(): bpy.ops.render.render(write_still=True)
print(which, 'кадр', round(time.time()-t, 1), 'с')
