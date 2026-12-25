import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *

def isi_baki(a, d, y=0, x=0, z=0, mat='biru'):
    k = (2, 1, 0)[d]; R = lambda sx, sz, r, h: [(x + p, y + h, z + q) for p, q in segi_bulat(sx, sz, r, k)]
    C = [R(.51, .33, .055, 0), R(.6, .42, .08, .13), R(.56, .38, .06, .13), R(.5, .32, .05, .018)]
    if d == 0: C = C[:1] + [R(.572, .392, .07, .108), R(.6, .42, .08, .112)] + C[1:]
    a.loft(mat, C if d < 2 else [C[0], C[1], C[3]], (True, True), halus=48)
def baki(a, d):
    isi_baki(a, d)
    if d == 0:
        for s in (-1, 1): a.kotak('biru-tua', s * .291, .055, 0, .012, .03, .13, 0, putar=('z', -s * 16))

def xray(a, d):
    a.kotak('putih', 0, .1, 0, 1.9, .66, 1.02, .03)
    a.kotak('karet', 0, .0, 0, 1.75, .12, .88, 0)
    a.prisma('putih', [(-.92, .7), (-.92, 1.28), (-.68, 1.6), (.68, 1.6), (.92, 1.28), (.92, .7)], -.56, .56, r=.06, seg=(3, 1, 0)[d])
    a.kotak('logam', 0, .7, 0, 2.8, .1, .78, .015); a.kotak('ban', 0, .795, 0, 2.76, .025, .62, .008, (1, 0, 0)[d])
    for s in (-1, 1):
        # mulut terowongan berongga dengan tirai timbal
        for z in (-.385, .385): a.kotak('biru', s * 1.03, .8, z, .3, .48, .07, .015, (2, 1, 0)[d])
        a.kotak('biru', s * 1.03, 1.27, 0, .3, .07, .84, .015, (2, 1, 0)[d])
        n = (7, 4, 1)[d]
        for i in range(n):
            w = .7 / n; a.kotak('karet', s * (1.08 + (.012 if i % 2 else 0)), .83, -.35 + w * (i + .5), .012, .445, w * .93, 0)
        if d < 2:
            for z in (-.3, .3):
                a.kotak('logam', s * 1.24, .06, z, .06, .66, .06, .01, (1, 0, 0)[d]); a.silinder('karet', (s * 1.24, 0, z), (s * 1.24, .06, z), .05, 12)
            a.silinder('logam', (s * 1.4, .775, -.33), (s * 1.4, .775, .33), .035, 12)
    for s in (-1, 1):
        a.kotak('biru', 0, 1.02, s * .562, 1.84 if d == 2 else 1.72, .09, .02, .006, (1, 0, 0)[d])
        if d < 2:
            for x in (-.62, 0, .62): a.kotak('putih', x, .2, s * .512, .56, .46, .02, .008, (2, 1, 0)[d])
        if d == 0:
            for x in (-.62, 0, .62):
                a.kotak('logam', x + .2, .42, s * .526, .025, .1, .02, .006, 1)
                for j in range(5): a.kotak('karet', x - .06, .27 + j * .03, s * .522, .26, .012, .006, 0)
            for x in (-.5, .5): a.kotak('logam', x, 1.18, s * .565, .5, .26, .012, .005, 1)
        if d < 2: a.silinder('koral', (.78, .93, s * .56), (.78, .93, s * .6), .035, 14, .008)
    # layar petugas dan lampu tanda di atas
    a.kotak('karet', -.25, 1.73, .12, .56, .36, .045, .015, putar=('x', -10)); a.kotak('biru-tua', -.25, 1.75, .147, .5, .3, .012, .004, (1, 0, 0)[d], putar=('x', -10))
    if d < 2:
        a.silinder('logam', (-.25, 1.58, .08), (-.25, 1.8, .08), .03, 12); a.silinder('logam', (-.25, 1.595, .08), (-.25, 1.62, .08), .13, 20, .006)
        a.kotak('putih', -.25, 1.6, .37, .5, .03, .17, .01); a.kotak('karet', -.25, 1.625, .37, .44, .012, .12, .004, (1, 0, 0)[d])
        if d == 0:
            for i in range(10):
                for j in range(3): a.kotak('logam', -.43 + i * .04, 1.634, .33 + j * .04, .03, .01, .03, 0)
        a.silinder('logam', (.55, 1.58, -.3), (.55, 1.72, -.3), .02, 10); a.silinder('kuning!', (.55, 1.72, -.3), (.55, 1.8, -.3), .045, 16, .012); a.silinder('biru', (.55, 1.8, -.3), (.55, 1.88, -.3), .045, 16, .012)

