# Desain 3D `giliran.`

> Nama situs sekarang **antrelogi** (25 Des 2026); `giliran.` di dokumen ini adalah nama lama.

> Tata letak, palet, penunjuk, dan isi kartu sudah berganti sejak 25 Des 2026. Bila berbeda, yang berlaku adalah docs/rombak.md.

Tunduk pada [kontrak.md](kontrak.md); isi layar mengikuti [prd.md](prd.md). Percobaan ada di [percobaan/render/](percobaan/render/).

Penanda: **[U]** terukur, **[T]** target belum diukur, **[A]** asumsi desain. Angka [U] tanpa asal diukur untuk dokumen ini, 25 Desember 2026. "`lajur.`" dan "`langkah.`" berarti diukur atau ditetapkan di proyek terdahulu.

**Sembilan keputusan inti**

1. Putih murni hanya untuk muka yang menghadap ke atas dan terkena cahaya penuh. Bentuk dibaca dari sisi yang lebih gelap, AO, dan bayangan.
2. **Tidak ada peta bayangan saat berjalan.** Bayangan benda diam dipanggang; bayangan orang dan kendaraan digambar rata di lantai (planar).
3. Orang memakai **matriks tulang yang dipanggang ke tekstur**, satu tekstur untuk semua LOD.
4. LOD diganti lewat satu ukuran, piksel per meter, karena kamera ortografik memberi skala sama di seluruh layar.
5. Yang mahal di Radeon adalah piksel, bukan segitiga. Detail bentuk dinaikkan, rasio piksel dibatasi.
6. Three.js langsung (`WebGLRenderer`, WebGL2), tanpa composer dan tanpa R3F di dalam adegan.
7. Semua posisi adalah fungsi dari jam simulasi. Tidak ada keadaan yang ditumpuk per frame.
8. Perpindahan antarlantai memakai **portal**: orang larut di ujung eskalator lantai 1 dan muncul di lubang lantai 2.
9. Orang yang tampil dibatasi 1.000. Kelebihan antrean ditulis sebagai "+n orang", tidak disembunyikan.

## 1. Arah seni: putih di atas putih

Maket arsitektur putih bersih di atas meja putih. Warna hanya untuk hal yang bercerita: orang yang menunggu, loket dan jalur yang buka, koper. Bukti gambar: `percobaan/render/potret-luas.jpg`, `potret-checkin.jpg`, `potret-lantai1.jpg`.

### 1.1 Tangga nilai

Dibaca dari piksel hasil render [U], kecuali yang bertanda [T].

| Bidang | Nilai di layar | Kontras terhadap putih |
|---|---|---|
| Puncak dinding, atap, lantai terbuka | **255 255 255**; 70% piksel lantai check-in tepat 255 dan 78% ≥ 250, dengan orang di atasnya | 1 |
| Sisi depan kiri (+z) | 224 227 229 | 1,29 |
| Sisi depan kanan (+x) | 207 210 212 | 1,52 |
| Bayangan orang, kaki → kepala | `#8FA1AD` → `#C4D1D8` [T] | 2,7 → 1,6 |
| Pertemuan lantai dan dinding (AO) | 185–215 [T] | 1,5–1,9 |
| Paling gelap di lantai, di bawah jalan layang | ≥ 150 [T] | ≤ 3 |

### 1.2 Aturan

1. **Putih tidak pernah bertemu putih tanpa batas.** Di antara dua bidang putih selalu ada satu dari: sisi 207–229, garis AO, bayangan, atau trim.
2. **Atap gedung lebur dengan latar** pada uji pertama. Perbaikan: atap diturunkan ke `#F1F5F7` dan diberi bibir 0,5 m, sehingga tersisa garis 224 di sekelilingnya. Puncak dinding terminal mendapat trim biru muda 0,15 m.
3. Alas maket bertepi 1,2 m dengan nilai 207–229, supaya tepinya terbaca di halaman putih.
4. AO dibagi 0,78 lalu dijepit. Tanpa pembagian, lantai hanya 247 karena dinding menutup sebagian langit [U]. Jepitan bawah 0,35 di dalam gedung dan 0,55 di tanah; dengan 0,35 kolong jalan layang masih terlalu gelap, 119 [U].
5. Garis lantai, nat, dan arsir paling gelap `#E6ECEF`, kecuali marka jalan.
6. Biru muda dipakai sebagai bidang ≥ 0,3 m. Teks dan ikon memakai `#16232B`, `#123F5C`, atau `#00708F`.

### 1.3 Orang kuning di lantai putih

Kuning terhadap putih hanya 1,51. Tiga lapis, semuanya sudah dicoba dan orang kuning terbaca di 12,6 dan 49 px/m (bandingkan `potret-checkin.jpg` dan `potret-checkin-tanpa-tepi.jpg`):

| Lapis | Cara | Angka |
|---|---|---|
| Celana, sepatu, rambut gelap | Bagian model, `#123F5C` | 11,1 terhadap putih |
| **Tepi gelap** | Di shader: warna × `mix(0,28; 1; smoothstep(0,12; 0,62; N·V))`. Tanpa draw call tambahan | Tepi kuning menjadi `#90722A` = **4,55**; biru muda 7,05; koral 9,85 |
| Bayangan planar + kontak | Bagian 5.3 | 2,7 di kaki |

- Tepi mengikuti ukuran tubuh, jadi di 12,6 px/m tebalnya kurang dari 1 px. Di tampilan jauh yang bekerja adalah kepala dan celana gelap.
- Orang yang menunggu ≥ 20 menit memakai tanda belah ketupat koral 0,35 m bertepi gelap di atas kepala; minimal 7 px di layar.

## 2. Denah

Sumber tunggal: `percobaan/render/denah.mjs` → `denah.json` dan gambar `denah.png`. Skrip memeriksa benda bertumpuk, benda keluar tapak, dan jalur orang menabrak benda. Hasil: **0 bentrok** [U]. Aplikasi memindahkan isi berkas ini ke `src/adegan/denah.ts` tanpa mengubah angka. Sumbu dan zona mengikuti kontrak; y di bawah dihitung dari muka lantai masing-masing.

### 2.1 Lantai 2 (y = 7, terangkat 24)

| Benda | x | z | Tinggi | Catatan |
|---|---|---|---|---|
| Pintu masuk ×2 | −24 | pusat 5 dan 8 | 2,6 | Lebar 2,4, terbuka |
| Area antre check-in | −20,65 … −8,65 | −10 … 11 | tali 0,95 | Dua susunan, bagian 2.4 |
| Lorong depan loket | −8,65 … −5,9 | −13 … 13 | – | Lajur x −7,8 ke loket (dua arah dari tengah); lajur x −6,9 ke eskalator |
| **Loket 1–8** | −5,0 … −4,2 | pusat meja −9,95 + 2,9i | 1,1 | Penumpang di x −5,6; petugas di x −3,6. Urutan buka: **4, 5, 3, 6, 2, 7, 1, 8** |
| Ban loket ×8 | −5,2 … −2,1 | pusat −8,65 + 2,9i, lebar 0,7 | 0,45 | Di samping tiap meja |
| Ban pengumpul | −2,1 … −1,1 | −9,2 … 12,2 | 0,5 | Dua arah menuju tabung |
| **Tabung koper** | pusat −1,6 | pusat 3,2 | ø 1,9 | Kaca, menyambung ke lantai 1 |
| Dinding rambu | −0,5 … −0,3 | −11 … 13 | 3,2 | Lampu loket dan nomor |
| Kaca pemisah | 2 | −14 … 14 | 3,2 | |
| Lubang eskalator turun | −14,0 … −9,3 | −13,7 … −12,1 | – | Orang masuk dari x −9,3 |
| Lubang eskalator naik | 9,4 … 14,1 | −13,7 … −12,1 | – | Orang keluar di x 9,4 |
| **Kursi**, 5 lajur punggung-punggung | pusat 3,9 + 2,5i, lebar 1,3 | tiga blok: 15, 9, 9 kursi per sisi | 0,85 | **330 kursi**, 0,55 m per kursi |
| Toko | 18,6 … 23,6 | −13,7 … −8,7 | 3,0 | |
| Gate 1 / Gate 2 | pintu di x 24 | 0 / −4 | 2,6 | Meja di x 21,4–22,4; z 3,2 / −6,5 |

