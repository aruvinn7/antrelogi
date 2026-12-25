/** Alat memecah pekerjaan memuat menjadi irisan pendek, supaya layar tetap bisa digambar dan disentuh di sela-selanya. */

/** Menyerahkan utas utama lalu melanjutkan secepatnya. MessageChannel, bukan setTimeout: tidak dibatasi 4 ms dan tetap jalan di tab latar. */
export const jeda = (): Promise<void> => new Promise((selesai) => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => { port1.close(); selesai() }
  port2.postMessage(0)
})

/** Lama satu irisan antrean, ms: yang ringan digabung, dan utas diserahkan begitu lewat. */
const JATAH = 8
/** Antrean kerja berurutan yang menyerahkan utas utama tiap JATAH ms. Satu yang gagal tidak menghentikan yang lain. */
export function buatAntrean(): <T>(kerja: () => T | Promise<T>) => Promise<T> {
  let ekor: Promise<unknown> = Promise.resolve(), mulai = -Infinity
  return (kerja) => {
    const p = ekor.then(async () => { if (performance.now() - mulai > JATAH) { await jeda(); mulai = performance.now() } }).then(kerja)
    ekor = p.catch(() => {})
    return p
  }
}

/** Banyak pekerjaan kecil per irisan, disesuaikan supaya satu irisan mendekati `target` ms. */
export function ukuranIrisan(banyak: number, lamaMs: number, target = 12): number {
  return lamaMs > target * 1.5 ? Math.max(1, banyak >> 1) : lamaMs < target / 2 ? Math.min(256, banyak * 2) : banyak
}
