import { useEffect, useRef, type ReactNode } from 'react'
import { gunakanKeadaan } from '../keadaan'
import { tabelAsumsi, tabelValidasi } from '../konten/asumsi'
import { angka, orang, rataOrang } from '../konten/format'
import { adaPembuat, pembuat, type Pembuat } from '../konten/identitas'
import { ALUR, buatMetodologi, DAFTAR_BAGIAN } from '../konten/metodologi'
import type { BagianMetode } from '../konten/naskah'
import { temuan } from '../konten/temuan'
import { bukaDialog } from './dialogKeadaan'

const isi = buatMetodologi(temuan)
const Luar = ({ s }: { s: { nama: string; url: string } }) => (
  <a href={s.url} target="_blank" rel="noreferrer">
    {s.nama}
  </a>
)

export function Metodologi() {
  const bagian = gunakanKeadaan((s) => s.bagian)
  const pos = gunakanKeadaan((s) => s.pos)
  const awal = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const tujuan = bagian ? document.getElementById(`bagian-${bagian}`) : awal.current
    tujuan?.scrollIntoView({ block: 'start' })
    tujuan?.focus({ preventScroll: true })
  }, [bagian])

  return (
    <div className="metodologi">
      <nav aria-label="Daftar isi">
        <a className="tombol" href={`#${pos}`}>
          Kembali ke terminal
        </a>
        <ol>
          {DAFTAR_BAGIAN.map((b) => (
            <li key={b.id}>
              <a href={`#metodologi/${b.id}`} aria-current={bagian === b.id ? 'true' : undefined}>
                {b.judul}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <article>
        <h1 className="judul besar" ref={awal} tabIndex={-1}>
          Cara angkanya dihitung
        </h1>
        <Bagian id="ringkasan">
          <p>{isi.ringkasan}</p>
        </Bagian>
        <Bagian id="alur">
          <Alur nama="Penumpang" tahap={ALUR.penumpang} />
          <Alur nama="Koper" tahap={ALUR.koper} />
          <p>{isi.alur}</p>
        </Bagian>
        <Bagian id="masukan">
          <p>{isi.masukan}</p>
          <TabelAsumsi />
        </Bagian>
        <Bagian id="rumus">
          {isi.rumus.map((r) => (
            <section key={r.nama} className="rumus">
              <h3>{r.nama}</h3>
              <p>{r.kalimat}</p>
              <p className="persamaan">{r.rumus}</p>
              <p className="kecil">
                {r.contoh} {r.sumber ? <Luar s={r.sumber} /> : null}
              </p>
            </section>
          ))}
        </Bagian>
        <Bagian id="banding">
          <Daftar isi={isi.banding} />
        </Bagian>
        <Bagian id="peka">
          <p>{isi.peka.pembuka}</p>
          <TabelPeka />
          <p>{isi.peka.simpulan}</p>
          <p>{isi.peka.rentang}</p>
          <p>{isi.peka.petugas}</p>
        </Bagian>
        <Bagian id="uji">
          <p>{isi.uji}</p>
          <TabelUji />
        </Bagian>
        <Bagian id="batasan">
          <Daftar isi={isi.batasan} />
          <p>
            {isi.batasanSumber.teks} <Luar s={isi.batasanSumber.sumber} />
          </p>
        </Bagian>
        <Bagian id="visual">
          <p>{isi.visual}</p>
        </Bagian>
        {adaPembuat ? (
          <Bagian id="pembuat">
            <IsiPembuat p={pembuat} />
          </Bagian>
        ) : null}
        <button type="button" className="tombol" onClick={() => bukaDialog({ jenis: 'istilah' })}>
          Buka daftar istilah
        </button>
      </article>
    </div>
  )
}

/** Hanya baris yang sudah diisi pemilik. */
export const IsiPembuat = ({ p }: { p: Pembuat }) => (
  <dl className="pembuat">
    {(['nama', 'peran', 'alat'] as const).map((k) =>
      p[k] ? (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{p[k]}</dd>
        </div>
      ) : null,
    )}
    {p.kontak ? (
      <div>
        <dt>kontak</dt>
        <dd>
          <a href={p.kontak.tautan}>{p.kontak.label}</a>
        </dd>
      </div>
    ) : null}
  </dl>
)

const TabelPeka = () => (
  <div className="gulir-tabel" tabIndex={0} role="region" aria-label="Tabel kepekaan">
    <table>
      <thead>
        <tr>
          <th scope="col">Rata-rata orang terlambat</th>
          <th scope="col">Kondisi awal</th>
          <th scope="col">Jadwal baru</th>
          <th scope="col">Jadwal + tempat baki</th>
        </tr>
      </thead>
      <tbody>
        {isi.peka.skenario.map(({ id, nama, baris: b }) => (
          <tr key={id}>
            <th scope="row">{nama}</th>
            <td>{orang(b.awal.rata)}</td>
            <td>{rataOrang(b.jadwal)}</td>
            <td>{rataOrang(b.jadwalBaki)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

const Daftar = ({ isi }: { isi: string[] }) => (
  <ul>
    {isi.map((b) => (
      <li key={b}>{b}</li>
    ))}
  </ul>
)

const Alur = ({ nama, tahap }: { nama: string; tahap: string[] }) => (
  <>
    <h3>{nama}</h3>
    <ol className="alur">
      {tahap.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ol>
  </>
)

const TabelAsumsi = () => (
  <div className="gulir-tabel" tabIndex={0} role="region" aria-label="Tabel nilai masukan">
    <table>
      <thead>
        <tr>
          <th scope="col">Hal</th>
          <th scope="col">Nilai</th>
          <th scope="col">Dasar</th>
        </tr>
      </thead>
      {tabelAsumsi.map((k) => (
        <tbody key={k.judul}>
          <tr>
            <th scope="rowgroup" colSpan={3} className="kelompok">
              {k.judul}
            </th>
          </tr>
          {k.baris.map((b) => (
            <tr key={b.hal}>
              <th scope="row">{b.hal}</th>
              <td>{b.nilai}</td>
              <td>
                {b.dasar === 'S' && b.sumber ? <Luar s={b.sumber} /> : 'Asumsi'}
                {b.dasar === 'A' && b.catatan ? (
                  <span className="kecil blok">
                    {b.catatan}
                    {b.sumber ? (
                      <>
                        : <Luar s={b.sumber} />
                      </>
                    ) : null}
                  </span>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  </div>
)

const TabelUji = () => (
  <div className="gulir-tabel" tabIndex={0} role="region" aria-label="Tabel uji kewajaran">
    <table>
      <thead>
        <tr>
          <th scope="col">Uji</th>
          <th scope="col">Mesin</th>
          <th scope="col">Rumus</th>
          <th scope="col">Selisih</th>
        </tr>
      </thead>
      <tbody>
        {tabelValidasi.map((v) => (
          <tr key={v.uji}>
            <th scope="row">{v.uji}</th>
            <td>{angka(v.mesin, 1)}</td>
            <td>{angka(v.teori, 1)}</td>
            <td>{angka((Math.abs(v.mesin - v.teori) / v.teori) * 100, 1)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

function Bagian({ id, children }: { id: BagianMetode; children: ReactNode }) {
  return (
    <section className="bagian" aria-labelledby={`bagian-${id}`}>
      <h2 id={`bagian-${id}`} tabIndex={-1}>
        {DAFTAR_BAGIAN.find((b) => b.id === id)!.judul}
      </h2>
      {children}
    </section>
  )
}
