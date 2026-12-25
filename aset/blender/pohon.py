import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *
# Tinggi acuan sekitar 5 m; skala per instance 0,85-1,3. Titik asal di pangkal batang.
def batang(a, pts, r0, r1, n):
    pts = [Vector(p) for p in pts]; C = []
    for i, p in enumerate(pts):
        r = r0 + (r1 - r0) * i / (len(pts) - 1) + (r0 * .5 if i == 0 else 0); C.append([p + V(math.cos(2 * math.pi * j / n), 0, math.sin(2 * math.pi * j / n)) * r for j in range(n)])
    a.loft('batang', C, (False, False), halus=80)
def gumpal(a, L, sub, amp=.13, bawah=-.5):
    for i, (x, y, z, r, ry) in enumerate(L): a.bola('daun', (x, y, z), (r, ry, r), sub[min(i, len(sub) - 1)], amp, 2.2, i + 1, bawah)
def tajuk(a, c, R, n, r, sub_inti, amp=.12, bawah=-.6, benih=0, atas=1.0, lancip=0):
    """Tajuk dari gumpalan kecil yang tersebar merata (spiral emas) di permukaan elipsoid, dengan inti di dalamnya."""
    c = Vector(c); acak = random.Random(benih); a.bola('daun', c, V(R[0] * (1 - lancip * .5 * (a.d < 2)), R[1], R[2] * (1 - lancip * .5 * (a.d < 2))) * (1.03 if a.d == 2 else .86), sub_inti, .09 if a.d else amp, 2.0, benih + 1, bawah)
    for i in range(n):
        y = atas - (atas - bawah) * (i + .5) / n; t = i * 2.39996 + benih; q = math.sqrt(max(0, 1 - y * y)); k = r * acak.uniform(.82, 1.2)
        p = c + V(math.cos(t) * q * R[0], y * R[1], math.sin(t) * q * R[2]) * (.74 if a.d == 0 else .52); p.x *= 1 - lancip * y; p.z *= 1 - lancip * y; k *= 1 - lancip * y * .6; a.bola('daun', p, (k, k * .82, k), 2 if a.d < 2 else 1, .13, 2.1, benih * 40 + i + 3, -.6)
def bulat(a, d):
    batang(a, [(0, 0, 0), (.03, .5, 0), (0, 1.3, .03), (.02, 2.6, 0)] if d < 2 else [(0, 0, 0), (0, 2.2, 0)], .13, .08, (9, 6, 4)[d])
    tajuk(a, (0, 3.4, 0), (1.45, 1.5, 1.45), (19, 6, 0)[d], (.62, .92, 0)[d], 2, benih=1)
def tinggi(a, d):
    batang(a, [(0, 0, 0), (.02, .6, 0), (0, 1.6, 0)] if d < 2 else [(0, 0, 0), (0, 1.3, 0)], .1, .07, (9, 6, 4)[d])
    tajuk(a, (0, 2.95, 0), (.85, 2.0, .85), (19, 6, 0)[d], (.44, .62, 0)[d], 2, bawah=-.85, benih=2, atas=.97, lancip=.38)
def rindang(a, d):
    batang(a, [(0, 0, 0), (.04, .5, .02), (-.02, 1.4, 0), (0, 3.1, 0)] if d < 2 else [(0, 0, 0), (0, 3, 0)], .17, .12, (9, 6, 4)[d])
    if d == 0:
        for x, y, z in ((1.05, 3.0, .5), (-1.0, 3.0, .45), (.1, 3.1, -1.0)): batang(a, [(0, 1.8, 0), (x * .45, 2.4, z * .45), (x, y, z)], .07, .04, 5)
    tajuk(a, (0, 3.6, 0), (2.05, 1.05, 2.05), (19, 6, 0)[d], (.74, 1.15, 0)[d], 2, bawah=-.3, benih=3, atas=.95)
def semak(a, d): tajuk(a, (0, .38, 0), (.7, .45, .62), (8, 3, 0)[d], (.3, .42, 0)[d], (2, 2, 2)[d], bawah=-.2, benih=4)
jalankan('4-pohon', {'pohon-bulat': bulat, 'pohon-tinggi': tinggi, 'pohon-rindang': rindang, 'semak': semak})
