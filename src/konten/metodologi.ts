import { nilaiAsumsi as a } from './asumsi'
import { angka, orang, rentang } from './format'
import { identitas } from './identitas'
import type { BagianMetode } from './naskah'
import type { Temuan } from './temuan'

export const DAFTAR_BAGIAN: { id: BagianMetode; judul: string }[] = [
  { id: 'ringkasan', judul: 'Ringkasan' },
  { id: 'alur', judul: 'Alur' },
  { id: 'masukan', judul: 'Pola datang dan lama layanan' },
  { id: 'rumus', judul: 'Rumus' },
  { id: 'banding', judul: 'Cara membandingkan' },
  { id: 'uji', judul: 'Uji kewajaran' },
  { id: 'batasan', judul: 'Batasan' },
  { id: 'visual', judul: 'Hanya visual' },
  { id: 'pembuat', judul: 'Tentang pembuat' },
]

export const ALUR = {
  penumpang: ['Tiba', 'Antre check-in', 'Check-in', 'Berjalan ke keamanan', 'Antre keamanan', 'Siapkan baki', 'X-ray', 'Ambil barang', 'Berjalan ke ruang tunggu', 'Tunggu di gate'],
  koper: ['Diserahkan di loket', 'Turun ke lantai 1', 'Diperiksa', 'Disortir', 'Dimuat ke kereta'],
}

