import { nilaiAsumsi as a } from './asumsi'
import { angkaMenit, orang } from './format'
import type { PosTur } from './naskah'
import { temuan, type Temuan } from './temuan'

/** Teks pop-up grafik. Angka hasil diambil dari temuan; angka lain dihitung komponennya dari data grafik. */
export interface TeksGrafik {
  /** cara membaca bagian "Kalau asumsinya meleset" */
  peka?: string[]
  /** kesimpulan grafik */
  judul: string
  /** cara membacanya, dua atau tiga kalimat */
  baca: string[]
  dasar: string
}

export function buatTeksGrafik(t: Temuan): Record<PosTur, TeksGrafik> {
  const { T1, T2, T3, T4, T5 } = t
  const pagi = (n: number) => `Rata-rata ${orang(n)} pagi simulasi.`
  return {
    datang: {
      judul: 'Dua kelompok jam terbang membuat dua puncak',
      baca: [
        'Tiap batang mewakili setengah jam: makin tinggi, makin banyak orang yang masuk terminal. Garis putus-putus adalah rata-rata sepagi.',
        'Pilih satu pesawat. Penumpangnya datang jauh sebelum berangkat, dan bertumpuk dengan penumpang pesawat lain yang jamnya berdekatan.',
        'Petugas yang disiapkan menurut rata-rata akan kewalahan di kedua puncak itu.',
      ],
      dasar: `${pagi(t.T0.jumlahVariasi)} Jadwal terbang dan jarak waktu datangnya asumsi.`,
    },
    checkin: {
      judul: 'Datang bersamaan, menunggunya bisa jauh berbeda',
      baca: [
        'Tiap titik adalah satu penumpang. Makin tinggi titiknya, makin lama ia menunggu.',
        'Di banyak antrean titiknya menyebar: orang yang datang bersamaan bisa beruntung atau sial, tergantung barisnya. Di satu antrean titiknya rapat menjadi satu garis.',
        `Tinggi keduanya mirip, jadi rata-ratanya hampir sama: ${angkaMenit(T1.nilai.tungguRataBanyak.rata)} dan ${angkaMenit(T1.nilai.tungguRataSatu.rata)} menit di terminal ini. Bandara lain bisa berbeda, tergantung jarak ke loketnya.`,
      ],
      dasar: 'Titik: satu pagi contoh.',
    },
    jadwal: {
      judul: 'Antrean tumbuh saat loket kurang dari kebutuhan',
      baca: [
        'Garis gelap adalah loket yang dibutuhkan supaya semua yang datang langsung dilayani. Batang biru adalah loket yang dibuka.',
        'Bagian merah berarti loketnya kurang. Lihat grafik di bawahnya: antrean naik tepat di jam itu, dan baru habis setelah loketnya berlebih.',
        `Jumlah jam petugasnya sama di kedua pilihan, yaitu ${orang(T2.nilai.jamPetugas)}.`,
      ],
      dasar: pagi(T2.jumlahVariasi),
    },
    keamanan: {
      judul: 'Bagian tersempit menentukan berapa orang yang lewat',
      baca: [
        'Bayangkan jalur ini sebagai pipa. Makin lebar bagiannya, makin banyak orang per jam yang sanggup dilayani langkah itu.',
        'X-ray kedua hanya melebarkan bagian yang sudah longgar. Tempat baki ketiga melebarkan bagian yang sempit, dan alirannya ikut bertambah.',
        `Alirannya sedikit di bawah bagian tersempit karena langkah-langkahnya kadang saling menunggu. Bila satu baki butuh ${a.xrayBatasDetik} detik atau lebih di X-ray (di sini ${a.xrayDetikPerBaki}), hasilnya terbalik.`,
      ],
      dasar: `Lebar pipa: dihitung dari lama tiap langkah. Aliran: rata-rata ${orang(T3.jumlahVariasi)} ulangan simulasi satu jalur.`,
    },
    koper: {
      judul: 'Koper lebih lama menunggu daripada dikerjakan',
      baca: [
        'Panjang batang adalah perjalanan satu koper rata-rata, dari pemiliknya masuk antrean sampai kopernya dimuat. Kuning berarti menunggu, biru berarti dikerjakan atau bergerak.',
        'Ban yang lebih cepat hanya memendekkan bagian biru. Loket yang mengikuti keramaian memendekkan bagian kuning, yang paling panjang.',
        `Sesudah dimuat, koper masih menunggu keretanya berangkat sekitar ${angkaMenit(T4.nilai.menungguKereta)} menit. Bagian itu mengikuti jadwal pesawat, jadi tidak digambar.`,
      ],
      dasar: pagi(T4.jumlahVariasi),
    },
    gate: {
      judul: 'Hasil satu perbaikan bergantung pada perbaikan lainnya',
      baca: [
        'Pasang perbaikan satu per satu. Tiap batang menunjukkan penumpang yang masih terlambat setelah langkah itu.',
        `Coba tempat baki lebih dulu: hasilnya kecil, karena orang masih tertahan di check-in. Setelah jadwal petugas diatur, tempat baki yang sama menurunkannya sampai ${orang(T5.nilai.jadwalDanTempatBaki.rata)}.`,
        `Tempat baki tambahan dianggap tidak butuh petugas baru. Bila petugasnya diambil dari loket, yang terlambat menjadi ${orang(T5.nilai.kepekaanPetugasBaki.satuPetugasUntukDuaJalur.rata)}.`,
      ],
      peka: [
        'Lama check-in diambil dari satu penelitian, waktu datang asumsi. Pilih satu untuk melihat apa yang terjadi bila nilainya meleset.',
        'Batang adalah rata-ratanya. Garis di dalamnya menunjukkan pagi terbaik sampai pagi terburuk.',
        'Jadwal petugasnya tidak disusun ulang untuk asumsi yang baru. Bandara sungguhan bisa menyesuaikannya.',
      ],
      dasar: pagi(T5.jumlahVariasi),
    },
  }
}
export const teksGrafik = buatTeksGrafik(temuan)
