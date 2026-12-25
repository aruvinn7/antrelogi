/** Potongan yang dipakai ikhtisar dan semua pos simulator. */
import { useEffect, useState, type CSSProperties } from 'react'
import { gunakanKeadaan, ubahKendali } from '../../keadaan'
import { NAMA_STATUS, tulis, type Satuan, type Status } from '../../konten/papan'
import { BATAS, kendaliAwal, samaKendali, teksSimulator } from '../../konten/simulator'
import type { Hasil } from '../../mesin/tipe'
import { gunakanLuncur } from '../grafik/alat'
import { hitungUlang } from '../pengendaliMesin'

export interface Banding {
  awal: Hasil | null
  /** hasil terakhir yang selesai dihitung; masih yang lama selama `usang` */
  kini: Hasil | null
  usang: boolean
  berubah: boolean
  gagal: boolean
}
export function gunakanBanding(): Banding {
  const kendali = gunakanKeadaan((s) => s.kendali)
  const awal = gunakanKeadaan((s) => s.hasilAwal)
  const kini = gunakanKeadaan((s) => s.hasil)
  const untuk = gunakanKeadaan((s) => s.hasilUntuk)
  const status = gunakanKeadaan((s) => s.statusHasil)
  return { awal, kini, usang: status !== 'siap' || !untuk || !samaKendali(untuk, kendali), berubah: !kendaliAwal(kendali), gagal: status === 'gagal' }
}

/** Benar setelah `aktif` bertahan 0,3 detik, supaya hitungan cepat tidak berkedip. */
export function gunakanTunda(aktif: boolean) {
  const [lewat, setLewat] = useState(false)
  useEffect(() => {
    if (!aktif) return
    const t = setTimeout(() => setLewat(true), 300)
    return () => {
      clearTimeout(t)
      setLewat(false)
    }
  }, [aktif])
  return lewat
}

/** Angka yang meluncur ke nilai barunya. */
export function Luncur({ n, satuan }: { n: number; satuan: Satuan }) {
  const [kini] = gunakanLuncur([n])
  return <>{tulis(satuan, kini!)}</>
}

const PANAH = 'M3 10h13m-5-5l5 5-5 5'
/** "28 → 12". Sebelum ada perubahan hanya satu angka. */
export function AwalKini({ awal, kini, satuan, berubah }: { awal: number; kini: number; satuan: Satuan; berubah: boolean }) {
  const sama = !berubah || tulis(satuan, awal) === tulis(satuan, kini)
  return (
    <span className="awal-kini">
      {sama ? null : (
        <>
          <span className="sr">Awalnya </span>
          <s>{tulis(satuan, awal)}</s>
          <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d={PANAH} />
          </svg>
          <span className="sr">menjadi </span>
        </>
      )}
      <b><Luncur n={kini} satuan={satuan} /></b>
    </span>
  )
}

/** Bentuknya ikut berbeda, jadi terbaca tanpa warna. */
export const TandaStatus = ({ status }: { status: Status }) => (
  <span className="status" data-status={status}>
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      {status === 'lancar' ? <circle cx="8" cy="8" r="6.2" /> : status === 'padat' ? <path d="M8 1.8l6.7 12H1.3z" /> : <rect x="2" y="2" width="12" height="12" rx="1.5" />}
    </svg>
    {NAMA_STATUS[status]}
  </span>
)

export function Gagal({ adaHasil }: { adaHasil: boolean }) {
  return (
    <div className="galat" role="alert">
      <p>{adaHasil ? teksSimulator.gagalLama : teksSimulator.gagal}</p>
      <button type="button" className="tautan" onClick={hitungUlang}>
        Coba lagi
      </button>
    </div>
  )
}

export function Hitungan({ nama, bidang, nilai }: { nama: string; bidang: 'loket' | 'jalur' | 'baki'; nilai: number }) {
  const { min, maks } = BATAS[bidang]
  return <Langkah nama={nama} nilai={nilai} min={min} maks={maks} ubah={(n) => ubahKendali({ [bidang]: n })} />
}
export function Langkah({ nama, keterangan, nilai, min, maks, ubah }: { nama: string; keterangan?: string; nilai: number; min: number; maks: number; ubah: (n: number) => void }) {
  return (
    <div className="kontrol-baris" role="group" aria-label={nama}>
      <span>
        {nama}
        {keterangan ? <small>{keterangan}</small> : null}
      </span>
      <span className="hitungan">
        <button type="button" className="tombol ikon" aria-label={`Kurangi ${nama.toLowerCase()}`} disabled={nilai <= min} onClick={() => ubah(nilai - 1)}>
          −
        </button>
        <output>{nilai}</output>
        <button type="button" className="tombol ikon" aria-label={`Tambah ${nama.toLowerCase()}`} disabled={nilai >= maks} onClick={() => ubah(nilai + 1)}>
          +
        </button>
      </span>
    </div>
  )
}
export function Geser({ nama, bidang, nilai, teks }: { nama: string; bidang: 'penumpangPersen' | 'datangAwal'; nilai: number; teks: string }) {
  const { min, maks, langkah } = BATAS[bidang]
  return (
    <label className="kontrol-geser" style={{ '--isi': `${(100 * (nilai - min)) / (maks - min)}%` } as CSSProperties}>
      <span>{nama}</span>
      <output>{teks}</output>
      <input type="range" min={min} max={maks} step={langkah} value={nilai} aria-valuetext={teks} onChange={(e) => ubahKendali({ [bidang]: e.target.valueAsNumber }, bidang)} />
    </label>
  )
}
