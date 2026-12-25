/** Dipisah dari mesin supaya klien di utas utama tidak ikut memuat kode simulasi. */

/** Banyaknya pagi yang dirata-rata (seed 1-40). */
export const JUMLAH_VARIASI = 40

/** Pagi untuk adegan 3D: yang paling dekat dengan rata-rata 40 pagi (docs/temuan.json, hariContoh). */
export const SEED_CONTOH = 16

/** Urutan membuka loket, sebagai indeks loket di denah (0 = loket 1): loket 4, 5, 3, 6, 2, 7, 1, 8. */
export const URUTAN_BUKA: readonly number[] = [3, 4, 2, 5, 1, 6, 0, 7]

/** Rata-rata loket terpakai untuk satu orang: 161 dtk layanan + 5 dtk ganti orang (data.ts; diperiksa tests/mesin/turunan.test.ts). */
export const DETIK_PER_ORANG = 166
