import { orang } from '../../konten/format'
import { temuan } from '../../konten/temuan'
import { Kanvas, kolom, Tata } from './alat'

const { T2, T5, T7 } = temuan
const TETAP = T7.nilai.loketRata.map((x) => ({ nama: `${x.loket} loket`, jam: x.jamPetugas, telat: x.terlambat.rata, menunggu: x.jamMenunggu, jadwal: false }))
const JADWAL = { nama: 'Jadwal baru', jam: T2.nilai.jamPetugas, telat: T5.nilai.hanyaJadwal.rata, menunggu: T5.nilai.jamMenunggu.hanyaJadwal.rata, jadwal: true }
// Jadwal baru berdiri di sebelah jumlah loket yang jam petugasnya sama
const BARIS = TETAP.flatMap((x) => (x.jam === JADWAL.jam ? [x, JADWAL] : [x]))
const ATAS = Math.ceil(Math.max(...BARIS.map((b) => b.telat)) / 50) * 50

/** "Berapa loket yang cukup": untung tiap loket tambahan makin kecil. */
export function JumlahLoket() {
  const setara = TETAP.find((x) => Math.round(x.telat) <= Math.round(JADWAL.telat))
  return (
    <Tata
      tabel={{
        kepala: ['Loket', 'Jam petugas', 'Terlambat', 'Jam menunggu semua orang'],
        baris: BARIS.map((b) => [b.nama, orang(b.jam), orang(b.telat), orang(b.menunggu)]),
      }}
    >
      <Kanvas tinggi={(l) => (l < 520 ? 290 : 330)} label={`Penumpang terlambat menurut jumlah loket. ${BARIS.map((b) => `${b.nama}, ${orang(b.jam)} jam petugas: ${orang(b.telat)}`).join('. ')}.`}>
        {(l, t) => {
          const dasar = t - 46, atas = 44, ruas = l / BARIS.length, lk = Math.min(72, ruas * 0.68)
          const y = (n: number) => dasar - (n / ATAS) * (dasar - atas)
          return (
            <>
              <text x={0} y={14}>Penumpang terlambat, dari {orang(T5.nilai.total)}</text>
              <line x1={0} x2={l} y1={dasar} y2={dasar} className="g-dasar" />
              {BARIS.map((b, i) => {
                const tengah = (i + 0.5) * ruas, [n1, n2] = b.nama.split(' ')
                return (
                  <g key={b.nama} textAnchor="middle">
                    <path d={kolom(tengah - lk / 2, y(b.telat), lk, dasar)} fill={b.jadwal ? 'var(--color-laut)' : 'var(--color-muda)'} />
                    <text x={tengah} y={y(b.telat) - 8} className="g-angka">{orang(b.telat)}</text>
                    <text x={tengah} y={dasar + 17} className="g-tebal">{l < 520 ? n1 : b.nama}</text>
                    <text x={tengah} y={dasar + 34}>{l < 520 && b.jadwal ? n2 : `${orang(b.jam)} jam`}</text>
                  </g>
                )
              })}
            </>
          )
        }}
      </Kanvas>
      <p className="g-simpul">
        Dengan <strong>{orang(JADWAL.jam)} jam</strong> petugas, jadwal baru menyisakan {orang(JADWAL.telat)} orang terlambat.{setara ? ` Bila loketnya sama sepanjang pagi, hasil itu butuh ${orang(setara.jam)} jam.` : ''}
      </p>
    </Tata>
  )
}
