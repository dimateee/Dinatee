"""Лист персонажа: python -I sheet.py <kostya|moroz> <вид: full|face|feet> [угол,…] [spp]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chars import *
who, view = sys.argv[1:3]; angs = [float(x) for x in (sys.argv[3] if len(sys.argv) > 3 else '0,35,90').split(',')]; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 12
W, H, cz, sc = dict(full=(520, 1000, .97, 2.08), face=(640, 760, 1.64, .52), feet=(620, 420, .13, .42))[view]
reset(W, H, spp, look='AgX - Medium High Contrast', exposure=.2); av = globals()[who]()
p = pose_stand(av) if 'pose_stand' in globals() else None
import pose
play(av, 'm_idle_breathe_01', 1, 1.0); pose.bake(av, 20, 21); S().frame_set(20)
EX = os.environ.get('EX')
ex = dict(moroz=dict(AK_25_JawOpen=.10, AK_48_MouthUpperUpLeft=.35, AK_49_MouthUpperUpRight=.35, AK_44_MouthSmileLeft=1, AK_45_MouthSmileRight=1, AK_07_CheekSquintLeft=.4, AK_08_CheekSquintRight=.4), kostya=dict(AK_03_BrowInnerUp=.35))[who]; ex = eval(EX) if EX else ex; face(av, **ex)
plane('floor', 30, 30, (0, 0, 0), bsdf_mat('fl', (.20, .22, .25), .7)); light('AREA', (-2.2, -3.2, 3.0), 170, (1, .90, .78), 1.6, target=(0, 0, 1.2)); light('AREA', (2.6, 1.6, 2.6), 200, (.55, .72, 1), 1.2, target=(0, 0, 1.2)); light('AREA', (2.2, -3.4, 1.4), 40, (.8, .88, 1), 2, target=(0, 0, 1.2)); world((.16, .19, .24), .8)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); link(c); S().camera = c; c.data.lens = 85; c.data.sensor_fit = 'VERTICAL'; c.data.sensor_height = 36; dist = sc*85/36
for a in angs:
    r = math.radians(a); c.location = (math.sin(r)*dist, -math.cos(r)*dist, cz+(.25 if view == 'feet' else 0)); c.rotation_euler = (Vector((0, -.03 if view != 'feet' else -.05, cz))-c.location).to_track_quat('-Z', 'Y').to_euler(); S().render.filepath = f'{WORK}sh_{who}_{view}_{int(a)}{os.environ.get("TAG","")}.jpg'
    with quiet(): bpy.ops.render.render(write_still=True)
print('готово', who, view)
