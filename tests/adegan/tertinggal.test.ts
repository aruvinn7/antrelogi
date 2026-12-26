import { describe, expect, it } from 'vitest'
import { denah } from '../../src/adegan/denah'
import { jumlahAwal, KAPASITAS_DITOLAK, KAPASITAS_KOPER, KAPASITAS_TERLAMBAT, koperTertinggal, letakDitolak, letakKoperTertinggal, letakTerlambat, orangDitolak, orangTerlambat, type Letak } from '../../src/adegan/tertinggal'
import { keParameter } from '../../src/mesin/data'
import { nilaiPagi } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { jalankan } from '../../src/mesin/simulasi'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali } from '../../src/mesin/tipe'

const KASUS: [string, Kendali][] = [['awal', KENDALI_AWAL], ['jadwal', { ...KENDALI_AWAL, jadwal: 'gelombang' }], ['perbaikan', KENDALI_PERBAIKAN], ['satu antrean', { ...KENDALI_AWAL, antrean: 'satu' }], ['mudik 140%', { ...KENDALI_AWAL, penumpangPersen: 140 }]]
describe.each(KASUS)('tertinggal: %s', (_, kendali) => {
  it.each([1, 2, 3, 7, 16])('jumlah = hitungan mesin, urut naik (seed %i)', (seed) => {
    const r = buatRekaman(kendali, seed), p = keParameter(kendali, seed), nilai = nilaiPagi(p, jalankan(p)), koper = koperTertinggal(r), orang = orangTerlambat(r), tolak = orangDitolak(r)
    expect(koper.length).toBe(nilai.koperTertinggal); expect(orang.length + tolak.length).toBe(nilai.terlambat); expect(tolak.length).toBe(nilai.ditolak)
    for (const a of [koper, orang, tolak]) a.forEach((t, i) => { expect(Number.isFinite(t)).toBe(true); if (i) expect(t).toBeGreaterThanOrEqual(a[i - 1]!) })
  })
})
it('jumlahAwal sama dengan rekaman contoh kondisi awal', () => {
  const r = buatRekaman(KENDALI_AWAL)
  expect(jumlahAwal()).toEqual({ koper: koperTertinggal(r).length, orang: orangTerlambat(r).length, ditolak: orangDitolak(r).length })
})
it('tempatnya cukup, di dalam zona, dan tidak bertumpuk', () => {
  expect(KAPASITAS_KOPER).toBeGreaterThanOrEqual(100); expect(KAPASITAS_TERLAMBAT).toBeGreaterThanOrEqual(40); expect(KAPASITAS_DITOLAK).toBeGreaterThan(jumlahAwal().ditolak)
  for (const [n, ambil, zona, dx, dz] of [[KAPASITAS_KOPER, letakKoperTertinggal, 'zona-koper-tertinggal', 0.75, 0.5], [KAPASITAS_TERLAMBAT, letakTerlambat, 'zona-terlambat', 0.6, 0.6], [KAPASITAS_DITOLAK, letakDitolak, 'zona-ditolak', 0.8, 0.8]] as const) {
    const b = denah.benda(zona), isi: Letak[] = []
    for (let i = 0; i < n; i++) { const q = { x: 0, z: 0, arah: 0 }; expect(ambil(i, q)).toBe(true); expect(q.x > b.x0 && q.x < b.x1 && q.z > b.z0 && q.z < b.z1).toBe(true); isi.push(q) }
    for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) expect(Math.abs(isi[i]!.x - isi[k]!.x) >= dx || Math.abs(isi[i]!.z - isi[k]!.z) >= dz, `${zona} ${i} ${k}`).toBe(true)
    const q = { x: 1, z: 2, arah: 3 }; expect(ambil(n, q)).toBe(false); expect(q).toEqual({ x: 1, z: 2, arah: 3 })
  }
})
