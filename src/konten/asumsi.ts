import type { Temuan } from './temuan'
import { BAWAAN, JARAK_ANTREAN_TUNGGAL } from '../mesin/data'

/** Loket terdekat sampai terjauh, detik, dibulatkan; dari denah. */
const jarak = { min: Math.round(Math.min(...JARAK_ANTREAN_TUNGGAL)), maks: Math.round(Math.max(...JARAK_ANTREAN_TUNGGAL)) }

/** Nilai masukan mesin, disalin dari docs/mesin-dan-data.md bagian 3, 5, dan 6. Bukan angka hasil. */
export const nilaiAsumsi = {
  xrayDetikPerBaki: 7,
  xrayBatasDetik: 13,
  xrayContohTerbalikDetik: 15,
  jalanKeLoketDetik: BAWAAN.gantiOrang,
  jalanSatuAntreanDetik: jarak,
  gateTutupMenit: BAWAAN.tutupGerbang,
  checkinTutupMenit: BAWAAN.tutupCheckin,
  tolakDetik: BAWAAN.tTolak,
  /** batas kelompok T8: yang tiba lebih awal dari ini hampir tidak pernah terlambat (tests/konten) */
  tibaAmanMenit: 60,
  berkoperPersen: 55,
}

/**
 * Tinjauan model, di luar temuan.json. Sumber: docs/percobaan/mesin/tinjauan.mjs, ditulis di docs/mesin-dan-data.md 5.5.
 * Bila mesinnya berubah, jalankan ulang skrip itu lalu perbarui angka di sini.
 */
export const tinjauan = {
  /** kursi terisi dan lama layanan ikut berubah dari hari ke hari; ragamnya asumsi */
  hariBeragam: { kursiPersen: { min: 75, maks: 95 }, layananPersen: 7, awal: 53, jadwal: 25, jadwalBaki: 20, pagiMembaik: 200, pagi: 200, turunPersen: 52, turunPersenDiSini: 68 },
  /** selisih berpasangan awal dikurangi jadwal baru, 40 pagi, selang kepercayaan 95% */
  selisihTerlambat: { rata: 30.1, min: 27.5, maks: 32.7 },
  /** satu antrean dikurangi banyak antrean */
  selisihTungguDetik: 26,
  /** loket yang tutup menyelesaikan orang terakhirnya: menit petugas di luar jadwal, sepagi */
  lewatJadwalMenit: 10,
  /** kedatangan tersibuk pada rata-rata 40 pagi, orang per jam dalam setengah jam 05.00-05.30; sama dengan simulator dan grafik (tests/konten) */
  datangTersibuk: 370,
  /** orang memilih antrean tanpa melihat panjangnya, 40 pagi (tests/konten) */
  asalPilihTerlambat: 70,
  /** penumpang berkoper di setengah jam tersibuk, orang per jam (tests/konten) */
  berkoperTersibuk: 203,
  /** penumpang berkoper sepagi, rata-rata (tests/konten) */
  berkoperSepagi: 669,
}

/** Orang datang per jam: setengah jam tersibuk, dan rata-rata sepagi 04.00-10.00. Dipakai tur, metodologi, dan garis grafik. */
export const lajuDatang = (t: Temuan) => ({ puncak: tinjauan.datangTersibuk, rata: t.T5.nilai.total / 6 })

export interface BarisAsumsi {
  hal: string
  nilai: string
  /** S = bersumber, A = asumsi */
  dasar: 'S' | 'A'
  catatan?: string
  sumber?: { nama: string; url: string }
}
const S1 = { nama: 'arXiv 2505.05717', url: 'https://arxiv.org/pdf/2505.05717' }
const S2 = { nama: 'Jurnal STTKD', url: 'https://jurnal.sttkd.ac.id/index.php/jgh/article/view/1529' }
const S3 = { nama: 'Janssen dkk., 2020', url: 'https://www.mdpi.com/2226-4310/7/6/69' }
const S6 = { nama: 'Bisnis.com, aturan Lion Air 2021', url: 'https://ekonomi.bisnis.com/read/20211116/98/1466794/penumpang-lion-air-perhatikan-ini-jika-tak-ingin-ketinggalan-pesawat' }
const S5 = { nama: 'PolyU, bahan ajar', url: 'https://www.polyu.edu.hk/aae/AAEVirtualLab/modules/terminal-operations/baggage.html' }

