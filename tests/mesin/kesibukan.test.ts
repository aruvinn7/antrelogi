import { expect, test } from 'vitest'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

const rata = (a: Float32Array, dari: number, sampai: number) => { const b = a.slice(dari, sampai); return b.reduce((x, y) => x + y, 0) / b.length }

test('kesibukan 0-100%, dan saat ramai tempat baki jauh lebih sibuk daripada X-ray', () => {
  const r = buatRekaman(KENDALI_AWAL)
  for (const k of Object.values(r.kesibukan)) for (const x of k) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1.0001) }
  // 05.50-06.20: antrean keamanan tidak putus
  const baki = rata(r.kesibukan.baki, 11, 14), xray = rata(r.kesibukan.xray, 11, 14)

  expect(baki).toBeGreaterThan(0.9)
  expect(xray).toBeLessThan(0.75)
})
