import { expect, test, vi } from 'vitest'
import { hitungHasil } from '../../src/mesin/nilai'
import { KENDALI_AWAL, type Kendali } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

/** Angka di docs/simulator.md bagian "Angka tantangan": tiap tantangan punya jawaban, dan jalan pintasnya gagal. */
const nilai = (ubah: Partial<Kendali>) => { const h = hitungHasil({ ...KENDALI_AWAL, ...ubah }); return [h.jamPetugas, +h.terlambat.toFixed(1)] }
const sendiri = (...loketJam: number[]) => ({ jadwal: 'sendiri' as const, loketJam })

test('1. pagi biasa: di bawah 5, paling banyak 36 jam', () => {
  expect(nilai({ jadwal: 'gelombang', baki: 3 })).toEqual([36, 3.8])
  expect(nilai({ ...sendiri(5, 8, 5, 7, 8, 3), baki: 3 })).toEqual([36, 2.9])
  expect(nilai({ jadwal: 'gelombang' })).toEqual([36, 12.3])
  expect(nilai({ jalur: 4, baki: 4, xray: 2 })).toEqual([36, 22.1])
})

test('2. mudik 130%: di bawah 50, paling banyak 44 jam', () => {
  const mudik = { penumpangPersen: 130 }, jadwal = sendiri(6, 8, 8, 8, 8, 6)
  expect(nilai({ ...mudik, ...jadwal, jalur: 3 })).toEqual([44, 38.6])
  expect(nilai({ ...mudik, ...jadwal, baki: 3 })).toEqual([44, 53.1])
  expect(nilai({ ...mudik, loket: 8 })).toEqual([48, 353.6])
})

test('3. pagi hemat: paling banyak 28, paling banyak 32 jam', () => {
  expect(nilai({ ...sendiri(3, 8, 5, 6, 8, 2), baki: 3 })).toEqual([32, 21.4])
  expect(nilai(sendiri(4, 8, 5, 6, 8, 1))).toEqual([32, 35.2])
  expect(nilai({ ...sendiri(5, 6, 5, 6, 6, 4), baki: 3 })).toEqual([32, 67.2])
})
