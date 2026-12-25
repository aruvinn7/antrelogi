/** Saat yang bisa dipilih pengunjung, detik sejak 04.00. */
export const MOMEN = [
  { t: 3600, nama: 'Mulai ramai' },
  { t: 6600, nama: 'Paling ramai' },
  { t: 10800, nama: 'Mereda' },
  { t: 16200, nama: 'Ramai lagi' },
] as const
/** Momen yang paling dekat dengan jam sekarang. */
export const momenDekat = (t: number) => MOMEN.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))
