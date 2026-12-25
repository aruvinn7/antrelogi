import type { Pos } from './tipe'

/** Sudut dan bidikan bawaan. Tanpa three.js, karena kerangka muat (Kerangka.tsx) ada di bundel awal. Derajat dan meter. */
export const AZIMUT = 62
export const ELEVASI = 30

export interface Bidikan { x: number; z: number; lantai: 0 | 1 | 2; tinggi: number; lebar: number }
/** lantai 0 = di antara kedua lantai. lebar = lebar pandangan paling kecil, supaya isi tetap utuh di layar tegak. */
export const BIDIKAN: Record<Pos, Bidikan> = {
  ringkasan: { x: 21, z: 3, lantai: 0, tinggi: 92, lebar: 119 },
  datang: { x: -31, z: 2, lantai: 2, tinggi: 33, lebar: 32 },
  checkin: { x: -19, z: -1.5, lantai: 2, tinggi: 27, lebar: 28 },
  jadwal: { x: -19, z: -3.5, lantai: 2, tinggi: 26, lebar: 28 },
  keamanan: { x: 8.5, z: 0.5, lantai: 2, tinggi: 24, lebar: 28 },
  koper: { x: 9.5, z: 3.5, lantai: 1, tinggi: 32, lebar: 37 },
  gate: { x: 30, z: 1.5, lantai: 2, tinggi: 31, lebar: 32 },
}
