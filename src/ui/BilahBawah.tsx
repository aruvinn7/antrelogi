import { geserJam, gunakanKeadaan, jedaAtauPutar } from '../keadaan'
import { jam } from '../konten/format'
import { MOMEN, momenDekat } from '../konten/momen'

export function BilahBawah() {
  return (
    <div className="bilah-bawah">
      <PengaturWaktu />
      <SkalaWarna />
      <p className="keterangan-data">
        <strong>Data simulasi.</strong>{' '}
        <span className="hanya-lebar">
          Bandara dan maskapai fiktif. <a href="#metodologi/pembuat">Tentang pembuat</a>
        </span>
      </p>
    </div>
  )
}

function PengaturWaktu() {
  const menitKe = gunakanKeadaan((s) => Math.floor(s.jam / 60))
  const jeda = gunakanKeadaan((s) => s.jeda)
  const rekaman = gunakanKeadaan((s) => s.rekaman)
  const gagal = gunakanKeadaan((s) => s.statusRekaman === 'gagal')
  const dekat = momenDekat(menitKe * 60)
  return (
    <div className="waktu">
      <button type="button" className="tombol ikon utama bulat" aria-label={jeda ? 'Jalankan' : 'Jeda'} disabled={!rekaman} onClick={jedaAtauPutar}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="currentColor">
          {jeda ? <path d="M6 3.5v13l11-6.5z" /> : <path d="M5 3.5h3.5v13H5zM11.5 3.5H15v13h-3.5z" />}
        </svg>
      </button>
      <output aria-live="off">{jam(menitKe * 60)}</output>
      <div className="momen" role="group" aria-label="Pilih waktu">
        {MOMEN.map((m) => (
          <button key={m.t} type="button" disabled={!rekaman} aria-pressed={m === dekat} onClick={() => geserJam(m.t)}>
            <span>{m.nama}</span>
            <small>{jam(m.t)}</small>
          </button>
        ))}
      </div>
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
