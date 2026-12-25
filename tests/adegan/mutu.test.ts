import { describe, expect, it } from 'vitest'
import { BATAS_MUAT, PengawasMutu, pilihTangga, puncakTangga, rasioHp, TANGGA, TANGGA_UJI } from '../../src/adegan/mutu'

/** Memutar `detik` dengan jarak frame yang bergantung pada tangga; mengembalikan banyak pergantian. */
const main = (p: PengawasMutu, selang: number | ((tangga: number) => number), detik: number) => {
  let n = 0
  for (let t = 0; t < detik * 1000;) { const s = typeof selang === 'number' ? selang : selang(p.tangga); t += s; if (p.catat(s)) n++ }
  return n
}
/** Mesin yang benar-benar dibatasi piksel: rasio 1 butuh `ms`. */
const piksel = (ms: number) => (t: number) => Math.max(6, ms * (0.16 + 0.84 * TANGGA[t]!.rasio ** 2))

describe('mutu', () => {
  it('kalibrasi memilih tangga menurut waktu, dan rasio di atas 1 hanya untuk kartu grafis yang kuat', () => {
    expect(pilihTangga(3, 2)).toBe(0); expect(pilihTangga(5, 2)).toBe(1); expect(pilihTangga(7, 2)).toBe(2); expect(pilihTangga(9, 2)).toBe(TANGGA_UJI)
    expect(pilihTangga(3, 1)).toBe(TANGGA_UJI); expect(pilihTangga(3, 1.5)).toBe(1)
    expect(pilihTangga(80, 2)).toBe(TANGGA.length - 1)
    for (let m = 1, lalu = 0; m < 90; m++) { const t = pilihTangga(m, 2); expect(t).toBeGreaterThanOrEqual(lalu); lalu = t }
  })
  it('Radeon tetap di rasio 1 dengan model rinci, juga bila diukur saat mesin sibuk', () => {
    for (const ms of [BATAS_MUAT, 13, 17, 24]) { const t = TANGGA[pilihTangga(ms, 2)]!; expect(t).toMatchObject({ rasio: 1, mutu: 'tinggi', turunLod: 0 }) }
  })
  it('kanvas HP mulai tajam walau kalibrasinya lambat, dan boleh naik sampai rasio 2', () => {
    const luas = 390 * 254, maks = rasioHp(luas)
    expect(maks).toBe(2)
    for (const ms of [6, 9, 12, 20, 32]) expect(TANGGA[pilihTangga(ms, maks, luas, 3)]!.rasio).toBeGreaterThanOrEqual(1.5)
    expect(TANGGA[pilihTangga(80, maks, luas, 3)]!.jedaMs).toBeGreaterThan(0)
    expect(TANGGA[puncakTangga(3, maks, luas)]!.rasio).toBe(2)
    const p = new PengawasMutu(1, puncakTangga(3, maks, luas))
    main(p, 16.7, 8); expect(TANGGA[p.tangga]!.rasio).toBe(2)
    // HP mendatar: kanvasnya lebih luas, jadi batasnya lebih rendah
    expect(rasioHp(844 * 390)).toBe(1.5)
  })
  it('layar laptop biasa berpuncak di rasio 1; layar rapat boleh mencoba naik', () => {
    for (const luas of [1920 * 1080, 1366 * 700]) { expect(puncakTangga(1, 2, luas)).toBe(TANGGA_UJI); expect(puncakTangga(1.25, 2, luas)).toBe(TANGGA_UJI) }
    expect(TANGGA[pilihTangga(12, 2, 1920 * 1080, 1)]!.rasio).toBe(1); expect(TANGGA[pilihTangga(12, 2, 683 * 384, 1)]!.rasio).toBe(1)
    expect(puncakTangga(2, 2, 1440 * 900)).toBe(0); expect(puncakTangga(1.5, 2, 1280 * 800)).toBe(1)
  })
  it('model rinci dan relief dilepas paling akhir', () => {
    const rendah = TANGGA.findIndex((t) => t.mutu === 'rendah' || t.turunLod)
    expect(TANGGA.slice(0, rendah).at(-1)!.rasio).toBeLessThan(1)
    for (let i = 1; i < TANGGA.length; i++) expect(TANGGA[i]!.rasio).toBeLessThanOrEqual(TANGGA[i - 1]!.rasio)
  })
  it('lancar tidak mengubah apa pun; lambat karena piksel menurunkan tangga sampai cukup', () => {
    const p = new PengawasMutu(TANGGA_UJI)
    expect(main(p, 16.7, 30)).toBe(0)
    main(p, piksel(24), 20); expect(TANGGA[p.tangga]!.rasio).toBe(0.85)
    main(p, piksel(60), 60); expect(p.tangga).toBe(TANGGA.length - 1)
  })
  it('bila menurunkan mutu tidak menolong, mutunya kembali', () => {
    const p = new PengawasMutu(TANGGA_UJI)
    main(p, 30, 6); expect(p.tangga).toBe(TANGGA_UJI)
    expect(main(p, 30, 14)).toBe(0)
  })
  it('naik lagi sesudah gangguan selesai, tidak melewati puncak, dan tidak naik turun terus', () => {
    const p = new PengawasMutu(TANGGA_UJI)
    main(p, piksel(24), 3); expect(p.tangga).toBe(TANGGA_UJI + 1)
    main(p, piksel(14), 30); expect(p.tangga).toBe(TANGGA_UJI)
    const q = new PengawasMutu(TANGGA_UJI)
    main(q, piksel(23), 60); expect(main(q, piksel(23), 60)).toBe(0)
  })
  it('satu frame tersendat atau jeda tidak menurunkan mutu', () => {
    const p = new PengawasMutu(1)
    for (let i = 0; i < 2000; i++) expect(p.catat(i % 40 ? 16.7 : 120)).toBe(false)
    for (let i = 0; i < 200; i++) { p.catat(40); p.catat(0) }
    expect(p.tangga).toBe(1)
  })
})
