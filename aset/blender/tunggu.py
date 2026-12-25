import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pustaka import *

def kursi(a, d):   # 3 kursi menghadap +X, 0,55 m per kursi; punggung di x -0,31
    G = [(.27, .42), (.255, .45), (.05, .425), (-.12, .43), (-.185, .475), (-.28, .85), (-.305, .85), (-.225, .46), (-.14, .4), (.05, .395)]
    if d == 1: G = [(.27, .43), (.05, .425), (-.15, .43), (-.28, .85), (-.305, .85), (-.18, .4)]
    if d == 2: G = [(.27, .44), (-.16, .43), (-.29, .85), (-.19, .4)]
    for i in range(3 if d < 2 else 1):
        z, w = (-.55 + .55 * i, .245) if d < 2 else (0, .8)
        R = lambda q, s: [(x * (1 - s), y + (.5 - y) * s * .3, q) for x, y in G]
        a.loft('biru', [R(z - w, .08), R(z - w + .03, 0), R(z + w - .03, 0), R(z + w, .08)] if d == 0 else [R(z - w, 0), R(z + w, 0)], halus=40)
    a.kotak('logam', -.02, .335, 0, .07, .05, 1.62, .012, (1, 0, 0)[d])
    for z in ((-.55, .55) if d < 2 else (0,)):
        a.kotak('logam', -.02, .0, z, .05, .34, .05 if d < 2 else 1.1, 0)
        if d < 2: a.kotak('logam', -.02, 0, z, .52, .035, .06, .015, (1, 0, 0)[d])
    if d < 2:
        for i in range(4):
            z = -.81 + .54 * i; a.kotak('karet', .02, .62, z, .3, .028, .045, .011, (1, 0)[d])
            a.kotak('logam', -.03, .36, z, .035, .265, .02, 0)

def tiang(a, d):
    if d == 2: a.putaran('logam', (0, 0, 0), (0, 1, 0), [(0, .16), (.03, .03), (.85, .03)], 5, tutup=(False, False)); a.putaran('biru', (0, .85, 0), (0, 1, 0), [(0, .042), (.1, .036)], 5, tutup=(False, True)); return
    P = [(0, .165), (.012, .165), (.03, .145), (.045, .024)] if d == 0 else [(0, .165), (.03, .15), (.04, .024)]
    a.putaran('logam', (0, 0, 0), (0, 1, 0), P, (24, 10)[d], tutup=(False, False)); a.putaran('logam', (0, .035, 0), (0, 1, 0), [(0, .024), (.82, .024)], (8, 5)[d], tutup=(False, False))
    a.putaran('biru', (0, .845, 0), (0, 1, 0), [(0, .034), (.09, .034), (.105, .024)] if d == 0 else [(0, .034), (.105, .034)], (12, 6)[d])
def pita(a, d):    # 1 m sepanjang X dari x 0 sampai 1; skala X = jarak antartiang
    a.kotak('biru', .5, .865, 0, 1, .05, .004, 0)
def gantung(a, d): # 3,0 x 0,6 m; kedua muka kuning kosong menghadap +X dan -X
    a.kotak('biru-tua', 0, 0, 0, .12, .62, 3.0, .025, (3, 1, 0)[d])
    for s in (-1, 1): a.kotak('kuning', s * .058, .035, 0, .012, .55, 2.93, .004, (1, 0, 0)[d])
    for z in (-1.1, 1.1):
        a.silinder('logam', (0, .6, z), (0, 1.35, z), .016, 8, min_=4)
        if d < 2: a.silinder('logam', (0, .615, z), (0, .65, z), .035, 12); a.silinder('putih', (0, 1.32, z), (0, 1.35, z), .06, 16, .008)
def berdiri(a, d):
    a.kotak('putih', 0, 0, 0, .5, .06, 1.0, .025, (3, 1, 0)[d]); a.kotak('putih', 0, .05, 0, .13, 2.1, .84, .035, (3, 2, 0)[d])
    for s in (-1, 1): a.kotak('biru', s * .062, .3, 0, .012, .95, .74, .004, (1, 0, 0)[d]); a.kotak('kuning', s * .062, 1.33, 0, .012, .72, .74, .004, (1, 0, 0)[d])
jalankan('3-tunggu', {'kursi-tunggu': kursi, 'tiang-antre': tiang, 'pita-antre': pita, 'papan-gantung': gantung, 'papan-berdiri': berdiri})
