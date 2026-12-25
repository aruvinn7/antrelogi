import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute } from 'three'
import { denah, TAPAK } from '../denah'
import { rakit } from '../rakit'
import { mulus, simplex } from './kebisingan'

export const SEED = 7
/** Tapak maket: dari deret pohon di barat jalan layang sampai tepi timur apron. Harus di dalam BATAS.T (peta.ts). */
export const ALAS = { x0: -56, x1: 96, z0: -60, z1: 60, tebal: 1.2 } as const
/** Muka tanah sedikit di bawah lantai 1 dan jalan supaya tidak berebut kedalaman. */
export const Y_TANAH = -0.05
export const TINGGI_MAKS = 0.9
const h1 = simplex(SEED), h2 = simplex(SEED + 1)

export const jarakKotak = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))
export function jarakRuas(p: readonly (readonly [number, number])[], x: number, z: number): number {
  let d = Infinity
  for (let i = 1; i < p.length; i++) {
    const P = p[i - 1]!, Q = p[i]!, ax = P[0], az = P[1], ux = Q[0] - ax, uz = Q[1] - az, l = ux * ux + uz * uz, k = l ? Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / l)) : 0
    const dx = x - ax - ux * k, dz = z - az - uz * k
    d = Math.min(d, dx * dx + dz * dz)
  }
  return Math.sqrt(d)
}

/** Di dalam tapak; bangunan kota di luar tepi maket tidak digambar. */
const T = denah.semuaBenda.filter((b) => b.l === 'T' && b.m !== 'garbarata' && b.id !== 'jalan-depan' && b.x1 > ALAS.x0)
/** Jalan depan masuk dari tepi barat maket dan berujung di bundaran putar balik, jadi tidak ada kendaraan yang hilang di tengah tapak. */
export const PUTARAN = { x: 29.5, z: (denah.benda('jalan-depan').z0 + denah.benda('jalan-depan').z1) / 2, r: 8.2, pulau: 3.1 } as const
export const DEPAN = { ...denah.benda('jalan-depan'), x0: ALAS.x0 as number, x1: PUTARAN.x - 6.5 }
/** Pelataran depan dan belakang gedung, dan pelataran layanan di antara pintu timur dan apron. */
export const PELATARAN = {
  depan: { x0: -TAPAK.x - 0.4, x1: 41.7, z0: TAPAK.z + 0.42, z1: denah.benda('parkir').z0 - 0.3 },
  belakang: { x0: -TAPAK.x - 0.4, x1: TAPAK.x + 0.4, z0: -TAPAK.z - 4.2, z1: -TAPAK.z - 0.42 },
  timur: { x0: TAPAK.x + 0.42, x1: denah.benda('apron').x0, z0: -TAPAK.z - 0.4, z1: TAPAK.z + 0.42 },
} as const
/** Trotoar; diturunkan dari kotak denah supaya ikut bila denah berubah. */
const depan = DEPAN, parkir = denah.benda('parkir'), akses = denah.benda('akses-parkir')
const L = 1.8
export const TROTOAR: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
  PELATARAN.depan, PELATARAN.belakang,
  { x0: parkir.x1 + 1.3, x1: parkir.x1 + 1.3 + L, z0: parkir.z0 - 0.3, z1: depan.z0 - 1.9 },
  { x0: akses.x1 + 0.3, x1: depan.x1 - 0.4, z0: depan.z0 - 1.9, z1: depan.z0 - 0.3 },
  { x0: denah.benda('jalan-layang').x1 + 1, x1: akses.x0 - 0.3, z0: depan.z0 - 1.9, z1: depan.z0 - 0.3 },
]
const garisT = ['kereta-koper', 'pagar-apron', 'pagar-belakang'].map((id) => denah.jalan(id).titikSudut)

