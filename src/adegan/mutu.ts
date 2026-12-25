import type { Mutu } from './tipe'

/** Tangga mutu, desain-3d.md 8.3. Tangga 6 (denah 2D) adalah pilihan pengunjung, bukan otomatis. */
export interface Tangga { rasio: number; mutu: Mutu; turunLod: 0 | 1; jedaMs: number }
export const TANGGA: readonly Tangga[] = [
  { rasio: 2, mutu: 'tinggi', turunLod: 0, jedaMs: 0 },
  { rasio: 1.25, mutu: 'tinggi', turunLod: 0, jedaMs: 0 },
  { rasio: 1, mutu: 'sedang', turunLod: 0, jedaMs: 0 },
  { rasio: 1, mutu: 'sedang', turunLod: 1, jedaMs: 0 },
  { rasio: 1, mutu: 'rendah', turunLod: 1, jedaMs: 0 },
  { rasio: 1, mutu: 'rendah', turunLod: 1, jedaMs: 33 },
]
/** HP: tekstur lebih kecil dan tidak pernah memakai LOD0. */
export const layarKecil = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 820
/** Tangga tempat kalibrasi dijalankan. */
export const TANGGA_UJI = 1
export const BATAS_MUAT = 11
/**
 * Saat berjalan yang bisa dibaca hanya jarak antarframe, dan di layar 60 Hz angka itu tidak pernah di bawah 16,7 ms.
 * Karena itu batasnya "melewatkan frame", bukan 14 ms waktu GPU seperti di dokumen.
 */
export const BATAS_JALAN = 20
const LAMA_BURUK = 2000

export const median = (a: ArrayLike<number>, n = a.length) => { const s = Array.from({ length: n }, (_, i) => a[i]!).sort((p, q) => p - q); return s[s.length >> 1] ?? 0 }

/**
 * Perkiraan biaya tiap tangga terhadap tangga 1. Rasio 2 dan 1 dari ukuran Radeon di desain-3d.md 8.2 (12,6; 5,8; 3,9 ms);
 * sisanya anggapan yang belum diukur.
 */
const BIAYA = [2.2, 1, 0.67, 0.6, 0.45, 0.45]
/** Tangga tertinggi yang perkiraan mediannya masih di bawah batas. */
export function pilihTangga(medianMs: number, rasioLayar: number): number {
  for (let i = rasioLayar > TANGGA[TANGGA_UJI]!.rasio ? 0 : 1; i < BIAYA.length - 1; i++) if (medianMs * BIAYA[i]! <= BATAS_MUAT) return i
  return BIAYA.length - 1
}

/** Mengawasi frame selama bermain. Hanya bisa turun. */
export class PengawasMutu {
  private readonly catatan = new Float32Array(120)
  private n = 0
  private lama = 0
  constructor(public tangga: number) {}
  /** selang 0 = baru mulai lagi, tidak dihitung. Mengembalikan true bila turun satu tangga. */
  catat(selang: number): boolean {
    if (this.tangga >= TANGGA.length - 1) return false
    if (selang <= 0 || selang > 250) { this.n = 0; this.lama = 0; return false }
    if (this.n < this.catatan.length) this.catatan[this.n++] = selang
    this.lama += selang
    if (this.lama < LAMA_BURUK) return false
    const m = median(this.catatan, this.n)
    this.n = 0; this.lama = 0
    if (m <= BATAS_JALAN) return false
    this.tangga++
    return true
  }
}
