import { useMemo, useState } from 'react'
import { angka, jam, menit, orang } from '../../konten/format'
import { garisJalan, Kanvas, Pilihan, SumbuY, Tata } from './alat'
import type { DataCheckin, OrangAntre } from './hitung'

type Bentuk = 'banyak' | 'satu'
const LOKET = [10, 30, 50, 70]
const Titik = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r={3.2} fill="currentColor" />
/** Bentuk antrean dilihat dari atas. */
const Gambar = ({ satu }: { satu?: boolean }) => (
  <svg viewBox="0 0 80 46" width="80" height="46" aria-hidden="true">
    {LOKET.map((x) => <rect key={x} x={x - 7} y={1} width={14} height={6} rx={1.5} fill="var(--color-muda)" />)}
    {satu
      ? [[40, 17], [51, 17], [62, 17], [68, 25], [59, 29], [48, 29], [37, 29], [26, 29], [15, 32], [20, 41], [31, 41], [42, 41]].map(([x, y]) => <Titik key={`${x}-${y}`} x={x!} y={y!} />)
      : LOKET.flatMap((x, i) => Array.from({ length: [3, 4, 2, 3][i]! }, (_, k) => <Titik key={`${x}-${k}`} x={x} y={14 + k * 9} />))}
  </svg>
)
const PILIHAN = [
  { id: 'banyak', label: 'Banyak antrean', gambar: <Gambar /> },
  { id: 'satu', label: 'Satu antrean', gambar: <Gambar satu /> },
] as const

/** Dua orang beruntun (paling jauh semenit) yang nasibnya paling berbeda di banyak antrean. */
export function pasangan(o: OrangAntre[]): [number, number] {
  let k = 1
  let paling = -Infinity
  for (let i = 1; i < o.length; i++) {
    const beda = o[i - 1]!.banyak - o[i]!.banyak
    if (o[i]!.masuk - o[i - 1]!.masuk <= 1 && beda > paling) [paling, k] = [beda, i]
  }
  return [k - 1, k]
}

export function Checkin({ data, pilih }: { data: DataCheckin; pilih?: string | undefined }) {
  const [bentuk, setBentuk] = useState<Bentuk>(pilih === 'satu' ? 'satu' : 'banyak')
  const { orang: o, beda } = data
  const [a, b] = useMemo(() => pasangan(o), [o])
  const ujung = Math.ceil(Math.max(...o.map((p) => p.masuk)) / 60) * 60
  const tinggi = Math.ceil(Math.max(...o.flatMap((p) => [p.banyak, p.satu])) / 10) * 10
  const X0 = 32
  const skala = (l: number, t: number) => ({ x: (m: number) => X0 + (m / ujung) * (l - X0 - 10), y: (v: number) => t - 26 - (v / tinggi) * (t - 26 - 30) })
  const tinggiGambar = (l: number) => (l < 520 ? 290 : 320)
  return (
    <Tata
      kendali={<Pilihan label="Bentuk antrean" pilihan={PILIHAN} nilai={bentuk} ubah={setBentuk} />}
      tabel={{
        kepala: ['Datang pukul', 'Orang', 'Tunggu, banyak antrean', 'Tunggu, satu antrean'],
        baris: Array.from({ length: ujung / 30 }, (_, i) => {
          const isi = o.filter((p) => p.masuk >= i * 30 && p.masuk < (i + 1) * 30)
          const batas = (k: Bentuk) => (isi.length ? `${angka(Math.min(...isi.map((p) => p[k])))}–${angka(Math.max(...isi.map((p) => p[k])))} menit` : '–')
          return [`${jam(i * 1800)}–${jam((i + 1) * 1800)}`, isi.length, batas('banyak'), batas('satu')]
        }),
      }}
    >
      <Kanvas
        tinggi={tinggiGambar}
        label={`Lama menunggu check-in tiap penumpang menurut jam datangnya. Dua orang yang datang beruntun rata-rata berselisih ${angka(beda.banyak, 1)} menit di banyak antrean dan ${angka(beda.satu, 1)} menit di satu antrean.`}
        cari={(px, py, l) => {
          const { x, y } = skala(l, tinggiGambar(l))
          let dekat = 24 ** 2
          let k: OrangAntre | null = null
          for (const p of o) {
            const d = (x(p.masuk) - px) ** 2 + (y(p[bentuk]) - py) ** 2
            if (d < dekat) [dekat, k] = [d, p]
          }
          return k && { x: x(k.masuk), y: y(k[bentuk]) - 8, isi: <><strong>{menit(k[bentuk])}</strong><span>datang {jam(k.masuk * 60)}, loket {bentuk === 'satu' ? k.loketSatu : k.loketBanyak}</span></> }
        }}
      >
        {(l, t) => {
          const { x, y } = skala(l, t)
          const [pa, pb] = [o[a]!, o[b]!]
          const px = x(pb.masuk), ya = y(pa[bentuk]), yb = y(pb[bentuk])
          return (
            <>
              <text x={0} y={14}>Lama menunggu (menit) menurut jam datang</text>
              <SumbuY nilai={Array.from({ length: tinggi / 10 + 1 }, (_, i) => i * 10)} y={y} x0={X0} x1={l - 10} />
              {o.map((p, i) => (
                <circle key={i} r={3} className="g-orang" style={{ transform: `translate(${x(p.masuk).toFixed(1)}px,${y(p[bentuk]).toFixed(1)}px)` }} />
              ))}
              <path d={garisJalan([[px, ya], [px, yb]])} className="g-hubung" />
              <circle r={7} className="g-orang sial" style={{ transform: `translate(${x(pa.masuk)}px,${ya}px)` }} />
              <circle r={7} className="g-orang untung" style={{ transform: `translate(${px}px,${yb}px)` }} />
              <line x1={px} x2={px} y1={y(tinggi) + 24} y2={Math.min(ya, yb) - 8} className="g-acuan" />
              <text x={px + 8} y={y(tinggi) + 2} textAnchor="end" className="g-tebal g-tepi">
                Datang beruntun pukul {jam(pb.masuk * 60)},
                <tspan x={px + 8} dy={17}>menunggu {orang(pa[bentuk])} dan {orang(pb[bentuk])} menit</tspan>
              </text>
              {Array.from({ length: ujung / 60 + 1 }, (_, i) => i * 60).filter((m) => l >= 520 || m % 120 === 0).map((m) => (
                <text key={m} x={x(m)} y={t - 6} textAnchor={m === 0 ? 'start' : m === ujung ? 'end' : 'middle'}>{jam(m * 60)}</text>
              ))}
            </>
          )
        }}
      </Kanvas>
      <p className="g-simpul" aria-live="polite">
        Dua orang yang datang beruntun rata-rata berselisih <strong>{angka(beda[bentuk], 1)} menit</strong> di {bentuk === 'satu' ? 'satu antrean' : 'banyak antrean'} (rata-rata {orang(data.jumlahPagi)} pagi).
      </p>
    </Tata>
  )
}
