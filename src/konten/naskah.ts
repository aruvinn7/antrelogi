import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Coba, type Kendali } from '../mesin/tipe'
import { nilaiAsumsi as a } from './asumsi'
import { angka, angkaMenit, orang, rentang } from './format'
import type { Temuan } from './temuan'

export type PosTur = 'datang' | 'checkin' | 'jadwal' | 'keamanan' | 'koper' | 'gate'
export type PosId = 'ringkasan' | PosTur
export type Lantai = 'keduanya' | 'l2' | 'l1'
export type BagianMetode = 'ringkasan' | 'alur' | 'masukan' | 'rumus' | 'banding' | 'peka' | 'uji' | 'batasan' | 'visual' | 'pembuat'

export interface OpsiSakelar {
  id: string
  label: string
  /** Kondisi yang direkam untuk adegan. */
  kendali: Kendali
  /** Percobaan yang hanya ada di tur, tidak di simulator. */
  coba?: Coba
}
/** Satu batang pembanding. */
export interface AngkaBesar {
  nilai: string
  /** panjang batang */
  besar: number
  label: string
  /** id OpsiSakelar: menekan batang memutar kondisi itu di terminal */
  id?: string
  /** hasil terbaik, diberi warna tegas */
  baik?: boolean
}
export interface Naskah {
  nama: string
  lantai: Lantai
  pertanyaan: string
  pilihan: [string, string, string]
  /** jawaban atas pertanyaan, satu kalimat pendek */
  judul: string
  /** hanya bila jawabannya butuh angka pendamping */
  isi?: string
  angka: AngkaBesar[]
  /** satuan untuk semua angka di atas */
  satuan: string
  /** syarat yang harus terbaca bersama angkanya */
  catatan?: string
  /** apa yang perlu dilihat pengunjung di adegan */
  lihat: string
  /** konsep teknik industri di pos ini, dengan bahasa sehari-hari */
  konsep: { nama: string; arti: string }
  /** konsep yang sama di tempat lain */
  contoh: string
  kenapa: string
  metode: BagianMetode
  rincian?: string
  syarat?: string
  sakelar?: OpsiSakelar[]
  /** Ringkasan adegan untuk pembaca layar */
  adegan: string
}

export const URUTAN: PosTur[] = ['datang', 'checkin', 'jadwal', 'keamanan', 'koper', 'gate']
const awal = KENDALI_AWAL
const jadwalBaru: Kendali = { ...awal, jadwal: 'gelombang' }

