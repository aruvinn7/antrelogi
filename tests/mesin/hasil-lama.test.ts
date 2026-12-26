import { createHash } from 'node:crypto'
import { expect, test, vi } from 'vitest'
import { hitungHasil } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Coba, type Kendali } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

const sidik = (x: unknown) => createHash('sha256').update(JSON.stringify(x, (_, v) => (ArrayBuffer.isView(v) ? [...(v as Float32Array)] : v))).digest('hex').slice(0, 16)

/** Sidik mesin sesudah aturan tutup check-in (27 Des 2026), sesudah prototipe.test.ts lulus: Hasil tanpa `pos` dan `jamLembur` (kolom baru), dan Rekaman seed 16. Bila berubah, angka di situs ikut berubah. */
test.each<[string, Kendali, Coba | undefined, string, string]>([
  ['awal', KENDALI_AWAL, undefined, '2b8cb59225109926', '99be843b0089f40b'],
  ['perbaikan', KENDALI_PERBAIKAN, undefined, 'fa755aad559b2e7d', 'd9fe7b4021bd9ba0'],
  ['satu antrean, mudik', { ...KENDALI_AWAL, antrean: 'satu', penumpangPersen: 130 }, undefined, 'e15122eb099c1bf0', '6002b4b964a15df4'],
  ['5 loket gelombang, 3 jalur', { ...KENDALI_AWAL, loket: 5, jadwal: 'gelombang', jalur: 3 }, undefined, 'df582710f6cd91cb', 'e90f945ed7c1756b'],
  ['coba tur', KENDALI_PERBAIKAN, { xray: 2, ban: 2 }, 'fa755aad559b2e7d', 'be536d4f570aeec9'],
])('kendali lama %s: hasil dan rekaman tidak berubah sedikit pun', (_, kendali, coba, hasil, rekaman) => {
  const { pos, jamLembur, ...lama } = hitungHasil(kendali)
  expect(jamLembur).toBeGreaterThanOrEqual(0)
  expect(pos).toBeDefined()
  expect([sidik(lama), sidik(buatRekaman(kendali, 16, coba))]).toEqual([hasil, rekaman])
})
