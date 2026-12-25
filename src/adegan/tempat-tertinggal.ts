import { denah } from './denah'

/** Tempat berdiri orang yang terlambat dan tempat koper tertinggal, dari denah. Tempat ke-n sama untuk semua kondisi, jadi sebelum dan sesudah bisa dibandingkan. */
export interface Letak { x: number; z: number; arah: number }

const zk = denah.benda('zona-koper-tertinggal'), zt = denah.benda('zona-terlambat'), bantuan = denah.benda('meja-bantuan')
/** Kolom gedung lantai 1 yang berdiri di dalam zona koper: tiap 8 m, baris z = 2. */
const KOLOM = [12, 20, 28].map((x) => ({ x, z: 2 }))

/** Dua blok rapi dengan lorong di tengah; diisi baris demi baris mulai dari yang terdekat ke kamera. */
const KOPER: Letak[] = []
{
  const JX = 0.95, JZ = 0.84, KOLOM_BLOK = 11, BARIS = 9
  for (const x0 of [zk.x0 + 0.75, zk.x0 + 12]) for (let b = 0; b < BARIS; b++) for (let k = 0; k < KOLOM_BLOK; k++) {
    const x = x0 + k * JX, z = zk.z1 - 0.42 - b * JZ
    if (x > zk.x1 - 0.4 || KOLOM.some((q) => Math.abs(q.x - x) < 0.75 && Math.abs(q.z - z) < 0.65)) continue
    KOPER.push({ x, z, arah: 0 })
  }
}
/** Menghadap meja bantuan. Baris terjauh dari lorong masuk diisi dulu, supaya yang datang belakangan tidak menembus yang sudah berdiri. */
const ORANG: Letak[] = []
{
  const JARAK = 1, xMeja = bantuan.x0 - 0.2, zMeja = (bantuan.z0 + bantuan.z1) / 2
  for (let z = zt.z1 - 0.6; z > zt.z0 + 0.2; z -= JARAK) for (let x = bantuan.x0 - 1.1; x > zt.x0 + 0.5; x -= JARAK) {
    const n = ORANG.length, gx = 0.13 * Math.sin(n * 2.4), gz = 0.13 * Math.cos(n * 3.7)
    ORANG.push({ x: x + gx, z: z + gz, arah: Math.atan2(-(zMeja - z), xMeja - x) + 0.35 * Math.sin(n * 5.1) })
  }
}
export const KAPASITAS_KOPER = KOPER.length, KAPASITAS_TERLAMBAT = ORANG.length

const salin = (a: readonly Letak[], n: number, keluar: Letak): boolean => {
  const q = a[n]
  if (!q) return false
  keluar.x = q.x; keluar.z = q.z; keluar.arah = q.arah
  return true
}
/** Tempat koper ke-n (dari 0); false bila tempat habis, dan `keluar` tidak berubah. Koper rebah, panjang searah x. */
export const letakKoperTertinggal = (n: number, keluar: Letak): boolean => salin(KOPER, n, keluar)
/** Tempat orang ke-n (dari 0); false bila tempat habis. arah = sudut putar sumbu y, depan +X. */
export const letakTerlambat = (n: number, keluar: Letak): boolean => salin(ORANG, n, keluar)