/** Penanda istilah: [[teks tampil|id glosarium]]. Paling banyak dua per kartu. */
export function buatNaskah(t: Temuan) {
  const { T0, T1, T2, T3, T4, T5 } = t
  const bakiAmbilPetugas = T5.nilai.kepekaanPetugasBaki.satuPetugasUntukDuaJalur.rata
  const pembuka = {
    judul: 'Kenapa antrean bandara bisa lama?',
    isi: 'Ini terminal tiruan yang bisa dicoba-coba. Ikuti penumpangnya lewat enam pos, temukan penyebab antreannya, lalu atur loketnya sendiri.',
    angka: [
      { nilai: orang(T5.nilai.awal.rata), besar: T5.nilai.awal.rata, label: 'Kondisi awal' },
      { nilai: orang(T5.nilai.hanyaJadwal.rata), besar: T5.nilai.hanyaJadwal.rata, label: 'Jadwal petugas diatur', baik: true },
    ],
    catatan: `Jam petugas check-in tetap sama, hanya dipindah ke saat ramai. Rata-rata dari ${orang(T5.jumlahVariasi)} pagi simulasi.`,
    satuan: `Penumpang terlambat, dari ${orang(T5.nilai.total)} orang`,
    adegan: 'Terminal dua lantai yang dibelah dari depan. Di lantai 2, dari kiri ke kanan: pintu masuk, check-in, keamanan, ruang tunggu, lalu pesawat. Koper berjalan di lantai 1 di bawahnya.',
  }
  const pos: Record<PosTur, Naskah> = {
    datang: {
      nama: 'Kedatangan',
      lantai: 'l2',
      pertanyaan: 'Bagaimana penumpang datang ke terminal?',
      pilihan: ['Merata', 'Satu puncak', 'Dua gelombang'],
      judul: 'Tidak merata, ada dua gelombang',
      konsep: {
        nama: 'Pola permintaan',
        arti: 'Jumlah orang yang perlu dilayani naik turun. Rata-ratanya menyembunyikan jam yang paling berat.',
      },
      contoh: 'Kantin kantor sepi sepanjang pagi, lalu penuh begitu jam makan siang tiba.',
      angka: [
        { nilai: orang(T0.nilai.rata), besar: T0.nilai.rata, label: 'Rata-rata sepagi' },
        { nilai: orang(T0.nilai.puncak.rata), besar: T0.nilai.puncak.rata, label: 'Setengah jam tersibuk', baik: true },
      ],
      satuan: 'Orang datang per jam',
      lihat: 'Mobil dan bus berhenti di sisi kiri.',
      kenapa: 'Delapan penerbangan berangkat dalam dua kelompok. Kebanyakan orang tiba sekitar satu setengah jam sebelum terbang.',
      metode: 'masukan',
      syarat: 'Pola datang ini [[asumsi|asumsi]] masukan, bukan hasil simulasi.',
      adegan: 'Mobil dan bus berhenti di jalan layang. Penumpang masuk ke lantai 2 dari sisi kiri, berkelompok.',
    },
    checkin: {
      nama: 'Check-in',
      lantai: 'l2',
      pertanyaan: 'Satu antrean panjang atau banyak antrean pendek, mana lebih cepat?',
      pilihan: ['Satu antrean panjang', 'Banyak antrean pendek', 'Hampir sama'],
      judul: 'Lamanya hampir sama, satu antrean lebih adil',
      isi: `Rata-rata menunggu di terminal ini: ${angkaMenit(T1.nilai.tungguRataBanyak.rata)} menit di banyak antrean, ${angkaMenit(T1.nilai.tungguRataSatu.rata)} di satu antrean.`,
      konsep: {
        nama: 'Teori antrean',
        arti: 'Di satu antrean, tidak ada yang [[didahului|didahului]] orang yang datang belakangan.',
      },
      contoh: 'Bank memakai satu antrean bernomor, lalu orang maju ke loket mana pun yang kosong.',
      angka: [
        { nilai: orang(T1.nilai.persenDisalipBanyak.rata), besar: T1.nilai.persenDisalipBanyak.rata, label: 'Banyak antrean', id: 'banyak' },
        { nilai: orang(T1.nilai.persenDisalipSatu.rata), besar: T1.nilai.persenDisalipSatu.rata, label: 'Satu antrean', id: 'satu', baik: true },
      ],
      satuan: 'Rata-rata yang didahului, dari 100 orang',
      lihat: 'Baju makin merah, makin lama menunggu.',
      kenapa: 'Di satu antrean, loket menunggu orang terdepan berjalan. Di banyak antrean, orang berikutnya sudah dekat, tetapi nasibnya bergantung pada orang di depannya.',
      metode: 'rumus',
      rincian: `Tunggu rata-rata ${angka(T1.nilai.tungguRataBanyak.rata, 1)} menit di banyak antrean dan ${angka(T1.nilai.tungguRataSatu.rata, 1)} di satu antrean. Tunggu terlama ${orang(T1.nilai.palingLamaBanyak.rata)} dan ${orang(T1.nilai.palingLamaSatu.rata)} menit.`,
      syarat: `Orang memilih baris terpendek dan tidak pindah. Jalan ke loket ${a.jalanKeLoketDetik} detik di banyak antrean, dan ${rentang(a.jalanSatuAntreanDetik.min, a.jalanSatuAntreanDetik.maks)} detik di satu antrean. Makin jauh jalannya, makin lama satu antrean.`,
      sakelar: [
        { id: 'banyak', label: 'Banyak antrean', kendali: awal },
        { id: 'satu', label: 'Satu antrean', kendali: { ...awal, antrean: 'satu' } },
      ],
      adegan: 'Area check-in di sisi kiri lantai 2. Penumpang berkoper mengantre di depan deretan loket.',
    },
    jadwal: {
      nama: 'Jadwal petugas',
      lantai: 'l2',
      pertanyaan: 'Jam petugas sama. Jadwal mana yang membuat antrean lebih singkat?',
      pilihan: ['Jumlah petugas rata', 'Mengikuti gelombang', 'Hampir sama'],
      judul: 'Buka lebih banyak loket saat penumpang ramai',
      konsep: {
        nama: 'Kapasitas mengikuti permintaan',
        arti: `Petugas dipindahkan dari jam sepi ke jam ramai. Jumlah [[jam petugas|jam-petugas]] tetap ${orang(T2.nilai.jamPetugas)}.`,
      },
      contoh: 'Swalayan membuka lebih banyak kasir menjelang sore, lalu menutupnya lagi saat sepi.',
      angka: [
        { nilai: angkaMenit(T2.nilai.tungguRataJadwalRata.rata), besar: T2.nilai.tungguRataJadwalRata.rata, label: 'Loket sama sepanjang pagi', id: 'rata' },
        { nilai: angkaMenit(T2.nilai.tungguRataIkutGelombang.rata), besar: T2.nilai.tungguRataIkutGelombang.rata, label: 'Loket mengikuti keramaian', id: 'gelombang', baik: true },
      ],
      satuan: 'Rata-rata menit menunggu check-in',
      lihat: 'Loket di terminal ikut buka dan tutup.',
      kenapa: 'Antrean tumbuh saat orang datang lebih cepat daripada dilayani. Waktu kosong petugas saat sepi tidak bisa disimpan.',
      metode: 'rumus',
      rincian: `Menambah satu petugas sepanjang pagi (${orang(T2.nilai.jamPetugasTambah1Meja)} jam) memberi ${angka(T2.nilai.tungguRataTambah1MejaSepanjangPagi.rata, 1)} menit, jadi antrean dengan jadwal baru lebih singkat dan jamnya lebih sedikit. Yang terlambat ${orang(T5.nilai.kepekaanPetugasBaki.awalBilaDiberi6JamTambahan.rata)} orang dengan petugas tambahan dan ${orang(T5.nilai.hanyaJadwal.rata)} dengan jadwal baru. Antre keamanan naik dari ${angka(T2.nilai.antreKeamananSebelum.rata, 1)} menjadi ${angka(T2.nilai.antreKeamananSesudah.rata, 1)} menit.`,
      sakelar: [
        { id: 'rata', label: 'Rata', kendali: awal },
        { id: 'gelombang', label: 'Mengikuti gelombang', kendali: jadwalBaru },
      ],
      adegan: 'Loket check-in buka dan tutup mengikuti jam. Antrean keamanan di sebelah kanannya mulai penuh.',
    },
    keamanan: {
      nama: 'Keamanan',
      lantai: 'l2',
      pertanyaan: 'Antrean pindah ke keamanan. Apa yang sebaiknya ditambah?',
      pilihan: ['Mesin X-ray', 'Tempat menyiapkan baki', 'Sama saja'],
      judul: 'Yang lambat menyiapkan baki, bukan X-ray',
      konsep: {
        nama: 'Bottleneck, titik yang tersendat',
        arti: 'Rangkaian kerja hanya secepat langkah paling lambatnya. Di sini: menata barang di [[baki|baki]].',
      },
      contoh: 'Menambah lajur jalan tol tidak menolong bila yang lambat adalah gardu bayarnya.',
      angka: [
        { nilai: orang(T3.nilai.dasar.rata), besar: T3.nilai.dasar.rata, label: 'Kondisi awal', id: 'awal' },
        { nilai: orang(T3.nilai.tambahXray.rata), besar: T3.nilai.tambahXray.rata, label: 'Tambah mesin X-ray', id: 'xray' },
        { nilai: orang(T3.nilai.tambah1TempatBaki.rata), besar: T3.nilai.tambah1TempatBaki.rata, label: 'Tambah tempat baki', id: 'baki', baik: true },
      ],
      satuan: 'Rata-rata orang lewat per jam, tiap jalur',
      lihat: 'Di terminal, X-ray lebih sering menunggu.',
      kenapa: 'Aliran seluruh jalur ditentukan oleh langkah yang paling lambat. Mempercepat langkah lain tidak menambah aliran.',
      metode: 'rumus',
      rincian: `Antre keamanan dengan jadwal baru ${angka(T3.nilai.tungguAntreIkutGelombang.rata, 1)} menit; ditambah X-ray ${angka(T3.nilai.tungguAntreTambahXray.rata, 1)}; ditambah tempat baki ${angka(T3.nilai.tungguAntreTambahBaki.rata, 1)}.`,
      syarat: `Berlaku selama X-ray butuh kurang dari sekitar ${a.xrayBatasDetik} detik per baki (di sini ${a.xrayDetikPerBaki}). Pada ${a.xrayContohTerbalikDetik} detik hasilnya terbalik.`,
      sakelar: [
        { id: 'awal', label: 'Awal', kendali: jadwalBaru },
        { id: 'xray', label: '+ X-ray', kendali: jadwalBaru, coba: { xray: 2 } },
        { id: 'baki', label: '+ Tempat baki', kendali: { ...jadwalBaru, baki: awal.baki + 1 } },
      ],
      adegan: 'Area keamanan di tengah lantai 2, antara check-in dan ruang tunggu, dengan jadwal petugas baru. Tiap jalur punya tempat baki, X-ray, dan tempat ambil barang.',
    },
    koper: {
      nama: 'Koper',
      lantai: 'l1',
      pertanyaan: 'Sebagian koper tertinggal kereta. Apa yang paling menolong?',
      pilihan: ['Ban lebih cepat', 'Jadwal petugas check-in', 'Sama saja'],
      judul: 'Koper tertinggal karena pemiliknya lama mengantre',
      konsep: {
        nama: 'Aliran nilai (value stream)',
        arti: `Dari loket ke [[kereta|kereta-koper]] hanya ${angkaMenit(T4.nilai.sampaiKeKereta.rata)} menit. Yang lama adalah menunggu sebelum itu.`,
      },
      contoh: 'Di klinik, pasien sering lebih lama duduk menunggu daripada diperiksa.',
      angka: [
        { nilai: orang(T4.nilai.koperTertinggalAwal.rata), besar: T4.nilai.koperTertinggalAwal.rata, label: 'Kondisi awal', id: 'awal' },
        { nilai: orang(T4.nilai.koperTertinggalBan2xCepat.rata), besar: T4.nilai.koperTertinggalBan2xCepat.rata, label: 'Ban dua kali lebih cepat', id: 'ban' },
        { nilai: orang(T4.nilai.koperTertinggalIkutGelombang.rata), besar: T4.nilai.koperTertinggalIkutGelombang.rata, label: 'Loket mengikuti keramaian', id: 'jadwal', baik: true },
      ],
      satuan: 'Rata-rata koper tertinggal per pagi',
      lihat: 'Di terminal (satu pagi contoh), koper tertinggal menumpuk di kotak bergaris.',
      kenapa: `Ban yang lebih cepat hanya memotong ${angkaMenit(T4.nilai.sampaiKeKereta.rata)} menit menjadi ${angkaMenit(T4.nilai.sampaiKeKeretaBan2xCepat.rata)} menit. Antrean check-in memakan waktu jauh lebih lama.`,
      metode: 'alur',
      sakelar: [
        { id: 'awal', label: 'Awal', kendali: awal },
        { id: 'ban', label: 'Ban 2×', kendali: awal, coba: { ban: 2 } },
        { id: 'jadwal', label: 'Jadwal baru', kendali: jadwalBaru },
      ],
      adegan: 'Area koper di lantai 1, di bawah check-in dan keamanan. Koper turun dari loket, diperiksa, disortir, lalu dimuat ke kereta. Yang tertinggal menumpuk di sebelah ban. Di sisi kiri, penumpang yang baru tiba mengambil bagasinya.',
    },
    gate: {
      nama: 'Ruang tunggu',
      lantai: 'l2',
      pertanyaan: 'Kalau hanya boleh satu perbaikan, mana yang paling menolong?',
      pilihan: ['Satu antrean', 'Jadwal petugas', 'Tempat baki'],
      judul: 'Mengatur jadwal petugas paling menolong',
      konsep: {
        nama: 'Perbaikan menyeluruh',
        arti: 'Antrean bisa pindah ke titik berikutnya, jadi hasilnya diukur di ujung perjalanan.',
      },
      contoh: 'Dapur restoran yang lebih cepat tidak menolong bila pelayannya tetap kurang.',
      angka: [
        { nilai: orang(T5.nilai.awal.rata), besar: T5.nilai.awal.rata, label: 'Kondisi awal', id: 'awal' },
        { nilai: orang(T5.nilai.hanyaJadwal.rata), besar: T5.nilai.hanyaJadwal.rata, label: 'Jadwal petugas baru', id: 'jadwal', baik: true },
        { nilai: orang(T5.nilai.jadwalDanTempatBaki.rata), besar: T5.nilai.jadwalDanTempatBaki.rata, label: 'Jadwal + tempat baki', id: 'baki' },
      ],
      satuan: `Rata-rata terlambat, dari ${orang(T5.nilai.total)} penumpang`,
      catatan: `Angka ${orang(T5.nilai.jadwalDanTempatBaki.rata)} hanya bila tempat baki tidak butuh petugas baru. Bila petugasnya dari loket: ${orang(bakiAmbilPetugas)}.`,
      lihat: 'Yang terlambat menunggu di meja bantuan. Ini satu pagi contoh, bukan rata-rata.',
      kenapa: `Mengatur jam buka loket saja sudah menurunkan yang terlambat dari ${orang(T5.nilai.awal.rata)} menjadi ${orang(T5.nilai.hanyaJadwal.rata)} orang. Sebagian antreannya pindah ke keamanan, jadi langkah berikutnya adalah satu tempat baki lagi di tiap jalur.`,
      metode: 'banding',
      rincian: `Hanya satu antrean ${orang(T5.nilai.hanyaSatuAntrean.rata)}; hanya tempat baki ${orang(T5.nilai.hanyaTempatBaki.rata)}; hanya jadwal ${orang(T5.nilai.hanyaJadwal.rata)}; jadwal dan tempat baki ${orang(T5.nilai.jadwalDanTempatBaki.rata)}. Tiap pagi berbeda: kondisi awal ${rentang(T5.nilai.awal.min, T5.nilai.awal.maks)} orang, jadwal baru ${rentang(T5.nilai.hanyaJadwal.min, T5.nilai.hanyaJadwal.maks)}, ditambah tempat baki ${rentang(T5.nilai.jadwalDanTempatBaki.min, T5.nilai.jadwalDanTempatBaki.maks)}.`,
      syarat: `Antreannya tetap banyak dan jam petugas check-in tetap ${orang(T2.nilai.jamPetugas)}. Hasil jadwal saja tidak bergantung pada tempat baki. Tempat baki tambahan dianggap tidak butuh petugas baru; bila satu petugas untuk dua jalur diambil dari loket, hasilnya lebih buruk daripada kondisi awal.`,
      sakelar: [
        { id: 'awal', label: 'Kondisi awal', kendali: awal },
        { id: 'jadwal', label: 'Jadwal baru', kendali: jadwalBaru },
        { id: 'baki', label: '+ Tempat baki', kendali: KENDALI_PERBAIKAN },
      ],
      adegan: 'Ruang tunggu di sisi kanan lantai 2, sebelum pesawat. Penumpang yang ketinggalan pesawat berkumpul di depan meja bantuan.',
    },
  }
  return { pembuka, pos }
}

/** Teks tanpa penanda istilah. */
export const polos = (s: string) => s.replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1')
export const istilahDalam = (s: string) => [...s.matchAll(/\[\[[^|\]]+\|([^\]]+)\]\]/g)].map((m) => m[1]!)
