# Mesin dan data `giliran.`

> Nama situs sekarang **antrelogi** (25 Des 2026); `giliran.` di dokumen ini adalah nama lama.

> Tata letak, palet, penunjuk, dan isi kartu sudah berganti sejak 25 Des 2026. Bila berbeda, yang berlaku adalah docs/rombak-2.md, lalu docs/rombak.md.

Tunduk pada [kontrak.md](kontrak.md). Berwenang atas: model, parameter, tipe data, rumus KPI, dan angka temuan. Teks layar ada di [prd.md](prd.md), tampilan di [desain-3d.md](desain-3d.md), tugas di [rencana-eksekusi.md](rencana-eksekusi.md).

Penanda: [S] bersumber, [A] asumsi desain, [U] terukur di prototipe, [T] target belum diukur, [K] dihitung.


## 0. Perubahan 27 Desember 2026: check-in bisa tutup
Sejak tanggal ini tiap penerbangan menutup check-in **30 menit** sebelum terbang (`tutupCheckin`, [S] aturan Lion Air 2021, Bisnis.com). Yang baru dipanggil sesudahnya ditolak dalam **20 detik** (`tTolak`, [A]), tidak ke keamanan, dan kopernya tidak masuk. **Terlambat** = ditolak di loket (kecuali yang masuk antrean sesudah tutup) + tiba di gate sesudah pintunya tutup.

**Angka hasil di bagian 4 sampai 6 di bawah berasal dari sebelum aturan ini** dan disimpan sebagai catatan. Angka yang berlaku: `docs/temuan.json` dan tabel ini (40 pagi [U]). Pagi contoh kini seed 31.

| | Awal | Jadwal baru | + tempat baki |
|---|---|---|---|
| Terlambat (terkecil–terbesar) | 44 (19–67) | 14 (4–25) | 10 (1–23) |
| Tunggu check-in, menit | 13,2 | 6,8 | 6,8 |
| Tunggu keamanan, menit | 2,7 | 6,4 | 0,5 |
| Jam menunggu semua orang | 201 | 206 | 86 |
| Pemilik antre sampai koper dimuat, menit | 19,2 | 13,4 | |

- Jadwal baru **5 8 5 7 8 3**, dicari menurut yang terlambat, bukan tunggu terpendek (yang terpendek memberi 20 terlambat).
- Jadwal saja **tidak** menurunkan jam menunggu semua orang; tempat bakinya yang menurunkan.
- 7 loket rata (42 jam): 13 terlambat, setara jadwal baru. Beda −0,8 [−1,9; 0,3]. 4, 5, 8 loket: 222, 119, 7.
- Selisih awal − jadwal 30,1 [27,5; 32,7], 40 dari 40 pagi. Pagi yang beragam (200 pagi): 53 / 25 / 20.
- Tempat baki dengan petugas dari loket: 56 (satu untuk dua jalur), 183 (satu per jalur).
- Satu antrean: 13,7 menit dan 48 terlambat. Asal pilih baris: 16,0 menit dan 70 terlambat.
- Koper tertinggal kini hampir nol, karena yang terlalu mepet ditolak lebih dulu.
- Tiba 60 menit atau lebih sebelum terbang: paling banyak 1,2 dari 100 orang berkoper terlambat; tiba 45–60 menit: 34.

## 1. Ringkasan

- Simulasi kejadian diskret: satu pagi, 04.00–10.00, 8 penerbangan, 1.224 penumpang, orang demi orang.
- Prototipenya sudah jalan dan **lulus uji teori** (bagian 6). Mesin aplikasi (`src/mesin/`) adalah salinan TypeScript-nya dan memberi angka yang sama persis (`docs/percobaan/mesin/acuan.json`).
- Satu pagi dihitung ±6–10 ms di Node [U]. Tidak perlu server.
- Angka besar di layar = rata-rata 40 pagi (seed 1–40). Adegan 3D = satu pagi contoh (seed 31).

## 2. Model tiap tahap

Waktu `t` dalam detik sejak 04.00.

| Tahap (kontrak) | Aturan | Kejadian pencatat |
|---|---|---|
| `tiba` | Turun di jalan layang. Orang yang seharusnya datang sebelum 04.00 (1,6% [U]) menunggu pintu dibuka | `tiba` |
| `antre-checkin` | Hanya yang berkoper, 25 dtk setelah tiba. `satu`: FIFO bersama. `banyak`: pilih loket dengan orang paling sedikit (termasuk yang dilayani), seri = nomor terkecil, tidak pindah | `antreCI` |
| `checkin` | Berjalan ke loket + lama layanan orang itu. Jalan: `banyak` 5 dtk; `satu` 5–13 dtk menurut denah | `mulaiCI` |
| `turun` | Jalan 40 dtk, lalu eskalator: satu orang tiap 0,6 dtk, 45 dtk sampai antrean keamanan. Yang tanpa koper langsung ke sini | `selesaiCI` |
| `antre-keamanan` | Satu FIFO untuk semua jalur yang buka | `antreK` |
| `baki` | Menempati satu tempat baki. Tidak bisa pergi bila ban di depan X-ray penuh (macet balik) | `mulaiK` |
| `pindai` | Baki lewat X-ray satu per satu; orangnya lewat gerbang pindai. Keduanya berjalan bersamaan | `mulaiPindai` |
| `ambil` | Dimulai bila orang dan semua bakinya sudah lewat. X-ray berhenti bila ban keluaran penuh | `mulaiAmbil` |
| `naik` | 10 dtk ke eskalator, 60 dtk naik, 40 dtk ke gate | `selesaiK` |
| `tunggu` | Di ruang tunggu sampai dipanggil | `gerbang` |
| `naik-pesawat` | Hanya tampilan: `max(gerbang, berangkat − 25 mnt + (urutan mod 60) × 15 dtk)`. Yang terlambat tidak naik | dihitung |

