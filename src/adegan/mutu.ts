import type { Mutu } from './tipe'

/**
 * Tangga mutu, desain-3d.md 8.3. `rasio` = piksel kanvas per piksel CSS; di atas rasio layar berarti gambar lebih besar yang dikecilkan peramban,
 * jadi layar biasa (rasio 1) pun mendapat tepi lebih halus bila kartu grafisnya sanggup.
 * Di GPU bawaan hampir seluruh biaya ada pada piksel; model rinci dan relief nyaris gratis, jadi keduanya dilepas paling akhir.
 */
export interface Tangga { rasio: number; mutu: Mutu; turunLod: 0 | 1; jedaMs: number }
export const TANGGA: readonly Tangga[] = [
  { rasio: 2, mutu: 'tinggi', turunLod: 0, jedaMs: 0 },
  { rasio: 1.5, mutu: 'tinggi', turunLod: 0, jedaMs: 0 },
  { rasio: 1.25, mutu: 'tinggi', turunLod: 0, jedaMs: 0 },
  { rasio: 1, mutu: 'tinggi', turunLod: 0, jedaMs: 0 },
  { rasio: 0.85, mutu: 'tinggi', turunLod: 0, jedaMs: 0 },
  { rasio: 0.75, mutu: 'rendah', turunLod: 1, jedaMs: 0 },
  { rasio: 0.75, mutu: 'rendah', turunLod: 1, jedaMs: 33 },
]
/** HP: tekstur lebih kecil dan tidak pernah memakai LOD0. */
export const layarKecil = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 820
/** Tangga tempat kalibrasi dijalankan: rasio 1. */
export const TANGGA_UJI = 3
/** Batas perkiraan waktu gambar (CPU dan GPU berurutan, ms) untuk menaikkan rasio di atas 1. */
export const BATAS_MUAT = 11
/**
 * Batas untuk tetap di rasio 1, dan di tiap tangga di bawahnya. Longgar dengan sengaja: sehabis memuat, mesin masih sibuk (terukur 1,5 sampai 2 kali
 * waktu sebenarnya), dan saat berjalan PengawasMutu menurunkannya bila memang tersendat.
 */
export const BATAS_TETAP = [26, 32, 50] as const
/**
 * Saat berjalan yang bisa dibaca hanya jarak antarframe, dan di layar 60 Hz angka itu tidak pernah di bawah 16,7 ms.
 * Karena itu batasnya "melewatkan frame", bukan 14 ms waktu GPU seperti di dokumen.
 */
export const BATAS_JALAN = 20
/** Selancar ini (ms antarframe) berarti pantas dicoba naik lagi. */
const BATAS_NAIK = 17.5
const LAMA_BURUK = 2000, LAMA_BAIK = 5000, LAMA_TAHAN = 20_000

export const persentil = (a: ArrayLike<number>, p: number, n = a.length) => { const s = Array.from({ length: n }, (_, i) => a[i]!).sort((x, y) => x - y); return s[Math.min(n - 1, Math.floor(n * p))] ?? 0 }
export const median = (a: ArrayLike<number>, n = a.length) => persentil(a, 0.5, n)

/** Luas layar penuh (piksel CSS) tempat angka biaya di bawah diukur. */
const LUAS_UKUR = 1920 * 1080
/**
 * Perkiraan biaya terhadap rasio 1. Waktu GPU terukur di Radeon pada 1920x1080: 5,3 ms pada rasio 0,5 dan 14,3 ms pada rasio 1, jadi 16% tetap dan 84%
 * menurut piksel. Bagian tetap (verteks, panggilan) tidak ikut mengecil bersama kanvas: di kanvas HP hanya sekitar seperlima biayanya ada di piksel.
 */
const biaya = (rasio: number, luas: number) => { const p = 0.84 * Math.min(1, luas / LUAS_UKUR), bagian = p / (0.16 + p); return 1 - bagian + bagian * rasio * rasio }

/** Piksel kanvas yang selalu pantas dicoba lebih dulu, seberapa pun hasil kalibrasinya. */
const PIKSEL_RINGAN = 7e5
/** Kanvas kecil (HP): rasio 1,5 pun masih di bawah PIKSEL_RINGAN, padahal pada rasio 1 gambarnya tampak buram. */
export const kanvasKecil = (luas: number) => luas * 1.5 ** 2 <= PIKSEL_RINGAN
/** Rasio tertinggi di HP: 2 selama kanvasnya kecil, selebihnya 1,5. */
export const rasioHp = (luas: number) => Math.max(1.5, Math.min(2, Math.sqrt(PIKSEL_RINGAN / Math.max(1, luas))))

