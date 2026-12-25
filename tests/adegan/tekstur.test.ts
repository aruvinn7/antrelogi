import { expect, test } from 'vitest'
import { ARAH_SURYA, GANTI_KILAP, LANGIT, SURYA } from '../../src/adegan/cahaya'
import { denah } from '../../src/adegan/denah'
import { BATAS, penghalang } from '../../src/adegan/peta'
import { BufferAttribute, BufferGeometry, Color } from 'three'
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
test('penghalang peta: tanpa kaca dan cadangan; semua di dalam batas', () => {
  const l1 = penghalang('L1'), t = penghalang('T')
  expect(l1.length).toBe(denah.semuaBenda.filter((b) => b.l === 'L1' && !['kaca', 'cadangan'].includes(b.m) && b.h > 0.1 && !/^(kereta|karusel)\d/.test(b.id)).length + 2)
  // Karusel lonjong menggambar bayangannya sendiri (lantai1.ts); kotaknya akan menonjol di sudut
  const karusel = denah.semuaBenda.filter((b) => b.id.startsWith('karusel')), tinggi = denah.semuaBenda.filter((b) => b.id.startsWith('ban-tiba'))
  expect(karusel.length).toBe(2)
  for (const k of karusel) expect(l1.some((p) => p.x0 === k.x0 && p.z0 === k.z0 && p.x1 === k.x1)).toBe(false)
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