Ruang tunggu harus menampung **456 orang** sekaligus (hari terpadat dari 40, setelah perbaikan) [U, `hitung-isi.mjs`]. 330 duduk, sisanya berdiri di jendela timur, toko, dan depan gate.

### 2.2 Lantai 1 (y = 0)

| Benda | x | z | Tinggi | Catatan |
|---|---|---|---|---|
| Eskalator turun | −21,4 (bawah) … −9,3 (atas) | −13,7 … −12,1 | 0–7 | 30°, mendatar 12,12 m, menempel dinding belakang |
| Antre keamanan | −21 … −7 | 7 baris, −11,3 … −2,0 | tali 0,95 | 107 m |
| **Jalur 1–4**, i = 0…3 | −3,8 … 11,6 | tepi z₀ = −11,9 + 2,85i | – | Alat di z₀+0,1…1,25; orang lewat di z₀+2,42 |
| – rol siapkan baki | −3,8 … 1,6 | | 0,8 | 3 potong rol × 1,8 m; **4 petak × 1,35 m**, bawaan 2 terisi, sisanya garis putus-putus di lantai |
| – X-ray | 1,6 … 4,4 | | 1,75 | |
| – petak X-ray kedua | 1,6 … 4,4 | z₀+1,25…2,0 | 1,75 | Hanya muncul di pos `keamanan`, pilihan "+ X-ray" |
| – gerbang badan | 2,6 … 3,4 | di jalur orang | 2,2 | |
| – rol ambil barang | 4,4 … 11,6 | | 0,8 | 4 potong rol × 1,8 m; 4–6 petak ambil |
| Bangku pakai sepatu ×3 | 16,6 … 20,4 | −8,6; −6,2; −3,8 | 0,45 | |
| Eskalator naik | 21,5 (bawah) … 9,4 (atas) | −13,7 … −12,1 | 0–7 | |
| Dinding pemisah | −24 … 24 | 0,45 … 0,75 | 1,6 | Rendah, supaya keamanan terlihat |
| Tabung koper | pusat −1,6 | pusat 3,2 | sampai lantai 2 | |
| Ban barat → belok → timur | −2,5 → −22 → 20 | 3,2 lalu 6,0 | 0,8 | Lebar 1,0 |
| X-ray koper | −15 … −11,5 | 4,9 … 7,1 | 2,1 | |
| Cabang periksa ulang | −9 | 6,5 … 9,2 | 0,7 | Ke meja z 9,9–10,8 |
| Cabang sortir ×5 | −3; 2; 7; 12; 17 | 6,5 … 9,2 | 0,7 | 4 penerbangan per gelombang + 1 cadangan |
| Kereta koper ×5 | sama, ±1,2 | 10,3 … 11,8 | 1,5 | |
| Jalur traktor | −6 … 24 | 12,95, lebar 1,6 | – | Keluar lewat pintu timur |
| Ruang operator | −22,5 … −16,5 | 9,4 … 13,4 | 1,4 | |

- **Panjang ban di denah** [U]: loket ke X-ray koper rata-rata 45 m; X-ray ke cabang 12–32 m, rata-rata 22 m. Mesin memakai 40 m dan 60 m. Adegan memetakan waktu ke **bagian lintasan**, jadi koper tetap tiba tepat waktu, hanya di ban sortir ia tampak lebih lambat.
- **Jalur buka dan tutup.** Urutan buka: 3, 4, 2, 1, yaitu dari yang paling dekat pintu antrean dan paling terlihat kamera. Bawaan: 3 dan 4 buka.

| | Buka | Tutup |
|---|---|---|
| Kepala X-ray | biru muda, lampu menyala | abu `#E3EAED`, padam |
| Mulut jalur (x −4,4) | bebas | tali biru tua melintang + papan "Tutup" |
| Lantai jalur | putih | arsir abu tipis, 12% |
| Rol, baki, petugas | bergerak, ada | diam, kosong |
| Label | nomor jalur | "Tutup" (teks, bukan warna saja) |

Loket tutup memakai cara yang sama: lampu di dinding rambu padam, papan "Tutup" di meja, tanpa petugas.

### 2.3 Sekitar terminal

| Benda | x | z | y / tinggi | Catatan |
|---|---|---|---|---|
| Alas maket | −77 … 84 | −60 … 60 | tebal 1,2 | Tepi dipotong rata seperti maket |
| Jalan bawah | −58,5 … −45,5 | −60 … 60 | 0 | 4 lajur |
| **Jalan layang** | −37,5 … −26,5 | −60 … 60 | 7, tebal 0,8 | Lurus sampai tepi maket, **tanpa tanjakan**: turun 7 m dengan kelandaian 8% butuh 87 m |
| Dek turun penumpang | −26,5 … −24,4 | −14 … 14 | 7 | Tetap di y 7 saat lantai 2 terangkat; pintu menjadi portal |
| Kanopi | −29 … −25 | −15 … 15 | 11,2 | Tiang di z −14, 0, 14 |
| Jalan depan | −45,5 … 26 | 37 … 47 | 0 | Lewat di bawah jalan layang |
| Parkir | −21 … 9 | 19,5 … 30,5 | 0 | 9 petak × 2 baris; akses x −9…−3 |
| Apron | 31 … 84 | −60 … 60 | 0 | |
| Gedung barat ×5 | pusat −67 | −42; −20; 3; 24; 47 | 12–30 | |
| Gedung belakang ×2 | −15; 9 | −53 | 17; 9 | |
| Menara | 28 | −48 | 27 | |
| Pohon | – | – | 3–6 | 129, Poisson berseed, bagian 6 |
| Pesawat 1 / 2 | hidung 36,5 | 0 / −41,9 | ambang pintu 3,45 | Panjang 37,6, bentang 35,8 |
| Garbarata 1 | (24, 0) → (28, 0) → (28, 18) → (41,5, 2) | | 7 → 3,45 | 42,9 m, landai **1:12,1** [U] |
| Garbarata 2 | (24, −4) → (28, −4) → (28, −22) → (41,5, −39,9) | | sama | 1:12,5 [U] |
| Jalur kereta koper | (24, 13) → (33, 13) → (33, −9) → (47, −9) | | 0 | Lewat di bawah garbarata |
| Pagar | 30 | 16,5 … 60 dan −60 … −14,6 | 2,4 | |

- Garbarata berbelok karena jarak lurus 12 m tidak cukup untuk turun 3,55 m. Mockup menabrakkan garbarata setinggi 7,2 m ke atap pesawat; ini memperbaikinya.
- Dua pesawat karena mesin memakai **dua gerbang bergantian**. Potongan garbarata x 24–28 ikut lantai 2; sisanya diam dan memudar saat lantai terangkat.

### 2.4 Kapasitas antrean

