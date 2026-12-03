"""3D-фоны «30 этаж» с1. blender -b --python shots.py -- <shot> <out.png> ; env RES=720x1280 SAMPLES=48."""
import bpy, math, sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
SHOT, OUT = sys.argv[sys.argv.index("--") + 1], sys.argv[sys.argv.index("--") + 2]
RES = tuple(int(v) for v in os.environ.get("RES", "720x1280").split("x")); SPP = int(os.environ.get("SAMPLES", "48"))
reset(); random.seed(7)
R = math.radians

def M():
    return dict(
        concrete=mat("concrete", (0.12, 0.12, 0.12), rough=0.9, noise=0.5, bump=0.2, nscale=10),
        wall=mat("wall", (0.18, 0.17, 0.155), rough=0.85, noise=0.5, bump=0.08, nscale=8),
        wood=mat("wood", (0.16, 0.09, 0.05), rough=0.6, noise=0.6, bump=0.05, nscale=40),
        dark=mat("dark", (0.0, 0.0, 0.0), rough=1), metal=mat("metal", (0.4, 0.42, 0.45), rough=0.35, metal=1, noise=0.2, bump=0.0),
        redl=mat("redl", (1, 0.1, 0.05), emit=(1, 0.06, 0.03), estr=20), fire=mat("fire", (1, 0.4, 0.1), emit=(1, 0.35, 0.08), estr=30),
        glass=None)