/** Jarak ke benda terdekat yang harus berdiri di tanah rata. */
export function jarakBangunan(x: number, z: number): number {
  let d = Infinity
  for (const b of T) d = Math.min(d, jarakKotak(b, x, z))
  for (const b of TROTOAR) d = Math.min(d, jarakKotak(b, x, z))
  d = Math.min(d, jarakKotak(PELATARAN.timur, x, z), jarakKotak(DEPAN, x, z), Math.max(0, Math.hypot(x - PUTARAN.x, z - PUTARAN.z) - PUTARAN.r))
  for (const g of garisT) d = Math.min(d, jarakRuas(g, x, z))
  return d
}
/** Kotak yang menahan bukit; cukup diperiksa sampai 6 m. */
const KOTAK = [...T, ...TROTOAR, PELATARAN.timur, DEPAN].flatMap((b) => [b.x0, b.x1, b.z0, b.z1])
/** Sama dengan jarakBangunan, tetapi berhenti di 6 m (di atasnya topeng tetap 1) dan begitu bukitnya pasti nol. */
function jarakDekat(x: number, z: number): number {
  let d = 36
  for (let i = 0; i < KOTAK.length; i += 4) {
    const a = KOTAK[i]! - x, b = x - KOTAK[i + 1]!, c = KOTAK[i + 2]! - z, e = z - KOTAK[i + 3]!, u = a > 0 ? a : b > 0 ? b : 0, w = c > 0 ? c : e > 0 ? e : 0, q = u * u + w * w
    if (q < d) { if (q <= 1.44) return 0; d = q }
  }
  d = Math.min(Math.sqrt(d), Math.max(0, Math.hypot(x - PUTARAN.x, z - PUTARAN.z) - PUTARAN.r))
  for (const g of garisT) d = Math.min(d, jarakRuas(g, x, z))
  return d
}
/** Bukit landai: simplex 2 oktaf (28 dan 11 m) x topeng jarak bangunan (sampai 6 m) x tepi maket. */
export function tinggiTanah(x: number, z: number): number {
  const tepi = Math.min(x - ALAS.x0, ALAS.x1 - x, z - ALAS.z0, ALAS.z1 - z)
  if (tepi <= 0) return Y_TANAH
  const topeng = mulus(1.2, 6, jarakDekat(x, z)) * mulus(0, 5, tepi)
  if (topeng <= 0) return Y_TANAH
  const h = 0.5 + 0.5 * (h1(x / 28, z / 28) * 0.72 + h2(x / 11, z / 11) * 0.28)
  return Y_TANAH + TINGGI_MAKS * topeng * mulus(0.12, 0.9, h)
}

/** Kisi tanah. Warnanya dari tekstur makro; warna verteks hanya sedikit menggelapkan lereng. `jenis` = MUKA.kebun di bahan-luar.ts. */
export const buatTanah = rakit('sekitar.tanah', (langkah: number, jenis: number = 3): BufferGeometry => {
  const bagi = (a: number, b: number) => { const n = Math.round((b - a) / langkah); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n) }
  const xs = bagi(ALAS.x0, ALAS.x1), zs = bagi(ALAS.z0, ALAS.z1), nx = xs.length, nz = zs.length
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx: number[] = []
  const data = new Float32Array(nx * nz * 4), e = 0.6
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i]!, z = zs[j]!, k = (j * nx + i) * 3
    pos[k] = x; pos[k + 1] = tinggiTanah(x, z); pos[k + 2] = z
    const a = tinggiTanah(x - e, z) - tinggiTanah(x + e, z), b = tinggiTanah(x, z - e) - tinggiTanah(x, z + e), l = Math.hypot(a, 2 * e, b)
    nor[k] = a / l; nor[k + 1] = (2 * e) / l; nor[k + 2] = b / l
    col[k] = col[k + 1] = col[k + 2] = 1; data.set([1, jenis, 0, 1], (j * nx + i) * 4)
    if (i && j) { const q = j * nx + i, r = q - 1, s = q - nx, t = s - 1; idx.push(t, r, q, t, q, s) }
  }
  const g = new BufferGeometry(); g.name = 'tanah'
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('aData', new Float32BufferAttribute(data, 4))
  g.setIndex(new Uint32BufferAttribute(idx, 1)); g.computeBoundingSphere()
  return g
}, [[2]])
