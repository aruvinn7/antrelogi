import { useRef, useState, type KeyboardEvent } from 'react'
import { aturSakelar, gunakanKeadaan, kendaliOpsi, naskah, opsiTur, putarBukti, tebak } from '../keadaan'
import { orang } from '../konten/format'
import { adaPembuat } from '../konten/identitas'
import { URUTAN, type Naskah, type PosTur } from '../konten/naskah'
import { kendaliAwal } from '../konten/simulator'
import { jawabanCheckin, judulPengganti, syarat } from '../konten/syarat'
import { temuan } from '../konten/temuan'
import { DialogGrafik, siapkanGrafik } from './Dialog'
import { bukaDialog } from './dialogKeadaan'
import { akanTertimpa, DialogUbah } from './DialogUbah'
import { gunakanFokusJudul, Lembar } from './Lembar'
import { alamatPos, bagikan, tulisTautan } from './tautan'
import { Batang, Kemajuan, Panah, Teks } from './Teks'

/** Satu titik untuk satu orang terlambat: yang memudar adalah yang tertolong. Jumlahnya dari temuan. */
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
        <>
          <RancanganTersimpan />
          <div className="navigasi-pos aksi-pembuka">
            <a className="tombol utama besar" href="#datang">
              Mulai tur
              <Panah d="M4 10h12m-5-5l5 5-5 5" />
            </a>
            <a className="tautan" href="#simulator">
              Langsung coba simulator
            </a>
          </div>
        </>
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
  const tebakan = gunakanKeadaan((s) => s.tebakan)
  const bertanya = !!n.pilihan && tebakan === null
  const ref = gunakanFokusJudul(`${pos}${bertanya}`)
  return (
    <>
      <Lembar kaki={<KakiTur pos={pos} bertanya={bertanya} />}>
        <Kemajuan pos={pos} alamat={(p) => `#${p}`} label="Pos tur" />
        <h1 className="judul" ref={ref} tabIndex={-1}>
          {n.judul}
        </h1>
        {bertanya ? <TebakDulu n={n} /> : <IsiPos pos={pos} n={n} tebakan={n.pilihan ? tebakan : null} />}
      </Lembar>
      <DialogGrafik />
      <DialogUbah pos={pos} />
    </>
  )
}

