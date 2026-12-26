import type { Kendali } from './tipe'

/** Jumlah blok 30 menit dari 04.00 sampai 10.00. */
export const JUMLAH_BLOK = 12
export const DETIK_BLOK = 1800

/**
 * Loket buka per jam (04.00 sampai 09.00) yang mengikuti gelombang kedatangan, untuk tiap rata-rata loket.
 * Disusun dengan pencarian lokal pada hari latihan (seed 101-106), terpisah dari hari uji (seed 1-40), supaya yang terlambat paling sedikit:
 * docs/percobaan/mesin/jadwal.mjs. Jam petugasnya sama persis dengan jadwal rata.
 */
export const JADWAL_GELOMBANG: Readonly<Record<number, readonly number[]>> = {
  4: [3, 7, 3, 4, 5, 2],
  5: [3, 8, 4, 5, 8, 2],
  6: [5, 8, 5, 7, 8, 3],
  7: [8, 8, 5, 7, 8, 6],
  8: [8, 8, 8, 8, 8, 8],
}

/** Jadwal susunan pengunjung: 6 isian, 1 sampai 8. */
function periksaLoketJam(loketJam: readonly number[] | undefined): readonly number[] {
  if (!Array.isArray(loketJam) || loketJam.length !== JUMLAH_BLOK / 2) throw new RangeError(`loketJam harus berisi ${JUMLAH_BLOK / 2} angka`)
  for (const n of loketJam) if (!Number.isInteger(n) || n < 1 || n > 8) throw new RangeError(`loketJam harus bilangan bulat 1 sampai 8, bukan ${n}`)
  return loketJam
}

/** Loket buka tiap 30 menit menurut kendali. */
export function loketPerBlok({ loket, jadwal, loketJam }: Pick<Kendali, 'loket' | 'jadwal' | 'loketJam'>): number[] {
  if (jadwal === 'sendiri') return periksaLoketJam(loketJam).flatMap((n) => [n, n])
  const perJam = JADWAL_GELOMBANG[loket]
  if (!perJam) throw new RangeError(`loket harus bilangan bulat 4 sampai 8, bukan ${loket}`)
  return jadwal === 'rata' ? Array<number>(JUMLAH_BLOK).fill(loket) : perJam.flatMap((n) => [n, n])
}

export const jamPetugas = (loketBuka: readonly number[]): number => loketBuka.reduce((a, b) => a + b, 0) / 2
