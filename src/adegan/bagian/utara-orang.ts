import { buatJalan, type Titik } from '../denah'
import { kuatLangkah, lamaTempuh, PERCEPATAN, sisaSudut } from '../gerak-lintasan'
import { bulatkan } from '../gerak-tiba'
import { KLIP, klipDiam, SANTAI, SANTAI_DUDUK } from '../posisi'
import { MEJA_ATAP, MEJA_KIOS, MEJA_TERAS, PLAZA, PUTARAN_KOLAM, Y_TERAS } from '../prosedural/rencana-utara'
import type { Bawa, Keadaan, Tubuh } from './maket-orang'
import { BANGKU_UTARA } from './utara-benda'

/** Orang di kawasan utara: tamu kafe, yang duduk, dan yang berjalan di taman. Tanpa three.js; letaknya fungsi murni waktu. */
type P = readonly [number, number]
export const ULANG = 110
interface Ruas { mulai: number; lama: number; jalan: ReturnType<typeof buatJalan>; laju: number }
export interface OrangUtara {
  nama: string; tubuh: Tubuh; baju: string; bawa: Bawa; skala: number; y: number
  tetap?: { x: number; z: number; arah: number; klip: number }
  /** jalur tertutup yang dikelilingi terus */ keliling?: { jalan: ReturnType<typeof buatJalan>; lama: number; mula: number }
  /** satu perjalanan tiap ULANG detik; di luar itu orangnya di dalam kafe dan tidak digambar */ sekali?: Ruas
}
const jalan = (p: readonly P[], r = 0.8) => buatJalan('utara', 'T', 1, 0, bulatkan(p.map(([x, z]) => [x, z] as [number, number]), r))
/** Garis sejajar jalur tertutup, `g` meter ke sisi kirinya. */
const geser = (p: readonly P[], g: number): P[] => p.map(([x, z], i) => { const n = p.length - 1, a = p[(i - 1 + n) % n]!, b = p[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * g, z + ((b[0] - a[0]) / l) * g] })

function susun(): OrangUtara[] {
  const h: OrangUtara[] = [], tambah = (nama: string, tubuh: Tubuh, baju: string, bawa: Bawa, y: number, isi: Partial<OrangUtara>) => h.push({ nama, tubuh, baju, bawa, y, skala: 0.95 + ((h.length * 7) % 11) * 0.01, ...isi })
  const L = 1.2
  // keluar dari aula, melihat kolam dari tepi teras, lalu masuk lagi; jalurnya bebas dari meja dan pramusaji
  const keluar = (nama: string, t: Tubuh, w: string, b: Bawa, mulai: number) => { const j = jalan([[3.05, -52.6], [3.1, -50], [3, -46.2], [1.5, -46.2], [1.5, -50], [1.75, -52.6]]); tambah(nama, t, w, b, Y_TERAS, { sekali: { mulai, jalan: j, laju: L, lama: lamaTempuh(j.panjang, L) } }) }
  keluar('tamu-1', 'orang-pendek', '#6EC6F0', null, 4); keluar('tamu-2', 'orang-hijab', '#FFFFFF', 'ransel', 42); keluar('tamu-3', 'orang-panjang', '#D8E2E9', null, 78)

  const lama = (j: ReturnType<typeof buatJalan>, v: number) => ({ jalan: j, lama: j.panjang / v })
  const luar = jalan(geser(PUTARAN_KOLAM, 0.38)), dal = jalan(geser(PUTARAN_KOLAM, -0.38).reverse())
  tambah('kolam-1', 'orang-hijab', '#FFFFFF', null, 0.03, { keliling: { ...lama(luar, 1.2), mula: 0.32 } }); tambah('kolam-2', 'orang-pendek', '#6EC6F0', null, 0.03, { keliling: { ...lama(dal, 1.3), mula: 0.86 } })
  const utama = jalan([[30.6, -44.6], [31.2, -38.5], [30.1, -33], [30.7, -27], [31.5, -22.5], [31.1, -16.8], [30.1, -16.8], [30.5, -22.5], [29.7, -27], [29.1, -33], [30.2, -38.5], [29.6, -44.6], [30.6, -44.6]], 0.5)
  tambah('jalan-1', 'orang-panjang', '#AEBDC6', 'koper', 0.04, { keliling: { ...lama(utama, 1.3), mula: 0.08 } }); tambah('jalan-2', 'orang-topi', '#CFE8F8', 'ransel', 0.04, { keliling: { ...lama(utama, 1.3), mula: 0.58 } })

  const duduk = (nama: string, tubuh: Tubuh, baju: string, k: number, sisi: number) => { const b = BANGKU_UTARA[k]!, c = Math.cos(b.arah), s = -Math.sin(b.arah); tambah(nama, tubuh, baju, null, b.y, { tetap: { x: b.x + c * 0.36 - s * sisi * 0.4, z: b.z + s * 0.36 + c * sisi * 0.4, arah: b.arah, klip: SANTAI_DUDUK } }) }
  duduk('bangku-1', 'orang-pendek', '#4F7FA8', 0, 1); duduk('bangku-2', 'orang-hijab', '#FFD98A', 0, -1); duduk('bangku-3', 'orang-topi', '#FFFFFF', 1, 1); duduk('bangku-4', 'orang-panjang', '#8CC8ED', 5, -1); duduk('bangku-5', 'orang-hijab', '#E0F1FB', 7, 1)
  /** Pengisi kursi: `kiri` dan `kanan` = bentuk tubuh, null = kursi kosong. */
  const isi = (nama: string, m: { x: number; z: number; y: number }, kiri: Tubuh | null, a: string, kanan: Tubuh | null, b: string) => { if (kiri) tambah(`${nama}a`, kiri, a, null, m.y, { tetap: { x: m.x - 0.85, z: m.z, arah: 0, klip: SANTAI_DUDUK } }); if (kanan) tambah(`${nama}b`, kanan, b, null, m.y, { tetap: { x: m.x + 0.85, z: m.z, arah: Math.PI, klip: SANTAI_DUDUK } }) }
  isi('kios-0', MEJA_KIOS[0]!, 'orang-pendek', '#2F8FCB', 'orang-hijab', '#D8E2E9'); isi('kios-1', MEJA_KIOS[1]!, null, '', 'orang-hijab', '#E0F1FB'); isi('kios-2', MEJA_KIOS[2]!, 'orang-pendek', '#FFFFFF', null, '')
  const M = MEJA_TERAS, PW = 'orang-hijab', PP = 'orang-pendek', PJ = 'orang-panjang', PT = 'orang-topi'
  isi('teras-0', M[0]!, PP, '#4F7FA8', PJ, '#FFFFFF'); isi('teras-1', M[1]!, PW, '#8CC8ED', PP, '#F2DDB8'); isi('teras-3', M[3]!, PJ, '#D8E2E9', null, ''); isi('teras-4', M[4]!, PT, '#FFFFFF', PW, '#6EC6F0'); isi('teras-5', M[5]!, PJ, '#F4B8A8', PP, '#CFE8F8'); isi('teras-6', M[6]!, null, '', PP, '#2B5D8A'); isi('teras-8', M[8]!, PW, '#FFFFFF', PJ, '#6EC6F0')
  isi('atap-0', MEJA_ATAP[0]!, PP, '#FFFFFF', PJ, '#8CC8ED'); isi('atap-1', MEJA_ATAP[1]!, PW, '#CFE8F8', PT, '#4F7FA8')
  // pramusaji mengitari meja di depan aula
  tambah('pramusaji', PT, '#2B5D8A', null, Y_TERAS, { keliling: { ...lama(jalan([[4.7, -50.7], [4.7, -47.85], [8.95, -47.85], [8.95, -50.7], [4.7, -50.7]], 0.6), 0.9), mula: 0.1 } })
  const diri = (nama: string, tubuh: Tubuh, baju: string, x: number, z: number, arah: number, y: number, bawa: Bawa = null) => tambah(nama, tubuh, baju, bawa, y, { tetap: { x, z, arah, klip: SANTAI } })
  diri('barista-1', PT, '#2B5D8A', -6.1, -53.15, -Math.PI / 2, Y_TERAS); diri('barista-2', PT, '#2B5D8A', -4.4, -53.15, -Math.PI / 2, Y_TERAS)
  diri('antre-1', PJ, '#FFFFFF', -4.9, -51.35, Math.PI / 2, Y_TERAS); diri('antre-2', PW, '#FFD98A', -4.95, -50.45, 1.75, Y_TERAS); diri('antre-3', PP, '#8CC8ED', -4.8, -49.5, 1.45, Y_TERAS, 'ransel')
  diri('plaza-1', 'orang-hijab', '#6EC6F0', PLAZA.x0 + 2.2, -46.2, 0.2, 0.04); diri('plaza-2', 'orang-panjang', '#FFFFFF', PLAZA.x0 + 3.1, -46.3, Math.PI - 0.1, 0.04, 'koper')
  return h
}
let simpanan: OrangUtara[] | null = null
export const orangUtara = (): readonly OrangUtara[] => (simpanan ??= susun())

