# Construit un pilote 3D (GLB) pour Villers Kart à partir de son portrait.
# Visage : maillage 3D du visage détecté sur le portrait (478 points), recalé de face, texturé avec le portrait.
# Le reste (crâne, oreilles, cheveux, corps, vêtements) est modélisé dans Blender et lissé (subdivision, remaillage).
# Axes Blender : X = avant, Y = gauche, Z = haut  (→ three.js : x avant, y haut, z droite)
import sys, json, math, os
import numpy as np, cv2
from PIL import Image
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

TOOLS = os.path.dirname(os.path.abspath(__file__))
KART = '/home/claude/kart'
PID = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else sys.argv[1]
LOOK = json.load(open(f'{TOOLS}/looks.json'))[PID]
LM = json.load(open(f'{TOOLS}/landmarks.json'))[PID]
OUT = f'{KART}/pilotes/{PID}.glb'
rng = np.random.default_rng(LOOK.get('seed', 1))

def hexrgb(h, a=1.0):
    h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)
def srgb2lin(c): return tuple(((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) if i < 3 else x for i, x in enumerate(c))

# ---------------------------------------------------------------- scène vide
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
MATS = {}
def mat(name, color, rough=0.6, metal=0.0, tex=None, vcol=False, sheen=0.0, coat=0.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb2lin(hexrgb(color)); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    nt = m.node_tree
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    elif vcol:
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
        mix.inputs[6].default_value = srgb2lin(hexrgb(color)); nt.links.new(a.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    MATS[name] = m; return m

def obj_from(bm, name, m=None, parent=None, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); scn.collection.objects.link(o)
    if m: o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if parent: o.parent = parent
    return o
def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); scn.collection.objects.link(e); e.location = loc
    if parent: e.parent = parent
    return e
def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for ob in bpy.context.selected_objects: ob.select_set(False)
    o.select_set(True)
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
def subsurf(o, lv=1): md = o.modifiers.new('sub', 'SUBSURF'); md.levels = lv; md.render_levels = lv; return md
def prim(kind, name, m, parent, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), sub=0, **kw):
    bm = bmesh.new()
    if kind == 'sphere': bmesh.ops.create_uvsphere(bm, u_segments=kw.get('u', 24), v_segments=kw.get('v', 16), radius=1)
    elif kind == 'cyl': bmesh.ops.create_cone(bm, cap_ends=True, segments=kw.get('u', 20), radius1=kw.get('r1', 1), radius2=kw.get('r2', 1), depth=kw.get('h', 1))
    elif kind == 'cube': bmesh.ops.create_cube(bm, size=1)
    elif kind == 'torus':
        R, r, U, V = kw['R'], kw['r'], kw.get('u', 28), kw.get('v', 10); verts = []
        for i in range(U):
            row = []
            for j in range(V):
                a, b = i / U * 2 * math.pi, j / V * 2 * math.pi; row.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
            verts.append(row)
        for i in range(U):
            for j in range(V): bm.faces.new((verts[i][j], verts[(i + 1) % U][j], verts[(i + 1) % U][(j + 1) % V], verts[i][(j + 1) % V]))
    o = obj_from(bm, name, m, parent); o.location = loc; o.scale = scale; o.rotation_euler = rot
    if sub: subsurf(o, sub)
    return o

# ---------------------------------------------------------------- visage : recalage de face et texture
P = np.array(LM['p'], float); W, H = LM['w'], LM['h']
canon_v, canon_f, canon_vt, canon_fvt = [], [], [], []
for line in open(f'{TOOLS}/canonical_face_model.obj'):
    s = line.split()
    if not s: continue
    if s[0] == 'v': canon_v.append([float(x) for x in s[1:4]])
    elif s[0] == 'f': canon_f.append([int(t.split('/')[0]) - 1 for t in s[1:4]])
C = np.array(canon_v)
Q = np.stack([P[:468, 0], -P[:468, 1], -P[:468, 2]], 1)  # image → repère droit (x droite image, y haut, z vers la caméra)
mq, mc = Q.mean(0), C.mean(0); Qc, Cc = Q - mq, C - mc
U_, S_, Vt = np.linalg.svd(Cc.T @ Qc); d = np.sign(np.linalg.det(U_ @ Vt)); D = np.diag([1, 1, d]); Rot = U_ @ D @ Vt
sc = (S_ * np.diag(D)).sum() / (Qc ** 2).sum()
F = (Rot @ Qc.T).T * sc  # visage de face, en cm (repère du modèle canonique)
# mise à l'échelle du pilote : largeur joue-joue (234-454) → LOOK.faceW
fw = np.linalg.norm(F[234] - F[454]); k = LOOK.get('faceW', 0.33) / fw
def to_b(p): return Vector((p[2] * k, p[0] * k, p[1] * k))  # (x img-droite, y haut, z avant) → Blender
Fb = [to_b(p) for p in F]
# inverse : point Blender → coordonnées image du portrait
Rinv = Rot.T
def to_img(v):
    p = np.array([v.y / k, v.z / k, v.x / k]); q = (Rinv @ (p / sc)) + mq; return q[0], -q[1]

# texture : portrait agrandi ×4, lunettes peintes effacées, tout l'extérieur du visage remplacé par la peau
S4 = max(1.5, min(4.0, 1360 / max(W, H)))  # texture d'environ 1360 px, quelle que soit la taille du portrait
img = Image.open(f'{KART}/persos/{PID}.webp').convert('RGBA'); bg = Image.new('RGBA', img.size, (255, 255, 255, 255)); bg.alpha_composite(img)
big = np.array(bg.convert('RGB').resize((int(W * S4), int(H * S4)), Image.LANCZOS))
pts = (P[:468, :2] * S4).astype(np.int32); hull = cv2.convexHull(pts)
mask = np.zeros(big.shape[:2], np.uint8); cv2.fillConvexPoly(mask, hull, 255)
def poly(idx): return (P[idx, :2] * S4).astype(np.int32)
cheeks = np.zeros_like(mask)
for c in (205, 425, 50, 280, 187, 411):
    cv2.circle(cheeks, tuple((P[c, :2] * S4).astype(int)), int(fw * 0 + 6 * S4 / 4 * 3), 255, -1)
skin = np.median(big[cheeks > 0], 0)
if LOOK.get('skin'): skin = np.array(hexrgb(LOOK['skin'])[:3]) * 255
if LOOK.get('glasses'):  # efface les montures peintes (le relief 3D des lunettes est ajouté à part)
    L_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]; R_EYE = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398]
    BROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 300, 293, 334, 296, 336, 285, 295, 282, 283, 276]
    ring = np.zeros_like(mask)
    for e in (L_EYE, R_EYE):
        c = P[e, :2].mean(0) * S4; rw = (P[e, 0].max() - P[e, 0].min()) * S4
        cv2.ellipse(ring, (int(c[0]), int(c[1] + rw * 0.2)), (int(rw * 1.42), int(rw * 1.25)), 0, 0, 360, 255, -1)
    cv2.line(ring, tuple((P[133, :2] * S4).astype(int)), tuple((P[362, :2] * S4).astype(int)), 255, int(4 * S4))
    keep = np.zeros_like(mask); [cv2.fillPoly(keep, [poly(e)], 255) for e in (L_EYE, R_EYE)]; keep = cv2.dilate(keep, np.ones((5, 5), np.uint8))
    hsv = cv2.cvtColor(big, cv2.COLOR_RGB2HSV); dark = ((hsv[..., 2] < 140) & (hsv[..., 1] < 200) & (ring > 0) & (keep == 0)).astype(np.uint8) * 255
    dark = cv2.dilate(dark, np.ones((7, 7), np.uint8)); dark[keep > 0] = 0
    big = cv2.inpaint(big, dark, 9, cv2.INPAINT_TELEA)
