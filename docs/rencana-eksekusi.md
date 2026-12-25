# Rencana eksekusi `giliran.`

> Nama situs sekarang **antrelogi** (25 Des 2026); `giliran.` di dokumen ini adalah nama lama.

> Tata letak, palet, penunjuk, dan isi kartu sudah berganti sejak 25 Des 2026. Bila berbeda, yang berlaku adalah docs/rombak.md.

**Tujuan:** versi 1 yang benar-benar terbit: tur enam pos, simulator, metodologi, dan terminal 3D dua lantai yang lancar.

Isi layar: [prd.md](prd.md). Tampilan dan anggaran 3D: [desain-3d.md](desain-3d.md). Angka: [mesin-dan-data.md](mesin-dan-data.md). Aturan bersama: [kontrak.md](kontrak.md). Dokumen ini hanya mengatur **siapa mengerjakan apa, urutannya, dan cara memeriksanya**.

Pelaksana: Opus 5.6, effort low. Satu tugas = satu agen = berkas milik sendiri.

## 1. Tumpukan

| Untuk | Paket |
|---|---|
| Dasar | Vite 8, React 19.3.1, TypeScript 7, Tailwind 4, zustand 5 |
| 3D | three 0.187.0, `WebGLRenderer` langsung. R3F dan drei **tidak dipakai** di `src/adegan/`: semua benda statis atau instance, jadi pembungkus React hanya menambah berat unduhan |
| Aset | Blender tanpa jendela, dari skrip; hasil GLB disimpan. Situs dibangun tanpa Blender |
| Uji | Vitest 5, playwright-core dengan Edge terpasang, axe-core |
| Tanpa | Server, basis data, composer, SSAO, KTX2 di versi 1 |

`scripts/ukur.mjs` boleh meniru `docs/percobaan/render/ukur.mjs`; paket baru tidak ditambah tanpa izin koordinator.

## 2. Berkas dan pemilik

```text
src/mesin/      Bangun mesin        SUDAH BERJALAN   tipe.ts = kontrak
aset/blender/   Bangun aset         SUDAH BERJALAN
public/model/   Bangun aset         SUDAH BERJALAN
src/ui/ src/konten/ src/keadaan.ts  Bangun antarmuka  SUDAH BERJALAN
src/adegan/     tugas A dan B di bawah, satu berkas satu pemilik; tipe.ts SUDAH ADA (koordinator)
tests/adegan/   nama berkas sama dengan yang diuji
scripts/        tugas V
```

Berkas milik bersama (`package.json`, `vite.config.ts`, `tsconfig.json`, `src/mesin/tipe.ts`, `src/adegan/tipe.ts`) hanya diubah koordinator.

## 3. Aturan untuk semua tugas

1. Baca: `kontrak.md`, tugas ini, bagian dokumen yang disebut, dan berkas di baris "Memakai". Tidak perlu membaca sisanya.
2. Hanya sentuh berkas di baris "Berkas". Butuh perubahan di tempat lain → tulis di laporan, jangan diubah.
3. Tulis uji lebih dulu bila tugas menyebut uji. Lihat gagal, buat, lihat lulus.
4. Adegan **tidak menghitung angka hasil**. Semua yang bergerak adalah fungsi dari waktu simulasi `t` dan `Rekaman`, sehingga jam bisa digeser mundur.
5. Koordinat hanya dari `src/adegan/denah.ts`. Dilarang menulis koordinat benda langsung di berkas lain.
6. Di dalam `perbarui()` dilarang membuat objek baru (`new`, `map`, `filter`, `{}`, `[]`).
7. Teks layar bahasa Indonesia dan hanya dari `src/konten/`. Tidak ada kata ergonomi, logo, atau corak maskapai nyata.
8. API three.js diperiksa ke `node_modules/three` (0.187), bukan ingatan.
9. Selesai hanya bila `pnpm typecheck` dan uji tugas itu lulus. Laporkan keluaran yang sebenarnya, termasuk yang gagal.
10. Proyek belum memakai git. Jangan `git init` atau commit sampai pemilik mengizinkan.

