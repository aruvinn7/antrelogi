# Perbaikan kelemahan (25 Des 2026, putaran 2): kontrak bersama
Mengalahkan docs/rombak.md bila bertentangan. Permintaan pemilik: kerjakan SEMUA kelemahan di .lanjut/audit-kelemahan.md, dan "lantai 1 nya kosong banget dan berasa tidak hidup banget coba tambahkan sesuatu atau mungkin ada proses lagi disitu". Aturan kerja, gaya, dan anggaran di docs/rombak.md tetap berlaku (putih bersih, aksen #6EC6F0, gerak santai 1x, tanpa garis penunjuk, tanpa topik ergonomi).
Denah: scripts/buat-denah.py -> src/adegan/denah.json (benda baru SUDAH dibuat). Gambar: D:\Temp\claude\s\783589427319\scratchpad\denah-baru2.png (atas lantai 2, bawah lantai 1, titik merah = kolom).

## Keputusan isi
1. Klaim utama menjadi 28 -> 12 (jadwal petugas saja, jam petugas sama). Tempat baki adalah langkah lanjutan: 4 bila tidak butuh petugas baru, 66 bila petugasnya diambil dari loket. Ketiganya terlihat di pos 6, bukan hanya di metodologi. Angka selalu dari temuan.json.
2. Rentang antarpagi dan kepekaan asumsi ditampilkan jujur dan mudah dimengerti: arah perbaikannya tetap, besarnya berubah.
3. Kartu = rata-rata banyak pagi; adegan = satu pagi contoh. Selalu bilang yang mana. Label adegan memakai "Terlama 38 menit", kartu "Rata-rata".
4. Dua tempat menumpuk sepanjang pagi, supaya sebelum/sesudah terlihat jelas di pos 5 dan 6:
   - Lantai 1 `zona-koper-tertinggal`: tiap koper yang tidak sempat naik kereta diletakkan di sana dan tetap ada sampai akhir pagi.
   - Lantai 2 `zona-terlambat`: tiap penumpang yang terlambat berkumpul di sana (depan `meja-bantuan`), tidak lagi memudar.
   - Tempat yang terisi pada KONDISI AWAL digambar sebagai garis bayangan tipis di lantai pada semua kondisi. Jadi pada kondisi baru terlihat berdampingan: tempat kosong = yang tertolong, tempat terisi = yang masih tertinggal.
   - Pos 5 dan 6 dibuka pada waktu ketika tumpukannya sudah berarti, dan pada jam yang sama untuk semua kondisi. Pos 6 sebaiknya saat jumlahnya sudah lengkap.
5. Lantai 1 bagian barat = aula bagasi datang; proses ini HANYA VISUAL dan ditulis jujur begitu di metodologi. Kereta dari pesawat yang tiba -> bongkar-tiba -> ban-tiba (tinggi, melintas di atas ban-maju) -> karusel1/2 -> diambil pemiliknya -> keluar lewat pintu depan ke pelataran. Tidak memakai pita kuning, supaya alur koper berangkat tetap yang utama.
6. Antrean yang menumpuk terlihat lewat grafik kecil antrean sepanjang pagi di bilah bawah yang bisa digeser (bukan timelapse).

## Antarmuka antaragen (nama tetap)
- `src/adegan/tertinggal.ts` (ALUR): `koperTertinggal(r): Float64Array` dan `orangTerlambat(r): Float64Array` = saat tiap koper/orang mulai tertinggal, terurut naik; panjangnya sama dengan hitungan mesin (seed 16 awal: 66 koper, 32 orang). `letakKoperTertinggal(n, keluar)` dan `letakTerlambat(n, keluar)` = tempat ke-n (x, z, arah). `jumlahAwal(): {koper, orang}` untuk garis bayangan (dari Rekaman KENDALI_AWAL yang dihitung sekali, malas; bila berat, konstanta yang diuji). Tanpa three.js supaya bisa dipakai UI dan denah 2D.
- `src/adegan/gerak-tiba.ts` (LANTAI1): fungsi murni waktu untuk koper datang, kereta datang, dan orang datang; `isiOrangTiba(t, keluar: PosisiOrang, mulai: number): number` mengisi orang tambahan memakai KLIP dan lantai 1. ALUR memanggilnya dari orang.ts (kapasitas instans sudah dihitung, paling banyak 90 orang; HP lebih sedikit).
- temuan.json (HITUNG): T1/T5 dihitung ulang dengan jarak denah baru; `T6.nilai.layanan` dan `T6.nilai.datang` = larik `{ubah: number, awal, jadwal, jadwalBaki}` berisi {rata,min,maks} orang terlambat; layanan ubah -10, 0, 10 (persen); datang ubah -10, 0, 10 (menit, positif = datang lebih awal). Tipe Temuan di src/konten/temuan.ts ikut dari JSON.
- Label adegan membaca tertinggal.ts: "Tertinggal 41 koper", "Ketinggalan pesawat 32 orang".

## Pemilik berkas
| Agen | Berkas |
|---|---|
| HITUNG | src/mesin/**, docs/temuan.json, docs/percobaan/mesin/**, docs/mesin-dan-data.md, tests/mesin/** |
| LANTAI1 | bagian/gedung.ts, lantai2.ts, koper.ts, alur-lantai.ts, keamanan.ts, pembatas.ts, daftar.ts, berkas baru bagian/lantai1.ts, gerak-tiba.ts, jalan.ts, sekitar.ts, kendaraan.ts + ujinya; di scripts/buat-denah.py hanya benda L1 dan T |
| ALUR | denah.ts, posisi.ts, klip.ts, sudut.ts, kamera.ts, gerak-koper.ts, tertinggal.ts, bagian/orang.ts, orangPose.ts, baca.ts, apron.ts, uji.tsx + ujinya; di buat-denah.py benda L2 dan jalur |
| UI | src/konten/**, src/ui/**, src/index.css, src/keadaan.ts, bagian/label.ts + tests/konten, tests/ui, tests/adegan/label.test.ts |
| CEPAT | Panggung.tsx, aset.ts, mutu.ts, gelung.ts, peta.ts, bahan.ts, tekstur.ts, bayangan.ts, cahaya.ts, prosedural/**, scripts/kompres-model.mjs, vite.config.ts, public/model + ujinya |
Koordinator: index.html, README, git, tests/ui/peramban.mjs, ukur GPU, build akhir. Perlu ubahan di berkas agen lain: kirim pesan ke pemiliknya atau ke "main".
Git sudah ada (cadangan versi sebelum putaran ini: commit pertama). Agen TIDAK menjalankan git add/commit/checkout/stash/reset; `git diff` dan `git show` boleh. Catatan tiap agen: D:\app\project\3d\.lanjut\p2-<agen>.md (maks 40 baris, perbarui tiap langkah penting).

## Lanjutan sesudah terhenti (15.10)
Semua agen berhenti mendadak karena batas pemakaian; pekerjaannya tersimpan di berkas. Agen pengganti: baca catatan pendahulu (.lanjut/p2-*.md) dan `git diff -- <berkas milik Anda>` serta berkas baru, lalu teruskan, jangan mengulang dari nol.
- Memori komputer terbatas (14 GB, bebas 4). Peramban, build, dan seluruh rangkaian uji WAJIB lewat `bash D:/Temp/claude/s/783589427319/scratchpad/antre.sh <perintah>` (maksimal 2 sekaligus untuk semua agen, dibatasi 170 detik). Tutup peramban dan server sendiri segera sesudah dipakai; jangan meninggalkan proses latar.
- Server 5290 sedang MATI. Untuk memotret aplikasi utuh, buka server sementara dari skrip (bukaServer di scripts/_adegan.mjs) dan tutup di akhir skrip. Port 5292 dan headless Edge lama milik sesi lain: jangan disentuh.
- Perbarui catatan .lanjut SETIAP selesai satu butir (cukup 1-2 baris), karena batas pemakaian bisa datang lagi.
- Selesai: tertinggal.ts (ALUR), temuan.json + T6 + jarak (HITUNG). Angka dan syarat teksnya: layanan -10/0/+10 = 14/8/0, 28/12/4, 82/41/32; datang -10/0/+10 = 76/59/36, 28/12/4, 8/3/0. Jangan menulis "selalu membaik" (jadwal saja 37-40 dari 40 pagi); rata-rata yang membulat ke 0 ditulis "hampir 0"; jadwal tidak disusun ulang saat asumsi diubah. Pembanding "tadinya n" dibandingkan pada jam yang sama.
- `keLoket` di denah.json usang: ALUR menghapusnya. loketX, urutanLoket, dan ujung antre-tunggal/ke-loket/antre-loketN tidak boleh digeser (dijaga tests/mesin/jarak-denah.test.ts).
- Format isian gerak-tiba.ts untuk orang.ts (LANTAI1 -> ALUR):
  1. isiOrangTiba(t, keluar, mulai): sekitar 35 orang; lantai 1, y 0, ikut b.lihatL1 (juga di pelataran depan); orang[k] = ORANG_TIBA (20000) + 0..127 tetap selama tampak; tunggu 0; bawaKoper 1 sesudah mengambil koper. Nomor >= 20000 tidak boleh mengindeks larik rekaman; petakan ke slot sendiri (MAKS_ID_TIBA = 128).
  2. Warna koper = warnaKoperTiba(orang). Tanpa koper kabin/ransel saat bawaKoper 0. Skala = 0,92 + 0,15 * acak(orang, 1).
  3. isiPetugasTiba(t, keluar, 0, r): petugas lantai 1, tubuh 'petugas', orang >= 30000. Dua petugas kereta di orang.ts (tambahTugas 'petugas-koper', k 0 dan 2) dihapus; petugas meja-periksa tetap di orang.ts.
  4. klip = KLIP; fase selain klip jalan sudah lengkap 0..1 (jangan ditambah jam); cepat dalam m/detik.
- Agen bisa saling berkirim pesan hanya lewat "main".
