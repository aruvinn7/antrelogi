import { useState } from 'react'
import { angka, jam } from '../konten/format'
import type { Hasil } from '../mesin/tipe'

const L = 320
const T = 150
const KIRI = 34
type TitikGrafik = Hasil['grafik'][number]
const antre = (g: TitikGrafik) => g.checkin + g.keamanan
const NAMA = ['Awal', 'Rancanganmu']

export function GrafikAntre({ awal, baru }: { awal: Hasil; baru: Hasil | null }) {
  const [tabel, setTabel] = useState(false)
  const seri = [awal, ...(baru ? [baru] : [])].map((h) => h.grafik)
  const maksMenit = Math.max(360, ...seri.map((s) => s.at(-1)?.menit ?? 0))
  return (
    <figure className="grafik">
      <figcaption>Jumlah orang mengantre di check-in dan keamanan</figcaption>
      {tabel ? <Tabel seri={seri} maksMenit={maksMenit} /> : <Garis seri={seri} maksMenit={maksMenit} />}
      <button type="button" className="tautan" onClick={() => setTabel(!tabel)}>
        {tabel ? 'Lihat sebagai grafik' : 'Lihat sebagai tabel'}
      </button>
    </figure>
  )
}

function Tabel({ seri, maksMenit }: { seri: TitikGrafik[][]; maksMenit: number }) {
  return (
    <div className="gulir-tabel" tabIndex={0} role="region" aria-label="Tabel jumlah orang mengantre">
      <table>
        <thead>
          <tr>
            <th scope="col">Pukul</th>
            {seri.map((_, i) => (
              <th key={i} scope="col">
                {NAMA[i]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: Math.floor(maksMenit / 30) + 1 }, (_, i) => i * 30).map((m) => (
            <tr key={m}>
              <th scope="row">{jam(m * 60)}</th>
              {seri.map((s, i) => {
                const g = s.find((t) => t.menit === m)
                return <td key={i}>{g ? angka(antre(g)) : '0'}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Garis({ seri, maksMenit }: { seri: TitikGrafik[][]; maksMenit: number }) {
  const puncak = Math.max(1, ...seri.flat().map(antre))
  const langkah = [10, 20, 50, 100, 200, 500].find((l) => puncak / l <= 4) ?? 1000
  const atas = Math.ceil(puncak / langkah) * langkah
  const x = (m: number) => KIRI + (m / maksMenit) * (L - KIRI)
  const y = (v: number) => 14 + (1 - v / atas) * (T - 14)
  const teratas = seri.map((s) => s.reduce((a, b) => (antre(b) > antre(a) ? b : a), s[0] ?? { menit: 0, checkin: 0, keamanan: 0 }))
  const label = letakLabel(teratas.map((g) => ({ x: x(g.menit), y: y(antre(g)) })))
  const selangJam = maksMenit > 600 ? 240 : 120
  return (
    <svg viewBox={`0 0 ${L} ${T + 22}`} role="img" aria-label={`${teratas.map((g, i) => `${NAMA[i]}: paling banyak ${angka(antre(g))} orang, pukul ${jam(g.menit * 60)}`).join('. ')}.`}>
      {Array.from({ length: atas / langkah + 1 }, (_, i) => i * langkah).map((v) => (
        <g key={v}>
          <line x1={KIRI} x2={L} y1={y(v)} y2={y(v)} stroke="var(--color-jalan)" strokeWidth={v ? 0.6 : 1.2} />
          <text x={KIRI - 6} y={y(v) + 4} textAnchor="end">
            {angka(v)}
          </text>
        </g>
      ))}
      {Array.from({ length: Math.floor(maksMenit / selangJam) + 1 }, (_, i) => i * selangJam).map((m) => (
        <text key={m} x={x(m)} y={T + 18} textAnchor={m === 0 ? 'start' : x(m) > L - 20 ? 'end' : 'middle'}>
          {jam(m * 60)}
        </text>
      ))}
      {seri.map((s, i) => (
        <path key={i} d={s.map((g, k) => `${k ? 'L' : 'M'}${x(g.menit).toFixed(1)} ${y(antre(g)).toFixed(1)}`).join('')} fill="none" stroke={i ? 'var(--color-laut)' : 'var(--color-abu)'} strokeWidth={i ? 2.5 : 2} strokeLinejoin="round" />
      ))}
      {label.map((p, i) => (
        <text key={i} className="label-garis" x={p.x} y={p.y} textAnchor={p.x > L - 50 ? 'end' : p.x < 80 ? 'start' : 'middle'} style={{ fill: i ? 'var(--color-laut)' : 'var(--color-redup)' }}>
          {NAMA[i]}
        </text>
      ))}
    </svg>
  )
}

/** Label di atas puncak tiap garis; yang bertumpuk digeser ke samping. */
function letakLabel(p: { x: number; y: number }[]) {
  const atas = (y: number) => Math.max(11, y - 6)
  const [a, b] = p
  if (a && b && Math.abs(a.y - b.y) < 18 && Math.abs(a.x - b.x) < 90) {
    const arah = b.x >= a.x ? 1 : -1
    return [
      { x: a.x - arah * 30, y: atas(a.y) },
      { x: b.x + arah * 58, y: atas(b.y) },
    ]
  }
  return p.map((q) => ({ x: q.x, y: atas(q.y) }))
}