| Tahap koper | Aturan |
|---|---|
| `serah` | Saat check-in selesai |
| `turun-konveyor` | Ban 40 m |
| `pindai-koper` | Satu mesin, 9 dtk per koper; 8% diperiksa tangan 120 dtk oleh satu petugas |
| `sortir` | Ban 60 m ke petak penerbangannya, lalu dimuat: 2 pemuat, 15 dtk per koper |
| `kereta` | Berangkat bila berisi 35, atau pada 20 menit sebelum terbang. Koper yang datang sesudahnya **tertinggal** |

**Loket tutup:** orang yang sedang dilayani diselesaikan, antreannya pindah ke loket lain menurut urutan. **Simulasi berjalan sampai semua orang selesai**, jadi tidak pernah ada yang "masih mengantre saat simulasi berakhir"; jumlah loket jam terakhir berlaku terus sesudah 10.00.

## 3. Parameter

| Parameter | Nilai | Dasar |
|---|---|---|
| `terbang` | 135, 150, 180, 195, 300, 315, 345, 360 menit = 06.15, 06.30, 07.00, 07.15, 09.00, 09.15, 09.45, 10.00 | [A] dua gelombang; 2 gate bergantian, jeda ≥ 45 menit per gate |
| `kursi`, `isi` | 180, 0,85 → 153 orang per pesawat | [A] |
| `datangRata`, `datangSd` | 90, 30 menit sebelum terbang; miring kanan, dijepit 20–230 | Bentuk [S1]: rata-rata 64, simpangan 30, kemiringan 3 **di pos keamanan**. Rata-rata 90 di pintu terminal [A] |
| `porsiKoper` | 0,55 | [A] |
| `checkin` | rata-rata 161, simpangan 51,5, batas 58–275 dtk | [S2] 161,48; 51,50; tercepat 58, terlama 275 dtk, diukur pada 120 penumpang domestik di Bali (dicek di PDF-nya, 26 Des 2026); batas aturan 150 dtk |
| `gantiOrang` | `banyak`: 5 dtk. `satu`, menurut urutan buka loket 4, 5, 3, 6, 2, 7, 1, 8: 7,2; 5,2; 9,1; 6,4; 11,0; 8,3; 12,9; 10,2 dtk | [K] jalan siku di denah ÷ 1,3 m/dtk + 2,7 dtk orang sebelumnya menyingkir [A]. Ujung antrean tunggal di x −18,9; z −6,4, orang dilayani di z −9,2. Dengan rumus yang sama `banyak` = 4,85 dtk, dipakai 5. `tests/mesin/jarak-denah.test.ts` menghitungnya langsung dari `denah.json` |
| `jalur`, `baki`, `xray`, `ambil` | 2 jalur buka; per jalur 2, 1, 4 | [A], dicocokkan dengan aliran 115–139 orang/jam/jalur [S3]; mesin memberi 131 [U] |
| `tLepas` | 50 dtk + 4 dtk maju | [A]; [S3] mencatat 69 dtk untuk satu kelompok penumpang |
| `nBaki` | 1–3, rata-rata 2 | [A]; [S3] 1,4–2,3 menurut kelompok |
| `tBaki`, `tPindai`, `porsiRaba`, `tRaba`, `tAmbil` | 7 dtk per baki, 9, 10%, 25, 60 dtk | [A]; [S3] pemeriksaan badan 12–35 dtk |
| `penyangga`, `keluaran` | 4 baki, 8 baki | [A] |
| `eskalatorJeda` | 0,6 dtk = 6.000 orang/jam | [S4] EN 115-1, lebar 1 m, 0,5 m/dtk |
| `tMesin` | 9 dtk = 400 koper/jam | [A], mengikuti [S5] yang menulis angkanya karangan untuk mengajar |
| `keretaTerakhir` | 20 menit | [A], mengikuti [S5] (penutupan pemuatan) |
| `lajuBan`, panjang ban, `tPeriksa`, `tMuat`, `isiKereta` | 0,5 m/dtk; 40 + 60 m; 120; 15 dtk; 35 | [A] |
| `tutupGerbang` | 10 menit | [A] |

