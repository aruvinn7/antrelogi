import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *
# Badan sempit generik 37,6 x 35,8 m. Ujung hidung di x = 0, badan ke +X, sayap di +-Z, ambang pintu y 3,45.
Y0 = 3.95
T = [(0, .02, -.5), (.06, .22, -.5), (.25, .46, -.48), (.6, .72, -.43), (1.1, 1.0, -.35), (1.8, 1.31, -.24), (2.6, 1.57, -.14), (3.6, 1.8, -.06), (4.8, 1.94, -.015), (6.2, 1.98, 0),
     (23, 1.98, 0), (25, 1.94, .04), (27, 1.8, .17), (29, 1.57, .39), (31, 1.27, .68), (33, .94, 1.0), (35, .6, 1.3), (36.6, .32, 1.52), (37.4, .19, 1.62), (37.6, .13, 1.64)]
def badan(x):
    """(jari-jari, y pusat) dengan interpolasi Hermite."""
    for i in range(len(T) - 1):
        if x <= T[i + 1][0]:
            a, b = T[i], T[i + 1]; h = b[0] - a[0]; t = (x - a[0]) / h; o = []
            for k in (1, 2):
                g = lambda j: 0 if j in (0, len(T) - 1) and k == 2 else (T[min(j + 1, len(T) - 1)][k] - T[max(j - 1, 0)][k]) / (T[min(j + 1, len(T) - 1)][0] - T[max(j - 1, 0)][0])
                m0, m1 = g(i) * h, g(i + 1) * h; d = b[k] - a[k]
                if d == 0: m0 = m1 = 0
                o.append(a[k] * (2 * t ** 3 - 3 * t * t + 1) + m0 * (t ** 3 - 2 * t * t + t) + b[k] * (3 * t * t - 2 * t ** 3) + m1 * (t ** 3 - t * t))
            return o[0], Y0 + o[1]
    return T[-1][1], Y0 + T[-1][2]
def P(x, t, h=0):     # titik di kulit badan; t = sudut dari puncak (derajat), + ke arah +Z
    r, y = badan(x); t = math.radians(t); r += h; return V(x, y + r * math.cos(t), r * math.sin(t))
def tempel(a, mat, tepi, h=.012):   # bidang banyak sisi mengikuti kulit; tepi [(x, sudut)]
    p = [P(x, t, h) for x, t in tepi]; n = (p[1] - p[0]).cross(p[2] - p[0]); r, y = badan(tepi[0][0]); ke = p[0] - V(p[0].x, y, 0)
    a.masuk(p, [list(range(len(p)))[::1 if n.dot(ke) > 0 else -1]], mat, normal=lambda v: (lambda b: V(0, v.y - b[1], v.z).normalized())(badan(v.x)))
def kisi(a, mat, pojok, nx, nt, h=.012):   # segi empat (x,sudut) x4 dibagi nx * nt
    A, B, C, D = pojok; L = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    for i in range(nx):
        for j in range(nt):
            q = lambda u, v: L(L(A, B, u / nx), L(D, C, u / nx), v / nt); tempel(a, mat, [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], h)
def bingkai(a, x0, x1, t0, t1, w=.035, nt=5, mat='logam'):   # garis pintu
    dt = math.degrees(w / 1.98)
    kisi(a, mat, [(x0, t0), (x0 + w, t0), (x0 + w, t1), (x0, t1)], 1, nt); kisi(a, mat, [(x1 - w, t0), (x1, t0), (x1, t1), (x1 - w, t1)], 1, nt)
    for t in (t0, t1): kisi(a, mat, [(x0, t), (x1, t), (x1, t + dt), (x0, t + dt)], 1, 1)
def aerofoil(n):      # keliling tertutup, (0..1, tebal relatif), mulai dari buntut atas
    f = lambda c: 5 * (.2969 * math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4)
    U = [(1 - math.cos(math.pi * i / n)) / 2 for i in range(n + 1)]; return [(c, f(c)) for c in U[::-1]] + [(c, -f(c) * .75) for c in U[1:-1]]
