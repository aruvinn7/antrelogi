/** Angka sesudah keputusan K1 (jarak jalan menurut denah) dan aturan tutup check-in, lewat Kendali seperti yang dipakai aplikasi. */
import { expect, test, vi } from 'vitest'
import { keParameter } from '../../src/mesin/data'
import { nilaiPagi, type NilaiPagi } from '../../src/mesin/nilai'
import { jalankan } from '../../src/mesin/simulasi'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali } from '../../src/mesin/tipe'
import { SEED_UJI } from './bantu'

vi.setConfig({ testTimeout: 60_000 })

/** Salinan docs/percobaan/mesin/usulan.json, keluaran prototipe sesudah check-in bisa tutup (27 Desember 2026). */
const ACUAN = {
  awal: { tunggu: 13.2, p95: 28.1, maks: 34.6, disalip: 57.6, keamanan: 2.7, telat: [44.3, 19, 67], koper: 0.1, seed16: { tunggu: 13.8, telat: 53, koper: 0 } },
  satu: { tunggu: 13.6, p95: 27.7, maks: 30, disalip: 0, keamanan: 2.5, telat: [47.6, 23, 74], koper: 0.1, seed16: { tunggu: 14.3, telat: 55, koper: 2 } },
  jadwal: { tunggu: 6.8, p95: 15.7, maks: 24.2, disalip: 56.1, keamanan: 6.4, telat: [14.2, 4, 25], koper: 0, seed16: { tunggu: 7.5, telat: 17, koper: 0 } },
  'jadwal+baki': { tunggu: 6.8, p95: 15.7, maks: 24.2, disalip: 56.1, keamanan: 0.5, telat: [10.3, 1, 23], koper: 0, seed16: { tunggu: 7.5, telat: 15, koper: 0 } },
  ketiganya: { tunggu: 7.4, p95: 16.1, maks: 19.2, disalip: 0, keamanan: 0.4, telat: [12.3, 2, 25], koper: 0.1, seed16: { tunggu: 8.1, telat: 15, koper: 0 } },
  'mudik awal': { tunggu: 24.1, p95: 44.9, maks: 51.9, disalip: 66.8, keamanan: 9, telat: [227.4, 198, 253], koper: 0.1, seed16: { tunggu: 25.1, telat: 225, koper: 0 } },
  'mudik jadwal+baki': { tunggu: 19.5, p95: 44.7, maks: 66.5, disalip: 69.2, keamanan: 2.8, telat: [154.4, 117, 192], koper: 0.1, seed16: { tunggu: 20.7, telat: 167, koper: 0 } },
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

test.each(Object.entries(kasus) as [keyof typeof kasus, Kendali][])('%s sama dengan angka prototipe', (nama, kendali) => {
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
