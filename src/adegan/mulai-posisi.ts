/**
 * Meminta jadwal orang dari Worker. Paling banyak satu permintaan dihitung dan satu menunggu (yang terbaru); yang tergeser dibuang, karena adegan hanya
 * memakai rekaman terakhir. Worker yang mati atau macet diganti baru dan permintaannya diulang sekali; bila gagal lagi, atau Worker tidak ada,
 * posisi.ts menyusun rekaman itu sendiri di utas utama. Permintaan berikutnya tetap mencoba Worker.
 */
import type { Rekaman } from '../mesin/tipe'
import type { JawabanJadwal, PermintaanJadwal } from './pekerja-posisi'
import { terimaJadwal } from './posisi'

/** Bagian Worker yang dipakai di sini; uji memberi tiruannya. */
export type PekerjaJadwal = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>
export interface AntreanJadwal {
  /** Selesai saat jadwal rekaman ini siap dipakai, atau permintaannya tergeser yang lebih baru (`siap` tetap false; boleh diminta lagi). Tidak pernah ditolak. */
  minta(r: Rekaman): Promise<void>
  siap(r: Rekaman): boolean
}
interface Permintaan { r: Rekaman; janji: Promise<void>; selesai(): void; coba: number }

/** Batas percobaan pertama, termasuk mengunduh Worker di sinyal lemah; membunuh hitungan yang hampir selesai lebih mahal daripada menunggu. Yang kedua dua kali lebih lama. */
const BATAS = 15000, COBA_MAKS = 2

export function buatAntreanJadwal(buat: () => PekerjaJadwal | null, terima: (r: Rekaman, j: NonNullable<JawabanJadwal['jadwal']>) => void, batas = BATAS): AntreanJadwal {
  const beres = new WeakSet<Rekaman>()
  let pekerja: PekerjaJadwal | null = null, nomor = 0, jam: ReturnType<typeof setTimeout> | undefined
  let jalan: Permintaan | null = null, tunggu: Permintaan | null = null

  const tutup = (p: Permintaan) => { beres.add(p.r); p.selesai() }
  const lanjut = () => { const p = tunggu; jalan = tunggu = null; if (p) kirim(p) }
  const gagal = (sebab: string) => {
    clearTimeout(jam)
    pekerja?.terminate(); pekerja = null
    const p = jalan
    if (!p) return
    console[p.coba < COBA_MAKS ? 'warn' : 'error'](`Worker jadwal orang ${sebab}.`)
    // Sudah ada yang lebih baru: yang gagal ini tidak dibutuhkan lagi
    if (tunggu) { p.selesai(); lanjut() } else if (p.coba < COBA_MAKS) kirim(p)
    else { jalan = null; tutup(p) }
  }
  const siapkan = (): PekerjaJadwal | null => {
    if (pekerja) return pekerja
    try { pekerja = buat() } catch { pekerja = null }
    const w = pekerja
    if (!w) return null
    w.onmessage = ({ data }: MessageEvent<JawabanJadwal>) => {
      const p = jalan
      if (w !== pekerja || !p || data.id !== nomor) return
      clearTimeout(jam)
      if (data.jadwal) terima(p.r, data.jadwal)
      tutup(p); lanjut()
    }
    w.onerror = (e) => { if (typeof e !== 'string') e.preventDefault(); if (w === pekerja) gagal(`gagal (${typeof e === 'string' ? e : (e as ErrorEvent).message ?? 'berkas tidak termuat'})`) }
    return w
  }
  const kirim = (p: Permintaan) => {
    const w = siapkan()
    if (!w) { jalan = null; return tutup(p) }
    jalan = p
    jam = setTimeout(() => gagal('terlalu lama'), batas * ++p.coba)
    w.postMessage({ id: ++nomor, rekaman: p.r } satisfies PermintaanJadwal)
  }

  return {
    siap: (r) => beres.has(r),
    minta(r) {
      if (beres.has(r)) return Promise.resolve()
      if (tunggu?.r === r) return tunggu.janji
      // Kembali ke rekaman yang sedang dihitung: yang menunggu menjadi usang
      if (jalan?.r === r) { tunggu?.selesai(); tunggu = null; return jalan.janji }
      let selesai = () => {}
      const p: Permintaan = { r, janji: new Promise<void>((f) => { selesai = f }), selesai: () => selesai(), coba: 0 }
      if (jalan) { tunggu?.selesai(); tunggu = p } else kirim(p)
      return p.janji
    },
  }
}

const antrean = buatAntreanJadwal(() => (typeof Worker === 'undefined' ? null : new Worker(new URL('./pekerja-posisi.ts', import.meta.url), { type: 'module' })), terimaJadwal)
export const mintaJadwal = antrean.minta
export const jadwalSiap = antrean.siap
