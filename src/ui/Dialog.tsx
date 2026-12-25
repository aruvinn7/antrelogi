import { lazy, Suspense, useDeferredValue, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { gunakanKeadaan, naskah } from '../keadaan'
import { adaPembuat } from '../konten/identitas'
import { cariIstilah, KETERANGAN_CONTOH, saringIstilah, type Istilah } from '../konten/glosarium'
import { teksGrafik } from '../konten/grafik'
import { NAVIGASI } from './BilahAtas'
import { bukaDialog, gunakanDialog, tutupDialog } from './dialogKeadaan'
import { DAFTAR_TOMBOL, simpanPintasan } from './pintasan'

/** <dialog> bawaan: fokus terkurung, Esc menutup, dan fokus kembali ke pemicunya. */
function Kotak({ buka, kelas, label, gaya, children }: { buka: boolean; kelas: string; label: string; gaya?: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (buka && !d.open) d.showModal()
    if (!buka && d.open) d.close()
  }, [buka])
  return (
    <dialog ref={ref} className={`dialog ${kelas}`} aria-label={label} style={gaya} onClose={() => buka && tutupDialog()} onClick={(e) => e.target === e.currentTarget && tutupDialog()}>
      {buka ? <div className="dialog-isi">{children}</div> : null}
    </dialog>
  )
}

const Kepala = ({ judul, atas }: { judul: string; atas?: string }) => (
  <header className="dialog-kepala">
    <div>
      <h2>{judul}</h2>
      {atas ? <p className="kecil">Konsep: {atas}</p> : null}
    </div>
    <button type="button" className="tombol ikon" aria-label="Tutup" onClick={tutupDialog}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  </header>
)

const muatPanel = () => import('./grafik/PanelGrafik')
const PanelGrafik = lazy(muatPanel)
/** Dipanggil saat tombolnya disentuh, supaya grafiknya sudah siap ketika dialog terbuka. */
export const siapkanGrafik = () => void muatPanel().catch(() => undefined)

export function DialogGrafik() {
  const pos = gunakanDialog((s) => (s.dialog?.jenis === 'grafik' ? s.dialog.pos : null))
  return (
    <Kotak buka={!!pos} kelas="dialog-grafik" label={pos ? teksGrafik[pos].judul : 'Grafik'}>
      {pos ? (
        <>
          <Kepala judul={teksGrafik[pos].judul} atas={naskah.pos[pos].pelajaran.konsep} />
          <Suspense fallback={<p className="kecil" role="status">Menyiapkan grafik</p>}>
            <PanelGrafik key={pos} pos={pos} />
          </Suspense>
        </>
      ) : null}
    </Kotak>
  )
}

const namaLengkap = (g: Istilah) => (g.lain ? `${g.nama} (${g.lain})` : g.nama)

export function DialogIstilahKecil() {
  const d = gunakanDialog((s) => s.dialog)
  const kecil = d?.jenis === 'istilah-kecil' ? d : null
  const isi = kecil ? cariIstilah(kecil.id) : undefined
  return (
    <Kotak buka={!!isi} kelas="dialog-kecil" label={isi?.nama ?? 'Istilah'} gaya={kecil ? ({ '--x': `${kecil.x}px`, '--y': `${kecil.y}px` } as CSSProperties) : undefined}>
      {isi ? (
        <>
          <Kepala judul={namaLengkap(isi)} />
          <p>{isi.arti}</p>
          <p className="kecil">Contoh: {isi.contoh}</p>
          <button type="button" className="tautan" onClick={() => bukaDialog({ jenis: 'istilah' })}>
            Semua istilah
          </button>
        </>
      ) : null}
    </Kotak>
  )
}

export function PanelIstilah() {
  const buka = gunakanDialog((s) => s.dialog?.jenis === 'istilah')
  return (
    <Kotak buka={buka} kelas="dialog-samping" label="Istilah">
      <Kepala judul="Istilah" />
      <DaftarIstilah />
    </Kotak>
  )
}

export function DaftarIstilah({ awal = '' }: { awal?: string }) {
  const [kata, setKata] = useState(awal)
  const daftar = saringIstilah(useDeferredValue(kata))
  return (
    <>
      <label className="cari">
        <span>Cari istilah</span>
        <input type="search" value={kata} onChange={(e) => setKata(e.target.value)} autoComplete="off" />
      </label>
      {daftar.length ? (
        <>
          <p className="kecil">{KETERANGAN_CONTOH}</p>
          <dl className="glosarium">
            {daftar.map((g) => (
              <div key={g.id}>
                <dt>{namaLengkap(g)}</dt>
                <dd>{g.arti}</dd>
                <dd className="kecil">Contoh: {g.contoh}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <div role="status">
          <p>Tidak ada istilah itu.</p>
          <button type="button" className="tombol" onClick={() => setKata('')}>
            Hapus pencarian
          </button>
        </div>
      )}
    </>
  )
}

export function DialogPintasan() {
  const buka = gunakanDialog((s) => s.dialog?.jenis === 'pintasan')
  const nyala = gunakanKeadaan((s) => s.pintasan)
  return (
    <Kotak buka={buka} kelas="dialog-tengah" label="Tombol keyboard">
      <Kepala judul="Tombol keyboard" />
      <dl className="daftar-tombol">
        {DAFTAR_TOMBOL.map(([k, arti]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{arti}</dd>
          </div>
        ))}
      </dl>
      <label className="centang">
        <input type="checkbox" checked={nyala} onChange={(e) => simpanPintasan(e.target.checked)} />
        Pakai pintasan huruf dan angka
      </label>
    </Kotak>
  )
}

export function DialogMenu() {
  const buka = gunakanDialog((s) => s.dialog?.jenis === 'menu')
  return (
    <Kotak buka={buka} kelas="dialog-samping" label="Menu">
      <Kepala judul="Menu" />
      <nav className="menu" aria-label="Menu">
        {NAVIGASI.map((n) => (
          <a key={n.hash} href={n.hash} onClick={tutupDialog}>
            {n.nama}
          </a>
        ))}
        <button type="button" onClick={() => bukaDialog({ jenis: 'istilah' })}>
          Istilah
        </button>
        {adaPembuat ? (
          <a href="#metodologi/pembuat" onClick={tutupDialog}>
            Tentang pembuat
          </a>
        ) : null}
        <button type="button" onClick={() => bukaDialog({ jenis: 'pintasan' })}>
          Tombol keyboard
        </button>
      </nav>
    </Kotak>
  )
}
