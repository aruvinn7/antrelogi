# PRD `giliran.`: informasi dan pengalaman pengunjung

> Nama situs sekarang **antrelogi** (25 Des 2026); `giliran.` di dokumen ini adalah nama lama.

> Tata letak, palet, penunjuk, dan isi kartu sudah berganti sejak 25 Des 2026. Bila berbeda, yang berlaku adalah docs/rombak.md.

Versi 1.0, 25 Desember 2026. Tunduk pada [kontrak.md](kontrak.md). Mesin dan jadwal kerja ada di `mesin-dan-data.md` dan `rencana-eksekusi.md`, tampilan 3D di `desain-3d.md`. Dokumen ini memutuskan apa yang dibaca, dilihat, dan dilakukan pengunjung.

Penanda: [S] bersumber, [A] asumsi, [U] terukur, [T] target belum diukur. Angka hasil dibaca aplikasi dari `docs/temuan.json`.

## 1. Identitas

| Hal | Keputusan |
|---|---|
| Nama | **`giliran.`** (huruf kecil, titik berwarna `#35AECB`) |
| Cadangan | `lengang.`, `landas.` |
| Bandara | Bandara Teluk Kirana (fiktif) |
| Maskapai | Selasar Air (fiktif) |
| Kalimat inti | **"Penumpangnya sama, jam petugasnya sama. Yang diatur ulang gilirannya."** |
| Label tetap | "Data simulasi" |

- `giliran` adalah kata sehari-hari untuk isi situs ini: siapa dilayani, kapan, dan di mana.
- Pencarian web 25 Desember 2026 tidak menemukan produk, maskapai, atau bandara dengan nama-nama terpilih. Itu bukan pemeriksaan merek atau domain; pemilik perlu mengeceknya sebelum membeli domain.
- Ekor pesawat cukup bidang biru dengan ujung kuning. Tanpa burung, tanpa lambang, tanpa susunan garis yang menyerupai maskapai nyata.
- "Jam petugasnya sama" berlaku untuk check-in: 36 jam sebelum dan sesudah. Kalimat itu **selalu** disertai catatan: "Satu tempat baki ditambah di tiap jalur keamanan, dianggap tidak butuh petugas baru." Klaim terkuat, tanpa anggapan itu, adalah jadwal saja: 28 → 12.

## 2. Tujuan dan cakupan

**Tujuan:** menunjukkan bahwa pembuatnya bisa mengubah masalah antrean menjadi model, menemukan penyebabnya, lalu menjelaskannya kepada orang awam.

| Pembaca | Yang harus didapat |
|---|---|
| Publik awam | Satu hal baru tentang antrean, tanpa istilah |
| Perekrut HR | Masalah, hasil, dan peran pembuat dalam 60 detik |
| Manajer operasi | Rumus, asumsi, dan batasan yang bisa diperiksa |

| Ukuran sukses | Target [T] | Cara menguji |
|---|---|---|
| Menyebut hasil utama setelah 60 detik | 4 dari 5 orang | Uji baca, bagian 9.3 |
| Mengubah satu kontrol dan membaca hasilnya tanpa bantuan | 4 dari 5 orang | Uji baca |
| Menemukan asumsi waktu layanan dalam 60 detik | 1 dari 1 pembaca teknis | Uji baca |
| Teks pertama terbaca di HP kelas menengah | ≤ 2,5 detik | Lighthouse, profil mobile |
| Kelancaran 3D | Mengikuti `desain-3d.md` | Perangkat asli |

**Versi 1 (terbit):** layar pertama, tur 6 pos dengan tebakan, simulator 6 kontrol dan 4 preset, metodologi satu halaman, glosarium, tautan bagikan, tampilan HP, kerangka terminal selama 3D dimuat.

**Bila waktu kurang, potong dengan urutan ini:** (1) grafik di simulator, (2) preset ketiga dan keempat, (3) tebakan di pos `datang` dan `koper`; pos itu tetap ada sebagai temuan saja. Jangan memotong metodologi, tampilan HP, atau label data simulasi.

**Lanjutan:** klik satu penumpang untuk mengikuti perjalanannya, simpan beberapa rancangan, bahasa Inggris.

**Sengaja tidak dibuat:** login, server, data bandara nyata, prediksi, harga atau rupiah, operasi pesawat, kedatangan penumpang dari pesawat, ergonomi, skor permainan, suara. Sebut "simulator", bukan *digital twin*.

## 3. Alur pengunjung

### 3.1 Layar pertama

| Detik | Terlihat | Dilakukan | Dipahami |
|---|---|---|---|
| 0–2 | Kartu teks, angka besar, dan kerangka terminal | Membaca | Ini tentang antrean bandara |
| 2–5 | Terminal 3D menggantikan denah di tempat yang sama; kartu tidak bergeser | – | Dua lantai, orang bergerak |
| 5–10 | Lantai 2 terangkat pelan, sekali saja | Boleh memutar adegan | Atas untuk check-in dan menunggu, bawah untuk keamanan dan koper |
| 10+ | Diam menunggu | `Mulai tur` atau `Buka simulator` | Hasil utama sudah terbaca tanpa menekan apa pun |

Tidak ada layar pembuka, musik, jendela sembulan, atau petunjuk cara menggeser yang menutupi adegan.

### 3.2 Jalur cepat, 60 detik

| Detik | Tempat | Yang terjadi |
|---|---|---|
| 0–10 | Layar pertama | Membaca hasil utama |
| 10–18 | `datang` | Melihat gelombang penumpang; tebakan boleh dilewati |
| 18–42 | `checkin` | Menebak, menonton 8 detik, membaca temuan |
| 42–45 | – | Menekan `Langsung ke hasil` |
| 45–60 | `gate` | Melihat jumlah terlambat sebelum dan sesudah, lalu `Tentang pembuat` |

