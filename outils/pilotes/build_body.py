# (exécuté par build_pilot.py) cheveux, coiffes, corps, vêtements et accessoires du pilote
# ------------------------------------------------------------------------------------------
def loft(name, m, parent, secs, segs=28, cap0=True, cap1=True, sub=1, loc=(0, 0, 0), uvs=1.0, axis='Z'):
    """surface lissée passant par des sections elliptiques : (h, rayon latéral, rayon avant/arrière, décalage avant, [aplat])"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); rings = []
    for (h, ry, rx, ox, *e) in secs:
        sq = e[0] if e else 2.0; row = []
        for i in range(segs):
            a = i / segs * 2 * math.pi; ca, sa = math.cos(a), math.sin(a)
            fx = math.copysign(abs(ca) ** (2 / sq), ca); fy = math.copysign(abs(sa) ** (2 / sq), sa)
            row.append(bm.verts.new((ox + fx * rx, fy * ry, h) if axis == 'Z' else (h, fy * ry, ox + fx * rx)))
        rings.append(row)
    n = len(rings)
    for r in range(n - 1):
        for i in range(segs):
            f = bm.faces.new((rings[r][i], rings[r][(i + 1) % segs], rings[r + 1][(i + 1) % segs], rings[r + 1][i]))
            for l, (uu, vv) in zip(f.loops, ((i, r), (i + 1, r), (i + 1, r + 1), (i, r + 1))): l[uvl].uv = (uu / segs * uvs, vv / (n - 1))
    if cap0: f = bm.faces.new(list(reversed(rings[0])));  [l.__setitem__(uvl, l[uvl]) for l in f.loops]
    if cap1: bm.faces.new(rings[-1])
    if cap0 or cap1: pass
    o = obj_from(bm, name, m, parent); o.location = loc
    if sub: subsurf(o, sub)
    return o
def tex_fabric(name, base, dark, seams=(), w=256, weave=True, stripes=None):
    col = np.array(hexrgb(base)[:3]) * 255; dk = np.array(hexrgb(dark)[:3]) * 255
    im = np.ones((w, w, 3)) * col; yy, xx = np.mgrid[0:w, 0:w]
    if weave: im += (((xx + yy) % 3 == 0) * -10 + ((xx - yy) % 4 == 0) * 6)[..., None]
    im += rng.normal(0, 4, (w, w, 1))
    for (orient, pos, wd) in seams:  # coutures : ligne plus sombre + points
        if orient == 'v': m = (abs(xx - pos * w) < wd)
        else: m = (abs(yy - pos * w) < wd)
        im[m] = im[m] * 0.75 + dk * 0.25
    if stripes: im[(yy % stripes[0]) < stripes[1]] = im[(yy % stripes[0]) < stripes[1]] * 0.9
    p = f'/tmp/tex_{PID}_{name}.png'; Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(p); return p

HC = Vector((cx, 0, cz))
def hdir(d):  # point du crâne (repère crâne) dans la direction d
    d = d.normalized(); return Vector((cx + d.x * hx, d.y * hw, cz + d.z * hz)) + head_off
def hnorm(d):
    d = d.normalized(); n = Vector((d.x / hx, d.y / hw, d.z / hz)); return n.normalized()
def tangent(v, n):
    t = v - n * v.dot(n); return t.normalized() if t.length > 1e-5 else n.orthogonal().normalized()

# ---- couleurs prélevées sur le portrait (cheveux, haut) si la fiche ne les donne pas
def sample(region_pts, r):
    m = np.zeros(big.shape[:2], np.uint8)
    for p in region_pts: cv2.circle(m, (int(p[0] * S4), int(p[1] * S4)), int(r * S4), 255, -1)
    px = big[m > 0].astype(float); px = px[(px.sum(1) < 690)]  # sans le fond blanc
    sk = np.array(skin); px = px[np.linalg.norm(px - sk, axis=1) > 45] if len(px) > 50 else px
    if len(px) < 20: return None
    return '#%02x%02x%02x' % tuple(int(x) for x in np.median(px, 0))
fh = np.linalg.norm(P[10, :2] - P[152, :2])
up = (P[10, :2] - P[152, :2]) / fh
HAIRC = LOOK.get('hair', {}).get('color') or sample([P[10, :2] + up * fh * 0.22, P[10, :2] + up * fh * 0.12 + (P[338, :2] - P[10, :2]) * 1.5, P[10, :2] + up * fh * 0.12 + (P[109, :2] - P[10, :2]) * 1.5], fh * 0.06) or '#4a3020'
print('couleur cheveux', HAIRC)

def curves_to_mesh(strands, taper=((0, 0.85), (0.5, 1.0), (1, 0.55))):
    cu = bpy.data.curves.new('meches', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 3; cu.resolution_u = 6
    tp = bpy.data.curves.new('taper', 'CURVE'); tp.dimensions = '2D'; sp_ = tp.splines.new('BEZIER'); sp_.bezier_points.add(len(taper) - 1)
    for i, (x, y) in enumerate(taper): sp_.bezier_points[i].co = (x, y, 0); sp_.bezier_points[i].handle_left_type = sp_.bezier_points[i].handle_right_type = 'AUTO'
    tpo = bpy.data.objects.new('taper', tp); scn.collection.objects.link(tpo); cu.taper_object = tpo; cu.taper_radius_mode = 'MULTIPLY'
    for pts, th in strands:
        s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
        for j, q in enumerate(pts): s.points[j].co = (q.x, q.y, q.z, 1); s.points[j].radius = th
    o = bpy.data.objects.new('cheveux', cu); scn.collection.objects.link(o)
    for ob in bpy.context.selected_objects: ob.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.view_layer.objects.active
    bpy.data.objects.remove(tpo); return o

def cap_shell(ok, lift=0.035, thick=0.02, vol=1.0, extra=None):
    cap = bmesh.new(); bmesh.ops.create_uvsphere(cap, u_segments=64, v_segments=40, radius=1)
    for f in list(cap.faces):
        if not ok(f.calc_center_median()): cap.faces.remove(f)
    for v in list(cap.verts):
        if not v.link_faces: cap.verts.remove(v)
    for v in cap.verts:
        d = v.co.copy(); b = 1 + lift + (vol - 1) * 0.6 * max(0, d.z); p = hdir(d); c = HC + head_off; v.co = c + (p - c) * b
        if extra: v.co = extra(d, v.co)
    o = obj_from(cap, 'calotte'); sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = thick; apply_mods(o); return o

def finish_hair(objs, color, voxel=0.0045, tris=6000, smooth=(0.5, 2), rough=0.5, name='cheveux'):
    for ob in bpy.context.selected_objects: ob.select_set(False)
    o = objs[0]
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active = o
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    rm = o.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel; rm.adaptivity = 0.0
    sm = o.modifiers.new('sm', 'SMOOTH'); sm.factor = smooth[0]; sm.iterations = smooth[1]
    apply_mods(o); n0 = len(o.data.polygons)
    dc = o.modifiers.new('dc', 'DECIMATE'); dc.ratio = min(1.0, tris / max(1, 2 * n0)); apply_mods(o); print(name, n0, '→', len(o.data.polygons))
    for p in o.data.polygons: p.use_smooth = True
    o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    bpy.ops.object.mode_set(mode='VERTEX_PAINT'); bpy.ops.paint.vertex_color_dirt(blur_strength=0.6, blur_iterations=2, clean_angle=3.0, dirt_angle=0.0, dirt_only=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.name = name; o.data.materials.clear(); cl = np.array(hexrgb(color)[:3]) * 255 * 1.3 + 8; o.data.materials.append(mat(name + '_' + color, '#%02x%02x%02x' % tuple(int(min(255, x)) for x in cl), rough, vcol=True)); o.parent = crane
    return o

def surf_walk(d0, flow_fn, steps, step, lift_fn, stop=None):
    """mèche qui suit la surface du crâne : renvoie les points et la dernière direction"""
    pts, d = [], d0.normalized()
    for j in range(steps):
        if stop and j > 1 and stop(d): break
        n = hnorm(d); p = hdir(d); c = HC + head_off; pts.append(c + (p - c) * (1 + lift_fn(j / max(1, steps - 1))))
        f = tangent(flow_fn(d), n); d = (d + f * step).normalized()
    return pts, d

def fib(n):
    for i in range(n):
        z = 1 - (i + 0.5) / n * 2; r = math.sqrt(max(0, 1 - z * z)); th = i * 2.39996; yield Vector((math.cos(th) * r, math.sin(th) * r, z))

Hh = LOOK.get('hair', {}); style = Hh.get('style', 'court'); line = Hh.get('line', 0.62); vol = Hh.get('vol', 1.05)
def default_ok(d, nape=None, ears=True):
    if d.z < (Hh.get('nape', -0.55) if nape is None else nape): return False
    if d.x > 0.1 and d.z < line and abs(d.y) < 0.82: return False
    if ears and abs(d.y) > 0.6 and d.z < 0.05 and d.x > -0.45: return False
    return True

def hair_boucles():
    st = []
    starts = [d for d in fib(Hh.get('n', 300) * 3) if default_ok(d)]; rng.shuffle(starts)
    for d in starts[:Hh.get('n', 300)]:
        p0 = hdir(d); nrm = hnorm(d); flow = (nrm - Vector((0, 0, 1)) * 0.6).normalized() if d.z < 0.85 else nrm
        sz = Hh.get('size', 1.0); L = rng.uniform(0.045, 0.085) * sz; turns = rng.uniform(1.0, 1.8); rad = rng.uniform(0.012, 0.02) * sz; thick = rng.uniform(0.016, 0.023) * sz
        lift = rng.uniform(0.0, 0.03) * sz + (vol - 1) * 0.5 * max(0.0, d.z) * rng.uniform(0.6, 1.2)
        ft = tangent(flow, nrm); side = nrm.cross(ft).normalized(); pts = []
        for j in range(12):
            t = j / 11; a = t * turns * 2 * math.pi
            pts.append(p0 + nrm * (lift + 0.006) + ft * (t * L) + side * math.cos(a) * rad + nrm * (math.sin(a) * rad * 0.8 - t * 0.012))
        st.append((pts, thick))
    return finish_hair([curves_to_mesh(st), cap_shell(default_ok, 0.03, 0.02, vol)], HAIRC, voxel=Hh.get('voxel', 0.0045))

def hair_court():
    crown = Vector((-0.35, Hh.get('part', 0.0), 1)).normalized(); sweep = Hh.get('sweep', 0.4); st = []
    starts = [d for d in fib(Hh.get('n', 420) * 3) if default_ok(d)]; rng.shuffle(starts)
    for d in starts[:Hh.get('n', 420)]:
        def flow(q):
            f = (q - crown); f = f if f.length > 1e-3 else Vector((1, 0, 0))
            if q.x > 0.2: f = f + Vector((0, sweep, 0))  # frange balayée sur le côté
            return f
        L = Hh.get('len', 0.07) * rng.uniform(0.7, 1.15); steps = 9
        stop = lambda q: (q.x > 0.05 and q.z < line + 0.02 and abs(q.y) < 0.86) or (q.z < 0.12 and q.x > -0.55) or q.z < -0.45
        pts, _ = surf_walk(d, flow, steps, L / steps / max(hx, 0.15), lambda t: Hh.get('lift', 0.022) * (1 - 0.5 * t) + 0.012 + (vol - 1) * 0.5 * max(0, d.z), stop)
        if len(pts) < 3: continue
        st.append((pts, rng.uniform(0.014, 0.02) * Hh.get('thick', 1.0)))
    return finish_hair([curves_to_mesh(st, ((0, 0.9), (0.6, 0.9), (1, 0.35))), cap_shell(default_ok, 0.03, 0.02, vol)], HAIRC, voxel=0.0042, smooth=(0.5, 2))

def hair_ras():
    st = []
    for d in fib(Hh.get('n', 600)):
        if not default_ok(d): continue
        p0 = hdir(d); nrm = hnorm(d); c = HC + head_off
        q = c + (p0 - c) * (1.03 + rng.uniform(0, 0.015)); st.append(([q, q + nrm * 0.008 + nrm.orthogonal() * 0.004], rng.uniform(0.008, 0.011)))
    return finish_hair([curves_to_mesh(st, ((0, 1), (1, 1))), cap_shell(default_ok, Hh.get('lift', 0.022), 0.015, 1.0)], HAIRC, voxel=0.0035, smooth=(0.4, 1), tris=5000)

def hair_long():
    st = []; z_end = Hh.get('end', -0.3); wave = Hh.get('wave', 0.015); part = Hh.get('part', 0.0)
    ok = lambda d: default_ok(d, nape=-0.4, ears=False) and not (d.x > 0.05 and d.z < line and abs(d.y) < 0.9)
    starts = [d for d in fib(Hh.get('n', 320) * 3) if ok(d)]; rng.shuffle(starts)
    for d in starts[:Hh.get('n', 320)]:
        sd = 1 if d.y - part > 0 else -1
        def flow(q): return Vector((-0.35 - max(0, q.x) * 0.6, sd * (0.9 if q.x > -0.2 else 0.25), -1.0))
        pts, de = surf_walk(d, flow, 10, 0.12, lambda t: 0.035 + 0.02 * t + (vol - 1) * 0.4 * max(0, d.z))
        # chute libre : la mèche descend en restant à l'extérieur du visage et des épaules, avec des ondulations
        p = pts[-1]; c = HC + head_off; out = Vector((p.x - c.x, p.y - c.y, 0)); out = out.normalized() if out.length > 1e-3 else Vector((-1, 0, 0))
        if out.x > 0.2: out = Vector((0.2, out.y, 0)).normalized()
        zend = c.z + z_end * Hh.get('lenK', 1.0) * rng.uniform(0.85, 1.1) - (0.05 if out.x < -0.3 else 0)
        n2 = 10; ph = rng.uniform(0, 6)
        for j in range(1, n2 + 1):
            t = j / n2; z = p.z + (zend - p.z) * t; w = math.sin(t * Hh.get('waves', 2.5) * math.pi + ph) * wave * (0.3 + t)
            pts.append(Vector((p.x, p.y, z)) + out * (0.012 * t + w) + out.cross(Vector((0, 0, 1))) * w * 0.5)
        st.append((pts, rng.uniform(0.02, 0.028) * Hh.get('thick', 1.0)))
    return finish_hair([curves_to_mesh(st, ((0, 0.8), (0.3, 1.0), (0.85, 0.9), (1, 0.35))), cap_shell(ok, 0.035, 0.02, vol)], HAIRC, voxel=0.0055, tris=7000)

def hair_chignon():
    st = []; bunD = Vector((-0.75, 0, 0.62)).normalized(); bun = HC + head_off + (hdir(bunD) - HC - head_off) * 1.18
    starts = [d for d in fib(Hh.get('n', 220) * 3) if default_ok(d)]; rng.shuffle(starts)
    for d in starts[:Hh.get('n', 220)]:
        pts, _ = surf_walk(d, lambda q: bunD - q, 9, 0.11, lambda t: 0.03); st.append((pts, rng.uniform(0.014, 0.019)))
    for i in range(40):  # chignon en boucles
        a = rng.uniform(0, 6.3); b = rng.uniform(-1, 1); r0 = 0.055; p0 = bun + Vector((math.cos(a) * math.sqrt(1 - b * b), math.sin(a) * math.sqrt(1 - b * b), b)) * r0 * 0.6
        ax = Vector((rng.normal(), rng.normal(), rng.normal())).normalized(); s1 = ax.orthogonal().normalized(); s2 = ax.cross(s1)
        st.append(([p0 + s1 * math.cos(t * 4) * 0.025 + s2 * math.sin(t * 4) * 0.025 + ax * t * 0.02 for t in np.linspace(0, 1.4, 10)], 0.017))
    for sd in (1, -1):  # mèches libres qui encadrent le visage
        for k in range(Hh.get('loose', 2)):
            d = Vector((0.35, sd * (0.78 + 0.06 * k), 0.45)).normalized(); p = hdir(d) + hnorm(d) * 0.02; pts = []
            for j in range(14):
                t = j / 13; pts.append(p + Vector((0.01 * t, sd * (0.015 + 0.02 * math.sin(t * 9)), -0.26 * t)))
            st.append((pts, 0.012))
    return finish_hair([curves_to_mesh(st), cap_shell(default_ok, 0.025, 0.018, 1.0)], HAIRC, voxel=0.0042)

HAIRFN = {'boucles': hair_boucles, 'court': hair_court, 'ras': hair_ras, 'long': hair_long, 'chignon': hair_chignon}
HAIR = None
if not os.environ.get('NOHAIR') and style in HAIRFN: HAIR = HAIRFN[style]()

# ---- coiffes
HAT = LOOK.get('hat')
if HAT == 'casque':  # casque de moto/vélo avec visière relevée
    Mh = mat('casque', LOOK.get('hatColor', '#dfe4ea'), 0.25, 0.1); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1)
    for f in list(bm.faces):
        c_ = f.calc_center_median()
        if c_.z < -0.15 or (c_.x > 0.25 and c_.z < 0.42): bm.faces.remove(f)
    for v in list(bm.verts):
        if not v.link_faces: bm.verts.remove(v)
    for v in bm.verts: d = v.co.copy(); c = HC + head_off; v.co = c + (hdir(d) - c) * 1.16
    o = obj_from(bm, 'casque', Mh, crane); sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.014; subsurf(o, 1)
    for sd in (1, -1): prim('cube', 'bande', mat('bandeC', LOOK.get('hatStripe', '#c1272d'), 0.4), crane, (cx - 0.02 + head_off.x, 0, cz + hz * 1.13 + head_off.z), (0.18, 0.025, 0.012), (0, -0.25, 0), sub=1)
    if False: vis = prim('sphere', 'visiere', mat('visiere', '#9fb7c9', 0.05, 0.3), crane, (cx + hx * 0.62 + head_off.x, 0, cz + hz * 0.88 + head_off.z), (0.045, hw * 0.85, 0.012), (0, -0.9, 0), sub=1)
elif HAT == 'beret':
    Mb = mat('beret', LOOK.get('hatColor', '#1d2333'), 0.85)
    o = prim('sphere', 'beret', Mb, crane, (cx - 0.01 + head_off.x, 0.01, cz + hz * 0.82 + head_off.z), (hx * 1.2, hw * 1.22, 0.06), (0.06, -0.12, 0), sub=1, u=32, v=16)
    prim('cyl', 'queue', Mb, crane, (cx - 0.01 + head_off.x, 0.01, cz + hz * 0.82 + head_off.z + 0.065), (0.006, 0.006, 0.02), u=8)
if LOOK.get('sunglassesOnHead'):
    Ms_ = mat('solaires', '#1a1a1a', 0.15, 0.5)
    for sd in (1, -1): prim('sphere', 'verre_sol', Ms_, crane, (cx + hx * 0.45 + head_off.x, sd * 0.055, cz + hz * 0.93 + head_off.z), (0.012, 0.045, 0.032), (0, -0.9, 0), sub=1)

def strap(name, m, a, b, w=0.012, parent=None):
    mid = (a + b) / 2; dv = b - a; o = prim('cube', name, m, parent or torse, mid, (0.004, w, dv.length / 2), sub=0)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(dv.normalized()); return o
# ---- corps : textures et matières
T = LOOK.get('top', {'kind': 'tshirt', 'color': '#888888'}); KIND = T['kind']
FEM = LOOK.get('fem', False); SW = 0.93 if FEM else 1.0
TOPC = T.get('color') or '#888888'; TOPD = T.get('dark') or '#%02x%02x%02x' % tuple(int(x * 0.78) for x in np.array(hexrgb(TOPC)[:3]) * 255)
INNER = T.get('inner', TOPC)
def tex_pattern(name, base, kind, c2=None, w=256):
    col = np.array(hexrgb(base)[:3]) * 255; im = np.ones((w, w, 3)) * col; yy, xx = np.mgrid[0:w, 0:w]
    im += (((xx + yy) % 3 == 0) * -8 + ((xx - yy) % 4 == 0) * 5)[..., None] + rng.normal(0, 4, (w, w, 1))
    if kind == 'rayuresV':
        c2v = np.array(hexrgb(c2 or '#ffffff')[:3]) * 255; m = (xx % 12) < 4; im[m] = c2v; m2 = (xx % 12) == 6; im[m2] = im[m2] * 0.85
    if kind == 'rayures':
        c2v = np.array(hexrgb(c2 or '#ffffff')[:3]) * 255; m = (yy % 32) < 10; im[m] = c2v
    elif kind == 'tricot':
        im += (np.sin(xx * 0.8) * 10)[..., None]; im += ((yy % 6 < 1) * -10)[..., None]
        if c2: c2v = np.array(hexrgb(c2)[:3]) * 255; m = ((yy % 64) > 40) & ((yy % 64) < 52); im[m] = c2v
    elif kind == 'fleurs':
        c2v = np.array(hexrgb(c2 or '#ffffff')[:3]) * 255
        for i in range(70):
            x0, y0 = rng.integers(0, w, 2); r = rng.integers(4, 9)
            for k in range(5):
                a = k / 5 * 2 * math.pi; cv2.circle(im, (int(x0 + math.cos(a) * r), int(y0 + math.sin(a) * r)), max(2, r // 2), tuple(float(x) for x in c2v), -1)
    elif kind == 'dentelle':
        for i in range(0, w, 16):
            for j in range(0, w, 16): cv2.circle(im, (i + 8 * ((j // 16) % 2), j), 4, tuple(float(x) * 0.88 for x in col), 1)
    elif kind == 'eponge':
        im += rng.normal(0, 10, (w, w, 1))
    p = f'/tmp/tex_{PID}_{name}.png'; Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(p); return p
M_TOP = mat('haut', '#ffffff', 0.85, tex=tex_pattern('haut', TOPC, T.get('pattern', 'uni'), T.get('c2')))
M_TOPD = mat('hautD', TOPD, 0.8)
M_IN = mat('dessous', '#ffffff', 0.85, tex=tex_pattern('dessous', INNER, T.get('innerPattern', 'uni'), T.get('innerC2'))) if INNER != TOPC or T.get('innerPattern') else M_TOP
PANTS = LOOK.get('pants', '#2d3954')
M_PANTS = mat('pantalon', '#ffffff', 0.9, tex=tex_fabric('pantalon', PANTS, '#000000', seams=[('v', 0.25, 1.5), ('v', 0.75, 1.5)]))
M_SHOE = M_SKIN if LOOK.get('barefoot') else mat('chaussure', LOOK.get('shoes', '#3a2a20'), 0.45); M_SOLE = M_SKIN if LOOK.get('barefoot') else mat('semelle', LOOK.get('sole', '#efe6da'), 0.7); M_BTN = mat('bouton', '#f3efe6', 0.3)
M_BELT = mat('ceinture', '#3a2a20', 0.45); M_BUCK = mat('boucle', '#c9c3b5', 0.25, 0.8)

# ---- cou et torse
loft('cou', M_SKIN, torse, [(TH - 0.06, 0.05, 0.048, 0.0), (TH + 0.02, 0.046, 0.045, 0.004), (TH + 0.06, 0.047, 0.046, 0.006)], segs=16, cap0=False, cap1=False)
TS0 = [(0.0, 0.168, 0.118, 0.0), (0.05, 0.17, 0.12, 0.0), (0.16, 0.162 * (0.92 if FEM else 1), 0.115, 0.004), (0.28, 0.178 * SW, 0.125, 0.008 + (0.01 if FEM else 0)), (0.37, 0.192 * SW, 0.128, 0.006), (0.43, 0.19 * SW, 0.118, 0.0, 2.4), (0.475, 0.15 * SW, 0.1, 0.0), (0.5, 0.08, 0.07, 0.002), (0.505, 0.05, 0.05, 0.004)]
TS = [(h * TH / 0.5, ry, rx, ox, *e) for (h, ry, rx, ox, *e) in TS0]
def front_x(h, grow=0.0): return float(np.interp(h, [s_[0] for s_ in TS], [s_[2] + s_[3] for s_ in TS])) + grow
loft('torse_m', M_IN if KIND in ('veste', 'peignoir', 'marin') else M_TOP, torse, TS, segs=32, uvs=2.0)
SH_Y = 0.2 * SW * (0.82 if LOOK.get('bebe') else 1.0)

def open_coat(mat_, grow=1.09, length=0.0, vopen=0.055, vtop=0.1, name='veste'):
    """veste ouverte : coque un peu plus grande que le torse, échancrure en V devant, revers"""
    secs = [(h, ry * grow, rx * grow, ox, *e) for (h, ry, rx, ox, *e) in TS[:-2]]
    if length: secs = [(-length, secs[0][1] * 1.04, secs[0][2] * 1.04, 0.0)] + secs
    # sections intermédiaires : l'échancrure suit une ligne nette au lieu de marches d'escalier
    H_ = [s_[0] for s_ in secs]; fine = []
    for h in np.linspace(H_[0], H_[-1], 30):
        fine.append((float(h), float(np.interp(h, H_, [s_[1] for s_ in secs])), float(np.interp(h, H_, [s_[2] for s_ in secs])), float(np.interp(h, H_, [s_[3] for s_ in secs])), float(np.interp(h, H_, [(s_[4] if len(s_) > 4 else 2.0) for s_ in secs]))))
    # coque ouverte devant : chaque section va de l'angle d'ouverture à son symétrique (bord net)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); rings = []; top = fine[-1][0]; NS = 48
    for (h, ry, rx, ox, sq) in fine:
        wv = vopen + (vtop - vopen) * max(0.0, (h - TH * 0.1) / (top - TH * 0.1)); a0 = math.asin(min(0.95, wv / ry)) if h > -0.5 else 0.0
        row = []
        for i in range(NS + 1):
            a = a0 + (2 * math.pi - 2 * a0) * i / NS; ca, sa = math.cos(a), math.sin(a)
            fx = math.copysign(abs(ca) ** (2 / sq), ca); fy = math.copysign(abs(sa) ** (2 / sq), sa); row.append(bm.verts.new((ox + fx * rx, fy * ry, h)))
        rings.append(row)
    for r in range(len(rings) - 1):
        for i in range(NS):
            f = bm.faces.new((rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i]))
            for l, (uu, vv) in zip(f.loops, ((i, r), (i + 1, r), (i + 1, r + 1), (i, r + 1))): l[uvl].uv = (uu / NS * 2, vv / len(rings))
    o = obj_from(bm, name, mat_, torse); sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.012; subsurf(o, 1)
    for sd in (1, -1):  # revers
        bm = bmesh.new(); A = bm.verts.new((front_x(TH * 0.92) + 0.01, sd * 0.06, TH * 0.95)); B = bm.verts.new((front_x(TH * 0.6) + 0.02, sd * 0.1, TH * 0.62)); Cc = bm.verts.new((front_x(TH * 0.45) + 0.02, sd * 0.05, TH * 0.4)); bm.faces.new((A, B, Cc) if sd > 0 else (A, Cc, B))
        r = obj_from(bm, 'revers', mat_, torse); s2 = r.modifiers.new('s', 'SOLIDIFY'); s2.thickness = 0.01; subsurf(r, 1)
    return o

if KIND == 'chemise':
    loft('col', M_TOPD, torse, [(TH - 0.005, 0.068, 0.064, 0.0), (TH + 0.035, 0.058, 0.056, -0.004)], segs=24, cap0=False, cap1=False)
    for sd in (1, -1):
        bm = bmesh.new(); A = bm.verts.new((0.05, sd * 0.012, TH + 0.018)); B = bm.verts.new((0.06, sd * 0.075, TH + 0.002)); Cc = bm.verts.new((0.105, sd * 0.035, TH - 0.055)); bm.faces.new((A, B, Cc) if sd > 0 else (A, Cc, B))
        o = obj_from(bm, 'pointe_col', M_TOPD, torse); sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.008; subsurf(o, 1)
    for j in range(4): prim('cyl', 'bouton', M_BTN, torse, (front_x(TH * (0.12 + j * 0.2)) + 0.002, 0, TH * (0.12 + j * 0.2)), (0.009, 0.009, 0.005), (0, math.pi / 2, 0), u=12)
    if T.get('pocket', True): prim('cube', 'poche', M_TOPD, torse, (front_x(TH * 0.64) - 0.016, 0.085, TH * 0.64), (0.008, 0.055, 0.06), (0, 0, 0.5), sub=1)
    prim('torus', 'ourlet', M_TOP, torse, (0.0, 0, 0.012), (1.0, 1.42, 1.0), sub=1, R=0.118, r=0.012, u=32, v=8)
elif KIND in ('tshirt', 'pull', 'sweat', 'robe', 'blouse'):
    prim('torus', 'encolure', M_TOPD if KIND != 'blouse' else M_TOP, torse, (0.006, 0, TH * 0.985), (1.0, 1.15, 0.8), sub=1, R=0.06, r=0.011, u=28, v=8)
    if KIND in ('pull', 'sweat'): prim('torus', 'bas_cote', M_TOPD, torse, (0.0, 0, 0.012), (1.0, 1.42, 1.3), sub=1, R=0.12, r=0.015, u=32, v=8)
    if KIND == 'sweat':  # capuche, cordons, poche kangourou
        prim('torus', 'capuche', M_TOP, torse, (-0.035, 0, TH * 1.0), (1.0, 1.15, 1.6), (0, -0.35, 0), sub=1, R=0.085, r=0.035, u=28, v=10)
        for sd in (1, -1): prim('cyl', 'cordon', mat('cordon', T.get('c2', '#f2f2f2'), 0.6), torse, (front_x(TH * 0.85) + 0.004, sd * 0.03, TH * 0.82), (0.005, 0.005, 0.1), u=8)
        prim('cube', 'poche_k', M_TOPD, torse, (front_x(TH * 0.25) - 0.004, 0, TH * 0.22), (0.02, 0.3, 0.15), sub=1)
    if KIND == 'blouse':
        for j in range(3): prim('cyl', 'bouton', M_BTN, torse, (front_x(TH * (0.55 + j * 0.13)) + 0.002, 0, TH * (0.55 + j * 0.13)), (0.007, 0.007, 0.004), (0, math.pi / 2, 0), u=10)
elif KIND in ('veste', 'peignoir'):
    open_coat(M_TOP, length=T.get('length', 0.0), vopen=T.get('vopen', 0.05), vtop=T.get('vtop', 0.1))
    if T.get('innerKind') == 'chemise' or T.get('tie'):
        loft('col', mat('colIn', INNER, 0.8), torse, [(TH - 0.005, 0.066, 0.062, 0.0), (TH + 0.03, 0.057, 0.055, -0.004)], segs=24, cap0=False, cap1=False)
    if T.get('tie'):
        Mt = mat('cravate', T['tie'], 0.5); loft('cravate', Mt, torse, [(TH * 0.36, 0.004, 0.004, front_x(TH * 0.36) + 0.012), (TH * 0.45, 0.03, 0.006, front_x(TH * 0.45) + 0.012), (TH * 0.88, 0.02, 0.006, front_x(TH * 0.88) + 0.01), (TH * 0.97, 0.018, 0.008, front_x(TH * 0.97) + 0.008)], segs=8, sub=1)
    if KIND == 'veste' and T.get('buttons', True): prim('cyl', 'bouton', mat('boutonV', '#222222', 0.3), torse, (front_x(TH * 0.3) + 0.02, 0.06, TH * 0.3), (0.01, 0.01, 0.005), (0, math.pi / 2, 0), u=12)
    if KIND == 'peignoir': prim('torus', 'ceinture_p', M_TOP, torse, (0.0, 0, TH * 0.18), (1.0, 1.45, 1.0), sub=1, R=0.125, r=0.014, u=32, v=8)
elif KIND == 'marin':  # vareuse : grand col carré à rayures dans le dos, plastron rayé
    Mc = mat('colMarin', '#ffffff', 0.8, tex=tex_pattern('colmarin', TOPC, 'rayures', '#ffffff')); open_coat(M_TOP, vopen=0.04, vtop=0.1)
    o = prim('cube', 'col_marin', Mc, torse, (-0.12, 0, TH * 0.86), (0.01, 0.17, 0.09), (0, 0.25, 0), sub=1)
    for sd in (1, -1): prim('cube', 'col_marin_av', Mc, torse, (front_x(TH * 0.75) + 0.012, sd * 0.065, TH * 0.75), (0.008, 0.04, 0.1), (sd * 0.35, -0.1, 0), sub=1)
if KIND == 'barboteuse':
    for sd in (1, -1):
        strap('bretelle', M_TOP, Vector((front_x(TH * 0.8), sd * 0.075, TH * 0.8)), Vector((0.0, sd * 0.09, TH * 1.0)), 0.026)
        prim('sphere', 'bouton_b', M_TOPD, torse, (front_x(TH * 0.82) + 0.004, sd * 0.075, TH * 0.82), (0.016, 0.016, 0.016), sub=1)
    sun = tex('soleil', 128, 128, lambda g: None) if False else None
    simg = np.zeros((128, 128, 4), np.uint8); cv2.circle(simg, (64, 64), 30, (240, 140, 30, 255), -1)
    for k in range(12):
        a = k / 12 * 2 * math.pi; cv2.line(simg, (int(64 + 34 * math.cos(a)), int(64 + 34 * math.sin(a))), (int(64 + 56 * math.cos(a)), int(64 + 56 * math.sin(a))), (240, 140, 30, 255), 7)
    cv2.circle(simg, (52, 58), 4, (60, 40, 20, 255), -1); cv2.circle(simg, (76, 58), 4, (60, 40, 20, 255), -1); cv2.ellipse(simg, (64, 72), (12, 7), 0, 0, 180, (60, 40, 20, 255), 3)
    Image.fromarray(simg).save(f'/tmp/tex_{PID}_soleil.png'); Msun = mat('soleil', '#ffffff', 0.7, tex=f'/tmp/tex_{PID}_soleil.png'); Msun.blend_method = 'CLIP'
    try: Msun.node_tree.links.new(Msun.node_tree.nodes['Image Texture'].outputs['Alpha'], Msun.node_tree.nodes['Principled BSDF'].inputs['Alpha'])
    except Exception: pass
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.05); uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops: l[uvl].uv = (l.vert.co.x / 0.1 + 0.5, l.vert.co.y / 0.1 + 0.5)
    o = obj_from(bm, 'soleil_m', Msun, torse, smooth=False); o.location = (front_x(TH * 0.45) + 0.006, 0, TH * 0.45); o.rotation_euler = (math.pi / 2, 0, math.pi / 2)
if T.get('colRoule'):
    loft('col_roule', M_TOP, torse, [(TH - 0.01, 0.075, 0.07, 0.0), (TH + 0.05, 0.062, 0.06, 0.003), (TH + 0.075, 0.064, 0.062, 0.003)], segs=24, cap0=False, cap1=False)
if T.get('ourletBlanc'):
    prim('torus', 'ourlet_blanc', mat('ourletB', '#f4f2ee', 0.8), bassin, (0.0, 0, 0.05), (1.0, 1.42, 1.3), sub=1, R=0.122, r=0.016, u=32, v=8)
# robe : jupe sur le bassin
if KIND == 'robe':
    loft('jupe', M_TOP, bassin, [(0.06, 0.17, 0.12, 0.0), (-0.05, 0.2, 0.15, 0.0), (-0.16, 0.24, 0.19, 0.02)], segs=32, cap0=False, cap1=False)

# ---- bassin / pantalon / ceinture
loft('bassin_m', M_PANTS, bassin, [(-0.1, 0.15, 0.105, -0.005), (-0.04, 0.165, 0.115, 0.0), (0.03, 0.168, 0.117, 0.0), (0.07, 0.165, 0.115, 0.0)], segs=28)
if LOOK.get('belt', KIND in ('chemise', 'tshirt')):
    loft('ceinture_m', M_BELT, bassin, [(0.045, 0.172, 0.121, 0.0), (0.075, 0.172, 0.121, 0.0)], segs=28, cap0=False, cap1=False, sub=1)
    prim('cube', 'boucle', M_BUCK, bassin, (0.123, 0, 0.06), (0.012, 0.045, 0.034), sub=1)

# ---- bras
SLV = T.get('sleeves', {'chemise': 'retroussees', 'tshirt': 'courtes', 'robe': 'courtes', 'barboteuse': 'aucune'}.get(KIND, 'longues'))
for side, nm in ((-1, 'R'), (1, 'L')):
    sh = empty('epaule_' + nm, torse, (0, side * SH_Y, TH * 0.84)); prim('sphere', 'epaule_m', M_TOP, sh, (0, 0, 0), (0.07, 0.07, 0.07), sub=1)
    el = empty('coude_' + nm, sh, (0, 0, -0.19))
    if SLV == 'aucune':  # bras nus (barboteuse à bretelles)
        prim('sphere', 'epaule_n', M_SKIN, sh, (0, 0, 0), (0.062, 0.062, 0.062), sub=1)
        loft('bras_m', M_SKIN, sh, [(0.0, 0.056, 0.056, 0), (-0.1, 0.05, 0.051, 0), (-0.19, 0.046, 0.047, 0)], segs=16)
        loft('avant_bras', M_SKIN, el, [(0.02, 0.047, 0.047, 0), (-0.08, 0.044, 0.045, 0.003), (-0.165, 0.038, 0.04, 0)], segs=18)
    elif SLV == 'courtes':
        loft('manche', M_TOP, sh, [(0.0, 0.068, 0.068, 0), (-0.07, 0.064, 0.064, 0.002), (-0.085, 0.066, 0.066, 0)], segs=20, cap0=False)
        loft('bras_m', M_SKIN, sh, [(-0.05, 0.05, 0.05, 0), (-0.19, 0.044, 0.045, 0)], segs=16)
        loft('avant_bras', M_SKIN, el, [(0.02, 0.045, 0.045, 0), (-0.05, 0.042, 0.044, 0.004), (-0.13, 0.035, 0.039, 0.0), (-0.165, 0.033, 0.035, 0)], segs=18)
    else:
        loft('manche', M_TOP, sh, [(-0.0, 0.066, 0.066, 0), (-0.08, 0.06, 0.061, 0.002), (-0.15, 0.056, 0.057, 0.0), (-0.2, 0.058, 0.058, 0.0)], segs=20, cap0=False)
        if SLV == 'retroussees':
            prim('torus', 'revers', M_TOPD, sh, (0, 0, -0.172), (1, 1, 1.2), sub=1, R=0.054, r=0.02, u=22, v=8)
            loft('avant_bras', M_SKIN, el, [(0.02, 0.046, 0.046, 0), (-0.05, 0.043, 0.045, 0.004), (-0.13, 0.036, 0.04, 0.0), (-0.165, 0.034, 0.036, 0)], segs=18)
        else:
            loft('avant_bras', M_TOP, el, [(0.0, 0.056, 0.056, 0), (-0.09, 0.05, 0.051, 0.003), (-0.145, 0.046, 0.047, 0)], segs=18, cap0=False)
            prim('torus', 'poignet_m', M_TOPD, el, (0, 0, -0.15), (1, 1, 1.4), sub=1, R=0.044, r=0.012, u=20, v=8)
    wr = empty('poignet_' + nm, el, (0, 0, -0.17))
    if LOOK.get('bebe'): sh.scale = (0.66, 0.66, 0.66)
    loft('paume', M_SKIN, wr, [(0.01, 0.03, 0.022, 0), (-0.03, 0.044, 0.026, 0.002), (-0.06, 0.045, 0.022, 0.003, 2.6), (-0.072, 0.04, 0.018, 0.002)], segs=16)
    dg = empty('doigts_' + nm, wr, (0.0, 0, -0.068))
    for j in range(4):
        fy = (j - 1.5) * 0.023; ln = 0.054 - abs(j - 1.5) * 0.006 - (0.008 if j == 0 else 0)
        loft('doigt', M_SKIN, dg, [(0.004, 0.0095, 0.0105, 0), (-ln * 0.45, 0.0086, 0.0094, 0.0015), (-ln * 0.55, 0.0092, 0.0098, 0.0015), (-ln, 0.0078, 0.0084, 0), (-ln - 0.007, 0.0035, 0.0035, 0)], segs=10, loc=(0, fy, 0))
    th_ = empty('pouce_' + nm, wr, (0.022, 0, -0.028))
    o = loft('pouce_m', M_SKIN, th_, [(0.0, 0.012, 0.013, 0), (-0.025, 0.011, 0.011, 0), (-0.038, 0.005, 0.005, 0)], segs=10); o.rotation_euler = (0, 0.7, 0)
    if KIND in ('veste', 'peignoir', 'marin') or LOOK.get('ring'):
        pass

# ---- jambes
LEGC = M_PANTS if KIND != 'robe' else mat('collant', LOOK.get('tights', SKIN), 0.6)
for side, nm in ((-1, 'R'), (1, 'L')):
    hp = empty('hanche_' + nm, bassin, (0.01, side * 0.085, -0.04))
    if LOOK.get('bebe'): hp.scale = (0.62, 0.62, 0.62)
    loft('cuisse', LEGC, hp, [(0.02, 0.078, 0.082, 0), (-0.1, 0.072, 0.076, 0.004), (-0.2, 0.064, 0.066, 0.006), (-0.24, 0.062, 0.064, 0.006)], segs=20)
    LOW = M_SKIN if LOOK.get('shorts') else LEGC
    kn = empty('genou_' + nm, hp, (0, 0, -0.24)); prim('sphere', 'genou_m', LOW, kn, (0.006, 0, 0), (0.066, 0.064, 0.066), sub=1)
    loft('tibia', LOW, kn, [(0.0, 0.062, 0.064, 0.005), (-0.12, 0.056, 0.058, 0.0), (-0.2, 0.06, 0.062, 0.0)], segs=20)
    an = empty('cheville_' + nm, kn, (0, 0, -0.22))
    loft('chaussure_m', M_SHOE, an, [(-0.055, 0.042, 0.052, 0.0, 2.2), (0.0, 0.05, 0.06, 0.0, 2.4), (0.06, 0.052, 0.058, 0.0, 2.4), (0.12, 0.045, 0.05, -0.006, 2.2), (0.15, 0.03, 0.03, -0.012)], segs=20, axis='X', loc=(0.0, 0, -0.025))
    loft('semelle_m', M_SOLE, an, [(-0.06, 0.046, 0.012, 0.0, 3), (0.12, 0.05, 0.012, 0.0, 3), (0.155, 0.034, 0.012, 0.0, 3)], segs=20, axis='X', loc=(0.0, 0, -0.07))
    if LOOK.get('laces', not LOOK.get('barefoot')):
        for j in range(3): prim('cube', 'lacet', M_SOLE, an, (0.02 + j * 0.026, 0, 0.032 - j * 0.004), (0.006, 0.04, 0.004), (0, 0.25, 0))

# ---- accessoires
ACC = LOOK.get('acc', []); ACC = [ACC] if isinstance(ACC, str) else ACC
if 'violon' in ACC:
    vg = empty('', torse, (-0.138, 0, TH * 0.5)); wood = mat('violon', '#9a4a1c', 0.3); eb = mat('ebene', '#1d1411', 0.35)
    bm = bmesh.new(); prof = []
    for i in range(48):
        t = i / 48 * 2 * math.pi; y = math.sin(t); r = 0.085 * (1 - 0.28 * math.exp(-((y) ** 2) / 0.05)) * (1.0 if y < 0 else 0.85); prof.append((math.cos(t) * r, y * 0.17))
    top = [bm.verts.new((0.022, p[0], p[1])) for p in prof]; bot = [bm.verts.new((-0.022, p[0], p[1])) for p in prof]
    for i in range(48): bm.faces.new((top[i], top[(i + 1) % 48], bot[(i + 1) % 48], bot[i]))
    bm.faces.new(top); bm.faces.new(list(reversed(bot))); v_ = obj_from(bm, 'violon_m', wood, vg); subsurf(v_, 2)
    prim('cube', 'manche_v', eb, vg, (0.0, 0, 0.2), (0.012, 0.02, 0.09), sub=1); prim('sphere', 'volute', wood, vg, (0.0, 0, 0.255), (0.016, 0.016, 0.025), sub=1)
    prim('cube', 'cordier', eb, vg, (0.026, 0, -0.08), (0.006, 0.02, 0.06), sub=1); vg.rotation_euler = (0.55, 0.0, 0.0)
if 'guitare' in ACC:
    gg = empty('', torse, (-0.15, 0, TH * 0.45)); wood = mat('guitare', '#c58a4a', 0.35); eb = mat('ebene', '#1d1411', 0.35)
    for (zz, rr) in ((-0.07, 0.13), (0.09, 0.1)): prim('cyl', 'caisse', wood, gg, (0, 0, zz), (rr, rr, 0.05), (0, math.pi / 2, 0), sub=1, u=28)
    prim('cyl', 'rosace', eb, gg, (0.027, 0, 0.0), (0.035, 0.035, 0.005), (0, math.pi / 2, 0), u=20); prim('cube', 'manche_g', eb, gg, (0, 0, 0.3), (0.014, 0.025, 0.17), sub=1)
    gg.rotation_euler = (-0.6, 0, 0); strap('sangle', mat('sangle', '#5b3a22', 0.7), Vector((0.11, SH_Y * 0.7, TH * 0.95)), Vector((0.1, -SH_Y * 0.75, TH * 0.1)), 0.016)
if 'stetho' in ACC:
    Mst = mat('stetho', '#2b2f36', 0.4); Mm = mat('metal', '#d7dbe0', 0.2, 0.9)
    o = prim('torus', 'stetho_tube', Mst, torse, (0.02, 0, TH * 0.86), (1.0, 1.0, 1.4), (0, -0.4, 0), sub=1, R=0.11, r=0.007, u=32, v=6)
    prim('cyl', 'stetho_disque', Mm, torse, (front_x(TH * 0.55) + 0.015, -0.05, TH * 0.55), (0.022, 0.022, 0.008), (0, math.pi / 2, 0), u=16)
    strap('stetho_fil', Mst, Vector((front_x(TH * 0.78) + 0.01, -0.07, TH * 0.78)), Vector((front_x(TH * 0.56) + 0.012, -0.05, TH * 0.56)), 0.007)
if 'echarpe' in ACC:
    Me = mat('echarpe', '#ffffff', 0.9, tex=tex_pattern('echarpe', LOOK.get('scarf', '#d9c7a8'), 'rayures', LOOK.get('scarf2', '#b08a5a')))
    prim('torus', 'echarpe_t', Me, torse, (0.0, 0, TH * 0.98), (1.0, 1.2, 1.6), sub=1, R=0.075, r=0.03, u=28, v=10)
    for sd in (1, -0.4): prim('cube', 'echarpe_pan', Me, torse, (front_x(TH * 0.7) + 0.02, sd * 0.05, TH * 0.68), (0.012, 0.035, 0.14), (0, -0.1, sd * 0.1), sub=1)
if 'tablier' in ACC:  # tablier : panneau avant qui épouse le torse puis tombe sur les cuisses
    Ma = mat('tablier', '#ffffff', 0.9, tex=tex_pattern('tablier', LOOK.get('apron', '#4a4f55'), 'uni'))
    secs = [(h, ry * 1.05, rx * 1.06, ox) for (h, ry, rx, ox, *e) in TS if h <= TH * 0.8]
    o = loft('tablier_m', Ma, torse, secs, segs=40, cap0=False, cap1=False, sub=0); bm = bmesh.new(); bm.from_mesh(o.data)
    for f in list(bm.faces):
        c_ = f.calc_center_median()
        if c_.x < 0.03 or abs(c_.y) > 0.11 + 0.04 * (1 - c_.z / TH): bm.faces.remove(f)
    bm.to_mesh(o.data); bm.free(); s2 = o.modifiers.new('s', 'SOLIDIFY'); s2.thickness = 0.008; subsurf(o, 1)
    loft('tablier_bas', Ma, bassin, [(0.06, 0.15, 0.006, 0.125), (-0.12, 0.16, 0.006, 0.17)], segs=8, sub=1)
    for sd in (1, -1): strap('tablier_lien', Ma, Vector((front_x(TH * 0.78) + 0.01, sd * 0.09, TH * 0.78)), Vector((-0.02, sd * 0.05, TH * 1.0)), 0.012)
if 'appareil' in ACC:
    Mc = mat('appareil', '#1c1c1e', 0.35); Ml = mat('objectif', '#3a3d44', 0.15, 0.5)
    prim('cube', 'boitier', Mc, torse, (front_x(TH * 0.32) + 0.03, -0.02, TH * 0.32), (0.06, 0.12, 0.08), sub=1)
    prim('cyl', 'objectif_m', Ml, torse, (front_x(TH * 0.32) + 0.075, -0.02, TH * 0.31), (0.026, 0.026, 0.03), (0, math.pi / 2, 0), sub=1, u=16)
    for sd in (1, -1): strap('lanière', Mc, Vector((front_x(TH * 0.36) + 0.03, sd * 0.06, TH * 0.36)), Vector((0.0, sd * 0.07, TH * 1.0)), 0.009)
if 'creoles' in ACC or 'boucles_oreilles' in ACC:
    Mg = mat('or', '#e3b64a', 0.2, 0.9)
    for sd in (1, -1):
        hit = hbvh.ray_cast(Vector((cx - hx * 0.08, sd * 1.0, (Fb[2].z + Fb[152].z) / 2)), Vector((0, -sd, 0))); py = hit[0].y if hit[0] is not None else sd * hw
        if 'creoles' in ACC: prim('torus', 'creole', Mg, crane, (cx - hx * 0.06 + head_off.x, py + sd * 0.012 + head_off.y, Fb[2].z - 0.035 + head_off.z), (1, 1, 1), (math.pi / 2, 0, 0), R=0.018, r=0.0035, u=20, v=6)
        else: prim('sphere', 'perle', Mg, crane, (cx - hx * 0.06 + head_off.x, py + sd * 0.012 + head_off.y, Fb[2].z - 0.03 + head_off.z), (0.008, 0.008, 0.008), sub=1)
if 'sac' in ACC:  # sac en bandoulière écru
    Mb = mat('sac', LOOK.get('bag', '#e8dcc0'), 0.8)
    strap('bandouliere', Mb, Vector((0.05, SH_Y * 0.75, TH * 0.98)), Vector((0.02, -0.17, TH * 0.08)), 0.016)
    prim('sphere', 'sac_m', Mb, torse, (0.03, -0.2, TH * 0.05), (0.06, 0.035, 0.07), sub=1)
if 'pendentif' in ACC:
    prim('torus', 'cordon_p', mat('cordonP', '#3a2a20', 0.6), torse, (0.03, 0, TH * 0.9), (1.0, 1.0, 1.9), (0, -0.45, 0), R=0.055, r=0.0025, u=28, v=6)
    prim('sphere', 'pierre_verte', mat('jade', '#2e7d4f', 0.2), torse, (front_x(TH * 0.72) + 0.012, 0, TH * 0.72), (0.012, 0.016, 0.02), sub=1)
if 'boutonniere' in ACC:
    for k, c in enumerate(['#e63946', '#f4a261', '#ffd166']): prim('sphere', 'fleur', mat('fleur' + c, c, 0.6), torse, (front_x(TH * 0.75) + 0.02, -0.07 + (k - 1) * 0.012, TH * 0.75 + (k % 2) * 0.01), (0.012, 0.012, 0.012), sub=1)
    prim('cyl', 'tige', mat('tige', '#4a7a3a', 0.6), torse, (front_x(TH * 0.7) + 0.02, -0.07, TH * 0.69), (0.003, 0.003, 0.05), u=6)
if 'pinceau' in ACC:  # pinceau tenu dans la main droite (suit l'animation du poignet)
    wrR = bpy.data.objects.get('poignet_R')
    if wrR:
        prim('cyl', 'manche_pinceau', mat('pinceauB', '#b5835a', 0.5), wrR, (0.0, 0.0, -0.06), (0.006, 0.006, 0.16), (math.pi / 2, 0, 0), u=8)
        prim('cone', 'poils', mat('pinceauP', '#2a2a2a', 0.7), wrR, (0.0, -0.09, -0.06), (0.008, 0.008, 0.03), (math.pi / 2, 0, 0), u=8) if False else prim('sphere', 'poils', mat('pinceauP', '#2a2a2a', 0.7), wrR, (0.0, -0.09, -0.06), (0.008, 0.02, 0.008), sub=1)
if 'collier' in ACC:
    prim('torus', 'collier_m', mat('or', '#e3b64a', 0.2, 0.9), torse, (0.012, 0, TH * 0.97), (1.0, 1.1, 1.8), (0, -0.25, 0), R=0.058, r=0.003, u=28, v=6)

# ---- étoiles d'étourdissement (au-dessus de la tête)
et = empty('etoiles', tete, (0, 0, HEADTOP + 0.08)); Ms = mat('etoile', '#ffe14a', 0.4)
for j in range(3):
    bm = bmesh.new(); pts_ = []
    for i in range(10):
        a = i / 10 * 2 * math.pi + math.pi / 2; rr = 0.022 if i % 2 else 0.05; pts_.append(bm.verts.new((0, math.cos(a) * rr, math.sin(a) * rr)))
    bm.faces.new(pts_); ex = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, vec=(0.015, 0, 0), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    a = j / 3 * 2 * math.pi; o = obj_from(bm, 'etoile', Ms, et, smooth=False); o.location = (math.cos(a) * 0.22, math.sin(a) * 0.22, 0)
