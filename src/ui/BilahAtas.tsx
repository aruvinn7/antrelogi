import { gunakanKeadaan } from '../keadaan'
import { identitas } from '../konten/identitas'
import { bukaDialog } from './dialogKeadaan'

export const NAVIGASI = [
  { hash: '#ringkasan', nama: 'Tur', halaman: 'tur' },
  { hash: '#simulator', nama: 'Simulator', halaman: 'simulator' },
  { hash: '#metodologi', nama: 'Cara menghitung', halaman: 'metodologi' },
] as const

export function BilahAtas() {
  const halaman = gunakanKeadaan((s) => s.halaman)
  const pos = gunakanKeadaan((s) => s.pos)
  return (
    <header className="bilah-atas">
      <a className="merek" href="#ringkasan" aria-label={`${identitas.produk}, ke halaman awal`}>
        {identitas.produk}
        <span aria-hidden="true">.</span>
      </a>
      <nav aria-label="Utama" className="nav-lebar">
        {NAVIGASI.map((n) => (
          // "Tur" kembali ke pos terakhir, bukan mengulang dari awal
          <a key={n.hash} href={n.halaman === 'tur' ? `#${pos}` : n.hash} aria-current={halaman === n.halaman ? 'page' : undefined}>
            {n.nama}
          </a>
        ))}
        <button type="button" onClick={() => bukaDialog({ jenis: 'istilah' })}>
          Istilah
        </button>
        <button type="button" onClick={() => bukaDialog({ jenis: 'pintasan' })} aria-label="Tombol keyboard">
          ?
        </button>
      </nav>
      <button type="button" className="tombol ikon nav-sempit" aria-label="Menu" onClick={() => bukaDialog({ jenis: 'menu' })}>
        <svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </header>
  )
}
