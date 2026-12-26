"""Membuat src/adegan/denah.json: tata letak lurus (alur kiri ke kanan). Ubah angkanya di sini, lalu: python scripts/buat-denah.py"""
import json, os, random, re
P = os.path.join(os.path.dirname(__file__), '..', 'src', 'adegan', 'denah.json')
lama = json.load(open(P, encoding='utf-8'))
LURUS = lama.get('versi') == 'lurus'
B = []
def b(id, l, x0, x1, z0, z1, h, m, y0=0): B.append(dict(id=id, l=l, x0=round(x0, 3), x1=round(x1, 3), z0=round(z0, 3), z1=round(z1, 3), h=h, m=m, g=id, y0=y0))

# ---------- lantai 2, x -36..36, z -14..14
LOKET_X = [round(-29.4 + 2.5 * i, 2) for i in range(8)]          # sumbu antrean tiap loket; petugas di belakang meja (z lebih kecil)
for i, x in enumerate(LOKET_X, 1):
    b(f'loket{i}', 'L2', x - 1.2, x + .3, -10.6, -9.8, 1.1, 'biru')
    b(f'ban-loket{i}', 'L2', x + .45, x + 1.15, -12.7, -9.6, .45, 'ban')
b('ban-pengumpul', 'L2', -30.8, -9.4, -13.7, -12.7, .5, 'ban')
b('tabung-koper-atas', 'L2', -9.45, -7.55, -13.85, -11.95, 1.2, 'kaca')
b('dinding-rambu', 'L2', -30.8, -10.4, -12.6, -12.4, 3.2, 'putih')
b('papan-jadwal', 'L2', -35.8, -35.6, -4, 2, 2.6, 'biru')
KZ = [-6.6, -3.3, 0, 3.3]                                         # tepi z tiap jalur keamanan
for i, z in enumerate(KZ, 1):
    b(f'rol-baki{i}', 'L2', 4.2, 9.6, z + .2, z + 1.1, .8, 'ban')
    b(f'xray{i}', 'L2', 9.6, 12.4, z + .1, z + 1.25, 1.75, 'putih')
    b(f'tempat-xray-kedua{i}', 'L2', 9.6, 12.4, z + 1.25, z + 2, 1.75, 'cadangan')
    b(f'rol-ambil{i}', 'L2', 12.4, 19.6, z + .2, z + 1.1, .8, 'ban')
b('sekat-kaca', 'L2', 21.13, 21.27, 6.6, 14, 3.2, 'kaca')
b('toko', 'L2', 13.5, 19.5, -13.7, -9.2, 3, 'putih')
b('meja-gate1', 'L2', 33.4, 34.4, 2.3, 4.1, 1.1, 'biru')
b('meja-gate2', 'L2', 33.4, 34.4, -7.4, -5.6, 1.1, 'biru')
KURSI = [dict(x=x, z=z, n=3) for x in (24.2, 27.6, 31.0) for z in (-11.5, -9.35, -7.2, 3.2, 5.35)]
# tempat berkumpul penumpang yang ketinggalan pesawat; menumpuk sepanjang pagi
b('zona-terlambat', 'L2', 22.2, 35.2, 7.4, 13.4, 0, 'zona')
# tempat berkumpul yang ditolak di loket karena check-in penerbangannya sudah tutup, beserta kopernya
b('zona-ditolak', 'L2', -31.4, -13.3, 11.05, 12.8, 0, 'zona')
b('meja-bantuan', 'L2', 34.2, 35.1, 9.4, 11.4, 1.1, 'biru')
for i, k in enumerate(KURSI, 1): b(f'kursi{i}', 'L2', k['x'] - .65, k['x'] + .65, k['z'] - .825, k['z'] + .825, .85, 'biru')

# ---------- lantai 1: koper saja. Muka depan (z = 14) terbuka untuk x > -11
b('tabung-koper', 'L1', -9.45, -7.55, -13.85, -11.95, 7, 'kaca')
b('ban-maju', 'L1', -9, -8, -11.95, 5.5, .8, 'ban')
b('ban-sortir', 'L1', -9, 31, 5.5, 6.5, .8, 'ban')
b('xray-koper', 'L1', -4, -.5, 4.9, 7.1, 2.1, 'biru')
b('cabang-periksa', 'L1', 1.45, 2.55, 6.5, 9.2, .7, 'ban')
b('meja-periksa', 'L1', 1, 3, 9.9, 10.8, .9, 'putih')
for i, x in enumerate((8, 13, 18, 23, 28), 1):
    b(f'cabang{i}', 'L1', x - .55, x + .55, 6.5, 9.2, .7, 'ban')
    b(f'kereta{i}', 'L1', x - 1.2, x + 1.2, 10.3, 11.8, 1.5, 'kuning')