| Kode | Sumber (dibuka 25 Desember 2026) |
|---|---|
| S1 | [arXiv 2505.05717](https://arxiv.org/pdf/2505.05717), mengutip ACRP |
| S2 | [Jurnal STTKD, vol. 7 no. 1](https://jurnal.sttkd.ac.id/index.php/jgh/article/view/1529), mengutip PM 30/2021 |
| S3 | [Janssen dkk., Aerospace 2020, 7(6), 69](https://www.mdpi.com/2226-4310/7/6/69), bandara Rotterdam |
| S4 | [KONE Planning Guide, tabel 4.1](https://www.kone.co.uk/Images/Escalator%20planning%20guide%20GBIR_tcm45-86614.pdf) |
| S5 | [PolyU, Baggage](https://www.polyu.edu.hk/aae/AAEVirtualLab/modules/terminal-operations/baggage.html), modul pengajaran; semua lajunya "invented teaching values", jadi bukan sumber data |
| S6 | [IATA, Passenger Security](https://www.iata.org/contentassets/f1f37cce60d14381b8b24ae8ba79e91a/passenger-security-statement.pdf): tunggu keamanan optimum 5–10 menit (ADRM edisi 12) |

**Tidak ditemukan sumber terbuka** untuk standar tunggu check-in IATA, waktu X-ray per baki, dan waktu koper dari loket ke kereta. Semuanya ditulis sebagai asumsi.

### 3.1 Pembangkit berseed

`acak(seed)` = Mulberry32. Semua sifat orang diundi **sekali di awal**, dengan urutan tetap di `penumpang()`: waktu datang, berkoper, lama check-in, lama melepas barang, jumlah baki, lama X-ray, diraba, lama mengambil, `u`, koper diperiksa. Akibatnya dua rancangan selalu dibandingkan dengan orang yang sama. Urutan undian tidak boleh diubah.

Mesin hanya memakai `+ − × ÷`, `Math.imul`, `floor`, `round`, `min`, `max`, `abs`, `sqrt`. Dilarang: `Math.random`, `Date`, `sin`, `cos`, `exp`, `log`, `pow`. Tujuannya hasil sama di semua browser; baru diuji di V8 (Node dan Edge).

### 3.2 Jadwal loket siap pakai

Loket buka per jam: 04, 05, 06, 07, 08, 09. Tiap baris punya jam petugas yang sama untuk kedua jadwal. Disusun dengan pencarian lokal pada pagi latihan (seed 101–106), lalu diuji pada seed 1–40 (`tambahan2.txt`) [U].

| Loket rata-rata | Jam petugas | Rata | Mengikuti gelombang | Tunggu rata-rata, menit | Terlambat ke gate |
|---|---|---|---|---|---|
| 4 | 24 | 4 terus | 3 8 5 2 3 3 | 76,9 → 59,1 | 362 → 232 |
| 5 | 30 | 5 terus | 3 8 5 6 6 2 | 35,9 → 21,2 | 174 → 80 |
| **6** | **36** | **6 terus** | **6 8 4 8 8 2** | **15,1 → 5,8** | **28 → 12** |
| 7 | 42 | 7 terus | 8 8 7 8 8 3 | 7,8 → 3,7 | 12 → 9 |
| 8 | 48 | 8 terus | sama dengan rata | 3,5 | 9 |

Jadwal ini baik, tetapi tidak dijamin yang terbaik. Jangan memakai kata "optimal".

## 4. Tipe dan kontrak

Kontrak tipe = [`src/mesin/tipe.ts`](../src/mesin/tipe.ts) (`Kendali`, `Hasil`, `Rekaman`, `Permintaan`, `Jawaban`, `KlienMesin`). Dokumen ini hanya menjelaskan cara mengisinya.

| `Kendali` | Parameter prototipe |
|---|---|
| `penumpangPersen` | `kursi = 180 × persen ÷ 100` |
| `antrean` | `antre` |
| `loket`, `jadwal` | `meja`: tabel 3.2, tiap jam diulang dua kali |
| `jalur`, `baki` | sama |

| `Rekaman.waktu` | Isi dari prototipe |
|---|---|
| `tiba`, `antre-checkin`, `checkin` | `tiba`, `antreCI`, `mulaiCI` |
| `turun` | `selesaiCI`; tanpa koper: `tiba + 25` |
| `antre-keamanan`, `baki` | `antreK`, `mulaiK` |
| `pindai`, `ambil` | Dua pencatat baru: saat meninggalkan tempat baki, dan saat mulai mengambil. Tidak mengubah hasil |
| `naik`, `tunggu` | `selesaiK`, `gerbang` |
| `naik-pesawat` | Rumus bagian 2; terlambat = NaN |

`waktuKoper` berisi NaN untuk yang tanpa koper, dan `kereta` = saat keretanya **berangkat** (NaN = tertinggal). `masihMengantre` selalu 0, karena simulasi berjalan sampai habis. `grafik` = rata-rata seluruh variasi.

**Urutan di antrean** dihitung dari `Rekaman`, tanpa catatan tambahan. Urutan orang pada waktu `t` = jumlah orang lain yang sedang mengantre di tempat yang sama dan **dilayani lebih dulu**:

- `satu`: semua dengan `antre-checkin ≤ t < checkin`. `banyak`: sama, hanya yang `loket`-nya sama. Keamanan: `antre-keamanan ≤ t < baki`.
- Orang yang pindah karena loket tutup digambar sejak awal di loket yang akhirnya melayaninya.

`src/adegan/baca.ts` memegang rumus ini: `tahapPada(r, i, t)`, `urutanAntre(r, i, t)`, `jumlahAntre(r, tempat, t)`.

Sakelar tur `+ X-ray` dan `Ban 2×` memakai `Coba`: `xray: 2` = dua X-ray per jalur, `ban: 2` = `lajuBan` 1 m/dtk. `Rekaman.loket` = indeks di denah (0–7 untuk loket 1–8), bukan urutan buka; jadi loket yang buka = `loketBuka[blok]` nomor pertama dari urutan 4, 5, 3, 6, 2, 7, 1, 8.

**KPI**

| KPI | Rumus |
|---|---|
| Tunggu check-in | Rata-rata `mulaiCI − antreCI` semua yang berkoper |
| P95 | Nilai ke `floor(0,95 n)` setelah diurutkan |
| Disalip | Porsi orang yang dilayani **setelah** sedikitnya satu orang yang datang belakangan |
| Tunggu keamanan | Rata-rata `mulaiK − antreK` semua penumpang |
| Terlambat | `gerbang > berangkat − 10 mnt`, kecuali yang tanpa antrean pun terlambat (paling banyak 1 orang sepagi [U]; dihitung dengan jalan ke loket 5 dtk untuk kedua bentuk antrean) |
| Koper tertinggal | Tiba di petak sesudah kereta terakhir |
| Hampir sama | Aturan PRD 4.1, dihitung dari pasangan seed yang sama |

### 4.1 Kendali simulator dan `Hasil.pos` (putaran 5)

| `Kendali` baru | Arti |
|---|---|
| `jadwal: 'sendiri'` + `loketJam` | 6 bilangan bulat 1–8, tiap jam menjadi dua blok 30 menit; `loket` diabaikan. Isian terakhir berlaku terus sesudah 10.00 |
| `xray`, `ban` | 1 atau 2, arti sama dengan `Coba`. `Coba` menang bila diisi. `Rekaman.coba` berisi yang berlaku, dari mana pun asalnya |
| `datangAwal` | −15, 0, 15, 30 menit: ditambahkan ke `datangRata`, sama dengan cara T6. Batas 20–230 menit sebelum terbang tetap, jadi orang di batas bergeser kurang dari itu. Undian tidak berubah |

Nilai lain ditolak dengan `RangeError`.

`Hasil.pos`, rata-rata semua pagi:

| Isian | Rumus |
|---|---|
| `datang` | **Orang** yang tiba di pintu dalam tiap 30 menit (bukan per jam); jumlah 12 isian = penumpang |
| `checkin.sanggup` | Per blok, orang per jam: loket buka × 3600 ÷ (161 + ganti orang). `banyak` 5 dtk; `satu` rata-rata `JARAK_ANTREAN_TUNGGAL` loket yang buka. 6 loket = 130 |
| `checkin.terpakai` | Detik loket melayani (termasuk ganti orang) selama jam bukanya ÷ (jam petugas × 3600) |
| `checkin.tungguMaks` | Tunggu terlama tiap pagi, dirata-rata |
| `keamanan.aliran` | Orang per jam bila antreannya tidak pernah habis, semua jalur: `jalur` × `ALIRAN_JENUH`. Tabel di bawah |
| `keamanan.tiba` | **Orang** yang tiba di antrean keamanan tiap 30 menit sampai 10.00. Arus ini, bukan arus di pintu, yang dibandingkan dengan `aliran` |
| `keamanan.sanggup` | Tiap langkah bila bekerja sendirian. Orang per jam, semua jalur: `baki` = tempat × 3600 ÷ 54; `xray` = mesin × 3600 ÷ (7 × 2 baki); `ambil` = 4 × 3600 ÷ 60. Sama dengan `kapasitasJalur` di `src/ui/grafik/hitung.ts` |
| `keamanan.lewat` | Orang yang selesai mengambil barang dalam 60 menit tersibuk (dua blok berurutan, sebelum 10.00). Karena diambil yang terbesar, bisa sampai ±6% di atas `aliran` pada jalur yang selalu penuh |
| `keamanan.tungguP95` | P95 tiap pagi, dirata-rata |
| `koper` | `menunggu` = tunggu check-in pemiliknya (= `tungguCheckin`); `dikerjakan` = dari pemiliknya dipanggil ke loket sampai koper dimuat ke kereta, termasuk ban dan antre mesin; `keKereta` = dari selesai di loket sampai dimuat, sama dengan `sampaiKeKereta` di T4; `jumlah` = semua koper |
| `gate` | Per penerbangan; jumlah `terlambat` = `Hasil.terlambat` |
| `sebabTerlambat` | Rata-rata per **orang** terlambat dari semua pagi, bukan rata-rata tiap pagi. Yang tanpa koper menyumbang 0 pada `checkin` |

Pemeriksaan badan (313 orang per jam per jalur) berjalan bersamaan dengan X-ray dan selalu lebih longgar daripada mengambil barang (240), jadi tidak pernah tersempit. Kesanggupan ini batas atas dari rata-rata masukan: karena langkahnya saling menahan, yang lewat lebih sedikit. Kalimat di simulator memakai aliran jenuh, orang per jam per jalur [U] (`node scripts/aliran-jenuh.mjs`, cara T3, 20 ulangan):

| Tempat baki | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| 1 X-ray | 66 | 131 | 165 | 169 |
| 2 X-ray | 66 | 132 | 176 | 184 |

Alat yang menambah kurang dari 3% disebut "hampir tidak menambahnya". Jadi X-ray kedua memang tidak menambah pada 2 tempat baki, tetapi menambah 7–9% pada 3 atau 4.

`Hasil.jamLembur` = jam semua loket melayani sesudah 10.00, rata-rata semua pagi, 0 bila di bawah 0,5; di luar `jamPetugas`. 4 loket rata: 24 jam + 7,2 jam lembur.

**Titik utama** (`titikUtama` di `src/konten/papan.ts`): `sebabTerlambat` yang lebih besar; bila tidak ada yang terlambat atau keduanya hampir sama, tunggu rata-rata semua orang. Kalimat sebab, tanda "Paling tersendat", dan saran Ruang tunggu memakai penentu yang sama.

`src/mesin/turunan.ts` berisi hitungan ringan untuk utas utama: `loketTiapBlok`, `jamPetugasKendali`, `kebutuhanLoket` (orang berkoper per **jam**, dibulatkan ke atas, memakai 166 dtk per orang).

## 5. Temuan

Angka lengkap: [temuan.json](temuan.json). Semuanya [U] dari prototipe, rata-rata 40 pagi.

| id | Dugaan awal | Putusan |
|---|---|---|
| T1 | Satu antrean lebih cepat | **Tidak terbukti.** Hampir sama: satu 15,8, banyak 15,1 menit; satu antrean sedikit lebih lama di 40 dari 40 pagi. Yang terbukti: lebih adil. Didahului orang belakangan: 58% → 0% |
| T2 | Jadwal mengikuti gelombang lebih cepat | **Terbukti, 40 dari 40 pagi.** 15,1 → 5,8 menit. Mengalahkan tambahan satu loket (7,8). Antrean lalu pindah ke keamanan: 2,7 → 6,8 menit |
| T3 | Tempat baki, bukan X-ray | **Terbukti, bersyarat.** 131 → 165 orang/jam; X-ray tambahan 132 |
| T4 | Ada mesin koper yang macet | **Tidak terbukti.** Loket ke kereta 4 menit, 3,3 di antaranya di atas ban. Koper tertinggal karena check-in: 56 → 13 dengan jadwal baru |
| T5 | Perbaikan mengurangi yang terlambat | **Terbukti, 40 dari 40 pagi.** Klaim utama: **28 → 12**, jadwal saja, jam petugas sama. Langkah lanjutan: 4 bila tempat baki tidak butuh petugas baru, 66 bila petugasnya diambil dari loket |
| T6 | Hasilnya tahan bila asumsi meleset | **Arahnya tahan, besarnya tidak.** Lihat 5.1 |
| – | Eskalator membatasi aliran | **Tidak terbukti.** Tunggu paling lama 9 dtk (kondisi awal, 40 pagi). Baru terasa bila kapasitasnya turun di bawah ±750 orang/jam, dan itu pun tidak menambah yang terlambat |

### 5.1 Kepekaan

**T6, tampil di situs.** Rancangan dan jadwal tetap, tidak disusun ulang; hanya asumsinya yang meleset. Terlambat ke gate, 40 pagi [U]:

| Asumsi | Awal | Jadwal | Jadwal + baki | Pagi yang membaik: jadwal, + baki |
|---|---|---|---|---|
| Layanan check-in 10% lebih cepat | 14 | 8 | 0,4 | 37, 40 |
| **Bawaan** | **28** | **12** | **4** | **40, 40** |
| Layanan 10% lebih lama | 82 | 41 | 32 | 40, 40 |
| Datang 10 menit lebih mepet | 76 | 59 | 36 | 39, 40 |
| Datang 10 menit lebih awal | 8 | 3 | 0,2 | 39, 40 |

Layanan = semua lama check-in, termasuk batas 58 dan 275 dtk, dikali 0,9 atau 1,1. Di `temuan.json` angkanya dibulatkan, jadi 0,4 dan 0,2 tertulis 0 (paling banyak 2 orang).

**Uji lebih luas**, jadwal disusun ulang untuk tiap asumsi, 15 pagi:

12 variasi asumsi: porsi koper 45–65%, layanan 120–180 dtk, datang 75–110 menit, sebaran lebih lebar, jadwal terbang merata, melepas barang 40 dtk, X-ray 12–15 dtk (`kepekaan-1.json`, `kepekaan-2.json`).

- T2 dan T5 arahnya sama di semua variasi.
- T1: satu antrean sedikit lebih lama di semua variasi. Dengan denah baru masih "hampir sama" menurut aturan PRD di 12 dari 12; paling jauh pada jadwal terbang merata (20,3 lawan 18,6 menit, 9%).
- T3 **terbalik** bila X-ray butuh ≥ 13 dtk per baki.
- **Besarnya** berubah banyak. Dengan porsi koper 65%, yang terlambat 190 → 82, bukan 28 → 4. Jadi yang boleh diklaim adalah arahnya; besarnya hanya untuk terminal ini.

| Beban | Awal: tunggu check-in, terlambat | Paket perbaikan |
|---|---|---|
| 85% | 7,2 mnt; 3 orang | 1,6 mnt; 0 orang |
| 100% | 15,2; 28 | 5,7; 4 |
| 115% | 29,0; 173 | 17,2; 71 |
| 130% (`Musim mudik`) | 48,7; 404 | 42,8; 239 |

Kondisi awal ada di tepi kapasitas (loket sibuk 85%), jadi tambahan penumpang kecil berakibat besar. Tabel ini 20 pagi (`tambahan2.txt`).

Preset `Tambah satu petugas` (loket 7, rata, 42 jam), 40 pagi: tunggu check-in 15,1 → 7,8 menit, antre keamanan 2,7 → 5,4 menit, terlambat 28 → 12. Yang terlambat sama dengan jadwal gelombang 36 jam, tetapi butuh 6 jam petugas lebih banyak dan tunggu check-in-nya lebih lama (7,8 lawan 5,8).

### 5.2 Syarat yang wajib ditulis di Metodologi

1. **Jarak ke loket.** Satu antrean sedikit lebih lama karena orang berjalan lebih jauh. Pada 15 dtk ke setiap loket: 18,9 menit.
2. **Orang memilih antrean terpendek.** Bila asal pilih, tunggunya 21,1 menit dan yang terlambat 74, bukan 28.
3. **Petugas tempat baki.** Tempat baki ketiga dianggap **tidak butuh petugas baru**. "Jam petugas sama" pada T5 bergantung pada ini:

| Bila tempat baki tambahan butuh petugas | Terlambat |
|---|---|
| Tidak butuh (dipakai di situs), total 36 jam | 4 |
| Satu petugas untuk 2 jalur, diambil dari loket (30 + 6 jam) | **66, lebih buruk daripada awal** |
| Satu petugas per jalur, diambil dari loket (24 + 12 jam) | **220** |
| Jamnya ditambahkan, bukan diambil: 42 jam | 4; kondisi awal dengan 42 jam: 12 |
| Jamnya ditambahkan: 48 jam | 4; kondisi awal dengan 48 jam: 9 |

Yang aman dari asumsi ini adalah **jadwal saja: 28 → 12**, dengan 36 jam yang benar-benar sama. Paketnya tetap menang bila kedua sisi diberi tambahan jam yang sama.

### 5.3 Pagi contoh: seed 16

Dari seed 1–40 dipilih yang jumlah selisih relatifnya paling kecil terhadap rata-rata, pada empat angka (tunggu check-in, tunggu keamanan, terlambat, koper tertinggal) dan tiga kondisi (awal, jadwal, paket). Pilihan dilakukan skrip, bukan karena tampak bagus.

| | Awal | Jadwal saja | Paket |
|---|---|---|---|
| Terlambat, seed 16 | 32 | 11 | 4 |
| Terlambat, rata-rata 40 pagi | 28 | 12 | 4 |
| Tunggu check-in, seed 16 / rata-rata | 16,0 / 15,1 | 6,5 / 5,8 | 6,5 / 5,8 |

Karena itu hitungan orang di adegan (32 → 4) boleh berbeda dari angka besar (28 → 4), dan layar menjelaskannya (PRD 4.1).

### 5.4 Mengapa satu antrean tidak masuk paket perbaikan

Semula mesin memakai 5 dtk untuk kedua bentuk antrean, dan paketnya memberi 28 → 3. Di denah, orang di antrean tunggal berjalan lebih jauh. 40 pagi [U]:

| Antrean tunggal | Jalan ke loket | Tunggu (banyak: 15,1) | Terlambat, sendirian (awal: 28) | Bersama jadwal + baki |
|---|---|---|---|---|
| Asumsi lama | 5 dtk | 14,8 | 26 | 3 |
| Ujung antrean di sudut, z 11 | 9–24 dtk | 18,4 | 48 | 16 |
| Ujung antrean di tengah, denah sampai 25 Des 2026 pagi | 6–13 dtk | 16,0 | 32 | 6 |
| **Ujung antrean di x −18,9; z −6,4 (denah sekarang, dipakai)** | 5–13 dtk | 15,8 | 31 | 5 |
| Tetap banyak antrean (**paket**) | 5 dtk | – | – | **4** (0–16) |

Memanggil satu orang lebih awal ke depan tiap loket tidak menolong (dihitung pada denah lama): tunggu 16,1 menit dan 48% orang didahului lagi (`jarak.txt`). Jadi satu antrean diceritakan sebagai soal **keadilan**, bukan kecepatan.

Di `temuan.json` T5: `jadwalSaja` = 12, `setelahPerbaikan` = 4, `ketiganya` (ditambah satu antrean) = 5. Uji K1: `tests/mesin/keputusan-k1.test.ts`.

### 5.5 Tinjauan ulang model (25 Des 2026, putaran 2)

Tidak ada kesalahan yang membalik putusan. Yang diuji, terlambat ke gate 40 pagi: awal / jadwal / jadwal + baki [U].

| Pertanyaan | Hasil |
|---|---|
| Ketidakpastian selisih berpasangan | Tabel di bawah |
| 200 pagi lain (seed 1001–1200) | 28,6 / 12,7 / 4,1, jadi seed 1–40 tidak kebetulan bagus |
| Orang boleh pindah ke antrean lain | 26,7 / 12,0 / 3,3. Tunggu check-in 14,8, sama dengan satu antrean tanpa jarak |
| Check-in menolak orang 20, 30, 45 menit sebelum terbang (yang ditolak dihitung terlambat) | 25 / 13 / 4; 45 / 17 / 13; 97 / 50 / 48. Jadwal membaik di 40 dari 40 pagi pada ketiganya |
| Yang tanpa antrean pun terlambat ikut dihitung | 28,4 / 12,3 / 3,8 |
| Gate tutup 5, 15, 20 menit sebelum terbang (bawaan 10; tanpa pengecualian) | 15 / 6 / 2; 49 / 23 / 9; 78 / 42 / 17 |
| Pintu buka satu jam lebih awal, jadi pukul 04.00 terminalnya tidak kosong (bawaan: 28,3 / 12,3 / 3,8) | 28,2 / 12,3 / 3,8. Mulai dari kosong tidak berpengaruh |
| Tiap pagi berbeda: kursi terisi 75–95% dan lama layanan ±7% [A], 200 pagi | **51,9 / 29,1 / 16,8**. Jadwal membaik di 197 pagi, sama di 2, memburuk di 1. Kondisi awal 4–164 orang (P5–P95) |
| Jadwal dicari menurut yang terlambat, bukan tunggu | 36 jam: 12,9, tidak lebih baik daripada 12. Baki dengan petugas dari loket: 57 (30 jam) dan 202 (24 jam), tetap jauh lebih buruk daripada 28 |

**Selisih berpasangan**, 40 pagi, selang kepercayaan 95% (t, 39 derajat bebas) [U]:

| Selisih | Rata-rata | Selang 95% | Pagi yang searah |
|---|---|---|---|
| Terlambat: awal − jadwal (28 → 12) | 16,0 orang | 13,9 sampai 18,1 | 40 dari 40 |
| Terlambat: awal − paket (28 → 4) | 24,5 | 22,0 sampai 27,0 | 40 |
| Terlambat: hanya baki − hanya jadwal (22 lawan 12) | 10,0 | 7,5 sampai 12,5 | 36 |
| Terlambat: loket ke-7 − jadwal (12 lawan 12) | 0,0 | −1,1 sampai 1,2 | tidak berbeda |
| Terlambat: satu antrean − banyak (31 lawan 28) | 2,5 | 1,5 sampai 3,5 | 31 |
| Tunggu check-in: satu − banyak (15,8 lawan 15,1) | 0,68 menit | 0,61 sampai 0,75 | 40 |
| Tunggu check-in: awal − jadwal | 9,3 menit | 9,0 sampai 9,6 | 40 |
| Koper tertinggal: awal − jadwal (56 → 13) | 43,7 | 39,3 sampai 48,1 | 40 |

40 pagi cukup: selangnya jauh dari nol. Tetapi selang ini hanya memuat keacakan undian. Kesalahan asumsi tidak ada di dalamnya, dan jauh lebih besar (T6). Selisih satu lawan banyak antrean nyata tetapi kecil (41 detik), jadi "hampir sama" adalah penilaian praktis, bukan "tidak terbukti berbeda".

Yang perlu ditulis jujur:

- **Keragaman antarpagi terlalu kecil.** Penumpang selalu tepat 1.224 dan lama layanan rata-ratanya sama. Hari nyata lebih beragam, dan hari ramai jauh lebih buruk daripada untungnya hari sepi. Jadi 13–54 orang bukan rentang untuk bandara nyata; dengan ragam di tabel di atas rata-ratanya 52 → 29, turun 44%, bukan 56%.
- **Koper tertinggal tidak memakai pengecualian** seperti penumpang terlambat: 1,9 dari 56 koper tertinggal walaupun tanpa antrean. Pada kondisi awal sekitar separuhnya (29) milik orang yang tetap sempat naik, jadi 56 koper dan 28 orang tidak bertentangan.
- **T0 `puncak` 373 adalah laju per jam pada setengah jam tersibuk**, bukan orang dalam satu jam. Dalam 60 menit tersibuk datang 351 orang; dalam jam bulat tersibuk 330. **Sejak 26 Des 2026 situs menulis 370**, yaitu setengah jam 05.00–05.30 pada rata-rata 40 pagi (T0 mengambil yang tersibuk tiap pagi, lalu merata-ratakannya), supaya sama dengan simulator dan grafik; rata-rata sepagi = 1.224 ÷ 6 jam = 204, bukan 223 (T0 berhenti di 09.30).
- **"Jam petugas sama" berarti jam terjadwal.** Loket yang tutup masih menyelesaikan orang yang dilayani: pada jadwal gelombang kira-kira 20 menit petugas sepagi (0,9% dari 36 jam). Bila satu jam petugas dikurangi sebagai gantinya, yang terlambat tetap 16–19, di bawah 28.
- **Check-in tidak pernah menolak orang.** Di mesin, orang tetap dilayani walaupun sudah hampir pasti terlambat. Besarnya angka bergantung pada ini, arahnya tidak.
- **Jadwal disusun dari sebaran kedatangan yang benar.** Hari latihannya berbeda, tetapi polanya sama. T6 menunjukkan akibatnya bila polanya meleset.
- Orang yang antreannya dipindah karena loket tutup masuk dari belakang antrean lain. Ini merugikan jadwal gelombang, bukan menguntungkannya.
- `menungguKereta` (T4) = selisih dua rata-rata dengan kelompok koper yang sedikit berbeda: 23,4; bila kelompoknya sama 23,5 menit. Tidak diubah.

## 6. Validasi prototipe

`node docs/percobaan/mesin/validasi.mjs`, 25 Desember 2026: semua lulus [U].

| Uji | Mesin | Teori |
|---|---|---|
| M/M/1, ρ 0,7 | 350,2 ± 1,7 dtk | 350,0 |
| M/M/6, ρ 0,8 | 64,4 ± 1,2 | 64,7 |
| M/M/6, ρ 0,9 | 182,5 ± 6,5 | 185,0 |
| M/M/8, ρ 0,85 | 72,3 ± 1,1 | 71,6 |
| M/D/1, ρ 0,8 | 289 | 300 |
| Hukum Little, L dihitung terpisah | selisih < 10⁻¹³ | 0 |

8 ulangan × 150.000 orang (M/D/1 satu ulangan). Lulus bila teori ada dalam 3 galat baku dan beda ≤ 3% (M/D/1 ≤ 5%). Uji pertama dengan satu ulangan gagal pada ρ 0,9 (beda 5,8%); ulangan menunjukkan itu derau acak, bukan bias.

## 7. Dari mesin ke layar

```text
Kendali → Worker → Hasil (rata-rata 40 seed)  → kartu dan simulator
              └──→ Rekaman (seed 16) → baca.ts → 3D dan grafik
```

- 3D **tidak menghitung apa pun**; ia membaca `Rekaman` pada waktu `t`. Karena itu jam bisa digeser maju mundur.
- Ukuran `Rekaman` ±90 KB [K], dikirim sebagai `Transferable`. Dihitung di browser, tidak diunduh.
- Kendaraan disusun **dari** penumpang, sehingga tidak mengubah angka: mobil mengambil 1–3 orang berurutan yang tiba dalam 40 dtk; tiap 15 menit satu bus mengambil paling banyak 12 orang dalam 120 dtk. Kendaraan berhenti 8 dtk sebelum orang pertama dan pergi 12 dtk sesudah orang terakhir. Pada seed 16: 574 kendaraan, 21 bus, paling banyak 9 berhenti bersamaan [U]. Bila petak di denah kurang dari 9, mobil berhenti dua lapis.
- Isi ruang terbanyak dari 40 pagi [U]: seluruh terminal 509 orang; ruang tunggu 446; antre check-in 100; antre keamanan 90. Di simulator bisa jauh lebih panjang (`ekstrem.txt`): dengan satu jalur keamanan sampai 520 orang dan ±870 terlambat; rancangan terberat ±1.350. Adegan menggambar sebanyak yang muat di denah, sisanya menjadi label "+{n} orang".

### 7.1 Kecepatan

Satu rancangan, 40 variasi, satu utas [U]:

| | 8 variasi | 40 variasi |
|---|---|---|
| Node 22 | – | 0,22–0,32 dtk |
| Edge | 0,15 dtk | 0,29–0,35 dtk |
| Edge, CPU 4× lebih lambat | 0,44 dtk | 1,2–1,4 dtk |
| Edge, CPU 6× lebih lambat | 0,62 dtk | 2,2–2,7 dtk |

Perkiraan HP menengah: **1,2–1,4 dtk dengan satu Worker, di bawah 1 dtk dengan dua** [T]; perlambatan CPU bukan HP asli. HP lama bisa melewati 2 dtk. Cadangan, semuanya dibuat sejak awal:

1. Empat preset dihitung saat *build* ke `src/mesin/bawaan.json`; jadi hanya "Rancanganmu" yang dihitung langsung.
2. Halaman meminta `variasi: 8` lebih dulu, menampilkannya dengan tulisan "8 dari 40 variasi", lalu meminta 40.
3. Bila permintaan 8 variasi butuh > 0,6 dtk, permintaan kedua cukup 16 dan jumlahnya tetap ditulis (`jumlahVariasi`).

Jawaban dengan `id` lama dibuang.

## 8. Uji yang wajib

| ID | Uji | Lolos bila |
|---|---|---|
| M-01 | Semua kasus `docs/percobaan/mesin/acuan.json` (6 kondisi × seed 1, 2, 16) | Beda ≤ 10⁻⁹ relatif |
| M-02 | M/M/6 ρ 0,8 dan hukum Little | Batas bagian 6 |
| M-03 | Urutan tahap naik; 1.224 orang sampai gate; satu loket melayani satu orang; tempat baki tidak dipakai berdua | 0 pelanggaran, seed 1–10, 5 kondisi |
| M-04 | Seed sama dijalankan dua kali, dan sesudah simulasi lain | Sama persis |
| M-05 | `hasil()` 40 variasi untuk `KENDALI_AWAL` dan `KENDALI_PERBAIKAN` | Sama dengan isinya setelah dibulatkan |
| M-06 | Arah temuan (PRD 4.3) | Terpenuhi, atau build gagal |
| M-07 | `urutanAntre` dan `jumlahAntre` pada 500 waktu acak | Sama dengan hitungan paksa |
| M-08 | Pembaca tautan `Kendali` dengan 1.000 masukan rusak | Kondisi awal atau nilai sah; tidak pernah galat |
| M-09 | Jumlah orang di semua kendaraan; `tiba` tiap orang ada dalam masa berhenti; satu petak satu kendaraan | 1.224; 0 pelanggaran |
| M-10 | Satu pagi di CI, median 20 kali | ≤ 40 ms |

Nama di `acuan.json` → `Hasil`: `ciRata` tungguCheckin, `ciP95` tungguCheckinP95, `salip` disalipPersen, `kRata` tungguKeamanan, `telat` terlambat, `bagTelat` koperTertinggal, `n` penumpang, `jamMeja` jamPetugas.

## 9. Batas model

- Orang dihitung sendiri-sendiri, bukan rombongan. Tidak ada yang pindah antrean, menyerah, atau dipanggil karena hampir terlambat.
- Lama layanan tidak berubah karena lelah atau ramai.
- Petugas bisa pindah tepat pada pergantian jam, tanpa istirahat atau batas panjang shift. Jadwal nyata lebih kaku, jadi manfaat T2 di lapangan bisa lebih kecil.
- Pesawat selalu tepat waktu. Gate, apron, dan pesawat tidak disimulasikan.
- Satu orang satu koper.
- Panjang ban di mesin 40 + 60 m; di denah rata-rata 45 + 22 m. Adegan memetakan waktu ke bagian lintasan (desain-3d.md 2.2). Dengan ban denah, koper sampai lebih cepat, jadi putusan T4 tidak melemah.

**Fase lanjutan, sudah ada di prototipe:** jalur prioritas untuk yang berangkat < 45 menit lagi (`prioritas`). Sendirian: 28 → 22. Bersama jadwal gelombang: 28 → 4, sama dengan tempat baki, **tanpa alat atau petugas baru**. Ini jalan keluar bila asumsi tempat baki dipertanyakan.

## 10. Menjalankan ulang

Dari `docs/percobaan/mesin/`: `percobaan.mjs` (±90 dtk) → `tulis-temuan.mjs` (±20 dtk) → `acuan.mjs`. Terpisah: `validasi.mjs`, `kepekaan.mjs 1`, `kepekaan.mjs 2`, `tambahan.mjs`, `tambahan2.mjs`, `tinjauan.mjs` (bagian 5.5, ±30 dtk), `lama.mjs` (butuh `warehousing/node_modules` dan Edge).
