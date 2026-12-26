/** Worker: menghitung di luar utas utama. Permintaan baru membatalkan permintaan sejenis yang belum selesai. */
import { PengumpulHasil } from './nilai'
import { buatRekaman } from './rekaman'
import type { Jawaban, Permintaan, Rekaman } from './tipe'

/** Pagi yang dihitung sebelum memeriksa apakah ada permintaan baru. */
const KELOMPOK = 8
const terbaru: Record<Permintaan['jenis'], number> = { hasil: -1, rekaman: -1 }

/** Tidak ada bila berkas ini diimpor di Node (uji, prarender). */
const lingkup = typeof self === 'undefined' ? undefined : self

const kirim = (jawaban: Jawaban, transfer: Transferable[] = []) => lingkup?.postMessage(jawaban, { transfer })
const giliranPesan = () => new Promise<void>((lanjut) => setTimeout(lanjut))

const penyangga = (r: Rekaman): Transferable[] =>
  [...Object.values(r.waktu), ...Object.values(r.waktuKoper), r.loket, r.jalur, r.tempatBaki, r.tempatAmbil, r.penerbangan, r.terlambat, r.ditolak, r.loketBuka, ...Object.values(r.kesibukan)].map(
    (a) => a.buffer as ArrayBuffer,
  )

async function kerjakan(minta: Permintaan): Promise<void> {
  const usang = () => terbaru[minta.jenis] !== minta.id
  await giliranPesan()
  if (usang()) return
  if (minta.jenis === 'rekaman') {
    const rekaman = buatRekaman(minta.kendali, minta.seed, minta.coba)
    kirim({ id: minta.id, jenis: 'rekaman', rekaman }, penyangga(rekaman))
    return
  }
  const kumpulan = new PengumpulHasil(minta.kendali)
  for (let seed = 1; seed <= minta.variasi; seed++) {
    kumpulan.tambah(seed)
    if (seed % KELOMPOK === 0) {
      await giliranPesan()
      if (usang()) return
    }
  }
  kirim({ id: minta.id, jenis: 'hasil', hasil: kumpulan.hasil() })
}

if (lingkup) lingkup.onmessage = ({ data }: MessageEvent<Permintaan>) => {
  terbaru[data.jenis] = data.id
  kerjakan(data).catch((galat: unknown) => kirim({ id: data.id, jenis: 'galat', pesan: galat instanceof Error ? galat.message : String(galat) }))
}