## 4. Fase dan gerbang

| Fase | Yang bisa dilihat | Tugas | Gerbang |
|---|---|---|---|
| 0. Berjalan | Uji mesin lulus; tur dengan denah 2D; berkas GLB | mesin, aset, antarmuka | **G0** mesin benar |
| 1. Kerangka | Kotak abu-abu dua lantai di browser, titik orang mengalir | A1–A6 | – |
| 2. Irisan | **Jalur keamanan 3** bermutu akhir dengan rekaman mesin (`desain-3d.md` 9.1) | B2, B5, B7, V1 | **G1** mutu dan kelancaran |
| 3. Perbanyak | Seluruh terminal, check-in dan T1, koper, sekitar, apron | B1, B3, B4, B6, B8–B10 | – |
| 4. Satukan | Tur dan simulator lengkap di desktop dan HP | C1–C5 | **G2** siap terbit |
| 5. Terbit | Alamat publik | D1 | izin pemilik |

| Gerbang | Lolos bila | Bila gagal |
|---|---|---|
| **G0** | M-01 sampai M-06 lulus dengan `acuan.json` dan `temuan.json` sesudah K1 | Adegan boleh lanjut dengan rekaman yang ada; angka di layar tidak boleh terbit |
| **G1** | Seluruh tabel `desain-3d.md` 9.1. Yang utama, Radeon bawaan 1.920 × 1.080 rasio 1: satu jalur median ≤ 11 dan p95 ≤ 14 ms; 1.000 orang median ≤ 9 dan p95 ≤ 12 ms [T]. Pemilik menyetujui tampilannya dari potret | Tindakan di kolom "Gagal" tabel yang sama, ukur lagi. Fase 3 tidak menambah detail sebelum lolos |
| **G2** | Semua pos memenuhi kolom Radeon bawaan `desain-3d.md` 8.1 (median ≤ 11, p95 ≤ 14 ms, ≤ 140 draw call) [T]; semua KP PRD yang otomatis lulus; diuji di satu HP asli | Potong dari daftar bagian 8, bukan menunda yang wajib |

**K1 selesai** (kontrak, 09.52): jarak jalan dihitung, ujung antrean tunggal di tengah, paket perbaikan = jadwal + tempat baki, 28 → 4.

Fase 3 **boleh dimulai sebelum G1** memakai bentuk sederhana; yang menunggu G1 hanya detail dan teksturnya.

Anggaran gambar, orang, memori, dan unduhan: `desain-3d.md` bagian 8.1 dan 8.5. Tidak diulang di sini.

## 5. Kontrak adegan

[`src/adegan/tipe.ts`](../src/adegan/tipe.ts) sudah ditulis dan dikunci: `Bingkai`, `Bagian`, `Alat`, `PembuatBagian`, `Bahan`, `Aset`, `PropsAdegan`. Baca berkasnya, jangan salin tipenya. Pembuat bentuk prosedural ditaruh di `src/adegan/bangun/` sebagai fungsi murni `(parameter, seed, lod) → BufferGeometry`, seed 7.

Tiap bagian adalah berkas sendiri yang mengekspor satu `PembuatBagian`. `src/adegan/daftar.ts` mendaftarkannya; hanya A2 yang mengubah daftar itu, dan sejak awal ia sudah berisi semua nama dengan tiruan kosong. Karena itu semua tugas B bisa dikerjakan bersamaan.

## 6. Tugas

### Fase 1, kerangka

