import { describe, expect, it } from 'vitest'
import { klipPos, titikKoper } from '../../src/adegan/klip'
import type { Pos } from '../../src/adegan/tipe'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'

const POS: Pos[] = ['ringkasan', 'datang', 'checkin', 'jadwal', 'keamanan', 'koper', 'gate']
const rekaman = [1, 2, 16].flatMap((s) => [KENDALI_AWAL, KENDALI_PERBAIKAN].map((k) => buatRekaman(k, s)))

describe('momen pos', () => {
  it('ada di dalam rekaman, dan sama untuk semua kondisi kecuali koper', () => {
    for (const r of rekaman) for (const pos of POS) {
      const k = klipPos(pos, r)
      expect(k.mulai).toBeGreaterThanOrEqual(0); expect(k.selesai).toBeLessThanOrEqual(r.akhir)
      if (pos !== 'koper') expect(k.mulai).toBe(klipPos(pos, rekaman[0]!).mulai)
    }
  })
  it('koper: mulai di tabung, lalu turun ke lantai 1 dalam 10 detik nyata', () => {
    for (const r of rekaman) {
      const k = klipPos('koper', r), p = { x: 0, y: 0, z: 0 }
      expect(k.koper).toBeGreaterThanOrEqual(0)
      expect(titikKoper(r, k.koper, k.mulai + 10, 7, p)).toBe(1)
      expect(titikKoper(r, k.koper, k.selesai, 7, p)).toBe(1); expect(p.y).toBe(0)
    }
  })
})
