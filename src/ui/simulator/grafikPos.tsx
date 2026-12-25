/** Satu grafik kecil tiap pos simulator. Semuanya dari Hasil yang sedang berlaku. */
import type { CSSProperties } from 'react'
import { angkaMenit, jam, orang } from '../../konten/format'
import { datangPerJam, jamBlok, LANGKAH_AMAN, langkahTersempit, puncak } from '../../konten/papan'
import type { Hasil } from '../../mesin/tipe'
import { garisJalan, gunakanLuncur, Kanvas, kolom, Kunci } from '../grafik/alat'
import '../grafik/grafik.css'

const JAM_SUMBU = [0, 4, 8, 12]
const SumbuJam = ({ x, y }: { x: (blok: number) => number; y: number }) => JAM_SUMBU.map((b) => (
  <text key={b} x={x(b)} y={y} textAnchor={b === 0 ? 'start' : b === 12 ? 'end' : 'middle'}>{jamBlok(b)}</text>
))

/** Orang berkoper yang datang, lawan kesanggupan loket. */
export function GrafikDatang({ h }: { h: Hasil }) {
  const datang = datangPerJam(h).berkoper
  const { sanggup } = h.pos.checkin
  const nilai = gunakanLuncur([...datang, ...sanggup])
  const d = nilai.slice(0, 12), s = nilai.slice(12)
  const p = puncak(datang)
  const atas = Math.max(...datang, ...sanggup) * 1.12
  return (
    <figure className="g-pos">
      <ul className="g-legenda">
        <Kunci warna="var(--color-muda)">Datang, berkoper</Kunci>
        <Kunci warna="var(--color-koral)">Tidak tertampung</Kunci>
        <Kunci warna="var(--color-tinta)" garis>Sanggup dilayani</Kunci>
      </ul>
      <Kanvas tinggi={() => 132} label={`Orang berkoper yang datang per jam, dibanding kesanggupan loket. Paling ramai pukul ${jamBlok(p)}: datang ${orang(datang[p]!)}, sanggup ${orang(sanggup[p]!)}.`}
        cari={(px, _, l) => {
          const b = Math.min(11, Math.max(0, Math.floor((px / l) * 12)))
          return { x: px, y: 40, isi: <><strong>Pukul {jamBlok(b)}</strong><span>datang {orang(datang[b]!)} per jam</span><span>sanggup {orang(sanggup[b]!)}</span></> }
        }}>
        {(l, t) => {
          const dasar = t - 20
          const x = (b: number) => (b / 12) * l
          const y = (v: number) => dasar - (v / atas) * (dasar - 14)
          return (
            <>
              <line x1={0} x2={l} y1={dasar} y2={dasar} className="g-dasar" />
              {d.map((v, b) => (
                <g key={b}>
                  {v > s[b]! ? <path d={kolom(x(b) + 1.5, y(v), l / 12 - 3, dasar)} fill="var(--color-koral)" /> : null}
                  <path d={kolom(x(b) + 1.5, y(Math.min(v, s[b]!)), l / 12 - 3, dasar, v > s[b]! ? 0 : 4)} fill="var(--color-muda)" />
                </g>
              ))}
              <path d={garisJalan(s.flatMap((v, b): [number, number][] => [[x(b), y(v)], [x(b + 1), y(v)]]))} className="g-butuh" />
              <text x={x(p + 0.5)} y={y(d[p]!) - 5} textAnchor="middle" className="g-angka g-tepi">{orang(datang[p]!)}</text>
              <SumbuJam x={x} y={t - 4} />
            </>
          )
        }}
      </Kanvas>
      <figcaption>Orang per jam</figcaption>
    </figure>
  )
}