**A1. Denah** · tanpa menunggu
- Berkas: `src/adegan/denah.json`, `src/adegan/denah.ts`, `tests/adegan/denah.test.ts`
- Memakai: `docs/percobaan/render/denah.json` (ujung antrean tunggal di x −8,65; z 0), `desain-3d.md` bagian 2
- Menghasilkan: `denah.loket[8]`, `denah.jalurKeamanan[4]`, `denah.urutanBukaLoket` = 4, 5, 3, 6, 2, 7, 1, 8, `denah.urutanBukaJalur` = 3, 4, 2, 1, `denah.benda(id)`, `denah.jalan(id): Jalan` dengan `Jalan.panjang` dan `Jalan.titik(jarak, keluar: {x,z,arah}): void`
- Langkah: salin JSON apa adanya → bungkus bertipe → hitung panjang tiap garis sekali saat memuat
- Selesai bila: 8 loket, 4 jalur, 5 kereta koper; benda lantai 1 dan 2 di dalam x ±24, z ±14; `antre-tunggal` berakhir di (−8,65; 0); titik(0) dan titik(panjang) = ujung garis; uji gagal bila JSON berbeda dari sumbernya

**A2. Panggung** · sesudah A1
- Berkas: `src/adegan/Panggung.tsx` (ekspor bawaan, `PropsAdegan`), `daftar.ts`, `kamera.ts`, `gelung.ts`, `lod.ts`, `bagian/_kosong.ts`, dan satu tiruan untuk tiap bagian B
- Memakai: `desain-3d.md` 3.4 (LOD), 7.5 (kamera), 8.4 (kapan menggambar), 8.5 (urutan muat), 8.6 (konteks hilang)
- Langkah: satu `WebGLRenderer`, tanpa tone mapping → ukuran dan rasio piksel → gelung hanya menggambar bila ada alasan → kamera ortografik ke tujuh pos → LOD dari zoom tujuan → lantai 2 terangkat → `compileAsync` dan satu frame tersembunyi per program → konteks hilang sekali: bangun ulang pada jam yang sama; dua kali dalam 60 dtk: `onGagal('hilang')`
- Selesai bila: dijeda 5 detik = 0 frame; ganti tampilan tidak membuat `renderer` baru; `dt` dijepit 50 ms; masuk dan keluar halaman 10 kali tidak menambah `renderer.info.memory`; `kurangiGerak` memindahkan kamera seketika

**A3. Bahan, cahaya, bayangan** · sesudah A1
- Berkas: `src/adegan/bahan.ts`, `cahaya.ts`, `bayangan.ts`, `larut.ts`
- Memakai: `desain-3d.md` 4.2, 5.1–5.3, dan 3.4 (larut dither)
- Menghasilkan: `buatBahan(alat): Bahan`; `pasangCahaya(scene, renderer): void`; `bahanBayangan(): Material` (planar, `MinEquation`); `pasangLarut(bahan): Material` dengan nilai larut per instance
- Langkah: nilai matahari dan langit persis tabel 5.1 → peta cahaya (R langit, G matahari) menurut rumus 5.2, bernilai 1 selama berkasnya belum datang → lingkungan PMREM hanya untuk logam, kaca, cat, pesawat
- Selesai bila: lantai terbuka tepat 255 di ≥ 60% luasnya; dua bayangan bertumpuk tidak lebih gelap; bayangan lantai 2 tidak jatuh ke lantai 1; tiap `NamaBahan` dibuat satu kali

**A4. Pemuat aset** · sesudah A1
- Berkas: `src/adegan/aset.ts`, `tests/adegan/aset.test.ts`
- Memakai: `desain-3d.md` bagian 3.1; berkas di `public/model/`. Yang sudah jadi memakai satu berkas per benda (`xray.glb`, `baki.glb`) dan `_LOD0`; atribut `color` mungkin tidak ada, jadi beri nilai bawaan
- Selesai bila: model hilang mengembalikan `null` dan adegan tetap jalan dengan bentuk pengganti; satu berkas diunduh satu kali

**A6. Peta cahaya dan ubin** · sesudah A1, dikerjakan Bangun aset
- Berkas: `aset/blender/panggang.py`, `aset/tekstur/`, `public/tekstur/`
- Memakai: `docs/percobaan/render/panggang.py`, `desain-3d.md` 4.1 dan 5.2
- Selesai bila: `cahaya-l1`, `cahaya-l2`, `cahaya-tanah`, `ubin-lantai`, `ubin-jalan` ada dan sesuai batas unduhan 4.1; hash `denah.json` tercatat, dan build gagal bila berbeda; benda yang bisa hilang tidak ikut dipanggang