inner = cv2.erode(mask, np.ones((int(2.5 * S4), int(2.5 * S4)), np.uint8))
alpha = cv2.GaussianBlur(inner.astype(np.float32) / 255, (0, 0), 3 * S4)[..., None]
skinimg = np.ones_like(big, np.float32) * skin
tex = (big.astype(np.float32) * alpha + skinimg * (1 - alpha)).clip(0, 255).astype(np.uint8)
TEXP = f'/tmp/face_{PID}.png'; Image.fromarray(tex).save(TEXP)
SKIN = '#%02x%02x%02x' % tuple(int(x) for x in skin)

# ---------------------------------------------------------------- squelette (nœuds animés, mêmes noms que dans le jeu)
root = empty('pilote')
hipY = 0.1
bassin = empty('bassin', root, (0, 0, hipY)); torse = empty('torse', bassin, (0, 0, 0.06))
TH = LOOK.get('torsoH', 0.5); NECK = TH + 0.02
tete = empty('tete', torse, (0, 0, NECK)); crane = empty('crane', tete, (0, 0, 0))

M_SKIN = mat('peau', SKIN, 0.55)
M_FACE = mat('visage', '#ffffff', 0.55, tex=TEXP)

# ---------------------------------------------------------------- tête : ellipsoïde dont l'avant épouse le maillage du visage
fz = np.array([v.z for v in Fb]); fy = np.array([v.y for v in Fb]); fx = np.array([v.x for v in Fb])
chin, brow_top = Fb[152], Fb[10]
hw = abs(Fb[234].y - Fb[454].y) / 2 * LOOK.get('headWide', 1.08)
cz = (chin.z + brow_top.z) / 2 + 0.05 * hw; hz = (brow_top.z - chin.z) * 0.5 * 1.28
front = fx.max(); hx = hw * 1.02; cx = front - hx * 1.32
face_bm = bmesh.new(); fv = [face_bm.verts.new(v) for v in Fb]
for f in canon_f:
    try: face_bm.faces.new([fv[i] for i in f])
    except ValueError: pass
