# Rombakan tata letak (25 Des 2026): kontrak bersama
Permintaan pemilik: tata letak boleh dirombak total bila memperjelas alur dan konsep teknik industri; penunjuk cukup titik bulat (tanpa garis/panah penghubung); desain keseluruhan lebih bagus; isi kartu dan penyajian konsep lebih bermutu, boleh ada pop-up grafik di tiap pos. Pengunjungnya orang awam. Dokumen ini mengalahkan dokumen lama bila bertentangan.

## Tata letak
Satu garis lurus kiri ke kanan, semua penumpang di lantai 2: jalan layang & pintu (x -36) > check-in > antrean keamanan > 4 jalur keamanan > ruang tunggu > gate (x 36) > pesawat. TIDAK ada eskalator dan orang tidak pernah ke lantai 1. Koper turun lewat tabung di (-8.5, -12.9), lalu di lantai 1 berjalan searah penumpang: ban-maju > ban-sortir (x-ray, meja periksa, 5 cabang, 5 kereta) > pintu timur > pesawat.
- Koordinat: `src/adegan/denah.json`, dibuat `python scripts/buat-denah.py` (satu-satunya tempat mengubah angka). Tapak x -36..36, z -14..14. Gambar: D:\Temp\claude\s\783589427319\scratchpad\denah-baru.png (atas lantai 2, bawah lantai 1).
- Loket sekarang berderet menurut x, menghadap +z (ke arah kamera); petugas berdiri di z lebih kecil; penumpang dilayani di z -9,2; antrean memanjang searah z.
- Jalur keamanan tetap searah x, bergeser +8 dari yang lama dan berada di lantai 2, tepi z = keamananZ.
- Bangunan luar di barat bergeser -12, di timur +12 (sudah ada di denah.json).

## Model potongan, bukan lantai melayang
Lantai 2 tidak pernah terangkat lagi: `b.angkat` selalu 0, yLantai2 selalu 7. Muka depan (z = 14) TERBUKA: lantai 1 terlihat dari depan di bawah pelat lantai 2 (pada elevasi 30 derajat tampak 12 m terdepan, tempat semua peralatan koper berada). Tampilan: 'keduanya' = gedung utuh dipotong; 'lantai2' = sama tetapi bidikan ke atas; 'lantai1' = lantai 2 dan isinya memudar supaya area koper terlihat penuh.
Pos keamanan pindah ke lantai 2. Hanya pos koper yang memakai lantai 1.

## Gaya
Putih bersih #FFFFFF dominan; aksen #6EC6F0; biru teks/tautan #1271B0; biru tua #1C4F7C (3D: #2F8FCB, #2B5D8A); kuning #FFCB52 untuk koper dan rambu; koral #DB4A36 hanya untuk "terlalu lama/terlambat". Dua pita alur di lantai: biru muda untuk penumpang (pintu sampai gate), kuning untuk koper (lantai 1). Gerak santai, waktu nyata 1x.

## Mesin simulasi TIDAK berubah
src/mesin/** dan docs/temuan.json tetap. Lama berjalan antartahap di mesin (85 detik loket ke antrean keamanan, 70 detik keamanan ke ruang tunggu, 40 detik ke gate) tetap berlaku; adegan mengisinya dengan berjalan santai atau berhenti wajar. Kata "eskalator" di teks untuk pengunjung diganti "berjalan ke keamanan/ruang tunggu".

## Pemilik berkas (jangan menyentuh milik agen lain; bila perlu, kirim pesan ke koordinator "main")
| Agen | Berkas |
|---|---|
| ALUR | scripts/buat-denah.py, denah.json, denah.ts, posisi.ts, klip.ts, gerak-koper.ts, kamera.ts, Panggung.tsx, tipe.ts, uji.tsx, bagian/orang.ts, orangPose.ts, baca.ts + ujinya |
| GEDUNG | bagian/gedung.ts, lantai2.ts, keamanan.ts, koper.ts, pembatas.ts, peta.ts, daftar.ts, bahan.ts, tekstur.ts + ujinya |
| LUAR | bagian/sekitar.ts, jalan.ts, kendaraan.ts, apron.ts, prosedural/** + ujinya |
| PENANDA | bagian/label.ts, src/ui/Denah2D.tsx, denahData.ts, Kerangka.tsx, WadahAdegan.tsx, src/ui/kamera/penanda CSS di berkas baru src/ui/penanda.css + ujinya |
| ISI | src/konten/**, src/ui/KartuTur.tsx, Teks.tsx, Lembar.tsx, Dialog.tsx, Metodologi.tsx, Grafik*.tsx, bukti.ts, berkas baru src/ui/grafik/**, src/index.css, src/keadaan.ts + tests/konten, tests/ui |
Koordinator: integrasi, tests/ui/peramban.mjs, ukur GPU, build.

## Aturan kerja
- Kelima agen bekerja bersamaan di folder yang sama: adegan bisa rusak sementara karena agen lain. Uji berkas sendiri lebih dulu; untuk potret, pakai `--bagian` milik sendiri.
- Potret: node scripts/potret.mjs --pos ringkasan --t 05.50 --lebar 1600 --tinggi 900 --keluaran <png>; lihat hasilnya dengan Read dan ulangi sampai benar-benar bagus. Satu proses peramban per agen pada satu waktu. Jangan menjalankan scripts/ukur.mjs (hanya koordinator).
- Anggaran: panggilan gambar total <= 140, segitiga <= 1,1 juta, HP lebih ringan; hindari `flat varying`.
- Jangan git init/commit, jangan menerbitkan apa pun, jangan mematikan proses yang bukan milik sendiri (server dev 5290 milik koordinator), jangan menjalankan vite build. Perintah tunggal <= 1 menit.
- Cadangan sebelum rombakan: D:\Temp\claude\s\783589427319\scratchpad\cadangan2 (hanya dibaca).
- Catatan lanjutan tiap agen: D:\app\project\3d\.lanjut\rombak-<agen>.md (maks 40 baris: selesai, sedang, berikutnya, berkas, cara cek), diperbarui tiap langkah penting. INDEX.md hanya diubah koordinator.
- Uji yang maknanya memang berubah boleh disesuaikan; jangan melonggarkan uji untuk menutupi cacat.
- Laporan akhir singkat, bahasa Indonesia: apa yang berubah, uji, jalur potret, kekurangan yang tersisa.
