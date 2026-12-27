/** Bagian adegan yang tinggal di halaman: kanvas, sentuhan, dan label. Yang menggambar ada di inti.ts, di dalam Worker bila browsernya sanggup. */
import { useEffect, useRef, useState } from 'react'
import type { Rekaman } from '../mesin/tipe'
import { buatLabel, type Label } from './bagian/label'
import { jeda } from './cicil'
import type { OpsiInti } from './inti'
import { bacaLingkungan } from './lingkungan'
import { perluAcuan, type AcuanJam, type BingkaiLabel, type DariPekerja, type Kabar, type KePekerja, type Pesan, type PropsInti, type PropsKirim } from './pesan'
import { sesudahTampil } from '../tampil'
import { pasangSentuh } from './sentuh'
import type { PropsAdegan } from './tipe'

export type { AlatUji } from './inti'
/** Isian OpsiInti hanya untuk halaman uji; bila ada, adegannya berjalan di utas utama. */
export interface PropsPanggung extends PropsAdegan, OpsiInti {}

/** Worker yang dimulai skrip kecil di HTML hasil build (vite.config.ts), sebelum berkas halaman dibaca. `antre` = kabar yang sudah datang; null = gagal dimuat. */
interface Dini { pekerja: Worker; antre: (DariPekerja | null)[] }
declare global { var __panggungDini: Dini | undefined }

const sanggup = () => typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype
let nomorAkhir = 0
const nomor = new WeakMap<Rekaman, number>()
const nomorRekaman = (r: Rekaman) => { let n = nomor.get(r); if (!n) nomor.set(r, (n = ++nomorAkhir)); return n }

interface Sambungan { kirim(p: Pesan): void; buang(): void }
type Terima = (k: Kabar) => void

function lewatPekerja(kanvas: HTMLCanvasElement, props: PropsInti, w: number, h: number, terima: Terima, takSanggup: () => void): Sambungan {
  const dini = globalThis.__panggungDini
  globalThis.__panggungDini = undefined
  const pekerja = dini?.pekerja ?? new Worker(new URL('./pekerja-panggung.ts', import.meta.url), { type: 'module' })
  const kirim = (p: KePekerja, pindah: Transferable[] = []) => pekerja.postMessage(p, pindah), saat = () => performance.timeOrigin + performance.now()
  /** Rekaman terakhir yang dikirim; isinya cukup dikirim sekali, dan Worker mengingat beberapa. */
  const terkirim = new Map<number, Rekaman>()
  const kemas = ({ jam: _, rekaman: r, ...lain }: PropsInti): PropsKirim => {
    if (!r) return { ...lain, rekaman: null }
    const n = nomorRekaman(r), ada = terkirim.delete(n)
    terkirim.set(n, r)
    for (const k of terkirim.keys()) { if (terkirim.size <= 6) break; terkirim.delete(k) }
    return { ...lain, rekaman: ada ? { nomor: n } : { nomor: n, isi: r } }
  }
  let siap = false, mati = false, acuan: AcuanJam = { t: props.jam.t, laju: props.jam.laju, saat: saat() }, detak = 0
  const dengar = (k: DariPekerja | null) => {
    if (mati) return
    if (!k) terima({ jenis: 'gagal', alasan: 'muat' })
    else if (k.jenis === 'tak-sanggup') takSanggup()
    else if (k.jenis === 'bingkai') terima({ ...k, rekaman: k.rekaman === null ? null : terkirim.get(k.rekaman) ?? null })
    else { if (k.jenis === 'siap') siap = true; terima(k) }
  }
  pekerja.onmessage = (e: MessageEvent<DariPekerja>) => dengar(e.data)
  // Galat sesudah tampil tidak menghentikan gambar; sebelum itu berarti berkasnya tidak termuat
  pekerja.onerror = (e) => { e.preventDefault(); console.error(`Worker 3D: ${e.message ?? 'berkas tidak termuat'}`); if (!siap) dengar(null) }
  dini?.antre.forEach(dengar)
  const luar = kanvas.transferControlToOffscreen()
  kirim({ jenis: 'mulai', kanvas: luar, props: kemas(props), jam: acuan, w, h, lingkungan: bacaLingkungan() }, [luar])
  const putar = () => {
    detak = requestAnimationFrame(putar)
    const { t, laju } = props.jam, s = saat()
    if (perluAcuan(acuan, t, laju, s)) { acuan = { t, laju, saat: s }; kirim({ jenis: 'jam', jam: acuan }) }
  }
  detak = requestAnimationFrame(putar)
  return {
    kirim(p) { if (p.jenis === 'props') kirim({ jenis: 'isi', props: kemas({ ...props, ...p.props }) }); else kirim(p) },
    buang() { mati = true; cancelAnimationFrame(detak); kirim({ jenis: 'buang' }); setTimeout(() => pekerja.terminate(), 1000) },
  }
}

/** Browser tanpa OffscreenCanvas, dan halaman uji: adegan yang sama di utas utama. */
function langsung(kanvas: HTMLCanvasElement, props: PropsInti, w: number, h: number, terima: Terima, opsi: OpsiInti, gagal: (alasan: 'webgl' | 'muat') => void): Sambungan {
  let inti: import('./inti').Inti | null = null, mati = false
  const antre: Pesan[] = []
  import('./inti').then(({ pasang }) => {
    if (mati) return
    try { inti = pasang(kanvas, props, { w, h }, terima, opsi) } catch (e) { console.error(e); return gagal('webgl') }
    for (const p of antre) inti.terima(p)
  }, (e) => { console.error(e); if (!mati) gagal('muat') })
  return { kirim(p) { if (inti) inti.terima(p); else antre.push(p) }, buang() { mati = true; inti?.buang() } }
}

