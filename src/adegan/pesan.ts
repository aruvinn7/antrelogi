/** Percakapan antara halaman (Panggung.tsx) dan adegan (inti.ts), lewat Worker atau langsung. */
import type { Rekaman } from '../mesin/tipe'
import type { Cahaya, Musim, Pos, PropsAdegan, Tampilan } from './tipe'
import type { Lingkungan } from './lingkungan'

export interface PropsInti { rekaman: Rekaman | null; tampilan: Tampilan; pos: Pos; musim?: Musim; cahaya?: Cahaya; kurangiGerak: boolean; jam: PropsAdegan['jam'] }

/** Gerak kamera dari sentuhan, menurut urutannya. */
export type GerakKamera =
  | ['berhenti'] | ['gaya', 'seret' | 'zoom' | 'luncur'] | ['geser', dx: number, dy: number]
  | ['putar', dAzimut: number, dElevasi: number] | ['perbesar', kali: number, x: number | undefined, y: number | undefined]
export type Pesan =
  | { jenis: 'props'; props: Partial<PropsInti> }
  | { jenis: 'ukuran'; w: number; h: number }
  | { jenis: 'terlihat'; ya: boolean }
  | { jenis: 'tab'; tersembunyi: boolean }
  | { jenis: 'perintah'; gerak: string }
  | { jenis: 'kamera'; gerak: GerakKamera[] }

/** Satu bingkai yang baru digambar, untuk menaruh label HTML di atasnya. */
export interface BingkaiLabel {
  /** kamera: proyeksi × pandangan, 16 angka menurut kolom */
  proyeksi: readonly number[]
  /** arah dari adegan ke kamera */
  arah: readonly [number, number, number]
  w: number; h: number; t: number; laju: number; pos: Pos; lihatL1: number; lihatL2: number; kurangiGerak: boolean; rekaman: Rekaman | null
}
export type Kabar = ({ jenis: 'bingkai' } & BingkaiLabel) | { jenis: 'siap' } | { jenis: 'gagal'; alasan: 'muat' | 'hilang' }

/* ------------------------------------------------------------------ khusus Worker: rekaman disebut dengan nomornya, jamnya dengan acuan */

export type PropsKirim = Omit<PropsInti, 'jam' | 'rekaman'> & { rekaman: { nomor: number; isi?: Rekaman } | null }
/** `saat` = performance.timeOrigin + performance.now() pengirim; asal waktu Worker berbeda. */
export interface AcuanJam { t: number; laju: number; saat: number }
export type KePekerja =
  | { jenis: 'mulai'; kanvas: OffscreenCanvas; props: PropsKirim; jam: AcuanJam; w: number; h: number; lingkungan: Lingkungan }
  | { jenis: 'isi'; props: PropsKirim } | { jenis: 'jam'; jam: AcuanJam } | { jenis: 'buang' } | Exclude<Pesan, { jenis: 'props' }>
export type DariPekerja = ({ jenis: 'bingkai' } & Omit<BingkaiLabel, 'rekaman'> & { rekaman: number | null }) | Exclude<Kabar, { jenis: 'bingkai' }> | { jenis: 'tak-sanggup'; sebab: string }

/** Selisih jam yang langsung dilompati, detik. Yang lebih kecil dikejar halus supaya orang tidak tersentak. */
const LOMPAT = 0.4
/** Jam di Worker berjalan sendiri dan mendekati acuannya. */
export function langkahJam(kini: number, acuan: AcuanJam, saat: number, dt: number): number {
  const sasaran = acuan.t + (acuan.laju * (saat - acuan.saat)) / 1000
  if (!acuan.laju || Math.abs(sasaran - kini) > LOMPAT) return sasaran
  const maju = kini + acuan.laju * dt
  return Math.max(kini, maju + (sasaran - maju) * Math.min(1, dt * 3))
}
/** Acuan baru perlu dikirim bila lajunya berubah, jamnya digeser, atau yang lama sudah usang. */
export const perluAcuan = (lama: AcuanJam, t: number, laju: number, saat: number) =>
  laju !== lama.laju || Math.abs(lama.t + (lama.laju * (saat - lama.saat)) / 1000 - t) > 0.03 || (laju > 0 && saat - lama.saat > 2000)
