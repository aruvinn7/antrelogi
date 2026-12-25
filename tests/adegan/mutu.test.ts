import { describe, expect, it } from 'vitest'
import { PengawasMutu, pilihTangga, TANGGA } from '../../src/adegan/mutu'

const main = (p: PengawasMutu, selang: number, detik: number) => { let n = 0; for (let t = 0; t < detik * 1000; t += selang) if (p.catat(selang)) n++; return n }
describe('mutu', () => {
  it('kalibrasi memilih tangga menurut median', () => {
    expect(pilihTangga(4, 2)).toBe(0); expect(pilihTangga(4, 1)).toBe(1); expect(pilihTangga(8, 2)).toBe(1)
    expect(pilihTangga(14, 2)).toBe(2); expect(pilihTangga(60, 2)).toBe(TANGGA.length - 1)
    for (let m = 1, lalu = 0; m < 60; m++) { const t = pilihTangga(m, 2); expect(t).toBeGreaterThanOrEqual(lalu); lalu = t }
  })
  it('lancar tidak mengubah apa pun, lambat menurunkan satu demi satu, dan tidak pernah naik', () => {
    const p = new PengawasMutu(1)
    expect(main(p, 16.7, 30)).toBe(0)
    expect(main(p, 30, 2.2)).toBe(1); expect(p.tangga).toBe(2)
    expect(main(p, 8, 60)).toBe(0); expect(p.tangga).toBe(2)
    main(p, 60, 60); expect(p.tangga).toBe(TANGGA.length - 1)
  })
  it('satu frame tersendat atau jeda tidak menurunkan mutu', () => {
    const p = new PengawasMutu(1)
    for (let i = 0; i < 2000; i++) expect(p.catat(i % 40 ? 16.7 : 120)).toBe(false)
    for (let i = 0; i < 200; i++) { p.catat(40); p.catat(0) }
    expect(p.tangga).toBe(1)
  })
})
