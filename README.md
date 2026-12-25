<img src="aset/logo/jadi/mendatar-warna.svg" alt="antrelogi" height="72" />

# antrelogi

Situs 3D interaktif tentang antrean di terminal bandara. Pengunjung mengikuti penumpang lewat enam pos, menebak penyebab antreannya, lalu mengatur terminalnya sendiri.

Konsep teknik industri yang dipakai: pola permintaan, teori antrean, kapasitas yang mengikuti permintaan, bottleneck, aliran nilai, dan perbaikan sistem menyeluruh.

Bandara, maskapai, dan penumpangnya fiktif. Semua angka berasal dari simulasi kejadian diskret di `src/mesin`, bukan pengukuran lapangan. Asumsi, uji terhadap teori, dan batasannya ada di halaman "Cara menghitung".

## Menjalankan

```
pnpm install
pnpm dev        # server pengembangan
pnpm test       # semua uji
pnpm build      # hasil siap unggah di dist/
```

## Isi folder

| Folder | Isi |
|---|---|
| `src/mesin` | simulasi, berjalan di Web Worker |
| `src/adegan` | adegan 3D (three.js); tata letak dibuat `scripts/buat-denah.py` |
| `src/konten` | semua teks; angkanya diambil dari `docs/temuan.json` |
| `src/ui` | antarmuka dan grafik |
| `docs` | keputusan rancangan dan data temuan |
| `aset/blender` | sumber model 3D |

Nama, peran, dan kontak pembuat diisi di `src/konten/identitas.ts`.
