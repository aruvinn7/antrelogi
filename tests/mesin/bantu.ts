import { BAWAAN, buatPenumpang, type Parameter } from '../../src/mesin/data'
import { nilaiPagi, type NilaiPagi } from '../../src/mesin/nilai'
import { jalankan } from '../../src/mesin/simulasi'

export const per30 = (perJam: readonly number[]) => perJam.flatMap((n) => [n, n])
export const GELOMBANG = per30([5, 8, 5, 7, 8, 3])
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

/**
 * Orang per jam yang lewat satu jalur keamanan yang antreannya tidak pernah habis: 700 orang tiba sekaligus, diukur dari orang ke-100 sampai ke-500.
 * Cara yang sama dengan percobaan.mjs (T3), jadi 131, 132, dan 165 di tur sama dengan tabel ALIRAN_JENUH.
 */
export function ukurAliran(baki: number, xray: number, ulangan = 20): number {
  let jumlah = 0
  for (let seed = 1; seed <= ulangan; seed++) {
    const p = { ...BAWAAN, seed, jalur: 1, baki, xray }
    const orang = buatPenumpang(p).slice(0, 700).map((o) => ({ ...o, tiba: 0, koper: false }))
    const selesai = jalankan(p, orang).perjalanan.map((o) => o.selesaiAmbil).sort((a, b) => a - b)
    jumlah += (400 * 3600) / (selesai[500] - selesai[100])
  }
  return jumlah / ulangan
}