def sayap(a, mat, stasiun, n, arah='z', tutup=(False, True), matfn=None):
    """stasiun: (rentang, tepi depan x, tali busur, posisi tegak, tebal)"""
    A = aerofoil(n); a.loft(mat, [[(le + c * q, y + k * c * tb, z) if arah == 'z' else (le + c * q, z, y + k * c * tb) for q, k in A] for z, le, c, y, tb in stasiun], tutup, halus=48, matfn=matfn)
def potong(S, z):
    for p, q in zip(S, S[1:]):
        if min(p[0], q[0]) <= z <= max(p[0], q[0]): t = (z - p[0]) / (q[0] - p[0]); return [p[i] + (q[i] - p[i]) * t for i in range(5)]
def roda(a, d, x, y, z, r, w):
    n = (26, 16, 9)[d]
    a.putaran('karet', (x, y, z - w / 2), (0, 0, 1), [(0, r * .55), (0, r * .9), (w * .15, r), (w * .85, r), (w, r * .9), (w, r * .55)] if d < 2 else [(0, r), (w, r)], n, tutup=(d == 2, d == 2))
    if d < 2:
        for s in (0, 1): a.putaran('logam', (x, y, z + (s - .5) * w), (0, 0, 1 if s else -1), [(0, r * .55), (-w * .2, r * .45), (-w * .12, r * .15), (0, 0)] if d == 0 else [(-.01, r * .55), (-.01, 0)], n, tutup=(False, False))

