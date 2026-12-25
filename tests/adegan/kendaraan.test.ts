import { describe, expect, it } from 'vitest'
import { buatLalu, letakLalu, letakLayanan } from '../../src/adegan/bagian/kendaraan'
import { RUTE } from '../../src/adegan/bagian/apron'
import { LAMPU_SOROT } from '../../src/adegan/prosedural/rencana-jalan'
import { PETAK_PARKIR, TUNGGU_HALTE } from '../../src/adegan/bagian/jalan'
import { letakKendaraan, susunKendaraan, type Letak } from '../../src/adegan/prosedural/jadwal-kendaraan'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

const UKUR = [[4.66, 1.84], [4.46, 1.87], [4.82, 1.86], [4.66, 1.84], [9.8, 2.5]] as const
type K = { x: number; z: number; arah: number; jenis: number }
/** Uji sumbu pemisah dua persegi panjang berputar. */
function tumpang(a: K, b: K): boolean {
  if (Math.hypot(a.x - b.x, a.z - b.z) > 10.5) return false
  for (const u of [a.arah, a.arah + Math.PI / 2, b.arah, b.arah + Math.PI / 2]) {
    const nx = Math.cos(u), nz = -Math.sin(u), r = (k: K) => (Math.abs(Math.cos(k.arah) * nx - Math.sin(k.arah) * nz) * UKUR[k.jenis]![0] + Math.abs(Math.sin(k.arah) * nx + Math.cos(k.arah) * nz) * UKUR[k.jenis]![1]) / 2
    if (Math.abs((a.x - b.x) * nx + (a.z - b.z) * nz) >= r(a) + r(b)) return false
  }
  return true
}
const hitungTumpang = (daftar: K[]) => { let n = 0; for (let i = 0; i < daftar.length; i++) for (let j = i + 1; j < daftar.length; j++) if (tumpang(daftar[i]!, daftar[j]!)) n++; return n }
const L: Letak = { x: 0, z: 0, arah: 0, larut: 0, diam: true }

