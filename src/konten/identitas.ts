/**
 * BELUM DISETUJUI PEMILIK. Nama produk, bandara, maskapai, dan isi "Tentang pembuat" hanya ditulis di sini.
 * `null` berarti belum diisi: barisnya tidak ditampilkan. Selama semuanya null, bagian dan tautan "Tentang pembuat"
 * disembunyikan; begitu satu saja diisi, keduanya tampil sendiri.
 */
export const identitas = {
  /** Ditulis huruf kecil; gambarnya di src/ui/Merek.tsx. Nama ditetapkan pemilik, 25 Des 2026. */
  produk: 'antrelogi',
  bandara: 'Bandara Teluk Kirana',
  maskapai: 'Selasar Air',
}

export interface Pembuat {
  nama: string | null
  peran: string | null
  alat: string | null
  kontak: { label: string; tautan: string } | null
}

// ISI OLEH PEMILIK
export const pembuat: Pembuat = { nama: null, peran: null, alat: null, kontak: null }

export const pembuatTerisi = (p: Pembuat) => Object.values(p).some((v) => v !== null)
export const adaPembuat = pembuatTerisi(pembuat)
