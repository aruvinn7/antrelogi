/** Kontrak antara mesin, antarmuka, dan adegan 3D. Waktu dalam detik sejak 04.00. */

/** Kontrol simulator (PRD bagian 5.1). */
export interface Kendali {
  /** 70 sampai 140 */
  penumpangPersen: number
  antrean: 'banyak' | 'satu'
  /** loket buka rata-rata, 4 sampai 8 */
  loket: number
  jadwal: 'rata' | 'gelombang'
  /** jalur keamanan buka, 1 sampai 4 */
  jalur: number
  /** tempat baki per jalur, 1 sampai 4 */
  baki: number
}

export const KENDALI_AWAL: Kendali = { penumpangPersen: 100, antrean: 'banyak', loket: 6, jadwal: 'rata', jalur: 2, baki: 2 }
/** Jadwal gelombang + tempat baki. Antrean tetap banyak: antrean tunggal sedikit lebih lama karena jalan ke loket lebih jauh. */
export const KENDALI_PERBAIKAN: Kendali = { penumpangPersen: 100, antrean: 'banyak', loket: 6, jadwal: 'gelombang', jalur: 2, baki: 3 }

/** Rata-rata dari semua variasi. Waktu tunggu dalam menit. */
export interface Hasil {
  jumlahVariasi: number
  penumpang: number
  tungguCheckin: number
  tungguCheckinP95: number
  disalipPersen: number
  tungguKeamanan: number
  terlambat: number
  koperTertinggal: number
  /** orang yang belum selesai saat simulasi berakhir */
  masihMengantre: number
  jamPetugas: number
  /** titik grafik tiap 5 menit: orang yang mengantre */
  grafik: { menit: number; checkin: number; keamanan: number }[]
}

/** Satu pagi contoh untuk adegan 3D. Satu isi per penumpang; NaN berarti tahap itu dilewati. */
export interface Rekaman {
  seed: number
  kendali: Kendali
  /** sakelar tur yang dipakai saat merekam */
  coba?: Coba
  akhir: number
  jumlah: number
  /** saat masuk ke tiap tahap */
  waktu: Record<TahapPenumpang, Float32Array>
  /** saat koper masuk ke tiap tahap */
  waktuKoper: Record<TahapKoper, Float32Array>
  /** indeks tempat, -1 bila tidak dipakai */
  /** indeks denah, 0 = loket 1 */
  loket: Int8Array
  /** nomor urut buka, 0 = jalur yang pertama dibuka; terjemahkan ke denah dengan jalurDenah() di adegan */
  jalur: Int8Array
  tempatBaki: Int8Array
  tempatAmbil: Int8Array
  penerbangan: Uint8Array
  terlambat: Uint8Array
  /** jumlah loket buka tiap 30 menit */
  loketBuka: Uint8Array
  /** bagian waktu yang terpakai (0-1) di jalur keamanan pertama, per 10 menit */
  kesibukan: { baki: Float32Array; xray: Float32Array; ambil: Float32Array }
}

export type TahapPenumpang = 'tiba' | 'antre-checkin' | 'checkin' | 'turun' | 'antre-keamanan' | 'baki' | 'pindai' | 'ambil' | 'naik' | 'tunggu' | 'naik-pesawat'
export type TahapKoper = 'serah' | 'turun-konveyor' | 'pindai-koper' | 'sortir' | 'kereta'

/** Sakelar tur yang tidak ada di simulator: X-ray kedua per jalur, ban koper dua kali lebih cepat. */
export interface Coba {
  xray?: 2
  ban?: 2
}

/** Pesan ke dan dari Worker. `id` dipakai untuk membuang jawaban lama. */
export type Permintaan = { id: number; jenis: 'hasil'; kendali: Kendali; variasi: number } | { id: number; jenis: 'rekaman'; kendali: Kendali; seed: number; coba?: Coba }
export type Jawaban = { id: number; jenis: 'hasil'; hasil: Hasil } | { id: number; jenis: 'rekaman'; rekaman: Rekaman } | { id: number; jenis: 'galat'; pesan: string }

/** Diekspor oleh src/mesin/klien.ts; berjalan di Worker. */
export interface KlienMesin {
  hasil(kendali: Kendali, variasi?: number): Promise<Hasil>
  rekaman(kendali: Kendali, seed?: number, coba?: Coba): Promise<Rekaman>
  tutup(): void
}
