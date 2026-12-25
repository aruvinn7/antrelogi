import { memo, useMemo, type CSSProperties } from 'react'
import { denah, TAPAK, type Benda } from '../adegan/denah'
import { jumlahAwal, letakKoperTertinggal, letakTerlambat } from '../adegan/tertinggal'
import { gunakanKeadaan, naskah } from '../keadaan'
import { menit, orang } from '../konten/format'
import { URUTAN, type PosTur } from '../konten/naskah'
import { URUTAN_BUKA } from '../mesin/tetapan'
import { jumlahKoperTertinggal, jumlahTerlambat } from './antrean'
import { isiDenah, letakTertinggal, type Titik } from './denahData'
import './penanda.css'

/** Letak semua benda dari src/adegan/denah.ts. Proyeksi miring: x mendatar, z ke kiri bawah, y ke atas. */
const px = (x: number, z: number) => x - z * 0.4
const py = (z: number, y = 0) => z * 0.62 - y
const titik3 = (...p: [x: number, z: number, y?: number][]) => p.map(([x, z, y = 0]) => `${px(x, z).toFixed(2)},${py(z, y).toFixed(2)}`).join(' ')
const datar = (x1: number, z1: number, x2: number, z2: number, y = 0) => titik3([x1, z1, y], [x2, z1, y], [x2, z2, y], [x1, z2, y])

/** Dari ketinggian y sampai t; y > 0 untuk ban yang melintas di atas ban lain. */
function Balok({ x, z, l, d, t, y = 0, atas, sisi }: { x: number; z: number; l: number; d: number; t: number; y?: number; atas: string; sisi: string }) {
  return (
    <>
      <polygon points={titik3([x, z + d, t], [x + l, z + d, t], [x + l, z + d, y], [x, z + d, y])} fill={sisi} />
      <polygon points={titik3([x + l, z + d, t], [x + l, z, t], [x + l, z, y], [x + l, z + d, y])} fill={sisi} opacity=".8" />
      <polygon points={datar(x, z, x + l, z + d, t)} fill={atas} />
    </>
  )
}
const NYALA = { atas: '#6EC6F0', sisi: '#1271B0' }
const PADAM = { atas: '#D3DCE1', sisi: '#AAB9C1' }
const RUPA: Record<string, { atas: string; sisi: string }> = {
  biru: NYALA,
  ban: { atas: '#8FA3AD', sisi: '#64798A' },
  putih: { atas: '#FFFFFF', sisi: '#DDE7EC' },
  kuning: { atas: '#FFCB52', sisi: '#D9A32E' },
}
/** Benda yang tidak perlu di denah: tembus pandang, lubang, atau cadangan. Tinggi dipotong supaya orang terlihat. */
const digambar = (b: Benda) => b.m in RUPA && !['dinding-rambu', 'papan-jadwal'].includes(b.id)
const BENDA = { L1: denah.semuaBenda.filter((b) => b.l === 'L1' && digambar(b)).sort((a, b) => a.z0 - b.z0), L2: denah.semuaBenda.filter((b) => b.l === 'L2' && digambar(b)).sort((a, b) => a.z0 - b.z0) }
const BendaLantai = ({ benda, padam }: { benda: Benda[]; padam: (id: string) => boolean }) =>
  benda.map((b) => {
    const kursi = b.id.startsWith('kursi')
    return <Balok key={b.id} x={b.x0} z={b.z0} l={b.x1 - b.x0} d={b.z1 - b.z0} {...(b.id.startsWith('ban-tiba') ? { t: b.y0 + b.h, y: b.y0 } : { t: kursi ? 0.1 : Math.min(b.h, 1.6) })} {...(kursi ? { atas: '#DDF1F7', sisi: '#C3E3EC' } : padam(b.id) ? PADAM : b.id.startsWith('xray') ? NYALA : RUPA[b.m]!)} />
  })

/** Kotak bergaris di lantai beserta tempat yang terisi pada kondisi awal: yang kosong berarti tertolong. */
const zona = (id: string, n: number, letak: typeof letakTerlambat) => {
  const b = denah.benda(id)
  const l = { x: 0, z: 0, arah: 0 }
  let x1 = b.x1
  if (id === 'zona-koper-tertinggal') { x1 = 0; for (let i = 0; i < n; i++) if (letak(i, l)) x1 = Math.max(x1, l.x + 0.8) }
  return { kotak: datar(b.x0, b.z0, x1, b.z1), tempat: letakTertinggal(n, letak) }
}
const ZONA = { koper: zona('zona-koper-tertinggal', jumlahAwal().koper, letakKoperTertinggal), orang: zona('zona-terlambat', jumlahAwal().orang, letakTerlambat) }
const Zona = ({ z: { kotak, tempat } }: { z: (typeof ZONA)['koper'] }) => (
  <>
    <polygon points={kotak} fill="#FFF7E3" stroke="#D9A32E" strokeWidth=".2" strokeDasharray=".9 .6" />
    {tempat.map((p) => <ellipse key={`${p.x},${p.z}`} cx={px(p.x, p.z)} cy={py(p.z)} rx=".42" ry=".3" fill="none" stroke="#AAB9C1" strokeWidth=".12" />)}
  </>
)

