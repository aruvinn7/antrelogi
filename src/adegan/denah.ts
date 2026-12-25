import data from './denah.json'

/** Satu-satunya sumber koordinat adegan. Meter; y dihitung dari muka lantai masing-masing. */
export type Lantai = 'L1' | 'L2' | 'T'
export interface Benda { id: string; l: Lantai; x0: number; x1: number; z0: number; z1: number; y0: number; h: number; m: string; g?: string }
export interface Titik { x: number; z: number; arah: number }
export interface Jalan { id: string; l: Lantai; lebar: number; jedaAntre: number; titikSudut: readonly (readonly [number, number])[]; panjang: number; titik(jarak: number, keluar: Titik): void }

export const Y_LANTAI2 = 7
export const TAPAK = { x: 36, z: 14 } as const
/** Nomor loket (1-8) dan jalur (1-4) menurut urutan dibuka. */
export const URUTAN_LOKET = [4, 5, 3, 6, 2, 7, 1, 8] as const
export const URUTAN_JALUR = [3, 4, 2, 1] as const

/** arah = sudut putar sumbu y untuk model yang depannya +X. */
export function buatJalan(id: string, l: Lantai, lebar: number, jedaAntre: number, p: readonly (readonly [number, number])[]): Jalan {
  const jumlah = [0]
  for (let i = 1; i < p.length; i++) jumlah.push(jumlah[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]))
  const panjang = jumlah[jumlah.length - 1]!
  return {
    id, l, lebar, jedaAntre, titikSudut: p, panjang,
    titik(jarak, keluar) {
      const d = jarak < 0 ? 0 : jarak > panjang ? panjang : jarak
      let i = 1
      while (i < p.length - 1 && jumlah[i]! < d) i++
      const a = p[i - 1]!, b = p[i]!, ruas = jumlah[i]! - jumlah[i - 1]!, k = ruas ? (d - jumlah[i - 1]!) / ruas : 0
      keluar.x = a[0] + (b[0] - a[0]) * k
      keluar.z = a[1] + (b[1] - a[1]) * k
      keluar.arah = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    },
  }
}

const benda = new Map((data.benda as Benda[]).map((b) => [b.id, b]))
const jalan = new Map((data.jalur as unknown as { id: string; l: Lantai; w: number; antre: number; p: [number, number][] }[]).map((j) => [j.id, buatJalan(j.id, j.l, j.w, j.antre, j.p)]))
const wajib = <T>(peta: Map<string, T>, id: string): T => { const v = peta.get(id); if (!v) throw new Error(`denah: "${id}" tidak ada`); return v }

export const denah = {
  semuaBenda: [...benda.values()] as readonly Benda[],
  semuaJalan: [...jalan.values()] as readonly Jalan[],
  benda: (id: string) => wajib(benda, id),
  jalan: (id: string) => wajib(jalan, id),
  /** Indeks 0-7 = loket 1-8. */
  loket: Array.from({ length: 8 }, (_, i) => wajib(benda, `loket${i + 1}`)),
  /** Indeks 0-3 = jalur 1-4. */
  jalurKeamanan: Array.from({ length: 4 }, (_, i) => wajib(jalan, `jalur${i + 1}`)),
  jalurTepiZ: data.keamananZ as readonly number[],
  kereta: Array.from({ length: 5 }, (_, i) => wajib(benda, `kereta${i + 1}`)),
  kursi: data.kursi as readonly { x: number; z: number; n: number }[],
  pohon: data.pohon as readonly { x: number; z: number; r: number }[],
  garbarata: [data.garbarata, data.garbarata2] as unknown as readonly (readonly [number, number])[][],
  pesawat: data.pesawat as { hidung: number; z: number[]; panjang: number; bentang: number; ambang: number },
}
