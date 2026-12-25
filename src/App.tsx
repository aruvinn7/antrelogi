import { useEffect } from 'react'
import { gunakanKeadaan, naskah } from './keadaan'
import { identitas } from './konten/identitas'
import { temuan, temuanSah } from './konten/temuan'
import { BilahAtas } from './ui/BilahAtas'
import { BilahBawah } from './ui/BilahBawah'
import { gunakanBukti } from './ui/bukti'
import { DialogIstilahKecil, DialogMenu, DialogPintasan, PanelIstilah } from './ui/Dialog'
import { KartuPembuka, KartuTur } from './ui/KartuTur'
import { Lembar } from './ui/Lembar'
import { Metodologi } from './ui/Metodologi'
import { PanelSimulator } from './ui/PanelSimulator'
import { gunakanMesin } from './ui/pengendaliMesin'
import { PenangkapGalat } from './ui/PenangkapGalat'
import { gunakanPemutar } from './ui/pemutar'
import { gunakanPintasan } from './ui/pintasan'
import { PemilihLantai } from './ui/Teks'
import { WadahAdegan } from './ui/WadahAdegan'

const angkaTerbaca = temuanSah(temuan)

/** Apa pun yang gagal di dalamnya, halaman tidak pernah kosong. */
export const App = () => (
  <PenangkapGalat
    ganti={() => (
      <main className="halaman-gagal" role="alert">
        <h1 className="judul">Halamannya bermasalah</h1>
        <p>Rancanganmu tersimpan. Muat ulang untuk melanjutkan.</p>
        <button type="button" className="tombol utama" onClick={() => location.reload()}>
          Muat ulang
        </button>
      </main>
    )}
  >
    <Situs />
  </PenangkapGalat>
)

function Situs() {
  const halaman = gunakanKeadaan((s) => s.halaman)
  const pos = gunakanKeadaan((s) => s.pos)
  gunakanMesin()
  gunakanBukti()
  gunakanPemutar()
  gunakanPintasan()

  useEffect(() => {
    const judul = halaman === 'simulator' ? (pos === 'ringkasan' ? 'Simulator' : `Simulator: ${naskah.pos[pos].nama}`) : halaman === 'metodologi' ? 'Metodologi' : pos === 'ringkasan' ? naskah.pembuka.judul : naskah.pos[pos].nama
    document.title = `${judul} | ${identitas.produk}`
  }, [halaman, pos])

  const musim = gunakanKeadaan((s) => s.musim)
  const terbuka = halaman !== 'metodologi'
  return (
    <div className="aplikasi" data-musim={musim}>
      <BilahAtas />
      <main className="isi">
        {/* Adegan tetap terpasang di balik metodologi supaya tidak dimuat ulang */}
        <div className="ruang" hidden={!terbuka}>
          {halaman === 'simulator' ? <PanelSimulator /> : !angkaTerbaca ? <AngkaTidakTerbaca /> : pos === 'ringkasan' ? <KartuPembuka /> : <KartuTur key={pos} pos={pos} />}
          <section className="panggung" aria-label="Terminal">
            <PemilihLantai />
            <WadahAdegan />
            <BilahBawah />
          </section>
        </div>
        {terbuka ? null : <Metodologi />}
      </main>
      <PanelIstilah />
      <DialogIstilahKecil />
      <DialogPintasan />
      <DialogMenu />
      <Pesan />
    </div>
  )
}

function AngkaTidakTerbaca() {
  return (
    <Lembar>
      <h1 className="judul">{naskah.pembuka.judul}</h1>
      <p role="alert">Angka temuan belum bisa dimuat.</p>
      <button type="button" className="tombol utama" onClick={() => location.reload()}>
        Coba lagi
      </button>
    </Lembar>
  )
}

function Pesan() {
  const pesan = gunakanKeadaan((s) => s.pesan)
  useEffect(() => {
    if (!pesan) return
    const t = setTimeout(() => gunakanKeadaan.setState({ pesan: null }), 6000)
    return () => clearTimeout(t)
  }, [pesan])
  return (
    <div className="pesan" role="status">
      {pesan ? <p>{pesan}</p> : null}
    </div>
  )
}
