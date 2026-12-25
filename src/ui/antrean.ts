import type { Rekaman } from '../mesin/tipe'

/** Hitungan antrean dari rekaman, dipakai bersama titik di adegan 3D dan denah 2D supaya angkanya sama. */
export interface Tunggu { masuk: Float64Array; lama: Float64Array }
/** Lama antre tiap orang, diurutkan menurut saat masuk antrean. */
export function susunTunggu(r: Rekaman, dari: 'antre-checkin' | 'antre-keamanan', sampai: 'checkin' | 'baki'): Tunggu {
  const a = r.waktu[dari], b = r.waktu[sampai], i = Array.from({ length: r.jumlah }, (_, k) => k).filter((k) => a[k]! >= 0 && b[k]! >= 0).sort((x, y) => a[x]! - a[y]!)
  return { masuk: Float64Array.from(i, (k) => a[k]!), lama: Float64Array.from(i, (k) => b[k]! - a[k]!) }
}
/** Menit antre: rata-rata lima orang terakhir yang masuk antrean dalam 10 menit terakhir; 0 bila tidak ada. */
export function menitAntre(q: Tunggu, t: number): number {
  let lo = 0, hi = q.masuk.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (q.masuk[m]! <= t) lo = m + 1; else hi = m }
  let n = 0, s = 0
  for (let k = lo - 1; k >= 0 && n < 5 && q.masuk[k]! > t - 600; k--) { s += q.lama[k]!; n++ }
  return n ? s / n / 60 : 0
}
/** Orang yang sudah sampai di ruang tunggu setelah gate-nya ditutup. */
export function jumlahTerlambat(r: Rekaman, t: number): number {
  let n = 0
  for (let i = 0; i < r.jumlah; i++) if (r.terlambat[i] && r.waktu.tunggu[i]! <= t) n++
  return n
}