**A5. Pembaca rekaman dan posisi orang** · sesudah A1, bagian terpenting
- Berkas: `src/adegan/baca.ts`, `posisi.ts`, `tests/adegan/baca.test.ts`, `tests/adegan/posisi.test.ts`
- Memakai: `mesin-dan-data.md` bagian 4 (urutan antrean), `desain-3d.md` 7.1–7.3, `denah.ts`
- Menghasilkan: `tahapPada(r, i, t)`, `urutanAntre(r, i, t)`, `jumlahAntre(r, tempat, t)`, dan `isiPosisi(r, t, laju, keluar: PosisiOrang): number` (jumlah orang yang tampak). `PosisiOrang` berisi larik bertipe `x, y, z, arah, klip, fase, tunggu, orang`, panjang tetap 1.000, ditambah `sisa: { antrean, orang }[]`
- Langkah: susun urutan dilayani tiap antrean sekali per rekaman → posisi antre = urutan × 0,8 m di sepanjang garis denah → antara dua tahap, orang berjalan di garis denah menurut aturan lama tampil 7.3 (bergantung pada `laju`, bukan pada frame sebelumnya) → naik dan turun lantai lewat portal: larut di ujung eskalator, muncul di lubang lantai lain → antrean penuh mengikuti `desain-3d.md` 2.4 → yang tidak muat di garis tidak digambar, jumlahnya dikembalikan sebagai sisa
- Selesai bila: seed 1, 2, 16 pada 500 waktu acak: urutan sama dengan hitungan paksa; tidak ada dua orang berjarak < 0,35 m di satu antrean; tidak ada orang menembus benda denah di ujung antrean, loket, atau jalur; maju lalu mundur ke `t` yang sama memberi posisi yang sama; 1.000 posisi ≤ 2 ms di Node

### Fase 2 dan 3, bagian adegan

Semua B mengikuti `PembuatBagian`, satu berkas di `src/adegan/bagian/`, dan bisa dikerjakan bersamaan. **G1 menunggu B2, B5, B7, dan V1 lebih dulu**: jalur keamanan 3 dibuat sampai mutu akhir, baru digandakan.

