import { denah, TAPAK } from '../denah'
import { mulus, simplex } from './kebisingan'
import { jarakUtara } from './rencana-utara'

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
  // sisi selatan jalan depan: tujuan orang yang menyeberang di zebra
  { x0: -30, x1: 19, z0: depan.z1 + 0.3, z1: depan.z1 + 2.1 },
]
const garisT = ['kereta-koper', 'pagar-apron', 'pagar-belakang'].map((id) => denah.jalan(id).titikSudut)

/** Di selatan garis ini benda-benda utara tidak mungkin yang terdekat (ada gedung terminal di antaranya). */
const Z_UTARA = -10
/** Jarak ke benda terdekat yang harus berdiri di tanah rata. */
export function jarakBangunan(x: number, z: number): number {
  let d = Infinity
  for (const b of T) d = Math.min(d, jarakKotak(b, x, z))
  for (const b of TROTOAR) d = Math.min(d, jarakKotak(b, x, z))
  d = Math.min(d, jarakKotak(PELATARAN.timur, x, z), jarakKotak(DEPAN, x, z), Math.max(0, Math.hypot(x - PUTARAN.x, z - PUTARAN.z) - PUTARAN.r))
  for (const g of garisT) d = Math.min(d, jarakRuas(g, x, z))
  return z < Z_UTARA ? jarakUtara(x, z, d) : d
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
  return z < Z_UTARA ? jarakUtara(x, z, d) : d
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
