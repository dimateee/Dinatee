"""Общие хелперы 3D-сцен «30 этаж» (Blender 4.0, Cycles CPU)."""
import bpy, math, random

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    sc.cycles.samples = 64; sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 4; sc.cycles.sample_clamp_indirect = 2.0; sc.cycles.sample_clamp_direct = 8.0; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2; sc.cycles.transparent_max_bounces = 4
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.view_settings.view_transform = "Filmic"; sc.view_settings.look = "Medium High Contrast"
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.005, 0.005, 0.008, 1)
    return sc

def mat(name, color, rough=0.6, metal=0.0, emit=None, estr=0.0, noise=0.0, sss=0.0, bump=0.15, nscale=18):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if sss: b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (0.3, 0.1, 0.08)
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = estr
    if noise:
        tex = nt.nodes.new("ShaderNodeTexNoise"); tex.inputs["Scale"].default_value = nscale; tex.inputs["Detail"].default_value = 8
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (*[c * (1 - noise) for c in color], 1); ramp.color_ramp.elements[1].color = (*color, 1)
        nt.links.new(tex.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
        rr = nt.nodes.new("ShaderNodeMapRange"); rr.inputs["To Min"].default_value = rough * 0.6; rr.inputs["To Max"].default_value = min(1, rough * 1.4)
        nt.links.new(tex.outputs["Fac"], rr.inputs["Value"]); nt.links.new(rr.outputs["Result"], b.inputs["Roughness"])
        bn = nt.nodes.new("ShaderNodeBump"); bn.inputs["Strength"].default_value = bump
        nt.links.new(tex.outputs["Fac"], bn.inputs["Height"]); nt.links.new(bn.outputs["Normal"], b.inputs["Normal"])
    return m

def box(name, loc, size, m, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2); bpy.ops.object.transform_apply(scale=True)
    if bevel: mod = o.modifiers.new("b", "BEVEL"); mod.width = bevel; mod.segments = 3
    o.data.materials.append(m); return o

def capsule(name, a, b, r, m, segs=16):
    """Цилиндр со скруглёнными концами от точки a к точке b."""
    import mathutils
    A, B = mathutils.Vector(a), mathutils.Vector(b); d = B - A; L = d.length
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=L, vertices=segs, location=(A + B) / 2)
    o = bpy.context.object; o.name = name
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y")
    for p in (A, B):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=segs, ring_count=8)
        s = bpy.context.object; s.data.materials.append(m)
        s.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.materials.append(m)
    bpy.ops.object.join(); sm = o.modifiers.new("s", "SUBSURF"); sm.levels = 1; sm.render_levels = 2
    bpy.ops.object.shade_smooth(); return o

def light(kind, loc, energy, color=(1, 1, 1), size=0.2, rot=(0, 0, 0), spot=None):
    bpy.ops.object.light_add(type=kind, location=loc, rotation=rot); l = bpy.context.object
    l.data.energy = energy; l.data.color = color
    if kind in ("POINT", "SPOT"): l.data.shadow_soft_size = size
    if kind == "AREA": l.data.size = size
    if spot: l.data.spot_size = spot; l.data.spot_blend = 0.4
    return l

def camera(loc, rot, lens=30, focus=None, fstop=2.0):
    bpy.ops.object.camera_add(location=loc, rotation=rot); c = bpy.context.object; c.data.lens = lens
    if focus: c.data.dof.use_dof = True; c.data.dof.focus_distance = focus; c.data.dof.aperture_fstop = fstop
    bpy.context.scene.camera = c; return c

def fog(center, size, density=0.03, color=(0.8, 0.8, 0.9)):
    o = box("fog", center, size, bpy.data.materials.new("fogm"))
    m = o.data.materials[0]; m.use_nodes = True; nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"]); v = nt.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Density"].default_value = density; v.inputs["Color"].default_value = (*color, 1)
    nt.links.new(v.outputs[0], nt.nodes["Material Output"].inputs["Volume"]); return o

def text(body, loc, size, m, rot=(math.pi / 2, 0, 0)):
    bpy.ops.object.text_add(location=loc, rotation=rot); t = bpy.context.object; t.data.body = body; t.data.size = size
    t.data.align_x = "CENTER"; t.data.extrude = 0.005; t.data.materials.append(m); return t

def render(path, samples=64, res=(1080, 1920)):
    sc = bpy.context.scene; sc.cycles.samples = samples; sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)

