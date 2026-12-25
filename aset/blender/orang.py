"""Orang berbobot tulang + tekstur gerak. Depan = +X. Tulang bernomor ganjil (3, 5, 7, 9) di z positif, sesuai desain-3d.md 3.2."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *
import numpy as np
SENDI = [(.95, 0), (1.10, 0), (1.48, 0), (1.40, .19), (1.40, -.19), (1.12, .21), (1.12, -.21), (.92, .09), (.92, -.09), (.50, .09), (.50, -.09), (0, 0), (.08, .09), (.08, -.09)]     # 11 = koper, 12 dan 13 = telapak
SENDI += [(1.40, -.19), (1.12, -.21), (0, 0), (0, 0)]     # 14 dan 15 = pengganti 4 dan 6 bila memegang gagang koper, 16 = gagang, 17 = ransel
INDUK = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, -1, 9, 10, 1, 14, 11, 1]
KLIP = [('jalan', 1.1), ('jalan-koper', 1.1), ('tunggu', 5), ('maju', 1.6), ('duduk', 7), ('taruh-baki', 3), ('angkat-tangan', 2.5), ('ambil', 3), ('mengetik', 3), ('petugas-xray', 4), ('angkat-koper', 3), ('ponsel', 6),
        ('pindah-tumpu', 9), ('toleh', 8), ('duduk-ponsel', 6), ('duduk-turun', 1.8)]
BINGKAI = 32; GAGANG = V(.06, .985, 0); MASUK = .43     # tengah pegangan pada koper tegak, dan masuknya gagang saat duduk
JARAK = 1.4; MAJU = .8; TURUN = .42     # m per putaran jalan, per langkah maju, dan mundurnya akar saat duduk turun
halus = lambda x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, x)))

# ---------- bentuk ----------
def dua(b0, b1, w1): return (b0, b1, 1 - w1, w1) if w1 <= .5 else (b1, b0, w1, 1 - w1)
def orang(jenis):
    def f(a, d):
        a.lantai = False; a.uv = True; a.ao_min = .45; satu = d > 0
        def B(fn): a.bobot = (lambda v: (lambda t: (t[0], t[0], 1, 0))(fn(v))) if satu else fn
        nb, nl, nk = [(20, 12, 18), (12, 7, 10), (7, 5, 6)][d]
        E = lambda x, y, z, rx, rz, n, p=1: [(x + rx * math.copysign(abs(math.cos(t)) ** p, math.cos(t)), y, z + rz * math.copysign(abs(math.sin(t)) ** p, math.sin(t))) for t in [2 * math.pi * (i + .5) / n for i in range(n)]]
        saring = lambda L, i1, i2: [L[i] for i in (range(len(L)) if d == 0 else i1 if d == 1 else i2)]
        petugas = jenis == 'petugas'; baju = 'putih' if petugas else 'putih*'; hijab = jenis == 'hijab'
        hem = .76 if hijab else .87
        # badan atas
        # Paha dan pinggul mengecil di balik baju, dan keliman ikut paha: celana tidak pernah menembus baju (diukur tests/adegan/tembus-baju.ts)
        keliman = lambda v: halus((.93 - v.y) / .05) * halus((v.x + .04) / .09) * halus((abs(v.z) - .01) / .05)
        def tunik(v):      # baju panjang: keliman depan ikut kedua paha, tengahnya dibagi rata; belakangnya ikut pinggul dan lebih lebar
            if v.y < .82 and v.x > .05: return dua(8, 7, .5 + .5 * math.copysign(halus(abs(v.z) / .09), v.z))
            return dua(0, 7 if v.z > 0 else 8, halus((v.x + .04) / .09) * halus((.95 - v.y) / .075) * halus(abs(v.z) / .05))
        B(lambda v: (tunik(v) if hijab else dua(0, 7 if v.z > 0 else 8, keliman(v))) if v.y < .93 else dua(0, 1, halus((v.y - .93) / .2)))
        lb = (1, 1.03, 1.06)[d]      # sisi sedikit memotong lingkaran; dilebarkan supaya tetap menutup celana
        le = .022 if hijab else 0; T = [(hem, -le, .12 * lb + le, .178 * lb + le / 3), (hem + .012, -le, .127 * lb + le, .186 * lb + le / 3), (.97, .008, .12 * lb, .171 * lb), (1.08, .014, .108, .155), (1.2, .012, .118, .17), (1.31, .004, .122, .188), (1.385, -.006, .108, .196), (1.425, -.012, .09, .172), (1.452, -.012, .07, .118), (1.476, -.006, .052, .058)]
        TB = T[:2] + [(.875, -.004, .134, .182)] + T[2:] if hijab and d == 0 else T      # satu cincin lagi supaya baju panjang melipat rapi di pangkuan
        a.loft(baju, [E(x, y, 0, rx, rz, nb, .86) for y, x, rx, rz in saring(TB, (0, 2, 3, 5, 6, 7, 9), (0, 3, 5, 7, 9))], halus=75)
        if petugas:      # rompi biru tua
            R = [(y, x, rx + .013, rz + .012) for y, x, rx, rz in saring(T, (0, 2, 3, 5, 6, 7, 9), (0, 3, 5, 7, 9)) if y < 1.44]
            a.loft('biru-tua', [E(x, y, 0, rx, rz, nb, .86) for y, x, rx, rz in R], (False, False), halus=75)
            if d < 2: a.loft('kuning', [E(x, y, 0, rx, rz, nb, .86) for y, x, rx, rz in ((1.115, .0134, .128, .1755), (1.155, .0128, .1315, .1805))], (False, False), halus=75)
        # celana
        B(lambda v: (0, 0, 1, 0)); 
        if d < 2: a.loft('biru-tua', [E(0, y, 0, rx, rz, nb, .9) for y, rx, rz in saring([(.83, .07, .1), (.86, .092, .138), (.92, .088, .138), (.97, .06, .1)], (0, 1, 3), ())], halus=75)
        for s, bp, bb in ((1, 7, 9), (-1, 8, 10)):
            B(lambda v: dua(bp, bb, halus((.56 - v.y) / .12)))
            K = [(.95, 0, .058, .045), (.88, .0, .078, .072), (.76, .002, .08, .075), (.62, .004, .066, .063), (.54, .006, .061, .058), (.5, .006, .06, .056), (.45, .003, .06, .056), (.34, -.005, .062, .057), (.2, -.006, .055, .052), (.075, -.004, .054, .052)]
            if d == 2: K[0] = (.9, 0, .05, .042); K[2] = (.8, 0, .076, .068)
            a.loft('biru-tua', [E(x, y, s * (.09 - .006 * (.95 - y)), rx, rz, nl) for y, x, rx, rz in saring(K, (0, 2, 4, 6, 9), (0, 2, 5, 9))], (False, False), halus=75)
            # sepatu
            k = (3, 1, 0)[d]; Z = s * .087; B(lambda v, bk=bb + 3: (bk, bk, 1, 0))
            Q = lambda sx, sz, x, y, r: [(x + p, y, Z + q) for p, q in segi_bulat(sx, sz, r, k)]
            a.loft('karet', [Q(.265, .09, .035, 0, .045), Q(.272, .096, .036, .02, .047), Q(.25, .09, .026, .05, .044), Q(.15, .078, -.012, .088, .036)] if d == 0 else [Q(.265, .094, .035, 0, .045), Q(.25, .09, .03, .045, .04), Q(.13, .075, -.015, .088, .03)] if d == 1 else [Q(.26, .09, .035, 0, 0), Q(.13, .08, -.01, .085, 0)], halus=60)
        # lengan
        for s, ba, bb in ((1, 3, 5), (-1, 4, 6)):
            def bl(v, ba=ba, bb=bb):
                if v.y > 1.3 and abs(v.z) < .19: return dua(1, ba, halus((abs(v.z) - .1) / .09))
                return dua(ba, bb, halus((1.19 - v.y) / .13))
            B(bl)
            L = [(1.446, .158, .02, .024), (1.436, .172, .042, .042), (1.408, .188, .055, .053), (1.36, .2, .056, .052), (1.29, .207, .051, .047), (1.2, .213, .047, .043), (1.13, .216, .045, .041), (1.05, .219, .043, .039), (.95, .223, .037, .034), (.89, .226, .035, .032)]
            tk = lambda y: -.012 * halus((1.4 - y) / .25) + .05 * halus((1.14 - y) / .3)      # siku sedikit menekuk
            a.loft(baju, [E(tk(y), y, s * z, rx, rz, nl) for y, z, rx, rz in saring(L, (0, 2, 4, 6, 9), (1, 3, 6, 9))], halus=75)
            H = [(.9, 0, .026, .021), (.86, .012, .038, .02), (.81, .018, .041, .019), (.765, .018, .03, .015), (.745, .016, .014, .009)]
            a.loft('kulit', [E(.036 + x, y, s * .227, rx, rz, (10, 6, 4)[d]) for y, x, rx, rz in saring(H, (0, 2, 4), (0, 3))], (False, True), halus=80)
            if d == 0: a.loft('kulit', [E(.036 + x, y, s * (.227 - .004), r, r, 6) for y, x, r in ((.862, .034, .013), (.825, .058, .012), (.795, .064, .007))], halus=80)
        # kepala
        B(lambda v: dua(1, 2, halus((v.y - 1.43) / .06))); J = Matrix.Translation((.006, 1.47, 0)); a.T = J @ Matrix.Scale(1.06, 4) @ J.inverted()
        if not hijab: a.loft('kulit', [E(-.004, y, 0, r, r, (12, 8, 5)[d]) for y, r in ((1.45, .05), (1.53, .046))], (False, False), halus=80)
        KP = [(1.466, .028, .02, .025), (1.474, .04, .045, .042), (1.505, .02, .068, .06), (1.55, .008, .088, .074), (1.6, .002, .096, .079), (1.645, -.002, .092, .074), (1.675, -.004, .072, .058), (1.692, -.005, .042, .034), (1.698, -.005, .012, .01)]
        def kep(y):       # (x, rx, rz) kepala pada tinggi y
            for p, q in zip(KP, KP[1:]):
                if y <= q[0]: t = max(0, (y - p[0]) / (q[0] - p[0])); return [p[i] + (q[i] - p[i]) * t for i in (1, 2, 3)]
            return KP[-1][1:]
        def tempurung(mat, bawahfn, tebal, nr, puncak=1.712):
            if d == 2: tebal += .016 if mat == 'karet' else .03; puncak += .012 if mat == 'karet' else .024
            C = []
            for i in range(nr + 1):
                c = []
                for j in range(nk):
                    t = 2 * math.pi * (j + .5) / nk; y0 = bawahfn(t); u = math.sin(math.pi / 2 * i / nr); y = y0 + (puncak - y0) * u; x, rx, rz = kep(max(1.55, min(1.697, y - tebal * .9 * u)))
                    g = tebal * (1 if i else .35); k = 1 if i < nr else .25
                    c.append((x + (rx + g) * k * math.cos(t), y, (rz + g) * k * math.sin(t)))
                C.append(c)
            a.loft(mat, C, (False, True), halus=85)
        blk = lambda t: (1 - math.cos(t)) / 2      # 0 depan, 1 belakang
        if hijab:
            # tepi bawah mengikuti kulit baju: turun di dada dan punggung, naik di bahu, sehingga tidak memotong lengan
            def baju_di(y):
                for p, q in zip(T, T[1:]):
                    if y <= q[0]: t = max(0, (y - p[0]) / (q[0] - p[0])); return [p[i] + (q[i] - p[i]) * t for i in (1, 2, 3)]
                return T[-1][1:]
            a.T = Matrix.Identity(4); C = []
            for naik_ in ((0, .3, .62) if d == 0 else (0, .5)):
                c = []
                for j in range(nb):
                    t = 2 * math.pi * (j + .5) / nb; y = 1.335 + .112 * min(1, abs(math.sin(t)) * 1.15) ** 2; y += (1.47 - y) * naik_; x, rx, rz = baju_di(y); g = (.015, .015, .02)[d] + .012 * naik_
                    c.append((x + (rx + g) * math.copysign(abs(math.cos(t)) ** .86, math.cos(t)), y, (rz + g) * math.copysign(abs(math.sin(t)) ** .86, math.sin(t))))
                C.append(c)
            U = [(1.49, .012, .088, .088), (1.55, -.004, .104, .094), (1.61, -.008, .11, .096), (1.66, -.01, .092, .078), (1.695, -.012, .055, .048), (1.708, -.012, .015, .012)]
            C += [[J @ Matrix.Scale(1.06, 4) @ J.inverted() @ V(*q) for q in E(x, y, 0, rx, rz, nb)] for y, x, rx, rz in saring(U, (0, 1, 2, 3, 5), (0, 2, 3, 5))]
            a.loft('karet', C, (False, True), halus=85); a.T = J @ Matrix.Scale(1.06, 4) @ J.inverted()
            a.bobot = (lambda v: (2, 2, 1, 0)); a.bola('kulit', (.06, 1.568, 0), (.066, .086, .068) if d < 2 else (.074, .092, .076), (3, 2, 2)[d])
        else:
            a.loft('kulit', [E(x, y, 0, rx, rz, nk, .95) for y, x, rx, rz in saring(KP, (0, 2, 3, 4, 5, 7), (0, 3, 5, 7))], halus=85)
            nr = (6, 4, 2 if jenis in ('topi', 'petugas') else 3)[d]
            if jenis == 'panjang': tempurung('karet', lambda t: 1.648 - .3 * halus((blk(t) - .12) / .5) , .021, nr + (2 if d == 0 else 0))
            else: tempurung('karet', lambda t: 1.648 - .13 * halus((blk(t) - .12) / .8), .013, nr, 1.66 if jenis in ('topi', 'petugas') else 1.71)
            if jenis in ('topi', 'petugas'):
                m = 'biru-tua' if petugas else 'biru'
                tempurung(m, lambda t: 1.632 - .02 * blk(t), .024, (5, 3, 2)[d], 1.732)
                n = (10, 6, 3)[d]; lb = [(.075 + .105 * math.sin(math.pi * i / n), .082 * -math.cos(math.pi * i / n)) for i in range(n + 1)]
                a.prisma(m, lb, 1.63, 1.638, 'xz', 0)
            if d == 0 and jenis != 'panjang':
                for s in (-1, 1): a.bola('kulit', (-.004, 1.572, s * .08), (.016, .027, .01), 2)
        a.bobot = None; a.T = Matrix.Identity(4)
    return f

def orang3(jenis):
    """LOD3, sekitar 115 segitiga: untuk orang setinggi 11-16 piksel dan bayangan. Satu tulang per verteks."""
    def f(a):
        a.lantai = False; a.uv = True; a.ao_min = .6; hijab, petugas = jenis == 'hijab', jenis == 'petugas'
        def E(x, y, z, rx, rz, n): return [(x + rx * math.cos(t), y, z + rz * math.sin(t)) for t in [2 * math.pi * (i + .5) / n for i in range(n)]]
        B = lambda fn: setattr(a, 'bobot', lambda v: (fn(v), fn(v), 1, 0))
        B(lambda v: 1 if v.y > 1 else 0 if v.x < .05 else 7 if v.z > 0 else 8)
        a.loft('biru-tua' if petugas else 'putih*', [E(0, .76 if hijab else .86, 0, .145, .205, 5), E(.003, 1.37, 0, .13, .215, 5), E(-.01, 1.47, 0, .075, .11, 5)], (False, True), halus=80)
        for s, bp, bb in ((1, 7, 9), (-1, 8, 10)):
            B(lambda v: bp if v.y > .52 else bb)
            a.loft('biru-tua', [E(0, .93, s * .07, .06, .05, 3), E(.006, .5, s * .088, .075, .07, 3)], (False, False), halus=100)
            B(lambda v: bb)
            a.loft('biru-tua', [E(.006, .5, s * .088, .075, .07, 3), E(-.005, .08, s * .088, .065, .062, 3)], (False, False), halus=100)
            B(lambda v: bb + 3)
            a.loft('karet', [E(.02, .1, s * .088, .08, .062, 3), E(.05, 0, s * .088, .155, .07, 3)], (False, False), halus=100)
        for s, ba, bb in ((1, 3, 5), (-1, 4, 6)):
            B(lambda v: ba if v.y > 1.12 else bb); m = 'putih' if petugas else 'putih*'
            a.loft(m, [E(0, 1.425, s * .165, .028, .028, 3), E(-.01, 1.13, s * .215, .056, .052, 3), E(.035, .84, s * .227, .042, .04, 3)], (True, False), halus=100)
        B(lambda v: 2 if v.y > 1.45 else 1)
        R = [E(0, 1.40, 0, .135, .175, 5), E(.0, 1.52, 0, .1, .092, 5), E(-.006, 1.655, 0, .112, .1, 5), E(-.01, 1.735, 0, .055, .05, 5)] if hijab else [E(.01, 1.45, 0, .05, .05, 5), E(.0, 1.54, 0, .104, .092, 5), E(-.004, 1.655, 0, .112, .098, 5), E(-.008, 1.735, 0, .065, .058, 5)]
        atas = {'topi': 'biru', 'petugas': 'biru-tua'}.get(jenis, 'karet'); samping = 'karet' if jenis in ('panjang', 'hijab') else None      # rambut panjang dan hijab menutup sisi
        def mf(i, j):
            if i == 2: return atas
            if i == 0: return 'karet' if hijab else 'karet' if samping and j in (1, 2) else 'kulit'
            return 'kulit' if j == 4 else 'karet' if samping or j in (1, 2) else 'kulit'
        a.loft('karet', R, (False, True), halus=85, matfn=mf, tutup_mat=atas); a.bobot = None
    return f

# ---------- gerak ----------
# Kaki selalu dihitung dari telapaknya (IK dua ruas): telapak yang menapak diam di dunia, lutut dan paha mengikuti pinggul.
TUMIT, UJUNG = -.0975, .1675; RUAS = .42       # x ujung sol terhadap pergelangan; panjang paha = panjang betis
DIRI = ((.03, .1, -.16), (-.03, -.1, .16))     # tempat telapak saat berdiri: (x, z, putar) kiri lalu kanan
masa = {'panjang': 0}
def spline(X, Y, a=0, b=0):
    """Spline kubik dengan kemiringan ujung a dan b."""
    n = len(X); A = np.zeros((n, n)); r = np.zeros(n); h = np.diff(X); A[0, 0] = A[-1, -1] = 1; r[0], r[-1] = a, b
    for i in range(1, n - 1): A[i, i - 1:i + 2] = 1 / h[i - 1], 2 / h[i - 1] + 2 / h[i], 1 / h[i]; r[i] = 3 * ((Y[i] - Y[i - 1]) / h[i - 1] ** 2 + (Y[i + 1] - Y[i]) / h[i] ** 2)
    m = np.linalg.solve(A, r)
    def f(x):
        i = min(n - 2, max(0, int(np.searchsorted(X, x)) - 1)); u = (x - X[i]) / h[i]
        return float((2 * u ** 3 - 3 * u ** 2 + 1) * Y[i] + (u ** 3 - 2 * u ** 2 + u) * h[i] * m[i] + (3 * u ** 2 - 2 * u ** 3) * Y[i + 1] + (u ** 3 - u ** 2) * h[i] * m[i + 1])
    return f
def telapak(sisi, x, z, putar=0, angguk=0):
    """Telapak menapak: angguk > 0 bertumpu di tumit, < 0 di ujung kaki. Hasil matriks tulang kaki."""
    p = TUMIT if angguk > 0 else UJUNG
    return Matrix.Translation((x, 0, z)) @ Matrix.Rotation(putar, 4, 'Y') @ Matrix.Translation((p, 0, 0)) @ Matrix.Rotation(angguk, 4, 'Z') @ Matrix.Translation((-p, 0, -sisi * .09))
def ayun(sisi, t, a, b, xa, xb, z, putar, tolak, tumit, lama_tolak, lama_tumit, puncak):
    """Satu kaki di dunia: menapak di xa, terangkat pada t = a, mendarat di xb pada t = b. Kecepatan sambung di kedua ujung."""
    def tapak(q):
        if q < (a + b) / 2: return xa, -tolak * max(0, min(1.2, (q - a + lama_tolak) / lama_tolak)) ** 1.9
        return xb, tumit * max(0, min(1.2, (b + lama_tumit - q) / lama_tumit)) ** 1.6
    if t <= a or t >= b: x, g = tapak(t); return telapak(sisi, x, z, putar, g)
    def titik(q): x, g = tapak(q); A = telapak(sisi, x, z, putar, g) @ V(0, .08, sisi * .09); return A.x, A.y, g, A.z
    e = .002; A0, A1, B0, B1 = titik(a - e), titik(a), titik(b), titik(b + e); L = b - a; X = [a + L * u for u in (0, .3, .62, .85, 1)]
    ka, kb = [(q - p) / e for p, q in zip(A0, A1)], [(q - p) / e for p, q in zip(B0, B1)]
    x = spline([X[0], X[2], X[4]], [A1[0], A1[0] + (B0[0] - A1[0]) * .68, B0[0]], ka[0], kb[0])(t)
    y = spline(X, [A1[1], max((A1[1] - .08) * .55 + .08 + puncak, A1[1] + .01), .08 + puncak * .85, B0[1] + puncak * .55, B0[1]], ka[1], kb[1] - .3)(t)
    g = spline([X[0], X[1], X[2], X[4]], [A1[2], A1[2] * .62, tumit * .12, B0[2]], ka[2], kb[2])(t)
    z = spline([X[0], X[2], X[4]], [A1[3], z, B0[3]], ka[3], kb[3])(t)
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(putar, 4, 'Y') @ Matrix.Rotation(g, 4, 'Z') @ Matrix.Translation((0, -.08, -sisi * .09))
def geser(F, dx): return Matrix.Translation((dx, 0, 0)) @ F
def diri(maju=0): return [telapak(g, x + maju, z, r) for g, (x, z, r) in zip((1, -1), DIRI)]

def matriks(P, akar, kaki, koper=None):
    """P: {tulang 0-6: (rx, ry, rz)} radian; kaki: matriks kedua telapak. Hasil 14 matriks kulit (dunia x invers ikat)."""
    M = [None] * 14
    for b in range(7):
        y, z = SENDI[b]; rx, ry, rz = P.get(b, (0, 0, 0)); J = Matrix.Translation((0, y, z))
        L = J @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rz, 4, 'Z') @ J.inverted()
        M[b] = (Matrix.Translation(akar) if b == 0 else M[INDUK[b]]) @ L
    M[11] = koper or KOPER_DIRI
    for sisi, F, bp, bb in ((1, kaki[0], 7, 9), (-1, kaki[1], 8, 10)):
        z = sisi * .09; H = M[0] @ V(0, .92, z); A = F @ V(0, .08, z); d = A - H; p = d.length; masa['panjang'] = max(masa['panjang'], p)
        d = d / p; p = min(p, 2 * RUAS - 1e-4)
        f = F.to_3x3() @ V(1, 0, 0); f = V(f.x, 0, f.z).normalized() + (M[0].to_3x3() @ V(1, 0, 0))     # lutut searah telapak dan pinggul
        f = (f - d * f.dot(d)).normalized(); K = H + d * p / 2 + f * math.sqrt(RUAS ** 2 - p * p / 4)
        def ruas(atas, bawah, ikat):
            y = (atas - bawah).normalized(); w = f.cross(y).normalized(); x = y.cross(w); R = Matrix((x, y, w)).transposed().to_4x4()
            return Matrix.Translation(atas) @ R @ Matrix.Translation((0, -ikat, -z))
        M[bp] = ruas(H, K, .92); M[bb] = ruas(K, A, .5); M[bb + 3] = F
    return M
KOPER_DIRI = Matrix.Translation((-.05, 0, -.44)); KOPER_DUDUK = Matrix.Translation((.3, 0, -.275)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')

TARIK = V(-.235, .885, -.34)      # tangan yang menarik koper sambil berjalan: diam terhadap badan
PEGANG = ('jalan', 'jalan-koper', 'tunggu', 'maju', 'ponsel', 'pindah-tumpu', 'toleh', 'duduk-turun')
def koper_miring(H):
    """Koper bertumpu pada roda depannya, miring sampai pegangannya tepat di H."""
    W = V(.08, .028, 0); g = GAGANG - W; a = math.acos((H.y - W.y) / math.hypot(g.x, g.y)) + math.atan2(-g.x, g.y); R = Matrix.Rotation(-a, 4, 'Z')
    return Matrix.Translation((H.x - (R @ g).x, W.y, H.z)) @ R @ Matrix.Translation(-W)
def raih(M, H):
    """Lengan -z diluruskan ke titik H (dua ruas), siku ke belakang. Hasil matriks lengan atas dan bawah."""
    s0, e0, h0 = V(0, 1.40, -.19), V(0, 1.12, -.21), V(.045, .81, -.227); S = M[1] @ s0; a, b = (e0 - s0).length, (h0 - e0).length; d = H - S; p = d.length; d = d / p; p = min(p, a + b - 1e-3)
    k = M[1].to_3x3() @ V(-1, 0, -.6); k = (k - d * k.dot(d)).normalized(); u = (a * a - b * b + p * p) / (2 * p); E = S + d * u + k * math.sqrt(max(0, a * a - u * u)); masa['jangkau'] = max(masa.get('jangkau', 0), (H - S).length / (a + b))
    def bingkai(arah, w): y = -arah.normalized(); x = y.cross(w).normalized(); return Matrix((x, y, x.cross(y))).transposed()
    H = S + d * p; w = (E - S).cross(H - E).normalized(); z = V(0, 0, 1)
    f = lambda A, B, a0, b0: Matrix.Translation(A) @ (bingkai(B - A, w) @ bingkai(b0 - a0, z).inverted()).to_4x4() @ Matrix.Translation(-a0)
    return f(S, E, s0, e0), f(E, H, e0, h0)
def bawaan(M, n, t):
    """Tulang 14-17: lengan bergagang, gagang, dan ransel (di punggung; saat duduk berdiri di lantai di samping kaki, di sisi yang sama dengan koper)."""
    duduk = n in ('duduk', 'duduk-ponsel', 'petugas-xray'); t = min(1, t * BINGKAI / (BINGKAI - 1)) if n == 'duduk-turun' else 0
    r = 1 if duduk or n == 'angkat-koper' else halus((t - .05) / .4); M16 = M[11] @ Matrix.Translation((0, -MASUK * r - (.08 * (1 - r) if n != 'jalan-koper' else 0), 0)); w = halus(1 - t / .4) if n in PEGANG else 0
    M14, M15 = raih(M, (M[6] @ V(.045, .81, -.227)).lerp(M16 @ GAGANG, w)) if w > 0 else (M[4], M[6])
    P = Matrix.Translation((.215, -.98, 0)); L = Matrix.Translation((.36, 0, -.28)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y'); w = 1 if duduk else halus((t - .02) / .62)
    A = M[1] @ P.inverted(); a, b = A.translation, L.translation; c = a * (1 - w) ** 2 + V(-.2, .8, -.8) * 2 * w * (1 - w) + b * w * w
    return M + [M14, M15, M16, Matrix.Translation(c) @ A.to_quaternion().slerp(L.to_quaternion(), w).to_matrix().to_4x4() @ P]

def pose(k, t):
    """Pose klip k pada fase t (0..1)."""
    p = 2 * math.pi * t; s, c = math.sin(p), math.cos(p); s2, c2 = math.sin(2 * p), math.cos(2 * p); n = KLIP[k][0]; P = {}; akar = [0, -.006, 0]; koper = None; kaki = diri()
    naik = lambda a, b, x=t: halus((x - a) / (b - a))
    def kunci(*titik):      # nilai yang bertahan lalu berpindah halus: (fase mulai, fase sampai, nilai); putarannya tertutup
        v = titik[-1][2]
        for a, b, w in titik: v += (w - v) * naik(a, b)
        return v
    def lengan(b, atas, siku, keluar=.06, putar=0):
        g = 1 if b == 3 else -1; P[b] = (-g * keluar, 0, atas); P[b + 2] = (0, g * putar, siku)
    napas = .012 * s2
    if n in ('jalan', 'jalan-koper'):
        # kiri mendarat pada t = 0, kanan pada t = 0,5; tiap telapak menapak 60% putaran
        MENDARAT = .335; kaki = []
        for g, beda in ((1, 0), (-1, .5)):
            q = (t + beda) % 1; q += q < .3
            kaki.append(geser(ayun(g, q, .6, 1, MENDARAT, MENDARAT + JARAK, g * .068, -g * .07, 1.02, .33, .3, .1, .045), -JARAK * q))
        akar = [.006 * math.sin(2 * p + .6), -.027 - .015 * math.cos(2 * p - .6), .02 * math.sin(p - .1)]
        P[0] = (-.045 * math.sin(p - .1), .1 * c, -.03); P[1] = (.055 * math.sin(p - .1), -.2 * c, -.03 + .012 * c2); P[2] = (-.012 * s, .1 * c, .035 - .012 * math.cos(2 * p - .4))
        for b, g in ((3, 1), (4, -1)): lengan(b, -.03 - g * .3 * math.cos(p - .12), .25 - g * .13 * math.cos(p - .5), .07, .12)
        if n == 'jalan-koper': P[1] = (.045 * math.sin(p - .1), -.13 * c - .05, -.05)
    elif n == 'maju':
        # tiga tapak pendek: kiri 0,42 m, kanan menyusul ke 0,8 m, kiri merapat. Fase = jarak.
        (xl, zl, rl), (xr, zr, rr) = DIRI
        if t < .5: L = ayun(1, t, .125, .4, xl, xl + .42, zl, rl, .42, .2, .125, .09, .035)
        else: L = ayun(1, t, .765, .975, xl + .42, xl + MAJU, zl, rl, .55, .0, .2, .01, .03)
        R = ayun(-1, t, .43, .74, xr, xr + MAJU, zr, rr, .7, .24, .22, .11, .04); kaki = [geser(L, -MAJU * t), geser(R, -MAJU * t)]
        u = halus(t / .18) * halus((1 - t) / .18); z = -.022 - .013 * naik(0, .1) + .065 * naik(.33, .46) - .06 * naik(.66, .8) + .008 * naik(.9, 1)
        akar = [.012 * u, -.006 - .028 * u, z]; w = kunci((0, .02, 0), (.05, .36, 1), (.4, .72, -1), (.74, 1, 0)); P[0] = (-1.5 * z, .07 * w, -.03 * u); P[1] = (1.65 * z, -.14 * w + .02 * (1 - u), -.03 * u - .02); P[2] = (0, .07 * w, .03 * u - .04)
        lengan(3, .0 - .2 * w, .24 + .06 * u); lengan(4, .03 + .2 * w, .19 + .08 * u)
    elif n in ('tunggu', 'ponsel'):
        z = -.022 + .008 * s if n == 'tunggu' else .026 + .007 * s; miring = -1.5 * z
        akar = [.004 * c, -.007, z]; P[0] = (miring, .02 * s, 0); P[1] = (-miring * 1.1, .02 * c, -.02 + napas); P[2] = (0, .1 * s, -.05 + .02 * c)
        lengan(3, -.01 + .02 * s, .24 + napas); lengan(4, .03 - .02 * s, .17 - napas)
        if n == 'ponsel': lengan(3, .42 + napas, 1.72 + .03 * s, .03, .5); lengan(4, .06, .3 + .03 * s, .05, .3); P[1] = (-miring * 1.1, .05, -.05 + napas); P[2] = (0, .05 + .03 * s, -.36 + .16 * naik(.62, .7) * (1 - naik(.8, .9)))
    elif n == 'pindah-tumpu':
        w = kunci((.02, .2, 1), (.5, .7, -1)); g = 1 - w * w      # w = 1: berat di kaki kiri
        akar = [.008 * g, -.0115 + .004 * g, .052 * w]; P[0] = (-.085 * w, .05 * w, 0); P[1] = (.1 * w, -.04 * w, -.02 + napas); P[2] = (-.03 * w, -.12 * w + .06 * s2, -.04 + .04 * g)
        lengan(3, .0 + .05 * w, .24 - .06 * w, .07); lengan(4, .02 - .05 * w, .22 + .06 * w, .07)
    elif n == 'toleh':
        w = kunci((.08, .2, .85), (.4, .52, .1), (.6, .72, -.7), (.88, 1, 0)); z = .02 * w
        akar = [0, -.007, z]; P[0] = (-1.3 * z, .1 * w, 0); P[1] = (1.4 * z, .2 * w, -.02 + napas); P[2] = (0, .75 * w, -.02 - .03 * abs(w)); lengan(3, .02 + .05 * w, .25); lengan(4, .02 - .05 * w, .22)
    elif n in ('duduk', 'duduk-ponsel', 'petugas-xray'):
        akar = [0, .54 - .92, 0]; kaki = diri(TURUN); koper = KOPER_DUDUK
        P[0] = (0, 0, .06); P[1] = (.015 * s, .03 * s, .03 + napas); P[2] = (0, .32 * kunci((.1, .22, 1), (.45, .6, -.6), (.8, .95, 0)), -.1)
        lengan(3, .36, .68, .05, .3); lengan(4, .31, .77, .05, .34)
        if n == 'duduk-ponsel': P[1] = (0, .01 * s, -.08 + napas); P[2] = (0, .04 * s, -.36 + .02 * c); lengan(3, .56 + napas, 1.4 + .02 * s, .0, .7); lengan(4, .5 + napas, 1.36 - .03 * math.sin(3 * p), .0, .66)
        if n == 'petugas-xray':
            P[1] = (0, 0, -.1); P[2] = (0, .16 * s, -.02); lengan(3, .55, .95 + .05 * math.sin(3 * p), .08, .2); lengan(4, .6 + .08 * s, .85 + .06 * s2, .1, .1)
    elif n == 'duduk-turun':
        # Akar mundur 0,42 m menurut halus(fase), telapak diam: badan condong ke depan, pinggul turun, lalu bersandar. Bingkai terakhir = fase 1.
        t = min(1, t * BINGKAI / (BINGKAI - 1)); m = halus(t); kaki = diri(TURUN * m); y = halus((t - .06) / .94); q = math.sin(math.pi * t) ** 1.3
        akar = [-.05 * q, -.007 - .373 * y, -.022 * (1 - y)]; P[0] = (.033 * (1 - y), 0, .06 * y - .3 * q); P[1] = (-.036 * (1 - y), .02 * (1 - y), -.02 + .05 * y - .32 * q); P[2] = (0, 0, -.03 - .07 * y + .3 * q)
        lengan(3, -.01 + .37 * y + .3 * q, .24 + .44 * y, .06 - .01 * y, .3 * y); lengan(4, .03 + .28 * y + .3 * q, .17 + .6 * y, .06 - .01 * y, .34 * y)
        A, B = V(-.05 + TURUN * m, 0, -.44), V(.3, 0, -.275); w = halus((t - .1) / .8); koper = Matrix.Translation(A.lerp(B, w)) @ Matrix.Rotation(math.pi / 2 * w, 4, 'Y')
    elif n in ('taruh-baki', 'ambil'):
        u = naik(.05, .4) * (1 - naik(.62, .95))
        a0, s0, a1, s1 = (.55, 1.55, .85, .5) if n == 'taruh-baki' else (.4, 1.35, .95, .45)
        for b in (3, 4): lengan(b, a0 + (a1 - a0) * u, s0 + (s1 - s0) * u, .04, .22 * (1 - u))
        akar = [-.05 * u, -.007 - .02 * u, -.015 + .03 * u]; P[0] = (0, .05 * u, -.13 * u); P[1] = (0, .05 * u, -.03 - .22 * u); P[2] = (0, 0, -.12 - .08 * u)
    elif n == 'angkat-tangan':
        u = naik(.0, .4) * (1 - naik(.6, 1)); akar[1] = -.006
        for b, g in ((3, 1), (4, -1)): P[b] = (-g * (.08 + 1.75 * u), 0, 0); P[b + 2] = (-g * 1.05 * u, 0, .15 * (1 - u))
        P[1] = (0, 0, .02 * u + napas); P[2] = (0, 0, .03 * u)
    elif n == 'mengetik':
        akar[1] = -.006; lengan(3, .32, 1.2 + .05 * math.sin(4 * p), .05, .22); lengan(4, .32, 1.2 + .05 * math.sin(5 * p + 1), .05, .22); P[1] = (0, .02 * s, -.05); P[2] = (0, .14 * s, -.16)
    elif n == 'angkat-koper':
        u = 1 - naik(.12, .5) * (1 - naik(.72, .98))       # 1 = membungkuk di lantai, 0 = terangkat
        akar = [-.17 * u, -.006 - .2 * u, 0]; P[0] = (0, 0, -.5 * u); P[1] = (0, 0, -.38 * u); P[2] = (0, 0, .3 * u)
        for b in (3, 4): lengan(b, .75 + .15 * u, .75 - .6 * u, .0, .1)
    M = matriks(P, akar, kaki, koper)
    if n == 'jalan-koper': H = TARIK + V(0, .004 * c2, 0); M[11] = koper_miring(H); M[4], M[6] = raih(M, H)
    if n == 'angkat-koper':
        H = (M[5] @ V(.02, .8, .227) + M[6] @ V(.02, .8, -.227)) / 2; M[11] = Matrix.Translation((H.x + .06, max(0, H.y - .40), 0))
    return bawaan(M, n, t)
def tulis_gerak():
    T = len(SENDI); A = np.zeros((len(KLIP) * BINGKAI, T * 3, 4), np.float16)
    for k in range(len(KLIP)):
        masa['panjang'] = masa['jangkau'] = 0
        for f in range(BINGKAI):
            for b, m in enumerate(pose(k, f / BINGKAI)):
                for r in range(3): A[k * BINGKAI + f, b * 3 + r] = m[r][:]
        print('KLIP', k, KLIP[k][0], 'kaki terpanjang %.3f dari %.3f' % (masa['panjang'], 2 * RUAS), 'KURANG PANJANG' if masa['panjang'] > 2 * RUAS else '', 'jangkauan lengan %.3f' % masa['jangkau'])
    A.astype('<f2').tofile(os.path.join(KELUAR, 'orang-gerak.bin'))
    json.dump({'format': 'Float16 RGBA', 'lebar': T * 3, 'tinggi': len(KLIP) * BINGKAI, 'bingkaiPerKlip': BINGKAI, 'isi': 'baris = klip*32+bingkai; kolom = tulang*3+r; RGBA = baris r matriks 3x4 (dunia x invers ikat)',
               'klip': [{'nama': n, 'durasi': t} for n, t in KLIP], 'jarakPerSiklusJalan': JARAK, 'jarakMaju': MAJU, 'jarakDudukTurun': TURUN, 'sendi': [[0, y, z] for y, z in SENDI], 'induk': INDUK,
               'pasang': {'koper-kabin': {'tulang': 11}, 'koper-bagasi': {'tulang': 11}, 'koper-gagang': {'tulang': 16, 'putarY': 180}, 'ransel': {'tulang': 17, 'geser': [-.215, .98, 0]}}}, open(os.path.join(KELUAR, 'orang-gerak.json'), 'w'), indent=1)

def lembar_pose(fn, pilih, arah, berkas, kolom=8):
    """Satu baris per klip, delapan saat. arah = arah pandang kamera (sumbu glTF)."""
    a = Aset('orang', 0); fn(a, 0); a.jadi(); bersih(); cahaya(); sc = bpy.context.scene; sc.cycles.samples = 12
    kb = Aset('k', 1); kb.lantai = False; kb.kotak('biru', 0, .04, 0, .22, .5, .36, .03); kb.jadi(); gb = Aset('g', 1); gb.lantai = False; gb.kotak('karet', .06, .53, 0, .02, .47, .2, 0); gb.jadi(); rb = Aset('r', 1); rb.lantai = False; rb.kotak('koral', -.215, .98, 0, .18, .46, .3, .03); rb.jadi()
    q = V(arah[0], -arah[2], arah[1]).normalized().to_track_quat('Z', 'Y'); ka, at = q @ V(1, 0, 0), q @ V(0, 1, 0); LK, TB = 1.35, 2.15
    for i, k in enumerate(pilih):
        for j in range(kolom):
            M = pose(k, j / kolom if k != 15 else j / (kolom - 1) * .969); N = [m.to_3x3() for m in M]; pos = ka * (j * LK) - at * (i * TB)
            bk = k in (1, 2, 3, 12, 13, 15); T = lambda b: {4: 14, 6: 15}.get(b, b) if bk else b
            def ubah(v):
                a_, b_ = V(*v[:3]), V(*v[3:6]); w = v[15] / 255; return ((M[T(v[13])] @ a_) * w + (M[T(v[14])] @ a_) * (1 - w), ((N[T(v[13])] @ b_) * w + (N[T(v[14])] @ b_) * (1 - w)).normalized())
            o = a.objek('#FFCB52', ubah); o.location = pos
            for benda, b, ada in ((kb, 11, bk or k == 10), (gb, 16, bk), (rb, 17, k in (4, 14, 0) or k == 15)):
                if ada: benda.objek('#FFFFFF', lambda v, b=b: (M[b] @ V(*v[:3]), N[b] @ V(*v[3:6]))).location = pos
            m = bpy.data.meshes.new('l'); m.from_pydata([(-.62, -.45, -.004), (.62, -.45, -.004), (.62, .45, -.004), (-.62, .45, -.004)], [], [(0, 1, 2, 3)]); l = bpy.data.objects.new('l', m); l.location = pos; sc.collection.objects.link(l)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; W, H = kolom * LK, len(pilih) * TB; c.ortho_scale = max(W, H); c.clip_end = 300; co = bpy.data.objects.new('c', c); co.rotation_euler = q.to_euler()
    co.location = ka * (W - LK) / 2 + at * (.85 * at.z - (H - TB) / 2) + (q @ V(0, 0, 100)); sc.collection.objects.link(co); sc.camera = co
    sc.render.resolution_x = ARG.lebar; sc.render.resolution_y = round(ARG.lebar * H / W); sc.render.filepath = os.path.join(AKAR, 'lembar', berkas + '.png'); bpy.ops.render.render(write_still=True)
# --hanya gerak: tekstur saja. --hanya 0-gerak: tekstur dan lembar pose dari samping dan dari sudut adegan.
tulis_gerak()
if ARG.hanya == '0-gerak':
    for nama, arah in (('samping', (.0, .06, 1)), ('adegan', (1, .86, 1))):
        for bag, pilih in (('jalan', (0, 1, 3, 15)), ('diam', (2, 11, 12, 13)), ('duduk', (4, 14, 9, 5)), ('kerja', (6, 7, 8, 10))): lembar_pose(orang('pendek'), pilih, arah, f'0-gerak-{bag}-{nama}')
elif ARG.hanya != 'gerak': jalankan('0-orang', {n: (lambda a, d, j=j: orang3(j)(a) if d == 3 else orang(j)(a, d)) for n, j in (('orang-pendek', 'pendek'), ('orang-panjang', 'panjang'), ('orang-hijab', 'hijab'), ('orang-topi', 'topi'), ('petugas', 'petugas'))}, lod=4,
               contoh={'orang-pendek': '#6EC6F0', 'orang-panjang': '#FFCB52', 'orang-hijab': '#6EC6F0', 'orang-topi': '#DB4A36'})
