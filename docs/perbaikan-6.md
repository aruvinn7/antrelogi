# Perbaikan putaran 6 (hasil audit 26 Des 2026)

Rincian bukti: `.lanjut/a6-kebenaran.md`, `a6-pengunjung.md`, `a6-gambar.md`, `a6-teknis.md`. Tiap perbaikan perilaku disertai uji yang gagal sebelum diperbaiki. Bahasa: sederhana, padat, tanpa istilah tanpa arti. Klaim tur 28 -> 12 -> 4 dan `docs/temuan.json` tidak berubah.

## ISI (milik: src/mesin/**, src/konten/**, tests/mesin, tests/konten, docs/mesin-dan-data.md)
I1. Kesanggupan keamanan: ganti batas teoretis dengan aliran jenuh. Tabel 4 baki x 2 X-ray per jalur dari simulasi (skrip kecil di scripts/, hasilnya ditulis di data.ts, uji mencocokkan tabel dengan simulasi ulang yang pendek). `HasilPos.keamanan` mendapat `lewat` = orang/jam nyata seluruh jalur. Bandingkan dengan arus yang tiba di KEAMANAN (`HasilPos.keamanan.tiba` per blok 30 menit), bukan di pintu.
I2. "Tidak menolong" hanya ditulis bila tabel itu memang menunjukkan tambahan < 3%; selain itu tulis berapa naiknya.
I3. Check-in: antrean menumpuk sejak pukul X, terpanjang pukul Y ketika loketnya mulai mengejar; kalimat lain bila kedatangan tidak pernah melebihi kesanggupan.
I4. Ikhtisar: sebab, "Paling tersendat", dan saran Ruang tunggu tidak boleh saling bertentangan. Satu fungsi penentu dipakai ketiganya; bila hasil memburuk pakai `sebabTerlambat`.
I5. Tantangan hemat: pelajarannya jujur, yaitu menghemat jam loket butuh kelonggaran di keamanan. Tetap bisa lulus.
I6. PolyU = asumsi yang mengikuti modul pengajaran. STTKD: sebut hanya yang benar-benar ada di sumbernya; batas 58-275 ditandai asumsi bila tidak bisa dipastikan.
I7. Tulis akibat bila orang asal memilih baris (15,1 -> 21,1 menit, 28 -> 74 terlambat) di pos 2 dan metodologi: satu kalimat.
I8. Kalimat biaya untuk tempat baki, jalur, dan X-ray tambahan: `catatanBiaya(kendali): string | null` di papan.ts. ANTARMUKA menampilkannya di pos Keamanan, bukan hanya ikhtisar.
I9. Lembur: `Hasil.jamLembur` (kerja loket sesudah jadwal tutup), ikut di teks jam petugas: `teksJamPetugas(kendali, hasil)`. 0 bila kurang dari 0,5.
I10. Koper: tunggu terlama justru menanti kereta; yang membuat koper tertinggal adalah antrean check-in. Kalimat tur dan simulator memakai definisi yang sama ("dari loket ke kereta").
I11. "Tidak ada yang terlambat" hanya bila benar 0; selain itu "Hampir tidak ada". Kalimat "semua antrean selesai" dihapus.
I12. "Tertolong" hanya bila jumlah penumpangnya sama; selain itu "lebih sedikit" berikut persennya.
I13. "Ikut keramaian" disusun untuk jam datang biasa: tulis bila `datangAwal` diubah.
I14. Kedatangan tersibuk satu definisi dan satu satuan (per jam) di tur, simulator, grafik. "Rata-rata sepagi" = seluruh pagi (204), garis grafik ikut.
I15. Metodologi: lama check-in diambil dari satu penelitian, bukan "asumsi".
I16. Pos 1: tulis yang memang terlihat di adegan. Pos 2: satu kalimat kenapa 28 jadi 31.
Lalu ulangi sapuan 680 kendali acak milik pemeriksa (scratchpad a6/kebenaran) sampai tidak ada kalimat salah; simpan versi pendeknya (±60 kendali, < 20 dtk) sebagai uji.

