"""Кадр: коридор 30-го этажа, двери лифта приоткрыты, сквозь щель лезут руки и лицо зомби."""
import bpy, math, sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
OUT = sys.argv[sys.argv.index("--") + 1]
RES = tuple(int(v) for v in os.environ.get("RES", "1080x1920").split("x"))
reset()
tile = mat("tile", (0.08, 0.075, 0.07), rough=0.35, noise=0.4, bump=0.03, nscale=6)
wall = mat("wall", (0.16, 0.155, 0.14), rough=0.85, noise=0.5, bump=0.08, nscale=8)
steel = mat("steel", (0.5, 0.52, 0.55), rough=0.3, metal=1.0, noise=0.15, bump=0.0, nscale=4)
frame_m = mat("frame", (0.08, 0.08, 0.09), rough=0.35, metal=0.9)
dark = mat("dark", (0.0, 0.0, 0.0), rough=1)
skin = mat("skin", (0.22, 0.27, 0.2), rough=0.5, noise=0.55, sss=0.12, bump=0.25, nscale=30)
nail = mat("nail", (0.2, 0.17, 0.1), rough=0.4)
eye = mat("eye", (0.75, 0.78, 0.65), rough=0.1, emit=(0.8, 0.85, 0.7), estr=1.5)
red = mat("red", (1, 0.1, 0.05), emit=(1, 0.08, 0.04), estr=10)
box("floor", (0, -2, -0.05), (6, 10, 0.1), tile)
box("wallL", (-1.9, -2, 1.5), (0.2, 8, 3.2), wall); box("wallR", (1.9, -2, 1.5), (0.2, 8, 3.2), wall)
box("ceil", (0, -2, 3.05), (6, 10, 0.1), wall); box("base", (0, 1.48, 0.06), (6, 0.04, 0.12), frame_m)
# проём: вырез в стене — фон шахты чёрный далеко сзади
box("wbL", (-1.75, 1.55, 1.5), (2.3, 0.1, 3.2), wall); box("wbR", (1.75, 1.55, 1.5), (2.3, 0.1, 3.2), wall); box("wbT", (0, 1.55, 2.75), (1.4, 0.1, 0.7), wall)
box("back", (0, 3.5, 1.5), (3, 0.1, 4), dark)
box("frameL", (-0.72, 1.48, 1.1), (0.1, 0.1, 2.3), frame_m, bevel=0.01); box("frameR", (0.72, 1.48, 1.1), (0.1, 0.1, 2.3), frame_m, bevel=0.01)
box("frameT", (0, 1.48, 2.28), (1.54, 0.1, 0.14), frame_m, bevel=0.01)
gap = 0.30
box("doorL", (-0.335 - gap / 2 + 0.02, 1.44, 1.08), (0.67 - 0.04, 0.04, 2.16), steel, bevel=0.004)
box("doorR", (0.335 + gap / 2 - 0.02, 1.44, 1.08), (0.67 - 0.04, 0.04, 2.16), steel, bevel=0.004)
decal_blood("bl1", (-0.42, 1.415, 1.25), (0.22, 0.9)); decal_blood("bl2", (0.5, 1.415, 0.7), (0.18, 0.5))
box("disp", (0, 1.4, 2.5), (0.32, 0.02, 0.14), dark); text("30", (0, 1.385, 2.46), 0.11, red)
# лицо в щели и руки
shade_skin = mat("shskin", (0.05, 0.06, 0.05), rough=0.6, noise=0.4, bump=0.2, nscale=30)
zombie_head((0.0, 1.7, 1.52), shade_skin, eye, scale=0.85, tilt=0.3)
zombie_head((0.04, 2.0, 1.2), shade_skin, eye, scale=0.8, tilt=-0.2)
random.seed(4)
sleeve = mat("sleeve", (0.06, 0.05, 0.045), rough=0.9, noise=0.5, bump=0.3, nscale=40)
for k, (z, side, reach) in enumerate([(1.38, -1, 0.40), (1.12, 1, 0.48), (0.86, -1, 0.34), (1.62, 1, 0.30), (0.62, 1, 0.38)]):
    zombie_hand(f"h{k}", (side * 0.02, 1.8, z), (side * reach * 1.25, 1.1 - 0.12 * k, z - 0.05), skin, nail, splay=1.3)
    capsule(f"sl{k}", (side * 0.0, 1.85, z), (side * reach * 0.45, 1.45 - 0.05 * k, z - 0.02), 0.068, sleeve)
# свет
tube = mat("tube", (1, 1, 1), emit=(0.8, 0.9, 1.0), estr=6)
box("tube", (0, -1.2, 3.0), (1.1, 0.06, 0.04), tube)
light("AREA", (0, -1.2, 2.95), 45, (0.8, 0.9, 1.0), size=1.1)
light("POINT", (1.5, 1.0, 2.5), 35, (1, 0.12, 0.05), size=0.1)
light("SPOT", (0, 3.0, 1.5), 600, (0.55, 0.75, 1.0), size=0.15, rot=(math.radians(-90), 0, 0), spot=math.radians(30))
light("POINT", (-1.2, -1.5, 0.4), 8, (1, 0.35, 0.1), size=0.3)
light("SPOT", (-0.6, 0.2, 1.4), 60, (1, 0.25, 0.1), size=0.1, rot=(math.radians(-90), 0, math.radians(-25)), spot=math.radians(35))
fog((0, -2.6, 1.5), (3.6, 7.8, 3.0), density=0.01, color=(0.6, 0.65, 0.75))
camera((0.28, -2.0, 1.05), (math.radians(87), math.radians(-6), math.radians(7)), lens=28, focus=3.4, fstop=1.8)
render(OUT, samples=int(os.environ.get("SAMPLES", "64")), res=RES)