/** Panjang antrean check-in sepanjang pagi, awal lawan rancangan. */
export function GrafikAntre({ awal, kini, berubah }: { awal: Hasil; kini: Hasil; berubah: boolean }) {
  const akhir = Math.max(360, ...[awal, kini].map((h) => h.grafik.findLast((g) => g.checkin >= 1)?.menit ?? 0))
  const isi = (h: Hasil) => Array.from({ length: Math.ceil(akhir / 5) + 1 }, (_, i) => h.grafik[i]?.checkin ?? 0)
  const lama = isi(awal), baru = gunakanLuncur(isi(kini))
  const p = puncak(isi(kini)), pl = puncak(lama)
  const atas = Math.max(20, ...lama, ...isi(kini)) * 1.18
  const teks = (n: number, i: number) => `${orang(n)} orang, pukul ${jam(i * 300)}`
  return (
    <figure className="g-pos">
      <ul className="g-legenda">
        <Kunci warna="var(--color-laut)" garis>{berubah ? 'Rancanganmu' : 'Kondisi awal'}</Kunci>
        {berubah ? <Kunci warna="#9fb1ba" garis>Kondisi awal</Kunci> : null}
      </ul>
      <Kanvas tinggi={() => 132} label={`Panjang antrean check-in. ${berubah ? `Awalnya paling panjang ${teks(lama[pl]!, pl)}. Rancanganmu` : 'Paling panjang'} ${teks(isi(kini)[p]!, p)}.`}
        cari={(px, _, l) => {
          const i = Math.min(baru.length - 1, Math.max(0, Math.round((px / l) * (baru.length - 1))))
          return { x: px, y: 40, isi: <><strong>{orang(isi(kini)[i]!)} orang</strong><span>pukul {jam(i * 300)}</span>{berubah ? <span>awalnya {orang(lama[i]!)}</span> : null}</> }
        }}>
        {(l, t) => {
          const dasar = t - 20
          const x = (i: number) => (i / (baru.length - 1)) * l
          const y = (v: number) => dasar - (v / atas) * (dasar - 4)
          const garis = garisJalan(baru.map((v, i) => [x(i), y(v)]))
          const tanda = [0, 1, 2, 3].map((n) => Math.round(((baru.length - 1) * n) / 3))
          return (
            <>
              <line x1={0} x2={l} y1={dasar} y2={dasar} className="g-dasar" />
              {berubah ? <path d={garisJalan(lama.map((v, i) => [x(i), y(v)]))} className="g-lain" /> : null}
              <path d={`${garis}V${dasar}H0Z`} fill="var(--color-laut)" opacity={0.1} />
              <path d={garis} className="g-utama" />
              <text x={Math.max(30, Math.min(l - 30, x(p)))} y={y(baru[p]!) - 7} textAnchor="middle" className="g-angka g-tepi">{orang(isi(kini)[p]!)}</text>
              {tanda.map((i, n) => <text key={i} x={x(i)} y={t - 4} textAnchor={n === 0 ? 'start' : n === 3 ? 'end' : 'middle'}>{jam(i * 300)}</text>)}
            </>
          )
        }}
      </Kanvas>
      <figcaption>Orang mengantre di check-in</figcaption>
    </figure>
  )
}

const persen = (n: number) => ({ width: `${Math.max(0, Math.min(100, n))}%` }) as CSSProperties
/** Kesanggupan tiap langkah; bagian yang terisi adalah yang benar-benar lewat. */
export function GrafikAman({ h }: { h: Hasil }) {
  const { sanggup, lewat } = h.pos.keamanan
  const s = langkahTersempit(h)
  const paling = Math.max(...LANGKAH_AMAN.map((l) => sanggup[l.id]))
  return (
    <figure className="g-pos g-langkah">
      <ul className="g-legenda">
        <Kunci warna="var(--color-muda)">Terpakai saat ramai</Kunci>
        <Kunci warna="#dbe8ee">Menganggur</Kunci>
      </ul>
      <ol>
        {LANGKAH_AMAN.map((l) => (
          <li key={l.id} data-sempit={l.id === s.id ? '' : undefined}>
            <span>{l.nama}{l.id === s.id ? <em>Paling lambat</em> : null}</span>
            <b>{orang(sanggup[l.id])}</b>
            <span className="g-sanggup" style={persen((100 * sanggup[l.id]) / paling)} aria-hidden="true"><span style={persen((100 * lewat) / sanggup[l.id])} /></span>
          </li>
        ))}
      </ol>
      <figcaption>Orang per jam yang sanggup dilayani, semua jalur</figcaption>
    </figure>
  )
}

