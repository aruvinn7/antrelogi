export interface Istilah {
  id: string
  nama: string
  /** padanan, ikut dicari */
  lain?: string
  arti: string
  contoh: string
}

export const KETERANGAN_CONTOH = 'Angka di contoh sengaja bulat supaya mudah dihitung, bukan hasil simulasi.'

/** Daftar dari PRD 7.4, urut abjad. */
export const glosarium: Istilah[] = [
  { id: 'aliran', nama: 'Aliran', lain: 'throughput', arti: 'Jumlah orang atau koper yang selesai dilayani per jam.', contoh: '120 orang lewat dalam satu jam berarti alirannya 120.' },
  { id: 'aliran-nilai', nama: 'Aliran nilai', lain: 'value stream', arti: 'Seluruh perjalanan suatu barang atau orang, dipisah menjadi waktu dikerjakan dan waktu menunggu.', contoh: 'Baju dijahit 1 jam, tetapi menunggu giliran 3 hari.' },
  { id: 'pagi-contoh', nama: 'Pagi contoh', arti: 'Satu pagi simulasi yang diputar di terminal 3D.', contoh: 'Rata-ratanya 10 orang, tetapi di pagi contoh bisa 12.' },
  { id: 'permintaan', nama: 'Permintaan', lain: 'demand', arti: 'Jumlah orang yang perlu dilayani pada suatu waktu.', contoh: 'Pukul 12.00 ada 40 orang yang mau makan siang.' },
  { id: 'teori-antrean', nama: 'Teori antrean', lain: 'queueing theory', arti: 'Ilmu yang menghitung kenapa antrean muncul dan berapa lama orang menunggu.', contoh: 'Dipakai untuk menentukan jumlah kasir.' },
  { id: 'antrean-ular', nama: 'Antrean ular', arti: 'Satu antrean berkelok untuk beberapa loket.', contoh: 'Orang terdepan maju ke loket mana pun yang kosong.' },
  { id: 'apron', nama: 'Apron', arti: 'Tempat pesawat parkir di luar terminal.', contoh: 'Kereta koper berhenti di sini.' },
  { id: 'asumsi', nama: 'Asumsi', arti: 'Nilai yang dipilih pembuat karena data nyatanya tidak ada.', contoh: 'Kebanyakan orang tiba 90 menit sebelum terbang.' },
  { id: 'baki', nama: 'Baki', arti: 'Wadah barang untuk melewati X-ray.', contoh: 'Laptop dan jaket ditaruh di baki.' },
  { id: 'bottleneck', nama: 'Bottleneck', lain: 'hambatan', arti: 'Langkah paling lambat yang membatasi seluruh aliran.', contoh: 'Leher botol: dituang lebih miring pun alirannya tetap kecil.' },
  { id: 'didahului', nama: 'Didahului', arti: 'Dilayani setelah orang yang datang lebih belakangan.', contoh: 'Baris sebelah bergerak lebih cepat daripada barismu.' },
  { id: 'data-simulasi', nama: 'Data simulasi', arti: 'Data buatan komputer, bukan catatan bandara nyata.', contoh: 'Penumpang di layar tidak pernah ada.' },
  { id: 'gate', nama: 'Gate', arti: 'Pintu dari ruang tunggu menuju pesawat.', contoh: 'Gate ditutup sebelum pesawat berangkat.' },
  { id: 'gelombang-kedatangan', nama: 'Gelombang kedatangan', arti: 'Saat banyak orang tiba hampir bersamaan.', contoh: 'Tiga penerbangan berdekatan membuat satu gelombang.' },
  { id: 'hukum-little', nama: 'Hukum Little', arti: 'Isi antrean sama dengan laju datang dikali lama menunggu.', contoh: '2 orang per menit × tunggu 5 menit = 10 orang.' },
  { id: 'jalur-keamanan', nama: 'Jalur keamanan', arti: 'Satu mesin X-ray beserta tempat menyiapkan baki dan mengambil barang.', contoh: 'Dua jalur buka berarti dua barisan pemeriksaan.' },
  { id: 'kereta-koper', nama: 'Kereta koper', arti: 'Gerobak yang membawa koper ke pesawat.', contoh: 'Kereta terakhir berangkat sebelum pesawat terbang.' },
  { id: 'koper-tertinggal', nama: 'Koper tertinggal', arti: 'Koper yang tiba setelah kereta terakhir berangkat. Di sini hampir tidak pernah, karena check-in tutup lebih dulu.', contoh: 'Kereta pergi pukul 06.00, kopernya tiba 06.02.' },
  { id: 'jam-petugas', nama: 'Jam petugas', arti: 'Jumlah petugas dikali lama bekerja.', contoh: '4 petugas × 3 jam = 12 jam petugas.' },
  { id: 'kapasitas', nama: 'Kapasitas', arti: 'Jumlah paling banyak yang sanggup dilayani per jam.', contoh: 'Loket yang butuh 3 menit per orang melayani 20 orang per jam.' },
  { id: 'kepekaan', nama: 'Kepekaan', lain: 'sensitivity', arti: 'Seberapa besar hasil berubah bila satu asumsi digeser sedikit.', contoh: 'Layanan 10% lebih lambat, lalu semuanya dihitung ulang.' },
  { id: 'kesibukan', nama: 'Kesibukan', lain: 'utilisasi', arti: 'Bagian waktu petugas yang dipakai melayani.', contoh: 'Melayani 45 dari 60 menit berarti 75%.' },
  { id: 'line-balancing', nama: 'Line balancing', arti: 'Membagi pekerjaan supaya tiap langkah sama cepat.', contoh: 'Menambah tempat baki supaya X-ray tidak menunggu.' },
  { id: 'loket', nama: 'Loket', arti: 'Meja petugas check-in.', contoh: 'Satu loket melayani satu rombongan.' },
  { id: 'm-m-c', nama: 'M/M/c', arti: 'Rumus antrean sederhana untuk beberapa loket.', contoh: 'Dipakai memeriksa apakah mesin menghitung dengan benar.' },
  { id: 'p95', nama: 'P95', arti: 'Batas yang tidak dilewati 95 dari 100 orang.', contoh: 'P95 20 menit: 5 dari 100 orang menunggu lebih lama.' },
  { id: 'rata-rata', nama: 'Rata-rata', arti: 'Jumlah semua nilai dibagi banyaknya.', contoh: 'Tunggu 2, 4, dan 9 menit: rata-ratanya 5.' },
  { id: 'rentang', nama: 'Rentang', arti: 'Nilai terkecil sampai terbesar dari beberapa pagi simulasi.', contoh: '12–15 menit dari 8 pagi.' },
  { id: 'simulator', nama: 'Simulator', arti: 'Program yang meniru kejadian supaya bisa dicoba tanpa risiko.', contoh: 'Menutup satu jalur keamanan tanpa mengganggu siapa pun.' },
  { id: 'sortir', nama: 'Sortir', arti: 'Memisahkan koper menurut penerbangan.', contoh: 'Koper ke kota yang sama naik kereta yang sama.' },
  { id: 'terlambat', nama: 'Terlambat', lain: 'ketinggalan pesawat', arti: 'Ditolak di loket karena check-in sudah tutup, atau tiba di gate setelah pintunya tutup.', contoh: 'Check-in tutup 06.30, gilirannya baru 06.35.' },
  { id: 'tutup-check-in', nama: 'Tutup check-in', lain: 'cut-off', arti: 'Batas akhir menyerahkan koper sebelum pesawat berangkat.', contoh: 'Terbang 07.00, check-in tutup 06.30.' },
  { id: 'jam-menunggu', nama: 'Jam menunggu semua orang', arti: 'Lama menunggu setiap orang, dijumlahkan.', contoh: '60 orang menunggu 10 menit = 10 jam.' },
  { id: 'selang-kepercayaan', nama: 'Selang kepercayaan', lain: 'confidence interval', arti: 'Kisaran tempat rata-rata sebenarnya kemungkinan besar berada.', contoh: 'Selisihnya 20, dengan selang 18 sampai 22.' },
  { id: 'simpangan', nama: 'Simpangan', lain: 'standar deviasi', arti: 'Seberapa jauh nilai biasanya menyebar dari rata-ratanya.', contoh: 'Rata-rata 90 menit, simpangan 30: kebanyakan antara 60 dan 120.' },
  { id: 'variasi-data', nama: 'Variasi data', lain: 'seed', arti: 'Satu susunan acak penumpang yang bisa diulang.', contoh: 'Nomor sama, penumpang sama, hasil sama.' },
  { id: 'waktu-tunggu', nama: 'Waktu tunggu', arti: 'Lama mengantre sebelum mulai dilayani.', contoh: 'Masuk antrean 06.00, dilayani 06.08: 8 menit.' },
]

glosarium.sort((a, b) => a.nama.localeCompare(b.nama, 'id'))

export const cariIstilah = (id: string) => glosarium.find((g) => g.id === id)

export function saringIstilah(kata: string): Istilah[] {
  const k = kata.trim().toLowerCase()
  return k ? glosarium.filter((g) => `${g.nama} ${g.lain ?? ''} ${g.arti}`.toLowerCase().includes(k)) : glosarium
}