const WARNA = ['#6EC6F0', '#9ABD8F', '#FFCB52', '#ED8B44', '#DB4A36']
/** Tinggi lantai 2 pada tampilan Semua: di bawah tepinya, muka depan lantai 1 terlihat, seperti gedung yang dipotong. */
const TINGGI_L2 = 8

const LETAK_TITIK: Record<PosTur, { x: number; z: number; l: 1 | 2 }> = {
  datang: { x: -TAPAK.x, z: 9, l: 2 },
  checkin: { x: -21, z: 3, l: 2 },
  jadwal: { x: -14, z: -11, l: 2 },
  keamanan: { x: 11, z: -1, l: 2 },
  koper: { x: 13, z: 8, l: 1 },
  gate: { x: 28, z: -2, l: 2 },
}

export function Denah2D() {
  const lantai = gunakanKeadaan((s) => s.lantai)
  const pos = gunakanKeadaan((s) => (s.halaman === 'tur' ? s.pos : null))
  const rekaman = gunakanKeadaan((s) => s.rekaman)
  const jam = gunakanKeadaan((s) => Math.floor(s.jam / 10) * 10)
  const awal = gunakanKeadaan((s) => (s.rekamanAwal === s.rekaman ? null : s.rekamanAwal))
  const isi = useMemo(() => (rekaman ? isiDenah(rekaman, jam) : null), [rekaman, jam])
  const jalurBuka = useMemo(() => [...new Set(rekaman?.jalur)].filter((j) => j >= 0).sort().join(), [rekaman])
  const loketBuka = rekaman?.loketBuka[Math.min(rekaman.loketBuka.length - 1, Math.floor(jam / 1800))] ?? 0

  const dua = lantai === 'keduanya'
  // Lantai 2 sendirian tidak memuat apron, jadi bidangnya dipersempit
  const [kiri, lebar] = lantai === 'l2' ? [-56, 98] : [-56, 118]
  const angkat = dua ? TINGGI_L2 : 0
  const atas = -13 - angkat
  const tinggi = 12 - atas
  const letak = (x: number, z: number, y: number): CSSProperties => ({ left: `${((px(x, z) - kiri) / lebar) * 100}%`, top: `${((py(z, y) - atas) / tinggi) * 100}%` })
  // Sama dengan adegan 3D: titik bernomor di ringkasan, keterangan keadaan di dalam pos
  const diPos = pos !== null && pos !== 'ringkasan'
  const ada = (l: 1 | 2) => dua || lantai === `l${l}`

  return (
    <div className="denah" style={{ aspectRatio: `${lebar} / ${tinggi}`, '--nisbah': lebar / tinggi } as CSSProperties}>
      <svg viewBox={`${kiri} ${atas} ${lebar} ${tinggi}`} aria-hidden="true">
        {ada(1) ? (
          <>
            <Sekitar />
            <LantaiSatu />
            {isi ? <Koper titik={isi.koper} /> : null}
          </>
        ) : null}
        {ada(2) ? (
          <g transform={`translate(0 ${-angkat})`}>
            <LantaiDua buka={loketBuka} jalur={jalurBuka} tiang={dua} />
            {isi ? <Orang titik={isi.l2} /> : null}
          </g>
        ) : null}
      </svg>
      {diPos && isi ? (
        <>
          {ada(2) && isi.antreCheckin && pos !== 'keamanan' ? <Antre gaya={letak(-28, 7.5, angkat)} m={isi.antreCheckin.menit} /> : null}
          {ada(2) && isi.antreKeamanan && ['jadwal', 'keamanan', 'gate'].includes(pos) ? <Antre gaya={letak(-7, -8.6, angkat)} m={isi.antreKeamanan.menit} /> : null}
          {ada(2) && pos === 'gate' ? <Tertinggal gaya={letak(33, 3, angkat)} n={isi.terlambat} lalu={awal && jumlahTerlambat(awal, jam)} teks={(n) => `Ketinggalan pesawat ${orang(n)} orang`} /> : null}
          {ada(1) && pos === 'koper' ? <Tertinggal gaya={letak(27, -9, 0)} n={isi.koperTertinggal} lalu={awal && jumlahKoperTertinggal(awal, jam)} teks={(n) => `Tertinggal ${orang(n)} koper`} /> : null}
        </>
      ) : null}
      {URUTAN.map((p, i) => {
        const { x, z, l } = LETAK_TITIK[p]
        return !diPos && ada(l) ? (
          <a key={p} className="titik ada" href={`#${p}`} aria-label={`Pos ${i + 1}: ${naskah.pos[p].nama}`} style={letak(x, z, l === 2 ? angkat : 0)}>
            <span className="titik-bulat">{i + 1}</span>
            <span className="titik-nama" aria-hidden="true">
              {naskah.pos[p].nama}
            </span>
          </a>
        ) : null
      })}
    </div>
  )
}

