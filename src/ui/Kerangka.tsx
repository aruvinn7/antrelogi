/** Kerangka terminal saat 3D dimuat: bidikan dan sudut pandangnya sama dengan adegan, tanpa isi. Animasinya hanya opacity dan transform supaya tetap mulus saat utas utama sibuk. */
import { denah, TAPAK, Y_LANTAI2, type Benda } from '../adegan/denah'
import { gunakanKeadaan } from '../keadaan'
import type { PosId } from '../konten/naskah'
import { AZIMUT, BIDIKAN, ELEVASI } from '../adegan/sudut'
import './penanda.css'

type Balok = [x0: number, x1: number, z0: number, z1: number, y0: number, y1: number]
type T3 = [x: number, z: number, y: number]

const rad = Math.PI / 180, sa = Math.sin(AZIMUT * rad), ca = Math.cos(AZIMUT * rad), se = Math.sin(ELEVASI * rad), ce = Math.cos(ELEVASI * rad)
/** Proyeksi ortografik yang sama dengan KameraAdegan: kanan layar = (sin az, −cos az). */
const mendatar = (x: number, z: number) => sa * x - ca * z
const tegak = (x: number, z: number, y: number) => (ca * x + sa * z) * se - y * ce
const bidang = (...p: T3[]) => p.map(([x, z, y]) => `${mendatar(x, z).toFixed(1)},${tegak(x, z, y).toFixed(1)}`).join(' ')

/** Kotak pandang = bidikan pos yang dibuka; "meet" di ruang tanpa kartu memberi skala yang sama dengan kamera. */
function pandang(pos: PosId) {
  const b = BIDIKAN[pos], y = b.lantai === 1 ? 0 : b.lantai === 2 ? Y_LANTAI2 : Y_LANTAI2 / 2
  return [mendatar(b.x, b.z) - b.lebar / 2, tegak(b.x, b.z, y) - b.tinggi / 2, b.lebar, b.tinggi].map((n) => n.toFixed(1)).join(' ')
}

const { x: X, z: Z } = TAPAK, A = Y_LANTAI2
const dari = (b: Benda, y = 0, h = Math.min(b.h, 2.4)): Balok => [b.x0, b.x1, b.z0, b.z1, y + b.y0, y + b.y0 + h]
const pilih = (l: 'L1' | 'L2', m: RegExp) => denah.semuaBenda.filter((b) => b.l === l && m.test(b.id)).map((b) => dari(b, l === 'L2' ? A : 0))
/** Dari yang terjauh ke yang terdekat menurut kamera. */
const urut = (b: Balok[]) => b.sort((p, q) => ca * (p[0] + p[1] - q[0] - q[1]) + sa * (p[2] + p[3] - q[2] - q[3]))
const TANAH: Balok = [-100, 100, -64, 56, -0.4, 0]
const JALAN = denah.semuaBenda.filter((b) => b.m === 'jalan' || b.m === 'apron').map((b) => dari(b))
const LUAR = urut(denah.semuaBenda.filter((b) => b.m === 'gedung' || b.m === 'layang').map((b) => dari(b, 0, b.h)))
const LANTAI1 = urut(pilih('L1', /^(ban|cabang|kereta|meja|ruang)/))
const LANTAI2 = urut(pilih('L2', /^(loket|ban-pengumpul|rol|xray|kursi|toko|meja|dinding)/))

function Kotak({ b: [x0, x1, z0, z1, y0, y1] }: { b: Balok }) {
  const x = ca >= 0 ? x1 : x0, z = sa >= 0 ? z1 : z0
  return (
    <>
      <polygon className="k-sisi" points={bidang([x, z0, y1], [x, z1, y1], [x, z1, y0], [x, z0, y0])} />
      <polygon className="k-muka" points={bidang([x0, z, y1], [x1, z, y1], [x1, z, y0], [x0, z, y0])} />
      <polygon className="k-atas" points={bidang([x0, z0, y1], [x1, z0, y1], [x1, z1, y1], [x0, z1, y1])} />
    </>
  )
}
const Kumpulan = ({ isi }: { isi: Balok[] }) => isi.map((b) => <Kotak key={b.join()} b={b} />)

export function Kerangka({ pesan, selesai, hilang }: { pesan: string; selesai: boolean; hilang: () => void }) {
  const pos = gunakanKeadaan((s) => (s.halaman === 'tur' ? s.pos : 'ringkasan'))
  // Pos koper memudarkan lantai 2
  const dua = gunakanKeadaan((s) => s.lantai !== 'l1')
  return (
    <div className="kerangka" data-selesai={selesai ? '' : undefined} onAnimationEnd={(e) => { if (e.target === e.currentTarget) hilang() }}>
      <div className="kerangka-ruang" aria-hidden="true">
        <svg viewBox={pandang(pos)}>
          <g className="k-tanah"><Kotak b={TANAH} /></g>
          <g className="k-jalan"><Kumpulan isi={JALAN} /></g>
          <Kumpulan isi={LUAR} />
          {/* Lantai 1 terbuka di muka depan, lalu pelat lantai 2 dengan dinding belakang */}
          <g className="k-lantai"><Kotak b={[-X, X, -Z, Z, 0, 0.2]} /></g>
          <polygon className="k-dalam" points={bidang([-X, -Z, 0], [X, -Z, 0], [X, -Z, A], [-X, -Z, A])} />
          <Kumpulan isi={LANTAI1} />
          {dua ? (
            <>
              <g className="k-lantai">
                <Kotak b={[-X, X, -Z, Z, A - 0.6, A]} />
                <Kotak b={[-X, X, -Z - 0.3, -Z, A, A + 4.5]} />
              </g>
              <Kumpulan isi={LANTAI2} />
            </>
          ) : null}
        </svg>
      </div>
      <span className="kerangka-kilau" aria-hidden="true" />
      {selesai ? null : (
        <div className="kerangka-pesan" role="status">
          <span className="kerangka-bilah" aria-hidden="true" />
          <p>{pesan}</p>
        </div>
      )}
    </div>
  )
}
