import { expect, test } from 'vitest'
import { ARAH_SURYA, cahayaMusim, GANTI_KILAP, LANGIT, SURYA } from '../../src/adegan/cahaya'
import { denah } from '../../src/adegan/denah'
import { BATAS, KOLOM_L1, penghalang } from '../../src/adegan/peta'
import { BufferAttribute, BufferGeometry, Color, MeshBasicMaterial, type Mesh } from 'three'
import { buatGedung } from '../../src/adegan/bagian/gedung'
import { AZIMUT } from '../../src/adegan/sudut'
import type { Alat } from '../../src/adegan/tipe'
import { JUMLAH_KELAS, KELAS, tandai } from '../../src/adegan/bahan'
import { dataDerau, dataRelief, dataTeraso, derauUbin, JUMLAH_LAPIS } from '../../src/adegan/tekstur'

test('seed sama memberi bita yang sama', () => {
  expect(dataDerau(64)).toEqual(dataDerau(64))
  expect(dataDerau(64, 1)).not.toEqual(dataDerau(64, 2))
})
test('derau berulang mulus dan rata-ratanya di tengah', () => {
  const n = 128, d = derauUbin(n, 8, 8, 3)
  let lompat = 0, dalam = 0, jumlah = 0
  for (let i = 0; i < n; i++) { lompat = Math.max(lompat, Math.abs(d[i * n]! - d[i * n + n - 1]!)); for (let x = 1; x < n; x++) dalam = Math.max(dalam, Math.abs(d[i * n + x]! - d[i * n + x - 1]!)) }
  for (const v of d) jumlah += v
  expect(lompat).toBeLessThanOrEqual(dalam)
  expect(Math.abs(jumlah / d.length - 0.5)).toBeLessThan(0.1)
})
test('cahaya pada muka atas berjumlah 1', () => {
  expect((LANGIT + SURYA * ARAH_SURYA.clone().normalize().y) / Math.PI / GANTI_KILAP).toBeCloseTo(1, 3)
})
test('putih yang kena matahari tetap putih, yang teduh kebiruan, di kedua musim', () => {
  for (const m of [0, 0.5, 1]) {
    const { surya, langit } = cahayaMusim(m)
    for (const i of [0, 1, 2] as const) { expect(surya[i] + langit[i]).toBeGreaterThan(0.955); expect(surya[i] + langit[i]).toBeLessThan(1.02) }
    expect(langit[2]).toBeGreaterThan(langit[0]); expect(surya[0]).toBeGreaterThan(surya[2])
    expect(Math.min(...langit)).toBeGreaterThan(0.5) // sisi teduh tidak pernah gelap
  }
})
test('matahari datang dari samping kamera, jadi bayangan terlihat', () => {
  const kamera = [Math.cos((AZIMUT * Math.PI) / 180), Math.sin((AZIMUT * Math.PI) / 180)] as const, l = Math.hypot(ARAH_SURYA.x, ARAH_SURYA.z)
  const sudut = (Math.acos((kamera[0] * ARAH_SURYA.x + kamera[1] * ARAH_SURYA.z) / l) * 180) / Math.PI
  expect(sudut).toBeGreaterThan(50); expect(sudut).toBeLessThan(100)
})
test('kolom di peta bayangan berdiri di kolom lantai 1 yang digambar', () => {
  const g = buatGedung({ bahan: { ambil: () => new MeshBasicMaterial() } } as unknown as Alat), p = (g.akar.getObjectByName('lantai1-kulit') as Mesh).geometry.getAttribute('position')
  for (const [x, z] of KOLOM_L1) { let ada = false; for (let i = 0; i < p.count && !ada; i++) ada = Math.abs(Math.hypot(p.getX(i) - x, p.getZ(i) - z) - 0.22) < 0.01 && p.getY(i) < 0.2; expect(ada).toBe(true) }
})
test('penghalang peta: tanpa kaca dan cadangan; semua di dalam batas', () => {
  const l1 = penghalang('L1'), t = penghalang('T')
  expect(l1.length).toBe(denah.semuaBenda.filter((b) => b.l === 'L1' && !['kaca', 'cadangan'].includes(b.m) && b.h > 0.1 && !/^kereta\d/.test(b.id)).length + 2 + KOLOM_L1.length)
  // Karusel dibayangi sebagai lonjong; sebagai kotak, bayangannya menonjol di sudut
  const karusel = denah.semuaBenda.filter((b) => b.id.startsWith('karusel')), tinggi = denah.semuaBenda.filter((b) => b.id.startsWith('ban-tiba'))
  expect(karusel.length).toBe(2)
  for (const k of karusel) expect(l1.find((p) => p.x0 === k.x0 && p.z0 === k.z0 && p.x1 === k.x1)?.lonjong).toBe(true)
  // Ban di atas kepala tetap berbayang, dari tingginya yang sebenarnya
  for (const k of tinggi) expect(l1.find((p) => p.x0 === k.x0 && p.z0 === k.z0 && p.x1 === k.x1)?.y0).toBe(k.y0)
  expect(t.filter((x) => x.bola).length).toBe(denah.pohon.length)
  for (const p of l1) { expect(p.x0).toBeGreaterThanOrEqual(BATAS.L1[0] - 0.5); expect(p.x1).toBeLessThanOrEqual(BATAS.L1[1] + 0.5) }
})
test('relief: tetap untuk seed sama, arah rata-rata tegak, terang di tengah', () => {
  const n = 64, d = dataRelief(n)
  expect(d).toEqual(dataRelief(n))
  for (let l = 0; l < JUMLAH_LAPIS; l++) {
    const j = [0, 0, 0]
    for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) j[c]! += d[(l * n * n + i) * 4 + c]! / 255 / n / n
    expect(Math.abs(j[0]! - 0.5)).toBeLessThan(0.02); expect(Math.abs(j[1]! - 0.5)).toBeLessThan(0.02); expect(Math.abs(j[2]! - 0.5)).toBeLessThan(0.08)
  }
})
test('teraso tetap terbaca putih', () => {
  const d = dataTeraso(256)
  let j = 0
  for (let i = 0; i < d.length; i += 4) j += (d[i]! + d[i + 1]! + d[i + 2]!) / 3
  expect(j / (d.length / 4)).toBeGreaterThan(243)
})
test('kelas ditebak dari warna; yang menyala tetap polos', () => {
  const g = new BufferGeometry(), w = ['#D8E2E9', '#E9D9C4', '#6EC6F0', '#FFFFFF'].flatMap((h) => new Color(h).toArray())
  g.setAttribute('color', new BufferAttribute(new Float32Array(w), 3))
  g.setAttribute('aData', new BufferAttribute(new Uint8Array([255, 0, 0, 90, 255, 0, 0, 90, 255, 0, 0, 90, 255, 0, 255, 90]), 4, true))
  expect([...tandai(g).getAttribute('aBahan').array]).toEqual([KELAS.baja, KELAS.kayu, KELAS.plastik, KELAS.polos])
  expect(Math.max(...Object.values(KELAS))).toBe(JUMLAH_KELAS - 1)
})
