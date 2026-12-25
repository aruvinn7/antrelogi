import { useRef, useState, type KeyboardEvent } from 'react'
import { aturSakelar, gunakanKeadaan, naskah, PERLU_TEBAK, putarBukti, tebak } from '../keadaan'
import { adaPembuat } from '../konten/identitas'
import { URUTAN, type Naskah, type PosTur } from '../konten/naskah'
import { jawaban, judulPengganti, syarat } from '../konten/syarat'
import { temuan } from '../konten/temuan'
import { DialogGrafik, siapkanGrafik } from './Dialog'
import { bukaDialog } from './dialogKeadaan'
import { gunakanFokusJudul, Lembar } from './Lembar'
import { bagikan } from './tautan'
import { Batang, Teks } from './Teks'

/** 28 titik untuk 28 orang: yang memudar adalah yang tertolong. Jumlahnya dari temuan. */
function TitikTerlambat() {
  const [awal, akhir] = naskah.pembuka.angka
  const [n, sisa] = [Math.round(awal!.besar), Math.round(akhir!.besar)]
  return (
    <figure className="terlambat">
      <figcaption>{naskah.pembuka.satuan}</figcaption>
      <div className="terlambat-titik" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} data-tertolong={i >= sisa ? '' : undefined} style={{ animationDelay: `${600 + (n - i) * 35}ms` }} />
        ))}
      </div>
      <dl>
        {naskah.pembuka.angka.map((a) => (
          <div key={a.label} data-baik={a.baik ? '' : undefined}>
            <dt>{a.label}</dt>
            <dd>{a.nilai}</dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}

export function KartuPembuka() {
  const n = naskah.pembuka
  const ref = gunakanFokusJudul('ringkasan')
  return (
    <Lembar
      kelas="pembuka"
      kaki={
        <div className="navigasi-pos aksi-pembuka">
          <a className="tombol utama besar" href="#datang">
            Mulai tur
            <Panah d="M4 10h12m-5-5l5 5-5 5" />
          </a>
          <a className="tautan" href="#simulator">
            Langsung coba simulator
          </a>
        </div>
      }
    >
      <h1 className="judul besar" ref={ref} tabIndex={-1}>
        {n.judul}
      </h1>
      <p className="isi-kartu">{n.isi}</p>
      <TitikTerlambat />
      <p className="kecil">{n.catatan}</p>
    </Lembar>
  )
}

export function KartuTur({ pos }: { pos: PosTur }) {
  const n = naskah.pos[pos]
  const tebakan = gunakanKeadaan((s) => s.tebakan[pos])
  const terjawab = tebakan !== undefined || pos !== PERLU_TEBAK
  const ref = gunakanFokusJudul(`${pos}${terjawab}`)
  return (
    <>
      <Lembar kaki={<NavigasiPos pos={pos} />}>
        <Kemajuan pos={pos} />
        <div className="judul-pos">
          {terjawab ? <p className="tanya">{n.pertanyaan}</p> : null}
          <h1 className="judul" ref={ref} tabIndex={-1}>
            {!terjawab ? n.pertanyaan : syarat[pos](temuan) ? n.judul : judulPengganti[pos](temuan)}
          </h1>
        </div>
        {terjawab ? <Temuan pos={pos} n={n} tebakan={tebakan ?? 'lewati'} /> : <TebakDulu pos={pos} n={n} />}
      </Lembar>
      <DialogGrafik />
    </>
  )
}

/** Rute kiri ke kanan seperti alur penumpangnya; tiap perhentian membuka posnya. */
function Kemajuan({ pos }: { pos: PosTur }) {
  const kini = URUTAN.indexOf(pos)
  return (
    <nav className="kemajuan" aria-label="Pos tur">
      <ol>
        {URUTAN.map((p, i) => (
          <li key={p}>
            <a href={`#${p}`} aria-label={`${i + 1} ${naskah.pos[p].nama}`} title={naskah.pos[p].nama} aria-current={i === kini ? 'step' : undefined} data-lewat={i < kini ? '' : undefined}>
              <span>{i + 1}</span>{' '}
              {i === kini ? <strong>{naskah.pos[p].nama}</strong> : null}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function TebakDulu({ pos, n }: { pos: PosTur; n: Naskah }) {
  const [pilih, setPilih] = useState<number | null>(null)
  // Panah hanya memindahkan pilihan; Spasi, Enter, atau ketukan yang menjawab.
  const lewatPanah = useRef(false)
  const tekan = (e: KeyboardEvent) => {
    lewatPanah.current = e.key.startsWith('Arrow')
    if ((e.key === 'Enter' || e.key === ' ') && pilih !== null) {
      e.preventDefault()
      tebak(pos, pilih)
    }
  }
  return (
    <>
      <fieldset
        className="tebakan"
        onKeyDown={tekan}
        onPointerDown={() => {
          lewatPanah.current = false
        }}
      >
        <legend className="sr">{n.pertanyaan}</legend>
        {n.pilihan.map((p, i) => (
          <label key={p}>
            <input
              type="radio"
              name={`tebakan-${pos}`}
              checked={pilih === i}
              onChange={() => {
                setPilih(i)
                if (!lewatPanah.current) tebak(pos, i)
              }}
            />
            <span>{p}</span>
          </label>
        ))}
      </fieldset>
      <button type="button" className="tautan" onClick={() => tebak(pos, 'lewati')}>
        Lihat jawabannya
      </button>
    </>
  )
}

export function Temuan({ pos, n, tebakan }: { pos: PosTur; n: Naskah; tebakan: number | 'lewati' }) {
  const benar = jawaban[pos](temuan)
  const sakelar = gunakanKeadaan((s) => s.sakelar[pos])
  return (
    <>
      {tebakan === 'lewati' ? null : <p className="balasan">{tebakan === benar ? 'Tebakanmu tepat.' : `Tebakanmu: ${n.pilihan[tebakan]}. Hasil simulasi: ${n.pilihan[benar]}.`}</p>}
      {n.isi && syarat[pos](temuan) ? (
        <p className="isi-kartu">
          <Teks>{n.isi}</Teks>
        </p>
      ) : null}
      <Batang angka={n.angka} satuan={n.satuan} nilai={sakelar ?? n.sakelar?.[0]!.id} {...(n.sakelar ? { pilih: (id: string) => aturSakelar(pos, id) } : {})} />
      {n.catatan ? <p className="catatan">{n.catatan}</p> : null}
      <p className="lihat">
        <Teks>{n.lihat}</Teks>
        {pos === 'koper' ? (
          <>
            {' '}
            <button type="button" className="istilah" onClick={() => putarBukti(pos)}>
              Ulangi
            </button>
          </>
        ) : null}
      </p>
      <section className="konsep" aria-labelledby={`konsep-${pos}`}>
        <h2 id={`konsep-${pos}`}>
          <span>Konsep:</span> {n.konsep.nama}
        </h2>
        <p>
          <Teks>{n.konsep.arti}</Teks>
        </p>
        <button type="button" className="tombol" aria-haspopup="dialog" onPointerEnter={siapkanGrafik} onFocus={siapkanGrafik} onClick={() => bukaDialog({ jenis: 'grafik', pos })}>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="currentColor">
            <path d="M3 11h3.5v6H3zM8.25 7h3.5v10h-3.5zM13.5 3H17v14h-3.5z" />
          </svg>
          Lihat grafiknya
        </button>
      </section>
      <details>
        <summary>Penjelasan lengkap</summary>
        <p>
          <strong>Contoh lain:</strong> {n.contoh}
        </p>
        <p>{n.kenapa}</p>
        {n.rincian ? <p>{n.rincian}</p> : null}
        {n.syarat ? (
          <p>
            <Teks>{n.syarat}</Teks>
          </p>
        ) : null}
        <a className="tautan" href={`#metodologi/${n.metode}`}>
          {pos === 'datang' ? 'Lihat asumsinya' : 'Lihat cara menghitungnya'}
        </a>
      </details>
      {pos === 'gate' ? (
        <div className="aksi">
          <button type="button" className="tombol" onClick={() => void bagikan()}>
            Bagikan
          </button>
          {adaPembuat ? (
            <a className="tombol" href="#metodologi/pembuat">
              Tentang pembuat
            </a>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

function NavigasiPos({ pos }: { pos: PosTur }) {
  const i = URUTAN.indexOf(pos)
  const lanjut = URUTAN[i + 1]
  return (
    <div className="navigasi-pos">
      <a className="tombol ikon" href={`#${URUTAN[i - 1] ?? 'ringkasan'}`} aria-label="Kembali">
        <Panah d="M16 10H4m5-5l-5 5 5 5" />
      </a>
      <a className="tombol utama besar" href={`#${lanjut ?? 'simulator'}`}>
        <span>{lanjut ? `Lanjut: ${naskah.pos[lanjut].nama}` : 'Atur terminalmu sendiri'}</span>
        <Panah d="M4 10h12m-5-5l5 5-5 5" />
      </a>
    </div>
  )
}

const Panah = ({ d }: { d: string }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)
