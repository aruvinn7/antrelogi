/** Kerangka terminal saat 3D dimuat: bidikan dan sudut pandangnya sama dengan adegan, tanpa isi. Animasinya hanya opacity dan transform supaya tetap mulus saat utas utama sibuk. */
import { useMemo } from 'react'
import { denah, TAPAK, Y_LANTAI2, type Benda } from '../adegan/denah'
import { gunakanKeadaan } from '../keadaan'
import { AZIMUT, bidikanUntuk, ELEVASI, type Bidikan } from '../adegan/sudut'
import './penanda.css'

type Balok = [x0: number, x1: number, z0: number, z1: number, y0: number, y1: number]
type T3 = [x: number, z: number, y: number]

/** Proyeksi ortografik yang sama dengan KameraAdegan: kanan layar = (sin az, −cos az). Tiap bidikan boleh punya sudut sendiri. */
function buatProyeksi(b: Bidikan) {
  const rad = Math.PI / 180, az = (b.azimut ?? AZIMUT) * rad, el = (b.elevasi ?? ELEVASI) * rad
  const sa = Math.sin(az), ca = Math.cos(az), se = Math.sin(el), ce = Math.cos(el)
  const mendatar = (x: number, z: number) => sa * x - ca * z
  const tegak = (x: number, z: number, y: number) => (ca * x + sa * z) * se - y * ce
  const y = b.lantai === 1 ? 0 : b.lantai === 2 ? Y_LANTAI2 : Y_LANTAI2 / 2
  /** Dari yang terjauh ke yang terdekat menurut kamera. */
  const urut = (isi: Balok[]) => [...isi].sort((p, q) => ca * (p[0] + p[1] - q[0] - q[1]) + sa * (p[2] + p[3] - q[2] - q[3]))
  return {
    sa,
    ca,
    bidang: (...p: T3[]) => p.map(([x, z, t]) => `${mendatar(x, z).toFixed(1)},${tegak(x, z, t).toFixed(1)}`).join(' '),
    /** Kotak pandang = bidikan yang dibuka; "meet" di ruang tanpa kartu memberi skala yang sama dengan kamera. */
    pandang: [mendatar(b.x, b.z) - b.lebar / 2, tegak(b.x, b.z, y) - b.tinggi / 2, b.lebar, b.tinggi].map((n) => n.toFixed(1)).join(' '),
    luar: urut(LUAR),
    lantai1: urut(LANTAI1),
    lantai2: urut(LANTAI2),
  }
}
type Proyeksi = ReturnType<typeof buatProyeksi>

const { x: X, z: Z } = TAPAK, A = Y_LANTAI2
const dari = (b: Benda, y = 0, h = Math.min(b.h, 2.4)): Balok => [b.x0, b.x1, b.z0, b.z1, y + b.y0, y + b.y0 + h]
const pilih = (l: 'L1' | 'L2', m: RegExp) => denah.semuaBenda.filter((b) => b.l === l && m.test(b.id)).map((b) => dari(b, l === 'L2' ? A : 0))
const TANAH: Balok = [-100, 100, -64, 56, -0.4, 0]
const JALAN = denah.semuaBenda.filter((b) => b.m === 'jalan' || b.m === 'apron').map((b) => dari(b))
const LUAR = denah.semuaBenda.filter((b) => b.m === 'gedung' || b.m === 'layang').map((b) => dari(b, 0, b.h))
const LANTAI1 = pilih('L1', /^(ban-(maju|sortir)|cabang|kereta|meja|ruang|karusel)/)
const LANTAI2 = pilih('L2', /^(loket|ban-pengumpul|rol|xray|kursi|toko|meja|dinding)/)

function Kotak({ b: [x0, x1, z0, z1, y0, y1], p: { sa, ca, bidang } }: { b: Balok; p: Proyeksi }) {
  const x = ca >= 0 ? x1 : x0, z = sa >= 0 ? z1 : z0
  return (
    <>
      <polygon className="k-sisi" points={bidang([x, z0, y1], [x, z1, y1], [x, z1, y0], [x, z0, y0])} />
      <polygon className="k-muka" points={bidang([x0, z, y1], [x1, z, y1], [x1, z, y0], [x0, z, y0])} />
      <polygon className="k-atas" points={bidang([x0, z0, y1], [x1, z0, y1], [x1, z1, y1], [x0, z1, y1])} />
    </>
  )
}
const Kumpulan = ({ isi, p }: { isi: Balok[]; p: Proyeksi }) => isi.map((b) => <Kotak key={b.join()} b={b} p={p} />)

export function Kerangka({ pesan, selesai, hilang }: { pesan: string | null; selesai: boolean; hilang: () => void }) {
  const pos = gunakanKeadaan((s) => (s.halaman === 'tur' ? s.pos : 'ringkasan'))
  // Lantai 1 memudarkan lantai 2
  const dua = gunakanKeadaan((s) => s.lantai !== 'l1')
  const p = useMemo(() => buatProyeksi(bidikanUntuk(pos, dua ? 'keduanya' : 'lantai1')), [pos, dua])
  return (
    <div className="kerangka" data-selesai={selesai ? '' : undefined} onAnimationEnd={(e) => { if (e.target === e.currentTarget) hilang() }}>
      <div className="kerangka-ruang" aria-hidden="true">
        <svg viewBox={p.pandang}>
          <g className="k-tanah"><Kotak p={p} b={TANAH} /></g>
          <g className="k-jalan"><Kumpulan p={p} isi={JALAN} /></g>
          <Kumpulan p={p} isi={p.luar} />
          {/* Lantai 1 terbuka di muka depan, lalu pelat lantai 2 dengan dinding belakang */}
          <g className="k-lantai"><Kotak p={p} b={[-X, X, -Z, Z, 0, 0.2]} /></g>
          <polygon className="k-dalam" points={p.bidang([-X, -Z, 0], [X, -Z, 0], [X, -Z, A], [-X, -Z, A])} />
          <Kumpulan p={p} isi={p.lantai1} />
          {dua ? (
            <>
              <g className="k-lantai">
                <Kotak p={p} b={[-X, X, -Z, Z, A - 0.6, A]} />
                <Kotak p={p} b={[-X, X, -Z - 0.3, -Z, A, A + 4.5]} />
              </g>
              <Kumpulan p={p} isi={p.lantai2} />
            </>
          ) : null}
        </svg>
      </div>
      <span className="kerangka-kilau" aria-hidden="true" />
      {selesai || !pesan ? null : (
        <div className="kerangka-pesan" role="status">
          <span className="kerangka-bilah" aria-hidden="true" />
          <p>{pesan}</p>
        </div>
      )}
    </div>
  )
}