| Antrean | Tempat | Puncak kondisi awal | Puncak lain [U] |
|---|---|---|---|
| Check-in, satu antrean: 8 baris, 168 m | **210** (0,8 m per orang) | 96 | 263 dengan 4 loket; 303 pada 140% penumpang |
| Check-in, banyak antrean: 8 lajur × 12 m | **14 per lajur**; sampai 45 bila dilipat tiga | ±16 per loket | ±66 per loket dengan 4 loket |
| Keamanan: 7 baris, 107 m | **134**; mode padat 12 baris: 200 | 55 | 95 dengan jadwal baru; **554 dengan 1 jalur**; 1.242 di ujung kendali |

**Ujung antrean tunggal di tengah: x −8,65; z 0** (kontrak, K1). Baris terakhir berhenti di situ. Jarak ke loket 1–8: 10,4; 7,7; 5,2; 3,3; 3,5; 5,5; 8,1; 10,8 m [U]. Di banyak antrean jaraknya 3,1 m.

Aturan bila penuh, berurutan: (1) lajur dilipat menjadi tiga dalam pita 2,9 m miliknya, atau baris dirapatkan; (2) ekor check-in keluar ke dek turun, 70 orang; (3) sisanya tidak digambar dan ditulis di label: **"Antre 38 menit · +412 orang"**. Angka label selalu dari mesin.

### 2.5 Yang terlihat dari kamera

Arah kamera mockup: elevasi 30°, azimut 46°. Dihitung per titik 1 m [U]:

| Tampilan | Hasil |
|---|---|
| Keduanya (lantai 2 di y 24) | 0% lantai 1 tertutup di permukaan; 3,3% pada tinggi kepala. **Eskalator di atas 1,3 m tertutup** pelat lantai 2, diterima karena di situ letak portalnya |
| Lantai 2 (y 7) | Lantai 1 tertutup dan tidak digambar |
| Lantai 1 | Lantai 2 dan potongan garbarata x 24–28 disembunyikan |

Dinding penuh hanya di belakang dan kiri (lantai 1: 5 m, lantai 2: 4,6 m). Sisi depan dan kanan kaca 1,1 m.

## 3. Aset

### 3.1 Kontrak model Blender

| Hal | Ketentuan |
|---|---|
| Berkas | Satu GLB per benda di `public/model/`, dari skrip `aset/blender/` (cara yang sudah dipakai `xray.glb`, `baki.glb`) |
| Sumbu | Meter; +Y atas; **depan = +X** (arah jalan orang, kendaraan, dan ban); transformasi sudah diterapkan |
| Titik asal | Di lantai, tengah tapak. Pesawat: ujung hidung di x = 0, badan ke arah +x, y = 0 di tanah. Pohon: pangkal batang |
| Nama mesh | `<benda>_LOD0`, `_LOD1`, `_LOD2`; bagian bergerak dipisah: `mobil-roda_LOD0`, `kereta`, `kepala-garbarata` |
| Bahan | Nama bahan palet yang sudah ada (`putih`, `biru`, `biru-tua`, `karet`, `logam`, `kaca`, …). Tambah dua nama: **`warna-instance`** (bagian yang diwarnai per benda) dan **`menyala`** (lampu, layar) |
| Yang dilakukan pemuat | Menggabung semua bahan selain `kaca` menjadi **satu geometri** dengan warna, kekasaran, dan tanda per verteks. Hasil: 1 draw call per benda per LOD, ditambah 1 untuk kaca |
| UV | Wajib ada pada pesawat, mobil, orang, dan koper; boleh kosong pada benda lain |
| AO | Dipanggang ke warna verteks (`color`, kanal R) bila sempat; tanpa itu nilainya dianggap 1 |
| Ukuran | Meshopt, posisi 16 bit. Jumlah semua model tahap 1 (LOD1 + LOD2) ≤ 500 KB, LOD0 ≤ 1,2 MB [T] |
| Sisi yang tak terlihat | Bagian bawah boleh terbuka. Sisi −x dan −z tetap ada karena adegan bisa diputar |

### 3.2 Orang

- Tinggi acuan 1,70 m, 7 kepala, tanpa wajah. Skala per orang 0,92–1,07.
- **Warna tunggu hanya di badan atas** (baju dan lengan, bahan `warna-instance`). Celana, sepatu, dan rambut atau hijab selalu gelap `#123F5C` sampai `#2B3940`, sehingga setiap orang punya bagian berkontras tinggi terhadap lantai putih.
- **4 tubuh:** rambut pendek, rambut panjang, hijab, topi. Petugas: rompi biru tua, celana gelap, tanpa warna tunggu.
- Koper kabin, ransel, dan koper bagasi adalah mesh terpisah yang mengikuti tulang `koper`.

| Tulang (12) | Induk | Sendi (y, z) m |
|---|---|---|
| 0 pinggul | – | 0,95; 0 |
| 1 dada | 0 | 1,10; 0 |
| 2 kepala | 1 | 1,48; 0 |
| 3, 4 lengan atas ki/ka | 1 | 1,40; ±0,19 |
| 5, 6 lengan bawah ki/ka | 3, 4 | 1,12; ±0,21 |
| 7, 8 paha ki/ka | 0 | 0,92; ±0,09 |
| 9, 10 betis ki/ka | 7, 8 | 0,50; ±0,09 |
| 11 koper | akar | 0; 0 |
| 12, 13 telapak ki/ka | 9, 10 | lihat `aset/blender/orang.py` |

Tambahan atribut orang: `aTulang` (u8 ×2) dan `aBobot` (unorm8). LOD0 dua tulang per verteks, LOD1 dan LOD2 satu tulang.

**Tekstur gerak** `orang-gerak.bin`: Float16 RGBA, lebar 54 (18 tulang × 3 baris matriks dunia × invers ikat; tulang 12 dan 13 = telapak kiri dan kanan, 14 dan 15 = lengan yang memegang gagang koper, 16 = gagang, 17 = ransel), tinggi 512 (16 klip × 32 bingkai), 221 KB. Baris = `klip × 32 + bingkai`. Klip berulang mulus.

| No | Klip | Durasi | No | Klip | Durasi |
|---|---|---|---|---|---|
| 0 | jalan | 1,1 dtk; 1,40 m per siklus | 6 | angkat tangan di gerbang badan | 2,5 |
| 1 | jalan sambil menarik koper | sama | 7 | ambil barang | 3 |
| 2 | berdiri menunggu | 4 | 8 | petugas mengetik | 3 |
| 3 | maju satu langkah di antrean, 0,8 m | 1,2 | 9 | petugas X-ray, duduk | 4 |
| 4 | duduk | 4 | 10 | mengangkat koper | 3 |
| 5 | menaruh barang ke baki | 3 | 11 | melihat jam atau ponsel | 4 |

### 3.3 Tabel aset dan LOD

Jumlah segitiga per benda. "Banyak" = terbanyak di layar.

