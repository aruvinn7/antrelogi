import type { Rekaman } from '../mesin/tipe'
import { jadwalKoper } from './gerak-koper'

/**
 * Koper yang tidak sempat naik kereta dan orang yang ketinggalan pesawat: siapa, sejak kapan, dan di mana diletakkan.
 * Banyaknya sampai saat t = cacah(koperTertinggal(r), t) dari baca.ts, sama dengan hitungan mesin. Tanpa three.js.
 */
export { KAPASITAS_DITOLAK, KAPASITAS_KOPER, KAPASITAS_TERLAMBAT, letakDitolak, letakKoperTertinggal, letakTerlambat, type Letak } from './tempat-tertinggal'

/** Saat tiap koper tertinggal (detik sejak 04.00), urut naik: sampai di ujung ban sesudah kereta terakhirnya berangkat. */
export const koperTertinggal = (r: Rekaman): Float64Array => jadwalKoper(r).tertinggalSejak

const simpanan = new WeakMap<Rekaman, { gate: Float64Array; loket: Float64Array }>()
function terlambat(r: Rekaman) {
  let h = simpanan.get(r)
  if (!h) {
    const gate: number[] = [], loket: number[] = []
    for (let i = 0; i < r.jumlah; i++) if (r.terlambat[i]) r.ditolak[i] ? loket.push(r.waktu.turun[i]!) : gate.push(r.waktu.tunggu[i]!)
    simpanan.set(r, (h = { gate: Float64Array.from(gate).sort(), loket: Float64Array.from(loket).sort() }))
  }
  return h
}
/** Saat tiap orang yang terlambat sampai di gate yang sudah tutup, urut naik. */
export const orangTerlambat = (r: Rekaman): Float64Array => terlambat(r).gate
/** Saat tiap orang ditolak di loket karena check-in sudah tutup, urut naik. Yang memang datang sesudah tutup tidak dihitung. */
export const orangDitolak = (r: Rekaman): Float64Array => terlambat(r).loket

/** Banyaknya pada kondisi awal (seed contoh), untuk garis bayangan di lantai. Tetapan supaya tidak perlu menjalankan mesin di utas utama; dijaga tests/adegan/tertinggal.test.ts. */
const AWAL = { koper: 0, orang: 0, ditolak: 34 } as const
export const jumlahAwal = (): { readonly koper: number; readonly orang: number; readonly ditolak: number } => AWAL