export const tabelAsumsi: { judul: string; baris: BarisAsumsi[] }[] = [
  {
    judul: 'Jadwal dan kedatangan',
    baris: [
      { hal: 'Penerbangan', nilai: '06.15, 06.30, 07.00, 07.15, 09.00, 09.15, 09.45, 10.00', dasar: 'A' },
      { hal: 'Penumpang per pesawat', nilai: '153 orang (180 kursi, terisi 85%)', dasar: 'A' },
      { hal: 'Tiba sebelum terbang', nilai: 'rata-rata 90 menit, simpangan 30, batas 20–230', dasar: 'A', catatan: 'Bentuk sebarannya mengikuti sumber', sumber: S1 },
      { hal: 'Membawa koper', nilai: '55 dari 100 orang, satu koper per orang', dasar: 'A' },
    ],
  },
  {
    judul: 'Check-in',
    baris: [
      { hal: 'Lama melayani', nilai: 'rata-rata 161 detik, simpangan 51,5, batas 58–275', dasar: 'S', catatan: 'Diukur pada 120 penumpang domestik di Bali', sumber: S2 },
      { hal: 'Jalan dari antrean ke loket', nilai: `${BAWAAN.gantiOrang} detik di banyak antrean; ${jarak.min}–${jarak.maks} detik di satu antrean`, dasar: 'A', catatan: 'Jaraknya dihitung dari denah' },
      { hal: 'Check-in ditutup', nilai: `${BAWAAN.tutupCheckin} menit sebelum terbang`, dasar: 'S', sumber: S6 },
      { hal: 'Menolak yang datang sesudah tutup', nilai: `${BAWAAN.tTolak} detik di loket`, dasar: 'A' },
      { hal: 'Memilih antrean', nilai: 'yang orangnya paling sedikit, lalu tidak pindah', dasar: 'A' },
    ],
  },
  {
    judul: 'Keamanan',
    baris: [
      { hal: 'Isi tiap jalur', nilai: '2 tempat baki, 1 X-ray, 4 tempat ambil barang', dasar: 'A', catatan: 'Dicocokkan dengan aliran 115–139 orang per jam', sumber: S3 },
      { hal: 'Menyiapkan baki', nilai: '50 detik, ditambah 4 detik maju', dasar: 'A' },
      { hal: 'Baki per orang', nilai: '1–3, rata-rata 2', dasar: 'A' },
      { hal: 'X-ray', nilai: '7 detik per baki', dasar: 'A' },
      { hal: 'Ruang di ban', nilai: '4 baki sebelum X-ray, 8 sesudahnya', dasar: 'A' },
      { hal: 'Gerbang pindai badan', nilai: '9 detik; 10% diperiksa lagi 25 detik', dasar: 'A' },
      { hal: 'Mengambil barang', nilai: '60 detik', dasar: 'A' },
    ],
  },
  {
    judul: 'Berjalan dan gate',
    baris: [
      { hal: 'Jalan dari loket ke antrean keamanan', nilai: '85 detik', dasar: 'A' },
      { hal: 'Jalan dari keamanan ke gate', nilai: '110 detik', dasar: 'A' },
      { hal: 'Jarak antarorang saat berjalan', nilai: 'paling rapat satu orang tiap 0,6 detik', dasar: 'A', catatan: 'Batas longgar, hampir tidak pernah menimbulkan antrean (terlama 9 detik)' },
      { hal: 'Gate ditutup', nilai: `${BAWAAN.tutupGerbang} menit sebelum terbang`, dasar: 'S', sumber: S6 },
    ],
  },
  {
    judul: 'Koper',
    baris: [
      { hal: 'Mesin periksa', nilai: '9 detik per koper', dasar: 'A', catatan: 'Mengikuti angka contoh di bahan ajar', sumber: S5 },
      { hal: 'Diperiksa tangan', nilai: '8 dari 100 koper, 120 detik', dasar: 'A' },
      { hal: 'Ban', nilai: '100 meter, 0,5 meter per detik', dasar: 'A' },
      { hal: 'Memuat ke kereta', nilai: '2 petugas, 15 detik per koper, isi 35', dasar: 'A' },
      { hal: 'Kereta terakhir', nilai: '20 menit sebelum terbang', dasar: 'A', catatan: 'Mengikuti angka contoh di bahan ajar', sumber: S5 },
    ],
  },
]

/** Uji mesin terhadap teori, docs/mesin-dan-data.md bagian 6 (validasi.mjs, 25 Desember 2026). Detik. */
export const tabelValidasi = [
  { uji: '1 loket, sibuk 70%', mesin: 350.2, teori: 350 },
  { uji: '6 loket, sibuk 80%', mesin: 64.4, teori: 64.7 },
  { uji: '6 loket, sibuk 90%', mesin: 182.5, teori: 185 },
  { uji: '8 loket, sibuk 85%', mesin: 72.3, teori: 71.6 },
]