face_bm.verts.ensure_lookup_table(); face_bm.faces.ensure_lookup_table()
fbvh = BVHTree.FromBMesh(face_bm)
face_uv = [((P[i, 0]) / W, 1 - (P[i, 1]) / H) for i in range(468)]
# frontière du visage (pour le fondu)
edges_b = [e for e in face_bm.edges if len(e.link_faces) == 1]
bnd = np.array([[e.verts[0].co.y, e.verts[0].co.z] for e in edges_b])
# portrait de trois quarts : le côté le plus fuyant reprend la texture du côté visible, en miroir
wl, wr = abs(P[1, 0] - P[234, 0]), abs(P[454, 0] - P[1, 0]); HS = 0
if wl < wr * 0.83: HS = 1 if Fb[234].y > 0 else -1
elif wr < wl * 0.83: HS = 1 if Fb[454].y > 0 else -1
BC = bnd.mean(axis=0); HS = LOOK.get('mirror', HS); print('miroir', HS, round(wl / max(wr, 1e-3), 2))
from mathutils.geometry import barycentric_transform
def uv_at(y, z):
    h = fbvh.ray_cast(Vector((5, y, z)), Vector((-1, 0, 0)))
    if h[0] is None: return None
    f = face_bm.faces[h[2]]; a, b, c = [vv.co for vv in f.verts]; ia, ib, ic = [vv.index for vv in f.verts]
    q = barycentric_transform(h[0], a, b, c, Vector((*face_uv[ia], 0)), Vector((*face_uv[ib], 0)), Vector((*face_uv[ic], 0))); return (q.x, q.y)