| Aset | Dibuat di | LOD0 | LOD1 | LOD2 | Banyak | Bayangan |
|---|---|---|---|---|---|---|
| Orang (per tubuh) | Blender | 3.000 | 1.000 | 300 | 1.000 + 40 petugas | planar, LOD2 |
| Koper kabin / ransel / koper bagasi | Blender | 400 | 160 | 44 | 500 / 200 / 350 | planar |
| Baki | Blender | 180 | 60 | 12 | 60 | panggang kontak |
| Mobil, 3 bentuk | Blender | 6.000 | 2.000 | 400 | 40 | planar |
| Bus | Blender | 7.000 | 2.400 | 500 | 4 | planar |
| Traktor + kereta koper | Blender | 4.000 | 1.400 | 300 | 3 + 11 | planar |
| Pesawat | Blender | 24.000 | 9.000 | 3.000 | 2 | panggang |
| Garbarata, kepala | Blender | 4.000 | 1.500 | 400 | 2 | panggang |
| Pohon, 3 bentuk | Blender | 1.800 | 600 | 160 | 129 | panggang |
| X-ray penumpang | Blender | 5.000 | 1.800 | 400 | 5 | panggang |
| Gerbang badan | Blender | 1.200 | 400 | 80 | 4 | panggang |
| X-ray koper | Blender | 5.000 | 1.800 | 400 | 1 | panggang |
| Loket + layar + timbangan | Blender | 2.500 | 900 | 200 | 8 | panggang |
| Bangku 3 kursi | Blender | 900 | 300 | 60 | 110 | panggang |
| Tiang tali antre | Blender | 300 | 90 | 24 | 160 | tanpa |
| Ban dan rol | Kode | 120 / m | 40 / m | 12 / m | 190 m | panggang |
| Eskalator | Kode, anak tangga instance | 14.000 | 5.000 | 900 | 2 | panggang |
| Pelat, dinding, kaca, rangka | Kode | 60 rb | 25 rb | 9 rb | 1 | panggang |
| Gedung | Kode | 5.000 | 1.500 | 300 | 7 | panggang |
| Jalan, marka, pagar, lampu jalan | Kode | 20 rb | 12 rb | 5 rb | 1 | panggang |

### 3.4 Kapan LOD berganti

Kamera ortografik: `ppm = tinggi kanvas dalam piksel perangkat ÷ tinggi pandangan (m)`. Satu angka berlaku untuk seluruh layar.

| Tingkat | ppm naik | ppm turun | Tinggi orang di layar | Dipakai di |
|---|---|---|---|---|
| LOD2 | – | < 19 | < 33 px | Keduanya (12,6 ppm pada 1080p), semua HP di tampilan luas |
| LOD1 | ≥ 22 | < 48 | 33–83 px | `datang`, `checkin`, `jadwal`, `gate` (22–30 ppm) |
| LOD0 | ≥ 55 | – | > 83 px | `keamanan` satu jalur, ikuti `koper`, zoom pengunjung |

- **Histeresis** ±13%, seperti kolom naik dan turun.
- **Tingkat dipilih dari zoom tujuan** sebelum kamera bergerak, bukan di tengah gerakan.
- **Crossfade dither 250 ms.** Kedua LOD digambar bersama; pola derau layar (*interleaved gradient noise*) membuang piksel yang saling melengkapi, jadi tanpa transparansi dan tanpa urut kedalaman. Mulai saat kamera bergerak supaya mata sibuk. Biaya terukur untuk 1.000 orang, LOD2 + LOD1 sekaligus: **+0,6 ms di Radeon** [U], hanya selama 250 ms.
- Di luar masa crossfade, bahan **tanpa** `discard`. Kedua program shader dikompilasi saat memuat.
- Orang di luar layar tidak ditulis ke daftar instance (uji kotak layar + 2 m, di CPU).
- Kelas HP memakai satu tingkat lebih rendah, dan LOD0 tidak diunduh.

**Mengapa segitiganya boleh tinggi** [U, Radeon bawaan, 1920×1080, selang-seling 3 ronde]:

| Orang × segitiga | Segitiga total adegan | Median | p95 |
|---|---|---|---|
| 400 × 288 | 0,37 jt | 5,5 ms | 6,4 |
| 400 × 3.006 | 1,45 jt | 5,9 ms | 7,0 |
| 1.000 × 288 | 0,54 jt | 6,0 ms | 7,0 |
| 1.000 × 972 | 1,22 jt | 6,0 ms | 7,3 |
| 1.000 × 3.006 | 3,26 jt | 7,1 ms | 8,0 |

Sepuluh kali lipat segitiga hanya menambah ±1 ms. Batas segitiga di atas lebih ditentukan oleh ukuran unduhan dan HP daripada oleh Radeon.

## 4. Material dan tekstur

### 4.1 Berkas tekstur

| Berkas | Isi | Ukuran | Kerapatan | Format | Unduh [T] | VRAM |
|---|---|---|---|---|---|---|
| `cahaya-l1`, `cahaya-l2` | R langit × AO, G matahari | 1536×896 | 32 px/m | WebP lossless | 2 × 250 KB | 2 × 3,7 MB (RG8) |
| `cahaya-tanah` | sama, seluruh maket | 2048×1526 | 12,7 px/m | WebP lossless | 450 KB | 8,3 MB |
| `ubin-lantai` | ubin 1,2 m: R kecerahan, G tinggi, B kekasaran | 1024² per 4,8 m | 213 px/m | WebP q85 | 120 KB | 5,3 MB |
| `ubin-jalan` | aspal dan beton apron, dua gambar | 512² per 4 m | 128 px/m | WebP | 90 KB | 2,7 MB |
| `atlas-model` | warna semua model Blender, netral di bagian berwarna instance | 2048² | 256 px/m orang dan koper; 128 mesin; 64 mobil; 32 pesawat | WebP; KTX2 ETC1S tahap 2 | 350 KB | 22 / 2,7 MB |
| `atlas-rinci` | RG normal, B kekasaran | 1024² | setengahnya | WebP dua gambar abu; KTX2 UASTC tahap 2 | 300 KB | 5,3 / 1,3 MB |
| `huruf` | SDF rambu, nomor, marka | 1024² | tajam di semua zoom | WebP lossless | 25 KB | 1,3 MB |
| `langit` | IBL, dibuat saat jalan dari adegan kecil | 256 per sisi | – | – | 0 | 6 MB |

- **KTX2 hanya tahap 2 di desktop.** Penerjemahnya 217 KB terkompresi [U, `langkah.`], hampir setara satu atlas. Peta cahaya tidak memakai ETC1S karena gradiennya akan berpetak.
- **Normal tidak dipaketkan dalam WebP berwarna**; merusak arah [U, `langkah.`]. Simpan dua gambar abu.
- Pelaksana aset **boleh mulai dengan warna verteks saja**. Atlas menyusul tanpa mengubah nama mesh atau atribut.

### 4.2 Daftar bahan

| Bahan | Warna | Kasar / logam | Tekstur | Variasi per instance |
|---|---|---|---|---|
| Lantai terminal | `#FFFFFF` | 0,45 / 0 | ubin 1,2 m, nat 6 mm `#E6ECEF`; kecerahan ±1,5% | – |
| Dinding dan pelat | `#FFFFFF` | 0,7 / 0 | nat panel tiap 1,5 m; kaki dinding `#123F5C` 0,15 m | – |
| Trim dan loket | `#35AECB` | 0,4 / 0 | polos, bevel 2 cm | – |
| Kaca | `#A9DEEC`, alfa 0,22; tepi atas putih 4 cm | 0,05 / 0 | pantulan IBL + fresnel | – |
| Baja rol, rangka | `#C9D4DA` | 0,35 / 0,8 | sikat searah | – |
| Karet ban | `#5E727C` | 0,7 / 0 | alur, UV digeser | – |
| Kain orang | warna tunggu atau gelap | 0,85 / 0 | tenunan halus, hanya LOD0 | kecerahan ±4% |
| Koper | biru tua, putih, abu, kuning, koral | 0,4 / 0 | rusuk (normal) | warna dari nomor penumpang |
| Cat mobil | 60% putih, 20% abu, 12% biru muda, 8% kuning | 0,25 / 0 | – | warna |
| Pesawat | putih, ekor biru muda ujung kuning | 0,25 / 0 | sambungan panel, jendela | – |
| Aspal | `#D3DCE1` | 0,9 / 0 | butir ±3%, bekas ban −4% | – |
| Apron | `#EDF2F4` | 0,85 / 0 | nat pelat 5 m | – |
| Tanah | `#EDF3F0` | 1 / 0 | derau lebar ±2% | – |
| Daun | `#93BF9A` | 0,9 / 0 | – | rona ±6%, terang ±8% |

