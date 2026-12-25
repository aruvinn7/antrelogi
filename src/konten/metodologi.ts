import { lajuDatang, nilaiAsumsi as a, tinjauan } from './asumsi'
import { angka, orang, rentang } from './format'
import { adaPembuat, identitas } from './identitas'
import type { BagianMetode } from './naskah'
import type { BarisPeka, Temuan } from './temuan'

const SEMUA_BAGIAN: { id: BagianMetode; judul: string }[] = [
  { id: 'ringkasan', judul: 'Ringkasan' },
  { id: 'alur', judul: 'Alur' },
  { id: 'masukan', judul: 'Pola datang dan lama layanan' },
  { id: 'rumus', judul: 'Rumus' },
  { id: 'banding', judul: 'Cara membandingkan' },
  { id: 'peka', judul: 'Seberapa peka hasilnya' },
  { id: 'uji', judul: 'Uji kewajaran' },
  { id: 'batasan', judul: 'Batasan' },
  { id: 'visual', judul: 'Hanya visual' },
  { id: 'pembuat', judul: 'Tentang pembuat' },
]
/** "Tentang pembuat" baru ada setelah identitas.ts diisi pemilik. */
export const DAFTAR_BAGIAN = SEMUA_BAGIAN.filter((b) => b.id !== 'pembuat' || adaPembuat)

export const ALUR = {
  penumpang: ['Tiba', 'Antre check-in', 'Check-in', 'Berjalan ke keamanan', 'Antre keamanan', 'Siapkan baki', 'X-ray', 'Ambil barang', 'Berjalan ke ruang tunggu', 'Tunggu di gate'],
  koper: ['Diserahkan di loket', 'Turun ke lantai 1', 'Diperiksa', 'Disortir', 'Dimuat ke kereta'],
}

const namaLayanan = (n: number) => `Check-in ${Math.abs(n)}% lebih ${n > 0 ? 'lambat' : 'cepat'}`
const namaDatang = (n: number) => `Datang ${Math.abs(n)} menit lebih ${n > 0 ? 'awal' : 'mepet'}`
export interface SkenarioPeka { id: string; nama: string; baris: BarisPeka }
/** Keadaan yang bisa dipilih di grafik dan tabel kepekaan; yang pertama selalu "seperti asumsi". */
export function skenarioPeka(t: Temuan): SkenarioPeka[] {
  const p = t.T6.nilai
  const dasar = p.layanan.find((x) => !x.ubah)!
  const susun = (b: BarisPeka[], id: string, nama: (n: number) => string, arah: 1 | -1) => b.filter((x) => x.ubah).sort((x, y) => arah * (y.ubah - x.ubah)).map((x) => ({ id: `${id}${x.ubah}`, nama: nama(x.ubah), baris: x }))
  return [{ id: 'dasar', nama: 'Seperti asumsi', baris: dasar }, ...susun(p.layanan, 'layanan', namaLayanan, 1), ...susun(p.datang, 'datang', namaDatang, -1)]
}
/** Benar bila rata-rata jadwal baru lebih baik daripada awal di semua keadaan, dan tempat baki tidak memperburuknya. */
export const arahTetap = (t: Temuan) => skenarioPeka(t).every(({ baris: b }) => b.jadwal.rata < b.awal.rata && b.jadwalBaki.rata <= b.jadwal.rata)

