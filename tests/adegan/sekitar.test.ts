import { describe, expect, it } from 'vitest'
import { buatGedung, semak, TAPAK_KOSONG } from '../../src/adegan/bagian/sekitar'
import { denah } from '../../src/adegan/denah'
import { BATAS } from '../../src/adegan/peta'
import { simplex } from '../../src/adegan/prosedural/kebisingan'
import { sidik } from '../../src/adegan/prosedural/penyusun'
import { sebar } from '../../src/adegan/prosedural/sebaran'
import { buatTanah } from '../../src/adegan/prosedural/tanah'
import { ALAS, jarakBangunan, tinggiTanah, TINGGI_MAKS, TROTOAR, Y_TANAH } from '../../src/adegan/prosedural/terrain'

describe('sekitar', () => {
  it('seed sama menghasilkan bentuk sama', () => {
    expect(sidik(buatGedung(true))).toBe(sidik(buatGedung(true)))
    expect(sidik(buatTanah(4))).toBe(sidik(buatTanah(4)))
    expect(semak()).toEqual(semak())
    expect(simplex(7)(1.3, 2.1)).toBe(simplex(7)(1.3, 2.1)); expect(simplex(7)(1.3, 2.1)).not.toBe(simplex(8)(1.3, 2.1))
  })
  it('Poisson: tidak ada dua lingkaran terlalu dekat, dan penolakan dipatuhi', () => {
    const s = sebar({ x0: 0, x1: 40, z0: 0, z1: 40, rMin: 0.5, rMaks: 1.5, maks: 200, seed: 3, boleh: (x) => x > 10 })
    expect(s.length).toBeGreaterThan(60)
    s.forEach((a, i) => { expect(a.x).toBeGreaterThan(10); for (const b of s.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(1.25 * (a.r + b.r)) })
  })
  it('tanah rata di dekat bangunan, berbukit landai di taman', () => {
    let maks = 0
    for (let x = ALAS.x0 + 1; x < ALAS.x1; x += 1.5) for (let z = -59; z < 60; z += 1.5) {
      const y = tinggiTanah(x, z); maks = Math.max(maks, y)
      expect(y).toBeLessThanOrEqual(Y_TANAH + TINGGI_MAKS)
      if (jarakBangunan(x, z) < 1.2) expect(y).toBe(Y_TANAH)
    }
    expect(maks).toBeGreaterThan(0.4)
  })
  it('gedung tidak keluar dari kotak denah lebih dari 0,35 m', () => {
    const p = buatGedung(true).attributes.position!, kotak = [denah.benda('menara')]
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (!kotak.some((b) => x > b.x0 - 0.35 && x < b.x1 + 0.35 && z > b.z0 - 0.35 && z < b.z1 + 0.35 && p.getY(i) <= b.h + 0.1)) throw new Error(`${x} ${p.getY(i)} ${z}`) }
  })
  it('tidak ada pohon atau semak di muka lantai 1 yang terbuka', () => {
    const k = TAPAK_KOSONG; for (const p of [...denah.pohon, ...semak()]) expect(p.x > k.x0 && p.x < k.x1 && p.z > k.z0 && p.z < k.z1, `${p.x} ${p.z}`).toBe(false)
  })
  it('tapak di dalam batas peta bayangan', () => { const [x0, x1, z0, z1] = BATAS.T; expect(x0).toBeLessThanOrEqual(ALAS.x0); expect(x1).toBeGreaterThanOrEqual(ALAS.x1); expect(z0).toBeLessThanOrEqual(ALAS.z0); expect(z1).toBeGreaterThanOrEqual(ALAS.z1) })
  it('batang pohon tidak berdiri di trotoar', () => {
    for (const p of denah.pohon) for (const t of TROTOAR) expect(p.x > t.x0 && p.x < t.x1 && p.z > t.z0 && p.z < t.z1, `${p.x} ${p.z}`).toBe(false)
  })
})
