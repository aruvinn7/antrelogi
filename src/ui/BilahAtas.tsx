import { gunakanKeadaan } from '../keadaan'
import { identitas } from '../konten/identitas'
import { alamatPos, alamatTur } from './tautan'
import { bukaDialog } from './dialogKeadaan'
import { Merek } from './Merek'

export const NAVIGASI = [
  { hash: '#ringkasan', nama: 'Tur', halaman: 'tur' },
  { hash: '#simulator', nama: 'Simulator', halaman: 'simulator' },
  { hash: '#metodologi', nama: 'Cara menghitung', halaman: 'metodologi' },
] as const

export function BilahAtas() {
  const halaman = gunakanKeadaan((s) => s.halaman)
  const tur = gunakanKeadaan(alamatTur)
  const pos = gunakanKeadaan((s) => s.pos)
  const dariSimulator = gunakanKeadaan((s) => s.terminal === 'simulator')
  return (
    <header className="bilah-atas">
      <a className="merek" href="#ringkasan" aria-label={`${identitas.produk}, ke halaman awal`}>
        <Merek />
      </a>
      <nav aria-label="Utama" className="nav-lebar">
        {NAVIGASI.filter((n) => n.halaman !== 'simulator').map((n) => (
          // "Tur" kembali ke pos terakhir, bukan mengulang dari awal
          <a key={n.hash} href={n.halaman === 'tur' ? tur : n.hash} aria-current={halaman === n.halaman ? 'page' : undefined}>
            {n.nama}
          </a>
        ))}
        <button type="button" onClick={() => bukaDialog({ jenis: 'istilah' })}>
          Istilah
        </button>
      </nav>
      {/* Simulator adalah ajakan utamanya; dari sana tombol yang sama membawa kembali ke tur */}
      <div className="bilah-kanan">
        <button type="button" className="bilah-tanya" onClick={() => bukaDialog({ jenis: 'pintasan' })} aria-label="Tombol keyboard">
          ?
        </button>
        <a className="tombol utama" href={halaman === 'simulator' ? tur : dariSimulator ? alamatPos(pos) : '#simulator'}>
          {halaman === 'simulator' ? 'Kembali ke tur' : 'Buka simulator'}
        </a>
      </div>
      <button type="button" className="tombol ikon nav-sempit" aria-label="Menu" onClick={() => bukaDialog({ jenis: 'menu' })}>
        <svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </header>
  )
}
