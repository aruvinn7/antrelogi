import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Hasil, type Kendali } from '../mesin/tipe'
import { hampirSamaJumlah, hampirSamaMenit, orang, selisihBulat, selisihMenit, selisihOrang } from './format'
import type { BagianMetode } from './naskah'

/** Batas kontrol (PRD 5.1). */
export const BATAS = {
  penumpangPersen: { min: 70, maks: 140, langkah: 10 },
  loket: { min: 4, maks: 8, langkah: 1 },
  jalur: { min: 1, maks: 4, langkah: 1 },
  baki: { min: 1, maks: 4, langkah: 1 },
} as const

export const PRESET: { id: string; nama: string; kendali: Kendali }[] = [
  { id: 'biasa', nama: 'Pagi biasa', kendali: KENDALI_AWAL },
  { id: 'jadwal', nama: 'Jadwal petugas baru', kendali: { ...KENDALI_AWAL, jadwal: 'gelombang' } },
  { id: 'perbaikan', nama: 'Jadwal baru + tempat baki', kendali: KENDALI_PERBAIKAN },
  { id: 'mudik', nama: 'Musim mudik', kendali: { ...KENDALI_AWAL, penumpangPersen: 130 } },
  { id: 'tambah', nama: 'Tambah satu petugas', kendali: { ...KENDALI_AWAL, loket: 7 } },
]

export const samaKendali = (a: Kendali, b: Kendali) =>
  a.penumpangPersen === b.penumpangPersen && a.antrean === b.antrean && a.loket === b.loket && a.jadwal === b.jadwal && a.jalur === b.jalur && a.baki === b.baki

export const presetCocok = (k: Kendali) => PRESET.find((p) => samaKendali(p.kendali, k))

export interface BarisHasil {
  id: 'checkin' | 'keamanan' | 'terlambat'
  nama: string
  jenis: 'menit' | 'orang'
  ambil: (h: Hasil) => number
  selisih: (a: Hasil, b: Hasil) => string
  metode: BagianMetode
}
export const BARIS_HASIL: BarisHasil[] = [
  { id: 'checkin', nama: 'Tunggu check-in', jenis: 'menit', ambil: (h) => h.tungguCheckin, selisih: (a, b) => selisihMenit(a.tungguCheckin, b.tungguCheckin), metode: 'rumus' },
  { id: 'keamanan', nama: 'Tunggu keamanan', jenis: 'menit', ambil: (h) => h.tungguKeamanan, selisih: (a, b) => selisihMenit(a.tungguKeamanan, b.tungguKeamanan), metode: 'rumus' },
  { id: 'terlambat', nama: 'Terlambat ke gate', jenis: 'orang', ambil: (h) => h.terlambat, selisih: (a, b) => selisihOrang(a.terlambat, b.terlambat), metode: 'banding' },
]

/** Kalimat kesimpulan (PRD 5.3): jumlah terlambat, lalu paling banyak satu catatan. */
export function kesimpulan(awal: Hasil, baru: Hasil): string {
  const utama =
    Math.round(baru.terlambat) === 0
      ? 'Tidak ada penumpang yang terlambat.'
      : hampirSamaJumlah(awal.terlambat, baru.terlambat)
        ? 'Jumlah yang terlambat hampir sama dengan kondisi awal.'
        : `${orang(selisihBulat(awal.terlambat, baru.terlambat))} penumpang lebih ${baru.terlambat < awal.terlambat ? 'sedikit' : 'banyak'} yang terlambat.`
  const pindah =
    baru.tungguCheckin < awal.tungguCheckin && !hampirSamaMenit(awal.tungguCheckin, baru.tungguCheckin) && baru.tungguKeamanan > awal.tungguKeamanan && !hampirSamaMenit(awal.tungguKeamanan, baru.tungguKeamanan)
  return pindah ? `${utama} Check-in lebih singkat, tetapi antreannya pindah ke keamanan.` : utama
}

export const teksSimulator = {
  judul: 'Atur terminalnya, lalu bandingkan dengan kondisi awal.',
  belumBerubah: 'Ubah satu pengaturan untuk membandingkan.',
  menghitung: 'Menghitung…',
  gagal: 'Simulasi gagal dihitung.',
  gagalLama: 'Simulasi gagal dihitung. Hasil terakhir masih ditampilkan.',
  bakiTambahan: 'Tempat baki tambahan dianggap tidak butuh petugas baru.',
  loketPenuh: 'Semua loket sudah buka',
}
