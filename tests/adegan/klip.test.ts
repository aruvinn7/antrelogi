import { describe, expect, it } from 'vitest'
import { ikutiKoper, klipPos, titikKoper } from '../../src/adegan/klip'
import { cacah } from '../../src/adegan/baca'
import { perjalananRekaman, RUTE } from '../../src/adegan/bagian/apron'
import { jadwalKoper } from '../../src/adegan/gerak-koper'
import { koperTertinggal, orangTerlambat } from '../../src/adegan/tertinggal'
import type { Pos } from '../../src/adegan/tipe'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Rekaman } from '../../src/mesin/tipe'

const POS: Pos[] = ['ringkasan', 'datang', 'checkin', 'jadwal', 'keamanan', 'koper', 'gate']
const rekaman = [1, 2, 16].flatMap((s) => [KENDALI_AWAL, KENDALI_PERBAIKAN].map((k) => buatRekaman(k, s)))

describe('momen pos', () => {
  it('ada di dalam rekaman, dan sama untuk semua kondisi', () => {
    for (const r of rekaman) for (const pos of POS) {
      const k = klipPos(pos, r)
      expect(k.mulai).toBeGreaterThanOrEqual(0); expect(k.selesai).toBeLessThanOrEqual(Math.max(21600, r.akhir))
      expect(k.mulai).toBe(klipPos(pos, rekaman[0]!).mulai)
    }
  })
  it('koper kuning: di lantai 1 dalam 10 detik, lalu diikuti sampai masuk pesawat', () => {
    // Pagi yang ditampilkan adegan, untuk semua sakelar pos 5
    for (const r of [buatRekaman(KENDALI_AWAL, 16), buatRekaman(KENDALI_AWAL, 16, { ban: 2 }), buatRekaman({ ...KENDALI_AWAL, jadwal: 'gelombang' }, 16), buatRekaman(KENDALI_PERBAIKAN, 16)]) {
      jadwalKoper(r).luar = perjalananRekaman(r).map((k) => ({ ...k, rute: RUTE[k.gate]! }))
      const k = klipPos('koper', r), p = { x: 0, y: 0, z: 0 }
      expect(k.koper).toBeGreaterThanOrEqual(0); expect(k.selesai - k.mulai).toBeLessThan(700)
      expect(titikKoper(r, k.koper, k.mulai + 10, 7, p)).toBe(1)
      expect(titikKoper(r, k.koper, k.selesai, 7, p)).toBe(1); expect(p.y).toBe(0)
      expect(ikutiKoper(r, k.mulai - 1, 7, p)).toBe(false)
      const j = jadwalKoper(r), q = j.nomor[k.koper]!, isi = [...j.urut.keys()].filter((m) => j.berangkat[m] === j.berangkat[q] && r.penerbangan[j.urut[m]!]! % 4 === r.penerbangan[k.koper]! % 4).map((m) => j.tempat[m]!)
      expect(Math.floor(j.tempat[q]! / 5) % 2, 'baris depan').toBe(1); expect(new Set(isi).size).toBe(isi.length); expect(Math.max(...isi)).toBeLessThan(40)
      let jauh = 0, akhir = k.selesai
      for (let t = k.mulai; t < k.selesai + 200 && ikutiKoper(r, t, 7, p); t++) { jauh = p.x; akhir = t }
      expect(jauh).toBeGreaterThan(55); expect(akhir - k.selesai).toBeLessThan(150)
    }
  })
  it('pos 5 dan 6: sebelum dan sesudah langsung terlihat berbeda', () => {
    const [a, b] = [KENDALI_AWAL, { ...KENDALI_AWAL, jadwal: 'gelombang' as const }].map((k) => buatRekaman(k, 16)) as [Rekaman, Rekaman]
    const k = klipPos('koper', a).mulai, g = klipPos('gate', a).mulai
    expect(cacah(koperTertinggal(a), k)).toBeGreaterThan(3 * cacah(koperTertinggal(b), k))
    expect(cacah(orangTerlambat(a), g)).toBe(orangTerlambat(a).length)
    expect(orangTerlambat(a).length).toBeGreaterThan(2 * orangTerlambat(b).length)
  })
})