def rol(a, d):
    L = 1.8
    for z in (-.42, .42): a.kotak('putih', 0, .69, z, L, .12, .05, .012)
    if d == 2: a.kotak('logam', 0, .73, 0, L, .055, .8, 0)
    else:
        n = (18, 10)[d]
        for i in range(n):
            x = -L / 2 + L * (i + .5) / n; a.silinder('logam', (x, .765, -.4), (x, .765, .4), (.036, .055)[d], 9, tutup=(False, False))
        a.kotak('karet', 0, .66, 0, L - .02, .02, .8, 0)
    for z in (-.42, .42): a.kotak('biru', 0, .72, z * 1.066, L, .04, .012, .004, (1, 0, 0)[d])
    for x in (-.65, .65):
        for z in (-.38, .38):
            a.kotak('logam', x, .03 if d < 2 else 0, z, .055, .66, .055, .01, (1, 0, 0)[d])
            if d < 2: a.silinder('karet', (x, 0, z), (x, .035, z), .045, 10)
        if d < 2: a.kotak('logam', x, .2, 0, .04, .05, .72, .008, (1, 0, 0)[d])
    if d < 2:
        for z in (-.38, .38): a.kotak('logam', 0, .2, z, 1.28, .04, .03, .006, (1, 0, 0)[d])

def gerbang(a, d):
    for s in (-1, 1):
        a.kotak('putih', 0, .03, s * .47, .58, 2.1, .1, .045, (3, 1, 0)[d]) if d < 2 else a.kotak('putih', 0, 0, s * .47, .58, 2.13, .1, 0)
        a.kotak('karet', 0, 0, s * .47, .66, .035, .16, .01, (1, 0, 0)[d])
        for e in (-1, 1):
            a.kotak('biru!', e * .287, .25, s * .47, .016, 1.6, .045, .006, (1, 0, 0)[d])
        if d < 2:
            a.kotak('biru', 0, .2, s * .419, .42, 1.7, .008, 0)
            for i in range((6, 3)[d]): a.kotak('putih', 0, .3 + i * (1.5 / (6, 3)[d]), s * .414, .36, (.16, .34)[d], .008, 0)
    a.kotak('putih', 0, 2.06, 0, .5, .24, 1.09, .04, (3, 1, 0)[d])
    for e in (-1, 1): a.kotak('biru-tua', e * .252, 2.12, 0, .012, .12, .5, 0)
    if d < 2:
        for e in (-1, 1):
            a.silinder('kuning!', (e * .25, 2.18, .36), (e * .268, 2.18, .36), .035, 12); a.silinder('koral', (e * .25, 2.18, -.36), (e * .268, 2.18, -.36), .035, 12)
        a.kotak('karet', 0, 0, 0, .56, .012, .84, .005, (1, 0, 0)[d])

def meja(a, d):
    a.kotak('putih', 0, .84, 0, 1.8, .05, .8, .018, (3, 1, 0)[d]); a.kotak('biru', 0, .79, 0, 1.76, .05, .76, .006, (1, 0, 0)[d])
    a.kotak('putih', 0, .26, 0, 1.68, .035, .68, .01, (2, 1, 0)[d])
    for x in (-.82, .82):
        for z in (-.34, .34):
            a.kotak('logam', x, .03 if d < 2 else 0, z, .055, .77, .055, .012, (2, 1, 0)[d])
            if d < 2: a.silinder('karet', (x, 0, z), (x, .035, z), .04, 12)
    e = 1 if d == 0 else d
    for x, n in ((-.5, 5), (.12, 3)):
        if d == 0:
            for i in range(n): isi_baki(a, 1, .295 + i * .045, x, 0)
        else:
            a.kotak('biru', x, .295, 0, .58, .1 + n * .045, .4, .02, (0, 1, 0)[d])
    if d == 0: isi_baki(a, 0, .89, -.45, 0); isi_baki(a, 1, .89, .3, .05)
    elif d == 1: isi_baki(a, 1, .89, -.45, 0); isi_baki(a, 2, .89, .3, .05)

