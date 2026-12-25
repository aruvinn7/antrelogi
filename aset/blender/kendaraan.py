import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *

def antara(T, x):
    """Interpolasi halus pada tabel [(x, nilai...)]."""
    if x <= T[0][0]: return T[0][1:]
    for a, b in zip(T, T[1:]):
        if x <= b[0]: t = (x - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t) * .5 + t * .5; return [p + (q - p) * t for p, q in zip(a[1:], b[1:])]
    return T[-1][1:]

def roda(r, lebar, jari=5):
    """Roda di sumbu Z, titik asal di pusat as; muka luar di +Z dan -Z sama."""
    def f(a, d):
        a.lantai = False; n = (24, 14, 9)[d]; w = lebar / 2 + (.035 if d == 2 and lebar > .2 else 0); ri = r * .66
        P = [(-w, ri), (-w, r * .93), (-w * .75, r), (w * .75, r), (w, r * .93), (w, ri)] if d == 0 else [(-w, ri), (-w * .85, r), (w * .85, r), (w, ri)] if d == 1 else [(-w, r), (w, r)]
        a.putaran('karet', (0, 0, 0), (0, 0, 1), P, n, tutup=(d == 2, d == 2))
        for s in (-1, 1):
            if d == 2: a.putaran('logam', (0, 0, s * w), (0, 0, s), [(.004, r * .6)], n, tutup=(False, True)) if False else a.loft('logam', [[(r * .6 * math.cos(2 * math.pi * j / 6), r * .6 * math.sin(2 * math.pi * j / 6), s * (w + .005)) for j in range(6)]] * 1 + [[(r * .59 * math.cos(2 * math.pi * j / 6), r * .59 * math.sin(2 * math.pi * j / 6), s * (w + .008)) for j in range(6)]], (False, True)); continue
            a.putaran('logam', (0, 0, 0), (0, 0, s), [(w, ri), (w * .9, ri * .93), (w * .55, ri * .9)], n, tutup=(False, False))
            a.putaran('karet', (0, 0, 0), (0, 0, s), [(w * .66, ri * .92), (w * .7, .0)], n, tutup=(False, False))
            a.putaran('logam', (0, 0, 0), (0, 0, s), [(w * .5, ri * .3), (w * 1.0, ri * .24), (w * 1.04, 0)], (10, 7)[d], tutup=(False, False))
            if d == 0:
                for i in range(jari):
                    t = 2 * math.pi * i / jari; a.T = Matrix.Rotation(t, 4, 'Z'); a.kotak('logam', ri * .56, -ri * .1, s * w * .9, ri * .76, ri * .2, w * .22, .008, 1); a.T = Matrix.Identity(4)
            else: a.putaran('logam', (0, 0, 0), (0, 0, s), [(w * .6, ri * .7), (w * .65, 0)], n // 2, tutup=(False, False))
    return f

def mobil(L, W, badan, kabin, as_, rr=.33, cat='putih*', taksi=False, belakang=False):
    """badan: [(x, setengah lebar, atas)] dari belakang ke depan; kabin: (sabuk xr, xf), (atap xr, xf), y sabuk, y atap."""
    def f(a, d):
        a.uv = True; dasar = .2; R = rr + .055; H = L / 2
        xs = {b[0] for b in badan}
        if d == 0: xs |= {-H + .05 + i * (L - .1) / 22 for i in range(23)}
        elif d == 1: xs |= {-H + .3 + i * (L - .6) / 7 for i in range(8)}
        if d < 2:
            xs = {x for x in xs if all(abs(x - c) > R + .02 for c in as_)}
            for c in as_:
                n = (12, 6)[d]; m = math.asin((rr - dasar) / R); xs |= {c + R * math.cos(math.pi + m - (math.pi + 2 * m) * i / n) for i in range(n + 1)}
        xs = sorted(xs); xs = [x for i, x in enumerate(xs) if i == 0 or x - xs[i - 1] > .004]
        def bawah(x):
            if d == 2: return dasar
            for c in as_:
                if abs(x - c) < R: return max(dasar, rr + math.sqrt(R * R - (x - c) ** 2))
            return dasar + .1 * max(0, (abs(x) - H + .45) / .45) ** 2
        C = []
        for x in xs:
            w, t = antara(badan, x); y0 = bawah(x); m = max(y0 + .02, .52)
            sisi = [(w * .95, y0), (w, min(m, y0 + .07)), (w * 1.005, max(m, y0 + .03)), (w * .985, max(t - .1, y0 + .05)), (w * .93, max(t - .025, y0 + .07)), (w * .55, t + .012)] if d == 0 else [(w * .97, y0), (w, max(m, y0 + .03)), (w * .95, max(t - .03, y0 + .06))]
            C.append([(x, y, -z) for z, y in sisi] + ([(x, t + .025, 0)] if d == 0 else []) + [(x, y, z) for z, y in sisi[::-1]])
        a.loft(cat, C, halus=50)
        lebar = lambda x: antara(badan, x)[0]; atas = lambda x: antara(badan, x)[1]
        # ruang roda gelap dan kolong
        a.kotak('karet', (as_[0] + as_[1]) / 2, dasar + .02, 0, as_[1] - as_[0] + 2 * R + .02, R + rr - dasar - .035, W - .46, 0)
        # rumah kaca
        (br, bf), (ar, af), yb, ya = kabin; hb = min(lebar(br + .3), lebar(bf - .3)) * .93; ha = hb * .82
        U = [(1, -.8), (1, 0), (1, .8), (.93, 1), (.55, 1), (.5, 1), (.1, 1), (0, .8), (0, 0), (0, -.8), (.1, -1), (.5, -1), (.55, -1), (.93, -1)]
        M = ['biru-tua', 'biru-tua', cat, 'biru-tua', 'karet', 'biru-tua', cat, 'biru-tua', 'biru-tua', cat, 'biru-tua', 'karet', 'biru-tua', cat]
        cin = lambda xr, xf, h, y, g=.05: [(xr + (xf - xr) * u + (g if u == 1 else -g * .6 if u == 0 else 0) * (1 - v * v * 1.3), y, v * h) for u, v in U]
        yt = ya - .075; k = (yt - yb) / (ya - yb); mx = lambda p, q, t: p + (q - p) * t
        rg = [cin(br - .02, bf + .03, hb + .005, yb - .05), cin(br, bf, hb, yb), cin(mx(br, ar, k), mx(bf, af, k), mx(hb, ha, k * .85), yt)]
        rg += [cin(ar + .02, af - .03, ha * .97, ya - .02), cin(ar + .16, af - .2, ha * .8, ya + .012), cin(ar + .5, af - .55, ha * .4, ya + .028)] if d == 0 else [cin(ar + .08, af - .1, ha * .9, ya)]
        a.loft(cat, rg, (False, True), halus=44, matfn=lambda i, j: M[j] if i == 1 else cat)
        # lampu, gril, bemper, pelat
        F, B = badan[-1], badan[0]
        for s in (-1, 1):
            a.kotak('putih!', F[0] - .1, F[2] - .13, s * (F[1] - .1), .24, .12, .36, .03, (2, 1, 0)[d], putar=('y', -s * 20)); a.kotak('koral!', B[0] + .08, B[2] - .2, s * (B[1] - .08), .2, .15, .32, .03, (2, 1, 0)[d], putar=('y', s * 16))
        a.kotak('karet', F[0] - .02, .3, 0, .06, .17, F[1] * 1.1, .02, (2, 0, 0)[d]); a.kotak('karet', B[0] + .02, .27, 0, .06, .12, B[1] * 1.3, .02, (2, 0, 0)[d])
        if d < 2:
            a.kotak('abu', F[0] + .012, .34, 0, .012, .1, .4, 0); a.kotak('abu', B[0] - .005, .5, 0, .02, .1, .4, 0)
            for s in (-1, 1):      # spion, sambungan pintu, gagang
                xm = bf - .42; zm = lebar(xm); a.kotak(cat, xm, yb + .0, s * (zm + .08), .1, .13, .2, .035, (2, 1)[d]); 
                if d == 0:
                    a.kotak('biru-tua', xm - .05, yb + .02, s * (zm + .085), .012, .09, .15, .004, 1)
                    xb = mx(br, bf, .525)
                    for x in (bf - .42, xb, max(br + .32, as_[0] + R + .06)): z = lebar(x); a.kotak('karet', x, .34, s * (z * 1.0 + .0), .011, atas(x) - .46, .012, 0)
                    for x in (xb - .16, xb + 1.0 - .16 - .0): x = min(x, bf - .7) if x > xb else x; a.kotak('logam', x, atas(x) - .2, s * (lebar(x) + .006), .17, .025, .025, .008, 1)
                    a.kotak('karet', (as_[0] + as_[1]) / 2, dasar + .0, s * (lebar(0) * .985), as_[1] - as_[0] - 2 * R - .02, .09, .04, .012, 1)
            if d == 0:
                for i in range(2): a.kotak('karet', bf - .05 + .0, atas(bf) + .03, -.35 + .55 * i, .02, .012, .5, .003, 1, putar=('y', 6))
        if ARG.rakit:
            for x in as_:
                for z in (-W / 2 + .115, W / 2 - .115): a.T = Matrix.Translation((x, rr, z)) @ Matrix.Scale(rr / .33, 4); roda(.33, .21)(a, d); a.T = Matrix.Identity(4)
        if taksi: a.kotak('kuning!', (ar + af) / 2, ya + .02, 0, .16, .13, .46, .03, (2, 1, 0)[d]); a.kotak('karet', (ar + af) / 2, ya + .005, 0, .2, .025, .5, 0)
    return f
SEDAN = dict(L=4.6, W=1.8, badan=[(-2.3, .7, .82), (-2.2, .8, .97), (-1.9, .87, 1.0), (-1.2, .9, .98), (0, .905, .95), (1.0, .9, .93), (1.7, .87, .87), (2.08, .83, .8), (2.24, .77, .73), (2.3, .7, .64)], kabin=((-1.75, 1.1), (-1.0, .25), .97, 1.45), as_=(-1.38, 1.4))
SUV = dict(L=4.4, W=1.85, badan=[(-2.2, .76, .95), (-2.12, .86, 1.08), (-1.7, .91, 1.1), (0, .925, 1.06), (1.0, .92, 1.04), (1.65, .89, 1.0), (2.0, .86, .95), (2.15, .8, .88), (2.2, .73, .78)], kabin=((-2.05, 1.05), (-1.75, .3), 1.09, 1.68), as_=(-1.32, 1.36), rr=.36)
MPV = dict(L=4.75, W=1.85, badan=[(-2.375, .78, .98), (-2.3, .87, 1.06), (-1.8, .915, 1.06), (0, .92, 1.02), (1.1, .915, .99), (1.8, .88, .9), (2.15, .84, .82), (2.32, .78, .74), (2.375, .7, .66)], kabin=((-2.25, 1.55), (-2.0, .55), 1.05, 1.82), as_=(-1.4, 1.48))

def bus(a, d):   # 9,6 x 2,45 x 3,05 m; pintu di sisi kiri (-Z)
    a.uv = True; L, W = 9.6, 2.45; H = L / 2; ax = (-2.7, 3.0); R = .56; n = (10, 5, 0)[d]
    g = [(-H, .38), (-H, 1.2), (H, 1.2), (H, .38)]
    for c in ax[::-1]:
        if n: g += [(c + R * math.cos(math.pi * i / n), .38 + (R + .1) * math.sin(math.pi * i / n)) for i in range(n + 1)]
    a.prisma('putih*', g, -W / 2, W / 2, r=.06, seg=(2, 1, 0)[d]); a.kotak('karet', .0, .4, 0, L - .5, .6, W - .7, 0)
    nw = 6; U = [(1, -.86), (1, .0), (1, .86), (.985, 1)]; M = ['biru-tua', 'biru-tua', 'putih*']; tepi = [.985]
    sisi = [.985 - .955 * i / nw for i in range(nw + 1)]
    for i in range(nw):
        a0, b0 = sisi[i], sisi[i + 1]; U += [(b0 + .008, 1), (b0, 1)] if i < nw - 1 else [(b0, 1)]; M += ['biru-tua', 'karet'] if i < nw - 1 else ['biru-tua']
    M += ['putih*']; U += [(0, .86), (0, 0), (0, -.86)]; M += ['biru-tua', 'biru-tua', 'putih*']; K = [q for q in U if q[1] == 1][::-1]; U += [(u, -1) for u, _ in K]; M += M[3:3 + len(K) - 1][::-1] + ['putih*']
    c = lambda y, s, sx=0, dpn=0: [(-H + sx + (L - 2 * sx) * u + (.05 * (1 - v * v) - dpn if u == 1 else 0), y, v * W / 2 * s) for u, v in U]
    rg = [c(1.15, .995), c(1.32, .995, 0, .0), c(2.55, .97, .03, .1), c(2.8, .96, .04, .14), c(2.95, .9, .12, .14), c(3.0, .7, .4, .1)] if d == 0 else [c(1.15, .995), c(1.32, .995), c(2.55, .97, .03, .1), c(2.86, .955, .05, .14), c(2.98, .82, .25, .1)]
    a.loft('putih*', rg, (False, True), halus=44, matfn=lambda i, j: M[j] if i == 1 else 'putih*')
    for s in (-1, 1):
        a.kotak('biru', 0, .98, s * (W / 2 + .004), L - .3, .14, .012, .004, (1, 0, 0)[d])
        a.kotak('putih!', H - .0, .62, s * .9, .05, .16, .4, .02, (2, 1, 0)[d]); a.kotak('koral!', -H, .7, s * 1.02, .04, .34, .16, .02, (2, 1, 0)[d])
        if d < 2: a.kotak('karet', H + .12, 1.95, s * 1.28, .08, .42, .16, .03, (2, 1)[d]); a.kotak('karet', H - .0, 2.4, s * 1.24, .3, .035, .04, 0)
    a.kotak('biru-tua', H - .03, 2.6, 0, .1, .22, 1.7, .02, (1, 0, 0)[d]); a.kotak('karet', H - .005, .4, 0, .04, .14, 1.9, .01, (1, 0, 0)[d])
    for x in (4.0, .1):          # pintu lipat
        a.kotak('biru-tua', x, .5, -W / 2 - .004, 1.08, 1.98, .02, .01, (1, 0, 0)[d])
        if d < 2:
            for q in (-.54, 0, .54): a.kotak('abu', x + q, .48, -W / 2 - .012, .045, 2.02, .02, 0)
    if d < 2:
        for x in (-2.4, 1.4): a.kotak('abu', x, 2.96, 0, 2.0, .2, 1.5, .06, (3, 1)[d]); a.kotak('logam', x, 3.155, 0, 1.5, .02, 1.1, .008, (1, 0)[d])
        if d == 0:
            for x in (-2.4, 1.4):
                for i in range(8): a.kotak('karet', x - .6 + i * .17, 3.17, 0, .05, .012, .9, 0)
            for s in (-1, 1):
                for x in (-1.5, -.5, .5, 1.6): a.kotak('karet', x, .45, s * W / 2, .012, .5, .012, 0)

def traktor(a, d):   # 2,9 x 1,4 m
    n = (10, 5, 0)[d]; R = .36; g = [(-1.4, .3), (-1.4, .78), (-1.2, .85), (-.35, .85), (-.3, .5), (.25, .5), (.33, .98), (1.25, .9), (1.42, .75), (1.42, .3)]
    for c in (.92, -.88):
        if n: g += [(c + R * math.cos(math.pi * i / n), .3 + (R + .04) * math.sin(math.pi * i / n)) for i in range(n + 1)]
    a.prisma('putih', g, -.68, .68, r=.05, seg=(2, 1, 0)[d]); a.kotak('karet', 0, .2, 0, 2.5, .28, .85, 0)
    for s in (-1, 1): a.kotak('biru', .82, .74, s * .685, .95, .09, .012, 0); a.kotak('putih!', 1.41, .56, s * .46, .04, .13, .2, .02, (2, 1, 0)[d]); a.kotak('koral!', -1.4, .55, s * .52, .03, .1, .14, 0)
    a.kotak('karet', 1.42, .3, 0, .1, .16, 1.3, .04, (2, 1, 0)[d]); a.kotak('karet', -1.42, .32, 0, .08, .14, 1.2, .03, (2, 1, 0)[d])
    a.kotak('biru-tua', -.42, .84, 0, .5, .12, 1.0, .04, (3, 1, 0)[d]); a.kotak('biru-tua', -.7, .92, 0, .12, .5, 1.0, .05, (3, 1, 0)[d], putar=('z', 10))
    if d < 2:
        a.silinder('karet', (.3, .9, .3), (.08, 1.12, .3), .025, 8); n = (18, 10)[d]
        c = V(.07, 1.13, .3); u = V(.7, .7, 0).normalized(); w = V(0, 0, 1)
        a.loft('karet', [[c + (u * math.cos(t) + w * math.sin(t)) * (.17 + .018 * math.cos(q)) + V(-.7, .7, 0) * .018 * math.sin(q) for q in [2 * math.pi * k / 6 for k in range(6)]] for t in [2 * math.pi * i / n for i in range(n + 1)]], (False, False), halus=70)
    for x in (.42, -1.1):
        for s in (-1, 1): a.tabung('putih', [(x, .8, s * .62), (x - .06, 1.93, s * .58)], .028, 8, tutup=False)
    a.kotak('putih', -.38, 1.9, 0, 1.75, .07, 1.36, .03, (3, 1, 0)[d]); a.kotak('kuning!', -.95, 1.97, 0, .12, .1, .12, .03, (2, 1, 0)[d])
    a.silinder('logam', (-1.4, .4, 0), (-1.56, .4, 0), .04, 10)
    for x in (.92, -.88):
        for s in (-1, 1): a.T = Matrix.Translation((x, .3, s * .58)); L0 = a.lantai; roda(.3, .2, 5)(a, min(d + 1, 2)); a.lantai = L0; a.T = Matrix.Identity(4)
def kereta(a, d):    # 2,4 x 1,5 x 1,5 m, bak terbuka di kedua sisi Z; lantai muat di y 0,42
    a.kotak('kuning', 0, .3, 0, 2.3, .12, 1.46, .025, (2, 1, 0)[d]); a.kotak('ban', 0, .415, 0, 2.2, .015, 1.36, 0)
    for s in (-1, 1):
        a.kotak('putih', s * 1.12, .42, 0, .05, .98, 1.4, .02, (2, 1, 0)[d])
        if d < 2: a.kotak('biru', s * 1.15, .6, 0, .014, .62, 1.14, .005, (1, 0)[d])
        for z in (-.7, .7): a.kotak('kuning', s * 1.12, .36, z, .07, .97, .07, .015, (2, 1, 0)[d])
        a.kotak('biru', 0, 1.22, s * .715, 2.18, .12, .02, .006, (1, 0, 0)[d])     # tirai tergulung
        if d == 0: a.silinder('biru-tua', (-1.08, 1.22, s * .715), (1.08, 1.22, s * .715), .035, 10)
        a.kotak('kuning', 0, .42, s * .705, 2.2, .1, .03, .01, (1, 0, 0)[d])
    n = (8, 4, 2)[d]; A = [(-.77 + 1.54 * i / n, 1.39 + .1 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    a.prisma('putih', A + [(z, y - .035) for z, y in A[::-1]], -1.2, 1.2, 'zy', 0)
    a.tabung('logam', [(1.15, .34, 0), (1.5, .3, 0)], .03, 8); a.kotak('logam', -1.2, .3, 0, .1, .08, .12, 0)
    for x in (.78, -.78):
        for s in (-1, 1): a.T = Matrix.Translation((x, .17, s * .56)); L0 = a.lantai; roda(.17, .11)(a, min(d + 1, 2)); a.lantai = L0; a.T = Matrix.Identity(4)

E = lambda p: {'roda': {'mesh': 'mobil-roda', 'posisi': [[x, p.get('rr', .33), z] for x in p['as_'] for z in (-p['W'] / 2 + .115, p['W'] / 2 - .115)], 'skala': round(p.get('rr', .33) / .33, 3)}}
if __name__ == '__main__':
    jalankan('5-kendaraan', {'mobil-sedan': mobil(**SEDAN), 'mobil-suv': mobil(**SUV), 'mobil-mpv': mobil(**MPV), 'taksi': mobil(**SEDAN, taksi=True), 'mobil-roda': roda(.33, .21), 'bus': bus, 'bus-roda': roda(.48, .28, 8), 'traktor': traktor, 'kereta': kereta},
        ekstra={'mobil-sedan': E(SEDAN), 'taksi': E(SEDAN), 'mobil-suv': E(SUV), 'mobil-mpv': E(MPV), 'bus': {'roda': {'mesh': 'bus-roda', 'posisi': [[x, .48, z] for x in (-2.7, 3.0) for z in (-1.05, 1.05)], 'skala': 1}}},
        contoh={'taksi': '#FFCB52', 'mobil-mpv': '#F3F8FB', 'mobil-suv': '#6EC6F0'})
