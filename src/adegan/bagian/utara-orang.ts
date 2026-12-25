import { buatJalan, type Titik } from '../denah'
import { kuatLangkah, lamaTempuh, PERCEPATAN, sisaSudut } from '../gerak-lintasan'
import { bulatkan } from '../gerak-tiba'
import { KLIP, klipDiam, SANTAI, SANTAI_DUDUK } from '../posisi'
import { JADWAL, MEJA_KAFE, PINTU_KERETA, PLAZA, PUTARAN_KOLAM, REL, Y_PERON } from '../prosedural/rencana-utara'
import type { Bawa, Keadaan, Tubuh } from './maket-orang'
import { BANGKU_UTARA, PINTU_BALAI } from './utara-benda'

/** Orang di kawasan utara: penumpang kereta, yang duduk, dan yang berjalan di taman. Tanpa three.js; letaknya fungsi murni waktu. */
type P = readonly [number, number]
interface Ruas { mulai: number; lama: number; jalan: ReturnType<typeof buatJalan>; laju: number }
export interface OrangUtara {
  nama: string; tubuh: Tubuh; baju: string; bawa: Bawa; skala: number; y: number
  tetap?: { x: number; z: number; arah: number; klip: number }
  /** jalur tertutup yang dikelilingi terus */ keliling?: { jalan: ReturnType<typeof buatJalan>; lama: number; mula: number }
  /** satu perjalanan tiap putaran kereta; di luar itu orangnya di dalam balai atau kereta dan tidak digambar */ sekali?: Ruas
}
const jalan = (p: readonly P[], r = 0.8) => buatJalan('utara', 'T', 1, 0, bulatkan(p.map(([x, z]) => [x, z] as [number, number]), r))
/** Garis sejajar jalur tertutup, `g` meter ke sisi kirinya. */
const geser = (p: readonly P[], g: number): P[] => p.map(([x, z], i) => { const n = p.length - 1, a = p[(i - 1 + n) % n]!, b = p[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * g, z + ((b[0] - a[0]) / l) * g] })

function susun(): OrangUtara[] {
  const h: OrangUtara[] = [], tambah = (nama: string, tubuh: Tubuh, baju: string, bawa: Bawa, y: number, isi: Partial<OrangUtara>) => h.push({ nama, tubuh, baju, bawa, y, skala: 0.95 + ((h.length * 7) % 11) * 0.01, ...isi })
  const dalam = REL.z - 0.5, L = 1.3
  const naik = (nama: string, t: Tubuh, w: string, b: Bawa, pintu: number, kereta: number, mulai: number) => { const x = PINTU_BALAI[pintu]!, k = PINTU_KERETA[kereta]!, j = jalan([[x, -54.2], [x, -50.3 + (kereta % 2) * 0.35], [k, -49.9], [k, dalam]]); tambah(nama, t, w, b, Y_PERON, { sekali: { mulai, jalan: j, laju: L, lama: lamaTempuh(j.panjang, L) } }) }
  const turun = (nama: string, t: Tubuh, w: string, b: Bawa, pintu: number, kereta: number, mulai: number) => { const x = PINTU_BALAI[pintu]! + 0.4, k = PINTU_KERETA[kereta]!, j = jalan([[k, dalam], [k, -49.5], [x, -50.1 - (kereta % 2) * 0.3], [x, -54.2]]); tambah(nama, t, w, b, Y_PERON, { sekali: { mulai, jalan: j, laju: L, lama: lamaTempuh(j.panjang, L) } }) }
  naik('naik-1', 'orang-pendek', '#6EC6F0', 'koper', 0, 1, 3.5); naik('naik-2', 'orang-topi', '#FFFFFF', 'ransel', 1, 4, 6.5); naik('naik-3', 'orang-hijab', '#CFE8F8', 'koper', 0, 2, 9.5); naik('naik-4', 'orang-panjang', '#4F7FA8', null, 1, 3, 13)
  const B = JADWAL.buka
  turun('turun-1', 'orang-panjang', '#D8E2E9', 'koper', 1, 3, B + 1.5); turun('turun-2', 'orang-pendek', '#FFFFFF', 'ransel', 0, 2, B + 2.1); turun('turun-3', 'orang-hijab', '#8CC8ED', 'koper', 1, 4, B + 2.8); turun('turun-4', 'orang-topi', '#2B5D8A', null, 0, 1, B + 3.6)

  const lama = (j: ReturnType<typeof buatJalan>, v: number) => ({ jalan: j, lama: j.panjang / v })
  const luar = jalan(geser(PUTARAN_KOLAM, 0.38)), dal = jalan(geser(PUTARAN_KOLAM, -0.38).reverse())
  tambah('kolam-1', 'orang-hijab', '#FFFFFF', null, 0.03, { keliling: { ...lama(luar, 1.2), mula: 0.32 } }); tambah('kolam-2', 'orang-pendek', '#6EC6F0', null, 0.03, { keliling: { ...lama(dal, 1.3), mula: 0.86 } })
  const utama = jalan([[30.6, -44.6], [31.2, -38.5], [30.1, -33], [30.7, -27], [31.5, -22.5], [31.1, -16.8], [30.1, -16.8], [30.5, -22.5], [29.7, -27], [29.1, -33], [30.2, -38.5], [29.6, -44.6], [30.6, -44.6]], 0.5)
  tambah('jalan-1', 'orang-panjang', '#AEBDC6', 'koper', 0.04, { keliling: { ...lama(utama, 1.3), mula: 0.08 } }); tambah('jalan-2', 'orang-topi', '#CFE8F8', 'ransel', 0.04, { keliling: { ...lama(utama, 1.3), mula: 0.58 } })

  const duduk = (nama: string, tubuh: Tubuh, baju: string, k: number, sisi: number) => { const b = BANGKU_UTARA[k]!, c = Math.cos(b.arah), s = -Math.sin(b.arah); tambah(nama, tubuh, baju, null, b.y, { tetap: { x: b.x + c * 0.36 - s * sisi * 0.4, z: b.z + s * 0.36 + c * sisi * 0.4, arah: b.arah, klip: SANTAI_DUDUK } }) }
  duduk('bangku-1', 'orang-pendek', '#4F7FA8', 0, 1); duduk('bangku-2', 'orang-hijab', '#FFD98A', 0, -1); duduk('bangku-3', 'orang-topi', '#FFFFFF', 1, 1); duduk('bangku-4', 'orang-panjang', '#8CC8ED', 5, -1); duduk('bangku-5', 'orang-hijab', '#E0F1FB', 7, 1)
  MEJA_KAFE.forEach(([x, z], i) => { if (i !== 1) tambah(`kafe-${i}a`, 'orang-pendek', i ? '#FFFFFF' : '#2F8FCB', null, 0.03, { tetap: { x: x - 0.85, z, arah: 0, klip: SANTAI_DUDUK } }); tambah(`kafe-${i}b`, 'orang-hijab', '#D8E2E9', null, 0.03, { tetap: { x: x + 0.85, z, arah: Math.PI, klip: SANTAI_DUDUK } }) })
  const diri = (nama: string, tubuh: Tubuh, baju: string, x: number, z: number, arah: number, y: number, bawa: Bawa = null) => tambah(nama, tubuh, baju, bawa, y, { tetap: { x, z, arah, klip: SANTAI } })
  diri('petugas', 'orang-topi', '#2B5D8A', 4, -49.4, -Math.PI / 2, Y_PERON); diri('tunggu-1', 'orang-panjang', '#FFFFFF', -14.4, -51.6, -Math.PI / 2, Y_PERON, 'koper'); diri('tunggu-2', 'orang-pendek', '#CFE8F8', 11.4, -52.3, -1.4, Y_PERON, 'ransel')
  diri('plaza-1', 'orang-hijab', '#6EC6F0', PLAZA.x0 + 2.2, -46.2, 0.2, 0.04); diri('plaza-2', 'orang-panjang', '#FFFFFF', PLAZA.x0 + 3.1, -46.3, Math.PI - 0.1, 0.04, 'koper')
  return h
}
let simpanan: OrangUtara[] | null = null
export const orangUtara = (): readonly OrangUtara[] => (simpanan ??= susun())

