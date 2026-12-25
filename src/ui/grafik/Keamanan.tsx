import { useState } from 'react'
import { orang } from '../../konten/format'
import { temuan } from '../../konten/temuan'
import { KENDALI_AWAL } from '../../mesin/tipe'
import { gunakanLuncur, Kanvas, Pilihan, Tata } from './alat'
import { kapasitasJalur } from './hitung'

const n = temuan.T3.nilai
const B = KENDALI_AWAL.baki
const KEADAAN = {
  awal: { label: 'Kondisi awal', kap: kapasitasJalur(B, 1), lewat: n.dasar.rata },
  xray: { label: 'Tambah X-ray', kap: kapasitasJalur(B, 2), lewat: n.tambahXray.rata },
  baki: { label: 'Tambah tempat baki', kap: kapasitasJalur(B + 1, 1), lewat: n.tambah1TempatBaki.rata },
}
type Id = keyof typeof KEADAAN
const PILIHAN = (Object.keys(KEADAAN) as Id[]).map((id) => ({ id, label: KEADAAN[id].label }))
const LANGKAH = [
  { id: 'siap', nama: 'Menyiapkan baki' },
  { id: 'xray', nama: 'X-ray' },
  { id: 'ambil', nama: 'Mengambil barang' },
] as const
const PALING = Math.max(...Object.values(KEADAAN).flatMap((k) => LANGKAH.map((s) => k.kap[s.id])))

export function Keamanan({ pilih }: { pilih?: string | undefined }) {
  const [id, setId] = useState<Id>(PILIHAN.find((p) => p.id === pilih)?.id ?? 'awal')
  const k = KEADAAN[id]
  const lebarPipa = gunakanLuncur([...LANGKAH.map((s) => k.kap[s.id]), k.lewat])
  const sempit = LANGKAH.reduce((a, s, i) => (k.kap[s.id] < k.kap[LANGKAH[a]!.id] ? i : a), 0)
  return (
    <Tata
      kendali={<Pilihan label="Yang ditambah" pilihan={PILIHAN} nilai={id} ubah={setId} />}
      tabel={{
        kepala: ['Orang per jam', ...PILIHAN.map((p) => p.label)],
        baris: [...LANGKAH.map((s) => [`Sanggup: ${s.nama.toLowerCase().replace('x-ray', 'X-ray')}`, ...PILIHAN.map((p) => orang(KEADAAN[p.id].kap[s.id]))]), ['Benar-benar lewat', ...PILIHAN.map((p) => orang(KEADAAN[p.id].lewat))]],
      }}
    >
      <Kanvas tinggi={(l) => (l < 520 ? 320 : 350)} label={`${LANGKAH.map((s) => `${s.nama} sanggup ${orang(k.kap[s.id])} orang per jam`).join(', ')}. Yang benar-benar lewat ${orang(k.lewat)} orang per jam.`}>
        {(l, t) => {
          const kecil = l < 520
          const atas = 58, bawah = t - 8, tengah = (atas + bawah) / 2
          const h = (v: number) => (v / PALING) * (bawah - atas)
          const sambung = kecil ? 14 : 34
          const ruas = l / LANGKAH.length
          const tepi = (s: 1 | -1) => LANGKAH.flatMap((_, i): string[] => {
            const y = tengah - (s * h(lebarPipa[i]!)) / 2
            return [`${i ? i * ruas + sambung / 2 : 0} ${y}`, `${i === LANGKAH.length - 1 ? l : (i + 1) * ruas - sambung / 2} ${y}`]
          })
          const lewat = h(lebarPipa[3]!)
          return (
            <>
              <path d={`M${tepi(1).join('L')}L${tepi(-1).reverse().join('L')}Z`} className="g-pipa" />
              <rect x={0} width={l} y={tengah - lewat / 2} height={lewat} fill="var(--color-laut)" />
              {[-1, 1].map((s) => (
                <rect key={s} className="g-sempit" x={sempit ? sempit * ruas + sambung / 2 : 0} width={ruas - (sempit ? sambung : sambung / 2)} y={tengah + (s * h(lebarPipa[sempit]!)) / 2 - (s < 0 ? 12 : 0)} height={12} rx={3} />
              ))}
              {LANGKAH.map((s, i) => {
                const x = (i + 0.5) * ruas
                return (
                  <g key={s.id} textAnchor="middle">
                    <text x={x} y={16} className="g-tebal">{s.nama}</text>
                    <text x={x} y={35}>sanggup <tspan className="g-angka">{orang(k.kap[s.id])}</tspan></text>
                    {i === sempit ? (
                      <text x={x} y={tengah + h(lebarPipa[i]!) / 2 + 32} className="g-tebal">Titik tersendat</text>
                    ) : null}
                  </g>
                )
              })}
              <text x={l - 12} y={tengah + 5} textAnchor="end" className="g-angka g-terang">{kecil ? `${orang(k.lewat)} lewat` : `${orang(k.lewat)} orang per jam yang lewat`}</text>
            </>
          )
        }}
      </Kanvas>
      <p className="g-simpul" aria-live="polite">
        {id === 'awal' ? <>Satu jalur melewatkan <strong>{orang(k.lewat)} orang</strong> per jam.</> : <>Dari {orang(KEADAAN.awal.lewat)} menjadi <strong>{orang(k.lewat)} orang</strong> per jam di tiap jalur.</>}
      </p>
    </Tata>
  )
}
