import { denah, type Jalan } from '../adegan/denah'
import type { Rekaman } from '../mesin/tipe'
import { letakKoperTertinggal, letakTerlambat } from '../adegan/tertinggal'
import { jumlahKoperTertinggal, jumlahTerlambat, susunTunggu, tungguTerlama, type Tunggu } from './antrean'

/** x, z dalam meter (docs/kontrak.md). w = kelompok warna 0..4 menurut lama menunggu; -1 = tidak sedang mengantre. */
export interface Titik {
  x: number
  z: number
  w: number
}
export interface Antrean {
  /** tunggu paling lama di antara yang sedang mengantre, sama dengan titik di adegan 3D */
  menit: number
  /** orang yang tidak muat digambar */
  lebih: number
}
export interface IsiDenah {
  /** semua penumpang; mereka tidak pernah turun ke lantai 1 */
  l2: Titik[]
  koper: Titik[]
  antreCheckin: Antrean | null
  antreKeamanan: Antrean | null
  terlambat: number
  koperTertinggal: number
}

/** Tempat ke-0 sampai ke-(n-1) di zona yang tertinggal; yang tidak muat hanya ada di hitungannya. */
export function letakTertinggal(n: number, letak: typeof letakTerlambat): Titik[] {
  const hasil: Titik[] = []
  const q = { x: 0, z: 0, arah: 0 }
  for (let i = 0; i < n && letak(i, q); i++) hasil.push({ x: q.x, z: q.z, w: -1 })
  return hasil
}

const ULAR = denah.jalan('antre-tunggal')
const KEAMANAN = denah.jalan('antre-keamanan')
const BARIS = Array.from({ length: 8 }, (_, i) => denah.jalan(`antre-loket${i + 1}`))
/** Jarak antarorang di denah, meter; sedikit lebih rapat daripada titiknya supaya antrean terbaca sebagai barisan. */
const JARAK = 1.05

/** Letak orang ke-n dari depan; null bila tidak muat. */
function diAntrean(j: Jalan, n: number, w: number): Titik | null {
  const jarak = j.panjang - n * JARAK
  if (jarak < 0) return null
  const t = { x: 0, z: 0, arah: 0 }
  j.titik(jarak, t)
  return { x: t.x, z: t.z, w }
}
/** Satu titik per 1,1 meter bangku, dua sisi. */
const KURSI = denah.semuaBenda
  .filter((b) => /^kursi\d/.test(b.id))
  .flatMap((b) => Array.from({ length: Math.floor((b.z1 - b.z0) / 1.1) }, (_, k) => [b.x0 + 0.2, b.x1 - 0.2].map((x) => ({ x, z: b.z0 + 0.55 + k * 1.1 }))).flat())
const MASUK = denah.jalan('masuk')
const LANGSUNG = denah.jalan('langsung')
const KE_KEAMANAN = denah.jalan('ke-keamanan')
const KE_TUNGGU = denah.jalan('ke-tunggu')
/** Orang ke-i pada bagian p (0..1) sebuah jalan, digeser sedikit supaya tidak berbaris di satu garis. */
function diJalan(j: Jalan, p: number, i: number): Titik {
  const t = { x: 0, z: 0, arah: 0 }
  j.titik(Math.min(1, Math.max(0, p)) * j.panjang, t)
  return { x: t.x, z: t.z + (((i * 7) % 5) - 2) * 0.25, w: -1 }
}

/** Pusat kelompok warna: 0, 5, 10, 15, dan 20 menit ke atas. */
export const kelompokWarna = (detik: number) => (detik >= 1200 ? 4 : Math.min(3, Math.floor(detik / 300 + 0.5)))

const simpanan = new WeakMap<Rekaman, { checkin: Tunggu; keamanan: Tunggu }>()
function tungguRekaman(r: Rekaman) {
  let q = simpanan.get(r)
  if (!q) simpanan.set(r, (q = { checkin: susunTunggu(r, 'antre-checkin', 'checkin'), keamanan: susunTunggu(r, 'antre-keamanan', 'baki') }))
  return q
}