const A: Titik = { x: 0, z: 0, arah: 0 }, C: Titik = { x: 0, z: 0, arah: 0 }
/** Mengisi `keluar`; hasilnya false bila orangnya sedang tidak terlihat (di dalam balai atau kereta). */
export function letakOrangUtara(o: OrangUtara, i: number, t: number, keluar: Keadaan, durasi: readonly number[]): boolean {
  if (o.tetap) { const k = o.tetap; keluar.x = k.x; keluar.z = k.z; keluar.arah = k.arah; keluar.klip = klipDiam(9500 + i, t, k.klip); keluar.langkah = 0; keluar.fase = (t / durasi[keluar.klip]! + i * 0.37) % 1; return true }
  keluar.klip = KLIP.jalan
  let j: ReturnType<typeof buatJalan>, d: number, v: number, putar = false
  if (o.keliling) { const k = o.keliling, n = t / k.lama + k.mula; j = k.jalan; d = (n - Math.floor(n)) * j.panjang; v = j.panjang / k.lama; putar = true; keluar.fase = (n * Math.round(j.panjang / 1.4)) % 1 }
  else {
    const s = o.sekali!, u = (((t - s.mulai) % JADWAL.ulang) + JADWAL.ulang) % JADWAL.ulang; if (u >= s.lama) return false
    j = s.jalan; const ta = Math.min(s.laju / PERCEPATAN, s.lama / 2), vm = ta * PERCEPATAN
    d = u < ta ? (PERCEPATAN * u * u) / 2 : u > s.lama - ta ? j.panjang - (PERCEPATAN * (s.lama - u) ** 2) / 2 : (vm * ta) / 2 + vm * (u - ta); v = u < ta ? PERCEPATAN * u : u > s.lama - ta ? PERCEPATAN * (s.lama - u) : vm
    keluar.fase = (d / 1.4) % 1
  }
  const e = 0.25, L = j.panjang; j.titik(putar ? (d + e) % L : Math.min(L, d + e), A); j.titik(putar ? (d - e + L) % L : Math.max(0, d - e), C)
  const arah = Math.atan2(-(A.z - C.z), A.x - C.x); keluar.arah += sisaSudut(arah - keluar.arah); j.titik(d, A); keluar.x = A.x; keluar.z = A.z; keluar.langkah = kuatLangkah(v)
  return true
}