interface Hidup { atur(p: PropsInti): void; buang(): void }
function pasangHalaman(wadah: HTMLElement, hamparan: HTMLElement, props: { current: PropsPanggung }, diUtas: boolean, hilang: () => void, takSanggup: () => void): Hidup {
  const kanvas = document.createElement('canvas')
  kanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  kanvas.setAttribute('aria-hidden', 'true')
  wadah.prepend(kanvas)
  const label: Label = buatLabel(hamparan, (pos) => props.current.onPilihPos(pos))
  let rekaman: Rekaman | null = null
  const taruh = (b: BingkaiLabel) => {
    if (b.rekaman && b.rekaman !== rekaman) label.rekaman((rekaman = b.rekaman))
    label.perbarui(b)
  }
  const terima: Terima = (k) => {
    if (k.jenis === 'bingkai') taruh(k)
    else if (k.jenis === 'siap') props.current.onSiap()
    else if (k.alasan === 'hilang') hilang()
    else props.current.onGagal('muat')
  }
  const { rekaman: r, tampilan, pos, musim, cahaya, kurangiGerak, jam, mutuTetap, daftar, onAlat } = props.current
  const isi: PropsInti = { rekaman: r, tampilan, pos, musim, cahaya, kurangiGerak, jam }, w = wadah.clientWidth, h = wadah.clientHeight
  const s = diUtas ? langsung(kanvas, isi, w, h, terima, { mutuTetap, daftar, onAlat }, (a) => props.current.onGagal(a)) : lewatPekerja(kanvas, isi, w, h, terima, takSanggup)

  const pemutus = new AbortController(), { signal } = pemutus
  const pantau = new ResizeObserver(() => s.kirim({ jenis: 'ukuran', w: wadah.clientWidth, h: wadah.clientHeight })); pantau.observe(wadah)
  const diLayar = new IntersectionObserver((e) => s.kirim({ jenis: 'terlihat', ya: e.at(-1)!.isIntersecting })); diLayar.observe(wadah)
  document.addEventListener('visibilitychange', () => s.kirim({ jenis: 'tab', tersembunyi: document.hidden }), { signal })
  if (document.hidden) s.kirim({ jenis: 'tab', tersembunyi: true })
  const disentuh = () => dispatchEvent(new Event('giliran:disentuh'))
  const lepasSentuh = pasangSentuh(wadah, (gerak) => { s.kirim({ jenis: 'kamera', gerak }); disentuh() })
  // Tombol kamera: window.dispatchEvent(new CustomEvent('giliran:kamera', { detail: 'dekat' | 'jauh' | 'kiri' | 'kanan' }))
  addEventListener('giliran:kamera', (e) => { s.kirim({ jenis: 'perintah', gerak: (e as CustomEvent<string>).detail }); disentuh() }, { signal })
  return {
    atur(p) { Object.assign(isi, p); s.kirim({ jenis: 'props', props: p }) },
    buang() { pemutus.abort(); pantau.disconnect(); diLayar.disconnect(); lepasSentuh(); label.buang(); s.buang(); kanvas.remove() },
  }
}

export default function Panggung(p: PropsPanggung) {
  const wadah = useRef<HTMLDivElement>(null), hamparan = useRef<HTMLDivElement>(null), props = useRef(p)
  const hidup = useRef<Hidup | null>(null), putus = useRef<number[]>([]), diUtas = useRef(!!(p.daftar || p.onAlat || p.mutuTetap) || !sanggup())
  const [percobaan, ulang] = useState(0)
  const { rekaman, tampilan, pos, musim, cahaya, kurangiGerak, jam } = p
  useEffect(() => { props.current = p })
  useEffect(() => { hidup.current?.atur({ rekaman, tampilan, pos, musim, cahaya, kurangiGerak, jam }) }, [rekaman, tampilan, pos, musim, cahaya, kurangiGerak, jam])

  useEffect(() => {
    let batal = false, tunda = 0
    const hilang = () => {
      props.current.onGagal('hilang')
      const kini = performance.now()
      putus.current = [...putus.current.filter((t) => kini - t < 120_000), kini]
      // GPU yang sibuk atau baru dihidupkan ulang diberi waktu makin lama; empat kali dalam dua menit berarti tidak sanggup
      const jeda = [800, 3000, 8000][putus.current.length - 1]
      if (jeda === undefined) props.current.onGagal('webgl')
      else tunda = window.setTimeout(() => ulang((n) => n + 1), jeda)
    }
    const takSanggup = () => { diUtas.current = true; ulang((n) => n + 1) }
    // Di luar efek React: pasang-lepas ganda StrictMode tidak sempat membuat dua renderer
    void Promise.all([jeda(), sesudahTampil]).then(() => {
      if (batal || !wadah.current || !hamparan.current) return
      try { hidup.current = pasangHalaman(wadah.current, hamparan.current, props, diUtas.current, hilang, takSanggup) } catch (e) { console.error(e); props.current.onGagal('webgl') }
    })
    return () => { batal = true; clearTimeout(tunda); hidup.current?.buang(); hidup.current = null }
  }, [percobaan])

  return (
    <div ref={wadah} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <div ref={hamparan} style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }} />
    </div>
  )
}
