import { describe, expect, it } from 'vitest'
import { denah, URUTAN_LOKET } from '../../src/adegan/denah'
import { letakBangku, loketMenyala, NAMA_CHECKIN } from '../../src/adegan/bagian/lantai2'
import { naskah } from '../../src/keadaan'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

describe('lantai 2', () => {
  it('papan check-in memakai nama yang sama dengan naskah', () => { expect(NAMA_CHECKIN).toBe(naskah.pos.checkin.nama) })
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
  it('30 bangku berisi tiga = 90 kursi berjarak, semuanya di dalam blok kursi denah', () => {
    const b = letakBangku(), blok = denah.semuaBenda.filter((q) => /^kursi\d/.test(q.id))
    expect(b.length * 3).toBe(90)
    for (const q of b) expect(blok.some((k) => q.x > k.x0 && q.x < k.x1 && q.z - 0.825 > k.z0 - 0.01 && q.z + 0.825 < k.z1 + 0.01)).toBe(true)
  })
})
