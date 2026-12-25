"""Orang berbobot tulang + tekstur gerak. Depan = +X. Tulang bernomor ganjil (3, 5, 7, 9) di z positif, sesuai desain-3d.md 3.2."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *
import numpy as np
SENDI = [(.95, 0), (1.10, 0), (1.48, 0), (1.40, .19), (1.40, -.19), (1.12, .21), (1.12, -.21), (.92, .09), (.92, -.09), (.50, .09), (.50, -.09), (0, 0)]
INDUK = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, -1]
KLIP = [('jalan', 1.1), ('jalan-koper', 1.1), ('tunggu', 4), ('maju', 1.2), ('duduk', 4), ('taruh-baki', 3), ('angkat-tangan', 2.5), ('ambil', 3), ('mengetik', 3), ('petugas-xray', 4), ('angkat-koper', 3), ('ponsel', 4)]
BINGKAI = 32; GAGANG = 1.0     # panjang koper + gagang terulur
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
        B(lambda v: dua(0, 1, halus((v.y - .93) / .2)))
        T = [(hem, .0, .115, .172), (hem + .012, 0, .122, .18), (.97, .008, .118, .168), (1.08, .014, .108, .155), (1.2, .012, .118, .17), (1.31, .004, .122, .188), (1.385, -.006, .108, .196), (1.425, -.012, .09, .172), (1.452, -.012, .07, .118), (1.476, -.006, .052, .058)]
        a.loft(baju, [E(x, y, 0, rx, rz, nb, .86) for y, x, rx, rz in saring(T, (0, 2, 3, 5, 6, 7, 9), (0, 3, 5, 7, 9))], halus=75)
        if petugas:      # rompi biru tua
            R = [(y, x, rx + .013, rz + .012) for y, x, rx, rz in saring(T, (0, 2, 3, 5, 6, 7, 9), (0, 3, 5, 7, 9)) if y < 1.44]
            a.loft('biru-tua', [E(x, y, 0, rx, rz, nb, .86) for y, x, rx, rz in R], (False, False), halus=75)
            if d < 2: a.loft('kuning', [E(x, y, 0, rx, rz, nb, .86) for y, x, rx, rz in ((1.115, .0134, .128, .1755), (1.155, .0128, .1315, .1805))], (False, False), halus=75)
        # celana
        B(lambda v: (0, 0, 1, 0)); 
        if d < 2: a.loft('biru-tua', [E(0, y, 0, rx, rz, nb, .9) for y, rx, rz in saring([(.83, .07, .1), (.86, .098, .148), (.92, .104, .152), (1.0, .096, .142)], (0, 1, 3), ())], halus=75)
        for s, bp, bb in ((1, 7, 9), (-1, 8, 10)):
            B(lambda v: dua(bp, bb, halus((.56 - v.y) / .12)))
            K = [(.95, 0, .085, .078), (.88, .0, .092, .084), (.76, .002, .08, .075), (.62, .004, .066, .063), (.54, .006, .061, .058), (.5, .006, .06, .056), (.45, .003, .06, .056), (.34, -.005, .062, .057), (.2, -.006, .055, .052), (.075, -.004, .054, .052)]
            if d == 2: K[0] = (.9, 0, .055, .05); K[2] = (.8, 0, .078, .072)
            a.loft('biru-tua', [E(x, y, s * (.09 - .006 * (.95 - y)), rx, rz, nl) for y, x, rx, rz in saring(K, (0, 2, 4, 6, 9), (0, 2, 5, 9))], (False, False), halus=75)
            # sepatu
            k = (3, 1, 0)[d]; Z = s * .087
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
        B(lambda v: 0 if v.y < 1.0 else 1)
        a.loft('biru-tua' if petugas else 'putih*', [E(0, .76 if hijab else .86, 0, .13, .195, 5), E(.003, 1.37, 0, .13, .215, 5), E(-.01, 1.47, 0, .075, .11, 5)], (False, True), halus=80)
        for s, bp, bb in ((1, 7, 9), (-1, 8, 10)):
            B(lambda v: bp if v.y > .52 else bb)
            a.loft('biru-tua', [E(0, .93, s * .08, .085, .075, 3), E(.006, .5, s * .088, .075, .07, 3)], (False, False), halus=100)
            B(lambda v: bb)
            a.loft('biru-tua', [E(.006, .5, s * .088, .075, .07, 3), E(-.005, .08, s * .088, .065, .062, 3)], (False, False), halus=100)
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
def matriks(pose, akar=(0, 0, 0), koper=None):
    """pose: {tulang: (rx, ry, rz)} radian. Hasil 12 matriks kulit (dunia x invers ikat)."""
    M = []
    for b, (y, z) in enumerate(SENDI):
        if b == 11: M.append(koper or Matrix.Translation((-.02, 0, -.42))); continue
        rx, ry, rz = pose.get(b, (0, 0, 0)); J = Matrix.Translation((0, y, z))
        L = J @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rz, 4, 'Z') @ J.inverted()
        M.append((Matrix.Translation(akar) if INDUK[b] < 0 else M[INDUK[b]]) @ L)
    return M
def telapak(M): return min((M[b] @ V(x, 0, z)).y for b, z in ((9, .087), (10, -.087)) for x in (-.09, .16))
def pose(k, f):
    t = f / BINGKAI; p = 2 * math.pi * t; s, c = math.sin(p), math.cos(p); n = KLIP[k][0]; P = {}; akar = [0, 0, 0]; koper = None; jejak = True
    naik = lambda a, b, x=t: halus((x - a) / (b - a))
    def kaki(amp, ph=0, tk=1):
        for b, bb, g in ((7, 9, 1), (8, 10, -1)):
            q = p + ph + (0 if g > 0 else math.pi); P[b] = (0, 0, .06 * tk + .4 * amp * math.sin(q)); P[bb] = (0, 0, -(.12 * tk + .62 * amp * max(0, math.cos(q + .3)) ** 1.6))
    def lengan(b, atas, siku, keluar=.06, putar=0):
        g = 1 if b == 3 else -1; P[b] = (-g * keluar, 0, atas); P[b + 2] = (0, g * putar, siku)
    if n in ('jalan', 'jalan-koper', 'maju'):
        A = 1 if n != 'maju' else math.sin(math.pi * t) ** 2 * .9; kaki(A, 0, A if n == 'maju' else 1)
        P[0] = (0, .1 * s * A, -.03 * A); P[1] = (.0, -.2 * s * A, -.05); P[2] = (0, .1 * s * A, .04 * A)
        lengan(3, -.42 * s * A, .12 + .28 * A - .12 * s * A); lengan(4, .42 * s * A, .12 + .28 * A + .12 * s * A)
        if n == 'jalan-koper': lengan(4, -.5 + .04 * s, .1, .14)
    elif n in ('tunggu', 'ponsel'):
        P[0] = (.035 + .02 * s, 0, .02); P[1] = (-.04 - .02 * s, .04 * c, -.05 + .012 * math.sin(2 * p)); P[2] = (0, .22 * math.sin(p) * abs(math.sin(p)), -.04); P[7] = (-.035 - .02 * s, 0, .16); P[9] = (0, 0, -.26); P[8] = (-.035 - .02 * s, 0, -.02)
        lengan(3, -.02 + .02 * s, .3); lengan(4, .02 - .02 * s, .22)
        if n == 'ponsel': lengan(3, .5, 1.75 + .03 * s, .05, .45); P[2] = (0, .06 * s, -.32 + .03 * c)
    elif n in ('duduk', 'petugas-xray'):
        akar = [0, .54 - .92, 0]; jejak = False
        for b, g in ((7, 1), (8, -1)): P[b] = (0, -g * .06, 1.5); P[b + 2] = (0, 0, -1.5)
        P[0] = (0, 0, 0); P[1] = (0, .03 * s, .06 + .012 * math.sin(2 * p)); P[2] = (0, .25 * s, -.05)
        lengan(3, .38, .95, .05, .25); lengan(4, .38, .95, .05, .25)
        if n == 'petugas-xray':
            P[1] = (0, 0, -.1); P[2] = (0, .16 * s, -.02); lengan(3, .55, .95 + .05 * math.sin(3 * p), .08, .2); lengan(4, .6 + .08 * s, .85 + .06 * math.sin(2 * p), .1, .1)
    elif n in ('taruh-baki', 'ambil'):
        u = naik(.05, .4) * (1 - naik(.62, .95))
        a0, s0, a1, s1 = (.55, 1.55, .85, .5) if n == 'taruh-baki' else (.4, 1.35, .95, .45)
        for b in (3, 4): lengan(b, a0 + (a1 - a0) * u, s0 + (s1 - s0) * u, .04, .22 * (1 - u))
        P[0] = (0, 0, -.1 * u); P[1] = (0, 0, -.22 * u); P[2] = (0, 0, -.12 - .1 * u); P[7] = (0, 0, .13 * u); P[8] = (0, 0, .02 * u); P[9] = (0, 0, -.06 * u); P[10] = (0, 0, 0)
    elif n == 'angkat-tangan':
        u = naik(.05, .3) * (1 - naik(.7, .95))
        for b, g in ((3, 1), (4, -1)): P[b] = (-g * (.08 + 1.75 * u), 0, 0); P[b + 2] = (-g * 1.05 * u, 0, .15 * (1 - u))
        P[7] = (-.12 * u, 0, 0); P[8] = (.12 * u, 0, 0); P[2] = (0, 0, .03 * u)
    elif n == 'mengetik':
        lengan(3, .32, 1.2 + .05 * math.sin(4 * p), .05, .22); lengan(4, .32, 1.2 + .05 * math.sin(5 * p + 1), .05, .22); P[1] = (0, .02 * s, -.05); P[2] = (0, .14 * s, -.16)
    elif n == 'angkat-koper':
        u = 1 - naik(.12, .5) * (1 - naik(.72, .98))       # 1 = membungkuk di lantai, 0 = terangkat
        P[0] = (0, 0, -.55 * u); P[1] = (0, 0, -.35 * u); P[2] = (0, 0, .3 * u); 
        for b in (7, 8): P[b] = (0, 0, 1.15 * u + .02); P[b + 2] = (0, 0, -.95 * u - .04)
        for b in (3, 4): lengan(b, .75 + .15 * u, .75 - .6 * u, .0, .1)
    M = matriks(P, akar)
    if jejak: akar[1] = -telapak(M); M = matriks(P, akar)
    if n == 'jalan-koper':
        H = M[6] @ V(.045, .81, -.227); y = min(.97, H.y / GAGANG); sudut = math.acos(y); M[11] = Matrix.Translation((H.x - math.sin(sudut) * GAGANG, 0, H.z)) @ Matrix.Rotation(-sudut, 4, 'Z')
    if n == 'angkat-koper':
        H = (M[5] @ V(.02, .8, .227) + M[6] @ V(.02, .8, -.227)) / 2; M[11] = Matrix.Translation((H.x + .06, max(0, H.y - .40), 0))
    if n in ('duduk', 'petugas-xray'): M[11] = Matrix.Translation((.25, 0, -.33))
    return M
def tulis_gerak():
    A = np.zeros((len(KLIP) * BINGKAI, 36, 4), np.float16)
    for k in range(len(KLIP)):
        for f in range(BINGKAI):
            for b, m in enumerate(pose(k, f)):
                for r in range(3): A[k * BINGKAI + f, b * 3 + r] = m[r][:]
    A.astype('<f2').tofile(os.path.join(KELUAR, 'orang-gerak.bin'))
    json.dump({'format': 'Float16 RGBA', 'lebar': 36, 'tinggi': len(KLIP) * BINGKAI, 'bingkaiPerKlip': BINGKAI, 'isi': 'baris = klip*32+bingkai; kolom = tulang*3+r; RGBA = baris r matriks 3x4 (dunia x invers ikat)',
               'klip': [{'nama': n, 'durasi': t} for n, t in KLIP], 'jarakPerSiklusJalan': 1.4, 'jarakMaju': .8, 'sendi': [[0, y, z] for y, z in SENDI], 'induk': INDUK,
               'pasang': {'koper-kabin': {'tulang': 11}, 'koper-bagasi': {'tulang': 11}, 'ransel': {'tulang': 1, 'geser': [-.215, .98, 0]}}}, open(os.path.join(KELUAR, 'orang-gerak.json'), 'w'), indent=1)

def lembar_pose(fn):
    a = Aset('orang', 0); fn(a, 0); a.jadi(); bersih(); O = []
    kb = Aset('k', 1); kb.lantai = False; kb.kotak('biru', 0, .04, 0, .22, .5, .36, .03); kb.kotak('karet', 0, .54, 0, .02, .46, .2, 0); kb.jadi()
    for k, (n, _) in enumerate(KLIP):
        L = []
        for f in (4, 13, 22):
            M = pose(k, f); N = [m.to_3x3() for m in M]
            def ubah(v):
                p, q = V(*v[:3]), V(*v[3:6]); w = v[15] / 255; return ((M[v[13]] @ p) * w + (M[v[14]] @ p) * (1 - w), ((N[v[13]] @ q) * w + (N[v[14]] @ q) * (1 - w)).normalized())
            o = a.objek('#FFCB52', ubah)
            if k in (1, 2, 10):
                h = kb.objek('#FFFFFF', lambda v: (M[11] @ V(*v[:3]), N[11] @ V(*v[3:6]))); h.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); bpy.ops.object.select_all(action='DESELECT')
            o.name = n; L.append(o)
        O.append((n, L))
    lembar('0-gerak', O)
tulis_gerak()
if '0-gerak' in ARG.hanya: lembar_pose(orang('pendek'))
else: jalankan('0-orang', {n: (lambda a, d, j=j: orang3(j)(a) if d == 3 else orang(j)(a, d)) for n, j in (('orang-pendek', 'pendek'), ('orang-panjang', 'panjang'), ('orang-hijab', 'hijab'), ('orang-topi', 'topi'), ('petugas', 'petugas'))}, lod=4,
               contoh={'orang-pendek': '#6EC6F0', 'orang-panjang': '#FFCB52', 'orang-hijab': '#6EC6F0', 'orang-topi': '#DB4A36'})
