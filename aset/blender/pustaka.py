"""Pustaka bentuk untuk maket terminal. Semua koordinat memakai sumbu glTF: x, y (atas), z. 1 unit = 1 m.

Pemakaian tiap skrip kelompok:
  blender -b --factory-startup -P keamanan.py -- [--detail 1.0] [--hanya xray,baki] [--warna verteks|material]
                                                 [--tanpa-lembar] [--sampel 24] [--lebar 1700]
--detail menskalakan jumlah sisi benda bulat; segmen bevel per LOD ada di SEG.
"""
import bpy, bmesh, math, sys, os, argparse, random, json, struct
from mathutils.bvhtree import BVHTree
from mathutils import Vector, Matrix, noise
from mathutils.geometry import tessellate_polygon

AKAR = os.path.dirname(os.path.abspath(__file__))
KELUAR = os.path.normpath(os.path.join(AKAR, '..', '..', 'public', 'model'))
WARNA = {'putih': '#FFFFFF', 'biru': '#6EC6F0', 'biru-tua': '#2B5D8A', 'kuning': '#FFCB52', 'koral': '#DB4A36',
         'kaca': '#CBEAFA', 'karet': '#2B3940', 'ban': '#73899A', 'logam': '#D8E2E9', 'abu': '#F3F8FB', 'daun': '#93BF9A', 'batang': '#9A7C62', 'kulit': '#D9A982'}
KASAR = {'putih': .55, 'biru': .4, 'biru-tua': .25, 'kaca': .05, 'karet': .85, 'ban': .7, 'logam': .35, 'daun': .9, 'batang': .9, 'kuning': .4, 'koral': .4, 'cat': .25, 'kulit': .7}
# Di GLB: '*' menjadi bahan `warna-instance` (putih), '!' menjadi `menyala` (warna dasar tetap warna perannya).
# Akhiran nama peran: '*' = memakai warna instance (dasar putih), '!' = menyala. Contoh 'putih*', 'biru!'
def peran(m): return m.rstrip('*!')
SEG = (2, 1, 0, 0)            # segmen bevel per LOD
FAKTOR = (1, .55, .34, .25)     # pengali sisi benda bulat per LOD

p = argparse.ArgumentParser()
p.add_argument('--detail', type=float, default=1); p.add_argument('--hanya', default=''); p.add_argument('--keluar', default=''); p.add_argument('--rakit', action='store_true')
p.add_argument('--tanpa-lembar', action='store_true')
p.add_argument('--sampel', type=int, default=24); p.add_argument('--lebar', type=int, default=1700)
ARG = p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

KELUAR = ARG.keluar or KELUAR
V = lambda *a: Vector(a)
def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]

def bahan(n):
    m = bpy.data.materials.get(n)
    if m: return m
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(WARNA.get(n, '#FFFFFF')), 1)
    b.inputs['Roughness'].default_value = KASAR.get(n, .6)
    b.inputs['Metallic'].default_value = .3 if n == 'logam' else 0
    m.use_backface_culling = True
    if n == 'kaca':
        b.inputs['Alpha'].default_value = .45; m.surface_render_method = 'BLENDED'; m.use_backface_culling = False
    if n == 'warna-verteks':
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
        m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    return m

def nama_bahan(m):
    r = peran(m); return ('warna-instance', '#FFFFFF') if '*' in m else ('menyala', WARNA[r]) if '!' in m else (r, WARNA[r])

def segi_bulat(sx, sz, r, k):
    """Titik persegi bersudut bulat (a, b), berlawanan jarum jam."""
    r = min(r, sx / 2 - 1e-4, sz / 2 - 1e-4); o = []
    if k < 1 or r <= 0: return [(sx / 2, sz / 2), (-sx / 2, sz / 2), (-sx / 2, -sz / 2), (sx / 2, -sz / 2)]
    for q, (ex, ez) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for i in range(k + 1):
            t = math.pi / 2 * (q + i / k)
            o.append((ex * (sx / 2 - r) + r * math.cos(t), ez * (sz / 2 - r) + r * math.sin(t)))
    return o

