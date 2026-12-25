import { useState } from 'react'
import { angka, jam, orang } from '../../konten/format'
import { garisJalan, gunakanLuncur, Kanvas, kolom, Kunci, Pilihan, SumbuY, Tata } from './alat'
import { AKHIR_MENIT, MENIT_BLOK, type DataJadwal } from './hitung'

type Cara = 'rata' | 'gelombang'
const PILIHAN = [{ id: 'rata', label: 'Sama sepanjang pagi' }, { id: 'gelombang', label: 'Mengikuti keramaian' }] as const

export function Jadwal({ data, pilih }: { data: DataJadwal; pilih?: string | undefined }) {
  const [cara, setCara] = useState<Cara>(pilih === 'gelombang' ? 'gelombang' : 'rata')
  const lain: Cara = cara === 'rata' ? 'gelombang' : 'rata'
  const loket = gunakanLuncur(data[cara].loket)
  const antre = gunakanLuncur(data[cara].antre.map((a) => a.orang))
  const puncak = (k: Cara) => data[k].antre.reduce((p, a) => (a.orang > p.orang ? a : p))
  const P = puncak(cara)
  const PL = puncak(lain)
  const X0 = 32
  return (
    <Tata
      kendali={<Pilihan label="Loket yang dibuka" pilihan={PILIHAN} nilai={cara} ubah={setCara} />}
      legenda={
        <>
          <Kunci warna="var(--color-muda)">Loket dibuka</Kunci>
          <Kunci warna="var(--color-tinta)" garis>Loket dibutuhkan</Kunci>
          <Kunci warna="var(--color-koral)">Kurang</Kunci>
        </>
      }
      tabel={{
        kepala: ['Pukul', 'Dibutuhkan', 'Dibuka: sama', 'Dibuka: mengikuti', 'Antre: sama', 'Antre: mengikuti'],
        baris: data.butuh.map((b, i) => {
          const antreDi = (k: Cara) => orang(data[k].antre.find((a) => a.menit === (i + 1) * MENIT_BLOK)?.orang ?? 0)
          return [`${jam(i * MENIT_BLOK * 60)}–${jam((i + 1) * MENIT_BLOK * 60)}`, angka(b, 1), data.rata.loket[i]!, data.gelombang.loket[i]!, antreDi('rata'), antreDi('gelombang')]
        }),
      }}
    >
      <Kanvas
        tinggi={(l) => (l < 520 ? 330 : 360)}
        label={`Loket dibuka dibanding yang dibutuhkan, dan panjang antreannya. Antrean paling panjang ${orang(P.orang)} orang pukul ${jam(P.menit * 60)}; pada pilihan lain ${orang(PL.orang)} orang.`}
        cari={(px, _, l) => {
          const m = ((px - X0) / (l - X0 - 8)) * AKHIR_MENIT
          if (m < 0 || m >= AKHIR_MENIT) return null
          const b = Math.floor(m / MENIT_BLOK)
          const a = data[cara].antre[Math.round(m / 5)]!
          return { x: px, y: 60, isi: <><strong>{orang(a.orang)} orang antre</strong><span>{orang(data[cara].loket[b]!)} loket buka, butuh {angka(data.butuh[b]!, 1)}</span><span>pukul {jam(a.menit * 60)}</span></> }
        }}
      >
        {(l, t) => {
          const x1 = l - 8
          const x = (m: number) => X0 + (m / AKHIR_MENIT) * (x1 - X0)
          const d1 = Math.round(t * 0.45), a1 = 26
          const y1 = (v: number) => d1 - (v / 10) * (d1 - a1)
          const d2 = t - 26, a2 = d1 + 44
          const y2 = (v: number) => d2 - (v / 80) * (d2 - a2)
          const lk = x(MENIT_BLOK) - x(0) - 2
          const tangga = data.butuh.flatMap((b, i): [number, number][] => [[x(i * MENIT_BLOK), y1(b)], [x((i + 1) * MENIT_BLOK), y1(b)]])
          const garis = antre.map((v, i): [number, number] => [x(data.rata.antre[i]!.menit), y2(v)])
          return (
            <>
              <text x={0} y={14} className="g-tebal">Loket</text>
              <SumbuY nilai={[0, 5, 10]} y={y1} x0={X0} x1={x1} />
              {data.butuh.map((b, i) => {
                const xi = x(i * MENIT_BLOK) + 1
                return (
                  <g key={i}>
                    <path d={kolom(xi, y1(loket[i]!), lk, d1, 2)} fill="var(--color-muda)" />
                    {b > loket[i]! ? <rect x={xi} y={y1(b)} width={lk} height={Math.max(0, y1(loket[i]!) - y1(b) - 1)} fill="var(--color-koral)" opacity={0.75} /> : null}
                  </g>
                )
              })}
              <path d={garisJalan(tangga)} className="g-butuh" />
              <text x={0} y={a2 - 14} className="g-tebal">Orang mengantre</text>
              <SumbuY nilai={[0, 40, 80]} y={y2} x0={X0} x1={x1} />
              <path d={garisJalan(data[lain].antre.map((a) => [x(a.menit), y2(a.orang)]))} className="g-lain" />
              <path d={`${garisJalan(garis)}L${x1} ${d2}L${X0} ${d2}Z`} fill="var(--color-laut)" opacity={0.12} />
              <path d={garisJalan(garis)} className="g-utama" />
              <text x={x(P.menit)} y={y2(P.orang) - 8} textAnchor="middle" className="g-angka g-tepi">{orang(P.orang)} orang</text>
              {[0, 120, 240, 360].map((m) => (
                <text key={m} x={x(m)} y={t - 6} textAnchor={m === 0 ? 'start' : m === AKHIR_MENIT ? 'end' : 'middle'}>{jam(m * 60)}</text>
              ))}
            </>
          )
        }}
      </Kanvas>
      <p className="g-simpul" aria-live="polite">
        Antrean terpanjang <strong>{orang(P.orang)} orang</strong>. Garis abu-abu menunjukkan pilihan satunya, {orang(PL.orang)} orang.
      </p>
    </Tata>
  )
}
