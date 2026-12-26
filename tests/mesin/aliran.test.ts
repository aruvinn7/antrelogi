import { expect, test, vi } from 'vitest'
import { ALIRAN_JENUH, keParameter } from '../../src/mesin/data'
import { hitungHasil, sanggupKeamanan } from '../../src/mesin/nilai'
import { jalankan } from '../../src/mesin/simulasi'
import { KENDALI_AWAL, type Kendali } from '../../src/mesin/tipe'
import { aliranKeamanan } from '../../src/mesin/turunan'
import { temuan } from '../../src/konten/temuan'
import { ukurAliran } from './bantu'

vi.setConfig({ testTimeout: 60_000 })

test('tabel aliran jenuh cocok dengan simulasi ulang, dan sama dengan angka tur', () => {
  for (const xray of [1, 2]) for (const baki of [1, 2, 3, 4]) expect(Math.abs(ukurAliran(baki, xray, 5) / ALIRAN_JENUH[xray - 1][baki - 1] - 1), `${baki} baki, ${xray} X-ray`).toBeLessThan(0.03)
  const { dasar, tambahXray, tambah1TempatBaki } = temuan.T3.nilai
  expect([ALIRAN_JENUH[0][1], ALIRAN_JENUH[1][1], ALIRAN_JENUH[0][2]]).toEqual([dasar.rata, tambahXray.rata, tambah1TempatBaki.rata])
})

test('alirannya tidak pernah di atas langkah tersempit, dan jalur yang selalu penuh memang melewatkan sebanyak itu', () => {
  for (const jalur of [1, 4]) for (const baki of [1, 2, 3, 4]) for (const xray of [1, 2] as const) {
    const k = { ...KENDALI_AWAL, jalur, baki, xray }
    expect(aliranKeamanan(k)).toBeLessThanOrEqual(Math.min(...Object.values(sanggupKeamanan(keParameter(k, 1)))) * 1.01)
  }
  const { lewat, aliran } = hitungHasil({ ...KENDALI_AWAL, penumpangPersen: 140, loket: 8, jalur: 1, baki: 3 }, 5).pos.keamanan
  expect(lewat / aliran).toBeGreaterThan(0.97)
  expect(lewat / aliran).toBeLessThan(1.08)
})

test('yang tiba di keamanan: semua orang yang diterima di loket, dan lebih rata daripada di pintu', () => {
  const { pos, penumpang, ditolak } = hitungHasil(KENDALI_AWAL, 10)
  const jumlah = pos.keamanan.tiba.reduce((a, b) => a + b)
  expect(jumlah / (penumpang - ditolak)).toBeGreaterThan(0.99)
  expect(jumlah).toBeLessThanOrEqual(penumpang - ditolak + 1e-6)
  expect(Math.max(...pos.keamanan.tiba)).toBeLessThan(Math.max(...pos.datang.semua))
})

test('jam lembur: check-in terakhir tutup 09.30, jadi loket tidak bekerja sesudah 10.00 walau hanya 4 yang buka', () => {
  const lembur = (ubah: Partial<Kendali>) => hitungHasil({ ...KENDALI_AWAL, ...ubah }, 20).jamLembur
  let detik = 0
  for (let seed = 1; seed <= 20; seed++) for (const o of jalankan(keParameter({ ...KENDALI_AWAL, loket: 4 }, seed)).perjalanan) if (o.sifat.koper) detik += Math.max(0, o.turun - Math.max(21600, o.mulaiCheckin))
  expect(detik / 3600 / 20).toBeLessThan(0.5)
  expect([lembur({ loket: 4 }), lembur({}), lembur({ jadwal: 'gelombang' })]).toEqual([0, 0, 0])
})