def xray_koper(a, d):   # 3,5 x 2,1 x 2,2 m; ban setinggi 0,8 menembus sepanjang X
    q = (3, 1, 0)[d]; a.kotak('karet', 0, 0, 0, 3.1, .14, 1.9, 0)
    a.kotak('logam', 0, .68, 0, 3.5, .1, 1.04, .015, (2, 1, 0)[d]); a.kotak('ban', 0, .775, 0, 3.48, .03, .9, .008, (1, 0, 0)[d])
    for s in (-1, 1):       # dua rumah mesin; di antaranya cincin biru
        a.kotak('putih', s * .82, .12, 0, 1.42, 1.9, 2.1, .09, q)
        for z in (-.62, .62): a.kotak('biru', s * 1.56, .72, z, .26, .86, .12, .02, (2, 1, 0)[d])
        a.kotak('biru', s * 1.56, 1.53, 0, .26, .12, 1.36, .02, (2, 1, 0)[d])
        n = (9, 5, 1)[d]
        for i in range(n): w = 1.12 / n; a.kotak('karet', s * (1.6 + (.014 if i % 2 else 0)), .81, -.56 + w * (i + .5), .014, .73, w * .94, 0)
        for t in (-1, 1):
            a.kotak('biru', s * .82, 1.5, t * 1.052, 1.24, .12, .016, .005, (1, 0, 0)[d])
            if d < 2:
                for x in (.5, 1.14): a.kotak('putih', s * x, .3, t * 1.052, .58, 1.08, .018, .008, (2, 1)[d])
            if d == 0:
                for x in (.5, 1.14):
                    a.kotak('logam', s * x + .2, .8, t * 1.066, .03, .16, .025, .008, 1)
                    for j in range(6): a.kotak('karet', s * x - .06, .4 + j * .04, t * 1.062, .32, .015, .008, 0)
                    for e in (-.24, .24): a.silinder('logam', (s * x + e, 1.3, t * 1.06), (s * x + e, 1.3, t * 1.068), .014, 8)
    a.kotak('biru', 0, .12, 0, .34, 1.96, 2.18, .07, q); a.kotak('putih!', 0, 2.075, 0, .08, .02, 1.7, 0)
    for t in (-1, 1): a.kotak('putih!', 0, .45, t * 1.09, .08, 1.3, .014, 0)
    a.kotak('karet', -.95, 1.72, 1.06, .52, .34, .05, .015, (2, 1, 0)[d], putar=('x', -8)); a.kotak('biru-tua', -.95, 1.745, 1.09, .46, .28, .012, 0, putar=('x', -8))
    if d < 2:
        for t in (-1, 1): a.silinder('koral', (1.42, 1.72, t * 1.045), (1.42, 1.72, t * 1.085), .045, 14, .01)
        a.silinder('logam', (.9, 2.0, .6), (.9, 2.12, .6), .025, 10); a.silinder('kuning!', (.9, 2.12, .6), (.9, 2.22, .6), .055, 16, .014)
        a.kotak('logam', -.82, 2.01, -.3, .8, .09, .8, .02, (2, 1)[d])
        if d == 0:
            for i in range(7): a.kotak('karet', -1.12 + i * .1, 2.098, -.3, .04, .008, .62, 0)
            for s in (-1, 1): a.silinder('logam', (s * 1.72, .74, -.5), (s * 1.72, .74, .5), .04, 14)

jalankan('1-keamanan', {'xray': xray, 'rol-konveyor': rol, 'gerbang-pindai': gerbang, 'meja-baki': meja, 'baki': baki, 'xray-koper': xray_koper})
