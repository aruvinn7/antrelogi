import { gunakanKeadaan, jedaAtauPutar } from '../keadaan'
import { jam, orang } from '../konten/format'
import { adaPembuat } from '../konten/identitas'
import { kendaliAwal, samaKendali } from '../konten/simulator'
import { Teks } from './Teks'
import { GrafikJam } from './GrafikJam'

export function BilahBawah() {
  return (
    <div className="bilah-bawah">
      <PengaturWaktu />
      <SkalaWarna />
      <p className="keterangan-data">
        <strong>Data simulasi.</strong>{' '}
        <PagiContoh />
        <span className="hanya-lebar fiktif">
          Bandara dan maskapai fiktif.
          {adaPembuat ? <a href="#metodologi/pembuat"> Tentang pembuat</a> : null}
        </span>
      </p>
    </div>
  )
}

/** Yang diputar satu pagi, sedangkan angka panelnya rata-rata: bedanya disebut bila lebih dari sepersepuluh. */
export function tulisPagiContoh(sepagi: number, rata: number | null): string {
  const beda = rata !== null && Math.round(rata) !== sepagi && Math.abs(sepagi - rata) > 0.1 * rata
  return beda ? `Satu pagi contoh: ${orang(sepagi)} terlambat, rata-ratanya ${orang(rata)}.` : 'Satu pagi contoh.'
}
function PagiContoh() {
  const teks = gunakanKeadaan((s) => {
    if (s.terminal !== 'simulator' || !s.rekaman) return null
    const awal = kendaliAwal(s.rekaman.kendali)
    const hasil = awal ? s.hasilAwal : s.hasilUntuk && samaKendali(s.hasilUntuk, s.rekaman.kendali) ? s.hasil : null
    return tulisPagiContoh(s.rekaman.terlambat.reduce((a, b) => a + b, 0), hasil?.terlambat ?? null)
  })
  if (!teks) return null
  const [nama, rinci] = teks.split(/(?=:)/)
  return <>{nama}{rinci ? <span className="pagi-rinci"><Teks>{rinci}</Teks></span> : null}</>
}

function PengaturWaktu() {
  const menitKe = gunakanKeadaan((s) => Math.floor(s.jam / 60))
  const jeda = gunakanKeadaan((s) => s.jeda)
  const rekaman = gunakanKeadaan((s) => s.rekaman)
  const gagal = gunakanKeadaan((s) => s.statusRekaman === 'gagal')
  return (
    <div className="waktu">
      <button type="button" className="tombol ikon utama bulat" aria-label={jeda ? 'Jalankan' : 'Jeda'} disabled={!rekaman} onClick={jedaAtauPutar}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="currentColor">
          {jeda ? <path d="M6 3.5v13l11-6.5z" /> : <path d="M5 3.5h3.5v13H5zM11.5 3.5H15v13h-3.5z" />}
        </svg>
      </button>
      <output aria-live="off">{jam(menitKe * 60)}</output>
      <GrafikJam />
      {gagal ? <p className="kecil">Pagi contoh gagal dihitung.</p> : null}
    </div>
  )
}

const SkalaWarna = () => (
  <figure className="skala">
    <figcaption>Warna baju: lama antre</figcaption>
    <div className="skala-warna" aria-hidden="true" />
    <div className="skala-angka">
      <span>baru</span>
      <span>20+ menit</span>
    </div>
  </figure>
)
