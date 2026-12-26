import { jamPetugasKendali, loketTiapBlok } from '../mesin/turunan'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Hasil, type Kendali } from '../mesin/tipe'
import { angka, orang } from './format'
import type { PosTur } from './naskah'

/** Batas tuas simulator. */
export const BATAS = {
  penumpangPersen: { min: 70, maks: 140, langkah: 10 },
  datangAwal: { min: -15, maks: 30, langkah: 15 },
  loket: { min: 4, maks: 8, langkah: 1 },
  jalur: { min: 1, maks: 4, langkah: 1 },
  baki: { min: 1, maks: 4, langkah: 1 },
} as const
/** Susunan petugas buatan pengunjung: loket buka tiap jam, 04.00 sampai 09.00. */
export const LOKET_JAM = { jumlah: 6, min: 1, maks: 8 } as const

/** Loket buka tiap jam menurut jadwal yang sedang berlaku. */
export const loketTiapJam = (k: Kendali): number[] => loketTiapBlok(k).filter((_, i) => i % 2 === 0)

const inti = (k: Kendali) => [k.penumpangPersen, k.antrean, k.jadwal, k.jadwal === 'sendiri' ? k.loketJam?.join('') : k.loket, k.jalur, k.baki, k.xray ?? 1, k.ban ?? 1, k.datangAwal ?? 0].join()
/** Isian yang kosong dianggap bernilai bawaan, dan isian yang tidak berlaku diabaikan. */
export const samaKendali = (a: Kendali, b: Kendali) => a === b || inti(a) === inti(b)
export const kendaliAwal = (k: Kendali) => samaKendali(k, KENDALI_AWAL)

export const PRESET: { id: string; nama: string; kendali: Kendali }[] = [
  { id: 'biasa', nama: 'Pagi biasa', kendali: KENDALI_AWAL },
  { id: 'jadwal', nama: 'Jadwal petugas baru', kendali: { ...KENDALI_AWAL, jadwal: 'gelombang' } },
  { id: 'perbaikan', nama: 'Jadwal baru + tempat baki', kendali: KENDALI_PERBAIKAN },
  { id: 'mudik', nama: 'Musim mudik', kendali: { ...KENDALI_AWAL, penumpangPersen: 130 } },
  { id: 'tambah', nama: 'Tambah satu petugas', kendali: { ...KENDALI_AWAL, loket: 7 } },
]
export const presetCocok = (k: Kendali) => PRESET.find((p) => samaKendali(p.kendali, k))

/** Satu tuas yang berbeda dari kondisi awal. `balik` mengembalikan tuas itu saja. */
export interface Ubahan {
  id: string
  pos: PosTur
  nama: string
  awal: string
  kini: string
  balik: Partial<Kendali>
}
export const NAMA_JADWAL: Record<Kendali['jadwal'], string> = { rata: 'Rata', gelombang: 'Ikut keramaian', sendiri: 'Susun sendiri' }
export const NAMA_ANTREAN: Record<Kendali['antrean'], string> = { banyak: 'Banyak antrean', satu: 'Satu antrean' }
export const teksDatang = (m: number) => (m === 0 ? 'seperti biasa' : `${angka(Math.abs(m))} menit lebih ${m > 0 ? 'awal' : 'mepet'}`)

