# Kontrak bersama perencanaan

> Tata letak, palet, penunjuk, dan isi kartu sudah berganti sejak 25 Des 2026. Bila berbeda, yang berlaku adalah docs/rombak.md.

Berkas ini mengikat ketiga penulis rencana. Jangan diubah sendiri; usulkan perubahan di laporan akhir.

## Pembagian

| Penulis | Berkas milik |
|---|---|
| Mesin | `docs/mesin-dan-data.md`, `docs/percobaan/mesin/`, `docs/temuan.json`, lalu `docs/rencana-eksekusi.md` |
| Desain 3D | `docs/desain-3d.md`, `docs/percobaan/render/` |
| Informasi | `docs/prd.md` |

Hanya tulis di berkas milik sendiri. Berkas orang lain boleh dibaca.

## Koordinat (meter, sama dengan mockup)

- x: kiri ke kanan mengikuti alur, dari jalan (−) ke apron (+). z: positif ke arah kamera. y: atas.
- Pusat gedung (0, 0, 0). Tapak 48 × 28: x −24..24, z −14..14.
- Lantai 1 di y = 0. Lantai 2 di y = 7 (posisi asli), terangkat ke y = 24 pada tampilan "Keduanya".
- Jalan layang di x = −32, setinggi lantai 2. Jalan bawah di x = −52. Apron mulai x = 31.
- Lantai 2: check-in x −24..0, kaca pemisah x = 2, ruang tunggu x 2..24.
- Lantai 1: keamanan z < 0, koper z > 1, dinding pemisah z ≈ 0,6.
- Penulis Desain 3D boleh menghaluskan ukuran di dalam zona, tetapi tidak memindahkan zona.

## Pos tur

| id | Pos | Lantai | Konsep TI |
|---|---|---|---|
| `ringkasan` | Pembuka | semua | – |
| `datang` | Kedatangan | 2 | Pola kedatangan |
| `checkin` | Check-in | 2 | Satu atau banyak antrean |
| `jadwal` | Jadwal petugas | 2 | Penjadwalan mengikuti gelombang |
| `keamanan` | Keamanan | 1 | Bottleneck, line balancing |
| `koper` | Koper | 1 | Aliran material |
| `gate` | Ruang tunggu | 2 | Dampak akhir: siapa yang terlambat |

## Tahap penumpang (nama tipe)

`tiba` → `antre-checkin` → `checkin` → `turun` → `antre-keamanan` → `baki` → `pindai` → `ambil` → `naik` → `tunggu` → `naik-pesawat`

Koper: `serah` → `turun-konveyor` → `pindai-koper` → `sortir` → `kereta`

## Angka temuan

Semua angka temuan hanya berasal dari `docs/temuan.json` buatan penulis Mesin:
`{ "T1": { "judul", "nilai", "satuan", "kondisi", "sumber" } }`

| id | Isi |
|---|---|
| T0 | Pola kedatangan: puncak dan rata-rata penumpang per jam |
| T1 | Tunggu rata-rata: satu antrean vs banyak antrean |
| T2 | Tunggu: petugas rata vs mengikuti gelombang, jam petugas sama |
| T3 | Throughput keamanan: tambah X-ray vs tambah tempat baki |
| T4 | Koper tertinggal dan penyebabnya (area koper sendiri tidak macet) |
| T5 | Penumpang terlambat ke gate: kondisi awal vs setelah perbaikan |

Sebelum tersedia, tulis `{{T1}}` dan seterusnya, jangan mengarang angka. Bila temuan tidak terbukti, cerita yang menyesuaikan.

## Penanda

[S] bersumber (dengan URL), [A] asumsi desain, [U] terukur, [T] target belum diukur.

## Palet

Putih `#FFFFFF` dominan. Biru muda `#35AECB`, biru laut `#00708F` (tombol, angka), biru tua `#123F5C`, kuning `#FFCB52`, koral `#DB4A36`, jalan `#D3DCE1`, pohon `#93BF9A`, kaca `#A9DEEC`, teks `#16232B`. Font Overpass.

## Pekerjaan bangun yang sudah dimulai (09.45)

Bagian yang tidak bergantung pada dokumen yang belum selesai sudah dikerjakan bersamaan. Rencana eksekusi harus memakai struktur ini dan mulai dari hasilnya.

Tumpukan: Vite 8, React 19.3.1, TypeScript 7, Tailwind 4, zustand, Vitest 5, three 0.187.0, R3F 9.8.2 dan drei 10.7.9 (tersedia; boleh tidak dipakai bila desain memilih lain). `pnpm install` sudah dijalankan; port dev 5290.

| Pelaksana | Milik |
|---|---|
| Bangun mesin | `src/mesin/`, `tests/mesin/` (`src/mesin/tipe.ts` adalah kontrak, sudah ditulis) |
| Bangun aset | `aset/blender/`, `public/model/` |
| Bangun antarmuka | `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/ui/`, `src/konten/`, `src/keadaan.ts`, `tests/ui/`, `tests/konten/` |
| Belum dimulai | `src/adegan/` (menunggu desain-3d.md) |

`package.json`, `vite.config.ts`, `tsconfig.json`, dan `src/mesin/tipe.ts` tidak diubah sendiri; laporkan bila perlu berubah.

## Keputusan koordinator (09.52)

- **K1:** jarak jalan di denah dihitung. Ujung antrean tunggal di x −8,65; z 0. Urutan buka loket 4, 5, 3, 6, 2, 7, 1, 8. `gantiOrang` antrean tunggal menurut urutan buka: 6,0; 6,3; 8,2; 8,5; 10,5; 10,8; 12,7; 13,0 detik; banyak antrean tetap 5.
- **Paket perbaikan** = jadwal gelombang + tempat baki, antrean tetap banyak. T5 = 28 → 4. Pagi contoh seed 16: 32 → 4.
- **T1:** satu antrean 16,0 menit, banyak antrean 15,1 menit; sedikit lebih lama di 40 dari 40 pagi, tetapi yang didahului turun 58% → 0%. Ditulis apa adanya.
- "Jam petugas sama" selalu disertai catatan: tempat baki tambahan dianggap tidak butuh petugas baru. Klaim terkuat adalah jadwal saja, 28 → 12.
- Kalimat PRD "{n} orang masih mengantre" dihapus, karena simulasi berjalan sampai semua selesai.
- Model: nama mesh `<benda>_LOD0..2`. Adegan memakai three.js langsung, tanpa R3F dan drei.
- `src/adegan/` dibangun menurut `docs/rencana-eksekusi.md`; `src/adegan/tipe.ts` milik koordinator.
- Dua pesawat dan dua gate (gate 1 z 0, gate 2 z −4). Jalan layang lurus sampai tepi maket, tanpa tanjakan. Denah final sudah disalin ke `src/adegan/denah.json`.
