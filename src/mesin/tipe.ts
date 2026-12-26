/** Kontrak antara mesin, antarmuka, dan adegan 3D. Waktu dalam detik sejak 04.00. */

/** Kontrol simulator (PRD bagian 5.1). */
export interface Kendali {
  /** 70 sampai 140 */
  penumpangPersen: number
  antrean: 'banyak' | 'satu'
  /** loket buka rata-rata, 4 sampai 8 */
  loket: number
  /** 'sendiri' = loketJam, disusun pengunjung */
  jadwal: 'rata' | 'gelombang' | 'sendiri'
  /** loket buka tiap jam 04.00-09.00 (6 isian, 1 sampai 8); hanya bila jadwal 'sendiri', dan `loket` diabaikan */
  loketJam?: readonly number[]
  /** jalur keamanan buka, 1 sampai 4 */
  jalur: number
  /** tempat baki per jalur, 1 sampai 4 */
  baki: number
  /** mesin X-ray per jalur; tanpa isian = 1 */
  xray?: 1 | 2
  /** pengali laju ban koper; tanpa isian = 1 */
  ban?: 1 | 2
  /** penumpang datang sekian menit lebih awal (negatif = lebih mepet): -15, 0, 15, 30; tanpa isian = 0 */
  datangAwal?: number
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
  /** ketinggalan pesawat karena mengantre; `ditolak` = bagiannya yang baru dipanggil ke loket sesudah check-in tutup */
  terlambat: number
  ditolak: number
  /** jam yang dihabiskan semua orang untuk mengantre di check-in dan keamanan */
  jamMenunggu: number
  koperTertinggal: number
  /** orang yang belum selesai saat simulasi berakhir */
  masihMengantre: number
  jamPetugas: number
  /** jam kerja semua loket sesudah jadwalnya tutup pukul 10.00, untuk menghabiskan antrean; 0 bila kurang dari 0,5. Di luar jamPetugas */
  jamLembur: number
  /** titik grafik tiap 5 menit: orang yang mengantre */
  grafik: { menit: number; checkin: number; keamanan: number }[]
  /** Bahan pos simulator (docs/simulator.md). Per jam berarti orang per jam. */
  pos: HasilPos
}

export interface HasilPos {
  /** ORANG yang datang dalam tiap 30 menit dari 04.00, 12 isian (kalikan 2 untuk orang per jam) */
  datang: { semua: number[]; berkoper: number[] }
  /** kesanggupan loket tiap 30 menit (orang per jam), loket buka, dan bagian waktu loket terpakai 0-1 sepanjang pagi; tungguMaks dalam menit */
  checkin: { sanggup: number[]; loket: number[]; terpakai: number; tungguMaks: number }
  /** orang per jam, semua jalur. `sanggup` = tiap langkah bila bekerja sendirian; `aliran` = seluruh jalur bila antreannya tidak pernah habis (tabel ALIRAN_JENUH);
   * `lewat` = yang benar-benar lewat pada jam tersibuk; `tiba` = ORANG yang tiba di antrean keamanan tiap 30 menit, 12 isian (kalikan 2). tungguP95 dalam menit */
  keamanan: { sanggup: { baki: number; xray: number; ambil: number }; aliran: number; lewat: number; tiba: number[]; tungguP95: number }
  /** menit rata-rata satu koper: menunggu pemiliknya antre, dan dikerjakan sampai kereta (sejak dipanggil ke loket); `keKereta` = dari selesai di loket sampai tiba di kereta, definisi yang sama dengan tur; koper semuanya. Hanya koper yang diterima di loket; perjalanan = menunggu + dikerjakan */
  koper: { perjalanan: number; menunggu: number; dikerjakan: number; keKereta: number; jumlah: number }
  /** per penerbangan (8): menit terbang sejak 04.00, penumpang, terlambat */
  gate: { terbang: number; penumpang: number; terlambat: number }[]
  /** rata-rata menit yang dihabiskan penumpang terlambat untuk mengantre di tiap titik; 0 bila tidak ada yang terlambat */
  sebabTerlambat: { checkin: number; keamanan: number }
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
  /** 1 = ditolak di loket karena check-in sudah tutup, termasuk yang memang datang sesudahnya */
  ditolak: Uint8Array
  /** jumlah loket buka tiap 30 menit */
  loketBuka: Uint8Array
  /** bagian waktu yang terpakai (0-1) di jalur keamanan pertama, per 10 menit */
  kesibukan: { baki: Float32Array; xray: Float32Array; ambil: Float32Array }
}

export type TahapPenumpang = 'tiba' | 'antre-checkin' | 'checkin' | 'turun' | 'antre-keamanan' | 'baki' | 'pindai' | 'ambil' | 'naik' | 'tunggu' | 'naik-pesawat'
export type TahapKoper = 'serah' | 'turun-konveyor' | 'pindai-koper' | 'sortir' | 'kereta'

/** Sakelar tur, menang atas isian yang sama di Kendali: X-ray kedua per jalur, ban koper dua kali lebih cepat. */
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