export function buatMetodologi(t: Temuan) {
  const { T0, T1, T2, T3, T5 } = t
  const peka = T5.nilai.kepekaanPetugasBaki
  const tunggu = T2.nilai.tungguRataIkutGelombang.rata
  return {
    ringkasan: `${identitas.bandara}, maskapai ${identitas.maskapai}, dan penumpang di sini fiktif. Komputer memutar satu pagi di terminal, orang demi orang, lalu mencatat lama mereka menunggu. Nomor awal yang sama selalu memberi hasil yang sama.`,
    alur: 'Penumpang bergerak dari kiri ke kanan di lantai 2: pintu masuk, check-in, keamanan, ruang tunggu, gate. Yang tanpa koper langsung ke keamanan. Koper turun ke lantai 1 setelah diserahkan, lalu berjalan searah dengan pemiliknya sampai ke kereta.',
    masukan: `Penumpang tiba dalam dua gelombang: ${T0.nilai.jamPuncak.map((j) => j.replace('-', '–')).join(' dan ')} paling ramai. Saat puncak ${orang(T0.nilai.puncak.rata)} orang datang per jam, rata-ratanya ${orang(T0.nilai.rata)}. Pola ini berasal dari jadwal terbang yang diasumsikan.`,
    rumus: [
      {
        nama: 'Tunggu rata-rata',
        kalimat: 'Jumlahkan waktu tunggu semua orang, lalu bagi dengan banyaknya orang.',
        rumus: 'W = jumlah waktu tunggu ÷ jumlah penumpang',
        contoh: `Hasil di sini: ${angka(T2.nilai.tungguRataJadwalRata.rata, 1)} menit pada kondisi awal, ${angka(tunggu, 1)} menit dengan jadwal baru.`,
      },
      {
        nama: 'Kesibukan loket',
        kalimat: 'Kedatangan per jam dibagi kemampuan semua loket per jam. Makin dekat ke 100%, antrean makin cepat tumbuh.',
        rumus: 'ρ = λ ÷ (c × μ)',
        contoh: 'λ = kedatangan per jam, c = jumlah loket, μ = orang yang dilayani satu loket per jam.',
      },
      {
        nama: 'Panjang antrean',
        kalimat: 'Isi antrean sama dengan laju datang dikali lama menunggu. Ini hukum Little, dipakai untuk memeriksa hitungan mesin.',
        rumus: 'L = λ × W',
        contoh: 'Laju 2 orang per menit dengan tunggu 5 menit berarti 10 orang mengantre.',
        sumber: { nama: 'Little, 1961', url: 'https://ideas.repec.org/a/inm/oropre/v9y1961i3p383-387.html' },
      },
      {
        nama: 'Aliran keamanan',
        kalimat: 'Langkah paling lambat menentukan aliran seluruh jalur.',
        rumus: 'Batas atas = kapasitas terkecil dari baki, X-ray, ambil barang',
        contoh: `Satu jalur melewatkan ${orang(T3.nilai.dasar.rata)} orang per jam. Dengan satu tempat baki lagi menjadi ${orang(T3.nilai.tambah1TempatBaki.rata)}.`,
      },
      {
        nama: 'Terlambat ke gate',
        kalimat: `Tiba setelah gate ditutup, ${a.gateTutupMenit} menit sebelum terbang. Orang yang tetap terlambat walau tanpa antrean tidak dihitung.`,
        rumus: 'Terlambat = tiba di gate > waktu gate ditutup',
        contoh: `Hasil di sini: ${orang(T5.nilai.awal.rata)} dari ${orang(T5.nilai.total)} orang pada kondisi awal.`,
      },
    ],
    banding: [
      `Kedua kondisi memakai penumpang yang sama. Tiap angka besar adalah rata-rata ${orang(T5.jumlahVariasi)} pagi dengan susunan penumpang berbeda.`,
      'Dua hasil disebut "hampir sama" bila bedanya di bawah 10% atau di bawah 1 menit. Untuk angka tur, arah yang sama di kurang dari 9 dari 10 pagi juga disebut hampir sama.',
      'Jadwal petugas disusun dari pagi latihan yang berbeda dari pagi yang diuji. Jadwal itu baik, tetapi belum tentu yang terbaik.',
      `Setelah perbaikan berarti dua hal: jadwal petugas mengikuti gelombang, dan satu tempat baki tambahan di tiap jalur. Antreannya tetap banyak, dan jam petugas check-in tetap ${orang(T2.nilai.jamPetugas)}.`,
      `Yang terlambat ke gate berkisar ${orang(T5.nilai.awal.min)}–${orang(T5.nilai.awal.maks)} orang pada kondisi awal dan ${orang(T5.nilai.jadwalDanTempatBaki.min)}–${orang(T5.nilai.jadwalDanTempatBaki.maks)} setelah perbaikan.`,
    ],
    uji: 'Mesin dicoba pada antrean sederhana yang jawabannya sudah diketahui dari rumus M/M/c. Tabel berisi tunggu rata-rata dalam detik.',
    batasan: [
      'Penumpang memilih antrean terpendek, tidak pindah, dan tidak pulang karena lama menunggu.',
      `Jalan ke loket ${a.jalanKeLoketDetik} detik di banyak antrean, dan ${rentang(a.jalanSatuAntreanDetik.min, a.jalanSatuAntreanDetik.maks)} detik di satu antrean. Karena itu tunggunya ${angka(T1.nilai.tungguRataSatu.rata, 1)} menit di satu antrean dan ${angka(T1.nilai.tungguRataBanyak.rata, 1)} di banyak antrean. Denah lain bisa memberi hasil lain.`,
      `Tempat baki menolong selama X-ray cukup cepat. Bila satu baki butuh ${a.xrayContohTerbalikDetik} detik, X-ray yang menjadi hambatan.`,
      `Tempat baki tambahan dianggap tidak butuh petugas baru. Bila satu petugas untuk dua jalur diambil dari loket, yang terlambat menjadi ${orang(peka.satuPetugasUntukDuaJalur.rata)} orang, lebih buruk daripada kondisi awal.`,
      `Hanya penumpang berkoper, sekitar ${a.berkoperPersen} dari 100, yang ke loket. Yang lain langsung ke keamanan.`,
      'Petugas bisa pindah tepat pada pergantian jam, tanpa istirahat. Jadwal nyata lebih kaku, jadi manfaatnya bisa lebih kecil.',
      'Pesawat selalu tepat waktu, dan tiap orang dihitung sendiri, bukan rombongan.',
      'Tidak semua orang di antrean dan ruang tunggu digambar, supaya terminalnya tetap lapang. Lama antre dan semua angka lain tetap dihitung dari semua penumpang.',
      'Besarnya perubahan hanya berlaku untuk terminal ini. Lama layanan adalah asumsi; ukur dulu di lapangan sebelum memakai hasilnya untuk keputusan.',
      'Lama berjalan antartempat adalah asumsi, bukan diukur dari gambar. Di layar orang bisa berjalan santai atau berhenti sebentar supaya waktunya cocok.',
    ],
    batasanSumber: {
      teks: 'Satu antrean tidak selalu lebih baik. Peneliti mencatat bahwa menggabungkan antrean orang bisa memperlambat layanan atau tidak disukai pelanggan.',
      sumber: { nama: 'Rothkopf dan Rech, 1987', url: 'https://ideas.repec.org/a/inm/oropre/v35y1987i6p906-909.html' },
    },
    visual: 'Dinding depan gedung sengaja dibuka supaya kedua lantai terlihat. Mobil lalu-lalang, pohon, gedung, pesawat, dan apron tidak memengaruhi angka.',
  }
}