/** Sama dengan label adegan 3D: menit bulat. */
const teksLama = (m: number) => `Terlama ${menit(m < 1 ? m : Math.round(m))}`
const Antre = ({ gaya, m }: { gaya: CSSProperties; m: number }) => (
  <span className="keadaan ada" data-warna={m >= 15 ? 'koral' : m >= 5 ? 'kuning' : 'biru'} style={gaya}>
    <span className="keadaan-bulat" />
    <span className="keadaan-teks">{teksLama(m)}</span>
  </span>
)
/** Teksnya ke kiri titik karena zonanya di sisi kanan denah. `lalu` = jumlah di kondisi awal pada jam yang sama. */
const Tertinggal = ({ gaya, n, lalu, teks }: { gaya: CSSProperties; n: number; lalu: number | null; teks: (n: number) => string }) =>
  n || lalu ? (
    <span className="keadaan ada keadaan-balik" data-warna={n ? 'koral' : 'biru'} style={gaya}>
      <span className="keadaan-bulat" />
      <span className="keadaan-teks">
        {teks(n)}
        {lalu === null ? null : <span className="keadaan-tadinya">tadinya {orang(lalu)}</span>}
      </span>
    </span>
  ) : null

/** Titik bulat = garis sepanjang nol dengan ujung bundar, jadi ratusan orang cukup beberapa path. */
const jejak = (t: Titik[], y: number) => t.map((p) => `M${px(p.x, p.z).toFixed(2)} ${py(p.z, y).toFixed(2)}h0`).join('')

const Orang = memo(function Orang({ titik }: { titik: Titik[] }) {
  const lama = titik.filter((t) => t.w === 4)
  return (
    <g fill="none" strokeLinecap="round">
      <path d={jejak(titik, 0.45)} stroke="#1C4F7C" strokeWidth="1.14" />
      <path d={jejak(titik.filter((t) => t.w < 0), 0.45)} stroke="#fff" strokeWidth=".8" />
      {WARNA.map((c, w) => (
        <path key={c} d={jejak(titik.filter((t) => t.w === w), 0.45)} stroke={c} strokeWidth=".84" />
      ))}
      {/* Tanda selain warna untuk yang menunggu 20 menit atau lebih */}
      <path d={jejak(lama, 1.4)} stroke="#16232B" strokeWidth=".45" />
    </g>
  )
})
const Koper = memo(function Koper({ titik }: { titik: Titik[] }) {
  return (
    <g fill="none" strokeLinecap="square">
      <path d={jejak(titik, 0.9)} stroke="#1C4F7C" strokeWidth=".85" />
      <path d={jejak(titik, 0.9)} stroke="#FFCB52" strokeWidth=".55" />
    </g>
  )
})

const { x: X, z: Z } = TAPAK
const POHON: [number, number][] = [[-30, -17], [-21, -17.5], [-9, -17], [6, -17.5], [18, -17], [29, -17.5]]
const marka = (x: number) => [-14, -8, -2, 4, 10].map((z) => `M${px(x, z)} ${py(z)}L${px(x, z + 3)} ${py(z + 3)}`).join('')
/** Pita alur di lantai, dari jalan yang sama dengan adegan 3D. */
const pita = (id: string) => `M${denah.jalan(id).titikSudut.map(([x, z]) => `${px(x, z).toFixed(1)} ${py(z).toFixed(1)}`).join('L')}`
const PITA_ORANG = ['masuk', 'ke-keamanan', 'bagi-jalur', 'bagi-jalur-belakang', 'jalur1', 'jalur2', 'jalur3', 'jalur4', 'ke-tunggu', 'gate1', 'gate2'].map(pita).join('')

