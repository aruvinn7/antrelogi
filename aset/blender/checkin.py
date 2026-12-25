import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *

def loket(a, d):   # penumpang di +X, petugas di -X
    a.kotak('karet', -.02, 0, 0, .64, .09, 1.4, 0)
    a.kotak('putih', 0, .08, 0, .7, .92, 1.5, .035, (3, 1, 0)[d])
    a.kotak('biru', .345, .16, 0, .03, .62, 1.36, .012, (2, 1, 0)[d])
    if d < 2:
        for i in range((9, 0)[d]): a.kotak('biru', .361, .2, -.6 + i * .15, .012, .54, .05, .005, 1)
        a.kotak('biru!', .352, .85, 0, .012, .025, 1.36, 0)
    a.kotak('putih', -.06, .985, 0, .78, .04, 1.56, .015, (2, 1, 0)[d])
    a.kotak('biru', .26, 1.02, -.1, .24, .08, 1.3, .02, (2, 1, 0)[d])
    a.kotak('karet', -.1, 1.13, .28, .035, .33, .54, .012, (1, 1, 0)[d], putar=('z', 8)); a.kotak('biru-tua', -.121, 1.15, .28, .01, .28, .49, 0, putar=('z', 8))
    if d < 2:
        a.silinder('logam', (-.08, 1.02, .28), (-.09, 1.2, .28), .025, 8); a.silinder('logam', (-.1, 1.023, .28), (-.1, 1.038, .28), .11, 14)
        a.kotak('karet', -.32, 1.024, .28, .15, .018, .42, .005, (1, 0, 0)[d])
        a.kotak('putih', -.12, 1.024, -.42, .3, .15, .24, .025, (2, 1, 0)[d]); a.kotak('karet', -.1, 1.172, -.42, .05, .006, .18, 0)
        if d == 0:
            a.kotak('putih', -.09, 1.17, -.42, .004, .09, .06, 0)
            for i in range(3): a.kotak('logam', -.32, 1.04, .15 + i * .13, .12, .006, .11, 0)
            for z in (.35, -.35): a.kotak('logam', -.35, .5, z, .02, .3, .5, .008, 1); a.kotak('karet', -.365, .7, z, .02, .02, .16, 0)
    a.kotak('karet', .12, 1.38, -.12, .035, .22, .38, .012, (1, 1, 0)[d]); a.kotak('biru!', .139, 1.395, -.12, .008, .19, .35, 0)
    a.silinder('logam', (.115, 1.0, -.12), (.115, 1.4, -.12), .018, 8, min_=4)

def timbangan(a, d):   # koper masuk dari +X menuju -X, panjang 3,1 m
    L = 3.1
    a.kotak('putih', 0, .07, 0, L, .28, .62, .02, (2, 1, 0)[d]); a.kotak('karet', 0, 0, 0, L - .15, .08, .52, 0)
    for z in (-.325, .325): a.kotak('biru', 0, .3, z, L, .15, .05, .015, (2, 1, 0)[d])
    for x, l in ((1.0, 1.08), (-.56, 1.96)): a.kotak('ban', x, .345, 0, l, .04, .58, .015, (1, 1, 0)[d])
    if d < 2:
        for x in (1.54, .44, -1.54): a.silinder('logam', (x, .36, -.29), (x, .36, .29), .022, 8, tutup=(False, False))
        if d == 0:
            for x in (-1.2, -.4, .4, 1.2): a.kotak('putih', x, .11, .313, .72, .17, .012, .005, 1)
    a.silinder('logam', (1.38, .0, .4), (1.38, .95, .4), .025, 8, min_=4)
    a.kotak('karet', 1.38, .9, .4, .06, .16, .3, .02, (1, 1, 0)[d]); a.kotak('kuning!', 1.413, .93, .4, .006, .1, .24, 0)

def keras(sx, sy, sz, nr):
    """Koper cangkang keras berusuk; tebal sx (X), lebar sz (Z)."""
    def f(a, d):
        a.uv = True; b = .055; k = (2, 1, 1)[d]; g = segi_bulat(sx, sz, .05, k)
        if d < 2:
            o = []; n = (nr, 2)[d]
            for i, (p, q) in enumerate(g):
                o.append((p, q)); p2, q2 = g[(i + 1) % len(g)]
                if abs(p - p2) < 1e-6 and abs(q - q2) > sz * .5:
                    for j in range(n):
                        w = (q2 - q) / n; c = q + w * (j + .5); w *= .3; t = p - math.copysign(.014, p)
                        o += [(p, c - w * .8), (t, c - w * .45), (t, c + w * .45), (p, c + w * .8)] if d == 0 else [(p, c - w * .7), (t, c), (p, c + w * .7)]
            g = o
        R = lambda s, y: [(p * (1 - 2 * s / sx), y, q * (1 - 2 * s / sz)) for p, q in g]
        C = [R(.028, b), R(0, b + .035), R(0, b + sy - .035), R(.028, b + sy)] if d < 2 else [R(0, b - .03), R(0, b + sy)]
        a.loft('putih*', C, halus=40)
        if d == 0: a.kotak('karet', 0, b + .04, 0, .012, sy - .08, sz + .006, 0)
        for x in (-sx * .3, sx * .3):
            for z in (-sz * .38, sz * .38):
                if d == 0: a.silinder('karet', (x, .028, z - .015), (x, .028, z + .015), .028, 7)
                elif d == 1: a.kotak('karet', x, 0, z, .045, .056, .03, 0)
        h = b + sy
        if d == 0: a.tabung('karet', [(0, h - .01, -.075), (0, h + .035, -.06), (0, h + .035, .06), (0, h - .01, .075)], .011, 4, tutup=False)
        elif d == 1: a.kotak('karet', 0, h, 0, .02, .035, .14, 0)
    return f
