import { expect, test, vi } from 'vitest'
import temuan from '../../docs/temuan.json'
import { JARAK_ANTREAN_TUNGGAL, type Parameter } from '../../src/mesin/data'
import { loketPerBlok } from '../../src/mesin/jadwal'
import { GELOMBANG, pagiUji, RATA, rentang } from './bantu'

vi.setConfig({ testTimeout: 60_000 })

test('T5: penumpang terlambat sama dengan temuan.json', () => {
  const SATU = { antre: 'satu', jarakLoket: JARAK_ANTREAN_TUNGGAL } as const
  const n = temuan.T5.nilai
  const petugas = n.kepekaanPetugasBaki
  const membaik = (ubah: Partial<Parameter>) => { const awal = pagiUji({}); return pagiUji(ubah).filter((x, i) => x.terlambat < awal[i].terlambat).length }
  const terlambat = (ubah: Partial<Parameter>) => rentang(pagiUji(ubah), 'terlambat', 0)
  const paket = (loket: number) => ({ baki: 3, meja: loketPerBlok({ loket, jadwal: 'gelombang' }) })
  expect(pagiUji({}).every((x) => x.penumpang === n.total && x.masihMengantre === 0)).toBe(true)
  expect(terlambat({})).toEqual(n.awal)
  expect(terlambat(SATU)).toEqual(n.hanyaSatuAntrean)
  expect(terlambat({ baki: 3 })).toEqual(n.hanyaTempatBaki)
  expect(terlambat({ meja: GELOMBANG })).toEqual(n.hanyaJadwal)
  expect(terlambat({ meja: GELOMBANG, baki: 3 })).toEqual(n.setelahPerbaikan)
  expect(membaik({ meja: GELOMBANG })).toBe(temuan.T5.arahSamaJadwal)
  expect(membaik({ meja: GELOMBANG, baki: 3 })).toBe(temuan.T5.arahSama)
  expect(terlambat({ ...paket(6), ...SATU })).toEqual(n.ketiganya)
  expect(terlambat({ prioritas: true })).toEqual(n.hanyaJalurPrioritas)
  expect(terlambat(paket(5))).toEqual(petugas.satuPetugasUntukDuaJalur)
  expect(terlambat(paket(4))).toEqual(petugas.satuPetugasPerJalur)
  expect(terlambat({ meja: RATA(7) })).toEqual(petugas.awalBilaDiberi6JamTambahan)
  expect(terlambat({ meja: RATA(8) })).toEqual(petugas.awalBilaDiberi12JamTambahan)
})
