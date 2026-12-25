import { describe, expect, it } from 'vitest'
import { denah } from '../../src/adegan/denah'
import { buatPosisi, isiPosisi, KLIP } from '../../src/adegan/posisi'
import { KAPASITAS_TERLAMBAT, orangTerlambat } from '../../src/adegan/tertinggal'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'

const zona = denah.benda('zona-terlambat'), toko = denah.benda('toko')
describe.each([['awal', KENDALI_AWAL], ['perbaikan', KENDALI_PERBAIKAN], ['mudik', { ...KENDALI_AWAL, penumpangPersen: 140 }]] as const)('naik pesawat: %s', (nama, kendali) => {
  const r = buatRekaman(kendali, 16), o = buatPosisi(), telat = orangTerlambat(r)
  it('hampir semua terlihat berjalan sampai pintu gate, dan yang muncul di gedung muncul di balik toko', () => {
    const sampai = new Set<number>(), kenal = new Set<number>(), lalu = new Set<number>()
    let tunggu = 0, naik = 0
    for (let i = 0; i < r.jumlah; i++) if (r.waktu['naik-pesawat'][i]! >= 0) naik++
    for (let t = 0; t < 21600; t += 1) {
      isiPosisi(r, t, o)
      let n = 0
      const kini = new Set<number>()
      for (let k = 0; k < o.jumlah; k++) {
        const i = o.orang[k]!, x = o.x[k]!, z = o.z[k]!
        if (o.larut[k]! > 0.5 && x > 34.5 && z < 1 && z > -5) sampai.add(i)
        if (x > 22 && z < 3.2 && (o.klip[k] === KLIP.duduk || o.klip[k] === KLIP.berdiri || o.klip[k] === KLIP.ponsel) && x < 33.2) n++
        kini.add(i)
        if (kenal.has(i) && !lalu.has(i) && nama !== 'mudik') expect(x < toko.x0 && z < toko.z1, `orang ${i} t ${t} muncul di ${x}, ${z}`).toBe(true)
        kenal.add(i)
      }
      lalu.clear(); for (const i of kini) lalu.add(i)
      tunggu = Math.max(tunggu, n)
    }
    let ada = 0
    for (const i of sampai) if (r.waktu['naik-pesawat'][i]! >= 0) ada++
    expect(ada / naik).toBeGreaterThan(0.98)
    expect(tunggu).toBeLessThanOrEqual(98)
  }, 30_000)
  it('yang terlambat berkumpul di zona-terlambat dan tetap di sana', () => {
    for (const t of [9000, 12000, 21600]) {
      isiPosisi(r, t, o)
      let n = 0
      for (let k = 0; k < o.jumlah; k++) if (o.x[k]! > zona.x0 && o.x[k]! < zona.x1 && o.z[k]! > zona.z0 && o.z[k]! < zona.z1 && r.terlambat[o.orang[k]!]) n++
      const pasti = Math.min(KAPASITAS_TERLAMBAT, telat.filter((x) => x < t - 180).length), paling = Math.min(KAPASITAS_TERLAMBAT, telat.filter((x) => x <= t).length)
      expect(n, `t ${t}`).toBeGreaterThanOrEqual(pasti); expect(n).toBeLessThanOrEqual(paling)
    }
  })
})
