import { expect, test, vi } from 'vitest'
import { JADWAL_GELOMBANG, jamPetugas, loketPerBlok } from '../../src/mesin/jadwal'
import { hitungHasil } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

test('kendali sama memberi hasil sama, juga setelah simulasi lain', () => {
  const hasil = hitungHasil(KENDALI_AWAL, 8)
  const rekaman = buatRekaman(KENDALI_AWAL)
  hitungHasil(KENDALI_PERBAIKAN, 3)
  expect(hitungHasil(KENDALI_AWAL, 8)).toEqual(hasil)
  expect(buatRekaman(KENDALI_AWAL)).toEqual(rekaman)
})

test('jam petugas jadwal gelombang sama persis dengan jadwal rata, 4 sampai 8 loket', () => {
  for (const loket of [4, 5, 6, 7, 8]) {
    const rata = loketPerBlok({ loket, jadwal: 'rata' })
    const gelombang = loketPerBlok({ loket, jadwal: 'gelombang' })
    expect(gelombang).toHaveLength(12)
    expect(jamPetugas(gelombang)).toBe(loket * 6)
    expect(jamPetugas(rata)).toBe(loket * 6)
    expect(JADWAL_GELOMBANG[loket].every((n) => n >= 2 && n <= 8)).toBe(true)
  }
})

test('jadwal gelombang: antrean lebih singkat dan lebih sedikit yang terlambat daripada jadwal rata', () => {
  for (const loket of [4, 5, 6, 7]) {
    const [rata, gelombang] = (['rata', 'gelombang'] as const).map((jadwal) => hitungHasil({ ...KENDALI_AWAL, loket, jadwal }))
    expect(gelombang.tungguCheckin).toBeLessThan(rata.tungguCheckin)
    expect(gelombang.terlambat).toBeLessThan(rata.terlambat)
  }
})

test('isi Hasil: rata-rata, jam petugas, dan grafik', () => {
  const h = hitungHasil(KENDALI_AWAL)
  expect(h).toMatchObject({ jumlahVariasi: 40, penumpang: 1224, masihMengantre: 0, jamPetugas: 36 })
  expect(h.tungguCheckin).toBeCloseTo(13.2, 1)
  expect(h.grafik.map((g) => g.menit).slice(0, 73)).toEqual(Array.from({ length: 73 }, (_, i) => i * 5))
  // Luas grafik kira-kira sama dengan jumlah tunggu semua orang (hukum Little)
  const luas = h.grafik.reduce((a, g) => a + g.keamanan * 5, 0)
  expect(luas / (h.tungguKeamanan * h.penumpang)).toBeCloseTo(1, 1)
})

test.each<[string, Partial<Kendali>, number]>([
  ['1 jalur, 1 baki', { jalur: 1, baki: 1 }, 1224],
  ['140%', { penumpangPersen: 140 }, 1712],
  ['140%, 4 loket, 1 jalur, 1 baki', { penumpangPersen: 140, loket: 4, jalur: 1, baki: 1 }, 1712],
  ['70%', { penumpangPersen: 70 }, 856],
])('kasus tepi %s: semua angka wajar dan semua orang selesai', (_, ubah, penumpang) => {
  const h = hitungHasil({ ...KENDALI_AWAL, ...ubah }, 8)
  expect(h).toMatchObject({ penumpang, masihMengantre: 0 })
  for (const x of Object.values(h)) if (typeof x === 'number') expect(Number.isFinite(x) && x >= 0).toBe(true)
  expect(h.terlambat).toBeLessThanOrEqual(penumpang)
  expect(h.grafik.every((g) => Number.isFinite(g.checkin) && Number.isFinite(g.keamanan))).toBe(true)
  expect(h.grafik.at(-1)).toMatchObject({ checkin: 0, keamanan: 0 })
})

test('kendali di luar batas ditolak', () => {
  for (const ubah of [{ loket: 3 }, { loket: 4.5 }, { jalur: 0 }, { baki: 5 }, { penumpangPersen: NaN }, { penumpangPersen: 150 }]) expect(() => hitungHasil({ ...KENDALI_AWAL, ...ubah }, 1)).toThrow(RangeError)
  expect(() => hitungHasil(KENDALI_AWAL, 0)).toThrow(RangeError)
})
