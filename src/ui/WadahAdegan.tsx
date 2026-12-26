import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type KeyboardEvent } from 'react'
import type { PropsAdegan, Tampilan } from '../adegan/tipe'
import { adeganGagal, aturMode3d, gunakanKeadaan, jamAdegan, naskah, seret } from '../keadaan'
import type { Lantai, PosId } from '../konten/naskah'
import { jedaCoba, muatUlangHalaman } from './cobaLagi'
import { Kerangka } from './Kerangka'
import { PenangkapGalat } from './PenangkapGalat'
import { alamatMode, menuju } from './tautan'
import './penanda.css'

/**
 * Adegan 3D dimuat malas dari src/adegan/Panggung.tsx (ekspor bawaan, PropsAdegan).
 * Selama belum siap, kerangka terminal yang tampil. Bila gagal, kerangkanya tetap di sana dan adegan dicoba lagi sampai berhasil.
 */
const muatAdegan = () => import('../adegan/Panggung') as Promise<{ default: ComponentType<PropsAdegan> }>
const BATAS_LAMA = 8000
const TAMPILAN: Record<Lantai, Tampilan> = { keduanya: 'keduanya', l2: 'lantai2', l1: 'lantai1' }

/** Titik bernomor di terminal: di simulator membuka pos simulator, di tur membuka pos tur. */
const pilihPos = (pos: PosId) => menuju(alamatMode(pos))
const siap = () => aturMode3d('siap')

type Gerak = 'dekat' | 'jauh' | 'kiri' | 'kanan' | 'atas' | 'bawah' | 'putar-kiri' | 'putar-kanan' | 'awal'
const kamera = (detail: Gerak) => window.dispatchEvent(new CustomEvent('giliran:kamera', { detail }))
const TOMBOL: Record<string, Gerak> = { ArrowLeft: 'kiri', ArrowRight: 'kanan', ArrowUp: 'atas', ArrowDown: 'bawah', '+': 'dekat', '=': 'dekat', '-': 'jauh', q: 'putar-kiri', e: 'putar-kanan', '0': 'awal' }
const FOKUS = {
  tabIndex: 0,
  role: 'group',
  'aria-label': 'Terminal 3D. Panah menggeser, Q dan E memutar, plus dan minus memperbesar, 0 mengembalikan.',
  onKeyDown: (e: KeyboardEvent) => {
    const gerak = e.target === e.currentTarget && !e.ctrlKey && !e.metaKey ? TOMBOL[e.key.toLowerCase()] ?? TOMBOL[e.key] : undefined
    if (!gerak) return
    e.preventDefault()
    kamera(gerak)
  },
}
const TOMBOL_KAMERA: { gerak: Gerak; nama: string; d: string }[] = [
  { gerak: 'dekat', nama: 'Perbesar', d: 'M10 4v12M4 10h12' },
  { gerak: 'jauh', nama: 'Perkecil', d: 'M4 10h12' },
  { gerak: 'putar-kiri', nama: 'Putar ke kiri', d: 'M4 4v4h4M4.6 8A6.2 6.2 0 1 1 4 12' },
  { gerak: 'putar-kanan', nama: 'Putar ke kanan', d: 'M16 4v4h-4M15.4 8A6.2 6.2 0 1 0 16 12' },
  { gerak: 'awal', nama: 'Kembali ke posisi awal', d: 'M3.5 9.5L10 4l6.5 5.5M5.5 8.5V16h9V8.5' },
]

