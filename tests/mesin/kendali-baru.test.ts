import { expect, test, vi } from 'vitest'
import { BAWAAN, buatPenumpang, keParameter } from '../../src/mesin/data'
import { hitungHasil } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, type Kendali } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

const sendiri = (...loketJam: number[]): Kendali => ({ ...KENDALI_AWAL, jadwal: 'sendiri', loketJam })

test('jadwal sendiri yang isinya sama dengan gelombang atau rata memberi hasil sama', () => {
  expect(hitungHasil(sendiri(5, 8, 5, 7, 8, 3), 10)).toEqual(hitungHasil({ ...KENDALI_AWAL, jadwal: 'gelombang' }, 10))
  expect(hitungHasil(sendiri(6, 6, 6, 6, 6, 6), 10)).toEqual(hitungHasil(KENDALI_AWAL, 10))
})

test('jadwal sendiri: tiap jam dua blok, `loket` diabaikan, 1 loket pun selesai', () => {
  const k = { ...sendiri(1, 2, 3, 4, 5, 8), loket: 99 }
  expect(keParameter(k, 1).meja).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 8, 8])
  expect(hitungHasil(k, 2)).toMatchObject({ jamPetugas: 23, masihMengantre: 0 })
  const r = buatRekaman(sendiri(1, 1, 1, 1, 1, 1))
  expect([...new Set(r.loket)].sort()).toEqual([-1, 3])
  expect(r.waktu.tunggu.every((t, i) => t >= 0 || !!r.ditolak[i])).toBe(true)
  // Di luar jadwal sendiri, loketJam tidak dipakai
  expect(keParameter({ ...KENDALI_AWAL, loketJam: [1] }, 1).meja).toEqual(Array(12).fill(6))
})

test('isian baru di luar batas ditolak', () => {
  const buruk: Partial<Kendali>[] = [
    { jadwal: 'sendiri' },
    ...[[], [6, 6, 6, 6, 6], [6, 6, 6, 6, 6, 6, 6], [0, 6, 6, 6, 6, 6], [9, 6, 6, 6, 6, 6], [6, 6.5, 6, 6, 6, 6], [6, NaN, 6, 6, 6, 6]].map((loketJam) => ({ jadwal: 'sendiri' as const, loketJam })),
    ...[0, 3, 1.5].flatMap((n) => [{ xray: n as 1 }, { ban: n as 1 }]),
    ...[-30, 5, 45, NaN].map((datangAwal) => ({ datangAwal })),
  ]
  for (const ubah of buruk) {
    expect(() => hitungHasil({ ...KENDALI_AWAL, ...ubah }, 1), JSON.stringify(ubah)).toThrow(RangeError)
    expect(() => buatRekaman({ ...KENDALI_AWAL, ...ubah })).toThrow(RangeError)
  }
})

test('datangAwal hanya menggeser waktu datang; undian orangnya sama', () => {
  // Urutan `id` mengikuti waktu datang, jadi orang dicocokkan menurut penerbangan dan bilangan acaknya
  const orang = (datangAwal: number) => buatPenumpang(keParameter({ ...KENDALI_AWAL, datangAwal }, 7)).sort((a, b) => a.penerbangan - b.penerbangan || a.u - b.u)
  const dasar = orang(0)
  expect(orang(0)).toEqual(buatPenumpang({ ...BAWAAN, seed: 7 }).sort((a, b) => a.penerbangan - b.penerbangan || a.u - b.u))
  for (const menit of [-15, 15, 30]) {
    const geser = orang(menit)
    let penuh = 0
    geser.forEach((o, i) => {
      const { tiba, id: _, ...sifat } = o
      const { tiba: tibaDasar, id: __, ...sifatDasar } = dasar[i]
      expect(sifat).toEqual(sifatDasar)
      const beda = (tibaDasar - tiba) / 60 / menit
      expect(beda).toBeGreaterThanOrEqual(-1e-9)
      expect(beda).toBeLessThanOrEqual(1 + 1e-9)
      if (beda > 1 - 1e-9) penuh++
    })
    // Sisanya tertahan batas 20-230 menit atau pintu yang baru buka pukul 04.00
    expect(penuh / dasar.length).toBeGreaterThan(0.9)
  }
})

test('datang lebih mepet menambah yang terlambat, lebih awal menguranginya', () => {
  const t = [-15, 0, 15].map((datangAwal) => hitungHasil({ ...KENDALI_AWAL, datangAwal }, 20).terlambat)
  expect(t[0]).toBeGreaterThan(t[1])
  expect(t[1]).toBeGreaterThan(t[2])
})

test('xray dan ban dari kendali sama dengan Coba, terisi di rekaman.coba, dan Coba menang', () => {
  const lewatKendali = buatRekaman({ ...KENDALI_AWAL, xray: 2, ban: 2 })
  const lewatCoba = buatRekaman(KENDALI_AWAL, undefined, { xray: 2, ban: 2 })
  expect(lewatKendali.coba).toEqual({ xray: 2, ban: 2 })
  expect({ ...lewatKendali, kendali: null }).toEqual({ ...lewatCoba, kendali: null })
  expect(buatRekaman({ ...KENDALI_AWAL, xray: 2 }).coba).toEqual({ xray: 2 })
  expect(buatRekaman({ ...KENDALI_AWAL, xray: 2 }, undefined, { ban: 2 }).coba).toEqual({ xray: 2, ban: 2 })
  expect(buatRekaman({ ...KENDALI_AWAL, xray: 1, ban: 1 })).not.toHaveProperty('coba')
  expect(keParameter({ ...KENDALI_AWAL, xray: 1, ban: 1 }, 1, { xray: 2, ban: 2 })).toMatchObject({ xray: 2, lajuBan: 1 })
  expect(hitungHasil({ ...KENDALI_AWAL, xray: 1, ban: 1, datangAwal: 0 }, 5)).toEqual(hitungHasil(KENDALI_AWAL, 5))
})