export function daftarUbahan(k: Kendali): Ubahan[] {
  const a = KENDALI_AWAL
  const isi: Ubahan[] = []
  const catat = (beda: boolean, u: Ubahan) => beda && isi.push(u)
  catat(k.penumpangPersen !== a.penumpangPersen, { id: 'penumpang', pos: 'datang', nama: 'Jumlah penumpang', awal: `${a.penumpangPersen}%`, kini: `${k.penumpangPersen}%`, balik: { penumpangPersen: a.penumpangPersen } })
  catat((k.datangAwal ?? 0) !== 0, { id: 'datang', pos: 'datang', nama: 'Waktu datang', awal: teksDatang(0), kini: teksDatang(k.datangAwal ?? 0), balik: { datangAwal: 0 } })
  catat(k.antrean !== a.antrean, { id: 'antrean', pos: 'checkin', nama: 'Bentuk antrean', awal: NAMA_ANTREAN[a.antrean], kini: NAMA_ANTREAN[k.antrean], balik: { antrean: a.antrean } })
  catat(k.jadwal !== 'sendiri' && k.loket !== a.loket, { id: 'loket', pos: 'checkin', nama: 'Loket buka', awal: orang(a.loket), kini: orang(k.loket), balik: { loket: a.loket } })
  catat(k.jadwal !== a.jadwal, { id: 'jadwal', pos: 'jadwal', nama: 'Jadwal petugas', awal: NAMA_JADWAL[a.jadwal], kini: k.jadwal === 'sendiri' ? k.loketJam!.join(' ') : NAMA_JADWAL[k.jadwal], balik: { jadwal: a.jadwal, loket: k.jadwal === 'sendiri' ? a.loket : k.loket } })
  catat(k.jalur !== a.jalur, { id: 'jalur', pos: 'keamanan', nama: 'Jalur keamanan', awal: orang(a.jalur), kini: orang(k.jalur), balik: { jalur: a.jalur } })
  catat(k.baki !== a.baki, { id: 'baki', pos: 'keamanan', nama: 'Tempat baki per jalur', awal: orang(a.baki), kini: orang(k.baki), balik: { baki: a.baki } })
  catat((k.xray ?? 1) !== 1, { id: 'xray', pos: 'keamanan', nama: 'X-ray per jalur', awal: '1', kini: orang(k.xray ?? 1), balik: { xray: 1 } })
  catat((k.ban ?? 1) !== 1, { id: 'ban', pos: 'koper', nama: 'Laju ban koper', awal: 'biasa', kini: 'dua kali', balik: { ban: 1 } })
  return isi
}

/** Angkanya diukur mesin (docs/simulator.md). Dicek dari angka yang sudah dibulatkan, supaya sama dengan yang terbaca. */
export interface Tantangan {
  id: string
  nama: string
  tujuan: string
  penumpangPersen: number
  /** paling banyak terlambat */
  terlambat: number
  /** paling banyak jam petugas loket */
  jam: number
  /** dibuka setelah berhasil */
  pelajaran: string
}
export const TANTANGAN: Tantangan[] = [
  { id: 'biasa', nama: 'Pagi biasa', tujuan: 'Paling banyak 12 terlambat, petugas tetap 36 jam', penumpangPersen: 100, terlambat: 12, jam: 36, pelajaran: 'Satu perbaikan tidak cukup: setelah loketnya lancar, antreannya pindah ke keamanan.' },
  { id: 'mudik', nama: 'Musim mudik', tujuan: 'Paling banyak 75 terlambat, paling banyak 44 jam', penumpangPersen: 130, terlambat: 75, jam: 44, pelajaran: 'Saat sangat ramai, menambah loket saja malah memindahkan antreannya. Keamanannya perlu dibuka juga.' },
  { id: 'hemat', nama: 'Pagi hemat', tujuan: 'Lebih baik dari kondisi awal: paling banyak 40 terlambat, cukup 32 jam', penumpangPersen: 100, terlambat: 40, jam: 32, pelajaran: 'Jam petugas yang ditempatkan di saat ramai bisa mengalahkan jam yang lebih banyak tetapi disebar rata.' },
]
export const kendaliTantangan = (t: Tantangan): Kendali => ({ ...KENDALI_AWAL, penumpangPersen: t.penumpangPersen })
/** Yang masih menghalangi; null berarti tercapai. */
export function halangan(t: Tantangan, k: Kendali, h: Hasil): string | null {
  if (k.penumpangPersen !== t.penumpangPersen) return `Jumlah penumpangnya harus ${t.penumpangPersen}%`
  if ((k.datangAwal ?? 0) !== 0) return 'Waktu datangnya harus seperti biasa'
  const jam = jamPetugasKendali(k)
  if (jam > t.jam) return `${angka(jam)} jam petugas, batasnya ${t.jam}`
  const n = Math.round(h.terlambat)
  return n > t.terlambat ? `${orang(n)} terlambat, batasnya ${t.terlambat}` : null
}

export const jamPetugasAwal = jamPetugasKendali(KENDALI_AWAL)

export const teksSimulator = {
  menghitung: 'Menghitung',
  gagal: 'Simulasi gagal dihitung.',
  gagalLama: 'Simulasi gagal dihitung. Hasil terakhir masih ditampilkan.',
  bakiTambahan: 'Tempat baki tambahan dianggap tidak butuh petugas baru.',
  jamPetugas: 'Jam petugas hanya menghitung loket. Jalur, tempat baki, dan X-ray tambahan dianggap tidak butuh petugas baru.',
  loketPenuh: 'Semua loket sudah buka sepanjang pagi.',
}
