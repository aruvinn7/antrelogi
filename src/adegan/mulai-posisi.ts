/** Meminta jadwal orang dari Worker. Bila Worker tidak ada, gagal, atau terlalu lama, posisi.ts menyusunnya sendiri di utas utama saat diperlukan. */
import type { Rekaman } from '../mesin/tipe'
import type { JawabanJadwal, PermintaanJadwal } from './pekerja-posisi'
import { terimaJadwal } from './posisi'

const BATAS = 6000
const janji = new WeakMap<Rekaman, Promise<void>>(), beres = new WeakSet<Rekaman>()
const menunggu = new Map<number, (j: JawabanJadwal['jadwal']) => void>()
let pekerja: Worker | null | undefined, nomor = 0

const gagal = () => { pekerja?.terminate(); pekerja = null; for (const f of [...menunggu.values()]) f(null) }
function ambilPekerja(): Worker | null {
  if (pekerja !== undefined) return pekerja
  if (typeof Worker === 'undefined') return (pekerja = null)
  try {
    pekerja = new Worker(new URL('./pekerja-posisi.ts', import.meta.url), { type: 'module' })
    pekerja.onmessage = ({ data }: MessageEvent<JawabanJadwal>) => menunggu.get(data.id)?.(data.jadwal)
    pekerja.onerror = (e) => { e.preventDefault(); console.error(`Worker jadwal orang gagal (${e.message ?? 'berkas tidak termuat'}); dihitung di utas utama.`); gagal() }
  } catch { pekerja = null }
  return pekerja
}

/** Selesai saat jadwal rekaman ini sudah siap dipakai, atau Worker menyerah. Tidak pernah ditolak. */
export function mintaJadwal(r: Rekaman): Promise<void> {
  let p = janji.get(r)
  if (!p) {
    p = new Promise<void>((selesai) => {
      const w = ambilPekerja(), id = ++nomor
      const tutup = (j: JawabanJadwal['jadwal']) => { if (!menunggu.delete(id) && w) return; clearTimeout(jam); if (j) terimaJadwal(r, j); beres.add(r); selesai() }
      const jam = setTimeout(() => { if (menunggu.has(id)) gagal() }, BATAS)
      if (!w) return tutup(null)
      menunggu.set(id, tutup)
      w.postMessage({ id, rekaman: r } satisfies PermintaanJadwal)
    })
    janji.set(r, p)
  }
  return p
}
export const jadwalSiap = (r: Rekaman): boolean => beres.has(r)
