"""Лист персонажа для СТОП 2: python -I cast_sheet.py <kostya|moroz> — 3 ракурса, 4 позы, 4 эмоции → WORK/cs_*.jpg"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set import *
import pose
who = sys.argv[1]; K = who == 'kostya'; reset(360, 720, 8, exposure=.35); av = globals()[who](); plane('floor', 30, 30, (0, 0, 0), bsdf_mat('fl', (.10, .11, .13), .6))
light('AREA', (-1.8, -3.0, 2.8), 130, (1, .88, .74), 1.2, target=(0, 0, 1.2)); light('AREA', (2.4, 1.8, 2.5), 170, (.50, .68, 1), 1.0, target=(0, 0, 1.2)); light('AREA', (2.0, -3.2, 1.2), 30, (.75, .85, 1), 2, target=(0, 0, 1.1)); world((.10, .12, .16), .7)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); link(c); S().camera = c; c.data.lens = 85; c.data.sensor_fit = 'VERTICAL'; c.data.sensor_height = 36
def shot(nm, a, cz, sc, w, h):
    S().render.resolution_x, S().render.resolution_y = w, h; d = sc*85/36; r = math.radians(a); c.location = (math.sin(r)*d, -math.cos(r)*d, cz); c.rotation_euler = (Vector((0, -.02, cz))-c.location).to_track_quat('-Z', 'Y').to_euler(); S().render.filepath = f'{WORK}cs_{who}_{nm}.jpg'
    with quiet(): bpy.ops.render.render(write_still=True)
def bk(clip_, t0, fn=None):
    ad = av['arm'].animation_data_create(); ad.action = None; [ad.nla_tracks.remove(t) for t in list(ad.nla_tracks)]; play(av, clip_, 1, t0); pose.bake(av, 2, 3, fn); S().frame_set(2)
bk('m_idle_breathe_01', .5); face(av, **({} if K else dict(SMILE)))
for i, a in enumerate((0, 42, 90)): shot(f'v{i}', a, .97, 2.05, 360, 720)
def bell(p, f): p.lean(13); p.hand('R', p.side((-.22, -.58, 1.24)), p.side((.1, -1, .1)), p.side((0, 0, -1))); p.curl('R', 40, 20); p.look(p.side((.1, -2, 1.5)), .9)
def peepp(p, f): p.lean(16); p.hand('L', p.side((.20, -.47, 1.33)), p.side((0, -.25, 1)), p.side((1, 0, 0)));  p.look(p.side((0, -2, 1.45)), .9)
P = [('m_listen_door', 1.5, None), ('m_idle_breathe_01', 1, peepp), ('m_idle_nervous_01', 1.2, None), ('m_start', .55, None)] if K else [('m_idle_breathe_01', 1, bell), ('m_idle_neutral_01', 1.5, None), ('m_gestic_talk_neutral_01', 1.6, None), ('m_start', .5, None)]
for i, (q, t, f) in enumerate(P): bk(q, t, f); shot(f'p{i}', 24 if i != 1 else 60, .97, 2.05, 360, 720)
bk('m_idle_breathe_01', .5); E = [dict(), dict(AK_03_BrowInnerUp=.9, AK_21_EyeWideLeft=1.3, AK_22_EyeWideRight=1.3, AK_25_JawOpen=.14), dict(AK_01_BrowDownLeft=.9, AK_02_BrowDownRight=.9, AK_19_EyeSquintLeft=.8, AK_20_EyeSquintRight=.8, AK_36_MouthPressLeft=.7, AK_37_MouthPressRight=.7), dict(AK_03_BrowInnerUp=1.2, AK_04_BrowOuterUpLeft=.8, AK_05_BrowOuterUpRight=.8, AK_21_EyeWideLeft=2, AK_22_EyeWideRight=2, AK_25_JawOpen=.55, AK_46_MouthStretchLeft=.8, AK_47_MouthStretchRight=.8)] if K else [dict(), {k: v*.6 for k, v in SMILE.items()}, SMILE, dict(AK_01_BrowDownLeft=1, AK_02_BrowDownRight=1, AK_21_EyeWideLeft=1.2, AK_22_EyeWideRight=1.2)]
allk = {k for e in E+[SMILE] for k in e}
for i, e in enumerate(E): face(av, **dict({k: 0 for k in allk}, **e)); shot(f'e{i}', 14, 1.655, .46, 360, 400)
print('лист', who)
