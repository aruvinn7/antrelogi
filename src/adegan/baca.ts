import type { Rekaman, TahapPenumpang } from '../mesin/tipe'

/** Membaca Rekaman pada waktu t. Tidak menghitung angka hasil; hanya mencari siapa ada di mana. */

export const TAHAP: readonly TahapPenumpang[] = ['tiba', 'antre-checkin', 'checkin', 'turun', 'antre-keamanan', 'baki', 'pindai', 'ambil', 'naik', 'tunggu', 'naik-pesawat']

/** 'checkin' = semua antrean check-in; angka 0-7 = antrean loket 1-8 (menurut loket yang akhirnya melayani). */
export type TempatAntre = 'checkin' | 'keamanan' | number

export interface Antrean {
  /** penumpang menurut urutan dilayani */
  orang: Int32Array
  /** saat dilayani, urut naik, sejajar dengan `orang` */
  layan: Float64Array
  /** saat masuk, sejajar dengan `orang` (tidak selalu urut) */
  masuk: Float64Array
  /** saat masuk, diurutkan */
  masukUrut: Float64Array
}
export interface Pembaca {
  checkin: Antrean
  /** banyak antrean: satu per loket. Satu antrean: kosong */
  perLoket: readonly Antrean[]
  keamanan: Antrean
  /** tempat orang di antreannya; -1 = tidak mengantre */
  urutCheckin: Int32Array
  urutKeamanan: Int32Array
}

export function buatAntrean(orang: number[], masuk: (i: number) => number, layan: (i: number) => number): Antrean {
  orang.sort((a, b) => layan(a) - layan(b) || masuk(a) - masuk(b) || a - b)
  const m = Float64Array.from(orang, masuk)
  return { orang: Int32Array.from(orang), layan: Float64Array.from(orang, layan), masuk: m, masukUrut: m.slice().sort() }
}

/** Banyaknya isi larik urut yang ≤ x. */
export function cacah(a: Float64Array, x: number): number {
  let lo = 0, hi = a.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m]! <= x) lo = m + 1; else hi = m }
  return lo
}

const simpanan = new WeakMap<Rekaman, Pembaca>()

/** Lookup antrean, disusun sekali per rekaman. */
export function pembaca(r: Rekaman): Pembaca {
  let p = simpanan.get(r)
  if (p) return p
  const w = r.waktu, mc = w['antre-checkin'], lc = w.checkin, mk = w['antre-keamanan'], lk = w.baki
  const semua: number[] = [], aman: number[] = [], loket: number[][] = Array.from({ length: 8 }, () => [])
  for (let i = 0; i < r.jumlah; i++) {
    if (mc[i]! >= 0 && lc[i]! >= 0) { semua.push(i); loket[r.loket[i]!]?.push(i) }
    if (mk[i]! >= 0 && lk[i]! >= 0) aman.push(i)
  }
  const buatC = (o: number[]) => buatAntrean(o, (i) => mc[i]!, (i) => lc[i]!)
  const keamanan = buatAntrean(aman, (i) => mk[i]!, (i) => lk[i]!)
  const checkin = buatC(semua), perLoket = loket.map(buatC)
  const urut = (q: readonly Antrean[]) => { const u = new Int32Array(r.jumlah).fill(-1); for (const a of q) a.orang.forEach((o, k) => { u[o] = k }); return u }
  p = { checkin, perLoket, keamanan, urutCheckin: urut(r.kendali.antrean === 'satu' ? [checkin] : perLoket), urutKeamanan: urut([keamanan]) }
  simpanan.set(r, p)
  return p
}

/** Tahap penumpang i pada t; null sebelum tiba. */
export function tahapPada(r: Rekaman, i: number, t: number): TahapPenumpang | null {
  for (let k = TAHAP.length - 1; k >= 0; k--) if (r.waktu[TAHAP[k]!][i]! <= t) return TAHAP[k]!
  return null
}

const urutDi = (a: Antrean, k: number, t: number): number => {
  if (k < 0 || !(a.masuk[k]! <= t && t < a.layan[k]!)) return -1
  let n = 0
  // Yang dilayani lebih dulu tetapi belum datang (loket tutup, orang pindah) belum dihitung
  for (let j = cacah(a.layan, t); j < k; j++) if (a.masuk[j]! <= t) n++
  return n
}

/** Banyaknya orang di depan i pada antrean yang sedang diikutinya; -1 bila ia tidak mengantre. */
export function urutanAntre(r: Rekaman, i: number, t: number): number {
  const p = pembaca(r), c = p.urutCheckin[i]!
  const u = c < 0 ? -1 : urutDi(r.kendali.antrean === 'satu' ? p.checkin : p.perLoket[r.loket[i]!]!, c, t)
  return u >= 0 ? u : urutDi(p.keamanan, p.urutKeamanan[i]!, t)
}

export function jumlahAntre(r: Rekaman, tempat: TempatAntre, t: number): number {
  const p = pembaca(r), a = tempat === 'checkin' ? p.checkin : tempat === 'keamanan' ? p.keamanan : p.perLoket[tempat]
  return a ? cacah(a.masukUrut, t) - cacah(a.layan, t) : 0
}
