"""Pohon dan semak: cabang nyata ditambah kartu gugusan daun. Tekstur kartunya (atlas `gugus`) dilukis src/adegan/prosedural/lukis-daun.ts.
Titik asal di pangkal batang, satuan meter; tajuk berjari-jari sekitar 1,75 m. Menulis GLB sendiri karena datanya khusus:
  COLOR_0 = (cahaya matahari yang lolos tajuk, langit yang terlihat, acak per kartu atau rona kulit kayu, 1)
  _DATA   = (1, 1 bila kayu, lentur tertiup angin 0..1, 1 bila berganti warna di musim gugur)
Terangnya dipanggang untuk matahari dari ARAH_SURYA (cahaya.ts), jadi pohon hanya boleh diputar sedikit (di bawah 40 derajat).
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *
SURYA = V(.3, 1, .62).normalized()
KOLOM, BARIS = 4, 2                       # atlas; sel dihitung dari kiri bawah, sama dengan SEL di lukis-daun.ts
SEL = {'lebar': 0, 'halus': 1, 'jarum': 2, 'semak': 3}
LANGIT = [V(math.cos(i * 2.4) * math.sqrt(1 - y * y), y, math.sin(i * 2.4) * math.sqrt(1 - y * y)) for i, y in ((i, .12 + .86 * (i + .5) / 14) for i in range(14))]
jepit = lambda x, a=0, b=1: max(a, min(b, x))
class Tanaman:
    def __init__(s, nama, d, gerombol, pekat=.8, kering=1, tinggi=5):
        """gerombol: [(pusat, (rx, ry, rz))], gumpalan daun yang membentuk tajuk dan saling menaungi."""
        s.nama, s.d, s.v, s.ix, s.G, s.pekat, s.kering, s.tinggi, s.r = nama, d, [], [], [(Vector(c), V(*r)) for c, r in gerombol], pekat, kering, tinggi, random.Random(nama)
        s.pusat = sum((c for c, _ in s.G), V(0, 0, 0)) / len(s.G)
    def tembus(s, p, a):
        """Bagian cahaya dari arah a yang sampai di p sesudah melewati gumpalan."""
        t = 0
        for c, r in s.G:
            q = V(*((p[k] - c[k]) / r[k] for k in range(3))); u = V(*(a[k] / r[k] for k in range(3))); A = u.dot(u); B = q.dot(u); C = q.dot(q) - 1; D = B * B - A * C
            if D > 0: k = math.sqrt(D); t += max(0, (-B + k) / A) - max(0, (-B - k) / A)
        return math.exp(-s.pekat * t)
    def titik(s, p, n, uv, acak, kayu, lentur):
        o = p + n * .05; surya = s.tembus(o, SURYA); langit = sum(s.tembus(o, a) * (.4 + a.y) for a in LANGIT) / sum(.4 + a.y for a in LANGIT)
        s.v.append((p, n.normalized(), uv, (surya, langit, acak, 1), (1, kayu, lentur, s.kering))); return len(s.v) - 1
    def muka(s, a, b, c):
        n = (s.v[b][0] - s.v[a][0]).cross(s.v[c][0] - s.v[a][0])
        if n.length > 1e-7: s.ix += [a, b, c] if n.dot(s.v[a][1] + s.v[b][1] + s.v[c][1]) >= 0 else [a, c, b]
    def kayu(s, titik, r0, r1, sisi, rona=0, kaki=0):
        """Batang atau cabang mengikuti garis patah; kaki = pelebaran di pangkal."""
        P = [Vector(q) for q in titik]; C = []; u = None
        for i, q in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = t.orthogonal().normalized() if u is None else (u - t * u.dot(t)).normalized(); w = t.cross(u)
            k = i / (len(P) - 1); r = r0 + (r1 - r0) * k ** .8 + (kaki if i == 0 else 0)
            C.append([s.titik(q + (u * math.cos(6.2832 * j / sisi) + w * math.sin(6.2832 * j / sisi)) * r, u * math.cos(6.2832 * j / sisi) + w * math.sin(6.2832 * j / sisi), (j / sisi, jepit(q.y / 6)), rona, 1, .5 * jepit(q.y / s.tinggi) ** 1.6) for j in range(sisi)])
        for a, b in zip(C, C[1:]):
            for j in range(sisi): k = (j + 1) % sisi; s.muka(a[j], a[k], b[k]); s.muka(a[j], b[k], b[j])
    def kartu(s, p, atas, muka, lebar, tinggi, sel, normal, acak=None, dasar=.5):
        """Satu segi empat; `atas` = arah tumbuh, `dasar` = bagian tinggi yang ada di bawah p. normal(q) = arah cahaya di titik q."""
        atas = atas.normalized(); x = atas.cross(muka).normalized(); acak = s.r.random() if acak is None else acak; k0, b0 = sel % KOLOM, sel // KOLOM; L = []
        cermin = s.r.random() < .5
        for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)):
            q = p + x * (i - .5) * lebar + atas * (j - dasar) * tinggi; u = .985 if (i == 1) != cermin else .015
            L.append(s.titik(q, normal(q), ((k0 + u) / KOLOM, (b0 + (.985 if j else .015)) / BARIS), acak, 0, jepit(.5 * jepit(q.y / s.tinggi) ** 1.6 + .1 + .28 * j)))
        s.muka(L[0], L[1], L[2]); s.muka(L[0], L[2], L[3])
    def daun(s, banyak, besar, sel, gantung=0):
        """Menebar kartu di kulit tiap gumpalan, sebanding luasnya; yang terkubur di gumpalan lain dilewati."""
        r = s.r; bobot = [q[0] * q[1] + q[1] * q[2] + q[0] * q[2] for _, q in s.G]; n = coba = 0
        while n < banyak and coba < banyak * 30:
            coba += 1; i = r.choices(range(len(s.G)), bobot)[0]; c, R = s.G[i]; y = r.uniform(-.75, 1); t = r.uniform(0, 6.2832); q = math.sqrt(1 - y * y); a = V(q * math.cos(t), y, q * math.sin(t))
            k = 1 - .42 * r.random() ** 1.7; p = c + V(*(a[m] * R[m] * k for m in range(3)))
            if any(j != i and sum(((p[m] - g[m]) / e[m]) ** 2 for m in range(3)) < .5 for j, (g, e) in enumerate(s.G)): continue
            acak = V(r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)); atas = a * .45 + V(0, .5 - gantung, 0) + acak * .8
            muka = (a + acak.cross(a) * .55 + V(0, .5, 0)) if r.random() < .82 else acak.cross(atas) + a * .2
            if atas.cross(muka).length < .05: continue
            b = besar * r.uniform(.78, 1.25) * (.82 + .18 * min(1.4, R.x / .75))
            s.kartu(p, atas, muka, b, b, sel, lambda v, c=c: ((v - c).normalized() * .75 + (v - s.pusat).normalized() * .55 + V(0, .3, 0))); n += 1

def melengkung(a, b, naik, n, r, goyang=.06):
    """Garis cabang dari a ke b yang dulu naik lalu melebar."""
    a, b = Vector(a), Vector(b); m = a.lerp(b, .45) + V(0, naik, 0); return [a.lerp(m, t).lerp(m.lerp(b, t), t) + (V(r.uniform(-goyang, goyang), 0, r.uniform(-goyang, goyang)) if 0 < i < n else V(0, 0, 0)) for i, t in ((i, i / n) for i in range(n + 1))]
def kerangka(s, batang, r0, r1, rona, cabang, tebal=.055, naik=.12):
    """Batang utama lalu cabang ke pusat gumpalan. cabang = [(tinggi pangkal di batang, indeks gumpalan)]."""
    d = s.d; s.kayu(batang if d < 2 else batang[::2] + ([batang[-1]] if len(batang) % 2 == 0 else []), r0, r1, (8, 6, 4)[d], rona, r0 * .55); B = [Vector(q) for q in batang]
    def di(y):
        for a, b in zip(B, B[1:]):
            if a.y <= y <= b.y: return a.lerp(b, (y - a.y) / (b.y - a.y))
        return B[-1]
    for y, i in cabang:
        c, R = s.G[i]; s.kayu(melengkung(di(y), c + V(0, R.y * .15, 0), naik, (4, 3, 2)[d], s.r), tebal, .018, (5, 4, 3)[d], rona)
        if d == 0:
            for _ in range(3): a = V(s.r.uniform(-1, 1), s.r.uniform(-.1, 1), s.r.uniform(-1, 1)).normalized(); s.kayu([c.lerp(di(y), .3), c + V(*(a[m] * R[m] * .85 for m in range(3)))], .022, .008, 3, rona)
def cincin(n, jari, y, r, acak, mula=0, olah=.12, tipis=.85):
    return [((math.cos(t) * j, y + acak.uniform(-olah, olah) * 1.6, math.sin(t) * j), (k, k * tipis, k)) for t, j, k in ((mula + i * 6.2832 / n + acak.uniform(-.22, .22), jari * acak.uniform(1 - olah, 1 + olah), r * acak.uniform(.84, 1.16)) for i in range(n))]

def rindang(nama, d):      # tajuk lebar bertingkat, dahan merentang
    q = random.Random(11); G = cincin(6, 1.22, 3.05, .72, q, .3, .16, .74) + cincin(3, .62, 3.86, .74, q, 1.2, .14, .78) + [((.05, 3.2, .05), (.7, .5, .7))]
    s = Tanaman(nama, d, G, 1.25, 1, 4.6); kerangka(s, [(0, -.15, 0), (.05, .45, .02), (-.03, 1.05, .03), (.02, 1.65, 0), (.04, 2.5, .03)], .17, .09, .08, [(1.35, 0), (1.6, 1), (1.45, 2), (1.75, 3), (1.5, 4), (1.8, 5), (2.2, 6), (2.4, 7), (2.3, 8)], .07, .1)
    s.daun((400, 210, 120)[d], (.6, .78, .98)[d], SEL['lebar']); return s
def bulat(nama, d):        # tajuk bulat telur yang tidak rata, seperti maple
    q = random.Random(23); G = cincin(5, .86, 2.55, .7, q, 0, .16, .82) + cincin(4, .7, 3.45, .7, q, .7, .15, .85) + [((.12, 4.25, -.05), (.62, .62, .62)), ((-.05, 2.95, 0), (.7, .8, .7))]
    s = Tanaman(nama, d, G, 1.2, 1, 5); kerangka(s, [(0, -.15, 0), (.03, .5, 0), (-.03, 1.2, .03), (.03, 2.1, .02), (.02, 3.1, 0), (.08, 4, -.03)], .13, .04, .15, [(1.2, 0), (1.4, 1), (1.25, 2), (1.5, 3), (1.35, 4), (2.2, 5), (2.4, 6), (2.3, 7), (2.5, 8)], .05, .02)
    s.daun((400, 210, 120)[d], (.56, .74, .94)[d], SEL['lebar']); return s
def tinggi(nama, d):       # betula: batang putih ramping, daun halus menggantung
    q = random.Random(37); G = [((math.cos(i * 2.4) * (.62 - .055 * i), 1.95 + i * .42, math.sin(i * 2.4) * (.62 - .055 * i)), ((.56 - .03 * i) * k, (.6 - .02 * i) * k, (.56 - .03 * i) * k)) for i, k in ((i, q.uniform(.88, 1.14)) for i in range(9))]
    s = Tanaman(nama, d, G, 1.15, 1, 6); kerangka(s, [(0, -.15, 0), (.03, .8, .02), (-.02, 1.8, 0), (.03, 2.9, .03), (0, 4, 0), (.02, 5.2, .02)], .085, .022, 1, [(1.5 + i * .42, i) for i in range(8)], .028, .06)
    s.daun((360, 190, 104)[d], (.5, .66, .84)[d], SEL['halus'], .75); return s
def sakura(nama, d):       # pendek, dahan rendah menyebar, tajuk payung bergelombang
    q = random.Random(53); G = cincin(6, 1.2, 2.45, .62, q, .5, .18, .62) + cincin(4, .55, 3.0, .64, q, 0, .16, .68)
    s = Tanaman(nama, d, G, 1.15, 1, 3.8); kerangka(s, [(0, -.15, 0), (.06, .4, .03), (-.03, .95, 0), (.05, 1.5, .04)], .14, .08, .3, [(.85, 0), (1, 1), (.9, 2), (1.05, 3), (.95, 4), (1.1, 5), (1.45, 6), (1.4, 7), (1.45, 8), (1.4, 9)], .06, .2)
    s.daun((380, 200, 116)[d], (.5, .66, .84)[d], SEL['halus'], .1); return s
def cemara(nama, d):       # selalu hijau; dahan bertingkat yang merunduk
    T = 5.6; G = [((0, .75 + (T - .8) * k, 0), (1.22 * (1 - k) + .12, 0.3, 1.22 * (1 - k) + .12)) for k in (i / 7 for i in range(8))]
    s = Tanaman(nama, d, G, 1.5, 0, 6); q = s.r; s.kayu([(0, -.15, 0), (.02, 1.5, 0), (0, T - .1, 0)], .12, .015, (7, 5, 4)[d], .1, .05); tingkat = (12, 9, 7)[d]
    for i in range(tingkat):
        k = i / (tingkat - 1); y = .55 + (T - .72) * k ** .94; L = (1.42 * (1 - k) ** .85 + .24) * (1.1 if i % 2 else .92) * (1, 1.04, 1.12)[d]; n = round((10, 8, 7)[d] * (1 - k) + 4 * k)
        for j in range(n):
            t = i * 1.3 + (j + q.uniform(-.25, .25)) * 6.2832 / n; a = V(math.cos(t), 0, math.sin(t)); l = L * q.uniform(.76, 1.14); arah = a + V(0, -.34 + .75 * k + q.uniform(-.08, .08), 0)
            s.kartu(a * .02 + V(0, y, 0), arah, V(0, 1, 0) + a * .3 + a.cross(V(0, 1, 0)) * q.uniform(-.45, .45), l * (.78, .98, 1.1)[d], l, SEL['jarum'], lambda v, a=a: a * .8 + V(0, .75, 0), None, 0)
    for j in range((3, 3, 2)[d]): t = j * 2.1; s.kartu(V(0, T - .5, 0), V(0, 1, 0), V(math.cos(t), 0, math.sin(t)), .42, .62, SEL['jarum'], lambda v: V(v.x, .6, v.z), None, 0)
    return s
def semak(nama, d):        # belukar rendah tanpa batang terlihat
    G = [((0, .34, 0), (.52, .42, .5)), ((.42, .24, .2), (.38, .32, .36)), ((-.36, .25, .26), (.38, .33, .38)), ((.05, .24, -.4), (.4, .3, .34))]
    s = Tanaman(nama, d, G, 1.5, .8, 1.1); s.daun((96, 52, 28)[d], (.36, .46, .58)[d], SEL['semak'])
    s.v = [(V(p.x, max(p.y, -.04), p.z), n, uv, c, (e[0], e[1], e[2] * .5, e[3])) for p, n, uv, c, e in s.v]; return s

def tulis(berkas, lods):
    """Satu node per LOD, satu primitif; dibaca pemuat aset.ts (COLOR_0 dan _DATA diteruskan apa adanya)."""
    buf = bytearray(); bv, acc, msh, nod = [], [], [], []; f32 = lambda x: struct.unpack('f', struct.pack('f', x))[0]; b8 = lambda x: round(jepit(x) * 255)
    def tambah(b, tipe, komp, n, norma=False, langkah=None, target=34962, **lain):
        while len(buf) % 4: buf.append(0)
        v = dict(buffer=0, byteOffset=len(buf), byteLength=len(b), target=target)
        if langkah: v['byteStride'] = langkah
        bv.append(v); buf.extend(b); acc.append(dict(bufferView=len(bv) - 1, componentType=komp, count=n, type=tipe, **({'normalized': True} if norma else {}), **lain)); return len(acc) - 1
    for s in lods:
        n = len(s.v); P = [[f32(x) for x in q[0]] for q in s.v]
        at = {'POSITION': tambah(b''.join(struct.pack('<3f', *p) for p in P), 'VEC3', 5126, n, min=[min(p[k] for p in P) for k in range(3)], max=[max(p[k] for p in P) for k in range(3)]),
              'NORMAL': tambah(b''.join(struct.pack('<4b', *(round(jepit(x, -1) * 127) for x in q[1]), 0) for q in s.v), 'VEC3', 5120, n, True, 4),
              'TEXCOORD_0': tambah(b''.join(struct.pack('<2f', *q[2]) for q in s.v), 'VEC2', 5126, n),
              'COLOR_0': tambah(b''.join(struct.pack('<4B', *map(b8, q[3])) for q in s.v), 'VEC4', 5121, n, True),
              '_DATA': tambah(b''.join(struct.pack('<4B', *map(b8, q[4])) for q in s.v), 'VEC4', 5121, n, True)}
        k = tambah(struct.pack(f'<{len(s.ix)}H', *s.ix), 'SCALAR', 5123, len(s.ix), target=34963); nama = f'{s.nama}_LOD{s.d}'
        msh.append(dict(name=nama, primitives=[dict(attributes=at, indices=k, material=0)])); nod.append(dict(name=nama, mesh=len(msh) - 1))
    while len(buf) % 4: buf.append(0)
    g = dict(asset=dict(version='2.0', generator='aset/blender/pohon.py'), scene=0, scenes=[dict(nodes=list(range(len(nod))))], nodes=nod, meshes=msh, materials=[dict(name='daun', doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.9))], accessors=acc, bufferViews=bv, buffers=[dict(byteLength=len(buf))])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(berkas, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(buf), b'BIN\0') + buf)
for nama, fn in {'pohon-bulat': bulat, 'pohon-rindang': rindang, 'pohon-tinggi': tinggi, 'pohon-sakura': sakura, 'pohon-cemara': cemara, 'semak': semak}.items():
    if ARG.hanya and nama not in ARG.hanya.split(','): continue
    L = [fn(nama, d) for d in range(3)]; f = os.path.join(KELUAR, nama + '.glb'); tulis(f, L)
    print('ASET', nama, 'segitiga', [len(s.ix) // 3 for s in L], 'titik', [len(s.v) for s in L], os.path.getsize(f) // 1024, 'KB', flush=True)