const A: Titik = { x: 0, z: 0, arah: 0 }, C: Titik = { x: 0, z: 0, arah: 0 }
/** Mengisi `keluar`; hasilnya false bila orangnya sedang tidak terlihat (di dalam kafe). */
export function letakOrangUtara(o: OrangUtara, i: number, t: number, keluar: Keadaan, durasi: readonly number[]): boolean {
  if (o.tetap) { const k = o.tetap; keluar.x = k.x; keluar.z = k.z; keluar.arah = k.arah; keluar.klip = klipDiam(9500 + i, t, k.klip); keluar.langkah = 0; keluar.fase = (t / durasi[keluar.klip]! + i * 0.37) % 1; return true }
  keluar.klip = KLIP.jalan
  let j: ReturnType<typeof buatJalan>, d: number, v: number, putar = false
  if (o.keliling) { const k = o.keliling, n = t / k.lama + k.mula; j = k.jalan; d = (n - Math.floor(n)) * j.panjang; v = j.panjang / k.lama; putar = true; keluar.fase = (n * Math.round(j.panjang / 1.4)) % 1 }
  else {
    const s = o.sekali!, u = (((t - s.mulai) % ULANG) + ULANG) % ULANG; if (u >= s.lama) return false
    j = s.jalan; const ta = Math.min(s.laju / PERCEPATAN, s.lama / 2), vm = ta * PERCEPATAN
    d = u < ta ? (PERCEPATAN * u * u) / 2 : u > s.lama - ta ? j.panjang - (PERCEPATAN * (s.lama - u) ** 2) / 2 : (vm * ta) / 2 + vm * (u - ta); v = u < ta ? PERCEPATAN * u : u > s.lama - ta ? PERCEPATAN * (s.lama - u) : vm
    keluar.fase = (d / 1.4) % 1
  }
  const e = 0.25, L = j.panjang; j.titik(putar ? (d + e) % L : Math.min(L, d + e), A); j.titik(putar ? (d - e + L) % L : Math.max(0, d - e), C)
  const arah = Math.atan2(-(A.z - C.z), A.x - C.x); keluar.arah += sisaSudut(arah - keluar.arah); j.titik(d, A); keluar.x = A.x; keluar.z = A.z; keluar.langkah = kuatLangkah(v)
  return true
}