def windows_mat(name, lit=0.15, scale=0.4):
    """Фасад с окнами: кирпичная текстура → сетка окон, часть светится оранжевым."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.03, 0.03, 0.035, 1); b.inputs["Roughness"].default_value = 0.7
    tc = nt.nodes.new("ShaderNodeTexCoord"); br = nt.nodes.new("ShaderNodeTexBrick")
    br.inputs["Scale"].default_value = scale; br.inputs["Mortar Size"].default_value = 0.3; br.offset = 0.0
    br.inputs["Brick Width"].default_value = 1.0; br.inputs["Row Height"].default_value = 1.0
    rot = nt.nodes.new("ShaderNodeMapping"); rot.inputs["Rotation"].default_value = (math.radians(90), 0, 0)
    br.inputs["Color1"].default_value = (1, 1, 1, 1); br.inputs["Color2"].default_value = (1, 1, 1, 1); br.inputs["Mortar"].default_value = (0, 0, 0, 1)
    nz = nt.nodes.new("ShaderNodeTexWhiteNoise"); nz.noise_dimensions = "3D"
    sn = nt.nodes.new("ShaderNodeVectorMath"); sn.operation = "SNAP"; sn.inputs[1].default_value = (1 / scale, 1 / scale, 1 / scale)
    th = nt.nodes.new("ShaderNodeMath"); th.operation = "GREATER_THAN"; th.inputs[1].default_value = 1 - lit
    rgbm = nt.nodes.new("ShaderNodeMath"); rgbm.operation = "MULTIPLY"
    nt.links.new(tc.outputs["Object"], rot.inputs["Vector"]); nt.links.new(rot.outputs["Vector"], br.inputs["Vector"]); nt.links.new(rot.outputs["Vector"], sn.inputs[0]); nt.links.new(sn.outputs["Vector"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Value"], th.inputs[0]); nt.links.new(br.outputs["Color"], rgbm.inputs[0]); nt.links.new(th.outputs[0], rgbm.inputs[1])
    em = nt.nodes.new("ShaderNodeMath"); em.operation = "MULTIPLY"; em.inputs[1].default_value = 4.0
    nt.links.new(rgbm.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = (1, 0.45, 0.12, 1)
    return m

def world_glow(c1=(0.02, 0.005, 0.004)):
    bpy.context.scene.world.node_tree.nodes["Background"].inputs[0].default_value = (*c1, 1)

def smoke(center, size, density=0.6, color=(0.08, 0.06, 0.06)):
    o = box("smoke", center, size, bpy.data.materials.new("smk")); m = o.data.materials[0]; m.use_nodes = True; nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"]); v = nt.nodes.new("ShaderNodeVolumePrincipled"); v.inputs["Color"].default_value = (*color, 1)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.5; nz.inputs["Detail"].default_value = 6
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.45; mr.inputs["To Max"].default_value = density
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"]); nt.links.new(mr.outputs["Result"], v.inputs["Density"])
    nt.links.new(v.outputs[0], nt.nodes["Material Output"].inputs["Volume"]); return o

m = M()
if SHOT == "shaft":
    for x, y, sx, sy in [(-1.2, 0, 0.2, 2.6), (1.2, 0, 0.2, 2.6), (0, -1.2, 2.6, 0.2), (0, 1.2, 2.6, 0.2)]:
        box("w", (x, y, -15), (sx, sy, 34), m["concrete"])
    for z in range(0, -32, -3):
        box("door", (0, 1.08, z - 1), (1.0, 0.04, 2.1), m["metal"]); box("slit", (0, 1.05, z - 1), (0.03, 0.02, 2.0), m["redl"])
        box("beam", (0, 0, z), (2.4, 0.08, 0.08), m["metal"])
    for x in (-0.9, 0.9): box("rail", (x, 0.3, -15), (0.06, 0.08, 34), m["metal"])
    for x in (-0.12, 0, 0.12): box("cable", (x, -0.1, -10), (0.02, 0.02, 22), m["metal"])
    box("cabin", (0, -0.1, -21.5), (1.7, 1.6, 2.4), m["metal"]); box("hatch", (0, -0.1, -20.28), (0.6, 0.6, 0.04), m["dark"])
    light("POINT", (0, -0.1, -19.8), 30, (1, 0.15, 0.05), size=0.2)
    light("SPOT", (0, -0.6, 1.5), 900, (0.6, 0.75, 1.0), size=0.1, rot=(0, 0, 0), spot=R(25))
    fog((0, 0, -15), (2.2, 2.2, 34), density=0.02, color=(0.7, 0.72, 0.8))
    camera((0.0, 0.0, 1.5), (0, 0, R(12)), lens=14)
    for z in range(-2, -32, -6): light("POINT", (0, 0.9, z), 40, (1, 0.1, 0.04), size=0.2)
elif SHOT in ("city", "fort"):
    world_glow((0.03, 0.008, 0.005))
    box("ground", (0, 40, -0.5), (300, 300, 1), m["concrete"])
    for i in range(70):
        x, y = random.uniform(-60, 60), random.uniform(15, 140); h = random.uniform(10, 55); w = random.uniform(5, 12)
        if SHOT == "city" and abs(x) < 18 and y < 45: continue
        o = box("b", (x, y, h / 2), (w, w, h), windows_mat(f"wm{i}", lit=random.uniform(0.02, 0.15)))
    for i in range(9):
        x, y = random.uniform(-45, 45), random.uniform(30, 120); z = random.uniform(0, 20)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=random.uniform(1.5, 4), location=(x, y, z)); bpy.context.object.data.materials.append(m["fire"])
        light("POINT", (x, y - 4, z + 2), 40000, (1, 0.35, 0.08), size=3)
        smoke((x, y, z + 25), (18, 18, 45), density=0.25)
    tower = box("tower", (0, 0, 45), (12, 12, 90), windows_mat("tw", lit=0.05))
    box("topfl", (0, -6.05, 88.5), (11, 0.1, 2.2), mat("topw", (1, 0.85, 0.5), emit=(1, 0.8, 0.45), estr=4))
    fog((0, 60, 30), (200, 160, 70), density=0.0012, color=(0.9, 0.5, 0.3))
    if SHOT == "city":
        world_glow((0.06, 0.016, 0.008))
        for i in range(8):
            x, y = random.uniform(-40, 40), random.uniform(20, 90)
            light("POINT", (x, y, 3), 30000, (1, 0.3, 0.06), size=4); smoke((x, y, 30), (16, 16, 50), density=0.25)
        box("sill", (0, 8.6, 38.5), (14, 1.0, 0.3), m["concrete"])
        camera((0, 8, 40), (R(76), 0, R(-6)), lens=20)
    else:
        smoke((0, 10, 70), (40, 30, 60), density=0.15)
        camera((25, -60, 3), (R(104), 0, R(22.6)), lens=20)
elif SHOT == "apartment":
    box("floor", (0, 0, -0.05), (8, 8, 0.1), m["wood"]); box("ceil", (0, 0, 2.85), (8, 8, 0.1), m["wall"])
    box("wl", (-3.2, 0, 1.4), (0.1, 8, 2.9), m["wall"]); box("wr", (3.2, 0, 1.4), (0.1, 8, 2.9), m["wall"])
    box("wbL", (-2.9, 3, 1.4), (0.6, 0.15, 2.9), m["wall"]); box("wbR", (2.9, 3, 1.4), (0.6, 0.15, 2.9), m["wall"])
    box("wbB", (0, 3, 0.15), (5.4, 0.15, 0.3), m["wall"]); box("wbT", (0, 3, 2.75), (5.4, 0.15, 0.2), m["wall"])
    for x in (-1.35, 0, 1.35): box("mull", (x, 3, 1.45), (0.05, 0.1, 2.3), m["dark"])
    box("hmull", (0, 3, 1.0), (5.4, 0.1, 0.04), m["dark"])
    sky = mat("glowsky", (1, 0.4, 0.12), emit=(1, 0.32, 0.08), estr=1.2)
    box("outside", (0, 60, 0), (300, 0.1, 120), sky)
    for i in range(80):
        x = random.uniform(-40, 40); y = random.uniform(18, 50); h = random.uniform(-14, 10)
        box("sil", (x, y, h / 2 - 14), (random.uniform(1.5, 4), 1.5, h + 28), windows_mat(f"aw{i}", lit=0.1, scale=0.8) if i % 3 == 0 else m["dark"])
    for i in range(6):
        x, y, z = random.uniform(-30, 30), random.uniform(25, 50), random.uniform(-12, 2)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=random.uniform(1, 2.5), location=(x, y, z)); bpy.context.object.data.materials.append(m["fire"])
        light("POINT", (x, y - 3, z + 1), 25000, (1, 0.35, 0.08), size=2); smoke((x, y, z + 14), (10, 10, 26), density=0.2)
    box("sofa", (-2.2, 0.6, 0.35), (1.0, 2.2, 0.7), mat("fab", (0.1, 0.1, 0.12), rough=0.95, noise=0.4, bump=0.2, nscale=50), bevel=0.08)
    box("table", (2.0, 1.6, 0.38), (0.9, 0.6, 0.05), m["wood"])
    cur = mat("curt", (0.25, 0.08, 0.08), rough=0.9, noise=0.4, bump=0.3, nscale=8)
    for x in (-2.45, 2.45):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x, 2.85, 1.4), rotation=(R(90), 0, 0)); c = bpy.context.object; c.scale = (0.35, 1.4, 1)
        wv = c.modifiers.new("w", "WAVE"); wv.use_normal = True; wv.height = 0.04; wv.width = 0.15; ss = c.modifiers.new("s", "SUBSURF"); ss.levels = 3; c.data.materials.append(cur)
    light("AREA", (0, 3.6, 1.4), 600, (1, 0.4, 0.12), size=5, rot=(R(90), 0, 0))
    light("POINT", (0, -1.5, 2.6), 15, (0.5, 0.6, 1.0), size=1)
    fog((0, 0.8, 1.4), (6.2, 4.2, 2.8), density=0.025, color=(1, 0.6, 0.4))
    camera((0.2, -2.2, 1.3), (R(89), 0, R(2)), lens=22, focus=5, fstop=4)
elif SHOT in ("stairs", "stairs_w"):
    for i in range(12):
        box("st", (0.6, 2.0 - i * 0.3, -0.18 * i - 0.09), (1.4, 0.3, 0.18), m["concrete"])
    box("land", (0, 3.0, 0.0), (3.0, 1.8, 0.1), m["concrete"])
    box("wl", (-0.3, 0, 0.5), (0.1, 8, 4), m["wall"]); box("wr", (1.5, 1, 0.5), (0.1, 8, 4), m["wall"]); box("wb", (0.6, 3.9, 1.2), (3.2, 0.1, 3), m["wall"])
    for i in range(12): box("bal", (-0.15, 2.0 - i * 0.3, -0.18 * i + 0.45), (0.03, 0.03, 0.9), m["metal"])
    capsule("rail", (-0.15, 2.0, 0.92), (-0.15, -1.3, -1.06), 0.025, m["metal"])
    text("28", (0.6, 3.84, 1.6), 0.55, mat("paint", (0.75, 0.72, 0.65), rough=0.8))
    if SHOT == "stairs_w":
        for k, x in enumerate((0.05, 1.0)):
            wd = box(f"wd{k}", (x, 2.5, 0.95), (0.85, 0.55, 1.9), m["wood"], rot=(0, 0, R(8 - 16 * k)), bevel=0.01)
            box(f"dd{k}", (x, 2.21, 0.95), (0.02, 0.01, 1.7), m["dark"], rot=(0, 0, R(8 - 16 * k)))
    light("POINT", (1.2, 3.4, 2.3), 60, (1, 0.12, 0.05), size=0.1); light("SPOT", (0.6, -2.5, 1.2), 500, (0.75, 0.85, 1), size=0.05, rot=(R(80), 0, 0), spot=R(30))
    fog((0.6, 1, 0.5), (2.2, 7, 4), density=0.04, color=(0.8, 0.8, 0.9))
    camera((0.7, -1.8, 0.9), (R(78), 0, R(2)), lens=22, focus=4.5, fstop=3.5)
elif SHOT in ("bath0", "bath1"):
    tiles = mat("tiles", (0.55, 0.58, 0.6), rough=0.2)
    nt = tiles.node_tree; br = nt.nodes.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 8; br.inputs["Mortar Size"].default_value = 0.02
    br.inputs["Color1"].default_value = (0.5, 0.53, 0.55, 1); br.inputs["Color2"].default_value = (0.45, 0.48, 0.5, 1); br.inputs["Mortar"].default_value = (0.1, 0.1, 0.1, 1)
    nt.links.new(br.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    box("floor", (0, 0, -0.05), (4, 4, 0.1), m["concrete"]); box("wb", (0, 1.3, 1.4), (4, 0.1, 2.9), tiles); box("wl", (-1.3, 0, 1.4), (0.1, 4, 2.9), tiles)
    enamel = mat("enamel", (0.85, 0.85, 0.82), rough=0.12)
    box("tubo", (0, 0.75, 0.3), (1.8, 0.8, 0.6), enamel, bevel=0.06); box("tubi", (0, 0.75, 0.38), (1.6, 0.6, 0.5), mat("inner", (0.6, 0.6, 0.58), rough=0.15))
    lvl = 0.16 if SHOT == "bath0" else 0.52
    water = mat("water", (0.45, 0.65, 0.8), rough=0.05); water.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 1; water.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 1.33
    box("water", (0, 0.75, lvl / 2 + 0.13), (1.58, 0.58, lvl), water)
    capsule("tap", (0.7, 1.22, 1.0), (0.7, 0.95, 1.0), 0.03, m["metal"]); capsule("spout", (0.7, 0.95, 1.0), (0.7, 0.92, 0.92), 0.025, m["metal"])
    capsule("stream", (0.7, 0.92, 0.9), (0.7, 0.92, lvl + 0.13), 0.012, water)
    light("SPOT", (-0.8, -1.5, 2.2), 500, (1, 0.9, 0.75), size=0.05, rot=(R(45), 0, R(-25)), spot=R(45))
    light("AREA", (0, 0.75, 2.6), 60, (0.7, 0.85, 1.0), size=1.5)
    light("POINT", (1.2, 0.2, 2.4), 20, (0.6, 0.7, 1), size=0.3)
    camera((0.2, -1.5, 1.35), (R(62), 0, R(5)), lens=24, focus=2.4, fstop=2.5)
elif SHOT == "well":
    for z in range(0, -40, -2):
        rot = (z // 2) % 2
        for x, y, sx, sy in [(-1.0, 0, 1.0, 3.0), (1.0, 0, 1.0, 3.0), (0, -1.0, 1.0, 1.0), (0, 1.0, 1.0, 1.0)]:
            box("land", (x, y, z), (sx, sy, 0.12), m["concrete"])
        for x, y, sx, sy in [(-0.55, 0, 0.04, 1.1), (0.55, 0, 0.04, 1.1), (0, -0.55, 1.1, 0.04), (0, 0.55, 1.1, 0.04)]:
            box("rl", (x, y, z + 0.5), (sx, sy, 0.04), m["metal"])
        box("lbl", (1.2, 1.2, z + 0.3), (0.3, 0.3, 0.02), m["redl"] if z > -22 else m["dark"])
    for x, y, sx, sy in [(-1.6, 0, 0.1, 3.2), (1.6, 0, 0.1, 3.2), (0, -1.6, 3.2, 0.1), (0, 1.6, 3.2, 0.1)]: box("w", (x, y, -20), (sx, sy, 42), m["wall"])
    light("POINT", (0, 0, -38), 20000, (1, 0.1, 0.04), size=1)
    for z in range(-1, -36, -4): light("POINT", (1.2, 1.2, z + 1.2), 120, (1, 0.25, 0.1) if z > -22 else (0.6, 0.05, 0.03), size=0.2)
    light("SPOT", (0, 0, 2.5), 400, (0.7, 0.8, 1.0), size=0.1, spot=R(20))
    fog((0, 0, -20), (3, 3, 42), density=0.03, color=(1, 0.6, 0.6))
    camera((0.05, 0.0, 1.4), (0, 0, 0), lens=14)
elif SHOT == "facade":
    world_glow((0.07, 0.02, 0.01))
    box("tower", (0, 0, 0), (12, 12, 100), windows_mat("tw", lit=0.10))
    for i in range(6): light("POINT", (random.uniform(-9, 9), random.uniform(-8, -6.5), -48), 12000, (1, 0.35, 0.08), size=2)
    box("fire5", (0, -6.05, -32), (11, 0.1, 3), mat("f5", (1, 0.4, 0.1), emit=(1, 0.35, 0.08), estr=25))
    light("POINT", (0, -8, -32), 60000, (1, 0.35, 0.08), size=3)
    smoke((0, -10, -20), (14, 6, 26), density=0.4)
    box("ground", (0, -30, -50.5), (200, 200, 1), m["concrete"])
    for i in range(60): bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=1.7, location=(random.uniform(-8, 8), random.uniform(-16, -9), -49.2)); bpy.context.object.data.materials.append(m["dark"])
    camera((6, -36, -46.5), (R(116), 0, R(10)), lens=18)
elif SHOT in ("arm0", "arm1"):
    world_glow((0.0, 0.0, 0.0)); box("table", (0, 0, -0.06), (2, 2, 0.04), m["wood"])
    skin = mat("skin", (0.62, 0.44, 0.36), rough=0.45, noise=0.0, sss=0.25, bump=0.0, nscale=6)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1, location=(0, 0, 0.0), rotation=(0, 0, R(15)))
    fa = bpy.context.object; fa.scale = (0.24, 0.052, 0.046); fa.data.materials.append(skin); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(0.24, 0.065, 0.0)); h = bpy.context.object; h.scale = (1.2, 0.8, 0.45); h.data.materials.append(skin); bpy.ops.object.shade_smooth()
    if SHOT == "arm0":
        cloth = mat("band", (0.82, 0.8, 0.74), rough=0.95, noise=0.35, bump=0.25, nscale=90)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.056, depth=0.17, vertices=48, location=(0.02, 0.005, 0), rotation=(0, R(90), R(15)))
        bd = bpy.context.object; bd.data.materials.append(cloth); bpy.ops.object.shade_smooth()
        for i in range(5):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.057, minor_radius=0.003, location=(-0.05 + i * 0.033, -0.013 + i * 0.009, 0), rotation=(R(12), R(90), R(15))); bpy.context.object.data.materials.append(cloth)
        decal_blood("bs", (0.03, 0.0, 0.058), (0.035, 0.025), rot=(0, 0, 0), stretch=1.2, color=(0.25, 0.02, 0.02), rough=0.6)
    else:
        for i in range(9):
            a = R(-64 + i * 16)
            for sgn in (1, -1):
                decal_blood(f"t{i}{sgn}", (0.02 + math.sin(a) * 0.026, 0.005 + sgn * (0.007 + math.cos(a) * 0.009), 0.0485), (0.011, 0.008), rot=(0, 0, a * sgn), stretch=1.0, color=(0.08, 0.0, 0.0), rough=0.2)
    light("SPOT", (0.5, -0.4, 0.6), 60, (1, 0.85, 0.65), size=0.03, rot=(R(45), 0, R(50)), spot=R(30))
    light("POINT", (-0.4, 0.3, 0.2), 2, (0.4, 0.5, 1), size=0.2)
    camera((0.02, -0.38, 0.22), (R(58), 0, 0), lens=50, focus=0.42, fstop=1.4)
elif SHOT == "thermo":
    world_glow((0, 0, 0)); box("table", (0, 0, -0.03), (2, 2, 0.04), m["wood"])
    g = mat("glass", (0.95, 0.97, 1.0), rough=0.03); g.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 1
    capsule("tube", (-0.12, 0, 0.012), (0.12, 0, 0.012), 0.008, g)
    capsule("merc", (-0.115, 0, 0.012), (0.07, 0, 0.012), 0.003, mat("mrc", (0.8, 0.04, 0.03), rough=0.2, emit=(1, 0.05, 0.02), estr=1.5))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.01, location=(-0.125, 0, 0.012)); bpy.context.object.data.materials.append(bpy.data.materials["mrc"])
    for i in range(20): box("tick", (-0.08 + i * 0.009, 0.006, 0.019), (0.0008, 0.003, 0.0004), m["dark"])
    light("SPOT", (0.2, -0.25, 0.35), 25, (1, 0.85, 0.65), size=0.02, rot=(R(40), 0, R(40)), spot=R(30))
    camera((0.0, -0.3, 0.2), (R(56), 0, 0), lens=50, focus=0.36, fstop=2.0)
render(OUT, samples=SPP, res=RES)
