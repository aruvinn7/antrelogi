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
- Angka utama: **Penumpang terlambat 28 → N** (awal → rancangan), dengan satu kalimat sebab.
- **Papan pos**: enam baris berurutan (1 Kedatangan ... 6 Ruang tunggu). Tiap baris: nomor, nama, satu angka penting awal → rancangan, dan status Lancar / Padat / Macet (teks dan bentuk, bukan hanya warna). Satu baris ditandai **Paling tersendat**. Klik baris atau titik di terminal membuka pos itu.
- **Mulai dari**: keadaan siap pakai (pagi biasa, musim mudik, dst.) dan 3 **tantangan** bertujuan jelas yang dicek otomatis, misalnya "Di bawah 5 terlambat tanpa menambah jam petugas".
- Urungkan, kembali ke awal, bagikan.
### Pos di simulator (`#simulator/<pos>`)
Susunan sama di semua pos: nomor pos (sama dengan tur) → 2-3 angka awal → rancangan → SATU grafik pos itu dari `Hasil.pos` → tuas pos itu → **Kenapa begini**, satu-dua kalimat yang dihitung dari keadaan (misalnya "Pukul 05.00 datang 210 orang per jam, loketnya hanya sanggup 130. Selisihnya menjadi antrean.") → tautan "Pelajari konsepnya" ke pos tur yang sama. Yang terlambat selalu terlihat di kaki panel, supaya akibat di ujung ikut terbaca.
| Pos | Tuas | Grafik |
|---|---|---|
| Kedatangan | jumlah penumpang; datang lebih awal (`datangAwal`) | orang datang per setengah jam lawan kesanggupan loket |
| Check-in | bentuk antrean; loket | panjang antrean sepanjang pagi |
| Jadwal petugas | rata / ikut keramaian / **susun sendiri**: 6 batang per jam yang bisa ditarik atau ditambah-kurangi, dengan garis kebutuhan di belakangnya dan hitungan jam petugas "36 dari 36" | batang itu sendiri |
| Keamanan | jalur; tempat baki; X-ray | kesanggupan tiap langkah; yang terkecil ditandai |
| Koper | ban 1x/2x | perjalanan koper: menunggu lawan dikerjakan; koper tertinggal |
| Ruang tunggu | tidak ada; ringkasan semua tuas yang diubah, tiap tuas bisa dikembalikan | terlambat per penerbangan, dan di mana mereka tertahan |
Adegan memutar rancangan yang sama (pilihan putar awal/rancangan tetap ada). Kamera dan lantai mengikuti pos.

## Tur
Tiap pos punya satu pelajaran dengan alur tetap: **Masalah** (apa yang terlihat di terminal, satu kalimat) → **Coba** (2-3 pilihan yang langsung mengubah terminal dan batang hasilnya) → **Pelajaran** (nama konsep, artinya satu kalimat, contoh sehari-hari). Grafik pop-up dan penjelasan lengkap tetap ada.
Ceritanya bersambung: angka **penumpang terlambat** ikut dari pos ke pos (28 di awal, 12 setelah jadwal, lalu dengan tempat baki), sehingga orang melihat akibat tiap perbaikan pada hasil akhir. Pos check-in: bentuk antrean tidak mempercepat, tetapi lebih adil. Pos koper: akibat dari hulu.
Tiap pos punya tombol "Ubah sendiri", yang membuka simulator PADA POS YANG SAMA dengan kondisi yang sedang diputar. Akhir tur membawa perbaikan yang sudah dipasang ke simulator.