def gagang(a, d):  # gagang tarik koper kabin, terulur sampai y 1,0; ditambahkan saat koper ditarik
    a.uv = True
    if d < 2:
        for z in (-.09, .09): a.kotak('logam', -.06, .53, z, .014, .45, .018, 0)
    else: a.kotak('logam', -.06, .53, 0, .012, .45, .15, 0)
    a.kotak('karet', -.06, .97, 0, .028, .035, .22, .012, (1, 0, 0)[d])
def tas(a, d):
    a.uv = True; n = (12, 8, 5)[d]; C = []
    for x, k in ((-.3, .72), (-.285, .9), (-.24, 1), (.24, 1), (.285, .9), (.3, .72)) if d == 0 else ((-.3, .85), (.3, .85)) if d == 2 else ((-.3, .75), (-.26, 1), (.26, 1), (.3, .75)):
        C.append([(x, .16 + .16 * k * (abs(math.sin(t)) ** .7) * math.copysign(1, math.sin(t)), .15 * k * (abs(math.cos(t)) ** .7) * math.copysign(1, math.cos(t))) for t in [2 * math.pi * (i + .5) / n for i in range(n)]])
    a.loft('putih*', C, halus=65)
    if d < 2:
        for x in (-.13, .13): a.kotak('karet', x, .0, 0, .03, .325, .312, .03 if d == 0 else 0)
        for s in (-1, 1): a.tabung('karet', [(-.13, .3, s * .07), (-.1, .42, s * .05), (.1, .42, s * .05), (.13, .3, s * .07)], .011, 4, tutup=False)
def ransel(a, d):
    a.uv = True; k = (2, 1, 0)[d]
    R = lambda sx, sz, y, dx=0: [(p + dx, y, q) for p, q in segi_bulat(sx, sz, .06, k)]
    a.loft('putih*', [R(.13, .24, 0), R(.18, .3, .035), R(.19, .31, .28), R(.15, .27, .42, -.01), R(.07, .15, .475, -.02)] if d == 0 else [R(.17, .29, 0), R(.19, .31, .28), R(.1, .2, .465, -.015)] if d == 1 else [R(.18, .3, 0), R(.12, .22, .46)], halus=60)
    # saku di -X (jauh dari punggung), tali bahu di +X
    if d < 2: a.kotak('karet', -.1, .05, 0, .07, .19, .23, .03, (2, 1, 0)[d])
    if d == 0: a.tabung('karet', [(-.0, .46, -.04), (0, .5, -.03), (0, .5, .03), (0, .46, .04)], .008, 4, tutup=False)
    if d < 2:
        for z in (-.09, .09): a.kotak('karet', .1, .08, z, .02, .34, .04, 0)

def troli(a, d):   # didorong ke arah +X
    r = .016; k = (3, 1, 0)[d]
    for s in (-1, 1):
        a.tabung('logam', lengkung([(.46, .16, s * .16), (-.36, .2, s * .27), (-.5, .98, s * .27)], .09, k), r, 8)
        a.silinder('karet', (-.36, .075, s * .25 - .02), (-.36, .075, s * .25 + .02), .075, 16, .012 if d == 0 else 0)
        if d < 2: a.kotak('logam', -.36, .1, s * .25, .06, .09, .06, .008, (1, 0, 0)[d])
    a.silinder('karet', (.42, .06, -.02), (.42, .06, .02), .06, 16, .012 if d == 0 else 0)
    n = (6, 4, 0)[d]
    for i in range(n):
        x = -.3 + .7 * i / (n - 1); w = .27 - (x + .36) / .82 * .11; a.silinder('logam', (x, .198 - (x + .36) * .05, -w), (x, .198 - (x + .36) * .05, w), .009, 6, tutup=(False, False), min_=4)
    if d == 2: a.prisma('logam', [(.44, .16), (.44, -.16), (-.36, -.27), (-.36, .27)], .17, .19, 'xz', 0)
    a.tabung('logam', lengkung([(.46, .16, -.16), (.49, .3, -.14), (.49, .3, .14), (.46, .16, .16)], .05, k), r, 8)
    a.silinder('biru', (-.5, .98, -.29), (-.5, .98, .29), .026, 12, .008 if d == 0 else 0)
    a.kotak('biru', -.44, .68, 0, .02, .22, .5, .012, (2, 1, 0)[d], putar=('z', 10))
    if d < 2:
        for y in (.36, .5): a.silinder('logam', (-.36 - (y - .2) * .18, y, -.27), (-.36 - (y - .2) * .18, y, .27), .009, 6, tutup=(False, False))
        a.tabung('logam', lengkung([(-.44, .72, -.2), (-.27, .7, -.2), (-.27, .7, .2), (-.44, .72, .2)], .05, k), .008, 6)

C = {'koper-kabin': '#6EC6F0', 'koper-bagasi': '#DB4A36', 'tas-jinjing': '#FFCB52', 'ransel': '#1B5F86'}
if __name__ == '__main__':
    jalankan('2-checkin', {'loket': loket, 'timbangan': timbangan, 'koper-kabin': {'koper-kabin': keras(.22, .48, .36, 5), 'koper-gagang': gagang}, 'koper-bagasi': keras(.29, .66, .47, 6), 'tas-jinjing': tas, 'ransel': ransel, 'troli': troli}, contoh=C)
