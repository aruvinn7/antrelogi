<img src="aset/logo/jadi/mendatar-warna.svg" alt="antrelogi" height="72" />

# antrelogi

![Terminal bandara dua lantai di situs antrelogi](public/pratinjau.jpg)

Situs 3D interaktif tentang antrean di terminal bandara. Pengunjung mengikuti penumpang lewat enam pos, menebak penyebab antreannya, lalu mengatur terminalnya sendiri.

Konsep teknik industri yang dipakai: pola permintaan, teori antrean, kapasitas yang mengikuti permintaan, bottleneck, aliran nilai, dan perbaikan sistem menyeluruh.

Bandara, maskapai, dan penumpangnya fiktif. Semua angka berasal dari simulasi kejadian diskret di `src/mesin`, bukan pengukuran lapangan. Asumsi, uji terhadap teori, dan batasannya ada di halaman "Cara menghitung".

## Menjalankan

Butuh Node 22.12 atau lebih baru dan pnpm.

```
pnpm install
pnpm dev        # server pengembangan
pnpm test       # semua uji
pnpm build      # hasil siap unggah di dist/
```

Setiap push ke `main` dibangun dan diterbitkan ke GitHub Pages oleh `.github/workflows/terbit.yml`.

Isi `dist/` bisa dipasang di hosting statis mana pun, juga di subfolder. Supaya gambar pratinjau muncul saat tautannya dibagikan, sertakan alamat situsnya: `SITUS=https://alamat-anda/ pnpm build`.

## Yang mungkin menarik dibaca

- `src/mesin/simulasi.ts`: simulasi kejadian diskret dengan bilangan acak yang sama untuk tiap pembandingan, 40 pagi per kondisi.
- `tests/mesin`: hasilnya dicocokkan dengan hukum Little dan rumus antrean M/M/c.
- `src/adegan/posisi.ts`: letak setiap orang adalah fungsi murni dari waktu, jadi jam simulasi bisa digeser maju mundur.

## Isi folder

| Folder | Isi |
|---|---|
| `src/mesin` | simulasi, berjalan di Web Worker |
| `src/adegan` | adegan 3D (three.js); tata letak dibuat `scripts/buat-denah.py`, letak pohon di `scripts/pohon.json` |
| `src/konten` | semua teks; angkanya diambil dari `docs/temuan.json` |
| `src/ui` | antarmuka dan grafik |
| `docs` | keputusan rancangan dan data temuan |
| `aset/blender` | sumber model 3D |


Lisensi pustaka dan huruf yang dipakai ada di `public/LISENSI.txt`.
