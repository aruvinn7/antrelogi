import { describe, expect, test } from 'vitest'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'
import { buatRekaman } from '../../src/mesin/rekaman'
import { buatPosisi, isiPosisi, KLIP } from '../../src/adegan/posisi'
import { isiOrangTiba, isiPetugasTiba, PUTARAN } from '../../src/adegan/gerak-tiba'
import type { PosisiOrang } from '../../src/adegan/posisi'

/** Kewajaran gerak orang; batasnya dari docs/gerak-orang.md. */
const DT = 0.1, SUDUT = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))
const persen = (a: number[], u: number) => a.sort((x, y) => x - y)[Math.floor(u * (a.length - 1))]!
const JALAN = new Set<number>([KLIP.jalan, KLIP.jalanKoper]), DUDUK = new Set<number>([KLIP.duduk, KLIP.dudukPonsel, KLIP.dudukTurun])
const nama = (k: number) => Object.entries(KLIP).find((e) => e[1] === k)?.[0] ?? k

function ukur(isi: (t: number, o: PosisiOrang) => void, jendela: readonly number[], lama: number) {
  const h = { ajek: [] as number[], maju: [] as number[], majuLangkah: [] as number[], dekat: 0, dekatSampel: 0, selip: [] as number[], salah: [] as string[] }
  const o = buatPosisi()
  for (const t0 of jendela) {
    let lalu = new Map<number, number[]>()
    for (let q = 0; q <= lama / DT; q++) {
      const t = t0 + q * DT, kini = new Map<number, number[]>()
      isi(t, o)
      for (let a = 0; a < o.jumlah; a++) {
        if (o.larut[a]! < 0.5) continue
        const i = o.orang[a]!, x = o.x[a]!, z = o.z[a]!, arah = o.arah[a]!, klip = o.klip[a]!, fase = o.fase[a]!, langkah = o.langkah[a]!, l = lalu.get(i)
        let v = NaN // laju baru diketahui sesudah dua gambar
        if (l) {
          v = Math.hypot(x - l[0]!, z - l[1]!) / DT
          const a1 = Math.abs(v - l[3]!) / DT, catat = (apa: string, n: number) => h.salah.push(`${apa} ${n.toFixed(2)}: orang ${i} t ${t.toFixed(1)} ${nama(klip)} (${x.toFixed(1)}, ${z.toFixed(1)})`)
          if (v > 3) catat('lompat', v)
          if (a1 > 3) catat('percepatan', a1)
          if (SUDUT(arah - l[2]!) / DT > 3.5) catat('putar', SUDUT(arah - l[2]!) / DT)
          if (v > 0.2 && klip !== KLIP.dudukTurun && SUDUT(Math.atan2(-(z - l[1]!), x - l[0]!) - arah) > 0.6) catat('menyamping', v)
          if (v > 0.02) {
            if (klip === KLIP.maju) { h.maju.push(v); h.majuLangkah.push(langkah) } else if (JALAN.has(klip) && a1 < 0.2) h.ajek.push(v)
          }
          // telapak menapak: putaran klip jalan sebanding dengan jarak
          if (JALAN.has(klip) && l[4] === klip && v > 0.8 && a1 < 0.2 && langkah > 0.99) h.selip.push(Math.abs(((fase - l[5]! + 1.5) % 1) - 0.5 - (v * DT) / 1.4))
        }
        kini.set(i, [x, z, arah, v, klip, fase])
      }
      if (q % 5 === 0) for (let a = 0; a < o.jumlah; a++) if (o.larut[a]! >= 0.5) for (let b = a + 1; b < o.jumlah; b++) if (o.larut[b]! >= 0.5) {
        const d = Math.hypot(o.x[a]! - o.x[b]!, o.z[a]! - o.z[b]!)
        h.dekatSampel++
        if (d < 0.3) h.salah.push(`tembus ${d.toFixed(2)}: ${o.orang[a]}-${o.orang[b]} t ${t.toFixed(1)}`)
        else if (d < 0.45 && !(DUDUK.has(o.klip[a]!) && DUDUK.has(o.klip[b]!))) h.dekat++
      }
      lalu = kini
    }
  }
  return h
}

describe.each([['awal', KENDALI_AWAL], ['perbaikan', KENDALI_PERBAIKAN], ['satu antrean', { ...KENDALI_AWAL, antrean: 'satu' as const }]])('gerak penumpang: %s', { timeout: 60_000 }, (_, kendali) => {
  const r = buatRekaman(kendali, 16), h = ukur((t, o) => isiPosisi(r, t, o), [5400, 6600, 7200, 18855, 20500], 40)
  test('tidak menembus, melompat, menyentak, atau menyamping', () => {
    expect(h.salah.slice(0, 8)).toEqual([])
    expect(h.dekat).toBeLessThanOrEqual(3)
  })
  test('laju berjalan dan maju di antrean seperti orang', () => {
    console.log([0.05, 0.5, 0.95].map((u) => persen(h.ajek, u).toFixed(2)).join(' '), '| maju', persen(h.maju, 0.5).toFixed(2), '| langkah maju', [0, 0.5, 1].map((u) => persen(h.majuLangkah, u).toFixed(2)).join(' '), '| dekat', h.dekat, '| selip fase', persen(h.selip, 0.99).toFixed(4), persen(h.selip, 1).toFixed(4))
    expect(persen(h.ajek, 0.05)).toBeGreaterThan(0.8)
    expect(persen(h.ajek, 0.95)).toBeLessThan(1.6)
    expect(persen(h.maju, 0.5)).toBeGreaterThan(0.35)
    expect(persen(h.maju, 0.5)).toBeLessThan(0.9)
    expect(persen(h.selip, 0.99)).toBeLessThan(0.005)
  })
})

test('gerak penumpang yang tiba dan petugas di lantai 1', { timeout: 60_000 }, () => {
  const h = ukur((t, o) => { isiOrangTiba(t, o, 0); o.jumlah = isiPetugasTiba(t, o, o.jumlah) }, [5000], PUTARAN)
  expect(h.salah.slice(0, 8)).toEqual([])
  expect(h.dekat).toBe(0)
  expect(persen(h.ajek, 0.05)).toBeGreaterThan(0.75) // petugas ronda berjalan santai
  expect(persen(h.ajek, 0.95)).toBeLessThan(1.6)
  expect(persen(h.selip, 0.99)).toBeLessThan(0.005)
})