`Langsung ke hasil` ada di setiap kartu tur sejak `checkin`.

### 3.3 Jalur mendalam, 4 sampai 8 menit

Enam pos lengkap → simulator → "Kenapa?" di tiap angka → metodologi → bagikan. Tautan "Kenapa?" membuka bagian metodologi yang tepat dan tombol kembali memulihkan keadaan sebelumnya.

### 3.4 Tebak dulu (dihapus 27 Des 2026 atas permintaan pemilik; pos check-in langsung menampilkan jawabannya)

1. Kartu menampilkan satu pertanyaan dan tiga pilihan. Tautan `Lihat jawabannya` melewati tebakan.
2. Setelah memilih, temuan **langsung terbaca**. Adegan 3D memutar buktinya selama 6–8 detik; pembaca tidak perlu menunggu.
3. Bila cocok: "Tebakanmu tepat." Bila tidak: "Tebakanmu: {pilihan}. Hasil simulasi: {jawaban}." Tanpa skor, tanpa kata "salah".
4. `Putar ulang` mengulang adegan. Sakelar pos membandingkan kedua kondisi dengan penumpang yang sama.
5. Tanda "(benar)" di bagian 4.2 hanya untuk pembaca dokumen. Di aplikasi, jawaban dihitung dari `temuan.json`.

### 3.5 Akhir dan bagikan

- Di `gate`: `Coba atur sendiri`, `Periksa rumusnya`, `Bagikan`.
- `Bagikan` menyalin tautan berisi pos atau seluruh isian simulator. Di HP memakai menu bagikan bawaan. Pesan: "Tautan disalin."
- Tautan rusak membuka kondisi awal dengan pesan di bagian 8.3.
- Kaki halaman: "Data simulasi. Bandara dan maskapai fiktif." dan `Tentang pembuat`.

## 4. Isi tiap pos

### 4.1 Aturan bersama

