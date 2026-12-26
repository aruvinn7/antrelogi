import { jalankan, rata, BAWAAN, penumpang } from './mesin.mjs'
// Pencarian lokal: pindahkan 1 meja dari satu blok ke blok lain bila yang terlambat pada hari LATIHAN berkurang (seri: tunggu check-in lebih pendek). Sejak check-in bisa tutup, mengejar tunggu saja keliru: orang yang ditolak ikut memendekkan antrean.
// Hari latihan (seed 101-106) berbeda dari hari uji (seed 1-40), seperti petugas yang dijadwalkan dari ramalan.
export function cariJadwal({ total = 72, blok = 2, min = 2, maks = 8, ubah = {}, latih = [101, 102, 103, 104, 105, 106], nilai = (h) => h.telat + h.ciRata / 100 } = {}) {
  const n = 12 / blok, jam = total / blok, ke = (s) => s.flatMap((x) => Array(blok).fill(x))
  const biaya = (s) => rata(latih.map((seed) => nilai(jalankan({ ...ubah, seed, meja: ke(s) }))))
  let s = Array(n).fill(jam / n), c = biaya(s)
  for (;;) {
    let b = null
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && s[i] > min && s[j] < maks) { const t = [...s]; t[i]--; t[j]++; const v = biaya(t); if (v < c - 1e-6 && (!b || v < b.v)) b = { t, v } }
    if (!b) return { meja: ke(s), biaya: c }
    s = b.t; c = b.v
  }
}
