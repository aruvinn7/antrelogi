import type { PosTur } from '../../konten/naskah'
import type { DataGrafik } from './hitung'

const simpanan = new Map<PosTur, Promise<unknown>>()

/** Dihitung sekali per kunjungan. Yang gagal dibuang, supaya bisa dicoba lagi. */
export function muatData<P extends PosTur>(pos: P): Promise<DataGrafik[P]> {
  let janji = simpanan.get(pos)
  if (!janji) {
    janji = pos === 'keamanan' ? Promise.resolve(null) : new Promise((selesai, gagal) => {
      const w = new Worker(new URL('./pekerja.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e) => { w.terminate(); selesai(e.data) }
      w.onerror = (e) => { w.terminate(); gagal(new Error(e.message || 'Worker grafik gagal')) }
      w.postMessage(pos)
    })
    janji.catch(() => simpanan.delete(pos))
    simpanan.set(pos, janji)
  }
  return janji as Promise<DataGrafik[P]>
}