/** Perjalanan satu koper: menunggu lawan dikerjakan. */
export function GrafikKoper({ awal, kini, berubah }: { awal: Hasil; kini: Hasil; berubah: boolean }) {
  const baris = [...(berubah ? [{ nama: 'Kondisi awal', k: awal.pos.koper }] : []), { nama: berubah ? 'Rancanganmu' : 'Kondisi awal', k: kini.pos.koper }]
  const total = (k: Hasil['pos']['koper']) => k.menunggu + k.dikerjakan
  const paling = Math.max(...baris.map((b) => total(b.k)))
  return (
    <figure className="g-pos g-perjalanan">
      <ul className="g-legenda">
        <Kunci warna="var(--color-kuning)">Menunggu di antrean check-in</Kunci>
        <Kunci warna="var(--color-laut)">Dikerjakan sampai kereta</Kunci>
      </ul>
      {baris.map((b) => (
        <div key={b.nama}>
          <p>{b.nama}<span>{angkaMenit(total(b.k))} menit</span></p>
          <div className="g-ruas" style={persen((100 * total(b.k)) / paling)}>
            <span style={{ flexGrow: b.k.menunggu, background: 'var(--color-kuning)' }}><span className="sr">menunggu </span>{angkaMenit(b.k.menunggu)}</span>
            <span style={{ flexGrow: b.k.dikerjakan, background: 'var(--color-laut)', color: '#fff' }}><span className="sr">dikerjakan </span>{angkaMenit(b.k.dikerjakan)}</span>
          </div>
        </div>
      ))}
      <figcaption>Menit untuk satu koper, rata-rata</figcaption>
    </figure>
  )
}

/** Penumpang terlambat tiap penerbangan. */
export function GrafikGate({ awal, kini, berubah }: { awal: Hasil; kini: Hasil; berubah: boolean }) {
  const lama = awal.pos.gate.map((g) => g.terlambat)
  const tuju = kini.pos.gate.map((g) => g.terlambat)
  const baru = gunakanLuncur(tuju)
  const atas = Math.max(3, ...lama, ...tuju) * 1.2
  const p = puncak(tuju)
  return (
    <figure className="g-pos">
      <ul className="g-legenda">
        <Kunci warna="var(--color-koral)">{berubah ? 'Rancanganmu' : 'Kondisi awal'}</Kunci>
        {berubah ? <Kunci warna="#c3d0d7">Kondisi awal</Kunci> : null}
      </ul>
      <Kanvas tinggi={() => 118} label={`Penumpang terlambat tiap penerbangan. Terbanyak ${orang(tuju[p]!)}, pesawat pukul ${jam(kini.pos.gate[p]!.terbang * 60)}.`}
        cari={(px, _, l) => {
          const i = Math.min(tuju.length - 1, Math.max(0, Math.floor((px / l) * tuju.length)))
          return { x: px, y: 40, isi: <><strong>Pesawat {jam(kini.pos.gate[i]!.terbang * 60)}</strong><span>terlambat {angkaMenit(tuju[i]!)}{berubah ? `, awalnya ${angkaMenit(lama[i]!)}` : ''}</span></> }
        }}>
        {(l, t) => {
          const dasar = t - 20, lebar = l / tuju.length, isi = berubah ? lebar / 2 - 3 : lebar - 12
          const y = (v: number) => dasar - (v / atas) * dasar
          return (
            <>
              <line x1={0} x2={l} y1={dasar} y2={dasar} className="g-dasar" />
              {baru.map((v, i) => (
                <g key={i}>
                  {berubah ? <path d={kolom(i * lebar + 2, y(lama[i]!), isi, dasar)} fill="#c3d0d7" /> : null}
                  <path d={kolom(i * lebar + (berubah ? lebar / 2 : 6), y(v), isi, dasar)} fill="var(--color-koral)" />
                  <text x={(i + 0.5) * lebar} y={t - 4} textAnchor="middle" className="g-rapat">{jam(kini.pos.gate[i]!.terbang * 60)}</text>
                </g>
              ))}
            </>
          )
        }}
      </Kanvas>
      <figcaption>Orang terlambat, menurut jam terbang</figcaption>
    </figure>
  )
}