def lengkung(pts, r, k):
    """Membulatkan sudut garis patah 3D."""
    pts = [Vector(q) for q in pts]
    if k < 1: return pts
    o = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        u, w = (a - b), (c - b); s = min(r, u.length * .49, w.length * .49); u = b + u.normalized() * s; w = b + w.normalized() * s
        for i in range(k + 1):
            t = i / k; o.append(u * (1 - t) ** 2 + b * 2 * t * (1 - t) + w * t * t)
    return o + [pts[-1]]

class Aset:
    def __init__(s, nama, d):
        s.nama, s.d, s.v, s.f, s.T, s.lantai, s.uv, s.bobot, s.ao_min, s.w = nama, d, [], [], Matrix.Identity(4), True, False, None, 0, {}   # f: (indeks, bahan, sudut halus, normal khusus)
    def n(s, dasar, min_=5): return max(min_, round(dasar * FAKTOR[s.d] * ARG.detail))
    def masuk(s, vs, fs, mat, halus=52, normal=None):
        o = len(s.v); s.v += [s.T @ Vector(q) for q in vs]
        if s.bobot:
            for i in range(o, len(s.v)): s.w[i] = s.bobot(s.v[i])
        for i, f in enumerate(fs):
            m = mat(i) if callable(mat) else mat
            if m: s.f.append(([o + j for j in f], m, halus, normal))
    def _bm(s, bm, mat, halus=52):
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update()
        s.masuk([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], mat, halus); bm.free()
    def _bevel(s, bm, r, seg, tepi=None):
        seg = SEG[s.d] if seg is None else seg
        if r <= 0 or seg <= 0: return
        e = bm.edges if tepi is None else [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized()['xyz'.index(tepi)]) > .99]
        bmesh.ops.bevel(bm, geom=list(e), offset=r, offset_type='OFFSET', segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    def kotak(s, mat, x, y, z, sx, sy, sz, r=.012, seg=None, tepi=None, putar=None, bentuk=None):
        """y = alas. putar = ('x|y|z', derajat) terhadap pusat. bentuk(v) mengubah titik lokal."""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = V(v.co.x * sx, v.co.y * sy, v.co.z * sz)
            if bentuk: v.co = Vector(bentuk(v.co))
        s._bevel(bm, min(r, sx * .45, sy * .45, sz * .45), seg, tepi)
        M = Matrix.Translation((x, y + sy / 2, z))
        if putar: M = M @ Matrix.Rotation(math.radians(putar[1]), 4, putar[0].upper())
        bm.transform(M); s._bm(bm, mat)
    def prisma(s, mat, garis, t0, t1, bidang='xy', r=.012, seg=None, tepi=None, putar=None):
        """Bidang 2D ditebalkan. bidang xy -> tebal z; zy -> tebal x; xz -> tebal y."""
        P = {'xy': lambda a, b, t: (a, b, t), 'zy': lambda a, b, t: (t, b, a), 'xz': lambda a, b, t: (a, t, b)}[bidang]
        bm = bmesh.new(); A = [bm.verts.new(P(a, b, t0)) for a, b in garis]; B = [bm.verts.new(P(a, b, t1)) for a, b in garis]
        bm.faces.new(A); bm.faces.new(B[::-1]); k = len(A)
        for i in range(k): bm.faces.new((A[i], B[i], B[(i + 1) % k], A[(i + 1) % k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); s._bevel(bm, r, seg, tepi)
        s._bm(bm, mat)
    def loft(s, mat, cincin, tutup=(True, True), tertutup=True, halus=52, matfn=None, tutup_mat=None, balik=None):
        k = len(cincin[0]); vs = [q for c in cincin for q in c]; fs = []; ms = []
        for i in range(len(cincin) - 1):
            for j in range(k if tertutup else k - 1):
                f = [i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j]
                fs.append(f); ms.append(matfn(i, j) if matfn else mat)
        for a, g in ((0, tutup[0]), (len(cincin) - 1, tutup[1])):
            if g: fs.append([a * k + j for j in range(k)][::-1 if a == 0 else 1]); ms.append(tutup_mat or mat)
        # Arah luar: samakan dengan bmesh, lalu buang muka tanpa bahan
        bm = bmesh.new(); B = [bm.verts.new(q) for q in vs]; L = bm.faces.layers.int.new('m'); nm = sorted({m for m in ms if m})
        for f, m in zip(fs, ms):
            q = [];
            for i in f:
                if not q or (B[i].co - q[-1].co).length > 1e-6: q.append(B[i])
            if len(q) > 2 and (q[0].co - q[-1].co).length < 1e-6: q.pop()
            if len(set(q)) > 2:
                try: bm.faces.new(q)[L] = nm.index(m) if m else -1
                except ValueError: pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        if balik is None: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        elif balik: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.verts.index_update(); F = [f for f in bm.faces if f[L] >= 0]
        s.masuk([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in F], lambda i, M=[nm[f[L]] for f in F]: M[i], halus); bm.free()
    def putaran(s, mat, p0, arah, profil, n=16, halus=62, tutup=(True, True), matfn=None, tutup_mat=None, fase=.5):
        """Benda putar: profil [(jarak sepanjang arah, jari-jari)]."""
        arah = Vector(arah).normalized(); u = arah.orthogonal().normalized()
        for c in (V(0, 1, 0), V(0, 0, 1)):
            if abs(arah.dot(c)) < .5: u = (c - arah * arah.dot(c)).normalized(); break
        w = arah.cross(u); p0 = Vector(p0)
        C = [[p0 + arah * t + (u * math.cos(2 * math.pi * (j + fase) / n) + w * math.sin(2 * math.pi * (j + fase) / n)) * r for j in range(n)] for t, r in profil]
        s.loft(mat, C, (tutup[0] and profil[0][1] > 1e-5, tutup[1] and profil[-1][1] > 1e-5), True, halus, matfn, tutup_mat)
    def silinder(s, mat, p0, p1, r, n=16, b=0, r1=None, tutup=(True, True), min_=5):
        p0, p1 = Vector(p0), Vector(p1); L = (p1 - p0).length; r1 = r if r1 is None else r1; k = SEG[s.d]
        if b and k:
            a = [(b * (1 - math.cos(math.pi / 2 * i / k)), r - b + b * math.sin(math.pi / 2 * i / k)) for i in range(k + 1)]
            c = [(L - t, q - r + r1) for t, q in a[::-1]]; pr = a + c
        else: pr = [(0, r), (L, r1)]
        s.putaran(mat, p0, p1 - p0, pr, s.n(n, min_), tutup=tutup)
    def tabung(s, mat, pts, r, n=8, tutup=True, min_=4):
        pts = [Vector(q) for q in pts]; n = s.n(n, min_); C = []; u = None
        for i, q in enumerate(pts):
            a = (q - pts[i - 1]).normalized() if i else (pts[1] - q).normalized()
            b = (pts[i + 1] - q).normalized() if i < len(pts) - 1 else a
            t = (a + b).normalized(); k = 1 / max(.5, math.sqrt((1 + a.dot(b)) / 2))
            u = t.orthogonal().normalized() if u is None else (u - t * u.dot(t)).normalized(); w = t.cross(u)
            C.append([q + (u * math.cos(2 * math.pi * j / n) + w * math.sin(2 * math.pi * j / n)) * r * (k if j % 2 or n > 4 else 1) for j in range(n)])
        s.loft(mat, C, (tutup, tutup), True, 65)
    def bola(s, mat, c, r, sub=2, acak=0, frek=1.5, benih=0, bawah=None):
        """Bola segitiga berderau; r angka atau (rx, ry, rz). bawah = ratakan titik di bawah pecahan ini."""
        r = V(r, r, r) if isinstance(r, (int, float)) else Vector(r); c = Vector(c); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        for v in bm.verts:
            q = v.co.copy(); k = 1 + acak * (noise.noise(q * frek + V(benih * 7.3, benih * 3.1, 0)) * 1.6 + noise.noise(q * frek * 2.7 + V(0, benih * 5.7, 4)) * .8)
            if bawah is not None and q.y < bawah: q.y = bawah + (q.y - bawah) * .35
            v.co = c + V(q.x * r.x, q.y * r.y, q.z * r.z) * k
        s._bm(bm, mat, 80)
    def jadi(s):
        """Menyusun mesh segitiga dengan normal berbobot luas, UV proyeksi kotak (meter), dan bahan per peran."""
        F = []
        for f, m, h, nk in s.f:
            q = [s.v[i] for i in f]; nn = Vector()
            for a, b in zip(q, q[1:] + q[:1]): nn += a.cross(b)
            A = nn.length / 2
            if A < 1e-8: continue
            nn.normalize()
            if nn.y < -.95 and max(v.y for v in q) < .02: continue      # alas yang menempel lantai
            F.append((f, m, math.cos(math.radians(h)), nk, nn, A))
        tepi = {}
        for i, e in enumerate(F):
            for j in e[0]: tepi.setdefault(j, []).append(i)
        def normal(i, j):
            f, m, h, nk, nn, A = F[i]
            if nk: return nk(s.v[j])
            L = sorted(((F[k][5], F[k][4]) for k in tepi[j] if F[k][4].dot(nn) >= h), key=lambda q: -q[0])
            if len(L) > 1:
                lain = [q for q in L if q[1].dot(L[0][1]) < .9999]
                if lain and L[0][0] > 3 * lain[0][0]: return L[0][1]
            r = Vector()
            for a, q in L: r += q * a
            return r.normalized()
        T3, P3, N3, U3, M3 = [], [], [], [], []       # per segitiga: indeks titik, dst.
        for i, (f, m, h, nk, nn, A) in enumerate(F):
            q = [s.v[j] for j in f]
            if len(f) == 3: T = [(0, 1, 2)]
            elif len(f) == 4:
                T = [(0, 1, 2), (0, 2, 3)] if (q[0] - q[2]).length <= (q[1] - q[3]).length else [(0, 1, 3), (1, 2, 3)]
                if any((q[b] - q[a]).cross(q[c] - q[a]).dot(nn) <= 0 for a, b, c in T): T = [(0, 1, 2), (0, 2, 3)] if T[0] == (0, 1, 3) else [(0, 1, 3), (1, 2, 3)]
            else: T = tessellate_polygon([q])
            N = [normal(i, j) for j in f]; ax = max(range(3), key=lambda k: abs(nn[k])); a, b = [(2, 1), (0, 2), (0, 1)][ax]
            for t in T:
                g = (q[t[1]] - q[t[0]]).cross(q[t[2]] - q[t[0]])
                if g.length < 2e-9: continue
                if g.dot(nn) < 0: t = (t[0], t[2], t[1])
                T3.append([f[k] for k in t]); N3.append([N[k] for k in t]); U3.append([(q[k][a], q[k][b]) for k in t]); M3.append(m)
        # AO per titik: sinar ke belahan atas, lantai y = 0 ikut menutupi
        pk = s.v; dim = max(max(v[k] for v in pk) - min(v[k] for v in pk) for k in range(3)); jauh = min(1.6, max(.12, dim * .3))
        pohon = BVHTree.FromPolygons(pk, T3); acak = random.Random(7); K = 40 if s.d < 2 else 24; arah = []
        for i in range(K):
            z = math.sqrt((i + .5) / K); t = i * 2.39996; r = math.sqrt(1 - z * z); arah.append(V(r * math.cos(t), r * math.sin(t), z))
        simpan = {}
        def ao(j, n):
            k = (j, tuple(round(c * 24) for c in n))
            if k in simpan: return simpan[k]
            u = n.orthogonal().normalized(); w = n.cross(u); o = s.v[j] + n * jauh * .02; tutup = 0; pakai = 0
            for r in arah:
                g = u * r.x + w * r.y + n * r.z; p, nn, _, t = pohon.ray_cast(o, g, jauh)
                if p is not None and nn.dot(g) > 0: continue         # di dalam benda lain, abaikan
                pakai += 1
                if p is not None: tutup += 1 - t / jauh * .6
                elif s.lantai and g.y < -1e-3 and o.y / -g.y < jauh: tutup += (1 - o.y / -g.y / jauh) * .8
            simpan[k] = max(0, min(1, 1 - tutup / pakai)) if pakai > K * .3 else .55
            return simpan[k]
        vi, vb, ix = {}, [], []; slot = sorted({peran(m) for m in M3})
        for t, N, U, m in zip(T3, N3, U3, M3):
            r = peran(m); c = [round(x * 255) for x in lin(WARNA[r])] if '*' not in m else [255] * 3
            for j, n, u in zip(t, N, U):
                q = s.v[j]; bw = s.w.get(j, (0, 0, 1, 0)); g = round((s.ao_min + (1 - s.ao_min) * ao(j, n)) * 255)
                e = (*(round(x, 5) for x in q), *(max(-127, min(127, round(x * 127))) for x in n), *((round(u[0], 4), round(u[1], 4)) if s.uv else (0, 0)), *c, 1 if '*' in m else 0, g,
                     bw[0], bw[1], round(bw[2] * 255), 255 - round(bw[2] * 255), nama_bahan(m))
                if e not in vi: vi[e] = len(vb); vb.append(e)
                ix.append(vi[e])
        s.vb, s.ix, s.slot, s.mat3 = vb, ix, sorted({nama_bahan(m)[0] for m in M3}), M3
        s.lo = [min(v[k] for v in vb) for k in range(3)]; s.hi = [max(v[k] for v in vb) for k in range(3)]
        return s
    def objek(s, contoh='#FFFFFF', ubah=None):
        """Objek Blender untuk lembar kontak; contoh = warna instance percobaan."""
        me = bpy.data.meshes.new(s.nama); bl = lambda v: (v[0], -v[2], v[1]); tri = [s.ix[i:i + 3] for i in range(0, len(s.ix), 3)]
        P = [ubah(v) if ubah else (v[:3], v[3:6]) for v in s.vb]; me.from_pydata([bl(p[0]) for p in P], [], tri); me.materials.append(bahan('warna-verteks')); c = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); k = lin(contoh)
        for i, v in enumerate(s.vb):
            a = .45 + .55 * v[12] / 255; c.data[i].color = (*(x / 255 * a * (k[j] if v[11] else 1) for j, x in enumerate(v[8:11])), 1)
        me.shade_smooth(); me.normals_split_custom_set_from_vertices([bl(p[1]) for p in P])
        o = bpy.data.objects.new(f'{s.nama}_LOD{s.d}', me); bpy.context.scene.collection.objects.link(o); return o

def tulis_glb(berkas, bagian, ekstra=None):
    """Satu GLB, satu node per bagian, satu primitif (dengan verteks sendiri) per bahan.
    Atribut: POSITION f32, NORMAL i8, COLOR_0 u8 = AO di R, G, dan B; TEXCOORD_0 (meter) bila a.uv; _TULANG u8x2 dan _BOBOT unorm8x2 pada orang."""
    buf = bytearray(); bv, acc, msh, nod, mats = [], [], [], [], []
    def tambah(b, tipe, komp, n, norm=False, lo=None, hi=None, target=34962, langkah=None):
        while len(buf) % 4: buf.append(0)
        v = dict(buffer=0, byteOffset=len(buf), byteLength=len(b), target=target)
        if langkah: v['byteStride'] = langkah
        bv.append(v); buf.extend(b); a = dict(bufferView=len(bv) - 1, componentType=komp, count=n, type=tipe)
        if norm: a['normalized'] = True
        if lo: a['min'], a['max'] = lo, hi
        acc.append(a); return len(acc) - 1
    f32 = lambda x: struct.unpack('f', struct.pack('f', x))[0]
    for a in bagian:
        kel = {}; pr = []
        for i in a.ix: kel.setdefault(a.vb[i][17], []).append(i)
        for m, ii in sorted(kel.items()):
            peta = {}; 
            for i in ii: peta.setdefault(i, len(peta))
            W = [a.vb[i] for i in peta]; n = len(W); lo = [f32(min(v[k] for v in W)) for k in range(3)]; hi = [f32(max(v[k] for v in W)) for k in range(3)]
            at = {'POSITION': tambah(b''.join(struct.pack('<3f', *v[:3]) for v in W), 'VEC3', 5126, n, lo=lo, hi=hi),
                  'NORMAL': tambah(b''.join(struct.pack('<4b', *v[3:6], 0) for v in W), 'VEC3', 5120, n, True, langkah=4),
                  'COLOR_0': tambah(b''.join(struct.pack('<4B', v[12], v[12], v[12], 255) for v in W), 'VEC4', 5121, n, True)}
            if a.uv: at['TEXCOORD_0'] = tambah(b''.join(struct.pack('<2f', *v[6:8]) for v in W), 'VEC2', 5126, n)
            if a.w:
                at['_TULANG'] = tambah(b''.join(struct.pack('<4B', *v[13:15], 0, 0) for v in W), 'VEC2', 5121, n, langkah=4)
                at['_BOBOT'] = tambah(b''.join(struct.pack('<4B', *v[15:17], 0, 0) for v in W), 'VEC2', 5121, n, True, langkah=4)
            j, t = ('H', 5123) if n < 65535 else ('I', 5125); k = tambah(struct.pack(f'<{len(ii)}{j}', *(peta[i] for i in ii)), 'SCALAR', t, len(ii), target=34963)
            if m not in mats: mats.append(m)
            pr.append(dict(attributes=at, indices=k, material=mats.index(m)))
        nama = f'{a.nama}_LOD{a.d}'; msh.append(dict(name=nama, primitives=pr)); nod.append(dict(name=nama, mesh=len(msh) - 1))
    def md(m):
        w = [round(x, 5) for x in lin(m[1])]; r = dict(name=m[0], pbrMetallicRoughness=dict(baseColorFactor=[*w, 1], metallicFactor=.8 if m[0] == 'logam' else 0, roughnessFactor=KASAR.get(m[0], .4)))
        if m[0] == 'menyala': r['emissiveFactor'] = w
        if m[0] == 'kaca': r['alphaMode'] = 'BLEND'; r['pbrMetallicRoughness']['baseColorFactor'][3] = .22
        return r
    g = dict(asset=dict(version='2.0', generator='aset/blender/pustaka.py'), scene=0, scenes=[dict(nodes=list(range(len(nod))))], nodes=nod, meshes=msh, materials=[md(n) for n in mats], accessors=acc, bufferViews=bv, buffers=[dict(byteLength=0)])
    if ekstra: g['asset']['extras'] = ekstra
    while len(buf) % 4: buf.append(0)
    g['buffers'][0]['byteLength'] = len(buf); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(berkas, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(buf), b'BIN\0') + buf)

def bersih():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)

