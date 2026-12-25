import { expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { buatGarbarata, buatMuka, buatPerabot } from '../../src/adegan/bagian/apron'
import { buatAspal, buatStruktur } from '../../src/adegan/bagian/jalan'
import { buatGedung } from '../../src/adegan/bagian/sekitar'
import { sidik } from '../../src/adegan/prosedural/penyusun'
import { dataDaun, dataRinci } from '../../src/adegan/prosedural/lukis-luar'
import { buatTanah } from '../../src/adegan/prosedural/terrain'
import { buatPohon, buatRumpun, rimbun } from '../../src/adegan/prosedural/tumbuhan'

it('jenis permukaan sama di tiga verteks tiap segitiga, jadi varying-nya tidak perlu flat', () => {
  const g = buatGarbarata(), semua: BufferGeometry[] = [buatAspal(), buatStruktur(), buatMuka(), buatPerabot(), g.tetap, g.ikut, buatGedung(true), buatGedung(false), buatTanah(4)]
  for (const x of semua) {
    const d = x.attributes.aData!, i = x.index!
    for (let t = 0; t < i.count; t += 3) { const a = d.getY(i.getX(t)); if (!Number.isInteger(a) || d.getY(i.getX(t + 1)) !== a || d.getY(i.getX(t + 2)) !== a) throw new Error(`${x.name} segitiga ${t / 3}`) }
  }
})
it('tekstur prosedural tetap untuk seed sama, rata-rata tengah, dan berkontras', () => {
  const a = dataRinci(256); expect(a).toEqual(dataRinci(256))
  for (let s = 0; s < 4; s++) { let j = 0, k = 0; for (let i = s; i < a.length; i += 4) { j += a[i]!; k += (a[i]! - 127.5) ** 2 } expect(j / 65536).toBeGreaterThan(120); expect(j / 65536).toBeLessThan(136); expect(Math.sqrt(k / 65536)).toBeGreaterThan(5) }
  expect(dataDaun(128)).toEqual(dataDaun(128))
})
it('helai daun menambah segitiga tanpa angka rusak', () => {
  const p = buatPohon(2), q = rimbun(p, 100, 0.15, 1)
  expect(q.index!.count).toBe(p.index!.count + 600); expect(sidik(q)).toBe(sidik(rimbun(p, 100, 0.15, 1)))
  for (const g of [q, buatRumpun()]) expect(Array.from(g.attributes.position!.array).every(Number.isFinite)).toBe(true)
})