/** Posisi semua orang pada detik t, seluruhnya dari rekaman mesin. */
export function isiDenah(r: Rekaman, t: number): IsiDenah {
  const w = r.waktu
  const l2: Titik[] = []
  const ci: number[] = []
  const ka: number[] = []
  for (let i = 0; i < r.jumlah; i++) {
    const tiba = w.tiba[i]!
    if (tiba > t) continue
    if (t < w.turun[i]!) {
      const loket = denah.loket[r.loket[i]!]
      if (loket && t >= w.checkin[i]! && w.checkin[i]! >= 0) l2.push({ x: (loket.x0 + loket.x1) / 2, z: -9.2, w: -1 })
      else if (loket && t >= w['antre-checkin'][i]!) ci.push(i)
      else l2.push(diJalan(MASUK, (t - tiba) / 25, i))
    } else if (t < w['antre-keamanan'][i]!) l2.push(diJalan(r.loket[i]! < 0 ? LANGSUNG : KE_KEAMANAN, (t - w.turun[i]!) / (w['antre-keamanan'][i]! - w.turun[i]!), i))
    else if (t < w.baki[i]!) ka.push(i)
    else if (t < w.naik[i]!) {
      const n = r.jalur[i]!
      const xray = denah.benda(`xray${n + 1}`)
      const x = t < w.pindai[i]! ? xray.x0 - 4.8 + Math.max(0, r.tempatBaki[i]!) * 1.3 : t < w.ambil[i]! ? (xray.x0 + xray.x1) / 2 : xray.x1 + 0.8 + Math.max(0, r.tempatAmbil[i]!) * 1.5
      l2.push({ x, z: denah.jalurKeamanan[n]!.titikSudut[0]![1], w: -1 })
    } else if (t < w.tunggu[i]!) l2.push(diJalan(KE_TUNGGU, (t - w.naik[i]!) / (w.tunggu[i]! - w.naik[i]!), i))
    else if (!r.terlambat[i] && !(w['naik-pesawat'][i]! <= t)) {
      l2.push({ ...KURSI[(i * 7) % KURSI.length]!, w: -1 })
    }
  }

  let lebihCi = 0
  const perLoket = new Map<number, number>()
  ci.sort((a, b) => w.checkin[a]! - w.checkin[b]!)
  ci.forEach((i, n) => {
    const warna = kelompokWarna(t - w['antre-checkin'][i]!)
    let titik: Titik | null
    if (r.kendali.antrean === 'satu') titik = diAntrean(ULAR, n, warna)
    else {
      const loket = r.loket[i]!
      const k = perLoket.get(loket) ?? 0
      perLoket.set(loket, k + 1)
      titik = diAntrean(BARIS[loket]!, k, warna)
    }
    if (titik) l2.push(titik)
    else lebihCi++
  })
  let lebihKa = 0
  ka.sort((a, b) => w.baki[a]! - w.baki[b]!)
  ka.forEach((i, n) => {
    const titik = diAntrean(KEAMANAN, n, kelompokWarna(t - w['antre-keamanan'][i]!))
    if (titik) l2.push(titik)
    else lebihKa++
  })
  const tunggu = tungguRekaman(r)
  const ringkas = (d: number[], q: Tunggu, lebih: number): Antrean | null => (d.length ? { menit: tungguTerlama(q, t), lebih } : null)
  const terlambat = jumlahTerlambat(r, t), koperTertinggal = jumlahKoperTertinggal(r, t)
  l2.push(...letakTertinggal(terlambat, letakTerlambat))
  // Yang di depan digambar terakhir supaya tidak tertutup
  l2.sort((a, b) => a.z - b.z)
  return { l2, koper: [...letakKoper(r, t), ...letakTertinggal(koperTertinggal, letakKoperTertinggal)], terlambat, koperTertinggal, antreCheckin: ringkas(ci, tunggu.checkin, lebihCi), antreKeamanan: ringkas(ka, tunggu.keamanan, lebihKa) }
}

function letakKoper(r: Rekaman, t: number): Titik[] {
  const k = r.waktuKoper
  const hasil: Titik[] = []
  const tumpuk = Array<number>(8).fill(0)
  for (let i = 0; i < r.jumlah; i++) {
    const turun = k['turun-konveyor'][i]!
    if (!(turun <= t)) continue
    if (t < k.sortir[i]!) {
      const p = (t - turun) / (k.sortir[i]! - turun)
      const maju = denah.benda('ban-maju'), sortir = denah.benda('ban-sortir')
      const x = (maju.x0 + maju.x1) / 2, z = (sortir.z0 + sortir.z1) / 2, tujuan = denah.kereta[r.penerbangan[i]! % denah.kereta.length]!
      hasil.push(p < 0.4 ? { x, z: maju.z0 + (p / 0.4) * (z - maju.z0), w: -1 } : { x: x + ((p - 0.4) / 0.6) * ((tujuan.x0 + tujuan.x1) / 2 - x), z, w: -1 })
    } else if (k.kereta[i]! > t) {
      const f = r.penerbangan[i]! % denah.kereta.length
      const n = tumpuk[f]!++
      const g = denah.kereta[f]!
      if (n < 8) hasil.push({ x: g.x0 + 0.4 + (n % 4) * 0.55, z: g.z0 + 0.4 + Math.floor(n / 4) * 0.8, w: -1 })
    }
  }
  return hasil
}