def cahaya():
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = ARG.sampel
    sc.cycles.use_denoising = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = 5; sc.cycles.max_bounces = 3
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.86, .93, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .62
    l = bpy.data.lights.new('m', 'SUN'); l.energy = 2.1; l.angle = .06; o = bpy.data.objects.new('m', l); sc.collection.objects.link(o)
    o.rotation_euler = V(35, -60, 110).to_track_quat('Z', 'Y').to_euler()

def lembar(berkas, objek):
    """Lembar kontak: kolom = aset, baris = LOD0, LOD1, LOD2. Tiap aset diskalakan agar mengisi sel."""
    cahaya(); sc = bpy.context.scene
    arah = V(1, -1, .86).normalized(); q = arah.to_track_quat('Z', 'Y'); ka, at = q @ V(1, 0, 0), q @ V(0, 1, 0)
    kedalaman = V(-1, 1, 0).normalized(); sin_e = abs(kedalaman.dot(at)); n = len(objek)
    kol = n if n <= 5 else math.ceil(n / 2); L = len(objek[0][1]); brs = math.ceil(n / kol) * L; S = 1.0
    lantai = bpy.data.meshes.new('l'); lantai.from_pydata([(-99, -99, 0), (99, -99, 0), (99, 99, 0), (-99, 99, 0)], [], [(0, 1, 2, 3)])
    ol = bpy.data.objects.new('l', lantai); m = bpy.data.materials.new('lantai'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (*lin('#DCE8ED'), 1); m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
    lantai.materials.append(m); sc.collection.objects.link(ol)
    hitam = bpy.data.materials.new('teks'); hitam.use_nodes = True; hitam.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.01, .03, .05, 1)
    for i, (nama, lods) in enumerate(objek):
        P = [o0.co for o0 in lods[0].data.vertices]; lx = [v.dot(ka) for v in P]; ly = [v.dot(at) for v in P]
        k = min(.86 / (max(lx) - min(lx)), .74 / (max(ly) - min(ly)))
        for d, o in enumerate(lods):
            r = (i // kol) * L + d; cx, cy = (i % kol - (kol - 1) / 2) * S, -(r - (brs - 1) / 2) * S
            o.scale = (k, k, k); o.location = ka * (cx - k * (max(lx) + min(lx)) / 2) + kedalaman * ((cy - k * (max(ly) + min(ly)) / 2 + .05) / sin_e)
            t = bpy.data.curves.new('t', 'FONT'); t.body = f'{nama}  LOD{d}  {len(o.data.polygons)}'; t.size = .062; t.align_x = 'CENTER'; t.materials.append(hitam)
            to = bpy.data.objects.new('t', t); to.rotation_euler = q.to_euler(); to.location = ka * cx + at * (cy - .47) + arah * 8; to.visible_shadow = False; sc.collection.objects.link(to)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(kol, brs) * S; c.clip_end = 200; co = bpy.data.objects.new('c', c)
    co.location = arah * 60; co.rotation_euler = q.to_euler(); sc.collection.objects.link(co); sc.camera = co
    sc.render.resolution_x = ARG.lebar if kol >= brs else round(ARG.lebar * kol / brs); sc.render.resolution_y = round(sc.render.resolution_x * brs / kol)
    if kol < brs: sc.render.resolution_x, sc.render.resolution_y = round(ARG.lebar * kol / brs), ARG.lebar
    sc.render.filepath = os.path.join(AKAR, 'lembar', berkas + '.png'); bpy.ops.render.render(write_still=True)

def jalankan(kelompok, daftar, ekstra={}, contoh={}, lod=3):
    """daftar: {nama berkas: fungsi(aset, lod) atau {nama mesh: fungsi}}. ekstra ditulis ke asset.extras GLB."""
    hanya = [x for x in ARG.hanya.split(',') if x]; bersih(); os.makedirs(KELUAR, exist_ok=True); semua = []
    for nama, isi in daftar.items():
        if hanya and nama not in hanya: continue
        bagian = []
        for mesh, fn in (isi if isinstance(isi, dict) else {nama: isi}).items():
            lods = []
            for d in range(lod):
                random.seed(mesh); a = Aset(mesh, d); fn(a, d); lods.append(a.jadi())
            bagian += lods; jm = [len(a.ix) // 3 for a in lods]; u = [h - l for l, h in zip(lods[0].lo, lods[0].hi)]
            print('ASET', mesh, '%.2f x %.2f x %.2f m' % tuple(u), 'segitiga', jm, 'titik', [len(a.vb) for a in lods], lods[0].slot, flush=True)
            semua.append((mesh, [a.objek(contoh.get(mesh, contoh.get(nama, '#FFFFFF'))) for a in lods]))
        f = os.path.join(KELUAR, nama + '.glb'); tulis_glb(f, bagian, ekstra.get(nama)); print('  ', nama + '.glb', os.path.getsize(f) // 1024, 'KB', flush=True)
    if not ARG.tanpa_lembar: lembar(kelompok + ('' if not hanya else '-cek'), semua)