## ANTARMUKA (milik: src/ui/**, src/keadaan.ts, src/tautan.ts, src/bukti.ts, src/index.css, tests/ui, tests/pos*)
A1. Masuk pos koper/gate di simulator memindahkan jam ke momen pembuka pos itu (`klipPos`); mengubah tuas tidak menggeser jam lagi. Setelah tuas diubah, adegan memang menunjukkan perubahannya.
A2. HP pendek (360x640, 390x664, 320x568): ruang adegan yang bebas >= 180 px di layar awal, tidak ada kendali yang saling menutup; bilah waktu boleh diringkas.
A3. "Grafiknya" terbuka pada pilihan yang sedang dipilih di kartu.
A4. Rancangan pengunjung tidak pernah hilang tanpa diminta: tombol Simulator di akhir tur membuka rancangan yang ada; "Ubah sendiri" menawarkan "Pakai contoh ini" dan "Lanjutkan rancanganku" bila sudah ada rancangan. Riwayat Urungkan bertahan setelah muat ulang.
A5. Tantangan selesai diingat; Urungkan memulihkan tantangan; yang aktif tampak jelas (latar biru muda) dengan satu tombol ke pos yang perlu dibuka lebih dulu.
A6. Panduan "Mengerti" tidak menutupi keterangan: menutup sendiri saat pindah pos atau adegan disentuh, atau setelah 8 detik terlihat.
A7. Menu HP memakai alamat yang sama dengan navbar.
A8. Grafik koper: tidak ada teks gelap di atas biru. Cari juga pelanggaran lain di seluruh situs.
A9. 1366x768: angka utama, tuas pertama, dan satu kalimat sebab terlihat tanpa menggulir di tiap pos simulator.
A10. Tampilkan I8 dan I9. Tulis "satu pagi contoh" dekat bilah waktu simulator, dan jumlah terlambat pada pagi itu bila berbeda > 10% dari rata-rata.
A11. Pilihan tur bertahan setelah muat ulang (sessionStorage).

A12. "Terlama N menit" di adegan dan denah (src/ui/antrean.ts) = lama menunggu SAMPAI SAAT INI (t - masuk), sama dengan warna baju.

## ORANG (milik: src/adegan/posisi.ts, gerak-tiba.ts, gerak-lintasan.ts, bagian/orang.ts, tests/adegan yang terkait)
O1. Ganti LOD: dua tingkat saling melengkapi, tidak pernah sama-sama kosong (orang.ts:206, `-(1 - majuLod)`).
O2. Tidak ada orang yang larut di tengah perjalanan (tanda MUNCUL sesudah `tahan`).
O3. Orang tiba tidak lenyap di trotoar terbuka: jalurnya berakhir di tempat yang masuk akal dan tertutup (pintu taksi/bus/mobil parkir, atau tepi maket).
O4. Toko: muncul dan lenyap hanya di balik dinding toko atau pintu, tidak di depannya.
O5. 140% penumpang: tidak ada tempat berdiri di jalur gate; pasangan < 0,3 m turun ke < 5.
Uji umum: dalam satu pagi (awal, perbaikan, 140%), larut < 1 hanya di titik lenyap yang terdaftar dan tertutup. 0 tembus, 0 loncat tetap berlaku.

## KENDARAAN (milik: src/adegan/bagian/apron.ts, jadwal-kendaraan.ts, bagian kendaraan/sekitar yang terkait, label.ts, benda gate/tangga, tests terkait)
K1. Mobil jalan layang +-5 m/dtk dengan rem dan gas halus, berhenti wajar di tepi terminal; tidak ada tabrakan; pada saat ramai di pos 1 tepi jalan memang tampak penuh, pada saat biasa lengang.
K2. Pesawat berangkat utuh: didorong mundur traktor, berbelok, lalu keluar lewat tepi maket; larut hanya sebentar di tepi, bayangan ikut. Kedatangan juga diperiksa.
K3. Pengemudi sederhana di traktor koper.
K4. Titik pos yang lantainya tertutup dipudarkan atau diberi tanda lantai, tidak menempel di pos lain (azimut 200 dan 290 tampilan Lantai 2).
K5. Tangga pesawat punya rangka penyangga; layar meja gate punya tiang.

## TERBIT: ditulis setelah laporan teknis masuk.
