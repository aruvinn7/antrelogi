/** Saat yang bisa dipilih pengunjung, detik sejak 04.00. */
export const MOMEN = [
  { t: 3600, nama: 'Mulai ramai' },
  { t: 6600, nama: 'Paling ramai' },
  { t: 10800, nama: 'Mereda' },
  { t: 16200, nama: 'Ramai lagi' },
] as const
/** Pos kedatangan: saat paling ramai, dan saat laju datangnya sekitar rata-rata (diperiksa tests/konten). */
export const SAAT_DATANG = { puncak: 5400, biasa: 2100 } as const
