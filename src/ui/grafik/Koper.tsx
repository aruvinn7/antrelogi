import { useState } from 'react'
import { angka, angkaMenit, orang } from '../../konten/format'
import { temuan } from '../../konten/temuan'
import { gunakanLuncur, Kanvas, Kunci, Pilihan, Tata } from './alat'
import type { DataKoper, PerjalananKoper } from './hitung'

const PILIHAN = [{ id: 'ban', label: 'Ban dua kali lebih cepat' }, { id: 'jadwal', label: 'Loket mengikuti keramaian' }] as const
const TERTINGGAL = { awal: temuan.T4.nilai.koperTertinggalAwal.rata, ban: temuan.T4.nilai.koperTertinggalBan2xCepat.rata, jadwal: temuan.T4.nilai.koperTertinggalIkutGelombang.rata }
const BAGIAN: { id: keyof PerjalananKoper; nama: string; warna: string }[] = [
  { id: 'antre', nama: 'Menunggu bersama pemiliknya', warna: 'var(--color-kuning)' },
  { id: 'loket', nama: 'Diserahkan di loket', warna: 'var(--color-laut)' },
  { id: 'ban', nama: 'Bergerak di ban', warna: 'var(--color-muda)' },
  { id: 'periksa', nama: 'Diperiksa dan dimuat', warna: 'var(--color-tua)' },
]
const isi = (p: PerjalananKoper) => BAGIAN.map((b) => p[b.id])
const jumlah = (p: PerjalananKoper) => isi(p).reduce((a, b) => a + b, 0)

export function Koper({ data, pilih }: { data: DataKoper; pilih?: string | undefined }) {
  const [id, setId] = useState<'ban' | 'jadwal'>(pilih === 'jadwal' ? 'jadwal' : 'ban')
  const baru = gunakanLuncur(isi(data[id]))
  const total = jumlah(data.awal)
  const baris = [
    { nama: 'Kondisi awal', nilai: isi(data.awal), total, tinggal: TERTINGGAL.awal },
    { nama: PILIHAN.find((p) => p.id === id)!.label, nilai: baru, total: jumlah(data[id]), tinggal: TERTINGGAL[id] },
  ]
  return (
    <Tata
      kendali={<Pilihan label="Perbaikan yang dibandingkan" pilihan={PILIHAN} nilai={id} ubah={setId} />}
      legenda={BAGIAN.map((b) => <Kunci key={b.id} warna={b.warna}>{b.nama}</Kunci>)}
      tabel={{
        kepala: ['Menit', 'Kondisi awal', ...PILIHAN.map((p) => p.label)],
        baris: [...BAGIAN.map((b) => [b.nama, ...(['awal', 'ban', 'jadwal'] as const).map((k) => angka(data[k][b.id], 1))]), ['Seluruhnya', ...(['awal', 'ban', 'jadwal'] as const).map((k) => angka(jumlah(data[k]), 1))], ['Koper tertinggal per pagi', ...(['awal', 'ban', 'jadwal'] as const).map((k) => orang(TERTINGGAL[k]))]],
      }}
    >
      <Kanvas tinggi={() => 226} label={baris.map((b) => `${b.nama}: ${angkaMenit(b.total)} menit, ${angkaMenit(b.nilai[0]!)} di antaranya menunggu. Koper tertinggal ${orang(b.tinggal)}`).join('. ')}>
        {(l, t) => {
          const skala = Math.ceil(total / 5) * 5
          const x = (m: number) => (m / skala) * (l - 2)
          return (
            <>
              {Array.from({ length: skala / 5 + 1 }, (_, i) => i * 5).map((m) => (
                <g key={m}>
                  <line x1={x(m) + 1} x2={x(m) + 1} y1={34} y2={t - 26} className="g-bantu" />
                  <text x={x(m) + 1} y={t - 8} textAnchor={m === 0 ? 'start' : m === skala ? 'end' : 'middle'}>{m ? m : '0 menit'}</text>
                </g>
              ))}
              {baris.map((b, i) => {
                const y = 14 + i * 106
                let m = 0
                return (
                  <g key={i}>
                    <text x={0} y={y} className="g-tebal">{b.nama}</text>
                    <text x={l} y={y} textAnchor="end" className="g-tebal">{orang(b.tinggal)} koper tertinggal</text>
                    {b.nilai.map((v, k) => {
                      const a = x(m)
                      m += v
                      const lb = Math.max(0, x(m) - a - 2)
                      return (
                        <g key={k}>
                          <rect x={a} y={y + 14} width={lb} height={40} rx={4} fill={BAGIAN[k]!.warna} />
                          {/* di bawah batangnya, supaya tidak ada teks gelap di atas biru */}
                          {lb > 22 ? <text x={a + lb / 2} y={y + 72} textAnchor="middle" className="g-angka">{angkaMenit(v)}</text> : null}
                        </g>
                      )
                    })}
                  </g>
                )
              })}
            </>
          )
        }}
      </Kanvas>
      <p className="g-simpul" aria-live="polite">
        Dari {angkaMenit(total)} menit pada kondisi awal, koper hanya menunggu selama <strong>{angkaMenit(data.awal.antre)} menit</strong>.
      </p>
    </Tata>
  )
}
