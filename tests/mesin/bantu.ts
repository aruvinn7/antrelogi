import { BAWAAN, buatPenumpang, type Parameter } from '../../src/mesin/data'
import { nilaiPagi, type NilaiPagi } from '../../src/mesin/nilai'
import { jalankan } from '../../src/mesin/simulasi'

export const per30 = (perJam: readonly number[]) => perJam.flatMap((n) => [n, n])
export const GELOMBANG = per30([6, 8, 4, 8, 8, 2])
export const RATA = (n: number) => Array<number>(12).fill(n)
export const SEED_UJI = Array.from({ length: 40 }, (_, i) => i + 1)

export const pagiUji = (ubah: Partial<Parameter>): NilaiPagi[] =>
  SEED_UJI.map((seed) => {
    const p = { ...BAWAAN, ...ubah, seed }
    return nilaiPagi(p, jalankan(p, buatPenumpang(p)))
  })

/** Rata-rata, terkecil, dan terbesar dengan pembulatan yang sama seperti percobaan.mjs lalu tulis-temuan.mjs. */
export function rentang(pagi: NilaiPagi[], kunci: keyof NilaiPagi, desimal: number) {
  const v = pagi.map((x) => x[kunci]).sort((a, b) => a - b)
  const bulat = (x: number) => +(+x.toFixed(2)).toFixed(desimal)
  return { rata: bulat(v.reduce((a, b) => a + b, 0) / v.length), min: bulat(v[0]), maks: bulat(v[v.length - 1]) }
}
