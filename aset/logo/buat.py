"""Membuat logo antrelogi (konsep B "Barisan", dipilih pemilik 25 Des 2026; konsep lain di konsep/). python aset/logo/buat.py  (huruf Overpass, lisensi OFL, dijadikan garis luar)"""
import glob, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

AKAR = os.path.dirname(os.path.abspath(__file__)); JADI = os.path.join(AKAR, 'jadi')
F = instantiateVariableFont(TTFont(glob.glob(os.path.join(AKAR, '../../node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2'))[0]), {'wght': 760})
G, PETA, EM = F.getGlyphSet(), F.getBestCmap(), F['head'].unitsPerEm

def kata(teks, x, dasar, ukuran, rapat=-0.022):
    """Garis luar kata, huruf i terakhir terpisah supaya bisa diberi warna. Mengembalikan (path, path i, x akhir)."""
    s, isi, akhir = ukuran / EM, [], ''
    for k, h in enumerate(teks):
        n = PETA[ord(h)]
        p = SVGPathPen(G, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); G[n].draw(TransformPen(p, (s, 0, 0, -s, x, dasar)))
        if h == 'i' and k == len(teks) - 1: akhir = p.getCommands()
        else: isi.append(p.getCommands())
        x += (G[n].width + rapat * EM) * s
    return ' '.join(isi), akhir, x

def tulis(nama, judul, w, isi, h=256):
    with open(os.path.join(JADI, nama + '.svg'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h}" width="{w:.0f}" height="{h}" role="img"><title>{judul}</title>{isi}</svg>\n')

TINTA, BIRU, MUDA = '#16242E', '#1E97D2', '#6EC6F0'

def orang(x, dasar, w, tinggi, warna):
    """Satu orang: badan berbahu bulat dan kepala. Tinggi = badan saja."""
    b, k, y = w * 0.42, w * 0.11, dasar - tinggi
    f = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
    return (f'<path fill="{warna}" d="M{f(x)} {f(y + b)}A{f(b)} {f(b)} 0 0 1 {f(x + b)} {f(y)}H{f(x + w - b)}A{f(b)} {f(b)} 0 0 1 {f(x + w)} {f(y + b)}V{f(dasar - k)}A{f(k)} {f(k)} 0 0 1 {f(x + w - k)} {f(dasar)}H{f(x + k)}A{f(k)} {f(k)} 0 0 1 {f(x)} {f(dasar - k)}Z"/>'
            f'<circle fill="{warna}" cx="{f(x + w / 2)}" cy="{f(y - w * 0.62)}" r="{f(w * 0.45)}"/>')

def barisan(c, o, x=22, dasar=232, s=1.0, kecil=False):
    """Empat orang berbaris, makin ke depan makin tinggi; versi kecil tiga orang untuk 16-24 px."""
    w, jarak, t = (60, 74, (54, 94, 142)) if kecil else (47, 55, (52, 80, 112, 150))
    return ''.join(orang(x + i * jarak * s, dasar, w * s, h * s, o if i == len(t) - 1 else c) for i, h in enumerate(t))

def mendatar(c, o):
    d, i, x = kata('antrelogi', 214, 170, 186)
    return x + 2, barisan(c, o, 8, 170, 0.76) + f'<path fill="{c}" d="{d}"/><path fill="{o}" d="{i}"/>'
def bertumpuk(c, o):
    d, i, x = kata('antrelogi', 6, 366, 150)
    return x, barisan(c, o, (x - 212) / 2, 210, 1) + f'<path fill="{c}" d="{d}"/><path fill="{o}" d="{i}"/>'
def nama(c, o):
    d, i, x = kata('antrelogi', 4, 170, 186)
    return x, f'<path fill="{c}" d="{d}"/><path fill="{o}" d="{i}"/>'

if __name__ == '__main__':
    os.makedirs(JADI, exist_ok=True)
    for n, c, o in (('warna', TINTA, BIRU), ('gelap', '#FFFFFF', MUDA), ('hitam', '#000000', '#000000'), ('putih', '#FFFFFF', '#FFFFFF')):
        tulis(f'lambang-{n}', 'antrelogi', 256, barisan(c, o))
        tulis(f'lambang-kecil-{n}', 'antrelogi', 256, barisan(c, o, 24, 236, 1, True))
        w, isi = mendatar(c, o); tulis(f'mendatar-{n}', 'antrelogi', w, isi, 224)
        w, isi = bertumpuk(c, o); tulis(f'bertumpuk-{n}', 'antrelogi', w, isi, 412)
        w, isi = nama(c, o); tulis(f'nama-{n}', 'antrelogi', w, isi, 224)
    # komponen situs: warnanya mengikuti gaya situs (currentColor dan .merek-depan)
    w, isi = mendatar('currentColor', 'DEPAN'); isi = isi.replace('fill="DEPAN"', 'className="merek-depan"')
    with open(os.path.join(AKAR, '../../src/ui/Merek.tsx'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('/** Logo mendatar. Dibuat oleh aset/logo/buat.py, jangan disunting langsung. */\nexport const Merek = () => (\n'
                f'  <svg className="merek-gambar" viewBox="0 0 {w:.0f} 224" aria-hidden="true">\n    ' + isi.replace('/><', '/>\n    <') + '\n  </svg>\n)\n')
