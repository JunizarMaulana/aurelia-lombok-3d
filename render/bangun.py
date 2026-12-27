"""Membangun adegan hotel di Blender dari ekspor three.js + bahan Poly Haven.
blender -b --factory-startup -P render/bangun.py -- <folder kerja> <keluaran.blend>"""
import bpy, json, sys, math, random, os
import numpy as np
from mathutils import Matrix, Vector
KERJA, KELUAR = sys.argv[sys.argv.index('--') + 1:][:2]
MODEL, PH = os.path.join(KERJA, 'model'), os.path.join(KERJA, 'polyhaven')
DIM = json.load(open(PH + '/dim.json'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; random.seed(7)
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # y-atas -> z-atas
P = lambda x, y, z: Vector((x, -z, y))

# ---------------- bahan ----------------
class N:
    def __init__(s, nama):
        s.m = bpy.data.materials.new(nama); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('ShaderNodeOutputMaterial')
    def n(s, tipe, **k):
        q = s.t.nodes.new(tipe)
        for a, v in k.items():
            if a.startswith('i_'): q.inputs[a[2:].replace('_', ' ')].default_value = v
            else: setattr(q, a, v)
        return q
    def l(s, a, b): s.t.links.new(a, b)
    def kali(s, a, b, tipe='MULTIPLY', f=1.0):
        q = s.n('ShaderNodeMix', data_type='RGBA', blend_type=tipe); q.inputs[0].default_value = f
        for i, v in ((6, a), (7, b)):
            if isinstance(v, (tuple, list)): q.inputs[i].default_value = (*v[:3], 1)
            else: s.l(v, q.inputs[i])
        return q.outputs[2]
def gambar(tex, slot, warna):
    p = f'{PH}/{tex}/{slot}.jpg'
    if not os.path.exists(p): return None
    im = bpy.data.images.load(p, check_existing=True); im.colorspace_settings.name = 'sRGB' if warna else 'Non-Color'; return im
def pbr(nama, tex, meter=1.0, warna=(1, 1, 1), abu=False, nor=1.0, kasar=(0, 1), sudut=0, logam=0, tembus=0, kilau=0, ukuran=None, noda=0, vc=True, pijar=None):
    """meter = panjang satu ulangan UV asli; UV diubah ke meter lalu ke ukuran asli hasil pindai."""
    k = N(nama); b = k.n('ShaderNodeBsdfPrincipled'); b.inputs['Metallic'].default_value = logam
    uv = k.n('ShaderNodeUVMap'); mp = k.n('ShaderNodeMapping'); s = meter / (ukuran or (DIM[tex][0] / 1000 if tex else 1)); mp.inputs['Scale'].default_value = (s, s, s)
    k.l(uv.outputs[0], mp.inputs[0]); col = None; v = mp.outputs[0]
    if tex:
        im = gambar(tex, 'diff', True); q = k.n('ShaderNodeTexImage', image=im); k.l(v, q.inputs[0]); col = q.outputs[0]
        if abu:
            h = k.n('ShaderNodeRGBToBW'); k.l(col, h.inputs[0]); r = k.n('ShaderNodeMapRange'); k.l(h.outputs[0], r.inputs[0])
            r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = 0.0, 0.45, 0.55, 1.0; col = r.outputs[0]
        col = k.kali(col, warna)
        im = gambar(tex, 'rough', False)
        if im:
            q = k.n('ShaderNodeTexImage', image=im); k.l(v, q.inputs[0]); r = k.n('ShaderNodeMapRange'); k.l(q.outputs[0], r.inputs[0]); r.inputs[3].default_value, r.inputs[4].default_value = kasar; k.l(r.outputs[0], b.inputs['Roughness'])
        im = gambar(tex, 'nor', False); q = k.n('ShaderNodeTexImage', image=im); k.l(v, q.inputs[0]); nm = k.n('ShaderNodeNormalMap'); nm.inputs[0].default_value = nor; k.l(q.outputs[0], nm.inputs[1]); norm = nm.outputs[0]
    else:
        col = k.kali((1, 1, 1), warna); b.inputs['Roughness'].default_value = kasar[1]; norm = None
    if noda:  # noda cuaca besar dan halus, memakai posisi asli supaya tidak berulang
        g = k.n('ShaderNodeNewGeometry'); a = k.n('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 0.45; a.inputs['Detail'].default_value = 8; k.l(g.outputs['Position'], a.inputs['Vector'])
        z = k.n('ShaderNodeMapping'); z.inputs['Scale'].default_value = (2.6, 2.6, 0.28); k.l(g.outputs['Position'], z.inputs[0]); d = k.n('ShaderNodeTexNoise'); d.inputs['Scale'].default_value = 1; d.inputs['Detail'].default_value = 6; k.l(z.outputs[0], d.inputs['Vector'])
        for q in (a, d):
            r = k.n('ShaderNodeMapRange'); k.l(q.outputs[0], r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = 0.35, 0.7, 1 + noda * 0.4, 1 - noda; col = k.kali(col, r.outputs[0])
    if vc: a = k.n('ShaderNodeVertexColor', layer_name='warna'); col = k.kali(col, a.outputs[0])
    if sudut:  # tepi sedikit tumpul seperti benda asli
        bv = k.n('ShaderNodeBevel', samples=4); bv.inputs[0].default_value = sudut
        if norm: k.l(norm, bv.inputs[1])
        norm = bv.outputs[0]
    if norm: k.l(norm, b.inputs['Normal'])
    k.l(col, b.inputs['Base Color'])
    if kilau: b.inputs['Sheen Weight'].default_value = kilau
    if pijar: b.inputs['Emission Color'].default_value = (*pijar[:3], 1); b.inputs['Emission Strength'].default_value = pijar[3]
    ujung = b.outputs[0]
    if tembus:
        t = k.n('ShaderNodeBsdfTranslucent'); k.l(col, t.inputs[0]); x = k.n('ShaderNodeMixShader'); x.inputs[0].default_value = tembus; k.l(ujung, x.inputs[1]); k.l(t.outputs[0], x.inputs[2]); ujung = x.outputs[0]
    k.l(ujung, k.out.inputs[0]); return k.m
def pijar(nama, warna, kuat):
    k = N(nama); e = k.n('ShaderNodeEmission'); e.inputs[0].default_value = (*warna, 1); e.inputs[1].default_value = kuat; k.l(e.outputs[0], k.out.inputs[0]); return k.m
def bening(nama, warna=(1, 1, 1), ior=1.45, kasar=0.0):  # kaca tipis: pantulan + tembus lurus
    k = N(nama); t = k.n('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (*warna, 1); g = k.n('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = kasar
    f = k.n('ShaderNodeFresnel'); f.inputs[0].default_value = ior; x = k.n('ShaderNodeMixShader'); k.l(f.outputs[0], x.inputs[0]); k.l(t.outputs[0], x.inputs[1]); k.l(g.outputs[0], x.inputs[2]); k.l(x.outputs[0], k.out.inputs[0]); return k.m
def riak(k, skala, kuat, jarak):
    g = k.n('ShaderNodeNewGeometry'); h = None; bump = None
    for i, (s, a) in enumerate(((1, 1.0), (2.7, 0.45), (7.1, 0.16))):
        q = k.n('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = skala * s; q.inputs['Detail'].default_value = 3; q.inputs['Distortion'].default_value = 0.6; k.l(g.outputs['Position'], q.inputs['Vector'])
        b = k.n('ShaderNodeBump'); b.inputs['Strength'].default_value = kuat; b.inputs['Distance'].default_value = jarak * a / s ** 0.6; k.l(q.outputs[0], b.inputs['Height'])
        if bump: k.l(bump, b.inputs['Normal'])
        bump = b.outputs[0]
    return bump
def air_kolam():
    k = N('air'); r = k.n('ShaderNodeBsdfRefraction'); r.inputs['Roughness'].default_value = 0; r.inputs['IOR'].default_value = 1.33; r.inputs[0].default_value = (0.80, 0.97, 0.98, 1); g = k.n('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0.02
    f = k.n('ShaderNodeFresnel'); f.inputs[0].default_value = 1.33; n = riak(k, 1.7, 0.35, 0.05)
    for q in (r, g, f): k.l(n, q.inputs['Normal'])
    x = k.n('ShaderNodeMixShader'); k.l(f.outputs[0], x.inputs[0]); k.l(r.outputs[0], x.inputs[1]); k.l(g.outputs[0], x.inputs[2])
    t = k.n('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (0.75, 0.95, 0.97, 1); lp = k.n('ShaderNodeLightPath'); o = k.n('ShaderNodeMath', operation='MAXIMUM'); k.l(lp.outputs['Is Shadow Ray'], o.inputs[0]); k.l(lp.outputs['Is Diffuse Ray'], o.inputs[1])
    y = k.n('ShaderNodeMixShader'); k.l(o.outputs[0], y.inputs[0]); k.l(x.outputs[0], y.inputs[1]); k.l(t.outputs[0], y.inputs[2]); k.l(y.outputs[0], k.out.inputs[0]); return k.m
def ubin():
    k = N('ubin'); b = k.n('ShaderNodeBsdfPrincipled'); uv = k.n('ShaderNodeUVMap'); q = k.n('ShaderNodeTexBrick'); q.offset = 0; q.inputs['Scale'].default_value = 1.32 / 0.05; q.inputs['Mortar Size'].default_value = 0.05; q.inputs['Brick Width'].default_value = 1; q.inputs['Row Height'].default_value = 1
    q.inputs['Color1'].default_value = (0.05, 0.25, 0.29, 1); q.inputs['Color2'].default_value = (0.10, 0.36, 0.38, 1); q.inputs['Mortar'].default_value = (0.35, 0.42, 0.40, 1)
    k.l(uv.outputs[0], q.inputs[0]); k.l(q.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.18; k.l(b.outputs[0], k.out.inputs[0]); return k.m
def daun(nama, a, c, kasar=0.42, urat=False):
    k = N(nama); b = k.n('ShaderNodeBsdfPrincipled'); oi = k.n('ShaderNodeObjectInfo'); r = k.n('ShaderNodeMix', data_type='RGBA'); r.inputs[6].default_value = (*a, 1); r.inputs[7].default_value = (*c, 1); k.l(oi.outputs['Random'], r.inputs[0])
    g = k.n('ShaderNodeNewGeometry'); q = k.n('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = 5; k.l(g.outputs['Position'], q.inputs['Vector']); m = k.n('ShaderNodeMapRange'); k.l(q.outputs[0], m.inputs[0]); m.inputs[3].default_value, m.inputs[4].default_value = 0.45, 1.5
    col = k.kali(r.outputs[2], m.outputs[0]); 
    if urat:  # tulang daun tengah dan cabangnya
        uv = k.n('ShaderNodeUVMap'); sx = k.n('ShaderNodeSeparateXYZ'); k.l(uv.outputs[0], sx.inputs[0]); mt = lambda op, x, y: (lambda q: ([k.l(v, q.inputs[i]) if not isinstance(v, (int, float)) else setattr(q.inputs[i], 'default_value', v) for i, v in enumerate((x, y)) if v is not None], q.outputs[0])[1])(k.n('ShaderNodeMath', operation=op))
        tepi = mt('ABSOLUTE', mt('SUBTRACT', sx.outputs[1], 0.5), None); gel = mt('SINE', mt('SUBTRACT', mt('MULTIPLY', sx.outputs[0], 95), mt('MULTIPLY', tepi, 34)), None); tengah = mt('LESS_THAN', tepi, 0.022)
        hb = k.n('ShaderNodeBump'); hb.inputs['Strength'].default_value = 0.5; hb.inputs['Distance'].default_value = 0.004; k.l(mt('ADD', gel, mt('MULTIPLY', tengah, 3.0)), hb.inputs['Height']); k.l(hb.outputs[0], b.inputs['Normal'])
        rr = k.n('ShaderNodeMapRange'); k.l(mt('ADD', mt('MULTIPLY', gel, 0.12), tengah), rr.inputs[0]); rr.inputs[3].default_value, rr.inputs[4].default_value = 0.92, 1.9; col = k.kali(col, rr.outputs[0])
    k.l(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = kasar; t = k.n('ShaderNodeBsdfTranslucent'); k.l(k.kali(col, (1.3, 1.5, 0.5)), t.inputs[0]); x = k.n('ShaderNodeMixShader'); x.inputs[0].default_value = 0.35; k.l(b.outputs[0], x.inputs[1]); k.l(t.outputs[0], x.inputs[2]); k.l(x.outputs[0], k.out.inputs[0]); return k.m

def tenun():
    k = N('tenun'); b = k.n('ShaderNodeBsdfPrincipled'); uv = k.n('ShaderNodeUVMap'); q = k.n('ShaderNodeTexImage', image=bpy.data.images.load(PH + '/tenun.png')); k.l(uv.outputs[0], q.inputs[0]); k.l(q.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.9; b.inputs['Sheen Weight'].default_value = 0.3
    h = k.n('ShaderNodeBump'); h.inputs['Strength'].default_value = 0.25; h.inputs['Distance'].default_value = 0.004; k.l(q.outputs[0], h.inputs['Height']); k.l(h.outputs[0], b.inputs['Normal']); k.l(b.outputs[0], k.out.inputs[0]); return k.m
W = (1.0, 0.56, 0.24)
M = {
 'fasad': pbr('fasad', 'marble_01', 3.2, (0.98, 0.86, 0.70), nor=1.0, kasar=(0.45, 0.95), sudut=0.012, noda=0.22, ukuran=2.4),
 'trim': pbr('trim', 'beige_wall_001', 1.6, (1.0, 0.88, 0.70), nor=1.6, kasar=(0.5, 0.95), sudut=0.010, noda=0.20),
 'paving': pbr('paving', 'beige_wall_001', 1.3, (0.50, 0.42, 0.34), nor=1.8, kasar=(0.12, 0.50), sudut=0.006, noda=0.35),
 'andesit': pbr('andesit', 'beige_wall_001', 1.1, (0.24, 0.22, 0.20), nor=2, kasar=(0.3, 0.8), noda=0.3),
 'batu': pbr('batu', 'sandstone_blocks_08', 1.6, (0.8, 0.75, 0.68), nor=1.4, noda=0.2), 'batuDalam': pbr('batuDalam', 'stacked_stone_wall', 1.7, nor=1.4),
 'besi': pbr('besi', None, 1, (0.022, 0.019, 0.017), kasar=(0, 0.42), logam=0.6), 'kusen': pbr('kusen', None, 1, (0.035, 0.024, 0.017), kasar=(0, 0.38), logam=0.6), 'perunggu': pbr('perunggu', None, 1, (0.05, 0.036, 0.026), kasar=(0, 0.35), logam=0.8),
 'logamDalam': pbr('logamDalam', None, 1, (0.45, 0.30, 0.14), kasar=(0, 0.25), logam=1),
 'teak': pbr('teak', 'oak_veneer_01', 1.5, (0.75, 0.52, 0.36), nor=1.2, kasar=(0.3, 0.75), sudut=0.004), 'tiang': pbr('tiang', 'oak_veneer_01', 1.6, (0.36, 0.22, 0.14), kasar=(0.3, 0.7)),
 'teakDalam': pbr('teakDalam', 'oak_veneer_01', 1.6, (0.85, 0.62, 0.42), kasar=(0.25, 0.6), sudut=0.004), 'gelapDalam': pbr('gelapDalam', 'dark_wood', 1.6, (0.7, 0.6, 0.5), kasar=(0.25, 0.6)), 'lantai': pbr('lantai', 'oak_veneer_01', 2.0, (0.66, 0.46, 0.31), kasar=(0.15, 0.45)),
 'plesterDalam': pbr('plesterDalam', 'beige_wall_001', 2.4, (1.15, 1.05, 0.92), nor=0.7), 'plester': pbr('plester', 'beige_wall_001', 2.2, nor=1),
 'hangat': pbr('hangat', 'beige_wall_001', 2.4, (1.1, 0.95, 0.76), nor=0.6, pijar=(*W, 0.35)),
 'gorden': pbr('gorden', 'rough_linen', 0.6, (0.90, 0.84, 0.74), abu=True, nor=0.5, tembus=0.5), 'linen': pbr('linen', 'rough_linen', 0.5, (0.90, 0.87, 0.80), abu=True, nor=0.6, kilau=0.3), 'kanvas': pbr('kanvas', 'rough_linen', 0.55, (0.86, 0.82, 0.74), abu=True, nor=0.6, tembus=0.15),
 'karpet': pbr('karpet', 'rough_linen', 1.5, (0.75, 0.66, 0.52), abu=True, nor=1.5), 'tenun': tenun(),
 'rotan': pbr('rotan', 'rough_linen', 0.3, (0.55, 0.36, 0.2), abu=True), 'rotanDalam': pbr('rotanDalam', 'rough_linen', 0.3, (0.55, 0.36, 0.2), abu=True, tembus=0.3),
 'keramik': pbr('keramik', 'beige_wall_001', 0.8, (0.42, 0.33, 0.26), nor=1.5, kasar=(0.3, 0.7), noda=0.25), 'keramikDalam': pbr('keramikDalam', None, 1, (0.6, 0.52, 0.42), kasar=(0, 0.35)),
 'tanah': pbr('tanah', 'leafy_grass', 0.5, (0.4, 0.3, 0.2), nor=2), 'kerikil': pbr('kerikil', 'beige_wall_001', 0.8, (0.36, 0.33, 0.29), nor=2, noda=0.3), 'batang': pbr('batang', 'palm_tree_bark', 1.0, (0.9, 0.85, 0.8), nor=1.6, ukuran=1.0),
 'alang': pbr('alang', 'oak_veneer_01', 1, (0.5, 0.38, 0.24), nor=2, ukuran=0.4), 'daratan': pbr('daratan', 'leafy_grass', 1.7, (0.20, 0.34, 0.09), nor=1.5, noda=0.3, vc=False),
 'kap': pbr('kap', 'rough_linen', 0.4, (0.95, 0.85, 0.7), abu=True, tembus=0.5, pijar=(*W, 2.2)), 'lampu': pijar('lampu', (1.0, 0.60, 0.28), 26), 'lampuJauh': pijar('lampuJauh', (1.0, 0.55, 0.22), 4),
 'kaca': bening('kaca', (0.95, 0.97, 0.96), 1.5), 'gelas': bening('gelas'), 'air': air_kolam(), 'ubin': ubin(),
 'pelepah': daun('pelepah', (0.045, 0.085, 0.018), (0.075, 0.115, 0.028), 0.35), 'daunLebar': daun('daunLebar', (0.028, 0.085, 0.020), (0.06, 0.14, 0.03), 0.28, True), 'semak': daun('semak', (0.022, 0.055, 0.014), (0.05, 0.09, 0.022)), 'rumput': daun('rumput', (0.05, 0.10, 0.02), (0.09, 0.13, 0.03)),
}
k = N('cermin'); g = k.n('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0.01; k.l(g.outputs[0], k.out.inputs[0]); M['cermin'] = k.m

# ---------------- model ----------------
def masuk(o): sc.collection.objects.link(o); return o
idx = json.load(open(MODEL + '/indeks.json')); tempat = {}
for e in idx['mesh']:
    raw = open(f"{MODEL}/{e['id']}.bin", 'rb').read(); A = {k: np.frombuffer(raw, np.uint32 if a['type'] == 'Uint32Array' else np.float32, a['len'], a['off']) for k, a in e['attrs'].items()}
    v = A['position'].reshape(-1, 3); v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); ix = A['index'].astype(np.int32) if 'index' in A else np.arange(len(v), dtype=np.int32)
    if 'count' not in e:  # segitiga kembar yang berimpit membuat bercak hitam
        q = np.round(v[ix].reshape(-1, 3, 3), 3); q = q[np.arange(len(q))[:, None], np.lexsort((q[..., 2], q[..., 1], q[..., 0]), axis=1)].reshape(len(q), -1); _, u = np.unique(q, axis=0, return_index=True); ix = ix.reshape(-1, 3)[np.sort(u)].ravel()
    nf = len(ix) // 3
    me = bpy.data.meshes.new(e['mat'] + e['id']); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(ix)); me.loops.foreach_set('vertex_index', ix); me.polygons.add(nf); me.polygons.foreach_set('loop_start', np.arange(0, nf * 3, 3, dtype=np.int32))
    if 'uv' in A: u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', A['uv'].reshape(-1, 2)[ix].ravel())
    c = np.ones((len(v), 4), np.float32)
    if 'color' in A: w = A['color'].reshape(len(v), -1); c[:, :3] = w[:, :3]
    ca = me.color_attributes.new('warna', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', c.ravel()); me.update(calc_edges=True)
    me.validate()
    me.materials.append(M[e['mat']])
    if 'count' not in e:
        o = masuk(bpy.data.objects.new(e['mat'], me)); o.matrix_world = C @ Matrix(np.array(e['matrix']).reshape(4, 4).T.tolist()) @ C.inverted(); continue
    mats = [C @ Matrix(m.reshape(4, 4).T.tolist()) @ C.inverted() for m in A['inst']. reshape(-1, 16)]
    tempat.setdefault(e['mat'], []).extend(mats)
    if e['mat'] == 'rumput': continue
    for m in mats: o = masuk(bpy.data.objects.new(e['mat'], me)); o.matrix_world = m @ Matrix.Scale(0.45, 4) if e['mat'] == 'lampuJauh' else m

# tanaman hasil pindai
def muat(nama):
    lama = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/{nama}/{nama}.gltf'); baru = [o for o in bpy.data.objects if o not in lama]; h = []
    for o in baru:
        if o.type == 'MESH': h.append((o.data, o.matrix_world.to_3x3().to_4x4()))
        bpy.data.objects.remove(o)
    print(nama, len(h), sum(len(q[0].polygons) for q in h)); return h
def tanam(h, pos, k, miring=0.1):
    d, r = random.choice(h); o = masuk(bpy.data.objects.new('t', d)); o.matrix_world = Matrix.Translation(pos) @ Matrix.Rotation(random.random() * 6.28, 4, 'Z') @ Matrix.Rotation((random.random() - 0.5) * miring, 4, 'X') @ Matrix.Scale(k, 4) @ r
def petak(h, seed):  # 0,5 x 0,5 m rumput rapat dalam satu mesh
    import bmesh
    rs = random.Random(seed); bm = bmesh.new(); h = [q for q in h if len(q[0].polygons) > 4]
    for _ in range(420):
        d, r = rs.choice(h); n = len(bm.verts); bm.from_mesh(d); bm.verts.ensure_lookup_table()
        m = Matrix.Translation((rs.uniform(-.27, .27), rs.uniform(-.27, .27), 0)) @ Matrix.Rotation(rs.random() * 6.28, 4, 'Z') @ Matrix.Scale(0.7 + rs.random() * 0.6, 4) @ r
        for v in bm.verts[n:]: v.co = m @ v.co
    me = bpy.data.meshes.new('petak'); bm.to_mesh(me); bm.free(); me.materials.append(h[0][0].materials[0]); return me, Matrix.Identity(4)
halus = muat('grass_bermuda_01'); halus = [petak(halus, q) for q in range(5)]; rum, pakis, s1, s4 = muat('grass_medium_01'), muat('fern_02'), muat('shrub_01'), muat('shrub_04')
for m in tempat['rumput']:
    for i in range(2): tanam(rum, m.translation + Vector((random.uniform(-.25, .25), random.uniform(-.25, .25), 0)) * i, 0.5 + random.random() * 0.5)
def jalan(x, z): return abs(x - 1.9) < 0.75 and z < 16.4 or abs(x - 2.7) < 2.9 and abs(z - 18.3) < 1.95 or abs(x + 7.45) < 0.8 and z < 17.2
gx = -16
while gx < 13.5:
    gz = 11.15
    while gz < 27:
        x, z = gx + random.uniform(-.05, .05), gz + random.uniform(-.05, .05)
        if not jalan(x, z): tanam(halus, P(x, -0.075 - 1.6 * min(1, max(0, (x - 9.3) / 1.7)), z), 1.0 + random.random() * 0.35)
        if random.random() < 0.30 and not jalan(x, z): tanam(rum, P(x, -0.07 - 1.6 * min(1, max(0, (x - 9.3) / 1.7)), z), 0.4 + random.random() * 0.4)
        gz += 0.45
    gx += 0.45
for m in tempat['semak']:
    p = m.translation
    if (p - Vector((-9, -22, 0))).length < 34 and p.z < 1.2:
        for _ in range(3): tanam(random.choice((pakis, s1, s4)), p + Vector((random.uniform(-.6, .6), random.uniform(-.6, .6), -0.25)), 0.8 + random.random() * 0.7)

# ---------------- laut & gunung ----------------
k = N('laut'); b = k.n('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = (0.006, 0.022, 0.034, 1); b.inputs['Roughness'].default_value = 0.09; b.inputs['IOR'].default_value = 1.33; k.l(riak(k, 0.22, 0.8, 0.8), b.inputs['Normal']); k.l(b.outputs[0], k.out.inputs[0])
bpy.ops.mesh.primitive_circle_add(vertices=128, radius=9000, fill_type='NGON', location=(0, 0, -6)); bpy.context.object.data.materials.append(k.m)
def bukit(jarak, tinggi, a0, a1, seed, warna):
    rs = np.random.RandomState(seed); nu, nv = 420, 40; u = np.linspace(0, 1, nu)
    def fr(x, o=7):
        y = 0
        for i in range(o): t = rs.rand(int(4 * 2 ** i) + 2); y = y + np.interp(x, np.linspace(0, 1, len(t)), t) * 0.5 ** i
        return y / 2
    puncak = (fr(u) * 0.75 + np.exp(-((u - 0.6) / 0.16) ** 2) * 0.55) * np.clip(u / 0.12, 0, 1) * np.clip((1 - u) / 0.12, 0, 1); V, F = [], []
    lereng = np.stack([fr(u, 8) for _ in range(6)])
    for j in range(nv):
        t = j / (nv - 1); w = lereng[int(t * 5)] * (1 - t * 5 % 1) + lereng[min(5, int(t * 5) + 1)] * (t * 5 % 1); d = jarak + t * tinggi * 2.2 + (w - .5) * tinggi * 0.7 * t; h = -12 + puncak * tinggi * t ** 1.1 * (0.8 + 0.4 * w); a = a0 + (a1 - a0) * u
        V += list(zip(np.cos(a) * d, np.sin(a) * d, h))
    for j in range(nv - 1):
        for i in range(nu - 1): q = j * nu + i; F.append((q, q + 1, q + nu + 1, q + nu))
    me = bpy.data.meshes.new('bukit'); me.from_pydata(V, [], F); k = N('bukit'); d = k.n('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (0.03, 0.04, 0.03, 1); e = k.n('ShaderNodeEmission'); e.inputs[0].default_value = (*warna, 1); x = k.n('ShaderNodeAddShader'); k.l(d.outputs[0], x.inputs[0]); k.l(e.outputs[0], x.inputs[1]); k.l(x.outputs[0], k.out.inputs[0]); me.materials.append(k.m); masuk(bpy.data.objects.new('bukit', me))
bukit(2250, 330, 0.30, 2.8, 5, (0.010, 0.012, 0.022)); bukit(4200, 760, 0.42, 2.5, 11, (0.028, 0.028, 0.046))

# ---------------- langit ----------------
w = bpy.data.worlds.new('langit'); sc.world = w; w.use_nodes = True; t = w.node_tree; im = bpy.data.images.load(PH + '/langit.hdr'); W0, H0 = im.size
px = np.empty(W0 * H0 * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H0, W0, 4)[..., :3]; atas = px[H0 // 2 + H0 // 90: H0 // 2 + H0 // 9].sum(2).mean(0); atas = np.convolve(np.tile(atas, 3), np.ones(161) / 161, 'same')[W0:2 * W0]
az = (0.5 - atas.argmax() / W0) * 2 * math.pi; print('matahari hdri', math.degrees(az), 'rata atas', px[H0 // 2:].mean((0, 1)), 'maks cakrawala', atas.max() / 3); del px
en = t.nodes.new('ShaderNodeTexEnvironment'); en.image = im; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, az - math.radians(24)); tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], en.inputs[0]); bg = t.nodes['Background']; mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sp.inputs[0]); rp = t.nodes.new('ShaderNodeValToRGB'); t.links.new(sp.outputs[2], rp.inputs[0])
el = rp.color_ramp.elements; el[0].position = 0.0; el[0].color = (1.30, 0.80, 0.52, 1); el[1].position = 0.62; el[1].color = (0.30, 0.50, 0.86, 1); q = el.new(0.14); q.color = (0.95, 0.74, 0.70, 1); q = el.new(0.32); q.color = (0.52, 0.62, 0.86, 1); t.links.new(rp.outputs[0], mx.inputs[7]); t.links.new(en.outputs[0], mx.inputs[6]); t.links.new(mx.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = 0.17; bg.name = 'LANGIT'

# ---------------- lampu ----------------
def titik(p, watt, r=0.06, warna=W, tipe='POINT', arah=None, sudut=60, lembut=0.6):
    l = bpy.data.lights.new('lampu', tipe); l.energy = watt; l.color = warna; l.shadow_soft_size = r; o = masuk(bpy.data.objects.new('lampu', l)); o.location = p; o.visible_camera = o.visible_transmission = o.visible_glossy = False
    if tipe == 'SPOT': l.spot_size = math.radians(sudut); l.spot_blend = lembut; o.rotation_euler = arah.to_track_quat('-Z', 'Y').to_euler()
naik = lambda x, y, z, watt: titik(P(x, y, z), watt * 7, 0.03, tipe='SPOT', arah=P(0, 1, -0.10), sudut=58, lembut=0.9)
for x in (-7.5, -6.18 + 1.18, -2.75, 2.75, 5.0, 7.5): naik(x, 3.55, 0.62, 28); naik(x, 7.05, 0.55, 26)
for x in (-2.18, 2.18): naik(x, 3.55, 1.05, 45)
for x in (-7.5, -2.5, 2.5, 7.5): naik(x, 0.08, 0.62, 16)
for x in (-13.4, -11.62, -9.78, -8.0): naik(x, 0.12, -0.5, 16); naik(x, 3.5, -0.6, 18)
for bx in (-5, 5):
    for y in (6.0, 9.5): titik(P(bx, y, -1.7), 95, 0.2)
titik(P(0, 8.2, -1.4), 200, 0.35); titik(P(0, 5.2, -1.8), 60, 0.2)
for y in (2.5, 5.9): titik(P(-12.2, y, -2.6), 60, 0.2); titik(P(-9.2, y, -2.6), 60, 0.2)
for bx in (-5, 0, 5): titik(P(bx, 2.35, -3.2), 85, 0.18); titik(P(bx, 2.6, -1.3), 35, 0.12)
for x in (-7.5, -2.5, 2.5, 7.5): titik(P(x, 2.1, 0.66), 24, 0.04)
for x in (-11.62, -9.78): titik(P(x, 2.12, -0.50), 24, 0.04)
for x in (-5, 5):
    for y in (5.2, 8.7): titik(P(x, y, 0.48), 20, 0.04)
for x in (-3.6, -0.6, 2.4, 5.4, 8.0): titik(P(x, -0.55, 4.55), 34, 0.09, (0.55, 0.93, 1.0))
for x, z in ((-1.5, 8.2), (2.2, 9.0), (6, 8.1)): titik(P(x, -0.7, z), 26, 0.09, (0.55, 0.93, 1.0))
for x, z in ((-4.6, 9.4), (-5.9, 5.0), (8.6, 10.3), (-8.6, 6.4), (3.0, 3.3), (8.3, 3.2), (-3.6, 8.6), (-1.6, 10.2), (1.6, 10.6), (4.6, 10.5), (7.2, 9.4), (-4.9, 3.4), (0, 3.3)): titik(P(x, 0.27, z), 14, 0.025, (1, 0.5, 0.18))
for x, z in ((-9.6, 4), (-9.8, 8.5), (-10.4, 1.6), (-6, 12.4), (10.4, 10.8), (-12, 2.2), (-3.6, 2.4), (3.6, 2.4), (-13.8, 1), (-9.5, 11.6), (-3, 13), (4.5, 12.6), (9.8, 13.5)): naik(x, 0.02, z + 0.5, 12)
titik(P(-15.6, 1.95, 9.2), 30, 0.1)
for x, tx, w in ((-10.5, -10.5, 900), (-7.6, -4, 1300), (0.5, 0, 1500), (9.0, 5, 1300)):  # lampu sorot taman ke fasad
    z = 11.6 if x > -9 else 6.5; titik(P(x, 0.35, z), w, 0.12, (1.0, 0.62, 0.32), 'SPOT', P(tx, 6.3, 0) - P(x, 0.35, z), 62, 0.9)
for i in range(16): titik(P(-12 + i * 1.62, 1.1, 12.4 + (i * 2.4) % 7), 34, 0.12, (1.0, 0.68, 0.38))  # lampu taman rendah

# ---------------- kamera & render ----------------
cam = bpy.data.cameras.new('kamera'); o = masuk(bpy.data.objects.new('kamera', cam)); sc.camera = o; cam.clip_start = 0.05; cam.clip_end = 20000
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.03; cy.max_bounces = 10; cy.diffuse_bounces = 4; cy.glossy_bounces = 4; cy.transmission_bounces = 6; cy.transparent_max_bounces = 16
cy.sample_clamp_indirect = 6; cy.caustics_reflective = False; cy.caustics_refractive = False; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_prefilter = 'ACCURATE'; cy.use_light_tree = True
sc.render.use_persistent_data = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=KELUAR); print('SELESAI', len(bpy.data.objects))
