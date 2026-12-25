/** Satu-satunya pemformat angka. Selisih dihitung dari nilai asli, lalu dibulatkan. */
const pemformat = [0, 1].map((d) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: d }))
const KOSONG = '–'

export const angka = (n: number, desimal: 0 | 1 = 0) => (Number.isFinite(n) ? pemformat[desimal]!.format(n) : KOSONG)
export const orang = (n: number) => angka(Math.round(n))
/** Rata-rata yang membulat ke 0 padahal kadang ada: "hampir 0", bukan "0". */
export const rataOrang = (r: { rata: number; maks: number }) => (Math.round(r.rata) === 0 && r.maks > 0 ? 'hampir 0' : orang(r.rata))
export const persen = (n: number) => (Number.isFinite(n) ? `${angka(Math.round(n))}%` : KOSONG)

/** Menit tanpa satuan: di bawah 10 satu desimal, selebihnya bulat. */
export const angkaMenit = (n: number) => angka(n, n < 10 ? 1 : 0)

export function menit(n: number): string {
  if (!Number.isFinite(n)) return KOSONG
  if (n < 1) return 'kurang dari 1 menit'
  const bulat = Math.round(n)
  if (bulat <= 60) return `${angkaMenit(n)} menit`
  const sisa = bulat % 60
  return `${angka(Math.floor(bulat / 60))} jam${sisa ? ` ${sisa} menit` : ''}`
}

/** Detik sejak 04.00 menjadi "06.30". */
export function jam(detik: number): string {
  const m = Math.floor(detik / 60) + 240
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`
}

export const rentang = (a: number, b: number) => `${angka(a)}–${angka(b)}`

const bedaKecil = (awal: number, baru: number) => {
  const dasar = Math.max(Math.abs(awal), Math.abs(baru) * 0.001)
  return dasar === 0 || Math.abs(baru - awal) / dasar < 0.1
}
/** Aturan "hampir sama" (PRD 4.1): selisih di bawah 10% atau di bawah 1 menit. */
export const hampirSamaMenit = (awal: number, baru: number) => Math.abs(baru - awal) < 1 || bedaKecil(awal, baru)
export const hampirSamaJumlah = (awal: number, baru: number) => Math.round(awal) === Math.round(baru) || bedaKecil(awal, baru)

export function selisihMenit(awal: number, baru: number): string {
  if (hampirSamaMenit(awal, baru)) return 'hampir sama'
  return `${menit(Math.abs(baru - awal))} lebih ${baru < awal ? 'singkat' : 'lama'}`
}
/** Orang dihitung dari angka yang tampil: 28 dan 4 harus berselisih 24, bukan 25. */
export const selisihBulat = (awal: number, baru: number) => Math.abs(Math.round(baru) - Math.round(awal))

export function selisihOrang(awal: number, baru: number): string {
  if (hampirSamaJumlah(awal, baru)) return 'hampir sama'
  return `${orang(selisihBulat(awal, baru))} orang lebih ${baru < awal ? 'sedikit' : 'banyak'}`
}