function TebakDulu({ n }: { n: Naskah }) {
  const [pilih, setPilih] = useState<number | null>(null)
  // Panah hanya memindahkan pilihan; Spasi, Enter, atau ketukan yang menjawab.
  const lewatPanah = useRef(false)
  const tekan = (e: KeyboardEvent) => {
    lewatPanah.current = e.key.startsWith('Arrow')
    if ((e.key === 'Enter' || e.key === ' ') && pilih !== null) {
      e.preventDefault()
      tebak(pilih)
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
        <legend className="sr">{n.judul}</legend>
        {n.pilihan!.map((p, i) => (
          <label key={p}>
            <input
              type="radio"
              name="tebakan"
              checked={pilih === i}
              onChange={() => {
                setPilih(i)
                if (!lewatPanah.current) tebak(i)
              }}
            />
            <span>{p}</span>
          </label>
        ))}
      </fieldset>
      <button type="button" className="tautan" onClick={() => tebak('lewati')}>
        Lihat jawabannya
      </button>
    </>
  )
}

/** Masalah, Coba, Pelajaran. */
export function IsiPos({ pos, n, tebakan }: { pos: PosTur; n: Naskah; tebakan: number | 'lewati' | null }) {
  const benar = jawabanCheckin(temuan)
  const opsi = gunakanKeadaan((s) => opsiTur(s, pos))!
  const { coba, pelajaran } = n
  return (
    <>
      {typeof tebakan === 'number' ? <p className="balasan">{tebakan === benar ? 'Tebakanmu tepat.' : `Tebakanmu: ${n.pilihan![tebakan]}. Hasil simulasi: ${n.pilihan![benar]}.`}</p> : null}
      <p className="masalah">
        <Teks>{n.masalah}</Teks>
        {pos === 'koper' ? (
          <>
            {' '}
            <button type="button" className="istilah" onClick={() => putarBukti(pos)}>
              Ulangi
            </button>
          </>
        ) : null}
      </p>
      <section className="coba" aria-labelledby={`coba-${pos}`}>
        <div className="coba-kepala">
          <h2 id={`coba-${pos}`}>{coba.ajakan}</h2>
          <a
            className="tombol"
            href={tulisTautan(pos, kendaliOpsi(opsi))}
            onClick={(e) => {
              if (!akanTertimpa(pos)) return
              e.preventDefault()
              bukaDialog({ jenis: 'ubah' })
            }}
          >
            Ubah sendiri
          </a>
        </div>
        <Batang angka={coba.angka} satuan={coba.satuan} nilai={opsi.id} pilih={(id) => aturSakelar(pos, id)} />
        {coba.catatan ? <p className="catatan">{coba.catatan}</p> : null}
      </section>
      <section className="pelajaran" aria-labelledby={`pelajaran-${pos}`}>
        <h2 id={`pelajaran-${pos}`}>{syarat[pos](temuan) ? pelajaran.judul : judulPengganti[pos](temuan)}</h2>
        <p>
          <strong>{pelajaran.konsep}.</strong> <Teks>{pelajaran.arti}</Teks>
        </p>
        <p className="contoh">{pelajaran.contoh}</p>
      </section>
      <div className="lanjutan">
        <button type="button" className="tombol" aria-haspopup="dialog" onPointerEnter={siapkanGrafik} onFocus={siapkanGrafik} onClick={() => bukaDialog({ jenis: 'grafik', pos })}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="currentColor">
            <path d="M3 11h3.5v6H3zM8.25 7h3.5v10h-3.5zM13.5 3H17v14h-3.5z" />
          </svg>
          Grafiknya
        </button>
        <details>
          <summary>Penjelasan lengkap</summary>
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
      </div>
      {n.saran ? (
        <section className="saran" aria-labelledby="judul-saran">
          <h2 id="judul-saran">{n.saran.judul}</h2>
          <p><strong>{n.saran.isi}</strong></p>
          <p className="kecil">{n.saran.dasar}</p>
        </section>
      ) : null}
      {pos === 'gate' ? <Rangkuman /> : null}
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

/** Enam konsep dari tur ini, satu baris tiap pos. */
const Rangkuman = () => (
  <details className="rangkuman">
    <summary>Enam hal dari tur ini</summary>
    <ol>
      {URUTAN.map((p) => {
        const { konsep, judul } = naskah.pos[p].pelajaran
        return (
          <li key={p}>
            <a href={`#${p}`}>{konsep}</a>
            <span>{syarat[p](temuan) ? judul : judulPengganti[p](temuan)}</span>
          </li>
        )
      })}
    </ol>
  </details>
)

/** Rancangan dari simulator tidak hilang selama pengunjung di tur. */
function RancanganTersimpan() {
  const ada = gunakanKeadaan((s) => !kendaliAwal(s.kendali))
  const pos = gunakanKeadaan((s) => s.pos)
  return ada ? (
    <p className="tersimpan">
      Rancanganmu tersimpan. <a href={alamatPos(pos)}>Buka lagi</a>
    </p>
  ) : null
}

function KakiTur({ pos, bertanya }: { pos: PosTur; bertanya: boolean }) {
  const i = URUTAN.indexOf(pos)
  const lanjut = URUTAN[i + 1]
  const opsi = gunakanKeadaan((s) => opsiTur(s, pos))!
  const dipilih = gunakanKeadaan((s) => s.sakelar[pos] !== undefined)
  const awal = temuan.T5.nilai.awal.rata
  const { sakelar } = naskah.pos[pos].coba
  const punya = gunakanKeadaan((s) => !kendaliAwal(s.kendali))
  // Akhir tur membuka rancangan yang sudah ada. Bila belum ada, perbaikannya dibawa: yang dipilih di sini, atau semuanya bila belum memilih
  const akhir = punya ? alamatPos('ringkasan') : tulisTautan('ringkasan', kendaliOpsi(dipilih ? opsi : sakelar.at(-1)!))
  return (
    <>
      <RancanganTersimpan />
      <div className="navigasi-pos">
        <a className="tombol ikon" href={`#${URUTAN[i - 1] ?? 'ringkasan'}`} aria-label="Kembali">
          <Panah d="M16 10H4m5-5l-5 5 5 5" />
        </a>
        {bertanya ? null : (
          <p className="kaki-terlambat" aria-live="polite">
            <span>Terlambat</span>
            <span className="awal-kini">
              {Math.round(opsi.terlambat) === Math.round(awal) ? null : (
                <>
                  <span className="sr">Awalnya </span>
                  <s>{orang(awal)}</s>
                  <Panah d="M3 10h13m-5-5l5 5-5 5" />
                  <span className="sr">menjadi </span>
                </>
              )}
              <b key={opsi.id}>{orang(opsi.terlambat)}</b>
            </span>
          </p>
        )}
        <a className="tombol utama besar" href={lanjut ? `#${lanjut}` : akhir} title={lanjut ? naskah.pos[lanjut].nama : undefined}>
          <span>{lanjut ? <>Lanjut<span className="sr">: {naskah.pos[lanjut].nama}</span></> : <>Simulator<span className="sr">, rancang terminalmu sendiri</span></>}</span>
          <Panah d="M4 10h12m-5-5l5 5-5 5" />
        </a>
      </div>
    </>
  )
}