## Pembagian
- **MESIN**: src/mesin/**, tests/mesin/**, docs/mesin-dan-data.md. Tipe di src/mesin/tipe.ts sudah ditulis koordinator dan mengikat.
- **UI**: src/keadaan.ts, src/App.tsx, src/konten/**, src/ui/**, src/index.css, tests/ui, tests/konten.
- Hasil untuk KENDALI_AWAL dan docs/temuan.json tidak boleh berubah.

## Angka tantangan
Diukur dengan mesin, 40 pagi (seed 1-40). Aturan untuk ketiganya: jam datang tidak diubah (`datangAwal` 0; kalau boleh, "datang 15 menit lebih awal" sendirian sudah memberi 3,8 dan tantangan 1 selesai tanpa berpikir), jumlah penumpang sesuai tantangan. Putuskan berhasil dari **40 pagi**, bukan 8, dan dari angka yang **sudah dibulatkan**, supaya sama dengan yang terbaca. Jadwal ditulis per jam 04-09. "Jam" = jam petugas loket saja; jalur dan tempat baki tambahan tidak dihitung sebagai jam petugas.

**1. Pagi biasa: di bawah 5 terlambat, paling banyak 36 jam.** Mulai: kondisi awal (28,3).
| Rancangan | Jam | Terlambat | |
|---|---|---|---|
| Ikut keramaian + 3 tempat baki | 36 | 3,8 | berhasil |
| Ikut keramaian + 3 jalur | 36 | 3,7 | berhasil |
| Sendiri 5 8 5 7 8 3 + 3 tempat baki | 36 | 2,9 | berhasil, terbaik yang ditemukan |
| Ikut keramaian + 3 tempat baki + satu antrean | 36 | 5,5 | nyaris |
| Ikut keramaian + X-ray kedua | 36 | 11,6 | gagal |
| Ikut keramaian saja | 36 | 12,3 | gagal |
| 4 jalur, 4 tempat baki, X-ray kedua, jadwal rata | 36 | 22,1 | gagal: macetnya di check-in |
| 3 tempat baki saja | 36 | 22,3 | gagal |
| 7 loket / 8 loket rata | 42 / 48 | 12,3 / 9,2 | gagal, dan melebihi jam |

Pelajaran: harus membenahi dua titik, jadwal loket lalu keamanan. Dari 20 jadwal yang berbeda satu jam dari jadwal terbaik, 6 juga berhasil.

**2. Musim mudik (130%): di bawah 50 terlambat, paling banyak 44 jam.** Mulai: kondisi awal dengan 130% (407,9).
| Rancangan | Jam | Terlambat | |
|---|---|---|---|
| Sendiri 6 8 8 8 8 6 + 3 jalur | 44 | 38,6 | berhasil, terbaik yang ditemukan |
| Sendiri 5 8 8 8 8 7 + 3 jalur | 44 | 41,7 | berhasil |
| Sendiri 7 8 8 8 8 5 + 3 jalur | 44 | 44,5 | berhasil |
| Sendiri 6 8 8 8 8 6 + 4 tempat baki | 44 | 48,4 | berhasil |
| Sendiri 6 8 8 8 8 6 + 3 tempat baki | 44 | 53,1 | nyaris |
| Ikut keramaian 7 loket + 3 jalur | 42 | 74,5 | gagal |
| 8 loket + 3 jalur | 48 | 19,2 | gagal: melebihi jam |
| 8 loket saja | 48 | 353,6 | gagal: macet pindah ke keamanan |
| Sendiri 6 8 8 8 8 6 saja | 44 | 365,9 | gagal |

Pelajaran: saat sangat ramai, menambah loket saja hampir tidak menolong; keamanan ikut dibuka. Dengan 42 jam yang terbaik ditemukan 61, jadi 44 bukan angka longgar.

**3. Pagi hemat: tetap paling banyak 28 terlambat, dengan paling banyak 32 jam.** Mulai: kondisi awal (28,3; 36 jam).
| Rancangan | Jam | Terlambat | |
|---|---|---|---|
| Sendiri 3 8 5 6 8 2 + 3 tempat baki | 32 | 21,4 | berhasil, terbaik yang ditemukan |
| Sendiri 3 8 5 7 8 1 + 3 jalur | 32 | 23,2 | berhasil |
| Sendiri 3 8 5 7 8 1 + 3 tempat baki | 32 | 23,4 | berhasil |
| Sendiri 4 8 5 6 8 1 saja | 32 | 35,2 | gagal |
| Sendiri 5 6 5 6 6 4 + 3 tempat baki | 32 | 67,2 | gagal: terlalu rata |
| Ikut keramaian 5 loket + 3 tempat baki | 30 | 66,1 | gagal |
| 5 loket rata | 30 | 174,3 | gagal |
| Sendiri 4 8 5 7 8 2 saja | 34 | 18,9 | gagal: melebihi 32 jam, tetapi tanpa menyentuh keamanan |

Pelajaran: 4 jam petugas bisa dihemat bila loket ditaruh pada jam yang ramai. Dengan 31 jam yang terbaik ditemukan 32,0, jadi 32 jam adalah batas terendah yang kami temukan. "Terbaik" di sini dari pencarian lokal (pagi latihan 101-108, lalu diuji pada 1-40), bukan jaminan yang terbaik.
