import { cacah, jumlahAntre } from '../adegan/baca'
import { koperTertinggal, orangDitolak, orangTerlambat } from '../adegan/tertinggal'
import type { Rekaman } from '../mesin/tipe'

/** Hitungan antrean dari rekaman, dipakai bersama titik di adegan 3D dan grafik supaya angkanya sama. */
export interface Tunggu { masuk: Float64Array; lama: Float64Array }
/** Lama antre tiap orang, diurutkan menurut saat masuk antrean. */
export function susunTunggu(r: Rekaman, dari: 'antre-checkin' | 'antre-keamanan', sampai: 'checkin' | 'baki'): Tunggu {
  const a = r.waktu[dari], b = r.waktu[sampai], i = Array.from({ length: r.jumlah }, (_, k) => k).filter((k) => a[k]! >= 0 && b[k]! >= 0).sort((x, y) => a[x]! - a[y]!)
  return { masuk: Float64Array.from(i, (k) => a[k]!), lama: Float64Array.from(i, (k) => b[k]! - a[k]!) }
}
/** Menit: paling lama menunggu sampai saat ini di antara orang yang sedang mengantre, sama dengan warna bajunya; 0 bila antreannya kosong. */
export function tungguTerlama(q: Tunggu, t: number): number {
  let m = 0
  for (let k = cacah(q.masuk, t) - 1; k >= 0; k--) if (q.masuk[k]! + q.lama[k]! > t) m = Math.max(m, t - q.masuk[k]!)
  return m / 60
}
/** Orang yang sedang mengantre pada tiap menit sepanjang pagi. */
export interface SeriAntrean { checkin: Uint16Array; keamanan: Uint16Array; puncak: number }
export function seriAntrean(r: Rekaman): SeriAntrean {
  const n = Math.ceil(Math.max(21600, r.akhir) / 60) + 2
  const isi = (tempat: 'checkin' | 'keamanan') => Uint16Array.from({ length: n }, (_, m) => jumlahAntre(r, tempat, m * 60))
  const checkin = isi('checkin'), keamanan = isi('keamanan')
  return { checkin, keamanan, puncak: Math.max(...checkin, ...keamanan) }
}
/** Orang yang sudah sampai di ruang tunggu setelah gate-nya ditutup. */
/** Orang yang sudah ditolak di loket sampai detik t. */
export const jumlahDitolak = (r: Rekaman, t: number) => cacah(orangDitolak(r), t)
export const jumlahTerlambat = (r: Rekaman, t: number) => cacah(orangTerlambat(r), t)
/** Koper yang sudah ditinggal keretanya. */
export const jumlahKoperTertinggal = (r: Rekaman, t: number) => cacah(koperTertinggal(r), t)
