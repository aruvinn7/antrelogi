/** Hitungan ringan untuk antarmuka. Tidak memuat kode simulasi, jadi aman diimpor di utas utama. */
import { ALIRAN_JENUH } from './data'
import { jamPetugas, loketPerBlok } from './jadwal'
import { DETIK_PER_ORANG } from './tetapan'
import type { Kendali } from './tipe'

/** Loket buka tiap 30 menit dari 04.00, 12 isian. RangeError bila isian loketnya di luar batas. */
export const loketTiapBlok = (k: Kendali): number[] => loketPerBlok(k)

/** Jumlah jam petugas loket sepagi; sama dengan Hasil.jamPetugas. */
export const jamPetugasKendali = (k: Kendali): number => jamPetugas(loketPerBlok(k))

/** Orang per jam yang benar-benar bisa lewat bila antreannya tidak pernah habis, semua jalur. */
export const aliranKeamanan = (p: { jalur: number; baki: number; xray?: number }): number => p.jalur * ALIRAN_JENUH[(p.xray ?? 1) - 1]![p.baki - 1]!

/**
 * Loket yang dibutuhkan supaya semua yang datang langsung dilayani (tidak ada antrean yang menumpuk), dibulatkan ke atas.
 * Bisa lebih dari 8. `datangBerkoperPerJam` = orang berkoper per JAM; Hasil.pos.datang berisi orang per 30 menit, jadi kalikan 2.
 */
export const kebutuhanLoket = (datangBerkoperPerJam: number): number => Math.ceil((datangBerkoperPerJam * DETIK_PER_ORANG) / 3600)
