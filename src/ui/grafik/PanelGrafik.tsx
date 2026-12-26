import { useEffect, useState } from 'react'
import { teksGrafik } from '../../konten/grafik'
import type { PosTur } from '../../konten/naskah'
import { Pilihan } from './alat'
import { Checkin } from './Checkin'
import { muatData } from './data'
import { Datang } from './Datang'
import { Gate } from './Gate'
import './grafik.css'
import type { DataGrafik } from './hitung'
import { JumlahLoket } from './JumlahLoket'
import { Jadwal } from './Jadwal'
import { Keamanan } from './Keamanan'
import { Kepekaan } from './Kepekaan'
import { Koper } from './Koper'

const TAMPAK = {
  peka: [{ id: 'utama', label: 'Pasang perbaikan' }, { id: 'kedua', label: 'Kalau asumsinya meleset' }],
  loket: [{ id: 'utama', label: 'Kapan loketnya kurang' }, { id: 'kedua', label: 'Berapa loket yang cukup' }],
} as const
export type Muatan = { [P in PosTur]: { pos: P; data: DataGrafik[P] } }[PosTur]

/** `pilih` = pilihan di kartu tur, menjadi keadaan awal grafiknya. */
export function Gambar({ pilih, ...m }: Muatan & { pilih?: string | undefined }) {
  switch (m.pos) {
    case 'datang': return <Datang data={m.data} pilih={pilih} />
    case 'checkin': return <Checkin data={m.data} pilih={pilih} />
    case 'jadwal': return <Jadwal data={m.data} pilih={pilih} />
    case 'keamanan': return <Keamanan pilih={pilih} />
    case 'koper': return <Koper data={m.data} pilih={pilih} />
    case 'gate': return <Gate data={m.data} pilih={pilih} />
  }
}

export default function PanelGrafik({ pos, pilih }: { pos: PosTur; pilih?: string }) {
  const [muatan, setMuatan] = useState<Muatan | 'gagal' | null>(null)
  const [coba, setCoba] = useState(0)
  useEffect(() => {
    let aktif = true
    muatData(pos).then((data) => aktif && setMuatan({ pos, data } as Muatan), () => aktif && setMuatan('gagal'))
    return () => { aktif = false }
  }, [pos, coba])
  const teks = teksGrafik[pos]
  const [tampak, setTampak] = useState<'utama' | 'kedua'>('utama')
  const jenis = teks.peka ? 'peka' : teks.loket ? 'loket' : null
  const kedua = jenis && tampak === 'kedua' ? jenis : null
  return (
    <div className="g-badan">
      <div className="g-kiri">
        {jenis ? <Pilihan label="Bagian grafik" pilihan={TAMPAK[jenis]} nilai={tampak} ubah={setTampak} /> : null}
        {kedua === 'peka' ? <Kepekaan /> : kedua === 'loket' ? <JumlahLoket /> : muatan === 'gagal' ? (
          <div className="g-tunggu" role="alert">
            <p>Grafiknya gagal dihitung.</p>
            <button type="button" className="tombol utama" onClick={() => { setMuatan(null); setCoba(coba + 1) }}>Coba lagi</button>
          </div>
        ) : muatan ? <Gambar {...muatan} pilih={pilih} /> : (
          <div className="g-tunggu" role="status"><p>Menghitung grafiknya</p></div>
        )}
      </div>
      <section className="g-baca" aria-label="Cara membaca">
        <h3>Cara membacanya</h3>
        {((kedua && teks[kedua]) ?? teks.baca).map((b) => <p key={b}>{b}</p>)}
        <p className="kecil">{teks.dasar}</p>
      </section>
    </div>
  )
}
