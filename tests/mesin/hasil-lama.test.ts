import { createHash } from 'node:crypto'
import { expect, test, vi } from 'vitest'
import { hitungHasil } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Coba, type Kendali } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

const sidik = (x: unknown) => createHash('sha256').update(JSON.stringify(x, (_, v) => (ArrayBuffer.isView(v) ? [...(v as Float32Array)] : v))).digest('hex').slice(0, 16)

/** Sidik dari mesin sebelum putaran 5 (25 Des 2026): Hasil tanpa `pos` dan `jamLembur` (kolom baru), dan Rekaman seed 16. Bila berubah, angka di situs ikut berubah. */
test.each<[string, Kendali, Coba | undefined, string, string]>([
  ['awal', KENDALI_AWAL, undefined, '632f426c8abd992d', 'edefe86a92b9b067'],
  ['perbaikan', KENDALI_PERBAIKAN, undefined, 'cf1afdfd43efd17f', 'aba122a9d75f4d51'],
  ['satu antrean, mudik', { ...KENDALI_AWAL, antrean: 'satu', penumpangPersen: 130 }, undefined, 'e89454441b05b4e6', 'b16fc1a47cafa372'],
  ['5 loket gelombang, 3 jalur', { ...KENDALI_AWAL, loket: 5, jadwal: 'gelombang', jalur: 3 }, undefined, 'e4c2e81594b5d645', '5f5a12d3adda09dd'],
  ['coba tur', KENDALI_PERBAIKAN, { xray: 2, ban: 2 }, 'cf1afdfd43efd17f', '609c60c6d7dd648a'],
])('kendali lama %s: hasil dan rekaman tidak berubah sedikit pun', (_, kendali, coba, hasil, rekaman) => {
  const { pos, jamLembur, ...lama } = hitungHasil(kendali)
  expect(jamLembur).toBeGreaterThanOrEqual(0)
  expect(pos).toBeDefined()
  expect(sidik(lama)).toBe(hasil)
  expect(sidik(buatRekaman(kendali, 16, coba))).toBe(rekaman)
})
