# Gerak dan perilaku orang (kontrak, 25 Des 2026)

Permintaan pemilik: "perbaiki physics orangnya dan perilaku dari orang orang yang ada, saya ingin seperti realistis dan gerakannya masuk akal". Tetap santai dan halus, bukan timelapse. Adegan berjalan pada waktu nyata (laju 1).

## Keadaan sebelum diperbaiki (scratchpad gerak/ukur.ts, seed 16)
Maju satu tempat 0,8 m memakan 36 detik (median 0,033 m/dtk): meluncur seperti di ban berjalan. Laju jalan hampir semua 0,9 m/dtk. 205 percepatan > 3 m/dtk², 1.383 sampel badan tidak searah jalannya, 8 pasangan orang saling menembus (< 0,3 m) dalam 200 detik. Barisan lurus seperti penggaris, pose diam seragam, duduk dan berdiri tanpa peralihan.

## Yang tidak boleh berubah
Mesin (src/mesin), temuan.json, dan waktu tahap tiap orang. Posisi tetap fungsi murni dari t (jam bisa digeser maju-mundur). Tidak ada tambahan pustaka. isiPosisi median <= 1 ms; siapkanPosisi <= 150 ms di laptop. Warna baju = lama antre, jumlah di label = hitungan mesin. Titik di denah (loketX, urutanLoket, ujung antre-*) tidak digeser.

## Aturan gerak (GERAK: src/adegan/posisi.ts, gerak-tiba.ts bagian orang, tempat-tertinggal.ts, berkas baru gerak-*.ts miliknya, ujinya)
1. **Maju di antrean**: satu tempat ditempuh 1,2-2,2 dtk lalu diam. Orang belakang menyusul dengan jeda reaksi 0,4-1,2 dtk (yang memegang ponsel sampai ±2,5 dtk), jadi terlihat gelombang merambat ke belakang. Tidak pernah menyalip atau menembus orang di depannya. Bila dua orang dilayani hampir bersamaan, langkahnya digabung, bukan ditumpuk.
2. **Barisan manusiawi**: geseran samping ±6-8 cm, jarak sedikit berbeda, arah hadap ±5-15 derajat; kebanyakan tetap menghadap ke depan. Kopernya tidak menembus orang di depannya.
3. **Jalan**: laju pilihan tiap orang 0,95-1,45 m/dtk (tetap untuk orang itu; berkoper sedikit lebih pelan; yang hampir terlambat bergegas sampai ±1,7), percepatan dan perlambatan <= 1,2 m/dtk², belokan membulat (jari-jari >= 0,4 m bila ruangnya ada), badan searah jalannya, putaran <= ±200 derajat/dtk. Berputar di tempat dulu sebelum berjalan bila arahnya berbalik.
4. **Menghindar**: siapa pun tidak menembus orang lain, benda, tiang, atau pembatas. Jarak pusat >= 0,45 m, kecuali duduk bersebelahan. Cara: lajur samping, pilih sela, sedikit melambat, atau menunggu; dihitung sekali saat menyusun.
5. **Masuk akal**: berhenti di loket dan menghadap petugas; sesudah kopernya diserahkan baru pergi; menunggu petak baki kosong; duduk dengan berbalik dulu lalu turun; berdiri dulu baru berjalan; memilih kursi yang tidak berdempet dengan orang asing; yang terlambat bergegas, berhenti di gate yang tutup, menoleh, lalu ke meja bantuan. Muncul dan menghilang hanya di pintu, di balik toko, atau di dalam garbarata.
6. Orang datang di lantai 1 (gerak-tiba.ts) mengikuti aturan yang sama. Petugas ronda juga.

## Tubuh (TUBUH: aset/blender/orang.py, public/model/orang-gerak.*, src/adegan/bagian/orang.ts, orangPose.ts, ujinya)
Klip lama 0-11 tetap nomornya. Baru, ditambahkan di akhir (KLIP di posisi.ts sudah ditambah koordinator):
| nomor | nama | isi |
|---|---|---|
| 12 | pindahTumpu | berdiri, berat badan berpindah kaki, pinggul bergeser; berulang |
| 13 | toleh | berdiri, menoleh kiri-kanan pelan, sesekali memandang ke depan antrean; berulang |
| 14 | dudukPonsel | duduk menunduk ke ponsel; berulang |
| 15 | dudukTurun | satu kali: fase 0 = berdiri membelakangi kursi, 1 = duduk; dimainkan mundur untuk berdiri |
- Klip jalan: tumit-telapak-ujung kaki, pinggul naik-turun, bahu berlawanan pinggul, ayunan tangan wajar; kaki yang menapak tidak bergeser (1,40 m per putaran). Klip maju: satu langkah kecil 0,8 m (kaki kiri lalu kanan merapat), kaki yang menapak tidak bergeser.
- `PosisiOrang.langkah` (0..1, diisi GERAK): kuat langkah; 0 = berdiri, 1 = langkah penuh. orang.ts mencampur klip jalan dengan berdiri menurut nilai ini, jadi mulai dan berhenti tidak mendadak.
- Peralihan antarklip 0,25-0,35 dtk; kedudukan kaki tidak meluncur. Fase diam berbeda tiap orang. Batas orang per kawanan dan anggaran segitiga tetap.

## Diterima bila (ukur.ts, kedua kondisi)
maju median 0,35-0,9 m/dtk; jalan p5-p95 di 0,8-1,6; pasangan < 0,3 m = 0 dan < 0,45 m hampir 0; percepatan > 3 m/dtk² = 0; badan menyamping > 34 derajat ±0; semua uji lama lulus (ubah uji hanya bila maknanya memang berubah, dengan alasan). Ditonton lewat potret beruntun jarak dekat.

Pekerjaan berat (peramban, Blender, seluruh uji) lewat `bash D:/Temp/claude/s/783589427319/scratchpad/antre.sh <perintah>`. Server 5290 milik koordinator: jangan dihentikan. Jangan add/commit/checkout/stash/reset. Pesan antaragen lewat "main".

## Antarmuka fase (keputusan koordinator, berlaku untuk GERAK dan TUBUH)
- jalan, jalanKoper: fase bertambah d / (1,40 * langkah); langkah = kuat langkah menurut laju, minimal 0,25 selama bergerak, 1 pada laju biasa. Bobot campuran = langkah.
- maju: fase = jarak tempuh / jarak satu tempat; langkah = jarak satu tempat / 0,8.
- dudukTurun: akar mundur 0,42 * h(fase) m menuju kursi, h(x) = x*x*(3-2x); turun 1,8 dtk, berdiri 1,6 dtk (fase mundur).
- Klip diam dipilih GERAK, berganti tiap 8-18 dtk; fasenya pergeseran awal + jam/DURASI.
- Berputar di tempat: klip jalan, cepat 0, langkah sekitar 0,3, fase mengikuti sudut. Berdiri ditentukan oleh langkah, bukan cepat.
