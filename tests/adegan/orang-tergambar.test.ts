import { BufferAttribute, BufferGeometry, MeshStandardMaterial, OrthographicCamera, type InstancedBufferGeometry, type Mesh } from 'three'
import { expect, it } from 'vitest'
import { buatOrang } from '../../src/adegan/bagian/orang'
import { isiOrangTiba } from '../../src/adegan/gerak-tiba'
import { buatPosisi, isiPosisi } from '../../src/adegan/posisi'
import { Y_LANTAI2 } from '../../src/adegan/denah'
import type { Alat, Bingkai } from '../../src/adegan/tipe'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

/** Penyangga GPU seperti di three: dibuat saat pertama digambar, dihapus oleh dispose() geometri mana pun yang memakainya; ikatan tiap mesh tetap menunjuk yang lama. */
function gpuTiruan() {
  let nomor = 0
  const penyangga = new Map<unknown, number>(), ikatan = new Map<BufferGeometry, Map<string, number>>()
  return (m: Mesh) => {
    const g = m.geometry
    if (!ikatan.has(g)) {
      const v = new Map<string, number>()
      for (const [n, a] of Object.entries(g.attributes)) { if (!penyangga.has(a)) penyangga.set(a, ++nomor); v.set(n, penyangga.get(a)!) }
      ikatan.set(g, v)
      g.addEventListener('dispose', () => { ikatan.delete(g); for (const a of Object.values(g.attributes)) penyangga.delete(a) })
    }
    // pembaruan isi menulis ke penyangga yang sekarang; ikatan lama membaca yang sudah dihapus
    for (const [n, a] of Object.entries(g.attributes)) { if (!penyangga.has(a)) penyangga.set(a, ++nomor); if (ikatan.get(g)!.get(n) !== penyangga.get(a)) return false }
    return true
  }
}
const model = () => {
  const g = new BufferGeometry(), n = 3
  for (const [k, u] of [['position', 3], ['normal', 3], ['color', 3], ['aData', 4], ['aBahan', 1], ['aTulang', 2], ['aBobot', 2]] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(n * u), u))
  return g.setIndex([0, 1, 2])
}

it('badan yang digambar = orang yang tampak, pada tiap LOD, di tengah peralihan, dan sesudah model LOD menyusul', async () => {
  const tunda: (() => void)[] = [], bahan = new MeshStandardMaterial()
  const alat = {
    mutu: 'tinggi', hamparan: new EventTarget(), bahan: { ambil: () => bahan },
    aset: { geometri: (_: string, __: string, lod: number) => new Promise<BufferGeometry>((r) => { if (lod) r(model()); else tunda.push(() => r(model())) }) },
  } as unknown as Alat
  const bagian = await buatOrang(alat), r = buatRekaman(KENDALI_AWAL, 16), gambar = gpuTiruan()
  bagian.rekaman!(r)
  await new Promise((s) => setTimeout(s, 20))
  const kamera = new OrthographicCamera(-200, 200, 200, -200, -500, 500); kamera.updateMatrixWorld()
  const b = { t: 6600, laju: 1, lod: 1, ppm: 40, kamera, lihatL1: 1, lihatL2: 1, yLantai2: Y_LANTAI2, kurangiGerak: false } as unknown as Bingkai
  const o = buatPosisi(), mesh: Mesh<InstancedBufferGeometry>[] = []
  bagian.akar.traverse((x) => { if (/^orang-.*_LOD\d$/.test(x.name)) mesh.push(x as never) })
  expect(mesh.length).toBe(16)
  // Seperti pemanas di Panggung.tsx: semua mesh pernah digambar, juga yang tersembunyi
  const hangat = () => { bagian.akar.traverse((x) => { if ('geometry' in x) gambar(x as Mesh) }) }
  const periksa = (nama: string) => {
    let ada = 0
    isiPosisi(r, b.t, o); for (let k = 0; k < o.jumlah; k++) if (o.larut[k]! > 0.01) ada++
    if (b.lihatL1) isiOrangTiba(b.t, o, 0); else o.jumlah = 0
    for (let k = 0; k < o.jumlah; k++) if (o.larut[k]! > 0.01) ada++
    const tingkat = new Map<string, number>()
    for (const m of mesh) if (m.visible) { expect(gambar(m), `${nama}: ${m.name} membaca penyangga yang sudah dihapus`).toBe(true); const l = m.name.at(-1)!; tingkat.set(l, (tingkat.get(l) ?? 0) + m.geometry.instanceCount) }
    expect(ada).toBeGreaterThan(0); expect(tingkat.size, nama).toBeGreaterThan(0)
    for (const [l, n] of tingkat) expect(n, `${nama} LOD${l}`).toBe(ada)
    return tingkat.size
  }
  const putar = async (nama: string) => { let dua = 0; for (let i = 0; i < 12; i++) { await new Promise((s) => setTimeout(s, 30)); b.t += 0.03; bagian.perbarui!(b); if (periksa(`${nama} gambar ${i}`) === 2) dua++ } return dua }
  await putar('awal'); hangat()
  for (const f of tunda) f()
  await new Promise((s) => setTimeout(s, 20))
  await putar('sesudah LOD0 menyusul')
  // LOD0 hanya dipakai bila yang tampak sedikit, jadi untuk itu pagi masih sepi dan lantai 1 ditutup
  for (const [lod, ppm, sepi] of [[2, 12, false], [1, 40, false], [1, 40, true], [0, 200, true], [1, 40, true]] as const) {
    const lama = b.lod
    b.lod = lod; b.ppm = ppm; b.t = sepi ? 600 : 6600; b.lihatL1 = sepi ? 0 : 1
    expect(await putar(`ke LOD${lod}`), `peralihan LOD${lama} ke LOD${lod}`).toBeGreaterThan(lama === lod ? -1 : 2)
  }
  bagian.buang?.()
}, 30_000)
