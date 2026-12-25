import { useState } from 'react'
import { orang } from '../../konten/format'
import { temuan } from '../../konten/temuan'
import { gunakanLuncur, Kanvas, kolom, Tata } from './alat'
import type { DataGate } from './hitung'

type Perbaikan = 'jadwal' | 'baki' | 'satu'
const NAMA: Record<Perbaikan, string> = { jadwal: 'Jadwal petugas', baki: 'Tempat baki', satu: 'Satu antrean' }
const SEMUA = Object.keys(NAMA) as Perbaikan[]
/** Pilihan di kartu tur sebagai perbaikan yang terpasang. */
const PASANGAN: Record<string, Perbaikan[]> = { awal: [], jadwal: ['jadwal'], baki: ['jadwal', 'baki'] }
const v = temuan.T5.nilai

/** Yang masih terlambat bila perbaikan ini terpasang. Urutannya tidak berpengaruh. */
export function terlambatDengan(pasang: readonly Perbaikan[], d: DataGate): number {
  const [j, b, s] = SEMUA.map((p) => pasang.includes(p))
  if (j && b && s) return v.ketiganya.rata
  if (j && b) return v.jadwalDanTempatBaki.rata
  if (j && s) return d.satuJadwal
  if (b && s) return d.satuBaki
  return j ? v.hanyaJadwal.rata : b ? v.hanyaTempatBaki.rata : s ? v.hanyaSatuAntrean.rata : v.awal.rata
}

export function Gate({ data, pilih }: { data: DataGate; pilih?: string | undefined }) {
  const [pasang, setPasang] = useState<Perbaikan[]>(PASANGAN[pilih ?? 'baki'] ?? [])
  const nilai = [[], ...pasang.map((_, i) => pasang.slice(0, i + 1))].map((p) => terlambatDengan(p, data))
  // Selalu empat tempat, supaya batang tidak melompat saat langkahnya bertambah
  const tampil = gunakanLuncur(Array.from({ length: SEMUA.length + 1 }, (_, i) => nilai[i] ?? 0))
  const akhir = nilai.at(-1)!
  const gabungan: Perbaikan[][] = [[], ['jadwal'], ['baki'], ['satu'], ['jadwal', 'baki'], ['jadwal', 'satu'], ['baki', 'satu'], ['jadwal', 'baki', 'satu']]
  return (
    <Tata
      kendali={
        <div className="g-pasang" role="group" aria-label="Perbaikan yang dipasang">
          {SEMUA.map((p) => {
            const ke = pasang.indexOf(p)
            return (
              <button key={p} type="button" aria-pressed={ke >= 0} onClick={() => setPasang(ke >= 0 ? pasang.filter((q) => q !== p) : [...pasang, p])}>
                <span aria-hidden="true">{ke >= 0 ? ke + 1 : '+'}</span>
                {NAMA[p]}
              </button>
            )
          })}
        </div>
      }
      tabel={{ kepala: ['Perbaikan', 'Terlambat ke gate'], baris: gabungan.map((g) => [g.length ? g.map((p) => NAMA[p]).join(' + ') : 'Kondisi awal', orang(terlambatDengan(g, data))]) }}
    >
      <Kanvas tinggi={(l) => (l < 520 ? 290 : 320)} label={`Penumpang terlambat ke gate. ${nilai.map((n, i) => `${i ? `Setelah ${NAMA[pasang[i - 1]!]}` : 'Kondisi awal'}: ${orang(n)}`).join('. ')}.`}>
        {(l, t) => {
          const atas = 46, dasar = t - 44
          const y = (n: number) => dasar - (n / 36) * (dasar - atas)
          const ruas = l / (SEMUA.length + 1)
          const lk = Math.min(96, ruas * 0.62)
          const x = (i: number) => (i + 0.5) * ruas - lk / 2
          return (
            <>
              <text x={0} y={14}>Penumpang terlambat ke gate, dari {orang(v.total)}</text>
              <line x1={0} x2={l} y1={dasar} y2={dasar} className="g-dasar" />
              {tampil.map((n, i) => {
                const ada = i <= pasang.length
                const naik = i > 0 && ada && Math.round(nilai[i]!) > Math.round(nilai[i - 1]!)
                const beda = ada && i ? Math.round(nilai[i]!) - Math.round(nilai[i - 1]!) : 0
                const [n1, n2] = i ? NAMA[pasang[i - 1] ?? 'satu'].split(' ') : ['Kondisi', 'awal']
                return (
                  <g key={i} textAnchor="middle">
                    {i && ada ? (
                      <>
                        <path d={kolom(x(i), y(Math.max(tampil[i - 1]!, n)), lk, y(Math.min(tampil[i - 1]!, n)), 0)} fill={naik ? 'var(--color-koral)' : '#E3F1FA'} />
                        <line x1={x(i - 1) + lk} x2={x(i) + lk} y1={y(tampil[i - 1]!)} y2={y(tampil[i - 1]!)} className="g-acuan" />
                      </>
                    ) : null}
                    {ada ? (
                      <>
                        <path d={kolom(x(i), y(naik ? tampil[i - 1]! : n), lk, dasar, naik ? 0 : 4)} fill={i ? 'var(--color-muda)' : '#A9BAC3'} />
                        <text x={x(i) + lk / 2} y={y(n) - 8} className="g-besar">{orang(nilai[i]!)}</text>
                        {beda ? <text x={x(i) + lk / 2} y={y(Math.max(nilai[i - 1]!, nilai[i]!)) - (naik ? 34 : 10)}>{beda > 0 ? `${beda} lebih banyak` : `${-beda} lebih sedikit`}</text> : null}
                        <text x={x(i) + lk / 2} y={dasar + 18} className="g-tebal">{i ? n1 : 'Kondisi'}<tspan x={x(i) + lk / 2} dy={16}>{n2}</tspan></text>
                      </>
                    ) : (
                      <>
                        <rect x={x(i)} y={y(8)} width={lk} height={dasar - y(8)} rx={4} className="g-kosong" />
                        <text x={x(i) + lk / 2} y={dasar + 18}>belum<tspan x={x(i) + lk / 2} dy={16}>dipasang</tspan></text>
                      </>
                    )}
                  </g>
                )
              })}
            </>
          )
        }}
      </Kanvas>
      <p className="g-simpul" aria-live="polite">
        {pasang.length ? <>Dengan {pasang.map((p) => NAMA[p].toLowerCase()).join(', lalu ')}, <strong>{orang(akhir)} orang</strong> masih terlambat.</> : 'Belum ada perbaikan. Pasang salah satu di atas.'}
      </p>
    </Tata>
  )
}
