import type { Rekaman } from '../mesin/tipe'
import { jadwalKoper } from './gerak-koper'

/**
 * Koper yang tidak sempat naik kereta dan orang yang ketinggalan pesawat: siapa, sejak kapan, dan di mana diletakkan.
 * Banyaknya sampai saat t = cacah(koperTertinggal(r), t) dari baca.ts, sama dengan hitungan mesin. Tanpa three.js.
 */
export { KAPASITAS_KOPER, KAPASITAS_TERLAMBAT, letakKoperTertinggal, letakTerlambat, type Letak } from './tempat-tertinggal'

/** Saat tiap koper tertinggal (detik sejak 04.00), urut naik: sampai di ujung ban sesudah kereta terakhirnya berangkat. */
export const koperTertinggal = (r: Rekaman): Float64Array => jadwalKoper(r).tertinggalSejak

const simpanan = new WeakMap<Rekaman, Float64Array>()
/** Saat tiap orang yang terlambat sampai di gate yang sudah tutup, urut naik. */
export function orangTerlambat(r: Rekaman): Float64Array {
  let h = simpanan.get(r)
  if (!h) {
    const isi: number[] = []
    for (let i = 0; i < r.jumlah; i++) if (r.terlambat[i]) isi.push(r.waktu.tunggu[i]!)
    simpanan.set(r, (h = Float64Array.from(isi).sort()))
  }
  return h
}

/** Banyaknya pada kondisi awal (seed contoh), untuk garis bayangan di lantai. Tetapan supaya tidak perlu menjalankan mesin di utas utama; dijaga tests/adegan/tertinggal.test.ts. */
const AWAL = { koper: 66, orang: 32 } as const
export const jumlahAwal = (): { readonly koper: number; readonly orang: number } => AWAL
