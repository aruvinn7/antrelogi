import { expect, test, vi } from 'vitest'
import { BAWAAN, keParameter } from '../../src/mesin/data'
import { BAKI_PER_ORANG, hitungHasil, sanggupKeamanan, sanggupLoket } from '../../src/mesin/nilai'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali } from '../../src/mesin/tipe'
import { kapasitasJalur } from '../../src/ui/grafik/hitung'

vi.setConfig({ testTimeout: 60_000 })

const jumlah = (a: number[]) => a.reduce((x, y) => x + y, 0)
const pos = (ubah: Partial<Kendali>, n = 5) => hitungHasil({ ...KENDALI_AWAL, ...ubah }, n).pos

test.each<[string, Kendali]>([
  ['awal', KENDALI_AWAL],
  ['perbaikan', KENDALI_PERBAIKAN],
  ['berat', { ...KENDALI_AWAL, penumpangPersen: 140, loket: 4, jalur: 1, baki: 1 }],
  ['longgar', { ...KENDALI_AWAL, penumpangPersen: 70, loket: 8, jalur: 4, baki: 4, xray: 2, ban: 2, datangAwal: 30 }],
  ['sendiri', { ...KENDALI_AWAL, antrean: 'satu', jadwal: 'sendiri', loketJam: [1, 8, 3, 7, 8, 1], datangAwal: -15 }],
])('%s: angka pos sejalan dengan angka utama', (_, kendali) => {
  const h = hitungHasil(kendali, 10)
  const { datang, checkin, keamanan, koper, gate, sebabTerlambat } = h.pos
  expect(datang.semua).toHaveLength(12)
  expect(jumlah(datang.semua)).toBeCloseTo(h.penumpang, 6)
  // Koper yang masuk: semua yang berkoper, dikurangi yang ditolak di loket (termasuk yang datang sesudah tutup)
  expect(koper.jumlah).toBeLessThanOrEqual(jumlah(datang.berkoper) - h.ditolak + 1e-6)
  expect(koper.jumlah).toBeGreaterThan(jumlah(datang.berkoper) - h.ditolak - 0.02 * h.penumpang)
  expect(gate.map((g) => g.terbang)).toEqual(BAWAAN.terbang)
  expect(jumlah(gate.map((g) => g.terlambat))).toBeCloseTo(h.terlambat, 6)
  expect(jumlah(gate.map((g) => g.penumpang))).toBeCloseTo(h.penumpang, 6)
  expect(koper.menunggu + koper.dikerjakan).toBeCloseTo(koper.perjalanan, 9)
  expect(koper.menunggu).toBeLessThanOrEqual(h.tungguCheckin + 1e-6)
  // Ban, mesin, dan muat saja sudah sekian menit
  expect(koper.dikerjakan).toBeGreaterThan((100 / (kendali.ban === 2 ? 1 : 0.5) + 24) / 60)
  expect(jumlah(checkin.loket) / 2).toBe(h.jamPetugas)
  expect(checkin.terpakai).toBeGreaterThan(0)
  expect(checkin.terpakai).toBeLessThanOrEqual(1)
  expect(checkin.tungguMaks).toBeGreaterThanOrEqual(h.tungguCheckinP95)
  // Bila hampir tidak ada antrean, kurang dari 5% orang menunggu: P95 nol walaupun rata-ratanya sedikit di atas nol
  if (h.tungguKeamanan > 0.5) expect(keamanan.tungguP95).toBeGreaterThan(h.tungguKeamanan)
  // Yang lewat tidak melebihi langkah tersempit, kecuali karena undian: `lewat` = yang terbesar dari 11 jendela.
  // Satu tempat baki: 67 orang per jam dengan simpangan ±3, jadi yang terbesar bisa ±6% di atasnya
  expect(keamanan.lewat).toBeLessThan(Math.min(...Object.values(keamanan.sanggup)) * 1.1)
  if (!h.terlambat) expect(sebabTerlambat).toEqual({ checkin: 0, keamanan: 0 })
  else expect(sebabTerlambat.checkin + sebabTerlambat.keamanan).toBeGreaterThan(0)
})

test('kesanggupan loket: angka dari rumus, naik bila loket ditambah, satu antrean sedikit lebih rendah', () => {
  expect(pos({}).checkin.sanggup[0]).toBeCloseTo((6 * 3600) / 166, 9)
  for (const antrean of ['banyak', 'satu'] as const) {
    const p = keParameter({ ...KENDALI_AWAL, antrean }, 1)
    for (let n = 2; n <= 8; n++) expect(sanggupLoket(p, n)).toBeGreaterThan(sanggupLoket(p, n - 1))
  }
  expect(pos({ antrean: 'satu' }).checkin.sanggup[0]).toBeLessThan(pos({}).checkin.sanggup[0])
})

test('kesanggupan keamanan sama dengan grafik tur, dan pemeriksaan badan tidak pernah tersempit', () => {
  for (const jalur of [1, 2, 3, 4]) for (const baki of [1, 2, 3, 4]) for (const xray of [1, 2] as const) {
    const s = sanggupKeamanan(keParameter({ ...KENDALI_AWAL, jalur, baki, xray }, 1))
    const k = kapasitasJalur(baki, xray)
    expect(s.baki).toBeCloseTo(k.siap * jalur, 9)
    expect(s.xray).toBeCloseTo(k.xray * jalur, 9)
    expect(s.ambil).toBeCloseTo(k.ambil * jalur, 9)
    expect(k.badan).toBeGreaterThan(k.ambil)
  }
  expect(BAKI_PER_ORANG).toBe(1 + 0.65 + 0.35)
})

test('arah tiap tuas masuk akal', () => {
  expect(pos({ jalur: 3 }).keamanan.lewat).toBeGreaterThan(pos({}).keamanan.lewat)
  expect(pos({ loket: 8 }).checkin.terpakai).toBeLessThan(pos({}).checkin.terpakai)
  expect(pos({ ban: 2 }).koper.dikerjakan).toBeLessThan(pos({}).koper.dikerjakan)
  expect(pos({ ban: 2 }).koper.menunggu).toBeCloseTo(pos({}).koper.menunggu, 9)
  // Kondisi awal tertahan di check-in; 8 loket saat mudik memindahkannya ke keamanan
  const awal = pos({}).sebabTerlambat, mudik = pos({ penumpangPersen: 130, loket: 8 }).sebabTerlambat
  expect(awal.checkin).toBeGreaterThan(awal.keamanan)
  expect(mudik.keamanan).toBeGreaterThan(mudik.checkin)
})
