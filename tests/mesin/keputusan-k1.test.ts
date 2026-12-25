/** Angka sesudah keputusan K1 (jarak jalan menurut denah), lewat Kendali seperti yang dipakai aplikasi. */
import { expect, test, vi } from 'vitest'
import { keParameter } from '../../src/mesin/data'
import { nilaiPagi, type NilaiPagi } from '../../src/mesin/nilai'
import { jalankan } from '../../src/mesin/simulasi'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali } from '../../src/mesin/tipe'
import { SEED_UJI } from './bantu'

vi.setConfig({ testTimeout: 60_000 })

/** Salinan docs/percobaan/mesin/usulan.json, keluaran prototipe untuk denah 25 Desember 2026. */
const ACUAN = {
  awal: { tunggu: 15.1, p95: 32.8, maks: 38.9, disalip: 57.9, keamanan: 2.7, telat: [28.3, 13, 54], koper: 56.5, seed16: { tunggu: 16, telat: 32, koper: 66 } },
  satu: { tunggu: 15.8, p95: 33.5, maks: 36.1, disalip: 0, keamanan: 2.4, telat: [30.8, 12, 56], koper: 63.5, seed16: { tunggu: 16.7, telat: 33, koper: 72 } },
  jadwal: { tunggu: 5.8, p95: 16.8, maks: 25.5, disalip: 51.9, keamanan: 6.8, telat: [12.3, 4, 27], koper: 12.8, seed16: { tunggu: 6.5, telat: 11, koper: 13 } },
  'jadwal+baki': { tunggu: 5.8, p95: 16.8, maks: 25.5, disalip: 51.9, keamanan: 0.6, telat: [3.8, 0, 16], koper: 12.8, seed16: { tunggu: 6.5, telat: 4, koper: 13 } },
  ketiganya: { tunggu: 6.4, p95: 18.5, maks: 24.3, disalip: 0, keamanan: 0.5, telat: [5.5, 0, 19], koper: 16.6, seed16: { tunggu: 7, telat: 5, koper: 20 } },
  'mudik awal': { tunggu: 49.4, p95: 97.9, maks: 107.9, disalip: 69.9, keamanan: 9.1, telat: [407.9, 361, 451], koper: 374.7, seed16: { tunggu: 54.2, telat: 433, koper: 407 } },
  'mudik jadwal+baki': { tunggu: 43.9, p95: 169.8, maks: 202.3, disalip: 71.6, keamanan: 3.1, telat: [242.6, 169, 305], koper: 261.3, seed16: { tunggu: 48.5, telat: 274, koper: 290 } },
}

const kasus: Record<keyof typeof ACUAN, Kendali> = {
  awal: KENDALI_AWAL,
  satu: { ...KENDALI_AWAL, antrean: 'satu' },
  jadwal: { ...KENDALI_AWAL, jadwal: 'gelombang' },
  'jadwal+baki': KENDALI_PERBAIKAN,
  ketiganya: { ...KENDALI_PERBAIKAN, antrean: 'satu' },
  'mudik awal': { ...KENDALI_AWAL, penumpangPersen: 130 },
  'mudik jadwal+baki': { ...KENDALI_PERBAIKAN, penumpangPersen: 130 },
}
const pagi = (kendali: Kendali) =>
  SEED_UJI.map((seed) => {
    const p = keParameter(kendali, seed)
    return nilaiPagi(p, jalankan(p))
  })
const bulat = (x: number) => +x.toFixed(1)

test.each(Object.entries(kasus) as [keyof typeof kasus, Kendali][])('%s sama dengan angka keputusan K1', (nama, kendali) => {
  const semua = pagi(kendali)
  const rata = (k: keyof NilaiPagi) => bulat(semua.map((x) => x[k]).sort((a, b) => a - b).reduce((a, b) => a + b, 0) / 40)
  const telat = semua.map((x) => x.terlambat)
  const contoh = semua[15]
  expect({
    tunggu: rata('tungguCheckin'), p95: rata('tungguCheckinP95'), maks: rata('tungguCheckinMaks'), disalip: rata('disalipPersen'), keamanan: rata('tungguKeamanan'),
    telat: [rata('terlambat'), Math.min(...telat), Math.max(...telat)], koper: rata('koperTertinggal'),
    seed16: { tunggu: bulat(contoh.tungguCheckin), telat: contoh.terlambat, koper: contoh.koperTertinggal },
  }).toEqual(ACUAN[nama])
})

test('satu antrean lebih lama di 40 dari 40 pagi', () => {
  const banyak = pagi(kasus.awal)
  expect(pagi(kasus.satu).filter((x, i) => x.tungguCheckin > banyak[i].tungguCheckin)).toHaveLength(40)
})