- **Alur cerita:** penumpang datang bergelombang → satu antrean lebih adil, tetapi sedikit lebih lama → jadwal petugas memangkas antrean, lalu antreannya pindah ke keamanan → tempat baki membereskannya → koper ikut tertolong → yang terlambat tinggal sedikit.
- Satu pertanyaan, satu temuan, **satu angka besar berpasangan**, satu sakelar. Judul ≤ 8 kata, isi ≤ 25 kata.
- Angka tur di bawah berasal dari `temuan.json` 25 Desember 2026 [U, simulasi]: rata-rata 40 pagi simulasi, 1.224 penumpang per pagi, pukul 04.00–10.00. Aplikasi tetap membacanya dari berkas itu.
- **Adegan 3D memutar satu pagi contoh** (seed 16), jadi hitungannya berbeda dari rata-rata. Di dekat jam tertulis: "Adegan: satu pagi contoh. Angka besar: rata-rata 40 pagi."
- **"Hampir sama"** bila selisih rata-rata < 10% atau < 1 menit, atau arahnya sama di kurang dari 9 dari 10 pagi [A].
- Warna orang mengikuti lama menunggu **di antrean yang sedang diikuti**: biru muda 0 menit, kuning 10 menit, koral ≥ 20 menit [A]. IATA memakai waktu antre maksimum sebagai ukuran layanan terminal, tetapi dokumen ringkasnya yang terbuka tidak memuat batas menitnya [S: [IATA LoS Best Practice](https://www.iata.org/contentassets/d1d4d535bf1c4ba695f43e9beff8294f/iata-level-of-service-paper-best-practice.pdf)].
- Setiap antrean di layar punya label teks, misalnya "Antre 14 menit". Warna tidak pernah berdiri sendiri.

### 4.2 Naskah

#### `ringkasan` · tampilan Keduanya

- **Judul:** Kenapa antrean bandara bisa lama?
- **Isi:** Penumpangnya sama, jam petugasnya sama. Yang diatur ulang gilirannya.
- **Angka:** 28 → 4 penumpang terlambat ke gate, dari 1.224 (T5 `awal`, `jadwalDanTempatBaki`)
- **Catatan di bawah angka:** Satu tempat baki ditambah di tiap jalur keamanan, dianggap tidak butuh petugas baru.
- **Tombol:** `Mulai tur` (utama), `Buka simulator`
- **3D:** seluruh terminal pada kondisi awal. Enam pin pos bisa ditekan.
- **Kontrol:** `Keduanya | Lantai 2 | Lantai 1`, putar, perbesar.

#### `datang` · Lantai 2

- **Pertanyaan:** Bagaimana penumpang datang ke terminal?
- **Pilihan:** `Merata` · `Satu puncak` · `Dua gelombang` (benar)
- **Judul:** Penumpang datang bergelombang
- **Isi:** Jadwal terbang yang berdekatan membuat orang tiba hampir bersamaan. Rata-rata sepanjang pagi menyembunyikan puncak ini.
- **Angka:** 373 orang per jam saat puncak, rata-rata 223
- **Kenapa?** Delapan penerbangan berangkat dalam dua kelompok. Kebanyakan orang tiba sekitar satu setengah jam sebelum terbang.
- **3D:** mobil dan bus berhenti di jalan layang, orang masuk berkelompok. Garis kedatangan tipis bergerak bersama jam.
- **Kontrol:** geser jam.
- **Catatan jujur:** ini asumsi masukan, bukan hasil. Kartu menulis "Pola datang: asumsi" dengan tautan ke metodologi.

#### `checkin` · Lantai 2 · T1

- **Pertanyaan:** Satu antrean panjang atau banyak antrean pendek, mana lebih cepat?
- **Pilihan:** `Satu antrean panjang` · `Banyak antrean pendek` · `Hampir sama` (benar)
- **Judul:** Satu antrean sedikit lebih lama, tetapi lebih adil
- **Isi:** Tunggunya 16 menit, banyak antrean 15, karena jalan ke loket lebih jauh. Namun, tidak ada yang didahului orang yang datang belakangan.
- **Angka:** 58 → 0 dari 100 orang didahului (`persenDisalip…`)
- **Kenapa?** Di satu antrean, loket menunggu orang terdepan berjalan. Di banyak antrean, orang berikutnya sudah dekat, tetapi nasibnya bergantung pada orang di depannya.
- **Rincian:** tunggu rata-rata 15,1 menit di banyak antrean dan 16,0 di satu antrean; tunggu terlama 39 dan 36 menit. Satu antrean lebih lama di 40 dari 40 pagi, tetapi bedanya masih "hampir sama" menurut aturan 4.1.
- **3D:** pembatas berubah dari baris di tiap loket menjadi satu jalur berkelok. Penumpang yang sama masuk kembali. Dua orang diberi penanda: yang datang belakangan mendahului di banyak antrean, tidak di satu antrean.
- **Kontrol:** `Banyak antrean | Satu antrean`.
- **Syarat yang wajib tertulis:** orang memilih baris terpendek dan tidak pindah. Jalan ke loket 5 detik di banyak antrean, dan 6–13 detik di satu antrean menurut denah. Makin jauh jalannya, makin lama satu antrean.

#### `jadwal` · Lantai 2 · T2

- **Pertanyaan:** Jam petugas sama. Jadwal mana yang membuat antrean lebih singkat?
- **Pilihan:** `Jumlah petugas rata` · `Mengikuti gelombang` (benar) · `Hampir sama`
- **Judul:** Petugas hadir saat penumpang datang
- **Isi:** Total jam petugas tetap 36. Loket ditambah saat ramai, dikurangi saat sepi. Namun, antrean berikutnya di keamanan jadi lebih panjang.
- **Angka:** tunggu rata-rata 15 → 5,8 menit
- **Kenapa?** Antrean tumbuh saat orang datang lebih cepat daripada dilayani. Waktu kosong petugas saat sepi tidak bisa disimpan.
- **Rincian:** menambah satu petugas sepanjang pagi (42 jam) memberi 7,8 menit, jadi jadwal baru lebih baik dengan jam lebih sedikit. Antre keamanan naik dari 2,7 menjadi 6,8 menit.
- **3D:** lampu loket menyala dan padam mengikuti jam. Bilah kecil per jam memperlihatkan jumlah petugas di bawah garis kedatangan. Di akhir, kamera menengok ke lantai 1 yang mulai penuh.
- **Kontrol:** `Rata | Mengikuti gelombang`, geser jam.

#### `keamanan` · Lantai 1 · T3

- **Pertanyaan:** Antrean pindah ke keamanan. Apa yang sebaiknya ditambah?
- **Pilihan:** `Mesin X-ray` · `Tempat menyiapkan baki` (benar) · `Sama saja`
- **Judul:** X-ray menunggu, bakinya belum siap
- **Isi:** Melepas laptop dan jaket butuh waktu. X-ray tambahan hampir tidak menolong; satu tempat baki tambahan di tiap jalur jauh lebih berguna.
- **Angka:** 131 → 165 orang per jam di tiap jalur; dengan X-ray tambahan 132
- **Kenapa?** Aliran seluruh jalur ditentukan oleh langkah yang paling lambat. Mempercepat langkah lain tidak menambah aliran.
- **Rincian:** antre keamanan dengan jadwal baru 6,8 menit; ditambah X-ray 6,5; ditambah tempat baki 0,6.
- **3D:** kamera mendekat ke satu jalur. Tiga langkah, menyiapkan baki, X-ray, dan ambil barang, diberi label "Sibuk" atau "Menunggu".
- **Kontrol:** `Awal | + X-ray | + Tempat baki`, dengan jadwal petugas baru sudah menyala.
- **Syarat yang wajib tertulis:** berlaku selama X-ray butuh kurang dari sekitar 13 detik per baki (bawaan 7). Pada 15 detik hasilnya terbalik.

#### `koper` · Lantai 1 · T4

- **Pertanyaan:** Sebagian koper tertinggal kereta. Apa yang paling menolong?
- **Pilihan:** `Ban lebih cepat` · `Jadwal petugas check-in` (benar) · `Sama saja`
- **Judul:** Koper terlambat karena pemiliknya lama mengantre
- **Isi:** Di area koper tidak ada yang tersendat. Dari loket ke kereta hanya 4 menit. Waktu habis sebelum koper diserahkan.
- **Angka:** 56 → 13 koper tertinggal dengan jadwal baru; ban dua kali lebih cepat 47
- **Kenapa?** Ban yang lebih cepat hanya memotong 4 menit menjadi 2,3 menit. Antrean check-in memakan waktu jauh lebih lama.
- **3D:** satu koper bertanda kuning diikuti dari antrean di lantai 2, turun ke lantai 1, diperiksa, disortir, sampai kereta. Penghitung waktu menempel padanya, termasuk saat masih mengantre.
- **Kontrol:** `Awal | Ban 2× | Jadwal baru`.

#### `gate` · Lantai 2 · T5

- **Pertanyaan:** Kalau hanya boleh satu perbaikan, mana yang paling menolong?
- **Pilihan:** `Satu antrean` · `Jadwal petugas` (benar) · `Tempat baki`
- **Judul:** Perbaikan terbesar datang dari jadwal petugas
- **Isi:** Dengan jadwal baru, yang terlambat turun menjadi 12 orang. Ditambah satu tempat baki per jalur, tinggal 4 dari 1.224.
- **Angka:** 28 → 4 penumpang terlambat ke gate
- **Kenapa?** Setiap menit antre mengurangi waktu menuju gate. Yang menentukan adalah jumlah semua antrean yang dilewati.
- **Rincian:** hanya satu antrean 32; hanya tempat baki 22; hanya jadwal 12; jadwal dan tempat baki 4. Rentang antarpagi: awal 13–54, setelah perbaikan 0–16.
- **Syarat yang wajib tertulis:** antreannya tetap banyak dan jam petugas check-in tetap 36. Tempat baki tambahan dianggap tidak butuh petugas baru; tanpa anggapan itu, yang pasti adalah hasil jadwal saja: 12 orang.
- **3D:** ruang tunggu terisi, pintu gate menutup. Yang terlambat berdiri di depan gate dengan label jumlah, tanpa adegan panik.
- **Kontrol:** `Kondisi awal | Setelah perbaikan`.
- **Penutup:** `Coba atur sendiri` (utama), `Periksa rumusnya`, `Bagikan`.

### 4.3 Bila temuan berubah

Tiap naskah di atas terikat pada arah hasilnya. Uji otomatis memeriksa syarat ini saat membangun situs; bila gagal, situs tidak terbit sampai naskahnya ditulis ulang.

| Pos | Naskah berlaku bila | Bila tidak, judul pengganti |
|---|---|---|
| `datang` | Kedatangan punya dua puncak | Penumpang menumpuk di satu puncak |
| `checkin` | Satu antrean sedikit lebih lama tetapi masih "hampir sama", dan yang didahului turun | Bentuk antrean hampir tidak berpengaruh / Satu antrean lebih cepat / Banyak antrean lebih cepat |
| `jadwal` | Tunggu check-in turun, antre keamanan naik | Jadwal baru hampir tidak berpengaruh |
| `keamanan` | Tempat baki melewati ambang, X-ray hampir sama | X-ray memang yang tersendat |
| `koper` | Penurunan dari jadwal lebih besar daripada dari ban | Koper tertahan di area koper |
| `gate` | "Hanya jadwal" paling kecil dari tiga perbaikan tunggal, dan jadwal ditambah tempat baki lebih kecil lagi | Antreannya hanya berpindah tempat |

## 5. Simulator

**Kalimat pembuka:** "Atur terminalnya, lalu bandingkan dengan kondisi awal."

### 5.1 Kontrol

| Kontrol | Bentuk | Bawaan [A] | Batas [A] | Yang diuji |
|---|---|---|---|---|
| Jumlah penumpang | Penggeser, langkah 10% | 100% | 70–140% | Beban |
| Bentuk antrean | 2 pilihan | Banyak antrean | – | T1 |
| Loket buka, rata-rata | Tombol − dan + | 6 | 4–8 | Kapasitas |
| Jadwal petugas | 2 pilihan | Rata | – | T2 |
| Jalur keamanan buka | Tombol − dan + | 2 | 1–4 | T3 |
| Tempat baki per jalur | Tombol − dan + | 2 | 1–4 | T3 |

Bawaan mengikuti kondisi awal `temuan.json`. Batas atas loket (8) dan jalur (4) mengikuti jumlah benda di denah. "Mengikuti gelombang" memakai jadwal siap pakai untuk tiap jumlah loket, disiapkan penulis Mesin; pada 8 loket kedua jadwal sama, dan kontrolnya menulis "Semua loket sudah buka". Kontrol koper tidak ada di versi 1 karena area koper tidak menahan penumpang.

### 5.2 Preset

| Preset | Perubahan dari kondisi awal |
|---|---|
| `Pagi biasa` | Tidak ada |
| `Setelah perbaikan` | Jadwal mengikuti gelombang dan 3 tempat baki per jalur; antrean tetap banyak. Sama dengan kondisi akhir T5 |
| `Musim mudik` | Penumpang 130% [A] |
| `Tambah satu petugas` | Loket 6 menjadi 7 |

`Tambah satu petugas` menjadi pembanding jadwal: 42 jam petugas memberi tunggu 7,8 menit, sedangkan jadwal baru dengan 36 jam memberi 5,8. Preset "satu jalur keamanan tutup" tidak dipakai: sekitar 870 orang terlambat, jadi tidak ada yang bisa dipelajari selain bahwa terminalnya lumpuh. Pengunjung tetap bisa mencobanya lewat kontrol.

Menggeser kontrol mengubah nama preset menjadi "Rancanganmu". Tersedia `Urungkan` dan `Kembali ke awal`.

### 5.3 Hasil sebelum dan sesudah

- Kiri **Awal**, kanan **Rancanganmu**. Keduanya memakai penumpang dan 40 variasi data yang sama dengan tur, supaya angkanya cocok. Target hasil muncul ≤ 2 detik di HP kelas menengah [T]; bila mesin tidak sanggup, jumlah variasi dikurangi dan ditulis di layar.
- Satu kalimat kesimpulan, lalu tiga pasang angka: **tunggu check-in**, **tunggu keamanan**, **terlambat ke gate**.
- Selisih ditulis dengan kata: "4 menit lebih singkat". Bila di bawah ambang: "hampir sama". Tanpa panah merah-hijau.
- Adegan 3D menampilkan satu kondisi, dengan sakelar `Awal | Rancanganmu`. Jam dan sudut kamera tidak berubah saat ditukar.
- `Rincian` membuka satu grafik: jumlah orang mengantre sepanjang simulasi, dua garis berlabel langsung, sumbu mulai dari 0, dengan `Lihat sebagai tabel`.
- Hasil lama tetap tampil redup sampai hasil baru siap. Setelah lebih dari 0,3 detik muncul "Menghitung…".

| Keadaan | Kalimat kesimpulan |
|---|---|
| Lebih sedikit terlambat | "{n} penumpang lebih sedikit yang terlambat." |
| Hampir sama | "Jumlah yang terlambat hampir sama dengan kondisi awal." |
| Lebih banyak terlambat | "{n} penumpang lebih banyak yang terlambat." |
| Antrean berpindah (check-in turun, keamanan naik, keduanya melewati ambang) | "Check-in lebih singkat, tetapi antreannya pindah ke keamanan." |

Baris terakhir ditambahkan setelah kalimat jumlah terlambat. Simulasi berjalan sampai semua orang selesai.

## 6. Metodologi

Satu halaman, target baca 4 menit [A], daftar isi menempel di samping. Rumus selalu didahului kalimat biasa dan diikuti contoh dengan angka hidup.

1. **Ringkasan.** "Bandara, maskapai, dan penumpang di sini fiktif. Komputer memutar satu pagi di terminal, orang demi orang, lalu mencatat lama mereka menunggu. Nomor awal yang sama selalu memberi hasil yang sama."
2. **Alur.** Gambar tahap penumpang dan tahap koper sesuai kontrak.
3. **Pola datang dan lama layanan.** Tabel nilai, sebaran, dan penanda [S] atau [A].
4. **Rumus.** Terlambat hanya menghitung orang yang sebenarnya sempat bila tidak ada antrean.

| Untuk | Rumus | Kalimat biasa |
|---|---|---|
| Tunggu rata-rata | W = jumlah waktu tunggu ÷ jumlah penumpang | Semua penumpang dihitung, karena simulasi berjalan sampai semua selesai |
| Kesibukan loket | ρ = λ ÷ (c × μ) | Kedatangan per jam dibagi kemampuan semua loket per jam |
| Panjang antrean | L = λ × W, hukum Little [S: [Little, 1961](https://ideas.repec.org/a/inm/oropre/v9y1961i3p383-387.html)] | Dipakai untuk memeriksa hitungan mesin |
| Aliran keamanan | Batas atas = kapasitas terkecil dari baki, pindai, ambil | Langkah paling lambat menentukan |
| Terlambat | Tiba di gate setelah gate ditutup | Gate tutup 10 menit sebelum terbang [A] |

5. **Cara membandingkan.** Penumpang sama, 40 variasi data, rentang hasil, dan aturan "hampir sama". Jadwal petugas disusun dari pagi latihan yang berbeda dari pagi yang diuji.
6. **Uji kewajaran.** Simulasi antrean sederhana dibandingkan dengan rumus M/M/c, beserta selisihnya. Angka dari penulis Mesin.
7. **Batasan.** Siap pakai:
   - "Penumpang memilih antrean terpendek, tidak pindah, dan tidak pulang karena lama menunggu."
   - "Jalan ke loket 5 detik di banyak antrean, dan 6–13 detik di satu antrean. Karena itu tunggunya 16,0 menit di satu antrean dan 15,1 di banyak antrean. Denah lain bisa memberi hasil lain."
   - "Tempat baki menolong selama X-ray cukup cepat. Bila satu baki butuh 15 detik, X-ray yang menjadi hambatan."
   - "Hanya penumpang berkoper, sekitar 55 dari 100, yang ke loket. Yang lain langsung ke keamanan." [A]
   - "Tempat baki tambahan dianggap tidak butuh petugas baru."
   - "Satu antrean tidak selalu lebih baik. Peneliti mencatat bahwa menggabungkan antrean orang bisa memperlambat layanan atau tidak disukai pelanggan." [S: [Rothkopf dan Rech, 1987](https://ideas.repec.org/a/inm/oropre/v35y1987i6p906-909.html)]
   - "Lama layanan adalah asumsi. Ukur dulu di lapangan sebelum memakai hasilnya untuk keputusan."
   - "Tinggi lantai saat tampilan Keduanya dibuat renggang supaya isinya terlihat."
8. **Hanya visual.** Mobil lalu-lalang, pohon, gedung, pesawat, dan apron tidak memengaruhi angka.
9. **Tentang pembuat.** Peran, alat, kontak. Isinya dari pemilik.

Kalimat batasan dicocokkan lagi dengan `mesin-dan-data.md` setelah dokumen itu selesai.

## 7. Bahasa dan glosarium

### 7.1 Aturan menulis

1. Kata sehari-hari dulu, istilah belakangan. "Langkah yang paling lambat (*bottleneck*)", bukan sebaliknya.
2. Satu kalimat satu gagasan. Jangan mengulang angka yang sudah tampil besar di sebelahnya.
3. Sapaan "kamu", hanya bila perlu. Tanpa tanda seru, emoji, atau kata "optimal", "revolusioner", "cerdas".
4. Angka selalu bersama satuan dan pembanding. Jangan menulis "hingga" atau membuat total gabungan.
5. "Terlambat ke gate", bukan "ketinggalan pesawat": simulator berhenti di gate.
6. Tombol berupa kata kerja. Tanpa tulisan kecil di atas judul, penomoran hiasan, atau lencana yang tidak menyatakan keadaan.
7. Nama tahap di kode (`antre-checkin`) tidak pernah tampil ke pengunjung.

### 7.2 Format angka

Satu fungsi pemformat `id-ID`. Contoh berikut hanya menunjukkan bentuk.

| Jenis | Bentuk |
|---|---|
| Ribuan, desimal | 1.250; 4,5 |
| Menit | < 10: satu desimal ("4,5 menit"); ≥ 10: bulat ("14 menit"); < 1: "kurang dari 1 menit" |
| Lebih dari 60 menit | "1 jam 20 menit" |
| Jam | "pukul 06.30" |
| Persen | "12%", bulat |
| Orang dan koper | Bulat |
| Rentang | "12–15 menit" |
| Kosong | "–" dengan teks pembaca layar "belum ada data" |

Selisih dihitung dari nilai asli, lalu dibulatkan. Bila dua nilai tampil sama setelah dibulatkan, tulis "hampir sama".

### 7.3 Cara menampilkan

- Istilah bergaris bawah titik-titik. Ketuk atau tekan Enter membuka kotak kecil: istilah, arti, contoh, dan tautan `Semua istilah`. Tidak bergantung pada hover.
- `Esc`, ketuk di luar, atau tombol tutup menutupnya; fokus kembali ke istilah. Di HP muncul sebagai lembar bawah.
- Hanya kemunculan pertama di tiap kartu yang ditandai, paling banyak dua istilah per kartu.
- Panel `Istilah` berisi semuanya, urut abjad, dengan kotak cari yang juga mengenali kata Inggrisnya.

### 7.4 Daftar istilah

Contoh memakai angka karangan yang bulat supaya mudah dihitung, bukan hasil simulasi. Panel menulis keterangan itu sekali di atas.

| Istilah | Arti | Contoh |
|---|---|---|
| Aliran (*throughput*) | Jumlah orang atau koper yang selesai dilayani per jam. | 120 orang lewat dalam satu jam berarti alirannya 120. |
| Antrean ular | Satu antrean berkelok untuk beberapa loket. | Orang terdepan maju ke loket mana pun yang kosong. |
| Apron | Tempat pesawat parkir di luar terminal. | Kereta koper berhenti di sini. |
| Asumsi | Nilai yang dipilih pembuat karena data nyatanya tidak ada. | Lama melayani satu penumpang. |
| Baki | Wadah barang untuk melewati X-ray. | Laptop dan jaket ditaruh di baki. |
| *Bottleneck* (hambatan) | Langkah paling lambat yang membatasi seluruh aliran. | Leher botol: dituang lebih miring pun alirannya tetap kecil. |
| Didahului | Dilayani setelah orang yang datang lebih belakangan. | Baris sebelah bergerak lebih cepat daripada barismu. |
| Data simulasi | Data buatan komputer, bukan catatan bandara nyata. | Penumpang di layar tidak pernah ada. |
| Gate | Pintu dari ruang tunggu menuju pesawat. | Gate ditutup sebelum pesawat berangkat. |
| Gelombang kedatangan | Saat banyak orang tiba hampir bersamaan. | Tiga penerbangan berdekatan membuat satu gelombang. |
| Hukum Little | Isi antrean sama dengan laju datang dikali lama menunggu. | 2 orang per menit × tunggu 5 menit = 10 orang. |
| Jalur keamanan | Satu mesin X-ray beserta tempat menyiapkan baki dan mengambil barang. | Dua jalur buka berarti dua barisan pemeriksaan. |
| Kereta koper | Gerobak yang membawa koper ke pesawat. | Kereta terakhir berangkat sebelum pesawat terbang. |
| Koper tertinggal | Koper yang tiba setelah kereta terakhir berangkat. | Kereta pergi pukul 06.00, kopernya tiba 06.02. |
| Jam petugas | Jumlah petugas dikali lama bekerja. | 4 petugas × 3 jam = 12 jam petugas. |
| Kapasitas | Jumlah paling banyak yang sanggup dilayani per jam. | Loket yang butuh 3 menit per orang melayani 20 orang per jam. |
| Kesibukan (utilisasi) | Bagian waktu petugas yang dipakai melayani. | Melayani 45 dari 60 menit berarti 75%. |
| *Line balancing* | Membagi pekerjaan supaya tiap langkah sama cepat. | Menambah tempat baki supaya X-ray tidak menunggu. |
| Loket | Meja petugas check-in. | Satu loket melayani satu rombongan. |
| M/M/c | Rumus antrean sederhana untuk beberapa loket. | Dipakai memeriksa apakah mesin menghitung dengan benar. |
| P95 | Batas yang tidak dilewati 95 dari 100 orang. | P95 20 menit: 5 dari 100 orang menunggu lebih lama. |
| Rata-rata | Jumlah semua nilai dibagi banyaknya. | Tunggu 2, 4, dan 9 menit: rata-ratanya 5. |
| Rentang | Nilai terkecil sampai terbesar dari beberapa variasi. | 12–15 menit dari 8 variasi. |
| Simulator | Program yang meniru kejadian supaya bisa dicoba tanpa risiko. | Menutup satu jalur keamanan tanpa mengganggu siapa pun. |
| Sortir | Memisahkan koper menurut penerbangan. | Koper ke kota yang sama naik kereta yang sama. |
| Terlambat ke gate | Tiba di gate setelah gate ditutup. | Gate tutup pukul 07.00, orangnya tiba 07.05. |
| Variasi data (*seed*) | Satu susunan acak penumpang yang bisa diulang. | Nomor sama, penumpang sama, hasil sama. |
| Waktu tunggu | Lama mengantre sebelum mulai dilayani. | Masuk antrean 06.00, dilayani 06.08: 8 menit. |

## 8. Tampilan dan pemakaian

### 8.1 Tata letak

Desktop, ≥ 1.024 px. Adegan memenuhi layar, kartu 340 px di kiri, tanpa menutupi terminal.

```text
┌──────────────────────────────────────────────────────────────┐
│ giliran.          Tur  Simulator  Metodologi  Istilah        │
│ ┌───────────────┐           [Keduanya│Lantai 2│Lantai 1]     │
│ │ Satu antrean  │                                            │
│ │ panjang atau  │              ┌── lantai 2 ──┐              │
│ │ banyak …?     │              │  2   3    6  │              │
│ │ ( ) Satu      │              └──────┬───────┘              │
│ │ ( ) Banyak    │              ┌── lantai 1 ──┐              │
│ │ ( ) Sama      │              │   4      5   │              │
│ │ Lihat jawaban │              └──────────────┘              │
│ │ ← 2 dari 6  → │                                            │
│ └───────────────┘  Tunggu: biru 0 · kuning 10 · koral 20+    │
│ Data simulasi      [jeda] ───●────── 06.30                   │
└──────────────────────────────────────────────────────────────┘
```

HP, mulai 360 px. Adegan di atas, lembar di bawah dengan dua tinggi: ringkas (judul, angka, tombol) dan penuh.

```text
┌──────────────────────┐    ┌──────────────────────┐
│ giliran.        [≡]  │    │ Simulator        [×] │
│ [Semua│Lt 2│Lt 1]    │    │ [Pagi biasa ▾]       │
│                      │    │          Awal  Baru  │
│     adegan 3D        │    │ Check-in   –     –   │
│      ± 50%           │    │ Keamanan   –     –   │
│ Data simulasi [jeda] │    │ Terlambat  –     –   │
├────────  ━━  ────────┤    │ ──────────────────── │
│ Pertanyaan           │    │ Penumpang  ──●──     │
│ [Pilihan 1         ] │    │ Antrean [Banyak│Satu]│
│ [Pilihan 2         ] │    │ Petugas    [−] 6 [+] │
│ [Pilihan 3         ] │    │        ⋮             │
│ ←     2 dari 6     → │    │ [Lihat di 3D]        │
└──────────────────────┘    └──────────────────────┘
```

Di simulator, hasil menempel di atas saat kontrol digulir. Antara 600 dan 1.023 px memakai lembar bawah; HP mendatar memakai kartu kiri selebar 45%.

### 8.2 Komponen

| Komponen | Tugas |
|---|---|
| Kartu tur | Pertanyaan, tebakan, temuan, sakelar, pindah pos |
| Pilihan lantai | `Keduanya`, `Lantai 2`, `Lantai 1`; mengikuti pos, bisa diubah |
| Pin pos | Nomor 1–6 di 3D, juga tersedia sebagai daftar tombol |
| Label antrean | "Antre {n} menit"; paling banyak 6 di desktop, 3 di HP |
| Skala warna | Tiga warna dengan angka menit |
| Pengatur waktu | Jeda, geser jam |
| Pasangan angka | Awal dan sesudah, satuan, "Kenapa?" |
| Panel simulator | Preset, 6 kontrol, hasil, `Rincian` |
| Istilah | Kotak kecil dan panel penuh |
| Kerangka terminal | Tampil selama 3D dimuat atau dicoba lagi. Denah 2D dihapus 26 Des 2026 atas permintaan pemilik |

### 8.3 Keadaan khusus

| Keadaan | Teks dan tindakan |
|---|---|
| Memuat 3D | Kerangka terminal. "Menyiapkan terminal" |
| Lebih dari 8 detik | "Sebentar lagi, terminalnya masih dimuat" |
| Berkas 3D gagal terambil | "Terminal 3D belum termuat. Dicoba lagi otomatis." `Coba lagi` |
| WebGL tidak ada | "3D belum bisa tampil. Nyalakan akselerasi grafis di pengaturan browser." `Coba lagi` |
| Simulasi gagal | "Simulasi gagal dihitung. Hasil terakhir masih ditampilkan." `Coba lagi` `Kembali ke awal` |
| Angka temuan tidak terbaca | Tebakan dan angka disembunyikan. "Angka temuan belum bisa dimuat." `Coba lagi` |
| Tautan rusak | "Tautan ini tidak lengkap, jadi kondisi awal yang dibuka." |
| Belum mengubah apa pun | Kolom kanan "–". "Ubah satu pengaturan untuk membandingkan." |
| Tidak ada yang terlambat | "Tidak ada penumpang yang terlambat." Bukan "0" tanpa keterangan |
| Istilah tidak ditemukan | "Tidak ada istilah itu." `Hapus pencarian` |

### 8.4 Keyboard

| Tombol | Fungsi |
|---|---|
| `Tab`, `Enter`, `Spasi` | Semua kontrol, urut sesuai bacaan |
| Panah | Di dalam pilihan dan penggeser; memutar adegan bila adegan yang terfokus |
| `+` `−` | Memperbesar, saat adegan terfokus |
| `N` / `B` | Pos berikutnya / sebelumnya |
| `1` `2` `3` | Keduanya, Lantai 2, Lantai 1 |
| `J` | Jeda atau lanjut |
| `Esc` | Menutup panel teratas |
| `?` | Daftar tombol, termasuk sakelar mematikan pintasan huruf dan angka |

Pintasan tidak aktif saat mengetik di kotak cari.

### 8.5 Kontras

Dihitung dengan rumus kontras WCAG [U]. Batas: teks 4,5; teks besar dan tanda penting 3.

| Pasangan | Rasio | Aturan |
|---|---|---|
| Teks `#16232B` di putih | 16,04 | Semua isi |
| Teks 75% di putih | 7,06 | Keterangan kecil |
| Biru laut `#00708F` di putih, dan sebaliknya | 5,65 | Tombol, tautan, angka |
| Biru tua `#123F5C` di putih | 11,10 | Garis fokus 3 px |
| Teks di kuning `#FFCB52` | 10,63 | Rambu; jangan teks putih di kuning (1,51) |
| Teks di biru muda `#35AECB` | 6,16 | Boleh |
| Biru muda di putih | **2,60** | Bukan untuk teks atau ikon tunggal; hanya bidang dan aksen |
| Koral `#DB4A36` di putih | **4,16** | Ikon dan angka besar saja; pesan galat memakai teks gelap dengan ikon koral |
| Biru laut di jalan `#D3DCE1` | **4,06** | Bukan untuk teks kecil |
| Kuning di putih | **1,51** | Orang berwarna kuning di lantai putih butuh bayangan kontak atau tepi gelap |

### 8.6 Akses dan gerak

- Adegan 3D punya ringkasan teks yang mengikuti pos. Semua isi, angka, dan kontrol tersedia tanpa adegan.
- Hasil baru diumumkan sekali lewat `aria-live="polite"`, bukan setiap jam simulasi bergerak.
- Sasaran sentuh ≥ 44 px. Teks isi ≥ 16 px, keterangan ≥ 14 px. Zoom 200% tidak memotong isi.
- Pilihan tebakan adalah grup radio. Perpindahan pos memindahkan fokus ke judul kartu.
- Selain warna, orang yang menunggu ≥ 20 menit diberi tanda kecil di atas kepala.
- **Gerak dikurangi:** kamera berpindah seketika, lantai tidak terangkat perlahan, simulasi mulai dalam keadaan jeda pada jam yang relevan. `Putar` tetap tersedia. Angka tidak pernah dianimasikan naik.
- Adegan berhenti menggambar saat tab tidak terlihat.

## 9. Penjagaan mutu

### 9.1 Risiko

| Risiko | Mitigasi |
|---|---|
| Temuan berubah saat mesin final | Syarat naskah diperiksa otomatis (4.3); cerita mengikuti mesin |
| Angka adegan berbeda dari angka besar | Keterangan "satu pagi contoh" di dekat jam |
| Adegan indah, pesannya hilang | Hasil utama berupa teks di layar pertama; satu gerak penting per pos |
| Kondisi awal dianggap sengaja dibuat buruk | Aturan adil dan bawaan ditulis; preset lain mudah dicoba |
| Angka kecil terdengar pasti | Rentang dan aturan "hampir sama" |
| HP berat atau panas | Jeda dan batas kualitas dari `desain-3d.md` |
| Mirip maskapai nyata | Nama fiktif, ekor polos, pemeriksaan visual sebelum terbit |
| Cakupan melebar | Urutan potong bagian 2; fitur baru masuk Lanjutan |
| Warna sulit dibedakan | Label menit dan tanda ≥ 20 menit |

### 9.2 Kriteria penerimaan

| No | Kriteria | Cara uji |
|---|---|---|
| KP-01 | Layar pertama memuat judul, isi, angka T5, dua tombol, dan "Data simulasi" tanpa menggulir pada 360 × 640 dan 1.366 × 768 | Uji browser |
| KP-02 | Teks layar pertama terbaca sebelum 3D siap dan saat berkas 3D diblokir | Uji browser |
| KP-03 | Enam pos bisa dilalui dengan mouse, sentuh, dan keyboard saja | Uji manual |
| KP-04 | Tebakan bisa dilewati di setiap pos | Uji browser |
| KP-05 | Semua judul ≤ 8 kata dan isi ≤ 25 kata setelah angka diisi | Uji otomatis atas berkas teks |
| KP-06 | Tidak ada angka hasil yang ditulis tetap di berkas teks; semua dari `temuan.json` atau mesin | Uji otomatis |
| KP-07 | Tidak ada `{{` atau `NaN` di halaman terbit | Uji otomatis |
| KP-08 | Data contoh yang melanggar syarat bagian 4.3 menggagalkan pembangunan situs | Uji otomatis |
| KP-09 | Preset `Setelah perbaikan` menghasilkan angka yang sama dengan T5 pada variasi data yang sama | Uji unit |
| KP-10 | Isian sama memberi hasil sama; tautan bagikan memulihkan seluruh isian | Uji unit dan browser |
| KP-11 | Tautan rusak membuka kondisi awal dengan pesan, tanpa galat | Uji browser |
| KP-12 | Setiap angka hasil punya satuan, pembanding, dan "Kenapa?" yang membuka bagian yang tepat | Uji manual |
| KP-13 | Semua istilah yang ditandai ada di glosarium | Uji otomatis |
| KP-14 | Tanpa WebGL, tur dan simulator tetap berfungsi dengan kerangka terminal | Uji browser |
| KP-15 | Dengan gerak dikurangi, tidak ada kamera terbang atau simulasi yang berjalan sendiri | Uji browser |
| KP-16 | Lighthouse Accessibility ≥ 95 dan tidak ada galat axe tingkat serius | Uji otomatis |
| KP-17 | Kontras semua pasangan teks memenuhi bagian 8.5 | Skrip kontras |
| KP-18 | Tidak ada gulir mendatar pada lebar 360 px | Uji browser |
| KP-19 | Metodologi memuat semua asumsi mesin dengan penandanya | Dicocokkan dengan `mesin-dan-data.md` |
| KP-20 | Uji baca memenuhi target bagian 2 | Bagian 9.3 |

### 9.3 Uji baca, 5 orang

**Peserta:** 2 orang awam, 2 orang HR atau yang biasa merekrut, 1 orang operasi atau teknik industri. Minimal 3 memakai HP sendiri. Belum pernah melihat proyek ini.

**Cara, 15 menit per orang:** pengamat hanya berkata "Silakan buka, ceritakan yang Anda pikirkan", lalu mencatat tanpa menolong.

| Waktu | Tugas | Lulus bila |
|---|---|---|
| 0–1 menit | Lihat bebas, lalu tutup layar. "Situs ini tentang apa, dan apa hasilnya?" | Menyebut antrean bandara **dan** berkurangnya penumpang terlambat |
| 1–5 | Ikuti tur. "Kenapa hasil di check-in begitu?" | Menjelaskan sebabnya dengan kata sendiri |
| 5–9 | "Satu petugas check-in ditambah. Apa akibatnya?" | Memakai simulator dan membaca pembandingnya dengan benar |
| 9–12 | "Datanya asli?" Pembaca teknis: "Berapa lama satu orang dilayani, dan dari mana angkanya?" | Menjawab data simulasi; menemukan tabel asumsi |
| 12–15 | "Kata mana yang membingungkan? Bagian mana yang ingin dilewati?" | Dicatat, tanpa nilai |

**Keputusan:** target tidak tercapai berarti perbaiki lalu uji lagi dengan 2 orang baru. Kata yang membingungkan 2 orang atau lebih wajib diganti atau masuk glosarium. Bagian yang ingin dilewati 3 orang atau lebih dipotong. Rekaman hanya dengan izin; nama peserta tidak disimpan.
