import { useState } from 'react'
import { orang, rataOrang } from '../../konten/format'
import { arahTetap, skenarioPeka } from '../../konten/metodologi'
import { temuan } from '../../konten/temuan'
import { gunakanLuncur, Kanvas, Tata } from './alat'

const SKENARIO = skenarioPeka(temuan)
const KONDISI = [
  { id: 'awal', nama: 'Kondisi awal', warna: '#A9BAC3' },
  { id: 'jadwal', nama: 'Jadwal petugas baru', warna: 'var(--color-muda)' },
  { id: 'jadwalBaki', nama: 'Jadwal + tempat baki', warna: 'var(--color-muda)' },
] as const
const MAKS = Math.max(...SKENARIO.flatMap((s) => KONDISI.map((k) => s.baris[k.id].maks)))
const ATAS = Math.ceil(MAKS / 50) * 50
const kalimat = (r: { rata: number; min: number; maks: number }) => (r.rata < 0.5 && r.maks > 0 ? 'hampir tidak ada' : `${orang(r.rata)} orang`)

/** "Kalau asumsinya meleset": tiga kondisi yang sama, dihitung ulang dengan satu asumsi digeser. */
export function Kepekaan() {
  const [id, setId] = useState(SKENARIO[0]!.id)
  const s = SKENARIO.find((q) => q.id === id)!
  const dasar = SKENARIO[0]!.baris
  const b = s.baris
  const luncur = gunakanLuncur(KONDISI.flatMap((k) => [b[k.id].rata, b[k.id].min, b[k.id].maks]))
  return (
    <Tata
      kendali={
        <div className="g-asumsi" role="group" aria-label="Asumsi yang digeser">
          {SKENARIO.map((q) => (
            <button key={q.id} type="button" aria-pressed={q.id === id} onClick={() => setId(q.id)}>
              {q.nama}
            </button>
          ))}
        </div>
      }
      tabel={{
        kepala: ['Keadaan', 'Kondisi awal', 'Jadwal baru', 'Jadwal + tempat baki'],
        baris: SKENARIO.map((q) => [q.nama, ...KONDISI.map((k) => `${rataOrang(q.baris[k.id])} (${orang(q.baris[k.id].min)}–${orang(q.baris[k.id].maks)})`)]),
      }}
    >
      <Kanvas
        tinggi={() => 262}
        label={`Penumpang terlambat bila: ${s.nama}. ${KONDISI.map((k) => `${k.nama}: rata-rata ${kalimat(b[k.id])}, antara ${orang(b[k.id].min)} dan ${orang(b[k.id].maks)}`).join('. ')}.`}
      >
        {(l, t) => {
          const x1 = l - 14
          const x = (n: number) => (n / ATAS) * x1
          return (
            <>
              <text x={0} y={14}>Penumpang terlambat, dari {orang(temuan.T5.nilai.total)}</text>
              {[0, ATAS / 3, (2 * ATAS) / 3, ATAS].map((v) => (
                <g key={v}>
                  <line x1={x(v)} x2={x(v)} y1={28} y2={t - 24} className={v ? 'g-bantu' : 'g-dasar'} />
                  <text x={x(v)} y={t - 6} textAnchor={v ? 'middle' : 'start'}>{orang(v)}</text>
                </g>
              ))}
              {KONDISI.map((k, i) => {
                const [rata, min, maks] = luncur.slice(i * 3, i * 3 + 3) as [number, number, number]
                const y = 34 + i * 68
                const ty = y + 38
                return (
                  <g key={k.id}>
                    <text x={6} y={y + 14} className="g-tebal">
                      {k.nama}: <tspan className="g-angka">{b[k.id].rata < 0.5 ? 'hampir tidak ada' : orang(b[k.id].rata)}</tspan>
                    </text>
                    <path d={`M0 ${ty - 10}H${Math.max(0, x(rata) - 4)}q4 0 4 4v12q0 4 -4 4H0Z`} fill={k.warna} />
                    {/* rentang antarpagi: garis dari pagi terbaik ke pagi terburuk */}
                    <g className="g-rentang">
                      <line x1={x(min)} x2={x(maks)} y1={ty} y2={ty} />
                      <line x1={x(min)} x2={x(min)} y1={ty - 5} y2={ty + 5} />
                      <line x1={x(maks)} x2={x(maks)} y1={ty - 5} y2={ty + 5} />
                    </g>
                    {id === 'dasar' ? null : <line x1={x(dasar[k.id].rata)} x2={x(dasar[k.id].rata)} y1={ty - 15} y2={ty + 15} className="g-acuan" />}
                  </g>
                )
              })}
            </>
          )
        }}
      </Kanvas>
      <ul className="g-legenda g-legenda-bawah">
        <li><span className="g-kunci-rentang" />pagi terbaik sampai terburuk</li>
        {id === 'dasar' ? null : <li><span className="g-kunci-acuan" />rata-rata bila seperti asumsi</li>}
      </ul>
      <p className="g-simpul" aria-live="polite">
        {arahTetap(temuan) ? 'Arahnya tetap, besarnya berubah. ' : ''}
        Jadwal baru lebih baik daripada kondisi awal di <strong>{orang(b.pagiMembaik.jadwal)} dari {orang(temuan.T6.jumlahVariasi)} pagi</strong>; bersama tempat baki di {orang(b.pagiMembaik.jadwalBaki)} dari {orang(temuan.T6.jumlahVariasi)}.
      </p>
    </Tata>
  )
}
