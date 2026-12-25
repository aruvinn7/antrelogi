import { useState } from 'react'
import { lajuDatang } from '../../konten/asumsi'
import { jam, orang } from '../../konten/format'
import { SAAT_DATANG } from '../../konten/momen'
import { temuan } from '../../konten/temuan'
import { Kanvas, kolom, gunakanLuncur, SumbuY, Tata } from './alat'
import { AKHIR_MENIT, MENIT_BLOK, type DataDatang } from './hitung'

const jamMenit = (m: number) => jam(m * 60)
const PESAWAT = 'M0 -9C1.6 -9 2 -6.5 2 -4.5V-2L9 3V5.2L2 3V6.6L4.4 8.6V10L0 8.9L-4.4 10V8.6L-2 6.6V3L-9 5.2V3L-2 -2V-4.5C-2 -6.5 -1.6 -9 0 -9Z'

export function Datang({ data, pilih: saat }: { data: DataDatang; pilih?: string | undefined }) {
  const [pilih, setPilih] = useState<number | null>(null)
  const { terbang } = data
  // Datanya per setengah jam; yang tampil per jam, satuan yang sama dengan tur dan simulator
  const perPesawat = data.perPesawat.map((p) => p.map((n) => n * 2))
  const total = perPesawat[0]!.map((_, b) => perPesawat.reduce((s, p) => s + p[b]!, 0))
  const punya = gunakanLuncur(pilih === null ? total.map(() => 0) : perPesawat[pilih]!)
  const { puncak: tersibuk, rata } = lajuDatang(temuan)
  const puncak = total.indexOf(Math.max(...total))
  const tengah = total.map((v, b) => (b > 0 && b < total.length - 1 && v > total[b - 1]! && v >= total[b + 1]! ? b : -1)).filter((b) => b >= 0)
  // Setengah jam yang sedang dibandingkan di kartunya, ditandai selama semua pesawat tampil
  const sorot = pilih === null && saat === 'puncak' ? puncak : pilih === null && saat === 'biasa' ? Math.floor(SAAT_DATANG.biasa / 60 / MENIT_BLOK) : -1
  const utama = pilih === null ? 0 : perPesawat[pilih]!.indexOf(Math.max(...perPesawat[pilih]!))
  return (
    <Tata
      kendali={
        <div className="g-jam" role="group" aria-label="Penumpang pesawat">
          <button type="button" aria-pressed={pilih === null} onClick={() => setPilih(null)}>Semua<span> pesawat</span></button>
          {terbang.map((m, i) => (
            <button key={m} type="button" aria-pressed={pilih === i} aria-label={`Pesawat pukul ${jamMenit(m)}`} onClick={() => setPilih(pilih === i ? null : i)}>
              {jamMenit(m)}
            </button>
          ))}
        </div>
      }
      tabel={{ kepala: ['Pukul', 'Orang per jam', ...(pilih === null ? [] : [`Pesawat ${jamMenit(terbang[pilih]!)}`])], baris: total.map((v, b) => [`${jamMenit(b * MENIT_BLOK)}–${jamMenit((b + 1) * MENIT_BLOK)}`, orang(v), ...(pilih === null ? [] : [orang(perPesawat[pilih]![b]!)])]) }}
    >
      <Kanvas
        tinggi={(l) => (l < 520 ? 290 : 360)}
        label={`Orang datang per jam. Paling banyak ${orang(tersibuk)} pada pukul ${jamMenit(puncak * MENIT_BLOK)}, rata-rata ${orang(rata)}.`}
        cari={(x, _, l) => {
          const b = Math.floor(((x - 36) / (l - 44)) * total.length)
          if (b < 0 || b >= total.length) return null
          return { x: 36 + ((b + 0.5) / total.length) * (l - 44), y: 84, isi: <><strong>{orang(total[b]!)} orang per jam</strong>{pilih === null ? null : <span>{orang(perPesawat[pilih]![b]!)} untuk pesawat {jamMenit(terbang[pilih]!)}</span>}<span>{jamMenit(b * MENIT_BLOK)}–{jamMenit((b + 1) * MENIT_BLOK)}</span></> }
        }}
      >
        {(l, t) => {
          const x0 = 36, x1 = l - 8, dasar = t - 26, atas = 82
          const x = (m: number) => x0 + (m / AKHIR_MENIT) * (x1 - x0)
          const y = (v: number) => dasar - (v / 400) * (dasar - atas)
          const lk = x(MENIT_BLOK) - x(0) - 4
          return (
            <>
              <text x={x0} y={14} className="g-tebal">Pesawat berangkat</text>
              {terbang.map((m, i) => (
                <g key={m} transform={`translate(${x(m)} 36) scale(${l < 520 ? 0.65 : 1})`}>
                  <path d={PESAWAT} className={pilih === null || pilih === i ? 'g-pesawat' : 'g-pesawat redup'} />
                  </g>
              ))}
              {pilih === null ? null : <line x1={x(terbang[pilih]!)} x2={x(terbang[pilih]!)} y1={50} y2={dasar} className="g-tanda" />}
              <text x={x0} y={atas - 10}>Orang datang per jam</text>
              <SumbuY nilai={[0, 100, 200, 300]} y={y} x0={x0} x1={x1} />
              {total.map((v, b) => (
                <g key={b}>
                  <path d={kolom(x(b * MENIT_BLOK) + 2, y(v), lk, dasar)} fill={b === sorot ? 'var(--color-laut)' : pilih === null ? 'var(--color-muda)' : '#D3E6F1'} style={{ transition: 'fill .2s' }} />
                  <path d={kolom(x(b * MENIT_BLOK) + 2, y(punya[b]!), lk, dasar)} fill="var(--color-laut)" />
                </g>
              ))}
              {pilih === null ? [...new Set([...tengah, ...(sorot < 0 ? [] : [sorot])])].map((b) => (
                <text key={b} x={x((b + 0.5) * MENIT_BLOK)} y={y(total[b]!) - 7} textAnchor="middle" className="g-angka">{orang(total[b]!)}</text>
              )) : null}
              <line x1={x0} x2={x1} y1={y(rata)} y2={y(rata)} className="g-acuan" />
              {/* Di lembah antara dua puncak batangnya di bawah garis, jadi tulisannya selalu di atas putih */}
              <text x={x(165)} y={y(rata) - 7} textAnchor="middle" className="g-tebal g-tepi">rata-rata {orang(rata)}</text>
              {[0, 120, 240, 360].map((m) => (
                <text key={m} x={x(m)} y={t - 6} textAnchor={m === 0 ? 'start' : m === AKHIR_MENIT ? 'end' : 'middle'}>{jamMenit(m)}</text>
              ))}
            </>
          )
        }}
      </Kanvas>
      <p className="g-simpul" aria-live="polite">
        {pilih === null ? (
          <>Di setengah jam tersibuk datang <strong>{orang(tersibuk)} orang per jam</strong>, padahal rata-ratanya {orang(rata)}.</>
        ) : (
          <>Penumpang pesawat {jamMenit(terbang[pilih]!)} paling banyak datang pukul <strong>{jamMenit(utama * MENIT_BLOK)}–{jamMenit((utama + 1) * MENIT_BLOK)}</strong>.</>
        )}
      </p>
    </Tata>
  )
}
