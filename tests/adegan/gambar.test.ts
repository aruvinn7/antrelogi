import { expect, test } from 'vitest'
import { BANYAK_HALUS, geseran, urutanBuram } from '../../src/adegan/gambar'
import { aturTajam, TAJAM, uBias, uTajam } from '../../src/adegan/tekstur'

type Butir = Parameters<ReturnType<typeof urutanBuram>>[0]
let id = 0
const butir = (nama: string, bahan: string, renderOrder = 0) => ({ id: ++id, groupOrder: 0, renderOrder, z: 0, object: { id, name: nama }, material: { id, name: bahan } }) as unknown as Butir
test('yang di atas digambar dulu: atap, isi lantai 2, pelatnya, lantai 1, luar, jalan, tanah, lalu daun', () => {
  const urut = [butir('atap-panel', 'dinding', -1), butir('loket', 'dinding'), butir('lantai2-alas', 'lantai', 2), butir('lantai1-isi', 'dinding'), butir('lantai1-alas', 'lantai', 2), butir('bus', 'cat'), butir('aspal', 'luar-muka', 4), butir('tanah', 'luar-muka', 5), butir('pohon-bulat', 'luar-daun')]
  expect([...urut].reverse().sort(urutanBuram())).toEqual(urut)
})
test('geseran penghalus di dalam satu piksel, mulai dari nol, dan rata-ratanya di tengah', () => {
  const g = Array.from({ length: BANYAK_HALUS }, (_, i) => geseran(i))
  expect(g[0]).toEqual([0, 0])
  for (const [x, y] of g) { expect(Math.abs(x)).toBeLessThanOrEqual(0.5); expect(Math.abs(y)).toBeLessThanOrEqual(0.5) }
  for (const s of [0, 1] as const) expect(Math.abs(g.reduce((a, q) => a + q[s], 0) / g.length)).toBeLessThan(0.08)
  expect(new Set(g.map(String)).size).toBe(BANYAK_HALUS)
})
test('bias mip selalu padanan pengali turunan', () => {
  aturTajam(0.5); expect(uBias.value).toBeCloseTo(-1); aturTajam(TAJAM.jalan); expect(uTajam.value).toBe(TAJAM.jalan)
})
