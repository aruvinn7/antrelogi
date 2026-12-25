import { Color, Group, InstancedMesh, Mesh, type BufferGeometry } from 'three'
import { acak } from '../../mesin/acak'
import { denah } from '../denah'
import { saring, tulisMatriks } from '../prosedural/bahan'
import { BENDA, MUKA, pinjamBahanLuar } from '../prosedural/bahan-luar'
import { menara } from '../prosedural/fasad'
import { kabut, kabutkan, Penyusun } from '../prosedural/penyusun'
import { sebar } from '../prosedural/sebaran'
import { buatTanah } from '../prosedural/tanah'
import { ALAS, jarakBangunan, PELATARAN, SEED, tinggiTanah, TROTOAR, Y_TANAH } from '../prosedural/terrain'
import { buatPohon, buatRumpun, buatSemak, rimbun } from '../prosedural/tumbuhan'
import { rakit } from '../rakit'
import type { PembuatBagian } from '../tipe'

const APRON = denah.benda('apron').x0
/** Ruang di muka lantai 1 yang terbuka: tidak boleh ada pohon atau semak tinggi di sini. */
export const TAPAK_KOSONG = { x0: -14, x1: 36, z0: 14, z1: 30 } as const
/** Semak tersebar Poisson di taman: tidak menyentuh jalan, gedung, trotoar, atau batang pohon. */
export const semak = rakit('sekitar.letak-semak', () => sebar({
  x0: ALAS.x0 + 2, x1: APRON - 3, z0: ALAS.z0 + 2, z1: ALAS.z1 - 2, rMin: 0.45, rMaks: 0.95, maks: 90, coba: 5000, seed: SEED,
  boleh: (x, z, r) => jarakBangunan(x, z) > r + 0.5 && denah.pohon.every((p) => Math.hypot(p.x - x, p.z - z) > r + 0.6) && denah.pohon.some((p) => Math.hypot(p.x - x, p.z - z) < 3.4) && !(x > TAPAK_KOSONG.x0 && x < TAPAK_KOSONG.x1 && z > TAPAK_KOSONG.z0 && z < TAPAK_KOSONG.z1),
}))
/** Satu-satunya bangunan lain di tapak: menara pengawas. Kota di sekeliling bandara sengaja tidak digambar. */
export const buatGedung = rakit('sekitar.gedung', (rinci: boolean): BufferGeometry => {
  const p = new Penyusun(); menara(p, denah.benda('menara'), rinci)
  return kabutkan(p.jadi('menara'), 0.2)
}, [[true]])
const buatTrotoar = rakit('sekitar.trotoar', (): BufferGeometry => {
  const p = new Penyusun(), y = 0.05, ubin = { tint: MUKA.ubin }, beton = { tint: MUKA.polos }
  for (const t of TROTOAR) {
    p.kotak('#EEF1F2', t.x0, t.x1, Y_TANAH - 0.2, y, t.z0, t.z1, beton)
    // tepi beton 15 cm mengelilingi ubin, lalu lajur ubin lebih gelap
    const k = 0.15, a = { x0: t.x0 + k, x1: t.x1 - k, z0: t.z0 + k, z1: t.z1 - k }
    p.rata('#F7F8F8', a.x0, a.x1, a.z0, a.z1, y + 0.004, ubin)
    for (const [x0, x1, z0, z1] of [[a.x0, a.x1, a.z0, a.z0 + 0.2], [a.x0, a.x1, a.z1 - 0.2, a.z1]] as const) p.rata('#E5EAEC', x0, x1, z0, z1, y + 0.007, ubin)
    const datar = t.x1 - t.x0 > t.z1 - t.z0, L = datar ? a.x1 - a.x0 : a.z1 - a.z0
    for (let u = 3.6; u < L - 1; u += 4) if (datar) p.rata('#EBEEF0', a.x0 + u, a.x0 + u + 0.4, a.z0 + 0.2, a.z1 - 0.2, y + 0.007, ubin); else p.rata('#EBEEF0', a.x0, a.x1, a.z0 + u, a.z0 + u + 0.4, y + 0.007, ubin)
  }
  // pelataran layanan di bawah garbarata: beton polos, dilewati traktor koper
  const t = PELATARAN.timur
  p.kotak('#F3F5F6', t.x0, t.x1, Y_TANAH - 0.2, 0.03, t.z0, t.z1, beton)
  for (let z = t.z0 + 4.8; z < t.z1 - 1; z += 4.8) p.rata('#D3DBDF', t.x0, t.x1, z - 0.02, z + 0.02, 0.034, beton)
  return p.jadi('trotoar')
})
function bangku(p: Penyusun, x: number, z: number) {
  for (let i = 0; i < 4; i++) p.bulat(i % 2 ? '#D9BE9C' : '#E2CBAC', x, x + 1.7, 0.45, 0.5, z + 0.12 + i * 0.12, z + 0.22 + i * 0.12, 0.015, 1)
  for (let i = 0; i < 3; i++) p.bulat(i % 2 ? '#D9BE9C' : '#E2CBAC', x, x + 1.7, 0.6 + i * 0.13, 0.7 + i * 0.13, z + 0.05, z + 0.09, 0.015, 1)
  for (const u of [0.15, 1.45]) { p.kotak('#6F828D', x + u, x + u + 0.08, 0.05, 0.45, z + 0.12, z + 0.56); p.kotak('#6F828D', x + u, x + u + 0.08, 0.45, 0.98, z + 0.02, z + 0.06) }
}
/** Tepi maket, bak tanaman, dan bangku. */
const buatAlas = rakit('sekitar.alas', (): BufferGeometry => {
  const p = new Penyusun(), a = ALAS
  // hanya keempat sisinya: muka atas tertutup tanah, dan menggambarnya berarti sekali lagi selayar penuh
  const b = -a.tebal, y1 = Y_TANAH, o = { tint: BENDA.beton }, w = '#FFFFFF'
  p.segi4(w, [a.x0, b, a.z1], [a.x1, b, a.z1], [a.x1, y1, a.z1], [a.x0, y1, a.z1], o); p.segi4(w, [a.x1, b, a.z0], [a.x0, b, a.z0], [a.x0, y1, a.z0], [a.x1, y1, a.z0], o)
  p.segi4(w, [a.x1, b, a.z1], [a.x1, b, a.z0], [a.x1, y1, a.z0], [a.x1, y1, a.z1], o); p.segi4(w, [a.x0, b, a.z0], [a.x0, b, a.z1], [a.x0, y1, a.z1], [a.x0, y1, a.z0], o)
  for (const [x0, x1, z0, z1] of [[a.x0 - 0.12, a.x1 + 0.12, a.z1, a.z1 + 0.12], [a.x0 - 0.12, a.x1 + 0.12, a.z0 - 0.12, a.z0], [a.x0 - 0.12, a.x0, a.z0, a.z1], [a.x1, a.x1 + 0.12, a.z0, a.z1]] as const) p.kotak('#FAFBFC', x0, x1, -a.tebal - 0.25, -a.tebal + 0.12, z0, z1)
  // pelataran depan: bak tanaman rendah dan bangku berselang, paling tinggi 0,85 m supaya lantai 1 tetap terlihat
  const t = PELATARAN.depan, r = acak(SEED + 40), h = { tint: BENDA.daun, kasar: 0.95 }, za = t.z1 - 1.55, zb = t.z1 - 0.5
  const bak = (x0: number, x1: number, z0: number, z1: number) => {
    p.bulat('#FFFFFF', x0, x1, 0, 0.42, z0, z1, 0.05, 2, { tint: BENDA.beton, ao: 0.8, aoTinggi: 0.4 }); p.kotak('#CFC3B0', x0 + 0.1, x1 - 0.1, 0.4, 0.44, z0 + 0.1, z1 - 0.1, { tint: BENDA.kerikil })
    const datar = x1 - x0 > z1 - z0, L = datar ? x1 - x0 : z1 - z0
    for (let u = 0.35; u < L - 0.3; u += 0.42) for (const q of [0.3, 0.72]) {
      const a = (datar ? x0 + u : x0 + q * (x1 - x0)) + (r() - 0.5) * 0.1, b = (datar ? z0 + q * (z1 - z0) : z0 + u) + (r() - 0.5) * 0.1, k = 0.21 + r() * 0.07
      p.bulat(['#A9CFA4', '#8FBB93', '#B7D6A9'][Math.floor(r() * 3)]!, a - k, a + k, 0.36, 0.68 + r() * 0.15, b - k, b + k, 0.17, 2, { ao: 0.7, aoTinggi: 0.35, ...h })
      if (r() < 0.55) p.bulat(r() < 0.7 ? '#FFFFFF' : '#6EC6F0', a - 0.05, a + 0.05, 0.78, 0.87, b - 0.05, b + 0.05, 0.04, 1)
    }
  }
  // di depan pintu keluar aula bagasi pelatarannya lapang: peneduh bus dan tiang tanda
  for (let x = -7.6; x + 7.9 < t.x1 - 3.8; x += 8.4) { bak(x, x + 5.6, za, zb); bangku(p, x + 6.15, za + 0.2) }
  { // peneduh bus: atap tipis biru di atas empat tiang, bangku, dan sandaran kaca rendah
    const x0 = -35.4, x1 = -31.9, z0 = 16.9, z1 = 18.2
    for (const x of [x0 + 0.1, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) p.kotak('#FFFFFF', x - 0.04, x + 0.04, 0.05, 2.4, z - 0.04, z + 0.04)
    p.bulat('#FFFFFF', x0 - 0.15, x1 + 0.15, 2.4, 2.5, z0 - 0.15, z1 + 0.25, 0.04, 1); p.kotak('#6EC6F0', x0 - 0.16, x1 + 0.16, 2.43, 2.47, z0 - 0.16, z1 + 0.26); bangku(p, x0 + 0.9, z0 + 0.15)
  }
  for (const [x, w] of [[-31.2, '#2F8FCB'], [-21.4, '#FFCB52']] as const) { p.tabung('#FFFFFF', x, 18.9, 0.05, 2.5, 0.045, 0.045, 8); p.bulat(w, x - 0.32, x + 0.32, 1.95, 2.6, 18.86, 18.94, 0.03, 1); p.kotak('#FFFFFF', x - 0.2, x + 0.2, 2.18, 2.38, 18.94, 18.95) }
  bak(-19.4, -15.2, za, zb)
  // pelataran belakang: deret bak yang sama, lebih jarang
  const u = PELATARAN.belakang; for (let x = u.x0 + 2; x + 5.6 < u.x1; x += 11.2) bak(x, x + 5.6, u.z0 + 0.5, u.z0 + 1.55)
  for (const s of TROTOAR.slice(3)) for (let x = s.x0 + 4; x < s.x1 - 3; x += 9) {
    bangku(p, x, s.z0)
    p.tabung('#7F919B', x + 2.25, s.z0 + 0.35, 0.05, 0.8, 0.2, 0.22, 14); p.tabung('#6EC6F0', x + 2.25, s.z0 + 0.35, 0.8, 0.88, 0.24, 0.2, 14)
  }
  return p.jadi('alas')
})

export const buatSekitar: PembuatBagian = (alat) => {
  const akar = new Group(); akar.name = 'sekitar'
  const luar = pinjamBahanLuar(alat), rendah = alat.mutu === 'rendah', milik: BufferGeometry[] = []
  const pasang = (g: BufferGeometry, m: Mesh['material']) => { milik.push(g); const x = new Mesh(g, m); x.name = g.name; x.matrixAutoUpdate = false; akar.add(x); return x }
  pasang(buatTanah(rendah ? 4 : 2), luar.muka).renderOrder = 5 // terakhir, supaya yang tertutup tidak dihitung
  pasang(buatTrotoar(), luar.muka).renderOrder = 4
  pasang(buatAlas(), luar.benda)
  pasang(buatGedung(!rendah), luar.benda)

  // Pohon: posisi dan jari-jari dari denah; yang lebar memakai bentuk rindang, sebagian yang ramping memakai bentuk tinggi
  const r = acak(SEED), daun = luar.daun, c = new Color(), JENIS = ['pohon-bulat', 'pohon-rindang', 'pohon-tinggi'] as const
  const bentuk = ([0, 1, 2, 1] as const).map((l) => { const g = buatPohon(l); milik.push(g); return g })
  const model = JENIS.map(() => [...bentuk])
  const pohon = JENIS.map((nama, j) => {
    const isi = denah.pohon.filter((p, i) => (p.r > 1.68 ? 1 : i % 3 === 0 ? 2 : 0) === j), m = new InstancedMesh(model[j]![2]!, daun, isi.length); m.name = nama
    isi.forEach((p, i) => {
      const hutan = p.z < -15 && p.x > -36, k = (p.r / 1.05) * (hutan ? 0.85 : 1) // deret di belakang terminal dikecilkan dan dipucatkan
      tulisMatriks(m, i, p.x, tinggiTanah(p.x, p.z), p.z, r() * 6.283, k, 1.75 * (0.82 + r() * 0.4) * (hutan ? 0.82 : 1), k)
      // rona per pohon: dari hijau kebiruan sampai hijau kekuningan
      const u = r(), g = (0.9 + r() * 0.16) * (1 + kabut(p.x, p.z) * 0.12 + (hutan ? 0.08 : 0)); m.setColorAt(i, c.setRGB(0.9 + u * 0.26, 0.98 + u * 0.06, 1.06 - u * 0.12).multiplyScalar(g))
    })
    m.computeBoundingSphere(); m.matrixAutoUpdate = false; akar.add(m); return m
  })
  const gs = buatSemak(); milik.push(gs)
  const s = semak(), ms = new InstancedMesh(gs, daun, s.length); ms.name = 'semak'
  s.forEach((p, i) => { tulisMatriks(ms, i, p.x, tinggiTanah(p.x, p.z) - 0.03, p.z, r() * 6.283, p.r, p.r * (0.9 + r() * 0.4), p.r); const u = r(); ms.setColorAt(i, c.setRGB(0.9 + u * 0.26, 0.96 + u * 0.08, 1.04 - u * 0.12)) })
  ms.computeBoundingSphere(); ms.matrixAutoUpdate = false; akar.add(ms)

  // Rumpun rumput di taman; hanya digambar saat pengunjung mendekat
  const gr = buatRumpun(); milik.push(gr)
  const mr = new InstancedMesh(gr, daun, rendah ? 1 : 2600); mr.name = 'rumpun'; mr.visible = false
  let nr = 0
  for (let coba = 0; coba < 30000 && nr < mr.instanceMatrix.count && !rendah; coba++) {
    const x = ALAS.x0 + 0.5 + r() * (APRON - 0.5 - ALAS.x0), z = ALAS.z0 + 0.5 + r() * (ALAS.z1 - ALAS.z0 - 1); if (jarakBangunan(x, z) < 0.35) continue
    const k = 0.16 + r() * 0.2, u = r(); tulisMatriks(mr, nr, x, tinggiTanah(x, z) - 0.02, z, r() * 6.283, k * 1.2, k, k * 1.2); mr.setColorAt(nr++, c.setRGB(0.88 + u * 0.14, 0.92 + u * 0.05, 0.92 - u * 0.06))
  }
  mr.count = nr; mr.computeBoundingSphere(); mr.matrixAutoUpdate = false; akar.add(mr)

  let semakDekat: BufferGeometry = gs, semakJauh: BufferGeometry | null = null
  let dibuang = false, lod: 0 | 1 | 2 = 2, mutu = alat.mutu
  // Pohon jauh pun memakai badan LOD1 (LOD2 terlihat bersudut di 12,6 px/m), tetapi helainya sedikit dan besar: segitiga di bawah satu piksel mahal
  const pilih = () => { const l = mutu === 'rendah' ? 2 : lod === 0 ? 0 : lod === 2 ? 3 : 1; ms.geometry = lod === 2 && semakJauh ? semakJauh : semakDekat; pohon.forEach((m, j) => { m.geometry = model[j]![l]! }); mr.visible = lod < 2 && mutu !== 'rendah' && nr > 0 }
  /** Salinan milik bagian ini; tajuk model diseragamkan ke jari-jari 1,05 dan tinggi 3 seperti pohon cadangan. */
  const seragam = (g: BufferGeometry) => { const q = g.clone(); q.computeBoundingBox(); const b = q.boundingBox!, k = 1.05 / Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z); q.scale(k, 3 / b.max.y, k); return q }
  /** LOD2 hanya untuk mutu rendah, tanpa helai. LOD0 memakai badan LOD1 dengan helai dua kali lebih rapat: bola mulusnya toh tertutup daun. */
  const berdaun = (g: BufferGeometry, l: number, seed: number, banyak = l ? 460 : 760, besar = l ? 0.17 : 0.15) => { if (rendah || l === 2) { milik.push(g); return g } const h = rimbun(g, banyak, besar, seed); g.dispose(); milik.push(h); return h }
  JENIS.forEach((nama, j) => { for (const l of [0, 1, 2] as const) void alat.aset.geometri(nama, nama, l || (rendah ? 0 : 1)).then((g) => { if (g && !dibuang) { if (l === 1 && !rendah) model[j]![3] = berdaun(seragam(g), 1, 210 + j, 130, 0.27); model[j]![l] = berdaun(seragam(g), l, 200 + j); pilih() } }) })
  void alat.aset.geometri('semak', 'semak', rendah ? 2 : 1).then((g) => { if (g && !dibuang) { semakDekat = berdaun(g.clone(), rendah ? 2 : 1, 300, 150, 0.2); if (!rendah) semakJauh = berdaun(g.clone(), 1, 301, 30, 0.32); pilih() } })

  const sela = [...pohon.map((m) => saring(m, 5, 3)), saring(ms, 1.6, 0.4)], selaRumpun = nr ? saring(mr, 0.6, 0.2) : null
  return {
    akar,
    perbarui(b) { if (b.lod !== lod) { lod = b.lod; pilih() } for (const f of sela) f(b.kamera); if (mr.visible) selaRumpun?.(b.kamera) },
    mutu(m) { mutu = m; pilih() },
    buang() { dibuang = true; for (const g of milik) g.dispose(); for (const m of [...pohon, ms, mr]) m.dispose(); luar.lepas(); akar.clear() },
  }
}