- **Tekstur prosedural dibuat saat membangun situs**, skrip berseed di `aset/tekstur/`: derau berulang mulus + nat + goresan. Awan rona lebar tidak ditaruh di ubin (polanya akan terlihat berulang, [U, `langkah.`]), tetapi di alfa peta cahaya.
- Ubin lantai dibaca **sekali**. Anisotropi 4 di desktop, 2 di HP.
- Di bawah 22 ppm, normal dan tekstur kain dimatikan karena lebih kecil dari 1 px dan hanya menimbulkan gerigi.
- Bahan `MeshStandardMaterial` untuk semuanya: selisihnya terhadap Lambert di Radeon hanya 0,1 ms, termasuk dua tekstur 1024² [U].

## 5. Pencahayaan

### 5.1 Angka

| Cahaya | Nilai | Alasan |
|---|---|---|
| Matahari | arah ke matahari (0,30; 1; 0,62), `#FFFFFF`, **1,449** | Bayangan jatuh ke −x −z, menjauhi kamera |
| Langit (hemisphere) | atas `#FFFFFF`, bawah `#D3DDE2`, **1,948** | Sisi sejuk, bukan abu mati |
| Jumlah pada muka atas | (1,948 + 1,449 × 0,8237) ÷ π = **1,000** | Putih tepat 255 tanpa terpotong |
| Environment (kilap) | 0,25, hanya untuk logam, kaca, cat mobil, pesawat | Bagian difus dinolkan supaya jumlahnya tetap 1 |
| Isi environment | Kubah putih, satu bidang terang di atas, cakrawala `#DCE8ED` | Dibuat sekali dengan PMREM, tanpa berkas |

**Tone mapping: tidak ada.** Nilai lantai atau atap putih yang sama [U]:

| Pilihan | Muka atas | Putusan |
|---|---|---|
| **Tanpa** | 255 | Dipakai |
| Khronos Neutral | 240 | Ditolak |
| ACES | 226 | Ditolak |
| AgX | 202 | Ditolak |

Kilap boleh terpotong ke putih; jumlah cahaya difus tidak pernah lewat 1, jadi tidak ada detail yang hilang.

### 5.2 Peta cahaya panggang

- Isi: **R** = bagian langit yang terlihat (AO), **G** = kena matahari atau tidak. Di shader: `langit × clamp(R ÷ 0,78; jepit; 1) + matahari × G`. AO tidak pernah menggelapkan matahari, jadi tidak gelap dobel.
- Tiga peta: tanah, lantai 1, lantai 2. Masing-masing dipanggang **sendiri**, tanpa lantai lain di atasnya.
- Dibuat Blender Cycles dari `denah.json` (`percobaan/render/panggang.py`). Waktu: 30 dtk, 29 dtk, dan 69 dtk pada 48 sampel di RTX 3060 [U]. Mutu akhir 512 sampel + penghalus: ±10–20 menit [T].
- Benda berdiri: AO per verteks dipanggang bersama modelnya. Dinding: gradien kaki 0–1,2 m di shader.
- **Benda yang bisa muncul dan hilang** (tempat baki, papan Tutup, X-ray kedua, tali antre) tidak ikut dipanggang. Mereka membawa alas kontak sendiri, supaya tidak meninggalkan bayangan hantu.

### 5.3 Bayangan bergerak: planar

Semua orang dan kendaraan berjalan di bidang datar. LOD2 digambar sekali lagi, digepengkan ke lantai: `xz −= S.xz ÷ S.y × tinggi`.

- **Pencampuran MIN** (`MinEquation`), bukan transparansi. Dua bayangan yang bertumpuk, atau bayangan di atas bayangan panggang, tidak menjadi lebih gelap. Tanpa stencil.
- Warna memudar dari kaki ke kepala, meniru tepi yang makin lembut.
- Di jalan: warna bayangan lebih gelap (`#A3B1BA`), dikirim per instance.

| Cara [U, Radeon, 400 orang, 250 rb segitiga diam] | Median | p95 | Tajam saat dekat | Bocor antarlantai |
|---|---|---|---|---|
| Tanpa bayangan | 4,0 ms | 5,1 | – | – |
| Bercak bulat | 4,1 | 5,3 | bentuk tidak cocok | tidak |
| **Planar (dipakai)** | **3,7** | 4,9 | ya | tidak |
| Peta bayangan orang saja, 2048² | 4,2 | 5,4 | 4 cm per texel | **ya** |
| Peta semua benda, 2048² | 5,3 | 6,5 | 9 cm per texel | ya |
| Peta semua benda, 4096² | 7,0 | 8,4 | 5 cm per texel | ya |
| Peta 4096² dibekukan | 4,8 | 6,0 | orang tak berbayang | ya |

Selisih di bawah ±0,5 ms adalah derau pengukuran. Alasan utama memilih planar adalah **kebocoran**: satu peta bayangan akan menjatuhkan bayangan orang lantai 2 ke lantai 1. Alasan kedua: HP ikut mendapat bayangan.

### 5.4 Saat lantai 2 terangkat

| Bagian | Yang terjadi |
|---|---|
| Lantai 1 | Tetap memakai peta cahaya "terbuka"; tidak menjadi gelap karena ada pelat di atasnya |
| Pelat lantai 2 | Bagian bawah `#DCE5E9`; tidak menjatuhkan bayangan |
| Tanah | Bayangan bangunan tetap dari kotak lantai 1 setinggi 5 m |
| Eskalator | Tetap setinggi 7 m; garis putus-putus biru laut menyambung ujungnya ke lubang lantai 2 |
| Tabung koper | Memanjang mengikuti lantai |
| Garbarata | Potongan x 24–28 ikut naik; sisanya memudar dalam 250 ms |

## 6. Terrain dan arsitektur prosedural

Semua dibuat kode di `src/adegan/bangun/`, dari `denah.ts` dan satu seed (**7**). Fungsi murni: `(parameter, seed, lod) → geometri`. Seed sama memberi bentuk sama; diuji dengan hash geometri.

### 6.1 Tanah

| Bagian | Algoritma | Parameter |
|---|---|---|
| Permukaan | Kisi 2 m; tinggi = derau simplex 2 oktaf × topeng. Topeng = jarak ke jalan, gedung, terminal, dan apron: 0 dalam 2 m, naik mulus sampai 6 m | tinggi maks. 0,9 m; panjang gelombang 28 dan 11 m |
| Tepi maket | Tepi turun ke 0, lalu dinding tegak 1,2 m | – |
| Taman | Bidang rumput `#E3EEE6` dan jalur pejalan kaki 1,8 m menuju pintu | 6 petak |
| LOD | Kisi 2 / 4 / 8 m; ±9.700 / 2.400 / 600 segitiga | |

Tanah hampir rata dengan sengaja: tinggi berlebih akan bersaing dengan terminal dan menutup lantai 1.

### 6.2 Jalan dan marka

