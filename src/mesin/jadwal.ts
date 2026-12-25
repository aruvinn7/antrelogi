import type { Kendali } from './tipe'

/** Jumlah blok 30 menit dari 04.00 sampai 10.00. */
export const JUMLAH_BLOK = 12
export const DETIK_BLOK = 1800

/**
 * Loket buka per jam (04.00 sampai 09.00) yang mengikuti gelombang kedatangan, untuk tiap rata-rata loket.
 * Disusun dengan pencarian lokal pada hari latihan (seed 101-106), terpisah dari hari uji (seed 1-40):
 * docs/percobaan/mesin/jadwal.mjs. Jam petugasnya sama persis dengan jadwal rata.
 */
export const JADWAL_GELOMBANG: Readonly<Record<number, readonly number[]>> = {
  4: [3, 8, 5, 2, 3, 3],
  5: [3, 8, 5, 6, 6, 2],
  6: [6, 8, 4, 8, 8, 2],
  7: [8, 8, 7, 8, 8, 3],
  8: [8, 8, 8, 8, 8, 8],
}

/** Loket buka tiap 30 menit menurut kendali. */
export function loketPerBlok({ loket, jadwal }: Pick<Kendali, 'loket' | 'jadwal'>): number[] {
  const perJam = JADWAL_GELOMBANG[loket]
  if (!perJam) throw new RangeError(`loket harus bilangan bulat 4 sampai 8, bukan ${loket}`)
  return jadwal === 'rata' ? Array<number>(JUMLAH_BLOK).fill(loket) : perJam.flatMap((n) => [n, n])
}

export const jamPetugas = (loketBuka: readonly number[]): number => loketBuka.reduce((a, b) => a + b, 0) / 2
