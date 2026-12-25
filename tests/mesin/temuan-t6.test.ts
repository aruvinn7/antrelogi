import { expect, test, vi } from 'vitest'
import temuan from '../../docs/temuan.json'
import { BAWAAN, type Parameter } from '../../src/mesin/data'
import type { NilaiPagi } from '../../src/mesin/nilai'
import { GELOMBANG, pagiUji, rentang } from './bantu'

vi.setConfig({ testTimeout: 120_000 })

/** Semua lama check-in, termasuk batasnya, dikali sama. */
const layanan = (persen: number): Partial<Parameter> => {
  const f = 1 + persen / 100
  const { rata, sd, miring, min, maks } = BAWAAN.checkin
  return { checkin: { rata: rata * f, sd: sd * f, miring, min: min * f, maks: maks * f } }
}
const datang = (menit: number): Partial<Parameter> => ({ datangRata: BAWAAN.datangRata + menit })

test.each([
  ['layanan', layanan, temuan.T6.nilai.layanan],
  ['datang', datang, temuan.T6.nilai.datang],
] as const)('T6: kepekaan %s sama dengan temuan.json dan arahnya tetap', (_, asumsi, baris) => {
  expect(baris.map((b) => b.ubah)).toEqual([-10, 0, 10])
  for (const b of baris) {
    const awal = pagiUji(asumsi(b.ubah))
    const jadwal = pagiUji({ ...asumsi(b.ubah), meja: GELOMBANG })
    const jadwalBaki = pagiUji({ ...asumsi(b.ubah), meja: GELOMBANG, baki: 3 })
    const membaik = (pagi: NilaiPagi[]) => pagi.filter((x, i) => x.terlambat < awal[i].terlambat).length
    expect(rentang(awal, 'terlambat', 0)).toEqual(b.awal)
    expect(rentang(jadwal, 'terlambat', 0)).toEqual(b.jadwal)
    expect(rentang(jadwalBaki, 'terlambat', 0)).toEqual(b.jadwalBaki)
    expect({ jadwal: membaik(jadwal), jadwalBaki: membaik(jadwalBaki) }).toEqual(b.pagiMembaik)
    expect(b.jadwal.rata).toBeLessThan(b.awal.rata)
    expect(b.jadwalBaki.rata).toBeLessThan(b.jadwal.rata)
  }
})

test('T6: baris tanpa ubahan sama dengan T5', () => {
  const { awal, hanyaJadwal, setelahPerbaikan } = temuan.T5.nilai
  for (const baris of [temuan.T6.nilai.layanan, temuan.T6.nilai.datang]) expect(baris[1]).toMatchObject({ awal, jadwal: hanyaJadwal, jadwalBaki: setelahPerbaikan })
})
