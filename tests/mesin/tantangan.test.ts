import { expect, test, vi } from 'vitest'
import { hitungHasil } from '../../src/mesin/nilai'
import { KENDALI_AWAL, type Kendali } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

/** Angka di docs/simulator.md bagian "Angka tantangan": tiap tantangan punya jawaban, dan jalan pintasnya gagal. */
const nilai = (ubah: Partial<Kendali>) => { const h = hitungHasil({ ...KENDALI_AWAL, ...ubah }); return [h.jamPetugas, +h.terlambat.toFixed(1)] }
const sendiri = (...loketJam: number[]) => ({ jadwal: 'sendiri' as const, loketJam })

test('1. pagi biasa: paling banyak 12, paling banyak 36 jam', () => {
  expect(nilai({ jadwal: 'gelombang', baki: 3 })).toEqual([36, 10.3])
  expect(nilai({ jadwal: 'gelombang' })).toEqual([36, 14.2])
  expect(nilai({ jalur: 4, baki: 4, xray: 2 })).toEqual([36, 44])
})

test('2. mudik 130%: paling banyak 75, paling banyak 44 jam', () => {
  const mudik = { penumpangPersen: 130 }, jadwal = sendiri(6, 8, 8, 8, 8, 6)
  expect(nilai({ ...mudik, ...jadwal, jalur: 3 })).toEqual([44, 64.8])
  expect(nilai({ ...mudik, ...jadwal })).toEqual([44, 280.9])
  expect(nilai({ ...mudik, loket: 8 })).toEqual([48, 291.1])
})

test('3. pagi hemat: paling banyak 40, paling banyak 32 jam', () => {
  expect(nilai(sendiri(4, 8, 4, 6, 8, 2))).toEqual([32, 34.9])
  expect(nilai({ ...sendiri(5, 6, 5, 6, 6, 4), baki: 3 })).toEqual([32, 71.5])
  expect(nilai({ loket: 5, baki: 3 })).toEqual([30, 119.3])
})
