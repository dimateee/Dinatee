"""3D-движок ролика «Хантавирус»: Blender 5.2 (модуль bpy), Cycles CPU.
Персонажи и движения — Microsoft Rocketbox (MIT), предметы — Objaverse (CC-BY, список в notes.md),
материалы — ambientCG (CC0), небо — Poly Haven / ambientCG (CC0)."""
import bpy, os, math, random, io, contextlib, glob, tarfile, json, subprocess
from mathutils import Vector, Matrix, Euler, Quaternion, noise
D = os.environ.get('H3D', '/tmp/claude-0/s/766751929080/scratchpad/h3d/')
FPS = 24
S = lambda: bpy.context.scene

@contextlib.contextmanager
def quiet():
    with contextlib.redirect_stdout(io.StringIO()): yield

# ---------- сцена ----------
def reset(w=720, h=1280, spp=32, mb=False, bounces=5, look='AgX - Medium High Contrast', exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = S(); s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'FAST'
    c.max_bounces = bounces; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 4
    c.transparent_max_bounces = 12; c.volume_bounces = 0; c.caustics_reflective = c.caustics_refractive = False
    c.volume_biased = True; c.volume_step_rate = 5; c.volume_max_steps = 32
    c.sample_clamp_indirect = 4; c.sample_clamp_direct = 12; c.use_light_tree = True
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.fps = FPS
    s.render.use_motion_blur = mb; s.render.motion_blur_shutter = 0.45
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 95
    _cache.clear(); random.seed(7)
_cache = {}

def link(o): S().collection.objects.link(o); return o
def empty(name='e', loc=(0,0,0), parent=None):
    e = link(bpy.data.objects.new(name, None)); e.location = loc
    if parent: e.parent = parent
    return e

# ---------- ключи ----------
def ease(o, path, keys, idx=-1, interp='BEZIER', easing='AUTO'):
    """keys: [(frame, value[, interp])]"""
    for k in keys:
        f, v = k[0], k[1]
        if idx >= 0:
            a = getattr(o, path); a[idx] = v
        elif path.startswith('['): o[path[2:-2]] = v
        else: setattr(o, path, v)
        o.keyframe_insert(path, frame=f, index=idx)
    for fc in fcurves(o):
        if fc.data_path == path and (idx < 0 or fc.array_index == idx):
            for kp in fc.keyframe_points:
                kp.interpolation = interp; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
def fcurves(idb):
    ad = idb.animation_data
    if not ad or not ad.action: return []
    r = []
    for l in ad.action.layers:
        for st in l.strips:
            for cb in st.channelbags:
                if ad.action_slot is None or cb.slot == ad.action_slot: r += list(cb.fcurves)
    return r
def smooth(t): t = max(0, min(1, t)); return t*t*(3-2*t)
def lerp(a, b, t): return a+(b-a)*t

# ---------- материалы ----------
_tar = {}
def tex_files(aid):
    """Достаёт 1K-карты материала ambientCG из архивов."""
    out = D+f'dl/mat/{aid}/'
    if not os.path.isdir(out):
        os.makedirs(out)
        for i in range(8):
            names = [l.strip() for l in open(D+f'dl/tex/l{i}.txt') if l.startswith(aid+'_') and l.strip().endswith(('.jpg', '.png'))]
            if names:
                with tarfile.open(D+f'dl/tex/d{i}.tar') as t:
                    for n in names:
                        k = n.rsplit('_', 1)[-1]
                        open(out+k, 'wb').write(t.extractfile(n).read())
    return {os.path.splitext(f)[0]: out+f for f in os.listdir(out)}
def img(path, data=False):
    im = bpy.data.images.load(path, check_existing=True)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im
def bsdf_mat(name, color=(.8,.8,.8), rough=.6, metal=0, emit=None, estr=0, alpha=1, trans=0, sss=0, coat=0, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = (*color[:3], 1); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal
    b['Alpha'].default_value = alpha; b['Transmission Weight'].default_value = trans
    b['Subsurface Weight'].default_value = sss; b['Coat Weight'].default_value = coat; b['Sheen Weight'].default_value = sheen
    if emit: b['Emission Color'].default_value = (*emit[:3], 1); b['Emission Strength'].default_value = estr
    return m
def tex_mat(aid, scale=1.0, tint=None, rough=None, bump=1.0, coords='Object', rot=0, dark=1.0, stretch=(1,1,1)):
    m = bpy.data.materials.new(aid); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; f = tex_files(aid)
    tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = [scale*s for s in stretch]; mp.inputs['Rotation'].default_value = (0, 0, rot)
    n.links.new(tc.outputs[coords], mp.inputs[0])
    def t(k, data):
        if k not in f: return None
        x = n.nodes.new('ShaderNodeTexImage'); x.image = img(f[k], data); x.projection = 'BOX' if coords == 'Object' else 'FLAT'; x.projection_blend = .15
        n.links.new(mp.outputs[0], x.inputs[0]); return x
    c = t('Color', False)
    if c:
        out = c.outputs[0]
        if tint or dark != 1:
            mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
            n.links.new(out, mx.inputs[6]); tt = tint or (1,1,1); mx.inputs[7].default_value = (*[x*dark for x in tt], 1); out = mx.outputs[2]
        n.links.new(out, b.inputs['Base Color'])
    r = t('Roughness', True)
    if rough is not None: b.inputs['Roughness'].default_value = rough
    elif r: n.links.new(r.outputs[0], b.inputs['Roughness'])
    nr = t('NormalGL', True)
    if nr:
        nm = n.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = bump
        n.links.new(nr.outputs[0], nm.inputs[1]); n.links.new(nm.outputs[0], b.inputs['Normal'])
    return m

# ---------- персонажи ----------
def avatar(name, loc=(0,0,0), rz=0, scale=1.0, skin=None, cloth=None):
    """Полный скелет Bip01 (80 костей: пальцы, челюсть, веки) + 175 форм мимики."""
    p = glob.glob(D+f'dl/rb/Assets/Avatars/*/{name}/Export/{name}_facial.fbx')[0]
    before = set(bpy.data.objects)
    with quiet(): bpy.ops.import_scene.fbx(filepath=p)
    new = set(bpy.data.objects)-before
    arm = [o for o in new if o.type == 'ARMATURE'][0]; ms = [o for o in new if o.type == 'MESH']
    td = os.path.dirname(os.path.dirname(p))+'/Textures/'; files = os.listdir(td)
    for me in ms:
        for i, m in enumerate(me.data.materials):
            kind = 'opacity' if 'opacity' in m.name else 'head' if 'head' in m.name else 'body'
            me.data.materials[i] = human_mat(name, kind, td, files, skin, cloth)
        for pl in me.data.polygons: pl.use_smooth = True
    root = empty(name+'_root', loc); root.rotation_euler[2] = rz; root.scale = (scale,)*3
    arm.parent = root; arm.rotation_mode = 'XYZ'; arm.animation_data_clear()  # иначе вшитая поза перебивает высоту корня
    a = dict(name=name, root=root, arm=arm, meshes=ms, mesh=max(ms, key=lambda o: len(o.data.polygons)))
    return a
def human_mat(name, kind, td, files, skin, cloth):
    key = (name, kind, skin, cloth)
    if key in _cache: return _cache[key]
    m = bpy.data.materials.new(f'{name}_{kind}'); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']
    def t(suf, data=False):
        g = [f for f in files if f.endswith(f'_{suf}.tga')]
        if not g: return None
        x = n.nodes.new('ShaderNodeTexImage'); x.image = img(td+g[0], data); return x
    c = t(f'{kind}_color')
    if kind == 'opacity':
        n.links.new(c.outputs[0], b.inputs['Base Color']); n.links.new(c.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .7; b.inputs['Specular IOR Level'].default_value = .18
        _cache[key] = m; return m
    out = c.outputs[0]; tn = skin if kind == 'head' else cloth
    if tn:
        mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
        n.links.new(out, mx.inputs[6]); mx.inputs[7].default_value = (*tn, 1); out = mx.outputs[2]
    n.links.new(out, b.inputs['Base Color'])
    nr = t(f'{kind}_normal', True)
    if nr:
        nm = n.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .9; n.links.new(nr.outputs[0], nm.inputs[1])
        bp = n.nodes.new('ShaderNodeBump'); nz = n.nodes.new('ShaderNodeTexNoise'); tc = n.nodes.new('ShaderNodeTexCoord')
        nz.inputs['Scale'].default_value = 900 if kind == 'body' else 420; nz.inputs['Detail'].default_value = 3
        n.links.new(tc.outputs['UV'], nz.inputs['Vector']); n.links.new(nz.outputs[0], bp.inputs['Height'])
        bp.inputs['Strength'].default_value = .10 if kind == 'body' else .05; bp.inputs['Distance'].default_value = .002
        n.links.new(nm.outputs[0], bp.inputs['Normal']); n.links.new(bp.outputs[0], b.inputs['Normal'])
    sp = t(f'{kind}_specular', True)
    if sp:
        mr = n.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = .72 if kind == 'head' else .92; mr.inputs[4].default_value = .32 if kind == 'head' else .45
        n.links.new(sp.outputs[0], mr.inputs[0]); n.links.new(mr.outputs[0], b.inputs['Roughness'])
    if kind == 'head':
        b.inputs['Subsurface Weight'].default_value = .12; b.inputs['Subsurface Radius'].default_value = (1, .3, .15); b.inputs['Subsurface Scale'].default_value = .012
    else: b.inputs['Sheen Weight'].default_value = .08
    _cache[key] = m; return m

def clip(name):
    """Захват движения Rocketbox → Action (30 к/с)."""
    if ('clip', name) in _cache: return _cache[('clip', name)]
    before = set(bpy.data.objects); ba = set(bpy.data.actions)
    fr = S().render.fps
    with quiet(): bpy.ops.import_scene.fbx(filepath=D+f'dl/anim/{name}.max.fbx')
    S().render.fps = fr
    act = None
    for o in set(bpy.data.objects)-before:
        if o.type == 'ARMATURE':
            act = o.animation_data.action
            rest = {b.name: _rel(b) for b in o.data.bones}
            S().frame_set(int(act.frame_range[0])); base = o.matrix_world.translation.copy()
            cb = act.layers[0].strips[0].channelbags[0]
            for i in range(3):  # у статичных клипов нет ключей корня — без них сидящий «висит» на высоте стоящего
                if not any(f.data_path == 'location' and f.array_index == i for f in cb.fcurves):
                    fc = cb.fcurves.new('location', index=i); fc.keyframe_points.insert(act.frame_range[0], base[i])
        o.animation_data_clear() if o.animation_data else None
    for o in set(bpy.data.objects)-before: bpy.data.objects.remove(o)
    act.use_fake_user = True
    r = dict(act=act, start=act.frame_range[0], end=act.frame_range[1], disp=Vector((0,0,0)), rest=rest, per={})
    if '_walk' in name or '_run' in name:
        # петля на месте: убираем линейный сдвиг корня, скорость отдаём пустышке-родителю (стопы не скользят)
        cb = act.layers[0].strips[0].channelbags[0]
        for i in range(3):
            fc = next((f for f in cb.fcurves if f.data_path == 'location' and f.array_index == i), None)
            if not fc or i == 2: continue
            a, b = fc.evaluate(r['start']), fc.evaluate(r['end']); r['disp'][i] = b-a
            for kp in fc.keyframe_points:
                d = (b-a)*(kp.co[0]-r['start'])/(r['end']-r['start'])
                kp.co[1] -= d; kp.handle_left[1] -= d; kp.handle_right[1] -= d
    r['dur'] = (r['end']-r['start'])/30
    r['speed'] = r['disp'].length/r['dur']
    _cache[('clip', name)] = r; return r
def _rel(b): return (b.parent.matrix_local.inverted()@b.matrix_local if b.parent else b.matrix_local).to_quaternion()
def retarget(av, c):
    """Пересчёт поворотов под исходную позу персонажа: у Rocketbox плечи/кисти в позе покоя отличаются до 36°."""
    if av['name'] in c['per']: return c['per'][av['name']]
    act = c['act'].copy(); act.use_fake_user = True; cb = act.layers[0].strips[0].channelbags[0]
    by = {}
    for fc in cb.fcurves:
        if fc.data_path.startswith('pose.bones'):
            by.setdefault((fc.data_path.split('"')[1], fc.data_path.rsplit('.', 1)[1]), {})[fc.array_index] = fc
    for (bn, ch), d in by.items():
        if ch == 'scale' or bn not in av['arm'].data.bones or bn not in c['rest']: continue
        C = _rel(av['arm'].data.bones[bn]).inverted()@c['rest'][bn]
        if ch == 'rotation_quaternion' and len(d) == 4:
            n = min(len(d[i].keyframe_points) for i in range(4)); prev = None
            for k in range(n):
                q = C@Quaternion([d[i].keyframe_points[k].co[1] for i in range(4)])
                if prev and prev.dot(q) < 0: q.negate()
                prev = q
                for i in range(4):
                    kp = d[i].keyframe_points[k]; dv = q[i]-kp.co[1]; kp.co[1] = q[i]; kp.interpolation = 'LINEAR'
        elif ch == 'location' and len(d) == 3:
            n = min(len(d[i].keyframe_points) for i in range(3))
            for k in range(n):
                v = C@Vector([d[i].keyframe_points[k].co[1] for i in range(3)])
                for i in range(3): d[i].keyframe_points[k].co[1] = v[i]; d[i].keyframe_points[k].interpolation = 'LINEAR'
    for fc in cb.fcurves: fc.update()
    c['per'][av['name']] = act; return act
def play(av, name, at=1, t0=0.0, speed=1.0, length=None, loop=False, blend=0, mirror=False):
    """Кладёт клип на NLA-дорожку: at — кадр сцены, t0 — секунда клипа, blend — кадры плавного входа."""
    c = clip(name); arm = av['arm']; ad = arm.animation_data_create(); tr = ad.nla_tracks.new()
    act = retarget(av, c); st = tr.strips.new(name, int(at), act)
    try: st.action_slot = act.slots[0]
    except Exception: pass
    st.action_frame_start = c['start']+(0 if loop else t0*30); st.action_frame_end = c['end']
    if loop: st.repeat = 12; at = at-(t0 % ((c['end']-c['start'])/30))*FPS/speed   # фаза сдвигается началом полосы: цикл всегда целый, без скачка на стыке
    st.scale = FPS/30/speed; st.frame_start = at
    if length: st.frame_end = min(st.frame_end, at+length) if not loop else st.frame_end
    st.extrapolation = 'HOLD'; st.blend_type = 'REPLACE'
    if blend: st.blend_in = blend
    av['speed'] = c['speed']*speed; return st
def walk(av, name, f0, f1, start, heading, speed=1.0, t0=0.0, at=None):
    """Идёт по прямой; скорость корня = скорости шага клипа, поэтому ноги не скользят."""
    play(av, name, at if at is not None else f0-2, t0, speed, loop=True); v = clip(name)['speed']*speed/FPS
    r = av['root']; r.rotation_euler[2] = heading; d = Vector((math.sin(heading), -math.cos(heading), 0)); st = Vector(start)
    r.location = st; r.keyframe_insert('location', frame=f0); r.location = st+d*v*(f1-f0); r.keyframe_insert('location', frame=f1)
    for fc in fcurves(r):
        fc.extrapolation = 'LINEAR'
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    return st+d*v*(f1-f0)
def face(av, **shapes):
    """face(av, AK_25_JawOpen=[(1,0),(10,.6)])"""
    kb = av['mesh'].data.shape_keys
    for k, keys in shapes.items():
        b = kb.key_blocks.get(k) or next(x for x in kb.key_blocks if x.name.startswith(k)); b.slider_max = 1.5
        if not isinstance(keys, (list, tuple)): b.value = keys; continue
        for f, v in keys: b.value = v; b.keyframe_insert('value', frame=f)
def blink(av, frames):
    for f in frames: face(av, AK_09_EyeBlinkLeft=[(f-2,0),(f,1),(f+1,1),(f+4,0)], AK_10_EyeBlinkRight=[(f-2,0),(f,1),(f+1,1),(f+4,0)])
def bone(av, b): return av['arm'].pose.bones['Bip01 '+b]
def ik(av, side, target, pole=None, chain=2, infl=1.0):
    """Кисть (или стопа) прилипает к target; локоть смотрит на pole."""
    b = bone(av, f'{side} Hand' if side in 'LR' else side)
    fore = bone(av, f'{side} Forearm')
    c = fore.constraints.new('IK'); c.target = target; c.chain_count = chain; c.influence = infl; c.use_tail = True
    if pole: c.pole_target = pole; c.pole_angle = 0
    r = b.constraints.new('COPY_ROTATION'); r.target = target; r.influence = infl
    return c, r
def add_rot(av, b, keys, axis='X'):
    """Добавочный поворот кости поверх захвата (в пространстве персонажа): keys [(f, градусы)]."""
    e = empty(f'rot_{b}'); e.rotation_mode = 'XYZ'
    c = bone(av, b).constraints.new('TRANSFORM'); c.target = e; c.map_from = 'ROTATION'; c.map_to = 'ROTATION'
    c.target_space = 'WORLD'; c.owner_space = 'LOCAL'; c.use_motion_extrapolate = True; c.mix_mode_rot = 'AFTER'
    c.from_max_x_rot = c.from_max_y_rot = c.from_max_z_rot = 1; c.to_max_x_rot = c.to_max_y_rot = c.to_max_z_rot = 1
    i = 'XYZ'.index(axis)
    if isinstance(keys, (int, float)): e.rotation_euler[i] = math.radians(keys)
    else: ease(e, 'rotation_euler', [(f, math.radians(v)) for f, v in keys], i)
    return e
def fist(av, side, amt=55, thumb=25):
    for f in '1234':
        for j in ('', '1', '2'): add_rot(av, f'{side} Finger{f}{j}', amt, 'Z')
    for j in ('1', '2'): add_rot(av, f'{side} Finger0{j}', thumb, 'Z')

# ---------- предметы ----------
def prop(uid, height=None, length=None, loc=(0,0,0), rz=0, rot=None, keep=None, drop=None):
    before = set(bpy.data.objects)
    with quiet(): bpy.ops.import_scene.gltf(filepath=D+f'dl/glb/{uid}.glb')
    new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update()
    if drop:
        for o in list(new):
            if o.type == 'MESH' and any(d in o.name for d in drop): new.remove(o); bpy.data.objects.remove(o)
    ms = [o for o in new if o.type == 'MESH' and not o.name.startswith('Icosphere')]
    pts = [o.matrix_world@Vector(c) for o in ms for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    sc = height/(hi.z-lo.z) if height else length/max(hi.x-lo.x, hi.y-lo.y) if length else 1
    hold = empty(uid+'_n'); hold.scale = (sc,)*3; hold.location = -Vector(((lo.x+hi.x)/2, (lo.y+hi.y)/2, lo.z))*sc
    for o in new:
        if o.parent is None: o.parent = hold
    r = empty(uid, loc); hold.parent = r; r.rotation_euler = rot or (0, 0, rz)
    r['size'] = [x*sc for x in (hi-lo)]; return dict(root=r, objs=new, meshes=ms, hold=hold, size=(hi-lo)*sc)
def box(name, size, loc, mat=None, rot=(0,0,0), bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat: o.data.materials.append(mat)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def plane(name, sx, sy, loc, mat=None, rot=(0,0,0), sub=0):
    if sub: bpy.ops.mesh.primitive_grid_add(x_subdivisions=sub, y_subdivisions=int(sub*sy/sx), size=1, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = (sx, sy, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat: o.data.materials.append(mat)
    return o
def cyl(name, r, h, loc, mat=None, rot=(0,0,0), r2=None, seg=32):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; bpy.ops.object.shade_smooth_by_angle()
    if mat: o.data.materials.append(mat)
    return o
def sphere(name, r, loc, mat=None, seg=24, ico=None):
    if ico is not None: bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=ico, radius=r, location=loc)
    else: bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg//2, radius=r, location=loc)
    o = bpy.context.object; o.name = name; bpy.ops.object.shade_smooth()
    if mat: o.data.materials.append(mat)
    return o

# ---------- свет и небо ----------
def light(kind, loc, energy, color=(1,1,1), size=1, target=None, spot=60, blend=.5, rot=None):
    l = bpy.data.lights.new(kind, kind); l.energy = energy; l.color = color
    if kind == 'AREA': l.size = size
    elif kind == 'SUN': l.angle = math.radians(size)
    else: l.shadow_soft_size = size
    if kind == 'SPOT': l.spot_size = math.radians(spot); l.spot_blend = blend
    o = link(bpy.data.objects.new(kind, l)); o.location = loc
    if target is not None: o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if rot: o.rotation_euler = rot
    return o
def world(color=(.05,.06,.08), strength=1.0, hdri=None, rz=0, cam_strength=None, tint=None):
    w = bpy.data.worlds.new('w'); S().world = w; w.use_nodes = True; n = w.node_tree; bg = n.nodes['Background']
    bg.inputs[1].default_value = strength
    if hdri:
        f = D+f'dl/hdr/{hdri}.exr'
        if not os.path.exists(f):
            import csv
            for s in ('train', 'validation', 'test'):
                for r in csv.DictReader(open(D+f'dl/hdri_{s}.csv')):
                    if r['id'] == hdri: subprocess.run(['curl', '-sL', '--retry', '3', '-f', '-o', f, 'https://huggingface.co/datasets/leodriesch/open-hdri-1k/resolve/main/'+r['file_path']])
        e = n.nodes.new('ShaderNodeTexEnvironment'); e.image = img(f); tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping')
        mp.inputs['Rotation'].default_value = (0, 0, rz); n.links.new(tc.outputs['Generated'], mp.inputs[0]); n.links.new(mp.outputs[0], e.inputs[0]); out = e.outputs[0]
        if tint:
            mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; n.links.new(out, mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); out = mx.outputs[2]
        n.links.new(out, bg.inputs[0])
        if cam_strength is not None:
            b2 = n.nodes.new('ShaderNodeBackground'); n.links.new(out, b2.inputs[0]); b2.inputs[1].default_value = cam_strength
            lp = n.nodes.new('ShaderNodeLightPath'); mx = n.nodes.new('ShaderNodeMixShader')
            n.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); n.links.new(bg.outputs[0], mx.inputs[1]); n.links.new(b2.outputs[0], mx.inputs[2]); n.links.new(mx.outputs[0], n.nodes['World Output'].inputs[0])
    else: bg.inputs[0].default_value = (*color, 1)
def haze(name, size, loc, density=.02, color=(1,1,1), aniso=.4, rot=(0,0,0)):
    """Объёмный воздух — настоящие лучи (дорого, только где нужно)."""
    o = box(name, size, loc, rot=rot); m = bpy.data.materials.new('haze'); m.use_nodes = True; n = m.node_tree; n.nodes.clear()
    v = n.nodes.new('ShaderNodeVolumeScatter'); v.inputs['Density'].default_value = density; v.inputs['Color'].default_value = (*color, 1); v.inputs['Anisotropy'].default_value = aniso
    out = n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(v.outputs[0], out.inputs['Volume']); o.data.materials.append(m); return o
def shaft(p0, p1, r0, r1, color=(1,.85,.6), strength=.5, seg=4, rotz=math.pi/4):
    """Дешёвый луч света: усечённая пирамида с мягкими краями (светящаяся дымка)."""
    p0, p1 = Vector(p0), Vector(p1); d = p1-p0
    o = cyl('shaft', r0, d.length, (p0+p1)/2, r2=r1, seg=48); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    m = bpy.data.materials.new('shaft'); m.use_nodes = True; n = m.node_tree; n.nodes.clear()
    lw = n.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; inv = n.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; n.links.new(lw.outputs['Facing'], inv.inputs[1])
    pw = n.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 3.0; n.links.new(inv.outputs[0], pw.inputs[0])
    tc = n.nodes.new('ShaderNodeTexCoord'); sx = n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(tc.outputs['Generated'], sx.inputs[0])
    fz = n.nodes.new('ShaderNodeMapRange'); fz.inputs[3].default_value = 1; fz.inputs[4].default_value = .25; n.links.new(sx.outputs[2], fz.inputs[0])
    nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.5; n.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    m1 = n.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; n.links.new(pw.outputs[0], m1.inputs[0]); n.links.new(fz.outputs[0], m1.inputs[1])
    m2 = n.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; n.links.new(m1.outputs[0], m2.inputs[0]); n.links.new(nz.outputs[0], m2.inputs[1])
    m3 = n.nodes.new('ShaderNodeMath'); m3.operation = 'MULTIPLY'; m3.inputs[1].default_value = strength; n.links.new(m2.outputs[0], m3.inputs[0])
    em = n.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*color, 1); n.links.new(m3.outputs[0], em.inputs[1])
    tr = n.nodes.new('ShaderNodeBsdfTransparent'); ad = n.nodes.new('ShaderNodeAddShader'); n.links.new(em.outputs[0], ad.inputs[0]); n.links.new(tr.outputs[0], ad.inputs[1])
    out = n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(ad.outputs[0], out.inputs[0]); o.data.materials.append(m)
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = False; return o

# ---------- камера ----------
def camera(keys, lens=35, fstop=2.8, shake=0.0, focus=None, interp='BEZIER', seed=0):
    """keys: [(кадр, позиция, точка взгляда[, линза])]; focus — объект/точка резкости."""
    c = bpy.data.cameras.new('cam'); o = link(bpy.data.objects.new('cam', c)); S().camera = o; c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = lens
    c.clip_start = .01; c.clip_end = 5000
    n0, n1 = keys[0][0], keys[-1][0]; o.rotation_mode = 'QUATERNION'; pq = None
    def at(f):
        ks = keys
        if f <= ks[0][0]: return Vector(ks[0][1]), Vector(ks[0][2]), (ks[0][3] if len(ks[0]) > 3 else lens)
        for a, b in zip(ks, ks[1:]):
            if f <= b[0]:
                t = (f-a[0])/(b[0]-a[0]); t = t if interp == 'LINEAR' else smooth(t)
                return Vector(a[1]).lerp(Vector(b[1]), t), Vector(a[2]).lerp(Vector(b[2]), t), lerp(a[3] if len(a) > 3 else lens, b[3] if len(b) > 3 else lens, t)
        return Vector(ks[-1][1]), Vector(ks[-1][2]), (ks[-1][3] if len(ks[-1]) > 3 else lens)
    c.dof.use_dof = fstop is not None
    if fstop: c.dof.aperture_fstop = fstop
    fo = None
    if isinstance(focus, bpy.types.Object): c.dof.focus_object = focus
    for f in range(int(n0)-1, int(n1)+2):
        p, l, le = at(f)
        if shake:
            k = lambda i: noise.noise(Vector((f*.09, i*7.3+seed, 0))); p = p+Vector((k(1), k(2), k(3)))*shake; l = l+Vector((k(4), k(5), k(6)))*shake*.8
        q = (l-p).to_track_quat('-Z', 'Y')
        if pq and pq.dot(q) < 0: q.negate()
        pq = q; o.location = p; o.rotation_quaternion = q; c.lens = le
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f); c.keyframe_insert('lens', frame=f)
        if focus is None or not isinstance(focus, bpy.types.Object):
            c.dof.focus_distance = ((Vector(focus) if focus is not None else l)-p).length; c.dof.keyframe_insert('focus_distance', frame=f)
    return o

# ---------- пыль ----------
def dust(n, center, spread, size=(.0004,.0014), color=(1,.72,.38), estr=1.3, frames=(1,100), drift=(0,0,.02), swirl=.05, seed=1, burst=None, floor=True):
    """Пылинки в луче: точки с общей сеткой; burst=(кадр, точка, сила) — взмах веника подбрасывает их."""
    rnd = random.Random(seed); m = _cache.get(('dust', color, estr)) or bsdf_mat('dust', color, .9, emit=color, estr=estr); _cache[('dust', color, estr)] = m
    base = []
    for lv in range(4):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=lerp(size[0], size[1], (lv/3)**2)); b = bpy.context.object; b.data.materials.append(m); base.append(b.data); bpy.data.objects.remove(b)
    res = []
    f0, f1 = frames; step = 2
    for i in range(n):
        o = link(bpy.data.objects.new('mote', base[rnd.choice((0,0,1,1,2,3))])); o.visible_shadow = False; o.visible_diffuse = False
        p = Vector([center[k]+rnd.uniform(-1,1)*spread[k] for k in range(3)]); v = Vector((0,0,0)); ph = rnd.uniform(0, 99)
        lag = rnd.uniform(.55, 1.45)
        for f in range(f0, f1+1, step):
            if burst and f >= burst[0]:
                t = (f-burst[0])/FPS; d = p-Vector(burst[1]) if t < .01 else None
                if d is not None: v = (d.normalized()*.5+Vector((rnd.uniform(-.6,.6), rnd.uniform(-.6,.6), rnd.uniform(.5,1.6))))*burst[2]*lag
            nv = Vector([noise.noise(p*3+Vector((ph*.01, f*.012, k*9))) for k in range(3)])*swirl+Vector(drift)
            v = v*.86+nv*.14 if v.length > .02 else nv
            p = p+v*step/FPS
            if floor and p.z < .003: p.z = .003; v.z = abs(v.z)*.2
            o.location = p if not burst or f >= burst[0] else (p.x, p.y, -.05); o.keyframe_insert('location', frame=f)
        res.append(o)
    return res

# ---------- рендер ----------
def render(name, f0, f1, step=1, frames=None, res=None, spp=None):
    s = S(); os.makedirs(D+f'fr/{name}', exist_ok=True)
    if res: s.render.resolution_x, s.render.resolution_y = res
    if spp: s.cycles.samples = spp
    s.cycles.use_light_tree = sum(o.type == 'LIGHT' for o in s.objects) > 4   # мало ламп — дерево только тормозит (−20 % времени)
    for f in (frames or range(f0, f1+1, step)):
        p = D+f'fr/{name}/{f:04d}.jpg'
        if os.path.exists(p) and not frames: continue
        s.frame_set(f); s.render.filepath = p
        with quiet(): bpy.ops.render.render(write_still=True)