def decal_blood(name, loc, size, rot=(math.pi / 2, 0, 0), stretch=6.0, color=(0.12, 0.005, 0.005), rough=0.12):
    """Потёк крови: плоскость с маской из растянутого шума."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.name = name
    o.scale = (size[0], size[1], 1); bpy.ops.object.transform_apply(scale=True)
    m = bpy.data.materials.new(name + "m"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (3, stretch, 1)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 4; nz.inputs["Detail"].default_value = 10
    gr = nt.nodes.new("ShaderNodeTexGradient"); gr.gradient_type = "SPHERICAL"
    mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MULTIPLY"
    rp = nt.nodes.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].position = 0.45; rp.color_ramp.elements[1].position = 0.55
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    mg = nt.nodes.new("ShaderNodeMapping"); mg.inputs["Scale"].default_value = (2, 2, 1); mg.inputs["Location"].default_value = (-1, -1, 0)
    nt.links.new(tc.outputs["Generated"], mg.inputs["Vector"]); nt.links.new(mg.outputs["Vector"], gr.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], mx.inputs[0]); nt.links.new(gr.outputs["Fac"], mx.inputs[1])
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["From Max"].default_value = 0.35
    nt.links.new(mx.outputs[0], mr.inputs["Value"]); nt.links.new(mr.outputs["Result"], rp.inputs["Fac"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); ms = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(rp.outputs["Color"], ms.inputs["Fac"]); nt.links.new(tr.outputs[0], ms.inputs[1]); nt.links.new(b.outputs[0], ms.inputs[2])
    nt.links.new(ms.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    m.blend_method = "HASHED"; o.data.materials.append(m); return o

def zombie_hand(prefix, shoulder, wrist, skin, nail, splay=1.0):
    """Предплечье + ладонь + 4 согнутых пальца + большой."""
    import mathutils
    S, Wv = mathutils.Vector(shoulder), mathutils.Vector(wrist); d = (Wv - S).normalized()
    capsule(prefix + "fa", S, S + (Wv - S) * 0.55, 0.055, skin); capsule(prefix + "wr", S + (Wv - S) * 0.5, Wv, 0.042, skin)
    side = mathutils.Vector((-d.y, d.x, 0)).normalized() if abs(d.z) < 0.9 else mathutils.Vector((1, 0, 0))
    up = d.cross(side).normalized()
    palm = Wv + d * 0.05
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=palm); p = bpy.context.object
    p.scale = (1.0, 1.0, 0.45); p.rotation_mode = "QUATERNION"; p.rotation_quaternion = d.to_track_quat("X", "Z"); p.data.materials.append(skin); bpy.ops.object.shade_smooth()
    for i in range(4):
        off = side * ((i - 1.5) * 0.022 * splay)
        k1 = palm + d * 0.055 + off; k2 = k1 + d * 0.045 + up * -0.01; tip = k2 + d * 0.03 + up * -0.03
        capsule(f"{prefix}f{i}a", k1, k2, 0.012, skin, segs=8); capsule(f"{prefix}f{i}b", k2, tip, 0.011, skin, segs=8)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.009, location=tip); bpy.context.object.data.materials.append(nail)
    th = palm + side * 0.05 + d * 0.01; capsule(prefix + "th", palm + side * 0.03, th + d * 0.04 + up * -0.02, 0.013, skin, segs=8)

def zombie_head(loc, skin, eye_m, scale=1.0, tilt=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12 * scale, location=loc, segments=32, ring_count=16); h = bpy.context.object
    h.scale = (0.85, 0.95, 1.1); h.rotation_euler = (0, tilt, 0); h.data.materials.append(skin); bpy.ops.object.shade_smooth()
    sm = h.modifiers.new("s", "SUBSURF"); sm.levels = 1
    dark = bpy.data.materials.get("dark")
    for sx in (-0.045, 0.045):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03 * scale, location=(loc[0] + sx * scale, loc[1] - 0.1 * scale, loc[2] + 0.02 * scale)); bpy.context.object.data.materials.append(dark)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.014 * scale, location=(loc[0] + sx * scale, loc[1] - 0.115 * scale, loc[2] + 0.02 * scale)); bpy.context.object.data.materials.append(eye_m)
    box("mouth", (loc[0], loc[1] - 0.105 * scale, loc[2] - 0.06 * scale), (0.07 * scale, 0.02, 0.025 * scale), dark)