| Tugas | Berkas | Isi | Selesai bila |
|---|---|---|---|
| **B1** Lantai 2 | `lantai2.ts` | `desain-3d.md` 2.1: lantai, 8 loket, ban, dinding rambu, kaca pemisah, 330 kursi, toko, gate; lampu loket dari `loketBuka` | Loket menyala sama dengan `loketBuka` pada tiap 30 menit |
| **B2** Orang (irisan) | `orang.ts`, `orangPose.ts` | `desain-3d.md` 3.2 dan 7.1: matriks tulang dari tekstur gerak, 4 tubuh × 3 LOD instanced, bayangan rata; warna tunggu hanya di badan atas | Jumlah yang tampak = `isiPosisi`; 1.000 orang + 40 petugas; saat jalan, kaki maju 1,40 m per siklus; ganti LOD 250 ms tanpa kedip |
| **B3** Pembatas antrean | `pembatas.ts` | Tiang dan pita; bentuk `satu` atau `banyak` menurut `rekaman.kendali.antrean` | Pita mengikuti garis denah yang sama dengan orang; pergantian 500 ms, langsung bila `kurangiGerak` |
| **B4** Label | `label.ts` | Label HTML "Antre {n} menit" dan "+{n} orang", pin pos | Paling banyak 6 label; tidak saling menutupi pada 360 px; bisa ditekan dan difokus |
| **B5** Lantai 1 keamanan (irisan) | `keamanan.ts` | `desain-3d.md` 2.2: 4 jalur, tempat baki 1–4, X-ray, gerbang badan, bangku; jalur tutup redup; baki bergerak dari `baki`, `pindai`, `ambil` | Baki tampak = orang pada tahap `baki` atau `ambil`; jalur melebihi `kendali.jalur` redup |
| **B6** Koper | `koper.ts` | Tabung koper, X-ray koper, ban, 5 cabang, 5 kereta; waktu dipetakan ke bagian lintasan; koper instanced dari `waktuKoper`; satu koper kuning yang diikuti | Jumlah koper di ban = hitungan dari `waktuKoper` pada 100 waktu acak |
| **B7** Eskalator dan kulit gedung (irisan: dinding belakang, eskalator naik) | `gedung.ts`, `../bangun/terminal.ts` | `desain-3d.md` 6.5 dan 5.4: pelat, dinding, kaca, rusuk atap potongan, eskalator, tabung koper | Atap tidak menutupi satu orang pun pada elevasi 30°; anak tangga bergerak searah orang |
| **B8** Jalan layang dan kendaraan | `jalan.ts`, `kendaraan.ts`, `../bangun/jalan.ts` | `desain-3d.md` 2.3, 6.2, 7.4: mobil dan bus yang menurunkan penumpang, disusun dari `waktu.tiba` (aturan di `mesin-dan-data.md` bagian 7); lalu lintas hiasan di jalan bawah | Jumlah orang di kendaraan = `rekaman.jumlah`; tidak ada mobil tumpang tindih |
| **B9** Sekitar | `sekitar.ts`, `../bangun/tanah.ts`, `../bangun/pohon.ts`, `../bangun/gedung.ts` | `desain-3d.md` 6.1, 6.3, 6.4: tanah simplex bertopeng dan tepi maket, 130 pohon Poisson, 7 gedung, menara, parkir; 3 LOD | Seed 7 dua kali = hash geometri sama; tepat 130 pohon, tidak ada di jalan, gedung, atau depan terminal; tinggi tanah ≤ 0,9 m; kejenuhan warna gedung ≤ 15% |
| **B10** Apron | `apron.ts` | Dua pesawat, dua garbarata yang berbelok, kereta koper keluar | Pesawat mundur 25 m sambil larut setelah pintu tutup (7.4); garbarata tidak menembus pesawat; tidak menarik perhatian lebih dari terminal |

**V1. Alat ukur** · sesudah A2, bersamaan dengan B
- Berkas: `scripts/ukur.mjs`, `scripts/potret.mjs`
- Langkah: tiru `docs/percobaan/render/ukur.mjs`; Edge tanpa jendela, pilih Radeon atau RTX, **periksa nama GPU** sebelum mencatat; ukur median, p95, panggilan gambar, dan segitiga tiap pos pada t = 05.30 dan 08.30; potret tiap pos pada 1.920 × 1.080 dan 390 × 844
- Selesai bila: `node scripts/ukur.mjs --gpu amd` menulis hasil ke layar dan keluar dengan galat bila melewati anggaran `desain-3d.md`

→ **G1.** Koordinator menunjukkan potret kepada pemilik.

### Fase 4, satukan

