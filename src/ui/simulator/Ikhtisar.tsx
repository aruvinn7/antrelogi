/** Halaman depan simulator: satu angka hasil, papan enam pos, lalu titik mulainya. */
import { gunakanKeadaan, mulaiDari, naskah, urungkan } from '../../keadaan'
import { URUTAN } from '../../konten/naskah'
import { ARTI_STATUS, sebab, STATUS, teksJamPetugas, tersendat, UKURAN } from '../../konten/papan'
import { kendaliTantangan, PRESET, presetCocok, TANTANGAN, teksSimulator, type Tantangan } from '../../konten/simulator'
import { KENDALI_AWAL, type Kendali } from '../../mesin/tipe'
import { gunakanFokusJudul, Lembar } from '../Lembar'
import { alamatPos, bagikan } from '../tautan'
import { AwalKini, Gagal, gunakanBanding, gunakanTunda, TandaStatus, type Banding } from './bagian'
import { nilai, posTantangan } from './tantangan'

export function Ikhtisar() {
  const k = gunakanKeadaan((s) => s.kendali)
  const b = gunakanBanding()
  return <IsiIkhtisar k={k} b={b} />
}

export function IsiIkhtisar({ k, b }: { k: Kendali; b: Banding }) {
  const ref = gunakanFokusJudul('simulator')
  const redup = gunakanTunda(b.usang && !b.gagal)
  const { awal, kini } = b
  const preset = presetCocok(k)
  return (
    <Lembar
      kelas="simulator"
      kaki={
        <div className="navigasi-pos">
          <TombolUrungkan />
          <button type="button" className="tombol" disabled={!b.berubah} onClick={() => mulaiDari(KENDALI_AWAL)}>Dari awal</button>
          <button type="button" className="tombol" onClick={() => void bagikan()}>Bagikan</button>
        </div>
      }
    >
      <h1 className="judul kecilan" ref={ref} tabIndex={-1}>Rancang terminalmu</h1>
      <section className="utama-hasil" aria-label="Hasil" data-redup={redup ? '' : undefined} aria-busy={b.usang}>
        <h2>Penumpang ketinggalan pesawat</h2>
        <p className="angka-besar">{awal && kini ? <AwalKini awal={awal.terlambat} kini={kini.terlambat} satuan="orang" berubah={b.berubah} /> : <span aria-hidden="true">–</span>}</p>
        <p aria-live="polite" className="sebab">{b.gagal ? null : awal && kini && !redup ? sebab(awal, kini, k, b.berubah) : teksSimulator.menghitung}</p>
        {kini ? <p className="kecil">{teksJamPetugas(k, redup ? null : kini)}</p> : null}
      </section>
      {b.gagal ? <Gagal adaHasil={!!awal} /> : null}
      <Papan b={b} redup={redup} />
      <details className="arti-status">
        <summary>Arti Lancar, Padat, dan Macet</summary>
        <dl>
          {URUTAN.map((p) => <div key={p}><dt>{naskah.pos[p].nama}</dt><dd>{ARTI_STATUS[p]}</dd></div>)}
        </dl>
      </details>
      <label className="preset">
        <span>Mulai dari</span>
        <select value={preset?.id ?? ''} onChange={(e) => mulaiDari(PRESET.find((p) => p.id === e.target.value)!.kendali)}>
          {preset ? null : <option value="" disabled>Rancanganmu</option>}
          {PRESET.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
        </select>
      </label>
      <section className="tantangan" aria-labelledby="judul-tantangan">
        <h2 id="judul-tantangan">Tantangan</h2>
        <ul>
          {TANTANGAN.map((t) => <KartuTantangan key={t.id} t={t} k={k} b={b} />)}
        </ul>
        <p className="kecil">{teksSimulator.jamPetugas}</p>
      </section>
    </Lembar>
  )
}

function Papan({ b, redup }: { b: Banding; redup: boolean }) {
  const { awal, kini } = b
  const macet = kini ? tersendat(kini) : null
  return (
    <nav className="papan" aria-label="Pos simulator" data-redup={redup ? '' : undefined}>
      <ol>
        {URUTAN.map((pos, i) => {
          const u = UKURAN[pos][0]
          return (
            <li key={pos} data-tersendat={macet === pos ? '' : undefined}>
              <a href={alamatPos(pos)}>
                <span className="papan-nomor">{i + 1}</span>
                <span className="papan-nama">
                  <strong>{naskah.pos[pos].nama}</strong>
                  <small>{u.nama}</small>
                  {macet === pos ? <em>Paling tersendat</em> : null}
                </span>
                {awal && kini ? (
                  <>
                    <AwalKini awal={u.ambil(awal)} kini={u.ambil(kini)} satuan={u.satuan} berubah={b.berubah} />
                    <TandaStatus status={STATUS[pos](kini)} />
                  </>
                ) : (
                  <span className="sr">{teksSimulator.menghitung}</span>
                )}
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

const Centang = ({ sudah }: { sudah: boolean }) => (
  <svg className="centang-bulat" data-sudah={sudah ? '' : undefined} viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">
    <circle cx="10" cy="10" r="8.6" />
    {sudah ? <path d="M6 10.4l2.8 2.7L14.2 7.4" /> : null}
  </svg>
)

function KartuTantangan({ t, k, b }: { t: Tantangan; k: Kendali; b: Banding }) {
  const aktif = gunakanKeadaan((s) => s.tantangan === t.id)
  const pernah = gunakanKeadaan((s) => s.selesai.includes(t.id))
  const kurang = aktif ? nilai(t, k, b.kini, b.usang) : undefined
  const sudah = kurang === null || pernah
  const buka = aktif && kurang !== null && b.kini ? posTantangan(t, k, b.kini) : null
  return (
    <li data-aktif={aktif ? '' : undefined} aria-current={aktif ? 'true' : undefined}>
      <Centang sudah={sudah} />
      <div>
        <strong>{t.nama}</strong>
        <p>{t.tujuan}</p>
        {kurang === null || (pernah && !aktif) ? <p className="berhasil"><b>Berhasil.</b> {t.pelajaran}</p> : kurang ? <p>Sekarang: {kurang}.</p> : null}
      </div>
      {aktif ? null : (
        <button type="button" className="tombol" aria-label={`${pernah ? 'Ulangi' : 'Coba'} tantangan ${t.nama}`} onClick={() => mulaiDari(kendaliTantangan(t), t.id)}>{pernah ? 'Ulangi' : 'Coba'}</button>
      )}
      {buka ? <a className="tombol utama" href={alamatPos(buka)}>Buka {naskah.pos[buka].nama}</a> : null}
    </li>
  )
}

/** Tujuan tantangan ikut terbaca di setiap pos selama dikerjakan. */
export function BarisTantangan() {
  const id = gunakanKeadaan((s) => s.tantangan)
  const k = gunakanKeadaan((s) => s.kendali)
  const b = gunakanBanding()
  const t = TANTANGAN.find((x) => x.id === id)
  if (!t) return null
  const kurang = nilai(t, k, b.kini, b.usang)
  return (
    <a className="baris-tantangan" href={alamatPos('ringkasan')} aria-live="polite">
      <Centang sudah={kurang === null} />
      <span><b>{t.nama}:</b> {kurang === null ? 'berhasil, lihat pelajarannya' : (kurang ?? t.tujuan)}</span>
    </a>
  )
}

export function TombolUrungkan({ ikon }: { ikon?: boolean }) {
  const ada = gunakanKeadaan((s) => s.riwayat.length > 0)
  return ikon ? (
    <button type="button" className="tombol ikon" aria-label="Urungkan" title="Urungkan" disabled={!ada} onClick={urungkan}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4L3.5 7.5 7 11M4 7.5h7.5a4.5 4.5 0 0 1 0 9H7" /></svg>
    </button>
  ) : (
    <button type="button" className="tombol" disabled={!ada} onClick={urungkan}>Urungkan</button>
  )
}
