import { expect, it } from 'vitest'
import { buatAspal, buatStruktur, LAJUR_LAYANG, Y_LAYANG } from '../../src/adegan/bagian/jalan'
import { denah, Y_LANTAI2 } from '../../src/adegan/denah'
import { sidik } from '../../src/adegan/prosedural/penyusun'

it('jalan layang setinggi lantai 2 dan lajurnya di dalam badan jalan', () => {
  const j = denah.benda('jalan-layang')
  expect(Y_LAYANG).toBeCloseTo(Y_LANTAI2, 6)
  for (const x of Object.values(LAJUR_LAYANG)) { expect(x - 1.25).toBeGreaterThan(j.x0); expect(x + 1.25).toBeLessThan(j.x1) }
})
it('bentuk tetap dan tidak ada angka rusak', () => {
  for (const f of [buatAspal, buatStruktur]) { const g = f(); expect(sidik(g)).toBe(sidik(f())); expect(Array.from(g.attributes.position!.array).every(Number.isFinite)).toBe(true) }
})
it('tidak ada tiang jalan layang di jalan depan', () => {
  const p = buatStruktur().attributes.position!, d = denah.benda('jalan-depan'), l = denah.benda('jalan-layang')
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); if (y > 0.3 && y < 5 && x > l.x0 && x < l.x1 && z > d.z0 && z < d.z1) throw new Error(`${x} ${y} ${z}`) }
})
