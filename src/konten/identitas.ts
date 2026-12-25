/**
 * BELUM DISETUJUI PEMILIK. Nama produk, bandara, maskapai, dan isi "Tentang pembuat" hanya ditulis di sini.
 * `null` berarti belum diisi; halaman menulis "Belum diisi" dan tidak mengarang apa pun.
 */
export const identitas = {
  /** Ditulis huruf kecil. Titik berwarna di belakangnya digambar oleh komponen Merek. */
  produk: 'giliran',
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
