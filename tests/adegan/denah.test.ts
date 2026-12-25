import { describe, expect, it } from 'vitest'
import { denah, TAPAK, URUTAN_JALUR, URUTAN_LOKET } from '../../src/adegan/denah'

describe('denah', () => {
  it('jumlah tempat sesuai kontrak', () => {
    expect([denah.loket.length, denah.jalurKeamanan.length, denah.kereta.length]).toEqual([8, 4, 5])
    expect([...URUTAN_LOKET].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect([...URUTAN_JALUR].sort()).toEqual([1, 2, 3, 4])
  })
  it('benda dalam gedung berada di dalam tapak', () => {
    for (const b of denah.semuaBenda) if (b.l !== 'T') {
      expect(b.x0, b.id).toBeGreaterThanOrEqual(-TAPAK.x); expect(b.x1, b.id).toBeLessThanOrEqual(TAPAK.x)
      expect(b.z0, b.id).toBeGreaterThanOrEqual(-TAPAK.z); expect(b.z1, b.id).toBeLessThanOrEqual(TAPAK.z)
    }
  })
  it('ujung jalan tepat dan jaraknya dijepit', () => {
    const k = { x: 0, z: 0, arah: 0 }
    for (const j of denah.semuaJalan) {
      const a = j.titikSudut[0]!, b = j.titikSudut.at(-1)!
      j.titik(-5, k); expect([k.x, k.z]).toEqual([a[0], a[1]])
      j.titik(j.panjang + 5, k); expect(k.x).toBeCloseTo(b[0], 6); expect(k.z).toBeCloseTo(b[1], 6)
    }
  })
})
