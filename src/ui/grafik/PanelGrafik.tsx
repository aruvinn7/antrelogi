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
import { Jadwal } from './Jadwal'
import { Keamanan } from './Keamanan'
import { Kepekaan } from './Kepekaan'
import { Koper } from './Koper'

const TAMPAK = [{ id: 'utama', label: 'Pasang perbaikan' }, { id: 'peka', label: 'Kalau asumsinya meleset' }] as const
type Muatan = { [P in PosTur]: { pos: P; data: DataGrafik[P] } }[PosTur]

export function Gambar(m: Muatan) {
  switch (m.pos) {
    case 'datang': return <Datang data={m.data} />
    case 'checkin': return <Checkin data={m.data} />
    case 'jadwal': return <Jadwal data={m.data} />
    case 'keamanan': return <Keamanan />
    case 'koper': return <Koper data={m.data} />
    case 'gate': return <Gate data={m.data} />
  }
}

export default function PanelGrafik({ pos }: { pos: PosTur }) {
  const [muatan, setMuatan] = useState<Muatan | 'gagal' | null>(null)
  const [coba, setCoba] = useState(0)
  useEffect(() => {
    let aktif = true
    muatData(pos).then((data) => aktif && setMuatan({ pos, data } as Muatan), () => aktif && setMuatan('gagal'))
    return () => { aktif = false }
  }, [pos, coba])
  const teks = teksGrafik[pos]
  const [tampak, setTampak] = useState<'utama' | 'peka'>('utama')
  const peka = tampak === 'peka' ? teks.peka : undefined
  return (
    <div className="g-badan">
      <div className="g-kiri">
        {teks.peka ? <Pilihan label="Bagian grafik" pilihan={TAMPAK} nilai={tampak} ubah={setTampak} /> : null}
        {peka ? <Kepekaan /> : muatan === 'gagal' ? (
          <div className="g-tunggu" role="alert">
            <p>Grafiknya gagal dihitung.</p>
            <button type="button" className="tombol utama" onClick={() => { setMuatan(null); setCoba(coba + 1) }}>Coba lagi</button>
          </div>
        ) : muatan ? <Gambar {...muatan} /> : (
          <div className="g-tunggu" role="status"><p>Menghitung grafiknya</p></div>
        )}
      </div>
      <section className="g-baca" aria-label="Cara membaca">
        <h3>Cara membacanya</h3>
        {(peka ?? teks.baca).map((b) => <p key={b}>{b}</p>)}
        <p className="kecil">{teks.dasar}</p>
      </section>
    </div>
  )
}