def pesawat(a, d):
    a.uv = True; n = (48, 28, 20)[d]
    X = [t[0] for t in T] if d < 2 else [T[i][0] for i in (0, 2, 4, 6, 9, 10, 12, 14, 16, 19)]
    if d == 0: X = sorted(set(X) | {.02, .14, .42, .85, 1.45, 2.2, 3.1, 4.2, 5.5} | {6.2 + 1.2 * i for i in range(1, 14)} | {24, 26, 28, 30, 32, 34, 36})
    if d == 1: X = sorted(set(X) | {10, 14.6, 19})
    a.loft('putih', [[P(x, 360 * (j + .5) / n) for j in range(n)] for x in X], (True, True), halus=60, tutup_mat='putih')
    a.silinder('karet', (37.58, badan(37.6)[1], 0), (37.63, badan(37.6)[1], 0), .09, 12)
    # kaca kokpit: 3 per sisi
    for s in (-1, 1):
        K = [[(1.72, 3), (2.42, 3), (2.38, 27), (1.66, 31)], [(1.65, 34), (2.37, 30), (2.45, 50), (1.78, 59)], [(1.84, 62), (2.5, 53), (3.05, 57), (2.75, 70)]]
        for k in K if d < 2 else [[(1.72, 2), (2.42, 2), (2.45, 50), (1.78, 59)]]: kisi(a, 'biru-tua', [(x, s * t) for x, t in k], *((3, 4), (2, 2), (1, 2))[d], h=.014 if d < 2 else .04)
    # jendela kabin
    PINTU = [(4.65, 5.5), (28.9, 29.65)]; x = 6.25; i = 0
    while x < 28.2:
        r, y = badan(x); th = math.degrees(math.acos((4.42 - y) / r)); w, h = .115, 5.4
        for s in (-1, 1):
            tempel(a, 'biru-tua', [(x + w * p, s * (th + h * q)) for p, q in (((-1, -.55), (-.5, -1), (.5, -1), (1, -.55), (1, .55), (.5, 1), (-.5, 1), (-1, .55)) if d == 0 else ((-1, -1), (1, -1), (1, 1), (-1, 1)))], (.012, .012, .045)[d])
        x += .53
    if d < 2:
        for s in (-1, 1):
            for p, q in PINTU:
                r, y = badan(p); c = lambda v: math.degrees(math.acos(max(-1, min(1, (v - y) / r)))); bingkai(a, p, q, s * c(5.25), s * c(3.45), nt=(6, 3)[d])
                if d == 0: kisi(a, 'biru-tua', [(p + .32, s * c(4.75)), (p + .54, s * c(4.75)), (p + .54, s * c(4.45)), (p + .32, s * c(4.45))], 1, 2)
        for p, q in ((8.6, 10.0), (22.4, 23.7)): bingkai(a, p, q, 108, 146, nt=(6, 3)[d])         # palka barang di +Z
        if d == 0:
            for s in (-1, 1): bingkai(a, 15.3, 15.85, s * 62, s * 90, .025, 4)
            for x in (6.0, 11.4, 19.6, 25.4): kisi(a, 'abu', [(x, -140), (x + .025, -140), (x + .025, 140), (x, 140)], 1, 40, .005)
    # sayap utama dengan sirip ujung
    S = [(1.2, 11.6, 7.1, 2.75, .135), (2.4, 12.55, 6.1, 2.86, .13), (6.2, 15.05, 4.15, 3.2, .118), (11.5, 18.0, 2.85, 3.68, .11), (16.6, 20.85, 1.62, 4.18, .1)]
    G = [(17.15, 21.25, 1.45, 4.32, .1), (17.5, 21.7, 1.25, 4.68, .1), (17.68, 22.25, .98, 5.35, .095), (17.88, 22.95, .55, 6.35, .09)]
    na = (13, 8, 4)[d]; ujung = len(S)
    for s in (-1, 1):
        Q = [(s * z, *r) for z, *r in (S + G if d < 2 else [S[0], S[2], S[4], G[1], G[3]])]; iu = (ujung, ujung, 3)[d]
        le = {na - 1, na} if d < 2 else ()
        sayap(a, 'abu', Q, na, matfn=lambda i, j: 'biru' if i >= iu else 'logam' if j in le else 'abu')
        W = [(s * z, *r) for z, *r in S]
        if d == 0:      # sambungan sirip kemudi dan rumah rel sirip
            for z0, z1, c in ((2.6, 6.0, .74), (6.3, 11.3, .74), (11.6, 16.2, .77)):
                m = 6; f = lambda c: 5 * (.2969 * math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4)
                for i in range(m):
                    p = []
                    for z, dc in ((z0 + (z1 - z0) * i / m, 0), (z0 + (z1 - z0) * (i + 1) / m, 0), (z0 + (z1 - z0) * (i + 1) / m, .03), (z0 + (z1 - z0) * i / m, .03)):
                        _, l, ch, y, tb = potong(W, s * z); cc = c + dc / ch; p.append(V(l + ch * cc, y + ch * tb * f(cc) + .008, s * z))
                    a.masuk(p if (p[1] - p[0]).cross(p[2] - p[0]).y > 0 else p[::-1], [[0, 1, 2, 3]], 'logam', normal=lambda v: V(0, 1, 0))
        if d < 2:
            for z in (3.9, 7.6, 10.2):
                _, l, ch, y, tb = potong(W, s * z); a.putaran('abu', (l + ch * .55, y - .16, s * z), (1, -.05, 0), [(0, .02), (.35, .12), (1.1, .17), (ch * .55, .1), (ch * .55 + .5, .01)], (10, 6)[d])
        # mesin
        ze = s * 5.75; m = (36, 20, 10)[d]
        NP = [(.95, .72), (.35, .84), (.08, .92), (0, .985), (.06, 1.05), (.35, 1.12), (1.1, 1.17), (2.1, 1.12), (3.0, .96), (3.55, .82), (3.52, .74), (2.9, .7)]
        if d == 2: NP = [(.5, .8), (0, .98), (1.0, 1.17), (3.55, .8), (3.3, .5)]
        a.putaran('biru', (11.1, 1.78, ze), (1, -.02, 0), NP, m, tutup=(False, False), matfn=lambda i, j: ('logam' if 1 <= i <= 4 else 'biru' if 4 < i < 10 else 'karet') if d < 2 else ('karet' if i in (0, 3) else 'biru'))
        a.putaran('karet', (12.02 if d < 2 else 11.6, 1.76, ze), (-1, 0, 0), [(0, .82), (.01, 0)], m, tutup=(False, False))
        a.putaran('abu', (12.0 if d < 2 else 11.6, 1.76, ze), (-1, 0, 0), [(0, .24), (.2, .2), (.4, .1), (.48, 0)] if d < 2 else [(0, .24), (.35, 0)], (16, 10, 6)[d], tutup=(False, False))
        if d == 0:
            for i in range(20):
                t = 2 * math.pi * i / 20; e = lambda t, r, x: V(x, 1.76 + r * math.cos(t), ze + r * math.sin(t))
                a.masuk([e(t, .2, 11.9), e(t + .2, .2, 11.98), e(t + .27, .74, 11.98), e(t + .05, .74, 11.9)], [[0, 1, 2, 3]], 'logam', normal=lambda v: V(-1, 0, 0)); a.f[-1][0].reverse() if (a.v[a.f[-1][0][1]] - a.v[a.f[-1][0][0]]).cross(a.v[a.f[-1][0][2]] - a.v[a.f[-1][0][0]]).x > 0 else None
        a.putaran('logam', (13.9, 1.73, ze), (1, -.02, 0), [(0, .6), (1.0, .52), (1.6, .36), (1.55, .3), (2.15, .02)], (24, 14, 7)[d], tutup=(False, True))
        a.prisma('abu', [(11.9, 2.86), (13.4, 3.12), (15.2, 3.22), (17.2, 3.1), (16.4, 2.72), (14.7, 2.42), (12.4, 2.62)], ze - .14, ze + .14, r=.06)
        # sirip mendatar
        H = [(.35, 31.5, 3.9, 5.05, .1), (6.15, 35.35, 1.5, 5.62, .09), (6.32, 35.75, 1.0, 5.64, .07)]
        sayap(a, 'abu', [(s * z, *r) for z, *r in (H if d < 2 else H[:2])], (10, 6, 3)[d])
    # sirip tegak: biru muda, ujung kuning
    F = [(5.0, 28.0, 7.2, 0, .085), (5.75, 29.6, 5.95, 0, .095), (6.6, 30.75, 5.1, 0, .1), (10.0, 33.25, 3.2, 0, .1), (10.9, 33.92, 2.7, 0, .1), (11.55, 34.4, 2.32, 0, .095), (11.72, 34.75, 1.8, 0, .06)]
    if d == 2: F = [F[0], F[2], F[4], F[5]]
    kf = len(F) - (3 if d < 2 else 2); sayap(a, 'biru', F, (12, 7, 3)[d], 'y', matfn=lambda i, j: 'kuning' if i >= kf else 'biru')
    if d == 0:
        for s in (-1, 1):
            p = []
            for y, dx in ((6.5, 0), (10.8, 0), (10.8, .03), (6.5, .03)): _, l, ch, _, tb = potong(F, y); p.append(V(l + ch * .7 + dx, y, s * (ch * tb * .185 * 1.0 + .012) * 1.03))
            a.masuk(p if (p[1] - p[0]).cross(p[2] - p[0]).z * s > 0 else p[::-1], [[0, 1, 2, 3]], 'biru-tua', normal=lambda v, s=s: V(0, 0, s))
    # perut dan roda
    a.bola('putih', (15.4, 2.62, 0), (5.2, .98, 1.95), (4, 3, 2)[d])
    for z in (-.24, .24): roda(a, d, 4.6, .39, z, .39, .24)
    a.silinder('logam', (4.6, .39, -.24), (4.6, .39, .24), .07, 10); a.silinder('logam', (4.6, .39, 0), (4.75, 2.3, 0), .085, 12)
    for s in (-1, 1):
        for z in (-.36, .36): roda(a, d, 17.4, .58, s * 2.9 + z, .58, .4)
        a.silinder('logam', (17.4, .58, s * 2.55), (17.4, .58, s * 3.25), .1, 10); a.silinder('logam', (17.4, .58, s * 2.9), (17.3, 2.9, s * 3.0), .13, 14)
        if d < 2:
            a.silinder('logam', (17.35, 1.5, s * 2.92), (17.2, 2.4, s * 1.6), .06, 8); a.kotak('putih', 17.38, 1.25, s * 3.24, .95, 1.35, .04, .015, (2, 1)[d]); a.kotak('putih', 4.7, 1.4, s * .42, 1.5, .62, .03, .01, (1, 0)[d])
        a.bola('koral!' if s < 0 else 'biru!', (21.0, 4.22, s * 16.75), (.16, .05, .06), 1)
    if d < 2:
        r, y = badan(12); a.bola('koral!', (12.5, y + r + .02, 0), (.16, .12, .1), 2)
        for x in (7.6, 21): a.prisma('putih', [(x, 5.9), (x + .12, 6.25), (x + .32, 6.25), (x + .5, 5.9)], -.02, .02, r=0)
        a.silinder('logam', (4.62, .95, 0), (4.4, .95, 0), .08, 10)