| Unsur | Aturan |
|---|---|
| Badan jalan | Sapuan penampang (bahu 0,3 m, bibir 0,12 m) sepanjang garis tengah |
| Marka lajur | Garis 3 m, jeda 3 m, lebar 0,15 m; **1 instance per garis**, y +1 cm |
| Zebra | 0,5 m / 0,5 m, di depan pintu dan parkir |
| Jalan layang | Pelat 0,8 m, balok tepi, tiang tiap 12,8 m; tiang digeser bila jatuh di jalan depan (z 37–47) |
| Lampu jalan | Tiap 16 m, selang-seling |
| Apron | Nat 5 m, garis pandu kuning ke hidung pesawat, lingkar aman |

### 6.3 Pohon

Poisson-disc dengan penolakan: titik acak ditolak bila (a) kurang dari jari-jari + 0,6 m dari jalan atau gedung, (b) berada di depan atau samping terminal, x −24…25 dan z −14…31, atau (c) kurang dari 1,25 × jumlah jari-jari dari pohon lain. Hasil seed 7: **129 pohon** [U], sesudah yang menyentuh garbarata dibuang. Pohon jalan ditaruh berbaris tiap 7 m di antara jalan bawah dan jalan layang. Skala 0,85–1,3, putaran bebas, rona ±6%.

### 6.4 Gedung sekitar

| Parameter | Nilai |
|---|---|
| Lebar lantai | 3,2 m; lantai dasar 4,5 m |
| Modul fasad | 2,4–3,2 m, dipilih supaya bulat |
| Jenis fasad | pita jendela, kisi tegak, atau balkon; satu per gedung dari seed |
| Bentuk | 1 atau 2 kotak bertingkat mundur; atap berbibir, 1–3 kotak mesin |
| Kaca | `#A9DEEC` pucat, **tidak tembus**, tanpa isi |
| LOD | 0: jendela menjorok; 1: jendela bidang; 2: kotak + tekstur fasad |

Kejenuhan gedung dibatasi 15% supaya mata tetap ke terminal.

### 6.5 Terminal

| Unsur | Aturan |
|---|---|
| Kisi struktur | 8 m arah x, 7 m arah z |
| Fasad kaca | Panel 2 × 3,2 m, tiang 6 cm, palang tiap 1,6 m |
| **Rangka atap** | Potongan saja: rusuk melengkung tiap 4 m dari dinding belakang, menjorok 5 m, tinggi 5–6 m; dua batang utama dan diagonal di antaranya. Tidak ada atap penuh |
| Mengapa 5 m | Pada elevasi 30°, atap setinggi 6 m yang menjorok 5 m tidak menutupi orang di dalam gedung, juga orang yang berdiri di dekat dinding belakang |
| Eskalator | Anak tangga 0,4 m sebagai instance yang digeser; pagar kaca |
| Tali antre | Dibuat dari garis antrean pada `denah.ts`; dua susunan |
| Pelat | Tebal 0,6 m dengan lubang eskalator dan tabung sungguhan |
| Rambu | Kotak kuning, teks SDF gelap; nomor loket dan jalur 0,6 m |

## 7. Gerak

### 7.1 Teknik orang

| Teknik | Kelebihan | Kekurangan | Putusan |
|---|---|---|---|
| **Matriks tulang di tekstur** | 1 tekstur 110 KB untuk semua LOD dan tubuh; 1 draw call per tubuh | 12 baca tekstur per verteks | **Dipakai** |
| Posisi verteks di tekstur (VAT) | Kain bebas | Satu tekstur per bentuk per LOD, normal terpisah | Ditolak |
| Rig + `SkinnedMesh` | Paling lentur | 1 draw call per orang, 500+ | Ditolak |
| Impostor | Murah segitiga | Segitiga bukan masalah; sudut kamera bebas butuh atlas besar | Ditolak |

Radeon, 1.000 orang × 972 segitiga: tulang **6,0 ms**, VAT **7,3 ms**; pada 288 segitiga 5,9 dan 6,5 ms [U]. Tidak ada IK; tangan tidak harus tepat menyentuh baki pada skala ini.

**Data per orang** (ditulis CPU tiap frame, 48 byte): posisi xyz + arah; klip A, klip B, bobot campur, fase; warna; varian + nilai larut. Biaya CPU menggambar dan mengunggah 1.000 orang pada adegan uji: 0,7–0,8 ms [U].

### 7.2 Dari rekaman ke posisi

`Rekaman` hanya berisi waktu masuk tiap tahap. Posisi dihitung sebagai fungsi `t`:

| Tahap | Posisi |
|---|---|
| Berjalan antarzona | Lintasan di `denah.ts`, sudut dibulatkan 0,6 m, geser samping tetap per orang ±0,35 m |
| **Mengantre** | Nomor urut = jumlah orang di depan pada antrean yang sama. Orang ada di jarak `urut × 0,8 m` dari kepala antrean |
| Dilayani | Titik loket, petak baki, atau petak ambil dari indeks rekaman |
| Duduk | Kursi terdekat yang kosong, dipilih sekali di Worker saat rekaman dibuat; bila penuh, tempat berdiri |

**Antrean maju secara alami.** Saat orang terdepan dipanggil, orang ke-k mulai melangkah setelah `k × 0,25 dtk` layar (± acak 0,08), sehingga gerakan merambat ke belakang seperti gelombang. Satu langkah maju 0,6 dtk, `easeInOutSine`, klip 3. Rambatan dibatasi 1,2 dtk. Di belokan orang mengikuti lengkung, bukan memotong sudut.

Lookup dibuat sekali per rekaman: untuk tiap antrean, waktu masuk dan keluar yang terurut. Urutan dicari biner, jadi jam bisa digeser maju dan mundur.

### 7.3 Laju waktu

Enam jam tidak bisa ditonton pada laju nyata, dan pada 120× orang berjalan 144 m per detik. Karena itu:

| Laju | Untuk | Yang terlihat |
|---|---|---|
| **120×** | Ambien, `checkin`, `jadwal`, `gate`. 8 dtk = 16 menit | Antrean bergerak wajar: 12 m dalam 16 menit = 1,5 m per detik layar |
| **30×** | `datang`. 8 dtk = 4 menit | Mobil datang, orang turun |
| **15×** | `keamanan` satu jalur. 8 dtk = 2 menit | Baki, X-ray, dan ambil barang terbaca |
| Berubah-ubah | `koper`: 120× saat menunggu, 30× saat di ban | Jam di layar menunjukkan laju yang berubah |

- **Lama tampil minimum.** Tiap ruas jalan tampil paling singkat 0,6 dtk dan paling cepat 9 m per detik layar. Kekurangannya diambil dari waktu tunggu sesudahnya, jadi orang masuk barisan sedikit terlambat **di gambar saja**. Label dan angka tetap dari mesin.
- Bila waktu tunggunya terlalu pendek untuk dipinjam, orang larut 200 ms di asal dan muncul di tujuan.
- Kecepatan kaki dibatasi 2,2 siklus per detik; di atas itu badan condong dan meluncur.
- Pergantian laju dihaluskan 400 ms.

### 7.4 Benda lain

