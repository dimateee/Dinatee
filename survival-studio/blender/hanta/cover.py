"""Обложка: кадр s01 в высоком качестве. python -I cover.py <кадр> <сэмплы> [wide]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shots, bpy
from lib import *
f, spp, wide = int(sys.argv[1]), int(sys.argv[2]), len(sys.argv) > 3; s = shots.SH['s01']
reset(*((1920, 1080) if wide else (1080, 1920)), spp, mb=False); s['fn'](s['n']); sc = S(); sc.frame_set(f); c = sc.camera; c.data.dof.aperture_fstop *= 1.5
if wide: c.data.shift_x = -.16; c.data.lens *= 1.5
sc.view_settings.exposure = .35; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = D+('out/cover_wide.png' if wide else 'out/cover.png')
with quiet(): bpy.ops.render.render(write_still=True)
print('готово')
