# Maket yang hidup (putaran 4)
Permintaan pemilik: model 3D ini harus terasa seperti dunia kecil yang benar-benar hidup di atas meja. Tanaman lebih realistis, ada tema musim gugur (yang sekarang musim semi), dan tampilan Semua memakai atap.

## Yang sudah dipasang koordinator (jangan diubah tanpa bertanya)
- `Bingkai.atap` 0..1 (1 = atap terpasang, hanya tampilan `keduanya`; linear 1,1 dtk), `Bingkai.musim` 0..1 (0 semi, 1 gugur; linear 1,6 dtk), `Bingkai.angin` detik nyata untuk gerak suasana (berhenti saat dijeda atau gerak dikurangi).
- Latar adegan berwarna: semi #E6F0F7, gugur #F3ECE2 (Panggung.tsx). Kartu antarmuka putih. Tidak ada lagi alasan memudarkan benda jauh ke putih murni bila terlihat aneh di atas latar ini.
- Tombol musim dan lantai (src/ui/Teks.tsx). Uji: `--musim gugur`, `--tampilan keduanya|lantai2|lantai1` di scripts/potret.mjs; `?musim=gugur` di uji-adegan.html.
- Bagian baru `atap` dan `maket` terdaftar di daftar.ts.

## Aturan bersama
- Gaya: bersih, putih dan biru muda, maket arsitektur yang halus. Musim gugur boleh jingga, merah bata, emas pada TANAMAN dan daun jatuh saja; gedung tetap putih-biru. Tanpa logo atau merek nyata.
- Waktu nyata dan santai. Semua gerak suasana = fungsi murni dari `b.angin` (atau `b.t` bila bagian dari simulasi), tidak ada akumulasi, tidak ada loncatan. `kurangiGerak` = diam.
- Anggaran GPU ketat: Radeon terpadu, 1920x1080, sasaran median 12 ms, sekarang 10-15. Total tambahan SEMUA agen paling banyak 10 panggilan gambar dan 60 rb segitiga; lebih baik berkurang. Hindari bidang tembus pandang besar dan `discard` di permukaan luas. Tanpa peta bayangan, tanpa pasca-proses.
- Mutu rendah dan HP: versi hemat atau dilewati.
- Geometri berat lewat `rakit()` (Worker). Muat awal tidak boleh jelas lebih lama.
- Titik nomor pos dan keterangan harus tetap terbaca di semua tampilan.

## ATAP (src/adegan/bagian/atap.ts, gedung.ts; label.ts hanya untuk tinggi titik)
- Atap penuh terminal untuk tampilan Semua: melanjutkan sayap yang ada di belakang sampai menutup seluruh lantai 2 dan sedikit menjulur di depan, bentuk melengkung halus seperti bandara modern. Panel putih berusuk, bibir biru muda, dan pita jendela atap kaca yang cukup lebar sehingga orang dan antrean di bawahnya samar-samar tetap terlihat bergerak. Muka depan lantai 2 mendapat dinding kaca berangka ramping, supaya tidak seperti kotak terbuka.
- Rincian atap yang realistis dan hemat: talang, unit pendingin, lubang udara, papan surya kecil, jalur teknisi, lampu.
- Pindah tampilan: atap terangkat lembut sambil memudar, dan turun lagi saat kembali ke Semua (memakai `b.atap`, dihaluskan). Tidak ada kedip atau z-fighting, juga di tengah peralihan. Pada `atap` = 0 tidak ada biaya gambar.
- Titik nomor pos tetap pada tempatnya yang masuk akal di atas atap, tidak tenggelam.
- Peluang hemat: isi lantai 2 yang tertutup panel tidak perlu dirinci penuh.
## TANAMAN (pohon.py, model pohon, prosedural/tumbuhan.ts, sekitar.ts, lukis-luar.ts, bahan-luar.ts, sebaran, tanah; semua tanaman di lantai2.ts)
- Pohon tampak nyata: batang dan cabang wajar, tajuk berongga dengan gugusan daun, siluet tidak seperti bola; 4-5 jenis dengan ukuran beragam. Semak, rumpun rumput, bunga liar, bedengan. Terang-gelap dalam tajuk, cahaya tembus di tepi. Rumput bertekstur alami.
- Musim memakai `b.musim` dengan peralihan halus (uniform, bukan ganti model mendadak; tiap pohon boleh berganti pada saat sedikit berbeda). Semi: hijau segar, sebagian pohon berbunga putih dan merah muda pucat, bunga kecil di rumput, beberapa kelopak melayang. Gugur: kuning, jingga, merah bata, cokelat, sedikit pohon tetap hijau; sebagian tajuk lebih jarang; daun menumpuk di bawah pohon dan tepi jalan; daun jatuh berputar pelan.
- Angin: tajuk dan rumput bergoyang halus di shader dengan `b.angin`, tiap pohon berbeda fase.
- Segitiga tanaman tidak lebih banyak daripada sekarang (ukur dulu).
## MAKET (src/adegan/bagian/maket.ts; bagian ALAS dan tepi di sekitar.ts; kendaraan.ts, jalan.ts, apron.ts bila perlu)
- Alas maket tebal dan rapi di atas meja: tepi berlapis (misalnya putih, garis biru, lapis tanah tipis), sudut membulat, bayangan lembut di meja di atas latar berwarna.
- Kehidupan kecil yang masuk akal di luar gedung: awan kecil melayang dengan bayangannya, kawanan burung, kantong angin dan bendera berkibar, radar menara berputar, lampu menara dan pesawat berkedip, orang berjalan di trotoar, duduk di bangku, dan mengantar di tepi jalan, petugas di apron, sesekali pesawat kecil melintas atau lepas landas. Pilih yang paling terasa hidup dengan biaya kecil. Tidak ada yang menutupi terminal atau mengganggu keterbacaan.
- Orang luar memakai model dan tekstur gerak yang ada (baca orang.ts, gerak-tiba.ts; jangan mengubahnya tanpa bertanya koordinator).