describe('kendaraan penumpang', () => {
  for (const [seed, persen] of [[1, 100], [2, 100], [16, 100], [16, 140]] as const) {
    const r = buatRekaman({ ...KENDALI_AWAL, penumpangPersen: persen }, seed), k = susunKendaraan(r.waktu.tiba)
    it(`seed ${seed}, ${persen}%: orang = rekaman, waktu berhenti benar`, () => {
      expect(k.reduce((a, b) => a + b.orang, 0)).toBe(r.jumlah)
      for (const v of k) { expect(v.berhenti).toBeLessThanOrEqual(v.pertama - 8); expect(v.pergi).toBeGreaterThanOrEqual(v.akhir + 12); expect(v.pergi).toBeLessThan(Infinity) }
      console.log(`seed ${seed} ${persen}%: ${k.length} kendaraan, ${k.filter((v) => v.jenis === 4).length} bus, isi terbanyak mobil ${Math.max(...k.filter((v) => v.jenis < 4).map((v) => v.orang))}, bus ${Math.max(...k.filter((v) => v.jenis === 4).map((v) => v.orang))}`)
    })
    it(`seed ${seed}, ${persen}%: tidak ada yang tumpang tindih, juga saat merapat dan pergi`, () => {
      // hanya yang sedang ada di jalan pada menit itu, supaya langkah waktunya bisa rapat
      let n = 0, terbanyak = 0
      for (let a = -600; a < 21600; a += 60) {
        const ada = k.filter((v) => v.berhenti < a + 120 && v.pergi > a - 60)
        for (let t = a; t < a + 60; t += 0.25) { const d: K[] = []; for (const v of ada) if (letakKendaraan(v, t, L)) d.push({ x: L.x, z: L.z, arah: L.arah, jenis: v.jenis }); terbanyak = Math.max(terbanyak, d.length); n += hitungTumpang(d) }
      }
      expect(n).toBe(0); expect(terbanyak).toBeLessThan(64)
    })
  }
  it('melaju sekitar 5 m/dtk, mengerem dan menambah laju dengan halus, moncong searah geraknya', () => {
    const k = susunKendaraan(buatRekaman(KENDALI_AWAL, 16).waktu.tiba), dt = 0.05
    let cepat = 0
    for (const v of k.filter((_, i) => i % 40 === 0)) for (const [a, b] of [[v.berhenti - 20, v.berhenti + 1], [v.pergi - 1, v.pergi + 20]] as const) {
      let x = NaN, z = NaN, laju = NaN
      for (let t = a; t < b; t += dt) {
        if (!letakKendaraan(v, t, L)) { x = laju = NaN; continue }
        if (!Number.isNaN(x)) {
          const dx = L.x - x, dz = L.z - z, u = Math.hypot(dx, dz) / dt
          cepat = Math.max(cepat, u); expect(u).toBeLessThan(6.2)
          if (!Number.isNaN(laju)) expect(Math.abs(u - laju) / dt, `percepatan t ${t - v.berhenti}`).toBeLessThan(3)
          // titik tengah mobil bergeser sedikit terhadap roda belakangnya; selisih kecil wajar
          if (u > 0.3) expect(Math.cos(L.arah) * dx - Math.sin(L.arah) * dz, `arah t ${t - v.berhenti}`).toBeGreaterThan(Math.cos(0.4) * u * dt)
          laju = u
        }
        x = L.x; z = L.z
      }
    }
    expect(cepat).toBeGreaterThan(4.5)
  })
  it('tepi terminal penuh saat ramai (05.30) dan lengang saat sepi (06.30)', () => {
    const k = susunKendaraan(buatRekaman(KENDALI_AWAL, 16).waktu.tiba), rata = (a: number, b: number) => { let n = 0; for (let t = a; t < b; t += 10) for (const v of k) if (letakKendaraan(v, t, L) && L.diam) n++; return n / ((b - a) / 10) }
    expect(rata(4800, 6000)).toBeGreaterThan(7.5); expect(rata(9000, 9900)).toBeLessThan(3)
  })
  it('maju lalu mundur ke waktu yang sama memberi letak sama', () => {
    const k = susunKendaraan(buatRekaman(KENDALI_AWAL).waktu.tiba)[200]!, a = { ...L }, b = { ...L }
    letakKendaraan(k, k.berhenti - 3, a); letakKendaraan(k, k.pergi + 9, b); letakKendaraan(k, k.berhenti - 3, b); expect(b).toEqual(a)
  })
})
it('lalu lintas latar dan parkir tidak tumpang tindih', () => {
  const lalu = buatLalu()
  expect(lalu.length).toBeGreaterThanOrEqual(6); expect(lalu.length).toBeLessThanOrEqual(12)
  for (let t = 0; t < 120; t += 0.25) expect(hitungTumpang(lalu.flatMap((l) => { letakLalu(l, t, L); return L.larut < 1 ? [{ x: L.x, z: L.z, arah: L.arah, jenis: l.jenis }] : [] })), `t ${t}`).toBe(0)
  expect(hitungTumpang([...PETAK_PARKIR.map((p) => ({ ...p, jenis: 2 })), ...TUNGGU_HALTE.map((p) => ({ ...p, arah: 0 }))])).toBe(0)
})
it('kendaraan layanan apron jauh dari jalur kereta koper dan lampu sorot, dan tidak saling menyentuh', () => {
  const M: Letak = { ...L }, zKereta = Math.max(...RUTE.flatMap((r) => r.titikSudut.map((p) => p[1])))
  for (let t = 0; t < 60; t += 0.25) { letakLayanan(0, t, L); letakLayanan(1, t, M); expect(Math.hypot(L.x - M.x, L.z - M.z)).toBeGreaterThan(8); expect(L.z - zKereta).toBeGreaterThan(6); for (const l of LAMPU_SOROT) expect(Math.hypot(L.x - l.x, L.z - l.z)).toBeGreaterThan(2) }
})
