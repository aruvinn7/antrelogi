/** Worker: menggambar terminal 3D ke OffscreenCanvas, sehingga utas utama bebas untuk teks, tombol, dan gulir. */
import type { Rekaman } from '../mesin/tipe'
import { pasang, type Inti } from './inti'
import { aturLingkungan } from './lingkungan'
import { langkahJam, type AcuanJam, type DariPekerja, type KePekerja, type PropsInti, type PropsKirim } from './pesan'

const kirim = (k: DariPekerja) => self.postMessage(k)
const saatIni = () => performance.timeOrigin + performance.now()
/** Rekaman yang pernah diterima: kembali ke yang lama memakai objek yang sama, supaya jadwal orangnya tidak disusun ulang. */
const REKAMAN_MAKS = 6
const rekaman = new Map<number, Rekaman>(), nomor = new WeakMap<Rekaman, number>()
let inti: Inti | null = null, acuan: AcuanJam = { t: 0, laju: 0, saat: 0 }, lalu = 0
const jam = { t: 0, laju: 0 }

function buka(p: PropsKirim): Omit<PropsInti, 'jam'> {
  if (!p.rekaman) return { ...p, rekaman: null }
  const { nomor: n, isi } = p.rekaman, r = rekaman.get(n) ?? isi ?? null
  if (r) { rekaman.delete(n); rekaman.set(n, r); nomor.set(r, n) }
  for (const k of rekaman.keys()) { if (rekaman.size <= REKAMAN_MAKS) break; rekaman.delete(k) }
  return { ...p, rekaman: r }
}
const aturJam = (a: AcuanJam) => { acuan = a; jam.laju = a.laju; jam.t = langkahJam(jam.t, a, saatIni(), 0) }

self.onmessage = ({ data: p }: MessageEvent<KePekerja>) => {
  if (p.jenis === 'mulai') {
    aturLingkungan(p.lingkungan); aturJam(p.jam); jam.t = p.jam.t; lalu = saatIni()
    try {
      if (typeof requestAnimationFrame === 'undefined') throw new Error('tanpa requestAnimationFrame')
      inti = pasang(p.kanvas, { ...buka(p.props), jam }, { w: p.w, h: p.h }, (k) => kirim(k.jenis === 'bingkai' ? { ...k, rekaman: k.rekaman ? nomor.get(k.rekaman) ?? null : null } : k), {
        majukanJam() { const s = saatIni(); jam.t = langkahJam(jam.t, acuan, s, Math.min(0.1, (s - lalu) / 1000)); lalu = s },
      })
    } catch (e) { kirim({ jenis: 'tak-sanggup', sebab: String(e) }) }
  } else if (p.jenis === 'jam') aturJam(p.jam)
  else if (p.jenis === 'isi') inti?.terima({ jenis: 'props', props: buka(p.props) })
  else if (p.jenis === 'buang') { inti?.buang(); self.close() }
  else inti?.terima(p)
}