hb = bmesh.new(); bmesh.ops.create_uvsphere(hb, u_segments=88, v_segments=62, radius=1)
uvl = hb.loops.layers.uv.new('UVMap'); vuv = {}
for v in hb.verts:
    d = v.co.copy(); y, z, x = d.y, d.z, d.x
    low = max(0.0, -z); taper = 1 - 0.22 * low * low  # mâchoire plus étroite
    p = Vector((cx + x * hx * taper, y * hw * taper * (1 + 0.04 * max(0, z)), cz + z * hz))
    # avant : on colle la surface du visage (fondu sur la frontière)
    uv = None
    if x > -0.1:
        hit = fbvh.ray_cast(Vector((p.x + 1, p.y, p.z)), Vector((-1, 0, 0)))
        if hit[0] is not None:
            dist = np.min(np.hypot(bnd[:, 0] - p.y, bnd[:, 1] - p.z)); w = min(1.0, dist / (0.035))
            w = w * w * (3 - 2 * w); p.x = p.x * (1 - w) + hit[0].x * w
            f = face_bm.faces[hit[2]]; a, b, c = [vv.co for vv in f.verts]
            from mathutils.geometry import barycentric_transform
            ia, ib, ic = [vv.index for vv in f.verts]
            q = barycentric_transform(hit[0], a, b, c, Vector((*face_uv[ia], 0)), Vector((*face_uv[ib], 0)), Vector((*face_uv[ic], 0)))
            uv = (q.x, q.y)
            if HS and p.y * HS > 0.006:
                um = uv_at(-p.y, p.z)
                if um: uv = um
    if uv is None:
        ix, iy = to_img(p); uv = (ix / W, 1 - iy / H)
        if HS and x > -0.15:
            # trois quarts : la projection du côté du crâne tomberait sur le visage de la photo -> peau du bord du visage
            py_ = -p.y if p.y * HS > 0.006 else p.y
            kb_ = int(np.argmin(np.hypot(bnd[:, 0] - py_, bnd[:, 1] - p.z))); by, bz = bnd[kb_]
            for t in (0.12, 0.2, 0.3, 0.45):
                um = uv_at(by + (BC[0] - by) * t, bz + (BC[1] - bz) * t)
                if um: uv = um; break
        if x < -0.15: uv = (0.002, 0.002)
    v.co = p; vuv[v.index] = uv
for f in hb.faces:
    for l in f.loops: l[uvl].uv = vuv[l.vert.index]
head = obj_from(hb, 'visage', M_FACE, crane)
# le crâne est posé pour que le menton soit juste au-dessus du cou
head_off = Vector((-cx * 0.6, 0, -(cz - hz * 0.95)))
head.location = head_off; HEADTOP = cz + hz + head.location.z

# oreilles : posées sur la surface de la tête, à hauteur des yeux et du nez
hbvh = BVHTree.FromObject(head, bpy.context.evaluated_depsgraph_get()) if False else None
hme = head.data; hbm = bmesh.new(); hbm.from_mesh(hme); hbvh = BVHTree.FromBMesh(hbm)
M_SKIND = mat('peauD', '#%02x%02x%02x' % tuple(int(x * 0.86) for x in skin), 0.6)
for side in (1, -1):
    ez = (Fb[33].z + Fb[2].z) / 2; ex = cx - hx * 0.08
    hit = hbvh.ray_cast(Vector((ex, side * 1.0, ez)), Vector((0, -side, 0)))
    py = hit[0].y if hit[0] is not None else side * hw
    e = empty('', crane, (ex + head_off.x, py + head_off.y - side * 0.006, ez + head_off.z))
    prim('sphere', 'oreille', M_SKIN, e, (0, side * 0.008, 0), (0.024, 0.014, 0.042), (side * 0.25, 0, 0.0), sub=1, u=16, v=12)
    prim('sphere', 'conque', M_SKIND, e, (0.002, side * 0.019, -0.002), (0.014, 0.004, 0.025), (side * 0.25, 0, 0), sub=1, u=12, v=8)
# ---------------------------------------------------------------- paupières (pour cligner des yeux) : cachées, elles descendent sur l'œil
M_LID = mat('paupiere', '#%02x%02x%02x' % tuple(int(x * 0.97) for x in skin), 0.55)
for nm, E in (('L', [33, 133, 159, 145]), ('R', [263, 362, 386, 374])):
    c = sum((Fb[i] for i in E), Vector()) / 4; ew = abs(Fb[E[0]].y - Fb[E[1]].y); eh = max(0.012, abs(Fb[E[2]].z - Fb[E[3]].z) * 1.5)
    hit = fbvh.ray_cast(Vector((c.x + 1, c.y, c.z)), Vector((-1, 0, 0))); fx_ = (hit[0].x if hit[0] else c.x) + 0.003
    lid = empty('paupiere_' + nm, crane, (fx_ + head_off.x, c.y, c.z + eh * 0.5 + head_off.z))
    prim('sphere', 'paupiere_m', M_LID, lid, (0, 0, -eh * 0.5), (0.006, ew * 0.62, eh * 0.62), sub=1, u=16, v=10)
    lid.scale = (1, 1, 0.08)
