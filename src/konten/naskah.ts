import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Coba, type Kendali } from '../mesin/tipe'
import { lajuDatang, nilaiAsumsi as a, tinjauan } from './asumsi'
import { angka, angkaMenit, orang, rentang } from './format'
import { SAAT_DATANG } from './momen'
import type { Temuan } from './temuan'

export type PosTur = 'datang' | 'checkin' | 'jadwal' | 'keamanan' | 'koper' | 'gate'
export type PosId = 'ringkasan' | PosTur
export type Lantai = 'keduanya' | 'l2' | 'l1'
export type BagianMetode = 'ringkasan' | 'alur' | 'masukan' | 'rumus' | 'banding' | 'peka' | 'uji' | 'batasan' | 'visual' | 'pembuat'

export interface OpsiSakelar {
  id: string
  /** Nama kondisinya di bilah waktu: "Memutar: ..." */
  label: string
  /** Kondisi yang direkam untuk adegan. */
  kendali: Kendali
  coba?: Coba
  /** Pilihan yang memindahkan jam, bukan kondisinya. */
  jam?: number
  /** Penumpang terlambat pada kondisi ini: angka yang ikut dari pos ke pos. */
  terlambat: number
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
/** Satu pos tur: Masalah, Coba, Pelajaran. */
export interface Naskah {
  nama: string
  lantai: Lantai
  /** masalahnya, dalam beberapa kata */
  judul: string
  /** yang terlihat di terminal, satu atau dua kalimat pendek */
  masalah: string
  /** hanya pertanyaan bentuk antrean yang ditebak dulu */
  pilihan?: [string, string, string]
  coba: {
    ajakan: string
    /** satuan untuk semua angka di bawahnya */
    satuan: string
    angka: AngkaBesar[]
    sakelar: OpsiSakelar[]
    /** syarat yang harus terbaca bersama angkanya */
    catatan?: string
  }
  pelajaran: {
    judul: string
    /** konsep teknik industri di pos ini, dengan bahasa sehari-hari */
    konsep: string
    arti: string
    /** konsep yang sama di tempat lain */
    contoh: string
  }
  kenapa: string
  metode: BagianMetode
  rincian?: string
  syarat?: string
  /** hanya pos terakhir: apa yang bisa dilakukan penumpang */
  saran?: { judul: string; isi: string; dasar: string }
  /** Ringkasan adegan untuk pembaca layar */
  adegan: string
}

export const URUTAN: PosTur[] = ['datang', 'checkin', 'jadwal', 'keamanan', 'koper', 'gate']
export const POS_ID: PosId[] = ['ringkasan', ...URUTAN]
const awal = KENDALI_AWAL
const jadwalBaru: Kendali = { ...awal, jadwal: 'gelombang' }

/** Penanda istilah: [[teks tampil|id glosarium]]. Paling banyak dua per kartu. */
export function buatNaskah(t: Temuan) {
  const { T1, T2, T3, T4, T5, T8 } = t
  const jamTunggu = T5.nilai.jamMenunggu
  const tiba = T8.nilai.awal
  const [mepet, aman] = [tiba.find((b) => b.sampai === a.tibaAmanMenit)!, tiba.find((b) => b.dari === a.tibaAmanMenit)!]
  const laju = lajuDatang(t)
  const bakiAmbilPetugas = T5.nilai.kepekaanPetugasBaki.satuPetugasUntukDuaJalur.rata
  const telat = { awal: T5.nilai.awal.rata, satu: T5.nilai.hanyaSatuAntrean.rata, jadwal: T5.nilai.hanyaJadwal.rata, baki: T5.nilai.jadwalDanTempatBaki.rata }
  const pembuka = {
    judul: 'Kenapa antrean bandara bisa lama?',
    isi: 'Ini terminal tiruan. Ikuti penumpangnya, temukan penyebab antreannya, lalu atur loketnya sendiri.',
    angka: [
      { nilai: orang(T5.nilai.awal.rata), besar: T5.nilai.awal.rata, label: 'Kondisi awal' },
      { nilai: orang(T5.nilai.hanyaJadwal.rata), besar: T5.nilai.hanyaJadwal.rata, label: 'Jadwal petugas diatur', baik: true },
    ],
    catatan: `Jam petugas check-in tetap sama, hanya dipindah ke saat ramai. Rata-rata ${orang(T5.jumlahVariasi)} pagi simulasi; tergantung paginya ${rentang(T5.nilai.awal.min, T5.nilai.awal.maks)}, lalu ${rentang(T5.nilai.hanyaJadwal.min, T5.nilai.hanyaJadwal.maks)}.`,
    satuan: `Penumpang terlambat, dari ${orang(T5.nilai.total)} orang`,
    adegan: 'Terminal dua lantai yang dibelah dari depan. Di lantai 2, dari kiri ke kanan: pintu masuk, check-in, keamanan, ruang tunggu, lalu pesawat. Koper berjalan di lantai 1 di bawahnya.',
  }
  const pos: Record<PosTur, Naskah> = {
    datang: {
      nama: 'Kedatangan',
      lantai: 'l2',
      judul: 'Penumpang datang bergelombang',
      masalah: 'Saat tersibuk, antrean check-in penuh. Satu jam sebelumnya masih kosong.',
      coba: {
        ajakan: 'Bandingkan dua saat',
        satuan: 'Orang datang per jam',
        angka: [
          { nilai: orang(laju.puncak), besar: laju.puncak, label: 'Setengah jam tersibuk', id: 'puncak', baik: true },
          { nilai: orang(laju.rata), besar: laju.rata, label: 'Saat biasa, rata-rata sepagi', id: 'biasa' },
        ],
        sakelar: [
          { id: 'puncak', label: 'kondisi awal', kendali: awal, jam: SAAT_DATANG.puncak, terlambat: telat.awal },
          { id: 'biasa', label: 'kondisi awal', kendali: awal, jam: SAAT_DATANG.biasa, terlambat: telat.awal },
        ],
      },
      pelajaran: {
        judul: 'Rata-rata menutupi jam terberat',
        konsep: 'Pola permintaan',
        arti: 'Jumlah orang yang perlu dilayani naik turun sepanjang waktu, jadi lihat puncaknya juga.',
        contoh: 'Kantin kantor sepi sepanjang pagi, lalu penuh saat makan siang.',
      },
      kenapa: 'Delapan penerbangan berangkat dalam dua kelompok. Kebanyakan orang tiba sekitar satu setengah jam sebelum terbang.',
      metode: 'masukan',
      syarat: 'Pola datang ini [[asumsi|asumsi]] masukan, bukan hasil simulasi.',
      adegan: 'Mobil dan bus berhenti di jalan layang. Penumpang masuk ke lantai 2 dari sisi kiri, berkelompok.',
    },
    checkin: {
      nama: 'Check-in',
      lantai: 'l2',
      judul: 'Satu antrean panjang atau banyak antrean pendek, mana lebih cepat?',
      masalah: `Menunggu di terminal ini rata-rata ${angkaMenit(T1.nilai.tungguRataBanyak.rata)} menit di banyak antrean, ${angkaMenit(T1.nilai.tungguRataSatu.rata)} di satu antrean.`,
      pilihan: ['Satu antrean panjang', 'Banyak antrean pendek', 'Hampir sama'],
      coba: {
        ajakan: 'Ganti bentuknya',
        satuan: 'Yang [[didahului|didahului]] orang belakangan, dari 100 orang',
        angka: [
          { nilai: orang(T1.nilai.persenDisalipBanyak.rata), besar: T1.nilai.persenDisalipBanyak.rata, label: 'Banyak antrean', id: 'banyak' },
          { nilai: orang(T1.nilai.persenDisalipSatu.rata), besar: T1.nilai.persenDisalipSatu.rata, label: 'Satu antrean', id: 'satu', baik: true },
        ],
        sakelar: [
          { id: 'banyak', label: 'kondisi awal', kendali: awal, terlambat: telat.awal },
          { id: 'satu', label: 'satu antrean', kendali: { ...awal, antrean: 'satu' }, terlambat: telat.satu },
        ],
      },
      pelajaran: {
        judul: 'Hampir sama lama, tetapi lebih adil',
        konsep: 'Teori antrean',
        arti: 'Bentuk antrean mengatur siapa yang dilayani dulu, jumlah loket mengatur seberapa cepat.',
        contoh: 'Bank memakai satu antrean bernomor, jadi yang datang dulu pasti dilayani dulu.',
      },
      kenapa: `Di satu antrean, orang terdepan berjalan lebih jauh ke loket, jadi yang terlambat naik dari ${orang(telat.awal)} menjadi ${orang(telat.satu)}. Di banyak antrean jalannya dekat, tetapi nasibnya bergantung pada orang di depannya.`,
      metode: 'rumus',
      rincian: `Tunggu rata-rata ${angka(T1.nilai.tungguRataBanyak.rata, 1)} menit di banyak antrean dan ${angka(T1.nilai.tungguRataSatu.rata, 1)} di satu antrean. Tunggu terlama ${orang(T1.nilai.palingLamaBanyak.rata)} dan ${orang(T1.nilai.palingLamaSatu.rata)} menit.`,
      syarat: `Orang memilih baris terpendek. Bila asal pilih, tunggunya ${orang(T1.nilai.tungguRataAsalPilih.rata)} menit dan yang terlambat ${orang(tinjauan.asalPilihTerlambat)}, bukan ${orang(telat.awal)}. Jalan ke loket ${a.jalanKeLoketDetik} detik di banyak antrean, dan ${rentang(a.jalanSatuAntreanDetik.min, a.jalanSatuAntreanDetik.maks)} detik di satu antrean.`,
      adegan: 'Area check-in di sisi kiri lantai 2. Penumpang berkoper mengantre di depan deretan loket.',
    },
    jadwal: {
      nama: 'Jadwal petugas',
      lantai: 'l2',
      judul: 'Loket kurang saat ramai',
      masalah: `Sepanjang pagi buka ${orang(awal.loket)} loket, padahal penumpangnya bergelombang.`,
      coba: {
        ajakan: 'Pindahkan petugasnya',
        satuan: `Menit menunggu, tetap ${orang(T2.nilai.jamPetugas)} [[jam petugas|jam-petugas]]`,
        angka: [
          { nilai: angkaMenit(T2.nilai.tungguRataJadwalRata.rata), besar: T2.nilai.tungguRataJadwalRata.rata, label: 'Loket sama sepanjang pagi', id: 'rata' },
          { nilai: angkaMenit(T2.nilai.tungguRataIkutGelombang.rata), besar: T2.nilai.tungguRataIkutGelombang.rata, label: 'Loket mengikuti keramaian', id: 'gelombang', baik: true },
        ],
        sakelar: [
          { id: 'rata', label: 'kondisi awal', kendali: awal, terlambat: telat.awal },
          { id: 'gelombang', label: 'jadwal baru', kendali: jadwalBaru, terlambat: telat.jadwal },
        ],
        catatan: `Waktu tunggu semua orang bila dijumlahkan tetap sekitar ${orang(jamTunggu.hanyaJadwal.rata)} jam. Antreannya pindah ke keamanan, pos berikutnya.`,
      },
      pelajaran: {
        judul: 'Petugas tetap, yang terlambat berkurang',
        konsep: 'Kapasitas mengikuti permintaan',
        arti: 'Sesuaikan petugas dengan orang yang datang pada jam itu, bukan rata-ratanya.',
        contoh: 'Swalayan membuka lebih banyak kasir menjelang sore, lalu menutupnya lagi saat sepi.',
      },
      kenapa: 'Antrean tumbuh saat orang datang lebih cepat daripada dilayani. Waktu kosong petugas saat sepi tidak bisa disimpan. Check-in tutup sebelum pesawat berangkat, jadi antrean di jam ramai itulah yang membuat orang ditolak.',
      metode: 'rumus',
      rincian: `Menambah satu petugas sepanjang pagi (${orang(T2.nilai.jamPetugasTambah1Meja)} jam) memberi ${angka(T2.nilai.tungguRataTambah1MejaSepanjangPagi.rata, 1)} menit, jadi jadwal baru setara dengan menambah satu petugas, tanpa jam tambahan. Yang terlambat ${orang(T5.nilai.kepekaanPetugasBaki.awalBilaDiberi6JamTambahan.rata)} orang dengan petugas tambahan dan ${orang(T5.nilai.hanyaJadwal.rata)} dengan jadwal baru. Bila tunggu semua orang di check-in dan keamanan dijumlahkan, hasilnya ${orang(jamTunggu.awal.rata)} jam pada kondisi awal dan ${orang(jamTunggu.hanyaJadwal.rata)} jam dengan jadwal baru: yang tertolong adalah yang mepet, bukan rata-ratanya.`,
      adegan: 'Loket check-in buka dan tutup mengikuti jam. Antrean keamanan di sebelah kanannya mulai penuh.',
    },
    keamanan: {
      nama: 'Keamanan',
      lantai: 'l2',
      judul: 'Check-in lancar, antreannya pindah ke sini',
      masalah: `Setelah jadwal diatur, antre keamanan naik dari ${angkaMenit(T2.nilai.antreKeamananSebelum.rata)} menjadi ${angkaMenit(T2.nilai.antreKeamananSesudah.rata)} menit.`,
      coba: {
        ajakan: 'Tambah satu alat',
        satuan: 'Jam menunggu, semua orang dijumlahkan',
        angka: [
          { nilai: orang(jamTunggu.hanyaJadwal.rata), besar: jamTunggu.hanyaJadwal.rata, label: 'Belum ditambah', id: 'awal' },
          { nilai: orang(jamTunggu.jadwalDanXray.rata), besar: jamTunggu.jadwalDanXray.rata, label: 'Tambah mesin X-ray', id: 'xray' },
          { nilai: orang(jamTunggu.jadwalDanTempatBaki.rata), besar: jamTunggu.jadwalDanTempatBaki.rata, label: 'Tambah tempat baki', id: 'baki', baik: true },
        ],
        sakelar: [
          { id: 'awal', label: 'jadwal baru', kendali: jadwalBaru, terlambat: telat.jadwal },
          // Hasilnya membulat ke angka yang sama dengan jadwal baru; dijaga tests/konten
          { id: 'xray', label: 'jadwal baru + X-ray', kendali: jadwalBaru, coba: { xray: 2 }, terlambat: telat.jadwal },
          { id: 'baki', label: 'jadwal baru + tempat baki', kendali: { ...jadwalBaru, baki: awal.baki + 1 }, terlambat: telat.baki },
        ],
      },
      pelajaran: {
        judul: 'Yang lambat baki, bukan X-ray',
        konsep: 'Bottleneck',
        arti: 'Rangkaian kerja hanya secepat langkah paling lambatnya, di sini menata [[baki|baki]].',
        contoh: 'Menambah lajur jalan tol tidak menolong bila yang lambat adalah gardu bayarnya.',
      },
      kenapa: 'Aliran seluruh jalur ditentukan oleh langkah yang paling lambat. Mempercepat langkah lain tidak menambah aliran.',
      metode: 'rumus',
      rincian: `Satu jalur melewatkan ${orang(T3.nilai.dasar.rata)} orang per jam; dengan X-ray kedua ${orang(T3.nilai.tambahXray.rata)}, dengan tempat baki ketiga ${orang(T3.nilai.tambah1TempatBaki.rata)}. Antre keamanan dengan jadwal baru ${angka(T3.nilai.tungguAntreIkutGelombang.rata, 1)} menit; ditambah X-ray ${angka(T3.nilai.tungguAntreTambahXray.rata, 1)}; ditambah tempat baki ${angka(T3.nilai.tungguAntreTambahBaki.rata, 1)}. Jam menunggu menghitung check-in dan keamanan sekaligus.`,
      syarat: `Berlaku selama X-ray butuh kurang dari sekitar ${a.xrayBatasDetik} detik per baki (di sini ${a.xrayDetikPerBaki}). Pada ${a.xrayContohTerbalikDetik} detik hasilnya terbalik.`,
      adegan: 'Area keamanan di tengah lantai 2, antara check-in dan ruang tunggu, dengan jadwal petugas baru. Tiap jalur punya tempat baki, X-ray, dan tempat ambil barang.',
    },
    koper: {
      nama: 'Koper',
      lantai: 'l1',
      judul: 'Koper lebih lama menunggu daripada bergerak',
      masalah: `Ikuti koper kuning. Dari loket ke [[kereta|kereta-koper]] hanya ${angkaMenit(T4.nilai.sampaiKeKereta.rata)} menit.`,
      coba: {
        ajakan: 'Mana yang menolong?',
        satuan: 'Menit, dari pemiliknya mulai antre sampai koper dimuat',
        angka: [
          { nilai: angka(T4.nilai.perjalananAwal.rata, 1), besar: T4.nilai.perjalananAwal.rata, label: 'Kondisi awal', id: 'awal' },
          { nilai: angka(T4.nilai.perjalananBan2xCepat.rata, 1), besar: T4.nilai.perjalananBan2xCepat.rata, label: 'Ban dua kali lebih cepat', id: 'ban' },
          { nilai: angka(T4.nilai.perjalananIkutGelombang.rata, 1), besar: T4.nilai.perjalananIkutGelombang.rata, label: 'Loket mengikuti keramaian', id: 'jadwal', baik: true },
        ],
        sakelar: [
          { id: 'awal', label: 'kondisi awal', kendali: awal, terlambat: telat.awal },
          // Ban hanya membawa koper, jadi penumpangnya tidak terpengaruh
          { id: 'ban', label: 'ban koper lebih cepat', kendali: awal, coba: { ban: 2 }, terlambat: telat.awal },
          { id: 'jadwal', label: 'jadwal baru', kendali: jadwalBaru, terlambat: telat.jadwal },
        ],
      },
      pelajaran: {
        judul: 'Penyebabnya antrean, bukan ban',
        konsep: 'Aliran nilai (value stream)',
        arti: 'Pisahkan waktu bekerja dari waktu menunggu. Di sini yang paling lama adalah menunggu di antrean bersama pemiliknya.',
        contoh: 'Di klinik, pasien sering lebih lama duduk menunggu daripada diperiksa.',
      },
      kenapa: `Ban yang lebih cepat hanya memotong ${angkaMenit(T4.nilai.sampaiKeKereta.rata)} menit menjadi ${angkaMenit(T4.nilai.sampaiKeKeretaBan2xCepat.rata)} menit. Sesudah dimuat, koper masih menunggu keretanya berangkat. Hampir tidak ada koper yang tertinggal, karena check-in tutup sebelum koper terlalu mepet.`,
      metode: 'alur',
      adegan: 'Area koper di lantai 1, di bawah check-in dan keamanan. Koper turun dari loket, diperiksa, disortir, lalu dimuat ke kereta. Di sisi kiri, penumpang yang baru tiba mengambil bagasinya.',
    },
    gate: {
      nama: 'Ruang tunggu',
      lantai: 'l2',
      judul: 'Semua antrean tadi berujung di sini',
      masalah: 'Yang berkumpul di dekat check-in ditolak karena check-in sudah tutup. Ini satu pagi contoh, bukan rata-rata.',
      coba: {
        ajakan: 'Pasang satu per satu',
        satuan: `Rata-rata terlambat, dari ${orang(T5.nilai.total)} penumpang`,
        angka: [
          { nilai: orang(telat.awal), besar: telat.awal, label: 'Kondisi awal', id: 'awal' },
          { nilai: orang(telat.jadwal), besar: telat.jadwal, label: 'Jadwal petugas baru', id: 'jadwal', baik: true },
          { nilai: orang(telat.baki), besar: telat.baki, label: 'Jadwal + tempat baki', id: 'baki' },
        ],
        sakelar: [
          { id: 'awal', label: 'kondisi awal', kendali: awal, terlambat: telat.awal },
          { id: 'jadwal', label: 'jadwal baru', kendali: jadwalBaru, terlambat: telat.jadwal },
          { id: 'baki', label: 'jadwal baru + tempat baki', kendali: KENDALI_PERBAIKAN, terlambat: telat.baki },
        ],
        catatan: `Angka ${orang(telat.baki)} hanya bila tempat baki tidak butuh petugas baru. Bila petugasnya dari loket: ${orang(bakiAmbilPetugas)}.`,
      },
      pelajaran: {
        judul: 'Jadwal petugas paling menolong',
        konsep: 'Perbaikan menyeluruh',
        arti: 'Antrean bisa pindah ke titik berikutnya, jadi hasilnya diukur di ujung perjalanan.',
        contoh: 'Dapur restoran yang lebih cepat tidak menolong bila pelayannya tetap kurang.',
      },
      kenapa: `Mengatur jam buka loket saja sudah menurunkan yang terlambat dari ${orang(T5.nilai.awal.rata)} menjadi ${orang(T5.nilai.hanyaJadwal.rata)} orang. Sebagian antreannya pindah ke keamanan, jadi langkah berikutnya adalah satu tempat baki lagi di tiap jalur. Itu memangkas waktu tunggu semua orang dari ${orang(jamTunggu.hanyaJadwal.rata)} menjadi ${orang(jamTunggu.jadwalDanTempatBaki.rata)} jam.`,
      metode: 'banding',
      rincian: `Terlambat berarti baru dipanggil ke loket setelah check-in tutup, ${a.checkinTutupMenit} menit sebelum terbang, atau tiba di gate setelah pintunya tutup. Hanya satu antrean ${orang(T5.nilai.hanyaSatuAntrean.rata)}; hanya tempat baki ${orang(T5.nilai.hanyaTempatBaki.rata)}; hanya jadwal ${orang(T5.nilai.hanyaJadwal.rata)}; jadwal dan tempat baki ${orang(T5.nilai.jadwalDanTempatBaki.rata)}. Tiap pagi berbeda: kondisi awal ${rentang(T5.nilai.awal.min, T5.nilai.awal.maks)} orang, jadwal baru ${rentang(T5.nilai.hanyaJadwal.min, T5.nilai.hanyaJadwal.maks)}, ditambah tempat baki ${rentang(T5.nilai.jadwalDanTempatBaki.min, T5.nilai.jadwalDanTempatBaki.maks)}.`,
      syarat: `Antreannya tetap banyak dan jam petugas check-in tetap ${orang(T2.nilai.jamPetugas)}. Hasil jadwal saja tidak bergantung pada tempat baki. Tempat baki tambahan dianggap tidak butuh petugas baru; bila satu petugas untuk dua jalur diambil dari loket, hasilnya lebih buruk daripada kondisi awal.`,
      saran: {
        judul: 'Kalau kamu penumpangnya',
        isi: `Bawa koper? Tiba paling lambat ${a.tibaAmanMenit} menit sebelum terbang.`,
        dasar: `Dari 100 orang berkoper, yang terlambat ${orang(mepet.berkoper)} bila tiba ${rentang(mepet.dari, mepet.sampai!)} menit sebelumnya, dan ${orang(aman.berkoper)} bila tiba ${rentang(aman.dari, aman.sampai!)} menit. Ini hasil simulasi; ikuti anjuran maskapaimu.`,
      },
      adegan: 'Seluruh lantai 2. Penumpang berkoper yang ditolak karena check-in sudah tutup berkumpul di sisi kiri depan. Ruang tunggu dan gate ada di sisi kanan, sebelum pesawat.',
    },
  }
  return { pembuka, pos }
}

/** Teks tanpa penanda istilah. */
export const polos = (s: string) => s.replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1')
export const istilahDalam = (s: string) => [...s.matchAll(/\[\[[^|\]]+\|([^\]]+)\]\]/g)].map((m) => m[1]!)
