# Rancang ulang simulator dan pos (putaran 5)
Keluhan pemilik: di simulator, mengeklik pos di terminal malah melompat ke tur bawaan dan mengabaikan pengaturannya. Isi pos juga perlu dirancang ulang. Sasaran: orang awam mengerti dalam sekali lihat apa yang diatur, apa akibatnya, dan kenapa.

## Aturan inti
1. **Dua mode yang tidak pernah tertukar.** Tur = cerita tetap dengan percobaan siap pakai. Simulator = rancangan pengunjung. Mengeklik titik pos, nomor pos, N/B, atau tautan apa pun di simulator TETAP di simulator dan memakai `kendali` pengunjung. Hanya tombol "Tur" yang membawa ke tur, pada pos yang sama.
2. Rancangan tidak pernah hilang: berpindah mode, pos, atau halaman menyimpannya; alamat simulator memuatnya (`#simulator/keamanan?...`; alamat lama `#simulator?...` tetap terbaca). Bila di tur dan ada rancangan, tampilkan baris kecil "Rancanganmu tersimpan" dengan tombol kembali.
3. Selalu terbaca kondisi apa yang sedang diputar terminal: tanda kecil di bilah waktu, "Memutar: rancanganmu" / "kondisi awal" / nama percobaan tur.
4. Setiap angka dihitung dari kondisi yang sedang berlaku. Di simulator tidak ada angka dari temuan.json.
5. Bahasa: Indonesia sehari-hari, kalimat pendek, padat. Istilah asing hanya sebagai nama konsep dengan artinya. Pertanyaan "Satu antrean panjang atau banyak antrean pendek, mana lebih cepat?" wajib tetap ada. Tidak ada topik ergonomi.
6. Tampilan: kartu putih, aksen biru muda, sesuai index.css. TIDAK boleh ada teks gelap di atas biru. Tanpa garis/panah penunjuk di adegan, cukup titik bulat. Bekerja di 1920, 1366, 390, 360, dan HP miring; di HP lembarnya tidak menutupi terminal lebih dari sekarang.

## Simulator
### Ikhtisar (`#simulator`)
- Angka utama: **Penumpang terlambat 44 → N** (awal → rancangan), dengan satu kalimat sebab.
- **Papan pos**: enam baris berurutan (1 Kedatangan ... 6 Ruang tunggu). Tiap baris: nomor, nama, satu angka penting awal → rancangan, dan status Lancar / Padat / Macet (teks dan bentuk, bukan hanya warna). Satu baris ditandai **Paling tersendat**. Klik baris atau titik di terminal membuka pos itu.
- **Mulai dari**: keadaan siap pakai (pagi biasa, musim mudik, dst.) dan 3 **tantangan** bertujuan jelas yang dicek otomatis, misalnya "Paling banyak 12 terlambat tanpa menambah jam petugas".
- Urungkan, kembali ke awal, bagikan.
### Pos di simulator (`#simulator/<pos>`)
Susunan sama di semua pos: nomor pos (sama dengan tur) → 2-3 angka awal → rancangan → SATU grafik pos itu dari `Hasil.pos` → tuas pos itu → **Kenapa begini**, satu-dua kalimat yang dihitung dari keadaan (misalnya "Pukul 05.00 datang 210 orang per jam, loketnya hanya sanggup 130. Selisihnya menjadi antrean.") → tautan "Pelajari konsepnya" ke pos tur yang sama. Yang terlambat selalu terlihat di kaki panel, supaya akibat di ujung ikut terbaca.
| Pos | Tuas | Grafik |
|---|---|---|
| Kedatangan | jumlah penumpang; datang lebih awal (`datangAwal`) | orang datang per setengah jam lawan kesanggupan loket |
| Check-in | bentuk antrean; loket | panjang antrean sepanjang pagi |
| Jadwal petugas | rata / ikut keramaian / **susun sendiri**: 6 batang per jam yang bisa ditarik atau ditambah-kurangi, dengan garis kebutuhan di belakangnya dan hitungan jam petugas "36 dari 36" | batang itu sendiri |
| Keamanan | jalur; tempat baki; X-ray | kesanggupan tiap langkah; yang terkecil ditandai |
| Koper | ban 1x/2x | perjalanan koper: menunggu lawan dikerjakan |
| Ruang tunggu | tidak ada; ringkasan semua tuas yang diubah, tiap tuas bisa dikembalikan | terlambat per penerbangan, dan di mana mereka tertahan |
Adegan memutar rancangan yang sama (pilihan putar awal/rancangan tetap ada). Kamera dan lantai mengikuti pos.

## Tur
Tiap pos punya satu pelajaran dengan alur tetap: **Masalah** (apa yang terlihat di terminal, satu kalimat) → **Coba** (2-3 pilihan yang langsung mengubah terminal dan batang hasilnya) → **Pelajaran** (nama konsep, artinya satu kalimat, contoh sehari-hari). Grafik pop-up dan penjelasan lengkap tetap ada.
Ceritanya bersambung: angka **penumpang terlambat** ikut dari pos ke pos (44 di awal, 14 setelah jadwal, lalu dengan tempat baki), sehingga orang melihat akibat tiap perbaikan pada hasil akhir. Pos check-in: bentuk antrean tidak mempercepat, tetapi lebih adil. Pos koper: akibat dari hulu.
Tiap pos punya tombol "Ubah sendiri", yang membuka simulator PADA POS YANG SAMA dengan kondisi yang sedang diputar. Akhir tur membawa perbaikan yang sudah dipasang ke simulator.

## Pembagian
- **MESIN**: src/mesin/**, tests/mesin/**, docs/mesin-dan-data.md. Tipe di src/mesin/tipe.ts sudah ditulis koordinator dan mengikat.
- **UI**: src/keadaan.ts, src/App.tsx, src/konten/**, src/ui/**, src/index.css, tests/ui, tests/konten.
- Hasil untuk KENDALI_AWAL dan docs/temuan.json tidak boleh berubah.

## Angka tantangan
Diukur dengan mesin sesudah check-in bisa tutup (27 Desember 2026), 40 pagi (seed 1-40). Dijaga `tests/mesin/tantangan.test.ts`. Untuk ketiganya jam datang tidak boleh diubah dan jumlah penumpangnya tetap.

| Tantangan | Rancangan | Jam | Terlambat | |
|---|---|---|---|---|
| 1. Pagi biasa: paling banyak 12, 36 jam | Ikut keramaian + 3 tempat baki | 36 | 10,3 | berhasil |
| | Ikut keramaian saja | 36 | 14,2 | gagal |
| | 4 jalur, 4 tempat baki, X-ray kedua, jadwal rata | 36 | 44,0 | gagal: tertahan di check-in |
| 2. Mudik 130%: paling banyak 75, 44 jam | Sendiri 6 8 8 8 8 6 + 3 jalur | 44 | 64,8 | berhasil |
| | Sendiri 6 8 8 8 8 6 saja | 44 | 280,9 | gagal: pindah ke keamanan |
| | 8 loket saja | 48 | 291,1 | gagal, dan melebihi jam |
| 3. Hemat: paling banyak 40, 32 jam | Sendiri 4 8 4 6 8 2 | 32 | 34,9 | berhasil |
| | Sendiri 5 6 5 6 6 4 + 3 tempat baki | 32 | 71,5 | gagal: terlalu rata |
| | 5 loket rata + 3 tempat baki | 30 | 119,3 | gagal |
