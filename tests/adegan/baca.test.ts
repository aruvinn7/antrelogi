import { describe, expect, test } from 'vitest'
import { jumlahAntre, tahapPada, TAHAP, urutanAntre } from '../../src/adegan/baca'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali } from '../../src/mesin/tipe'

let s = 5
const acak = () => (s = (s * 16807) % 2147483647) / 2147483647
const kasus: [string, Kendali][] = [['banyak', KENDALI_AWAL], ['satu', { ...KENDALI_AWAL, antrean: 'satu' }], ['perbaikan', KENDALI_PERBAIKAN]]

describe.each(kasus)('%s', (_, kendali) => {
  test.each([1, 2, 16])('seed %i: sama dengan hitungan paksa pada 500 waktu acak', (seed) => {
    const r = buatRekaman(kendali, seed), w = r.waktu, satu = kendali.antrean === 'satu'
    let beda = 0
    for (let n = 0; n < 500; n++) {
      const t = acak() * r.akhir
      const di = (a: Float32Array, b: Float32Array, i: number) => a[i]! <= t && t < b[i]!
      const c: number[] = [], k: number[] = []
      for (let i = 0; i < r.jumlah; i++) { if (di(w['antre-checkin'], w.checkin, i)) c.push(i); if (di(w['antre-keamanan'], w.baki, i)) k.push(i) }
      if (jumlahAntre(r, 'checkin', t) !== c.length || jumlahAntre(r, 'keamanan', t) !== k.length) beda++
      for (let l = 0; l < 8; l++) if (jumlahAntre(r, l, t) !== c.filter((i) => r.loket[i] === l).length) beda++
      const periksa = (isi: number[], layan: Float32Array, sama: (a: number, b: number) => boolean) => {
        for (const i of isi) {
          const lebih = isi.filter((j) => sama(i, j) && layan[j]! < layan[i]!).length, seri = isi.filter((j) => j !== i && sama(i, j) && layan[j] === layan[i]).length
          const u = urutanAntre(r, i, t)
          if (u < lebih || u > lebih + seri) beda++
        }
      }
      periksa(c, w.checkin, (a, b) => satu || r.loket[a] === r.loket[b])
      periksa(k, w.baki, () => true)
      for (let i = 0; i < r.jumlah; i += 37) {
        const lewat = TAHAP.filter((x) => w[x][i]! <= t)
        if (tahapPada(r, i, t) !== (lewat.at(-1) ?? null)) beda++
      }
    }
    expect(beda).toBe(0)
  })
})
