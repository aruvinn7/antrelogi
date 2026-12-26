import type { MouseEvent, ReactNode } from 'react'
import type { Musim } from '../adegan/tipe'
import { aturLantai, aturCahaya, aturMusim, gunakanKeadaan, naskah } from '../keadaan'
import { cariIstilah } from '../konten/glosarium'
import { polos, URUTAN, type AngkaBesar, type Lantai, type PosId, type PosTur } from '../konten/naskah'
import { bukaDialog } from './dialogKeadaan'

const POLA = /\[\[([^|\]]+)\|([^\]]+)\]\]/g

/** "X-ray" dan "rata-rata" tidak dipenggal di tanda hubungnya. */
const rapat = (s: string, kunci: number): ReactNode[] =>
  s.split(/(X-ray|rata-rata(?:nya)?)/).map((p, i) => (i % 2 ? (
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

export const Panah = ({ d }: { d: string }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

/** Rute kiri ke kanan seperti alur penumpangnya; tiap perhentian membuka posnya. Di simulator didahului ikhtisar, dan namanya sudah menjadi judul. */
export function Kemajuan({ pos, alamat, label, ikhtisar }: { pos: PosTur; alamat: (p: PosId) => string; label: string; ikhtisar?: boolean }) {
  const kini = URUTAN.indexOf(pos)
  return (
    <nav className={ikhtisar ? 'kemajuan ringkas' : 'kemajuan'} aria-label={label}>
      <ol>
        {ikhtisar ? (
          <li>
            <a href={alamat('ringkasan')} aria-label="Ikhtisar" title="Ikhtisar">
              <span>
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="currentColor">
                  <path d="M2 2.5h12v2.6H2zM2 6.7h12v2.6H2zM2 10.9h12v2.6H2z" />
                </svg>
              </span>
            </a>
          </li>
        ) : null}
        {URUTAN.map((p, i) => (
          <li key={p}>
            <a href={alamat(p)} aria-label={`${i + 1} ${naskah.pos[p].nama}`} title={naskah.pos[p].nama} aria-current={i === kini ? 'step' : undefined} data-lewat={i < kini && !ikhtisar ? '' : undefined}>
              <span>{i + 1}</span> {i === kini && !ikhtisar ? <strong>{naskah.pos[p].nama}</strong> : null}
            </a>
          </li>
        ))}
      </ol>
    </nav>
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
const PILIHAN_MUSIM: { id: Musim; label: string; d: string }[] = [
  { id: 'semi', label: 'Semi', d: 'M10 8.2c-2.6-3.9-.6-6 0-6.4.6.4 2.6 2.5 0 6.4M8.3 9.4C3.8 10.7 2.4 8.2 2.2 7.5c.6-.4 3.3-1.5 6.1 1.9M8.9 11.5c-.1 4.7-2.9 5.1-3.7 5-.2-.7-.4-3.5 3.7-5M11.1 11.5c4.1 1.5 3.9 4.3 3.7 5-.8.1-3.6-.3-3.7-5M11.7 9.4c2.8-3.4 5.5-2.3 6.1-1.9-.2.7-1.6 3.2-6.1 1.9M10 11.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2' },
  { id: 'gugur', label: 'Gugur', d: 'M10 18v-5M10 1.8l1.7 3.3 2.4-1-.6 4 3.9-.4-1.8 3.1 1.6 1.3-4.6 1.5.2 1.4L10 13.6l-2.8 1.4.2-1.4-4.6-1.5 1.6-1.3-1.8-3.1 3.9.4-.6-4 2.4 1z' },
]
/** Pilihan di pojok kanan atas adegan: musim, lalu lantai. */
export function PemilihLantai() {
  const lantai = gunakanKeadaan((s) => s.lantai)
  const musim = gunakanKeadaan((s) => s.musim)
  const fajar = gunakanKeadaan((s) => s.cahaya === 'fajar')
  return (
    <div className="pemilih-lantai">
      <div className="segmen pemilih-cahaya">
        <button type="button" aria-label="Suasana fajar" title={fajar ? 'Kembali terang' : 'Suasana fajar, lampu menyala'} aria-pressed={fajar} onClick={() => aturCahaya(fajar ? 'terang' : 'fajar')}>
          <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
            <path d="M2 14.5h16M5 14.5a5 5 0 0 1 10 0M10 3v3M3.8 6.8l1.7 1.7M16.2 6.8l-1.7 1.7M6 17.5h8" />
          </svg>
          <span>Fajar</span>
        </button>
      </div>
      <div className="segmen pemilih-musim" role="group" aria-label="Musim">
        {PILIHAN_MUSIM.map((m) => (
          <button key={m.id} type="button" aria-label={`Musim ${m.label.toLowerCase()}`} title={`Musim ${m.label.toLowerCase()}`} aria-pressed={m.id === musim} onClick={() => aturMusim(m.id)}>
            <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
              <path d={m.d} />
            </svg>
            <span>{m.label}</span>
          </button>
        ))}
      </div>
      <Segmen label="Lantai yang ditampilkan" pilihan={PILIHAN_LANTAI} nilai={lantai} ubah={aturLantai} />
    </div>
  )
}