| Benda | Gerak |
|---|---|
| Eskalator | Anak tangga berputar lewat `fract(waktu)` di shader; orang berdiri, 14 m pada 0,5 m per detik; larut 250 ms di portal |
| Baki | Muncul di petak, geser di rol, masuk X-ray, kembali lewat rak bawah. Jarak antarbaki ≥ 0,7 m |
| Koper | Bagian lintasan = (t − serah) ÷ (sampai − serah). Di tabung turun berputar 1,5 putaran. Di cabang bergeser ke kereta dan menumpuk 5 × 7 |
| Ban | UV digeser; kecepatan sama dengan koper |
| **Mobil penumpang simulasi** | Orang yang tiba berdekatan digabung menjadi rombongan 1–4 per mobil; pada 120× menjadi ≤ 12 per bus kecil. Kendaraan berhenti 1,2 dtk layar sebelum orangnya muncul. 14 petak × 2 lajur |
| Lalu lintas latar | 12–20 kendaraan di jalan bawah, laju layar tetap 9 m per detik, **tidak** mengikuti laju waktu |
| Kereta koper | Berangkat saat penuh (35 koper) atau 20 menit sebelum terbang |
| Pesawat | Diam. Setelah pintu ditutup: mundur 25 m sambil larut, 3 dtk; penggantinya muncul dari larut. Tanpa lepas landas |
| Pohon | Ayunan 2 cm hanya bila kelas mutu tinggi dan ppm ≥ 22 |

### 7.5 Kamera

Ortografik; elevasi 30° (boleh 20–60°), azimut 46° (boleh ±60°), zoom 0,8× sampai 90 ppm. Kartu 340 px di kiri dikompensasi dengan `setViewOffset`.

| Pos | Lantai | Tinggi pandangan | ppm (1080p) | Pusat (x, z) |
|---|---|---|---|---|
| `ringkasan` | Keduanya | 86 m | 12,6 | 4, 0 |
| `datang` | 2 | 44 m | 25 | −26, 0 |
| `checkin` | 2 | 40 m | 27 | −12, 0 |
| `jadwal` | 2, lalu menengok lantai 1 | 40 m → 48 m | 27 → 22 | −10, 0 → −8, −6 |
| `keamanan` | 1 | 19 m | 57 | 2, −4 |
| `koper` | Keduanya, mengikuti koper | 26 m | 42 | koper |
| `gate` | 2 | 40 m | 27 | 13, 0 |

| Gerakan | Durasi | Easing |
|---|---|---|
| Pindah pos | 1,2 dtk; 1,6 bila ganti lantai | pegas teredam kritis, `smoothTime` 0,35 |
| Lantai 2 terangkat, pembuka | 2,4 dtk, sekali | `easeInOutCubic` |
| Lantai 2 naik atau turun, tombol | 1,1 dtk | `easeInOutCubic` |
| Lantai disembunyikan | 300 ms larut dither, mulai 200 ms setelah kamera bergerak | linear |
| Ganti kondisi (Awal ↔ Rancanganmu) | 300 ms larut silang; jam dan kamera tetap | linear |
| Tali antre berganti susunan | 500 ms, tiang meluncur | `easeInOutCubic` |

- Sentuhan pengunjung menghentikan gerak kamera seketika. `dt` dijepit 50 ms.
- **Gerak dikurangi:** kamera dan lantai berpindah seketika, simulasi mulai dijeda, tanpa lalu lintas latar dan ayunan pohon. Ganti kondisi tetap larut 150 ms.

## 8. Anggaran

### 8.1 Per kelas

| | Kartu grafis terpisah | **Radeon bawaan** (patokan) | HP menengah | HP lama |
|---|---|---|---|---|
| fps saat bergerak | 60+ | 60 | 60 | 30 |
| Waktu GPU median / p95 [T] | ≤ 6 / 9 ms | **≤ 11 / 14 ms** | ≤ 13 / 16 | ≤ 28 / 33 |
| CPU per frame [T] | ≤ 3 ms | ≤ 4 ms | ≤ 6 | ≤ 10 |
| Rasio piksel maks. | 2 | **1,25** | 1,5 | 1 |
| Draw call | ≤ 140 | ≤ 140 | ≤ 90 | ≤ 60 |
| Segitiga | ≤ 2,5 jt | ≤ 1,8 jt | ≤ 350 rb | ≤ 120 rb |
| Orang tampil | 1.000 | 1.000 | 500 | 250 |
| Tekstur + geometri | ≤ 160 MB | ≤ 110 MB | ≤ 64 MB | ≤ 40 MB |
| Unduh sebelum 3D tampil | ≤ 1,8 MB | ≤ 1,8 MB | ≤ 1,4 MB | ≤ 1,2 MB |
| Teks terbaca | ≤ 1 dtk | ≤ 1 dtk | ≤ 2,5 dtk | ≤ 3,5 dtk |
| 3D siap | ≤ 3 dtk | ≤ 3,5 dtk | ≤ 6 dtk | ≤ 9 dtk |

Kanvas MSAA 4× pada 1920×1080 menambah ±66 MB di luar tabel (hitungan).

**Jumlah orang sesungguhnya** [U, `hitung-isi.mjs`, 40 hari, sebelum K1]: paling banyak **513** sekaligus, rata-rata 240, ditambah ±40 petugas; **456** di antaranya di ruang tunggu. Koper di sistem paling banyak 131. Bila kendali didorong ke ujung, jumlahnya bisa melewati 1.000, dan aturan "+n orang" berlaku.

### 8.2 Uji gabungan

Peta cahaya panggang, tepi gelap, bayangan planar, 400 rb segitiga diam, 1920×1080 [U]. Kolom GPU: median / p95 dalam ms.

| Adegan | Segitiga | Radeon bawaan | RTX 3060 |
|---|---|---|---|
| Keduanya, 560 orang × 288 | 0,72 jt | **5,8 / 7,8** | 1,5 / 2,7 |
| Keduanya, 1.000 × 288 | 0,98 jt | 6,2 / 7,6 | 1,5 / 2,3 |
| Keduanya, 1.000 × 972 | 1,66 jt | 6,2 / 7,4 | 1,9 / 3,9 |
| Lantai 2, 24,5 ppm, 560 × 972 | 1,11 jt | 7,0 / 8,4 | 2,7 / 4,5 |
| Satu jalur, 54 ppm, 560 × 3.006 | 2,25 jt | **8,2 / 9,8** | 2,6 / 3,9 |
| Keduanya, 1.000 × 288, rasio piksel 1,5 | 0,98 jt | **10,3 / 11,8** | 2,7 / 3,9 |

Pengaruh piksel di Radeon [U]: tanpa MSAA 2,2 ms; MSAA 3,9; rasio 1,25 5,8; rasio 1,5 6,9; rasio 2 **12,6**. Beban segitiga diam 100 rb → 1 juta hanya 5,2 → 6,9 ms.

**Batas pembacaan.** Adegan uji baru 21 draw call dan bahannya sederhana. Adegan jadi `lajur.` di laptop yang sama mencapai 8,7–17,7 ms [U, `lajur.`], jadi sisa ±3 ms di atas jangan dianggap longgar. Waktu diukur dengan `readPixels` di Edge headless; program lain ikut berjalan, dan ronde yang sama bisa berbeda sampai ±1 ms.

### 8.3 Mutu adaptif

Kalibrasi memakai adegan asli di balik kerangka. Rasio piksel di atas 1 hanya dipilih bila perkiraannya ≤ 11 ms; selain itu tetap di rasio 1 dengan model rinci sampai 26 ms, karena sehabis memuat mesin masih sibuk dan ukurannya terlalu besar. Saat berjalan, turun satu tangga bila tersendat selama 2 detik; bila turun tidak menolong, mutunya dikembalikan. Naik lagi sesudah 5 detik lancar, paling tinggi ke hasil kalibrasi. Tangga dan batasnya ada di `src/adegan/mutu.ts`.

