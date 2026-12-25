/** Enam batang loket per jam. Ditarik dengan tetikus atau jari, digeser dengan tombol panah, atau ditambah-kurangi. */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ubahKendali } from '../../keadaan'
import { angka } from '../../konten/format'
import { jamBlok, kebutuhan } from '../../konten/papan'
import { jamPetugasAwal, LOKET_JAM, loketTiapJam } from '../../konten/simulator'
import { jamPetugasKendali } from '../../mesin/turunan'
import type { Hasil, Kendali } from '../../mesin/tipe'
import { Langkah } from './bagian'

const { min, maks, jumlah } = LOKET_JAM
const batasi = (n: number) => Math.max(min, Math.min(maks, n))
const rentangJam = (i: number) => `${jamBlok(i * 2)}–${jamBlok(i * 2 + 2)}`

export function EditorLoket({ k, h }: { k: Kendali; h: Hasil | null }) {
  const loket = loketTiapJam(k)
  const butuh = h ? kebutuhan(h) : null
  const skala = Math.max(maks, ...(butuh ?? [])) + 1
  const butuhJam = (i: number) => (butuh ? Math.max(butuh[i * 2]!, butuh[i * 2 + 1]!) : 0)
  const [pilih, setPilih] = useState(1)
  const [tarik, setTarik] = useState(false)
  const bidang = useRef<HTMLDivElement>(null)
  const atur = (i: number, n: number, gerak = '') => {
    setPilih(i)
    if (batasi(n) === loket[i]) return
    ubahKendali({ jadwal: 'sendiri', loketJam: loket.map((v, j) => (j === i ? batasi(n) : v)) }, gerak)
  }
  const dariPenunjuk = (e: PointerEvent) => {
    const r = bidang.current!.getBoundingClientRect()
    const i = Math.max(0, Math.min(jumlah - 1, Math.floor(((e.clientX - r.left) / r.width) * jumlah)))
    atur(i, Math.round(((r.bottom - e.clientY) / r.height) * skala), 'petugas')
  }
  const lepas = () => setTarik(false)
  const tombol = (e: KeyboardEvent, i: number) => {
    const n = { ArrowUp: loket[i]! + 1, ArrowRight: loket[i]! + 1, ArrowDown: loket[i]! - 1, ArrowLeft: loket[i]! - 1, PageUp: loket[i]! + 2, PageDown: loket[i]! - 2, Home: min, End: maks }[e.key]
    if (n === undefined || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    atur(i, n)
  }
  const jam = jamPetugasKendali(k)
  const beda = jam - jamPetugasAwal
  const tinggi = (n: number) => `${(100 * n) / skala}%`
  return (
    <div className="editor">
      <p className="editor-jam" data-lebih={beda > 0 ? '' : undefined} aria-live="polite">
        <b>{angka(jam)}</b> dari {jamPetugasAwal} jam petugas
        {h?.jamLembur ? <small>+ {angka(h.jamLembur, 1)} lembur</small> : null}
        <span>{beda === 0 ? 'pas' : `${angka(Math.abs(beda))} ${beda > 0 ? 'lebih banyak' : 'lebih sedikit'}`}</span>
      </p>
      <div
        className="editor-bidang"
        ref={bidang}
        data-tarik={tarik ? '' : undefined}
        onPointerDown={(e) => {
          if (e.button) return
          e.currentTarget.setPointerCapture(e.pointerId)
          setTarik(true)
          dariPenunjuk(e)
        }}
        onPointerMove={(e) => tarik && dariPenunjuk(e)}
        onPointerUp={lepas}
        onLostPointerCapture={lepas}
      >
        {loket.map((n, i) => (
          <div
            key={i}
            className="editor-kolom"
            role="slider"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label={`Loket buka pukul ${rentangJam(i)}`}
            aria-valuemin={min}
            aria-valuemax={maks}
            aria-valuenow={n}
            aria-valuetext={`${n} loket${butuh ? `, butuh ${butuhJam(i)}` : ''}`}
            data-pilih={i === pilih ? '' : undefined}
            onFocus={() => setPilih(i)}
            onKeyDown={(e) => tombol(e, i)}
          >
            <span className="editor-batang" style={{ height: tinggi(n) }} />
            {butuh
              ? [0, 1].map((s) => {
                  const b = butuh[i * 2 + s]!
                  return (
                    <span key={s} className="editor-butuh" style={{ left: `${s * 50}%`, height: tinggi(b) }}>
                      {b > n ? <span style={{ height: `${(100 * (b - n)) / b}%` }} /> : null}
                    </span>
                  )
                })
              : null}
          </div>
        ))}
      </div>
      <div className="editor-sumbu" aria-hidden="true">
        {loket.map((n, i) => (
          <span key={i} data-pilih={i === pilih ? '' : undefined}>
            <b>{n}</b>
            {jamBlok(i * 2)}
          </span>
        ))}
      </div>
      <ul className="g-legenda">
        <li><span className="g-kunci" style={{ background: 'var(--color-muda)' }} />Loket buka</li>
        <li><span className="g-kunci garis" style={{ background: 'var(--color-tinta)' }} />Dibutuhkan</li>
        <li><span className="g-kunci" style={{ background: 'var(--color-koral)' }} />Kurang</li>
      </ul>
      <Langkah nama={`Loket pukul ${jamBlok(pilih * 2)}`} {...(butuh ? { keterangan: `butuh ${butuhJam(pilih)}` } : {})} nilai={loket[pilih]!} min={min} maks={maks} ubah={(n) => atur(pilih, n)} />
    </div>
  )
}
