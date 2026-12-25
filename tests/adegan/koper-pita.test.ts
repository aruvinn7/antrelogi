import { expect, test } from 'vitest'
import { susunanUntuk } from '../../src/adegan/bagian/pembatas'
import { buatPosisi, garisAntre, isiPosisi, KLIP } from '../../src/adegan/posisi'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'

/**
 * Koper berdiri di sisi -z badan: pusat (-0,05, -0,44); setengah kotaknya 0,114 x 0,238 (bagasi) atau x 0,183 (kabin), menurut public/model/koper-*.glb.
 * Tingginya 0,76 m, di bawah pita (0,865 m), jadi yang dapat tersentuh adalah tiangnya (jari-jari 0,033 m).
 */
test.each([
  ['banyak', KENDALI_AWAL], ['satu', { ...KENDALI_AWAL, antrean: 'satu' as const }], ['perbaikan', KENDALI_PERBAIKAN], ['1 jalur (keamanan rapat)', { ...KENDALI_AWAL, jalur: 1 }],
])('koper dan badan di antrean tidak menyentuh tiang pembatas: %s', { timeout: 60_000 }, (_, kendali) => {
  const r = buatRekaman(kendali, 16), s = susunanUntuk(garisAntre(r)), o = buatPosisi(), w = r.waktu
  let orang = 0, koper = 0, badan = 0, contoh = ''
  for (let t = 3000; t < 20000; t += 97) {
    isiPosisi(r, t, o)
    for (let a = 0; a < o.jumlah; a++) {
      const i = o.orang[a]!, checkin = t >= w['antre-checkin'][i]! && t < w.checkin[i]! && o.bawaKoper[a] === 1, aman = t >= w['antre-keamanan'][i]! && t < w.baki[i]!
      if (o.larut[a]! < 0.5 || !(checkin || aman) || o.klip[a] === KLIP.jalan || o.klip[a] === KLIP.jalanKoper) continue
      const tiang = checkin ? s.checkin.tiang : s.keamanan.tiang, c = Math.cos(o.arah[a]!), n = Math.sin(o.arah[a]!), lebar = checkin ? 0.238 : 0.183
      orang++
      for (let q = 0; q < tiang.length; q += 2) {
        const dx = tiang[q]! - o.x[a]!, dz = tiang[q + 1]! - o.z[a]!
        if (Math.abs(dx) + Math.abs(dz) > 2) continue
        const x = dx * c - dz * n, z = dx * n + dz * c
        if (Math.hypot(Math.max(0, Math.abs(x + 0.05) - 0.114), Math.max(0, Math.abs(z + 0.44) - lebar)) < 0.033) { koper++; contoh ||= `orang ${i} t ${t} (${o.x[a]!.toFixed(2)}, ${o.z[a]!.toFixed(2)})` }
        if (Math.hypot(Math.max(0, Math.abs(x) - 0.13), Math.max(0, Math.abs(z) - 0.25)) < 0.033) badan++
      }
    }
  }
  expect(orang).toBeGreaterThan(1000)
  expect(koper / orang, contoh).toBeLessThan(0.002)
  expect(badan / orang).toBeLessThan(0.002)
})
