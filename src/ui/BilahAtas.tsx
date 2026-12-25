import { gunakanKeadaan } from '../keadaan'
import { identitas } from '../konten/identitas'
import { alamatNavigasi } from './tautan'
import { bukaDialog } from './dialogKeadaan'
import { Merek } from './Merek'

export const NAVIGASI = [
  { nama: 'Tur', halaman: 'tur' },
  { nama: 'Simulator', halaman: 'simulator' },
  { nama: 'Cara menghitung', halaman: 'metodologi' },
] as const

export function BilahAtas() {
  const halaman = gunakanKeadaan((s) => s.halaman)
  const tur = gunakanKeadaan(alamatNavigasi('tur'))
  const simulator = gunakanKeadaan(alamatNavigasi('simulator'))
  return (
    <header className="bilah-atas">
      <a className="merek" href="#ringkasan" aria-label={`${identitas.produk}, ke halaman awal`}>
        <Merek />
      </a>
      <nav aria-label="Utama" className="nav-lebar">
        {NAVIGASI.filter((n) => n.halaman !== 'simulator').map((n) => (
          // "Tur" kembali ke pos terakhir, bukan mengulang dari awal
          <a key={n.halaman} href={n.halaman === 'tur' ? tur : '#metodologi'} aria-current={halaman === n.halaman ? 'page' : undefined}>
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
        <a className="tombol utama" href={halaman === 'simulator' ? tur : simulator}>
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
