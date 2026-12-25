import type { MouseEvent, ReactNode } from 'react'
import { aturLantai, gunakanKeadaan } from '../keadaan'
import { cariIstilah } from '../konten/glosarium'
import { polos, type AngkaBesar, type Lantai } from '../konten/naskah'
import { bukaDialog } from './dialogKeadaan'

const POLA = /\[\[([^|\]]+)\|([^\]]+)\]\]/g

/** "X-ray" tidak dipenggal di tanda hubungnya. */
const rapat = (s: string, kunci: number): ReactNode[] =>
  s.split(/(X-ray)/).map((p, i) => (p === 'X-ray' ? (
    <span key={`${kunci}-${i}`} className="rapat">
      {p}
    </span>
  ) : p))

/** Mengubah [[teks|id]] menjadi istilah yang bisa ditekan. */
export function Teks({ children }: { children: string }) {
  const hasil: ReactNode[] = []
  let akhir = 0
  for (const m of children.matchAll(POLA)) {
    hasil.push(...rapat(children.slice(akhir, m.index), m.index), <TombolIstilah key={m.index} teks={m[1]!} id={m[2]!} />)
    akhir = m.index + m[0].length
  }
  hasil.push(...rapat(children.slice(akhir), -1))
  return <>{hasil}</>
}

function TombolIstilah({ teks, id }: { teks: string; id: string }) {
  if (!cariIstilah(id)) return <>{teks}</>
  const buka = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    bukaDialog({ jenis: 'istilah-kecil', id, x: r.left, y: r.bottom })
  }
  return (
    <button type="button" className="istilah" aria-haspopup="dialog" onClick={buka}>
      {teks}
    </button>
  )
}

/** Batang pembanding. Batang ber-id bisa ditekan untuk memutar kondisinya di terminal. */
export function Batang({ angka, satuan, nilai, pilih }: { angka: AngkaBesar[]; satuan: string; nilai?: string; pilih?: (id: string) => void }) {
  const paling = Math.max(...angka.map((a) => a.besar), 1e-9)
  const isi = (a: AngkaBesar) => (
    <>
      <span className="batang-nama">{a.label}</span>
      <span className="batang-angka">{a.nilai}</span>
      <span className="batang-jalur" aria-hidden="true">
        <span style={{ width: `${Math.max(1.5, (100 * a.besar) / paling)}%` }} />
      </span>
    </>
  )
  return (
    <div className="batang" role="group" aria-label={polos(satuan)}>
      <p className="batang-judul">
        <Teks>{satuan}</Teks>
      </p>
      {angka.map((a) =>
        pilih && a.id ? (
          <button key={a.label} type="button" className="batang-baris" data-baik={a.baik ? '' : undefined} aria-pressed={nilai === a.id} onClick={() => pilih(a.id!)}>
            {isi(a)}
          </button>
        ) : (
          <div key={a.label} className="batang-baris" data-baik={a.baik ? '' : undefined}>
            {isi(a)}
          </div>
        ),
      )}
    </div>
  )
}

export function Segmen<T extends string>({ label, pilihan, nilai, ubah, tampilkanLabel, mati }: { label: string; pilihan: readonly { id: T; label: string }[]; nilai: T; ubah: (id: T) => void; tampilkanLabel?: boolean; mati?: boolean }) {
  return (
    <div className="segmen-bungkus">
      {tampilkanLabel ? <span aria-hidden="true">{label}</span> : null}
      <div className="segmen" role="group" aria-label={label}>
        {pilihan.map((p) => (
          <button key={p.id} type="button" aria-pressed={p.id === nilai} disabled={mati} onClick={() => ubah(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const PILIHAN_LANTAI: { id: Lantai; label: string }[] = [
  { id: 'keduanya', label: 'Semua' },
  { id: 'l2', label: 'Lantai 2' },
  { id: 'l1', label: 'Lantai 1' },
]
export function PemilihLantai() {
  const lantai = gunakanKeadaan((s) => s.lantai)
  return (
    <div className="pemilih-lantai">
      <Segmen label="Lantai yang ditampilkan" pilihan={PILIHAN_LANTAI} nilai={lantai} ubah={aturLantai} />
    </div>
  )
}
