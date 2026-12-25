/**
 * Pembangkit bilangan acak ber-seed.
 * Hanya + - x ÷, floor, dan sqrt (tanpa sin, exp, log) supaya hasilnya sama di semua peramban.
 */
export type Acak = () => number

/** Mulberry32: bilangan seragam di [0, 1). */
export function acak(seed: number): Acak {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Normal baku dari jumlah 12 bilangan seragam; cukup sampai sekitar ±3 simpangan. */
export function normal(r: Acak): number {
  let jumlah = -6
  for (let i = 0; i < 12; i++) jumlah += r()
  return jumlah
}

/** Sebaran miring kanan (Cornish-Fisher), dijepit ke [min, maks]. */
export function miring(r: Acak, rata: number, simpangan: number, kemiringan: number, min: number, maks: number): number {
  const z = normal(r)
  return Math.min(maks, Math.max(min, rata + simpangan * (z + (kemiringan / 6) * (z * z - 1))))
}