const KUNCI_PANDUAN = 'giliran-panduan'
/** detik */
const LAMA_PANDUAN = 8
/** Tiga gerakan kamera, sekali saja untuk pengunjung baru. Hilang begitu adegan disentuh, posnya berganti, atau sudah cukup lama terlihat. */
function Panduan() {
  const [buka, setBuka] = useState(() => {
    try {
      return localStorage.getItem(KUNCI_PANDUAN) !== '1'
    } catch {
      return true
    }
  })
  const pos = gunakanKeadaan((s) => s.pos)
  const posAwal = useRef(pos)
  useEffect(() => {
    if (!buka) return
    const tutup = () => {
      setBuka(false)
      try {
        localStorage.setItem(KUNCI_PANDUAN, '1')
      } catch {
        /* penyimpanan diblokir: tampil lagi lain kali */
      }
    }
    if (pos !== posAwal.current) return tutup()
    addEventListener('giliran:disentuh', tutup)
    // Hanya detik yang benar-benar terlihat yang dihitung
    let sisa = LAMA_PANDUAN
    const detak = setInterval(() => {
      if (!document.hidden && --sisa <= 0) tutup()
    }, 1000)
    return () => {
      removeEventListener('giliran:disentuh', tutup)
      clearInterval(detak)
    }
  }, [buka, pos])
  if (!buka) return null
  const sentuh = matchMedia('(pointer: coarse)').matches
  const isi = sentuh ? [['1 jari', 'geser'], ['2 jari', 'perbesar, putar']] : [['Seret', 'geser'], ['Gulir', 'perbesar'], ['Klik kanan + seret', 'putar']]
  return (
    <div className="panduan">
      <dl>
        {isi.map(([a, b]) => (
          <div key={a}>
            <dt>{a}</dt>
            <dd>{b}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="tombol" onClick={() => dispatchEvent(new Event('giliran:disentuh'))}>
        Mengerti
      </button>
    </div>
  )
}

export function WadahAdegan() {
  const mode = gunakanKeadaan((s) => s.mode3d)
  const ringkasan = gunakanKeadaan((s) => (s.pos === 'ringkasan' ? naskah.pembuka.adegan : naskah.pos[s.pos].adegan))
  const [mulai, setMulai] = useState(false)
  const [lama, setLama] = useState(false)
  // React mengingat pemuatan yang gagal, jadi percobaan baru memakai pembungkus baru
  const [{ Panggung }, setPemuat] = useState(() => ({ Panggung: lazy(muatAdegan) }))
  const [percobaan, setPercobaan] = useState(0)
  const cobaLagi = () => {
    setPemuat({ Panggung: lazy(muatAdegan) })
    setPercobaan((n) => n + 1)
    aturMode3d('memuat')
  }
  const galat = gunakanKeadaan((s) => s.galat3d)
  const gagalKe = gunakanKeadaan((s) => s.gagalKe)
  const [kerangka, setKerangka] = useState(true)
  const adegan = useRef<HTMLDivElement>(null)

  // Adegan bisa dimuat ulang setelah konteks WebGL hilang
  if (mode !== 'siap' && !kerangka) setKerangka(true)
  if (mode === 'siap' && lama) setLama(false)

  // Pindah waktu atau kondisi: adegan memudar masuk, supaya orang tidak tampak melompat
  useEffect(
    () =>
      gunakanKeadaan.subscribe((s, l) => {
        if (seret.aktif && s.rekaman === l.rekaman) return
        if (Math.abs(s.jam - l.jam) < 20 && (s.rekaman === l.rekaman || !l.rekaman)) return
        adegan.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: s.gerakDikurangi ? 0 : 600, easing: 'ease-out' })
      }),
    [],
  )

  useEffect(() => {
    // Teks dan kerangka tampil dulu, baru berkas 3D diunduh
    const t = setTimeout(() => setMulai(true), 200)
    const l = setTimeout(() => setLama(true), BATAS_LAMA)
    return () => {
      clearTimeout(t)
      clearTimeout(l)
    }
  }, [percobaan])

  useEffect(() => {
    if (mode !== 'gagal' || !galat) return
    let batal = false
    const coba = async () => {
      if (galat === 'muat' && gagalKe >= 3 && (await muatUlangHalaman())) return
      if (!batal) cobaLagi()
    }
    const jeda = jedaCoba(galat, gagalKe)
    const t = jeda === null ? 0 : setTimeout(() => void coba(), jeda)
    // Jaringan pulih atau tab dibuka lagi: jangan menunggu giliran
    const kembali = () => { if (!document.hidden) void coba() }
    addEventListener('online', kembali)
    document.addEventListener('visibilitychange', kembali)
    return () => {
      batal = true
      clearTimeout(t)
      removeEventListener('online', kembali)
      document.removeEventListener('visibilitychange', kembali)
    }
  }, [mode, galat, gagalKe])

  // Kegagalan pertama diperbaiki diam-diam; sesudahnya pengunjung diberi tahu
  const bantuan = mode === 'siap' || gagalKe < 2 ? null : galat === 'webgl' ? '3D belum bisa tampil. Nyalakan akselerasi grafis di pengaturan browser.' : 'Terminal 3D belum termuat. Dicoba lagi otomatis.'

  return (
    <div className="wadah-adegan" data-mode={mode}>
      <p className="sr">{ringkasan}</p>
      {mulai && mode !== 'gagal' ? (
        <div className="adegan" ref={adegan} {...(mode === 'siap' ? FOKUS : null)}>
          <PenangkapGalat key={percobaan} ganti={() => null} onGalat={() => adeganGagal('muat')}>
            <Suspense fallback={null}>
              <Adegan Panggung={Panggung} />
            </Suspense>
          </PenangkapGalat>
        </div>
      ) : null}
      {mode === 'siap' ? (
        <>
          <div className="kamera" role="group" aria-label="Kamera">
            {TOMBOL_KAMERA.map((t) => (
              <button key={t.gerak} type="button" aria-label={t.nama} title={t.nama} onClick={() => kamera(t.gerak)}>
                <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={t.d} />
                </svg>
              </button>
            ))}
          </div>
          <Panduan />
        </>
      ) : null}
      {kerangka ? <Kerangka pesan={bantuan ? null : lama ? 'Sebentar lagi, terminalnya masih dimuat' : 'Menyiapkan terminal'} selesai={mode === 'siap'} hilang={() => setKerangka(false)} /> : null}
      {bantuan ? (
        <div className="status-adegan" role="status">
          <p>{bantuan}</p>
          <button type="button" className="tombol" onClick={cobaLagi}>
            Coba lagi
          </button>
        </div>
      ) : null}
    </div>
  )
}

function Adegan({ Panggung }: { Panggung: ComponentType<PropsAdegan> }) {
  const rekaman = gunakanKeadaan((s) => s.rekaman)
  const lantai = gunakanKeadaan((s) => s.lantai)
  const pos = gunakanKeadaan((s) => s.pos)
  const kurangiGerak = gunakanKeadaan((s) => s.gerakDikurangi)
  const musim = gunakanKeadaan((s) => s.musim)
  const cahaya = gunakanKeadaan((s) => s.cahaya)
  return <Panggung rekaman={rekaman} musim={musim} cahaya={cahaya} tampilan={TAMPILAN[lantai]} pos={pos} jam={jamAdegan} kurangiGerak={kurangiGerak} onSiap={siap} onGagal={adeganGagal} onPilihPos={pilihPos} />
}