| Tangga | Yang berubah |
|---|---|
| 0, 1, 2 | Rasio piksel 2; 1,5; 1,25; semua fitur |
| 3 | Rasio 1; semua fitur (laptop dengan kartu grafis terpadu) |
| 4 | Rasio 0,85; semua fitur |
| 5 | Rasio 0,75; mutu rendah, LOD turun satu tingkat |
| 6 | Seperti 5, 30 fps |

### 8.4 Render sesuai kebutuhan

Adegan hanya digambar bila ada alasan: jam berjalan, kamera, transisi, atau sentuhan. **Dijeda berarti 0 frame**, sesudah 8 gambar tambahan yang dirata-ratakan untuk menghaluskan tepi. Lalu lintas latar saja tidak cukup menjadi alasan; ia ikut berhenti saat dijeda. Berhenti juga saat tab tersembunyi atau kanvas di luar layar. Setelah 60 detik tanpa masukan di `ringkasan`, laju turun ke 30 fps.

### 8.5 Urutan muat

| Tahap | Isi | Batas [T] |
|---|---|---|
| 1 | HTML, CSS, font, kartu, kerangka terminal SVG dari `denah.ts` | 130 KB |
| 2 | Mesin + Worker; rekaman seed 16 kondisi awal | 40 KB |
| 3 | Three.js + adegan | 230 KB |
| 4 | Peta cahaya, ubin, atlas, huruf, gerak, model LOD1–2 | 1,3 MB |
| 5 | `compileAsync`, 1 frame tersembunyi untuk tiap program, kalibrasi | ≤ 600 ms |
| 6 | Kanvas menggantikan denah: larut 400 ms, proyeksi keduanya berimpit | – |
| 7 | Setelah diam 1 dtk, desktop: LOD0, KTX2 | ±2,3 MB; dilewati bila `saveData` |

Peta cahaya tanah boleh menyusul: sebelum datang, nilainya 1.

### 8.6 Cadangan

- **WebGL2 tidak ada, atau konteks hilang empat kali dalam 2 menit:** kerangka terminal tetap tampil dengan tombol `Coba lagi`; semua kartu dan angka tetap berfungsi.
- **Konteks hilang:** kerangka tampil, adegan dibangun ulang sesudah 0,8, 3, lalu 8 dtk, kembali pada jam yang sama.
- **Berkas gagal terambil:** dicoba lagi otomatis terus; bila tiga kali gagal, halaman dimuat ulang sekali (situs mungkin sudah diperbarui).
- **HP:** tinggi adegan ±50% layar; satu jari menggeser halaman, dua jari menggerakkan adegan, tombol putar tersedia. Tampilan awal Lantai 2, karena pada Keduanya di lebar 390 px orang hanya ±6 px.

## 9. Risiko dan irisan vertikal

### 9.1 Yang dibuat lebih dulu

**Satu jalur keamanan (jalur 3) sampai mutu akhir**, bersama dinding belakang, eskalator naik, antrean, 1 tubuh orang dengan 3 LOD dan 6 klip, 20 baki, peta cahaya, bayangan planar, tepi gelap, dan rekaman mesin sungguhan. Alasannya: di situlah gerak paling rapat, kamera paling dekat, dan cerita utamanya (tempat baki lawan X-ray).

`rencana-eksekusi.md` memilih area check-in sebagai irisan. Bila itu dipertahankan, jalur 3 tetap diuji sebagai bidikan kedua di gerbang G1, karena biaya per frame tertinggi terukur di sana (8,2 lawan 7,0 ms, bagian 8.2).

Sesudah itu isinya digandakan sebagai beban: 4 jalur, kedua lantai, 560 lalu 1.000 orang.

| Syarat lulus, Radeon bawaan, 1920×1080, rasio 1 | Lulus | Gagal → tindakan |
|---|---|---|
| Satu jalur, 57 ppm, LOD0 | median ≤ 11, p95 ≤ 14 ms | > 14 ms: orang LOD0 1.800 segitiga, normal mati |
| Beban 1.000 orang, Keduanya | median ≤ 9, p95 ≤ 12 ms | > 12 ms: tangga 2 menjadi bawaan |
| Ganti LOD dan lantai | 0 frame > 33 ms | Pemanasan program ditambah |
| CPU menghitung 1.000 posisi | ≤ 2 ms | Pindah ke Worker, dua frame di depan |
| Lantai putih | tepat 255 di ≥ 60% piksel lantai check-in (uji: 70%) | Hitung ulang jumlah cahaya |
| Orang kuning | 5 dari 5 orang bisa menghitung jumlahnya di `checkin` | Tepi 0,28 → 0,2 (kontras 5,9) |
| Dijeda 5 dtk | 0 frame | Cari alasan yang bocor |
| HP menengah sungguhan | median ≤ 13 ms | Tangga 3 menjadi bawaan HP |

### 9.2 Risiko

| Risiko | Tanda awal | Penangkal |
|---|---|---|
| Kedipan dither saat LOD berganti di MSAA | Rekam zoom 12 → 57 ppm | Perpendek ke 150 ms, atau ganti seketika saat kamera bergerak cepat |
| Orang menembus tali atau orang lain | Uji jarak antartitik tiap 0,1 dtk pada seed 16 | Geser samping dikunci 0 di antrean |
| Bayangan planar keluar dari tepi pelat | Orang < 1,2 m dari tepi −x atau −z | Semua jalur di denah sudah ≥ 1,1 m dari dinding belakang; sisanya tertutup dinding |
| Antrean meluap | 1 jalur keamanan: 554 orang | Aturan 2.4 |
| Peta cahaya basi setelah denah berubah | Hash `denah.json` berbeda | Pembangunan situs gagal sampai dipanggang ulang |
| Unduhan lewat batas | `cahaya-tanah` 450 KB | Turunkan ke 1536 lebar |

### 9.3 Berbeda dari PRD atau perlu disesuaikan

| Pos | Permintaan PRD | Kenyataan | Jalan keluar |
|---|---|---|---|
| `keamanan` | Bukti 131 lawan 165 orang per jam dalam 6–8 dtk | Pada 15× satu putaran hanya 2 menit: 4,4 lawan 5,5 orang per jalur. Tidak terbedakan oleh mata | Bukti utamanya X-ray yang "Menunggu". Label memuat persen waktu sibuk dari mesin, ditambah penghitung orang lewat |
| `datang` | Mobil dan bus sepanjang pagi | Pada 120× satu mobil hanya setengah detik di tepi jalan | Laju 30×; gelombang dibaca dari garis kedatangan; geser jam = larut 300 ms |
| `keamanan`, `koper` | Sakelar `+ X-ray` dan `Ban 2×` | `Kendali` tidak memuat keduanya, jadi rekamannya belum bisa dibuat | Terima usul `coba?: { xray?, ban? }` di `mesin-dan-data.md`; tanpa itu hanya angkanya yang tampil |
| `checkin` | Penumpang yang sama masuk kembali | 84 orang berjalan ulang menghabiskan ±4 dtk | Tiang antrean meluncur, orang larut ke tempat barunya pada jam yang sama |
| `koper` | Penghitung menempel dari antrean sampai kereta | Waktu di ban hanya 4 menit dari ±30 | Laju berubah-ubah, jam tampak |
| Eskalator, Keduanya | Orang turun ke lantai 1 | Bagian atasnya tertutup pelat | Portal + garis putus-putus |
| Simulator ekstrem | Semua orang terlihat | Sampai 1.242 orang di satu antrean | "+n orang" pada label |
