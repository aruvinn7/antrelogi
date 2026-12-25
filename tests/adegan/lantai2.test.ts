import { describe, expect, it } from 'vitest'
import { denah, URUTAN_LOKET } from '../../src/adegan/denah'
import { letakBangku, loketMenyala } from '../../src/adegan/bagian/lantai2'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

describe('lantai 2', () => {
  it('loket menyala sama dengan loketBuka tiap 30 menit, menurut urutan buka', () => {
    for (const jadwal of ['rata', 'gelombang'] as const) {
      const r = buatRekaman({ ...KENDALI_AWAL, jadwal }, 16)
      r.loketBuka.forEach((n, blok) => {
        const nyala = Array.from({ length: 8 }, (_, i) => i + 1).filter((l) => (loketMenyala(r, blok * 1800 + 900) >> (l - 1)) & 1)
        expect(nyala).toEqual([...URUTAN_LOKET.slice(0, n)].sort())
      })
      expect(loketMenyala(r, 1e9)).toBe(loketMenyala(r, (r.loketBuka.length - 0.5) * 1800))
    }
  })
  it('48 bangku berisi tiga = 144 kursi berjarak, semuanya di dalam blok kursi denah', () => {
    const b = letakBangku(), blok = denah.semuaBenda.filter((q) => /^kursi\d/.test(q.id))
    expect(b.length * 3).toBe(144)
    for (const q of b) expect(blok.some((k) => q.x > k.x0 && q.x < k.x1 && q.z - 0.825 > k.z0 - 0.01 && q.z + 0.825 < k.z1 + 0.01)).toBe(true)
  })
})