| Tugas | Berkas | Isi | Selesai bila |
|---|---|---|---|
| **C1** Sambungan | `src/ui/PanggungMalas.tsx`, disepakati dengan Bangun antarmuka | `import()` Panggung setelah layar pertama tampil; `onSiap` menukar denah 2D; `onGagal` mengembalikannya | KP-02 dan KP-14; tahap 1 ≤ 130 KB, Three.js + adegan ≤ 230 KB terkompresi (`desain-3d.md` 8.5) [T] |
| **C2** Klip pos | `src/adegan/klip.ts` | Untuk tiap pos: jam mulai, jam selesai, laju, titik kamera, orang atau koper yang diikuti | Laju menurut `desain-3d.md` 7.3; tiap klip 6–8 detik; pada T1 pasangan yang saling mendahului benar menurut rekaman, dicari dengan kode, bukan ditulis tangan |
| **C3** Mutu otomatis | `src/adegan/mutu.ts` | Tangga 0–6 `desain-3d.md` 8.3: kalibrasi 8 frame, lalu hanya turun. `Mutu` tinggi = tangga 0–1, sedang = 2–3, rendah = 4–5 | Median > 14 ms selama 2 dtk menurunkan satu tangga; naik hanya bila ukuran layar berubah; tidak ada shader baru yang dikompilasi; angka tidak berubah |
| **C4** HP | `src/adegan/sentuh.ts` | `desain-3d.md` 8.6 dan kolom HP 8.1: satu jari menggulir halaman, dua jari menggerakkan adegan; tampilan awal Lantai 2; tanpa LOD0; berhenti saat tab tersembunyi | Halaman selalu bisa digulir pada 360 px; ≤ 90 draw call, ≤ 350 rb segitiga, ≤ 500 orang, ≤ 64 MB |
| **C5** Uji menyeluruh | `scripts/uji-browser.mjs` | Semua KP otomatis, axe, 360 / 390 / 768 / 1.366 / 1.920 px, tanpa WebGL, gerak dikurangi, tautan rusak | Semua lulus; daftar yang tidak bisa diuji otomatis ditulis |

→ **G2.**

### Fase 5, terbit

**D1.** Situs statis dari `dist/`. Menunggu pemilik: nama, domain, tempat hosting, isi "Tentang pembuat", izin git. Selesai bila halaman publik lolos C5 lagi.

## 7. Urutan paralel

```text
mesin ─────── G0 ──────────────────────────────┐
antarmuka ─────────────────────────── C1 ──────┤
A1 ─┬─ A2 A3 A4 A5 A6 ─┬─ B2 B5 B7 V1 ── G1 ───┼─ C2 C3 C4 ─ C5 ─ G2 ─ D1
    └──────────────────┴─ B1 B3 B4 B6 B8 B9 B10┘
```

- Gelombang 1: **A1** sendirian (pendek).
- Gelombang 2: **A2–A6** bersamaan. Tugas B boleh ikut mulai begitu A1 selesai, karena tiruan di `daftar.ts` tidak dibutuhkan untuk menulis bagian.
- Gelombang 3: **B1–B10 dan V1**, sampai 11 agen. Bila tempat terbatas, urutannya B2, B5, B7, V1, B1, B3, B8, B6, B9, B4, B10.
- Gelombang 4: C1–C4, lalu C5.

**Hanya satu proses pengukuran GPU pada satu waktu.** Agen lain yang sedang merender membuat hasil ukur tidak sah.

## 8. Yang tidak masuk versi 1

Potong dari atas bila G2 terancam: kendaraan apron → toko dan isinya → koper kuning yang diikuti → lalu lintas hiasan → pohon LOD dekat.
Tidak boleh dipotong: pertanyaan satu lawan banyak antrean, dua lantai, denah 2D, metodologi, gedung-jalan-pohon di sekitar.

Fase lanjutan: jalur prioritas (bersama jadwal baru 28 → 4 tanpa alat baru, sudah ada di prototipe), kontrol koper di simulator, malam dan hujan, bahasa Inggris, KTX2, suara.

## 9. Perintah

```text
pnpm typecheck          tipe
pnpm test               semua uji; satu berkas: pnpm vitest run tests/adegan/posisi.test.ts
pnpm dev                http://localhost:5290
pnpm build              harus tanpa galat
node scripts/ukur.mjs --gpu amd     anggaran frame
node scripts/potret.mjs             tangkapan layar tiap pos
node scripts/uji-browser.mjs        KP otomatis
```

Contoh perintah untuk satu agen: "Kerjakan tugas **B3** di `D:\app\project\3d\docs\rencana-eksekusi.md`. Baca bagian 3, 5, baris B3, dan `src/adegan/tipe.ts`. Berhenti setelah 'Selesai bila' terpenuhi dan laporkan keluaran ujinya."