const Sekitar = memo(function Sekitar() {
  return (
    <>
      <polygon points={datar(-60, -21, 75, 22)} fill="#F1F9FE" />
      <polygon points={datar(43, -21, 75, 22)} fill="#E3EDF2" />
      {POHON.map(([x, z]) => (
        <g key={`${x},${z}`}>
          <ellipse cx={px(x, z)} cy={py(z)} rx="1.5" ry=".6" fill="#16232B" opacity=".08" />
          <circle cx={px(x, z)} cy={py(z, 1.7)} r="1.35" fill="#93BF9A" />
        </g>
      ))}
      <g transform="translate(12 0)">
        <Pesawat />
      </g>
    </>
  )
})

/** Tampak atas, hidung ke terminal; ekor biru berujung kuning. */
const Pesawat = () => (
  <g stroke="#1C4F7C" strokeWidth=".18" strokeLinejoin="round">
    <polygon points={titik3([36, -1], [40, -14], [42, -14], [41, -1], [41, 1], [42, 14], [40, 14], [36, 1])} fill="#fff" />
    <polygon points={titik3([29.5, 0], [31, -1.3], [45, -1.2], [47, 0], [45, 1.2], [31, 1.3])} fill="#fff" />
    <polygon points={titik3([43.5, -0.9], [46, -5], [47, -5], [46.5, 0], [47, 5], [46, 5], [43.5, 0.9])} fill="#6EC6F0" />
    <polygon points={titik3([45.4, -4], [46, -5], [47, -5], [46.9, -4])} fill="#FFCB52" />
    <polygon points={titik3([45.4, 4], [46, 5], [47, 5], [46.9, 4])} fill="#FFCB52" />
  </g>
)

const Pelat = ({ tepi }: { tepi: string }) => (
  <>
    <polygon points={titik3([-X, Z], [X, Z], [X, -Z], [X, -Z, -0.9], [X, Z, -0.9], [-X, Z, -0.9])} fill={tepi} />
    <polygon points={datar(-X, -Z, X, Z)} fill="#fff" stroke="#C3D3DB" strokeWidth=".15" />
  </>
)

const LantaiDua = memo(function LantaiDua({ buka, jalur, tiang }: { buka: number; jalur: string; tiang: boolean }) {
  const terbuka = new Set(URUTAN_BUKA.slice(0, buka).map((i) => `loket${i + 1}`))
  const padam = (id: string) => (id.startsWith('loket') ? !terbuka.has(id) : /^(xray|rol-baki|rol-ambil)\d$/.test(id) && !jalur.includes(String(Number(id.at(-1)) - 1)))
  return (
    <>
      {/* Jalan layang dan dek di sisi pintu masuk */}
      <polygon points={titik3([-49.5, Z], [-X, Z], [-X, Z, -0.9], [-49.5, Z, -0.9])} fill="#AAB9C1" />
      <polygon points={datar(-49.5, -Z, -38.5, Z)} fill="#D3DCE1" />
      <polygon points={datar(-38.5, -Z, -X, Z)} fill="#EDF4F8" />
      <path d={marka(-44)} stroke="#fff" strokeWidth=".5" />
      {tiang ? [-X, -X / 3, X / 3, X].map((x) => <path key={x} d={`M${px(x, Z)} ${py(Z, -0.9)}V${py(Z, -TINGGI_L2)}`} stroke="#A6D3EC" strokeWidth=".5" />) : null}
      <Pelat tepi="#A6D3EC" />
      <polygon points={titik3([-X, -Z], [X, -Z], [X, -Z, 2.2], [-X, -Z, 2.2])} fill="#EEF5F8" />
      <polygon points={titik3([-X, -Z, 2.2], [X, -Z, 2.2], [X, -Z, 2.6], [-X, -Z, 2.6])} fill="#6EC6F0" />
      <path d={PITA_ORANG} fill="none" stroke="#DDF1FB" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
      <Zona z={ZONA.orang} />
      <BendaLantai benda={BENDA.L2} padam={padam} />
    </>
  )
})

const LantaiSatu = memo(function LantaiSatu() {
  return (
    <>
      <Pelat tepi="#C3D3DB" />
      <path d={pita('traktor')} fill="none" stroke="#FFE7AE" strokeWidth="1" strokeLinecap="round" />
      <Zona z={ZONA.koper} />
      <BendaLantai benda={BENDA.L1} padam={() => false} />
    </>
  )
})