b('ruang-kendali', 'L1', -5, 3.5, -7.2, -1, 2.8, 'kaca')
b('zona-koper-tertinggal', 'L1', 8.5, 31, -4.6, 3, 0, 'zona')          # koper yang tidak sempat naik kereta, menumpuk sepanjang pagi
b('parkir-kereta', 'L1', 2, 14.4, -13.4, -11.4, 0, 'zona')
# bagasi datang (hanya visual, gerak-tiba.ts): dibongkar di timur, lewat ban tinggi di atas ban-maju, ke aula bagasi di barat
b('bongkar-tiba', 'L1', 23, 35, -13.6, -9.4, 0, 'zona')
b('ban-tiba', 'L1', -27, 32, -10.5, -9.5, .3, 'ban', 2.6)
b('ban-tiba-turun1', 'L1', -27, -26, -9.5, 5, .3, 'ban', 2.6)
b('ban-tiba-turun2', 'L1', -17.5, -16.5, -9.5, 5, .3, 'ban', 2.6)
b('sekat-bagasi', 'L1', -11.1, -10.9, -14, 14, 3.2, 'kaca')
b('karusel1', 'L1', -32.5, -24.5, 5, 9, .45, 'ban')
b('karusel2', 'L1', -22, -14, 5, 9, .45, 'ban')

# ---------- luar: usul LUAR. Tanpa kota di barat; pohon berderet; kereta koper memutar di sisi kamera. Aman dijalankan berulang.
def luar_baru(B, luarJ):
    buang = {'jalan-bawah'} | {f'gedung{i}' for i in range(1, 8)}
    B = [{**q, 'x0': -56} if q['id'] == 'jalan-depan' else q for q in B if q['id'] not in buang]
    r = random.Random(7); P = []
    def baris(z, xs, r0=1.5, r1=2.0):
        for x in xs: P.append(dict(x=round(x + r.uniform(-.35, .35), 2), z=round(z + r.uniform(-.35, .35), 2), r=round(r.uniform(r0, r1), 2)))
    for z in (-56, -48, -40, -32, -24, -16, -8, 0, 8, 16, 24, 32, 52): baris(z, (-52.8,))      # barat jalan layang
    baris(51.6, [-33 + 8 * i for i in range(10)]); baris(56.4, [-37 + 8 * i for i in range(10)])  # selatan jalan depan
    baris(23.5, (-33.5, -26)); baris(30.5, (-33.5, -26)); baris(33, (-18, -12.5, 17, 24, 31, 38), 1.4, 1.7)
    baris(-22.8, [-34 + 7.6 * i for i in range(10)]); baris(-29.4, [-30.2 + 7.6 * i for i in range(9)])  # dua deret di belakang gedung
    baris(-50.4, [-33 + 7.6 * i for i in range(9)]); baris(-56.2, [-29.2 + 7.6 * i for i in range(8)])
    # tempat taksi dan bus di depan pintu keluar aula bagasi, menyambung ke lorong parkir
    B = [q for q in B if q['id'] != 'halte'] + [dict(id='halte', l='T', x0=-36, x1=-21, z0=19.5, z1=27.8, h=.05, m='jalan', g='jalan', y0=0)]
    P = [q for q in P if not (-37.5 < q['x'] < -21 and 19 < q['z'] < 28.5)]
    luarJ = [{**j, 'p': [[36.4, 12.95], [45.3, 12.95], [45.3, 21], [75.6, 21], [75.6, 5.4]]} if j['id'] == 'kereta-koper' else j for j in luarJ]
    return B, P, luarJ

# ---------- luar: yang di barat digeser -12, yang di timur +12
def geser(x): return x - 12 if x <= -24 else x + 12 if x >= 24 else x
if not LURUS:
    for q in lama['benda']:
        if q['l'] != 'T': continue
        q = dict(q)
        if q['id'] == 'jalan-depan': q['x0'] -= 12; q['x1'] += 12
        elif q['id'] != 'gedung6': q['x0'], q['x1'] = geser(q['x0']), geser(q['x1'])
        B.append(q)
    pohon = [{**p, 'x': round(geser(p['x']), 2)} for p in lama['pohon']]
    garb = [[[geser(x), z] for x, z in lama[k]] for k in ('garbarata', 'garbarata2')]; pesawat = {**lama['pesawat'], 'hidung': lama['pesawat']['hidung'] + 12}
    luarJ = [{**j, 'p': [[geser(x), z] for x, z in j['p']]} for j in lama['jalur'] if j['l'] == 'T']
