"""headvel.py s01 s02 … — скорость поворота головы (° за кадр) без рендера. Норма: быстрый поворот ≤ 9°/кадр, обычный ≤ 6°."""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import bpy
import shots
from shots import *
for name in sys.argv[1:]:
    sh = Shot(name, *T[name]); reset(64, 114, 1)
    try: globals()[name](sh)
    except Exception as e: print(name, 'ошибка', e); continue
    for a in [o for o in bpy.data.objects if o.type == 'ARMATURE']:
        q0 = None; v = []
        for f in range(1, sh.N+1):
            S().frame_set(f); b = next((a.pose.bones[n] for n in ('Bip01 Head', 'Head') if n in a.pose.bones), None)
            if b is None: break
            q = (a.matrix_world@b.matrix).to_quaternion()
            if q0 is not None: v.append(math.degrees(2*math.acos(min(1, abs(q0.dot(q))))))
            q0 = q
        if v: m = max(v); print(f'ГОЛОВА {name} {a.name}: макс {m:.1f}°/кадр на кадре {v.index(m)+2}; кадров >6°: {sum(x > 6 for x in v)}; всего {sum(v):.0f}°', flush=True)
