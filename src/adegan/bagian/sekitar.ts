import { Color, Group, InstancedMesh, Mesh, type BufferGeometry } from 'three'
import { denah } from '../denah'
import { saring, tulisMatriks } from '../prosedural/bahan'
import { BENDA, MUKA, pinjamBahanLuar } from '../prosedural/bahan-luar'
import { menara } from '../prosedural/fasad'
import { kabutkan, Penyusun } from '../prosedural/penyusun'
import { BAK, bedengan, JENIS, padang, POHON, semak, tanamanUtara, type Rumpun } from '../prosedural/taman'
import { buatTanah } from '../prosedural/tanah'
import { PELATARAN, tinggiTanah, TROTOAR, Y_TANAH } from '../prosedural/terrain'
import { buatJatuh, buatPohon, buatRumpun, buatSemak } from '../prosedural/tumbuhan'
import { rakit } from '../rakit'
import type { PembuatBagian } from '../tipe'

export { semak, TAPAK_KOSONG } from '../prosedural/taman'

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
/** Kotak bak tanaman; isinya semak dan bunga dari `bedengan`. Tepi maket, bangku, dan perabot jalan ada di maket-benda.ts. */
const buatAlas = rakit('sekitar.alas', (): BufferGeometry => {
  const p = new Penyusun()
  for (const { x0, x1, z0, z1 } of BAK) { p.bulat('#FFFFFF', x0, x1, 0, 0.42, z0, z1, 0.05, 2, { tint: BENDA.beton, ao: 0.8, aoTinggi: 0.4 }); p.kotak('#8C7B66', x0 + 0.1, x1 - 0.1, 0.4, 0.44, z0 + 0.1, z1 - 0.1, { tint: BENDA.kerikil }) }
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

  // instanceColor membawa data (palet gugur, bagian berbunga, terang), bukan warna; lihat DAUN_V di bahan-luar.ts
  const daun = luar.daun, c = new Color(), cadangan = { pohon: buatPohon(), semak: buatSemak(), rumpun: buatRumpun() }; milik.push(cadangan.pohon, cadangan.semak, cadangan.rumpun)
  const kawanan = (nama: string, g: BufferGeometry, n: number) => { const m = new InstancedMesh(g, daun, n); m.name = nama; m.matrixAutoUpdate = false; akar.add(m); return m }
  const pohon = JENIS.map((nama, j) => {
    const isi = POHON.filter((p) => p.jenis === j), m = kawanan(nama, cadangan.pohon, isi.length)
    isi.forEach((p, i) => { tulisMatriks(m, i, p.x, tinggiTanah(p.x, p.z), p.z, p.putar, p.k, p.ky, p.k); m.setColorAt(i, c.setRGB(p.palet, p.mekar, p.terang)) })
    return m
  })
  /** Rumpun tidak dipanggang searah matahari, jadi bebas diputar. */
  const tanam = (nama: string, g: BufferGeometry, isi: readonly Rumpun[], lebar: number, tinggi: number) => {
    const m = kawanan(nama, g, isi.length)
    isi.forEach((p, i) => { const k = p.r / lebar; tulisMatriks(m, i, p.x, p.y ?? tinggiTanah(p.x, p.z) - 0.03, p.z, (i * 2.4) % 6.283, k, p.tegak / tinggi, k); m.setColorAt(i, c.setRGB(p.palet, p.mekar, 0.92 + ((i * 7) % 5) * 0.035)) })
    return m
  }
  const bedeng = bedengan(), utara = tanamanUtara(), liar = padang(rendah ? 120 : 420, rendah ? 0 : 1900), JAUH = rendah ? 120 : 420
  const ms = tanam('semak', cadangan.semak, [...semak().map((p, i): Rumpun => ({ ...p, tegak: p.r * (0.95 + ((i * 5) % 7) * 0.07), palet: 0.2 + ((i * 0.618) % 1) * 0.75, mekar: i % 6 === 0 ? 0.6 : 0 })), ...bedeng.semak, ...utara.semak], 0.78, 0.82)
  const mb = tanam('bunga', cadangan.rumpun, [...bedeng.bunga, ...utara.bunga, ...liar.slice(0, JAUH)], 0.5, 1), mr = tanam('rumpun', cadangan.rumpun, liar.slice(JAUH), 0.5, 1)
  mr.visible = false
  const gj = buatJatuh(540, 130), jatuh = new Mesh(gj, luar.jatuh); milik.push(gj); jatuh.name = 'jatuh'; jatuh.matrixAutoUpdate = false; jatuh.frustumCulled = false; if (!rendah) akar.add(jatuh)

  /** Geometri milik Aset, jadi tidak dibuang di sini. */
  const model = [...JENIS, 'semak'].map(() => [null, null, null] as (BufferGeometry | null)[]), kelompok = [...pohon, ms]
  let dibuang = false, lod: 0 | 1 | 2 = 2, mutu = alat.mutu
  const pilih = () => {
    const l = mutu === 'rendah' ? 2 : lod
    kelompok.forEach((m, j) => { const g = model[j]![l] ?? model[j]![1] ?? model[j]![2]; if (g) m.geometry = g })
    mr.visible = lod < 2 && mutu !== 'rendah' && mr.instanceMatrix.count > 0; jatuh.visible = mutu !== 'rendah'
  }
  ;[...JENIS, 'semak'].forEach((nama, j) => { for (const l of rendah ? [2] as const : [0, 1, 2] as const) void alat.aset.geometri(nama, nama, l).then((g) => { if (g && !dibuang) { model[j]![l] = g; pilih() } }) })

  const sela = [...pohon.map((m) => saring(m, 6, 3)), saring(ms, 1.6, 0.4), saring(mb, 0.8, 0.3)], selaRumpun = mr.count ? saring(mr, 0.6, 0.2) : null
  return {
    akar,
    perbarui(b) {
      if (b.lod !== lod) { lod = b.lod; pilih() }
      luar.suasana(b); jatuh.visible = mutu !== 'rendah' && !b.kurangiGerak
      for (const f of sela) f(b.kamera)
      if (mr.visible) selaRumpun?.(b.kamera)
    },
    mutu(m) { mutu = m; pilih() },
    buang() { dibuang = true; for (const g of milik) g.dispose(); for (const m of [...kelompok, mb, mr]) m.dispose(); luar.lepas(); akar.clear() },
  }
}