else:
    B += [q for q in lama['benda'] if q['l'] == 'T']; pohon, garb, pesawat = lama['pohon'], [lama['garbarata'], lama['garbarata2']], lama['pesawat']; luarJ = [j for j in lama['jalur'] if j['l'] == 'T']
dalam = [q for q in B if q['l'] != 'T']; luarB, pohon, luarJ = luar_baru([q for q in B if q['l'] == 'T'], luarJ); B = dalam + luarB
# Pohon ditaruh satu per satu, termasuk taman utara: ubah letaknya di scripts/pohon.json
pohon = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pohon.json'), encoding='utf-8'))

# ---------- jalur orang dan koper
J = []
def j(id, l, w, p, antre=0): J.append(dict(id=id, l=l, w=w, p=[list(q) for q in p], antre=antre))
j('masuk', 'L2', 1.4, [(-36, 9), (-32.6, 9), (-32.6, 7.6), (-28.8, 7.6)])
# satu antrean: 8 lajur mendatar 19 m lalu setengah lajur, kepalanya di tengah deret loket
p = []
for i in range(9):
    z = 6 - i * 1.55; ki, ka = (-28.4, z), (-9.4, z); p += [ki, ka] if i % 2 == 0 else [ka, ki]
p[-1] = (-18.9, round(6 - 8 * 1.55, 2)); p = [(x, round(z, 2)) for x, z in p]
j('antre-tunggal', 'L2', .7, p, .8)
for i, x in enumerate(LOKET_X, 1): j(f'antre-loket{i}', 'L2', .7, [(x, 6.4), (x, -6.4)], .8)
j('ke-loket', 'L2', .9, [(-18.9, -6.4), (-18.9, -7.1), (LOKET_X[0], -7.1), (LOKET_X[0], -9.2)])
j('ke-loket-kanan', 'L2', .9, [(-18.9, -6.4), (-18.9, -7.1), (LOKET_X[7], -7.1), (LOKET_X[7], -9.2)])
j('ke-keamanan', 'L2', 1.1, [(LOKET_X[7], -9.2), (LOKET_X[7], -7.8), (-8.6, -7.8), (-8.6, 7.4), (-7.5, 7.4)])
j('langsung', 'L2', 1.1, [(-36, 9), (-32.6, 9), (-32.6, 11.4), (-8.6, 11.4), (-8.6, 7.4), (-7.5, 7.4)])
p = []
for i in range(7):
    x = -7.5 + 1.5 * i; dpn, blk = (x, 7.4), (x, -6.2); p += [dpn, blk] if i % 2 == 0 else [blk, dpn]
p[-1] = (1.5, 1)                                                  # kepala antrean di tengah keempat jalur, supaya tak ada yang berlari ke jalur ujung
j('antre-keamanan', 'L2', .7, p, .8)
j('bagi-jalur', 'L2', .9, [(1.5, 1), (3, 1), (3, 5.72)])
j('bagi-jalur-belakang', 'L2', .9, [(1.5, 1), (3, 1), (3, -4.18)])
for i, z in enumerate(KZ, 1): j(f'jalur{i}', 'L2', .8, [(3, z + 2.42), (20.4, z + 2.42)])
j('ke-tunggu', 'L2', 1.2, [(20.4, 5.72), (20.4, -2), (33, -2)])
j('gate1', 'L2', 1.1, [(33, -2), (33, 0), (36, 0)])
j('gate2', 'L2', 1.1, [(33, -2), (33, -4), (36, -4)])
j('lorong-kursi', 'L2', 1.6, [(22, -2), (33, -2)])
j('petugas-koper', 'L1', .7, [(4, 9.75), (31, 9.75)])
j('traktor', 'L1', 1.6, [(5, 12.95), (36, 12.95)])              # ujungnya = awal jalur luar 'kereta-koper', supaya sambungannya tidak melompat
json.dump({'satuan': 'meter', 'versi': 'lurus', 'benda': B, 'jalur': J + luarJ, 'pohon': pohon, 'garbarata': garb[0], 'garbarata2': garb[1], 'kursi': KURSI, 'pesawat': pesawat,
           'loketX': LOKET_X, 'urutanLoket': lama['urutanLoket'], 'urutanJalur': lama['urutanJalur'], 'keamananZ': KZ}, open(P, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