# ---------------------------------------------------------------- lunettes 3D posées sur le visage
if LOOK.get('glasses'):
    G = LOOK['glasses']; Mg = mat('lunettes', G.get('color', '#1d1816'), 0.25, 0.1)
    for e, side in (([33, 133, 159, 145], 1), ([263, 362, 386, 374], -1)):
        c = sum((Fb[i] for i in e), Vector()) / 4; wdt = abs(Fb[e[0]].y - Fb[e[1]].y) * G.get('w', 1.45); hgt = wdt * G.get('h', 0.78)
        c = c + Vector((0, 0, G.get('dz', -0.008))); hit = fbvh.ray_cast(Vector((c.x + 1, c.y, c.z + 0.004)), Vector((-1, 0, 0))); fx_ = (hit[0].x if hit[0] else c.x) + G.get('off', 0.03)
        bm = bmesh.new(); N = 40; rr = G.get('round', 0.55); outer, inner_ = [], []
        def rrect(t, wd, ht):
            # rectangle arrondi (superellipse)
            a = t * 2 * math.pi; ca, sa = math.cos(a), math.sin(a); n = 2 + (1 - rr) * 6
            return (abs(ca) ** (2 / n)) * math.copysign(wd / 2, ca), (abs(sa) ** (2 / n)) * math.copysign(ht / 2, sa)
        th = G.get('thick', 0.012); dep = 0.01
        rings = []
        for (wd, ht, dx) in ((wdt, hgt, dep / 2), (wdt - 2 * th, hgt - 2 * th, dep / 2), (wdt - 2 * th, hgt - 2 * th, -dep / 2), (wdt, hgt, -dep / 2)):
            rings.append([bm.verts.new((fx_ + dx, c.y + rrect(i / N, wd, ht)[0], c.z + 0.004 + rrect(i / N, wd, ht)[1])) for i in range(N)])
        for r in range(4):
            for i in range(N): bm.faces.new((rings[r][i], rings[r][(i + 1) % N], rings[(r + 1) % 4][(i + 1) % N], rings[(r + 1) % 4][i]))
        o = obj_from(bm, 'verre', Mg, crane); o.location = head_off; subsurf(o, 1)
        # branche vers l'oreille
        a = Vector((fx_ - 0.004, c.y + side * wdt / 2, c.z + hgt * 0.25)); b = Vector((cx - hx * 0.1, side * hw * 1.0, c.z + 0.01))
        mid = (a + b) / 2; dv = b - a; br = prim('cyl', 'branche', Mg, crane, mid + head_off, (0.0045, 0.0045, dv.length), u=8)
        br.rotation_mode = 'QUATERNION'; br.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    a = Fb[133]; b = Fb[362]; mid = (a + b) / 2
    hit = fbvh.ray_cast(Vector((mid.x + 1, mid.y, mid.z)), Vector((-1, 0, 0))); bx = (hit[0].x if hit[0] else mid.x) + G.get('off', 0.03) + 0.004
    br = prim('cyl', 'pont', Mg, crane, (bx + head_off.x, 0, mid.z + 0.012 + head_off.z), (0.005, 0.005, abs(a.y - b.y) * 0.9), (math.pi / 2, 0, 0), u=8)

exec(open(os.path.join(TOOLS, 'build_body.py')).read())

# ---------------------------------------------------------------- allègement : modificateurs appliqués, pièces lourdes simplifiées
tot = 0; BIG = []
for o in list(scn.objects):
    if o.type != 'MESH': continue
    if o.modifiers: apply_mods(o)
    nt = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if o.name.startswith(('visage', 'cheveux')): tot += nt; BIG.append((nt, o.name)); continue
    cap = 2200 if o.name.startswith(('veste', 'tablier', 'torse_m')) else 700 if o.name.startswith(('verre', 'jupe')) else 380
    if nt > cap:
        dc = o.modifiers.new('dc', 'DECIMATE'); dc.ratio = max(0.15, cap / nt); apply_mods(o); nt = sum(len(p.vertices) - 2 for p in o.data.polygons)
    tot += nt; BIG.append((nt, o.name))
print('triangles', tot, sorted(BIG)[-8:])
# ---------------------------------------------------------------- export (provisoire : tête seule)
for o in bpy.context.selected_objects: o.select_set(False)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_image_format='WEBP' if False else 'AUTO')
print('OK', OUT, os.path.getsize(OUT))