/** Tangga yang rasionya terpotong batas sama saja dengan tangga di bawahnya. */
const percuma = (i: number, rasioMaks: number) => TANGGA[i]!.rasio > rasioMaks && TANGGA[i + 1]!.rasio >= rasioMaks
/** Tangga tertinggi yang perkiraannya masih di bawah batas. `rasioMaks` = rasio tertinggi yang boleh dipakai, `luas` = luas kanvas dalam piksel CSS, `rasioLayar` = devicePixelRatio. */
export function pilihTangga(ms: number, rasioMaks: number, luas = LUAS_UKUR, rasioLayar = 1): number {
  const k = BATAS_TETAP.findIndex((b) => ms <= b)
  // Di kanvas kecil piksel bukan bebannya: mulai tajam, dan PengawasMutu yang menurunkan bila benar-benar tersendat
  const dasar = (k === 0 || k === 1) && kanvasKecil(luas) ? Math.max(1, puncakTangga(rasioLayar, rasioMaks, luas)) : k < 0 ? TANGGA.length - 1 : TANGGA_UJI + k
  for (let i = 0; i < Math.min(dasar, TANGGA_UJI); i++) if (!percuma(i, rasioMaks) && ms * biaya(Math.min(TANGGA[i]!.rasio, rasioMaks), luas) <= BATAS_MUAT) return i
  return dasar
}
/**
 * Tangga tertinggi yang boleh dicoba saat berjalan. Kalibrasi dilakukan sehabis memuat, saat mesin masih sibuk, jadi hasilnya tidak boleh mengunci:
 * di kanvas kecil dan layar rapat (rasio >= 1,5) mutu boleh naik melebihi pilihan awal bila lancar. Di layar biasa puncaknya rasio 1.
 */
export function puncakTangga(rasioLayar: number, rasioMaks: number, luas: number): number {
  if (rasioLayar < 1.5 && !kanvasKecil(luas)) return TANGGA_UJI
  const batas = Math.min(rasioMaks, Math.max(1, rasioLayar))
  return TANGGA.findIndex((_, i) => i === TANGGA_UJI || !percuma(i, batas))
}

/**
 * Mengawasi frame selama bermain. Turun bila melewatkan frame selama 2 detik; bila ternyata tidak menolong (yang sibuk program lain, bukan jumlah
 * piksel), mutunya dikembalikan dan tidak diturunkan lagi selama 20 detik. Naik lagi, paling tinggi ke `puncak`, bila 5 detik lancar; anak tangga
 * yang pernah gagal dua kali ditinggalkan, jadi mutu tidak naik turun terus.
 */
export class PengawasMutu {
  private readonly catatan = new Float32Array(240)
  private n = 0
  private lama = 0
  private baik = 0
  private tahan = 0
  /** median sebelum turun terakhir; 0 = sudah diperiksa */
  private sebelum = 0
  private readonly gagal = new Uint8Array(TANGGA.length)
  constructor(public tangga: number, public puncak = tangga) {}
  /** selang 0 = baru mulai lagi, tidak dihitung. Mengembalikan true bila tangganya berganti. */
  catat(selang: number): boolean {
    if (selang <= 0 || selang > 250) { this.n = 0; this.lama = 0; return false }
    if (this.n < this.catatan.length) this.catatan[this.n++] = selang
    this.lama += selang
    if (this.lama < LAMA_BURUK) return false
    const m = median(this.catatan, this.n), lama = this.lama, sebelum = this.sebelum
    this.n = 0; this.lama = 0; this.sebelum = 0
    this.tahan = Math.max(0, this.tahan - lama)
    if (sebelum && this.tangga < TANGGA.length - 1 && m > sebelum * 0.93) { this.tahan = LAMA_TAHAN; this.gagal[--this.tangga]!--; this.baik = 0; return true }
    if (m > BATAS_JALAN) {
      this.baik = 0
      if (this.tahan || this.tangga >= TANGGA.length - 1) return false
      this.sebelum = m
      this.gagal[this.tangga++]!++
      return true
    }
    this.baik = m <= BATAS_NAIK ? this.baik + lama : 0
    if (this.baik < LAMA_BAIK || this.tangga <= this.puncak || this.gagal[this.tangga - 1]! > 1) return false
    this.baik = 0
    this.tangga--
    return true
  }
}
