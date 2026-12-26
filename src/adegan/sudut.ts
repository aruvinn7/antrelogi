import type { Pos, Tampilan } from './tipe'

/** Sudut dan bidikan bawaan. Tanpa three.js, karena kerangka muat (Kerangka.tsx) ada di bundel awal. Derajat dan meter. */
export const AZIMUT = 62
export const ELEVASI = 30

export interface Bidikan { x: number; z: number; lantai: 0 | 1 | 2; tinggi: number; lebar: number; /** bawaan AZIMUT dan ELEVASI */ azimut?: number; elevasi?: number }
/** lantai 0 = di antara kedua lantai. lebar = lebar pandangan paling kecil, supaya isi tetap utuh di layar tegak. */
export const BIDIKAN: Record<Pos, Bidikan> = {
  // Sampai atap hotel di utara, di bawah navbar
  ringkasan: { x: 17, z: -6, lantai: 0, tinggi: 98, lebar: 122 },
  datang: { x: -31, z: 2, lantai: 2, tinggi: 33, lebar: 32 },
  checkin: { x: -19, z: -1.5, lantai: 2, tinggi: 27, lebar: 28 },
  // Dari depan loket: papan "Tutup" tiap loket dan papan jaga petugas di sudut kiri terbaca
  jadwal: { x: -22.8, z: -11, lantai: 2, tinggi: 16, lebar: 26, azimut: 84, elevasi: 24 },
  keamanan: { x: 8.5, z: 0.5, lantai: 2, tinggi: 24, lebar: 28 },
  // X-ray di kiri sampai kereta kelima, dengan zona-koper-tertinggal di belakang ban
  koper: { x: 12.5, z: 2, lantai: 1, tinggi: 27, lebar: 39 },
  // Seluruh lantai 2: yang ditolak di loket di kiri, yang sampai saat gate tutup di kanan
  gate: { x: 0.5, z: 0, lantai: 2, tinggi: 42, lebar: 64 },
}
/** Tombol "Lantai 1" di luar pos koper: seluruh lantai 1, dari aula bagasi sampai pintu timur. */
export const BIDIKAN_LANTAI1: Bidikan = { x: 0, z: -1.5, lantai: 1, tinggi: 50, lebar: 78 }
export const bidikanUntuk = (pos: Pos, tampilan: Tampilan): Bidikan => (tampilan === 'lantai1' && pos !== 'koper' ? BIDIKAN_LANTAI1 : BIDIKAN[pos])