export function buatMetodologi(t: Temuan) {
  const { T0, T1, T2, T3, T5 } = t
  const hari = tinjauan.hariBeragam
  const peka = T5.nilai.kepekaanPetugasBaki
  const pagi = skenarioPeka(t).map((s) => s.baris.pagiMembaik.jadwal)
  const tunggu = T2.nilai.tungguRataIkutGelombang.rata
  return {
    ringkasan: `${identitas.bandara}, maskapai ${identitas.maskapai}, dan penumpang di sini fiktif. Komputer memutar satu pagi di terminal, orang demi orang, lalu mencatat lama mereka menunggu. Nomor awal yang sama selalu memberi hasil yang sama.`,
    alur: 'Penumpang bergerak dari kiri ke kanan di lantai 2: pintu masuk, check-in, keamanan, ruang tunggu, gate. Yang tanpa koper langsung ke keamanan. Koper turun ke lantai 1 setelah diserahkan, lalu berjalan searah dengan pemiliknya sampai ke kereta.',
    masukan: `Penumpang tiba dalam dua gelombang: ${T0.nilai.jamPuncak.map((j) => j.replace('-', '–')).join(' dan ')} paling ramai. Pada setengah jam tersibuk, lajunya ${orang(lajuDatang(t).puncak)} orang per jam; rata-rata sepagi ${orang(lajuDatang(t).rata)}. Pola ini berasal dari jadwal terbang yang diasumsikan.`,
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
        contoh: `Aliran sebenarnya di bawah batas itu, karena langkahnya saling menunggu. Satu jalur melewatkan ${orang(T3.nilai.dasar.rata)} orang per jam. Dengan satu tempat baki lagi menjadi ${orang(T3.nilai.tambah1TempatBaki.rata)}.`,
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
      `Selisih yang terlambat antara kondisi awal dan jadwal baru rata-rata ${orang(tinjauan.selisihTerlambat.rata)} orang, dengan selang kepercayaan 95% dari ${angka(tinjauan.selisihTerlambat.min, 1)} sampai ${angka(tinjauan.selisihTerlambat.maks, 1)}. Selang ini hanya memuat keacakan simulasi, bukan kemungkinan asumsinya keliru.`,
      'Dua hasil disebut "hampir sama" bila bedanya di bawah 10% atau di bawah 1 menit. Untuk angka tur, arah yang sama di kurang dari 9 dari 10 pagi juga disebut hampir sama.',
      'Jadwal petugas disusun dari pagi latihan yang berbeda dari pagi yang diuji. Jadwal itu baik, tetapi belum tentu yang terbaik.',
      `Hasil utamanya datang dari satu perubahan saja: jadwal petugas mengikuti gelombang. Antreannya tetap banyak, dan jam petugas check-in tetap ${orang(T2.nilai.jamPetugas)}. Tempat baki adalah langkah lanjutan yang bergantung pada satu anggapan: tidak butuh petugas baru.`,
      'Kartu menulis rata-rata semua pagi itu. Terminal 3D memutar satu pagi contoh yang hasilnya paling dekat dengan rata-rata, jadi jumlah orang dan koper yang tertinggal di layar bisa berbeda dari kartunya.',
      'Lama menunggu yang tertulis di terminal 3D adalah yang paling lama di antara orang yang sedang mengantre, jadi biasanya lebih besar daripada rata-rata di kartu.',
    ],
    peka: {
      pembuka: 'Lama check-in diambil dari satu penelitian, waktu datang asumsi. Bandara lain bisa berbeda, jadi keduanya digeser satu per satu, lalu ketiga kondisi dihitung ulang. Jadwal petugasnya tetap yang lama, tidak disusun ulang untuk asumsi yang baru.',
      simpulan: arahTetap(t)
        ? `Arahnya tetap, besarnya berubah. Rata-rata jadwal baru lebih baik di semua keadaan itu, dan bila dilihat per pagi, lebih baik di ${orang(Math.min(...pagi))} sampai ${orang(Math.max(...pagi))} dari ${orang(t.T6.jumlahVariasi)} pagi. Jadi angka di situs ini bukan janji untuk bandara lain.`
        : 'Di sebagian keadaan arahnya ikut berubah, jadi hasil di situs ini hanya berlaku untuk asumsi yang ditulis di sini.',
      rentang: `Dari satu pagi ke pagi lain hasilnya juga berbeda. Pada kondisi awal yang terlambat ${orang(T5.nilai.awal.min)} sampai ${orang(T5.nilai.awal.maks)} orang, dengan jadwal baru ${orang(T5.nilai.hanyaJadwal.min)} sampai ${orang(T5.nilai.hanyaJadwal.maks)}.`,
      petugas: `Petugas tempat baki juga berpengaruh besar. Bila satu petugas untuk dua jalur diambil dari loket, yang terlambat menjadi ${orang(peka.satuPetugasUntukDuaJalur.rata)} orang, bukan ${orang(T5.nilai.jadwalDanTempatBaki.rata)}.`,
      skenario: skenarioPeka(t),
    },
    uji: 'Mesin dicoba pada antrean sederhana yang jawabannya sudah diketahui dari rumus M/M/c. Tabel berisi tunggu rata-rata dalam detik.',
    batasan: [
      `Jumlah penumpang (${orang(T5.nilai.total)}) dan rata-rata lama layanan sama di setiap pagi, padahal hari nyata lebih beragam. Kami mencobanya: bila kursi yang terisi ${rentang(hari.kursiPersen.min, hari.kursiPersen.maks)}% dan lama layanan berubah sampai ${orang(hari.layananPersen)}% dari hari ke hari (ragam ini juga asumsi), yang terlambat turun dari ${orang(hari.awal)} menjadi ${orang(hari.jadwal)}, dan ${orang(hari.jadwalBaki)} bila ditambah tempat baki. Jadwal baru membaik di ${orang(hari.pagiMembaik)} dari ${orang(hari.pagi)} pagi, tetapi turunnya ${orang(hari.turunPersen)}%, bukan ${orang(hari.turunPersenDiSini)}%.`,
      'Check-in di simulasi ini tidak pernah menolak orang yang hampir terlambat. Bandara sungguhan biasanya menutup check-in sebelum pesawat berangkat.',
      `"Jam petugas sama" berarti jam yang dijadwalkan. Loket yang tutup tetap menyelesaikan orang terakhirnya, seluruhnya sekitar ${orang(tinjauan.lewatJadwalMenit)} menit petugas sepagi. Bila antreannya belum habis pukul 10.00, kerja sesudahnya ditulis sebagai jam lembur.`,
      `Penumpang memilih antrean terpendek, tidak pindah, dan tidak pulang karena lama menunggu. Bila mereka asal memilih baris, tunggu check-in naik dari ${angka(T1.nilai.tungguRataBanyak.rata, 1)} menjadi ${angka(T1.nilai.tungguRataAsalPilih.rata, 1)} menit dan yang terlambat dari ${orang(T5.nilai.awal.rata)} menjadi ${orang(tinjauan.asalPilihTerlambat)}.`,
      `Jalan ke loket ${a.jalanKeLoketDetik} detik di banyak antrean, dan ${rentang(a.jalanSatuAntreanDetik.min, a.jalanSatuAntreanDetik.maks)} detik di satu antrean. Karena itu tunggunya ${angka(T1.nilai.tungguRataSatu.rata, 1)} menit di satu antrean dan ${angka(T1.nilai.tungguRataBanyak.rata, 1)} di banyak antrean. Bedanya nyata tetapi kecil, sekitar ${orang(tinjauan.selisihTungguDetik)} detik. Denah lain bisa memberi hasil lain.`,
      `Tempat baki menolong selama X-ray cukup cepat. Bila satu baki butuh ${a.xrayContohTerbalikDetik} detik, X-ray yang menjadi hambatan.`,
      `Tempat baki tambahan dianggap tidak butuh petugas baru. Bila satu petugas untuk dua jalur diambil dari loket, yang terlambat menjadi ${orang(peka.satuPetugasUntukDuaJalur.rata)} orang, lebih buruk daripada kondisi awal.`,
      `Hanya penumpang berkoper, sekitar ${a.berkoperPersen} dari 100, yang ke loket. Yang lain langsung ke keamanan.`,
      'Petugas bisa pindah tepat pada pergantian jam, tanpa istirahat. Jadwal nyata lebih kaku, jadi manfaatnya bisa lebih kecil.',
      'Pesawat selalu tepat waktu, dan tiap orang dihitung sendiri, bukan rombongan.',
      'Tidak semua orang di antrean dan ruang tunggu digambar, supaya terminalnya tetap lapang. Lama antre, grafik antrean, dan semua angka lain tetap dihitung dari semua penumpang.',
      'Besarnya perubahan hanya berlaku untuk terminal ini. Lama check-in berasal dari satu penelitian di Bali dan sisanya kebanyakan asumsi; ukur dulu di lapangan sebelum memakai hasilnya untuk keputusan.',
      'Lama berjalan antartempat adalah asumsi, bukan diukur dari gambar. Di layar orang bisa berjalan santai atau berhenti sebentar supaya waktunya cocok.',
    ],
    batasanSumber: {
      teks: 'Satu antrean tidak selalu lebih baik. Peneliti mencatat bahwa menggabungkan antrean orang bisa memperlambat layanan atau tidak disukai pelanggan.',
      sumber: { nama: 'Rothkopf dan Rech, 1987', url: 'https://ideas.repec.org/a/inm/oropre/v35y1987i6p906-909.html' },
    },
    visual: 'Aula bagasi datang di sisi kiri lantai 1 hanya hiasan, termasuk koper, kereta, dan orang yang mengambilnya: simulasi ini tidak punya penerbangan datang. Dinding depan gedung sengaja dibuka supaya kedua lantai terlihat. Mobil lalu-lalang, pohon, gedung, pesawat, dan apron tidak memengaruhi angka.',
  }
}