def kepala(a, d):   # kepala garbarata: muka menempel pesawat di +X, lorong masuk dari -X; lantai y 3,45
    a.kotak('putih', -.2, 3.2, 0, 3.0, .28, 3.3, .05, (3, 1, 0)[d]); a.kotak('putih', -.2, 6.0, 0, 3.0, .26, 3.3, .08, (3, 1, 0)[d]); a.kotak('ban', 0, 3.47, 0, 2.9, .02, 3.0, 0)
    for s in (-1, 1):
        a.kotak('biru', -.2, 3.46, s * 1.6, 2.94, 1.0, .1, .02, (2, 1, 0)[d]); a.kotak('kaca', -.2, 4.46, s * 1.6, 2.9, 1.55, .04, 0)
        for x in (-1.62, -.7, .25, 1.22): a.kotak('putih', x, 3.4, s * 1.6, .1, 2.65, .13, .02, (2, 1, 0)[d])
    # tudung lipat berusuk
    m = (8, 4, 2)[d]
    for i in range(m):
        x = 1.35 + .85 * (i + .5) / m; w = .85 / m; k = .06 * (i % 2)
        a.kotak('karet', x, 6.05 - k, 0, w * .96, .2, 3.3 - 2 * k, 0)
        for s in (-1, 1): a.kotak('karet', x, 3.3, s * (1.56 - k), w * .96, 2.8, .16, 0)
    a.kotak('kuning', 1.75, 3.2, 0, .95, .18, 3.0, .03, (2, 1, 0)[d]); a.kotak('karet', 2.24, 3.2, 0, .1, .22, 3.05, .04, (2, 1, 0)[d])
    for s in (-1, 1):
        a.kotak('putih', -.9, .95, s * 1.15, .3, 2.3, .3, .04, (3, 1, 0)[d]); a.kotak('logam', -.9, .5, s * 1.15, .2, 1.0, .2, .02, (2, 1, 0)[d])
        for x in (-1.3, -.5): roda(a, min(d + 1, 2), x, .45, s * 1.15 + s * .35, .45, .3)
        a.silinder('logam', (-1.3, .45, s * 1.5), (-.5, .45, s * 1.5), .07, 10)
    a.kotak('kuning', -.9, .55, 0, .36, .4, 2.6, .05, (3, 1, 0)[d]); a.kotak('putih', -.9, 2.95, 0, .5, .28, 2.7, .05, (3, 1, 0)[d])
    if d < 2:      # tangga petugas di +Z
        for i in range((14, 7)[d]): t = (i + .5) / (14, 7)[d]; a.kotak('logam', -1.6 - 2.6 * (1 - t), 3.3 * t, 2.15, .28, .04, .8, 0)
        for z in (1.74, 2.56): a.tabung('putih', [(-4.25, .05, z), (-1.5, 3.4, z)], .05, 6); a.tabung('logam', [(-4.25, 1.0, z), (-1.5, 4.35, z)], .025, 6)
        a.kotak('koral!', 1.0, 6.26, 1.2, .16, .16, .16, .03, (2, 1)[d])
if __name__ == '__main__': jalankan('6-pesawat', {'pesawat': pesawat, 'kepala-garbarata': kepala})
