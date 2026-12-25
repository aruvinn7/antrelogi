import { JUMLAH_VARIASI, SEED_CONTOH } from './tetapan'
import type { Coba, Hasil, Jawaban, Kendali, KlienMesin, Permintaan, Rekaman } from './tipe'

/** Permintaan ini digantikan permintaan sejenis yang lebih baru, atau klien ditutup. Abaikan saja; bukan kegagalan. */
export class PermintaanUsang extends Error {
  override name = 'PermintaanUsang'
}

interface Menunggu {
  id: number
  selesai: (jawaban: Jawaban) => void
  gagal: (galat: Error) => void
}

const buatWorker = () => new Worker(new URL('./pekerja.ts', import.meta.url), { type: 'module' })

/**
 * Satu Worker dipakai ulang. Tiap jenis (`hasil`, `rekaman`) hanya punya satu permintaan aktif:
 * permintaan baru menolak yang lama dengan `PermintaanUsang`. Untuk menghitung dua rancangan bersamaan, buat dua klien.
 */
export function buatKlienMesin(buat: () => Worker = buatWorker): KlienMesin {
  let worker: Worker | undefined
  let idTerakhir = 0
  let ditutup = false
  const menunggu = new Map<Permintaan['jenis'], Menunggu>()

  const tolakSemua = (galat: Error) => {
    const semua = [...menunggu.values()]
    menunggu.clear()
    for (const m of semua) m.gagal(galat)
  }
  const matikan = () => {
    worker?.terminate()
    worker = undefined
  }

  const siapkan = (): Worker => {
    if (worker) return worker
    const baru = buat()
    baru.onmessage = ({ data }: MessageEvent<Jawaban>) => {
      for (const [jenis, m] of menunggu) {
        if (m.id !== data.id) continue
        menunggu.delete(jenis)
        if (data.jenis === 'galat') m.gagal(new Error(data.pesan))
        else m.selesai(data)
        return
      }
    }
    // Worker yang rusak dibuang; permintaan berikutnya membuat yang baru
    baru.onerror = (e) => {
      matikan()
      tolakSemua(new Error(e.message || 'Worker simulasi gagal dimuat'))
    }
    worker = baru
    return baru
  }

  const minta = (permintaan: Permintaan) =>
    new Promise<Jawaban>((selesai, gagal) => {
      if (ditutup) return gagal(new PermintaanUsang('Klien mesin sudah ditutup'))
      const { id, jenis } = permintaan
      menunggu.get(jenis)?.gagal(new PermintaanUsang('Digantikan permintaan yang lebih baru'))
      menunggu.set(jenis, { id, selesai, gagal })
      siapkan().postMessage(permintaan)
    })

  return {
    async hasil(kendali: Kendali, variasi = JUMLAH_VARIASI): Promise<Hasil> {
      const jawaban = await minta({ id: ++idTerakhir, jenis: 'hasil', kendali: { ...kendali }, variasi })
      if (jawaban.jenis !== 'hasil') throw new Error('Jawaban Worker tidak sesuai')
      return jawaban.hasil
    },
    async rekaman(kendali: Kendali, seed = SEED_CONTOH, coba?: Coba): Promise<Rekaman> {
      const jawaban = await minta({ id: ++idTerakhir, jenis: 'rekaman', kendali: { ...kendali }, seed, coba })
      if (jawaban.jenis !== 'rekaman') throw new Error('Jawaban Worker tidak sesuai')
      return jawaban.rekaman
    },
    tutup() {
      ditutup = true
      matikan()
      tolakSemua(new PermintaanUsang('Klien mesin ditutup'))
    },
  }
}
