import { expect, it } from 'vitest'
import { buatPosisi, isiPosisi } from '../../src/adegan/posisi'
import { MOMEN } from '../../src/konten/momen'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

it('dalam waktu nyata orang berjalan santai: tidak berlari dan tidak melompat', () => {
  const r = buatRekaman(KENDALI_AWAL), o = buatPosisi(), laju: number[] = []
  for (const m of MOMEN) {
    let lama = new Map<number, [number, number, number]>()
    for (let t = m.t; t < m.t + 30; t += 0.25) {
      isiPosisi(r, t, o)
      const kini = new Map<number, [number, number, number]>()
      for (let k = 0; k < o.jumlah; k++) {
        if (o.larut[k]! < 0.5) continue
        const i = o.orang[k]!, p = lama.get(i)
        kini.set(i, [o.x[k]!, o.z[k]!, o.lantai[k]!])
        if (p && p[2] === o.lantai[k]) { const v = Math.hypot(o.x[k]! - p[0], o.z[k]! - p[1]) / 0.25; if (v > 0.05) laju.push(v) }
      }
      lama = kini
    }
  }
  laju.sort((a, b) => a - b)
  const q = (p: number) => laju[Math.floor((laju.length - 1) * p)]!
  if (process.env.LIHAT) console.log(laju.length, q(0.1), q(0.5), q(0.9), q(0.99), q(1))
  expect(q(0.5)).toBeGreaterThan(0.4); expect(q(0.5)).toBeLessThan(1.4)
  expect(q(0.99)).toBeLessThan(2.2)
})

it('orang tidak berjalan menembus orang lain: rata-rata kurang dari satu pasang bersentuhan tiap lima saat', () => {
  for (const antrean of ['banyak', 'satu'] as const) {
    const r = buatRekaman({ ...KENDALI_AWAL, antrean }, 16), o = buatPosisi()
    let pasang = 0, saat = 0
    for (let t = 3000; t < 12000; t += 5, saat++) {
      isiPosisi(r, t, o)
      for (let a = 0; a < o.jumlah; a++) for (let b = 0; b < a; b++) if (Math.abs(o.x[a]! - o.x[b]!) < 0.35 && Math.hypot(o.x[a]! - o.x[b]!, o.z[a]! - o.z[b]!) < 0.35) pasang++
    }
    expect(pasang / saat, antrean).toBeLessThan(0.2)
  }
})
