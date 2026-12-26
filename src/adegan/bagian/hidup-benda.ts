import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three'
import { Penyusun } from '../prosedural/penyusun'
import { rakit } from '../rakit'
import { KOI, LINTASAN_ROBOT } from './hidup-gerak'

/** Bentuk robot pembersih, jejak basahnya, dan ikan koi. Hewan berkaki dan kupu-kupu ada di hidup-hewan.ts. */
const PUTIH = '#FFFFFF', LANGIT = '#6EC6F0', LAUT = '#2F8FCB', TUA = '#2B5D8A', KARET = '#6F828D'

/** Nomor di aBagian: 1 dan 2 = sikat kiri dan kanan yang berputar, 3 = lampu yang berdenyut. */
export const SIKAT = { x: 0.33, z: 0.3 } as const
export const buatRobot = rakit('hidup.robot', (): BufferGeometry => {
  const potong: { g: BufferGeometry; n: number }[] = [], bagian = (n: number, f: (p: Penyusun) => void) => { const p = new Penyusun(); p.kasar = 0.3; f(p); potong.push({ g: p.jadi(), n }) }
  bagian(0, (p) => {
    // badan: tumpukan cincin superelips, makin ke atas makin mengecil dan membulat
    const cin = (y: number, hx: number, hz: number, x = 0, n = 2.9, m = 36) => Array.from({ length: m }, (_, i) => { const a = (i / m) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return new Vector3(x + hx * Math.sign(c) * Math.abs(c) ** (2 / n), y, -hz * Math.sign(s) * Math.abs(s) ** (2 / n)) })
    p.cincin([cin(0.035, 0.43, 0.33), cin(0.085, 0.452, 0.352)], KARET, { kasar: 0.8 })
    const profil: readonly (readonly [number, number, number, number, string])[] = [
      [0.07, 0.44, 0.34, 0, PUTIH], [0.09, 0.468, 0.368, 0, PUTIH], [0.13, 0.482, 0.38, 0, PUTIH], [0.27, 0.482, 0.38, 0, PUTIH], [0.272, 0.476, 0.374, 0, LAUT], [0.31, 0.476, 0.374, 0, LAUT], [0.312, 0.48, 0.378, 0, PUTIH],
      [0.42, 0.466, 0.366, -0.004, PUTIH], [0.52, 0.438, 0.342, -0.014, PUTIH], [0.6, 0.398, 0.31, -0.028, PUTIH], [0.655, 0.346, 0.268, -0.044, PUTIH], [0.69, 0.28, 0.215, -0.058, PUTIH], [0.708, 0.2, 0.152, -0.07, PUTIH], [0.714, 0.1, 0.076, -0.078, PUTIH], [0.715, 0.002, 0.002, -0.08, PUTIH],
    ]
    p.cincin(profil.map(([y, hx, hz, x]) => cin(y, hx, hz, x)), (i) => profil[i]![4], { ao: 0.86, aoTinggi: 0.3 })
    // muka: layar gelap miring dengan dua mata, di dalam bingkai tipis
    const m = new Matrix4().makeRotationZ(0.36).setPosition(0.405, 0.485, 0)
    p.bulat('#DCEBF4', -0.028, 0.026, -0.108, 0.108, -0.205, 0.205, 0.027, 2, { m }); p.bulat('#1F3B50', -0.02, 0.034, -0.088, 0.088, -0.185, 0.185, 0.026, 2, { m, kasar: 0.12 })
    for (const z of [-0.078, 0.078]) p.bulat('#8FE0FF', 0.024, 0.041, -0.036, 0.036, z - 0.021, z + 0.021, 0.02, 2, { m, menyala: 0.9 })
    // lampu depan, sensor samping, tutup tangki, pegangan belakang
    p.bulat('#FFF6DC', 0.462, 0.488, 0.178, 0.206, -0.16, 0.16, 0.012, 2, { menyala: 0.75 })
    for (const s of [-1, 1]) { p.bulat(TUA, -0.05, 0.05, 0.17, 0.2, s > 0 ? 0.372 : -0.386, s > 0 ? 0.386 : -0.372, 0.007, 1); p.batang(PUTIH, new Vector3(-0.4, 0.44, s * 0.2), new Vector3(-0.51, 0.6, s * 0.2), 0.021, 0.021, 8); p.bulat('#FFCB52', -0.487, -0.468, 0.17, 0.215, s * 0.24 - 0.035, s * 0.24 + 0.035, 0.009, 1, { menyala: 0.5 }) }
    p.batang(LANGIT, new Vector3(-0.51, 0.6, -0.225), new Vector3(-0.51, 0.6, 0.225), 0.026, 0.026, 10)
    p.tabung(LANGIT, -0.12, 0, 0.695, 0.722, 0.13, 0.122, 28); p.tabung(PUTIH, -0.12, 0, 0.72, 0.73, 0.1, 0.092, 24)
    p.tabung('#EBF0F4', -0.12, 0, 0.725, 0.84, 0.016, 0.013, 8)
    // lengan sikat dan bilah karet penyedot di belakang
    for (const s of [-1, 1]) p.batang(LAUT, new Vector3(SIKAT.x, 0.11, s * 0.27), new Vector3(SIKAT.x, 0.05, s * SIKAT.z), 0.05, 0.04, 10)
    const lengkung = (r: number, y: number) => Array.from({ length: 13 }, (_, i) => { const z = -0.31 + (i / 12) * 0.62; return [-0.49 + 0.55 * z * z - r, y, z] as const })
    const a = lengkung(0, 0.055), b = lengkung(0.03, 0.055), c = lengkung(0.03, 0.006), d = lengkung(0, 0.006); for (let i = 0; i < 12; i++) { p.segi4(KARET, a[i]!, a[i + 1]!, b[i + 1]!, b[i]!); p.segi4(KARET, b[i]!, b[i + 1]!, c[i + 1]!, c[i]!); p.segi4(KARET, d[i]!, d[i + 1]!, a[i + 1]!, a[i]!) }
    p.kotak(LAUT, -0.51, -0.4, 0.05, 0.08, -0.12, 0.12)
  })
  for (const n of [1, 2]) bagian(n, (p) => {
    p.tabung(LAUT, 0, 0, 0.026, 0.05, 0.075, 0.06, 14)
    for (let i = 0; i < 18; i++) { const u = (i / 18) * Math.PI * 2, w = i % 3 ? '#BFE2F4' : LANGIT, e = 0.12, t = (r: number, v: number, y: number) => [r * Math.cos(v), y, -r * Math.sin(v)]; p.segi4(w, t(0.06, u - e, 0.032), t(0.155, u - e * 0.8 + 0.1, 0.01), t(0.155, u + e * 0.8 + 0.1, 0.01), t(0.06, u + e, 0.032)) }
  })
  bagian(3, (p) => { p.bulat('#FFCB52', -0.158, -0.082, 0.835, 0.905, -0.038, 0.038, 0.036, 2, { menyala: 0.9 }) })
  const n = potong.reduce((a, x) => a + x.g.attributes.position!.count, 0), h = new BufferGeometry(), idx: number[] = [], nomor = new Float32Array(n)
  for (const nama of ['position', 'normal', 'color', 'aData']) { const k = potong[0]!.g.attributes[nama]!.itemSize, a = new Float32Array(n * k); let o = 0; for (const x of potong) { a.set(x.g.attributes[nama]!.array, o); o += x.g.attributes[nama]!.array.length } h.setAttribute(nama, new BufferAttribute(a, k)) }
  let o = 0; for (const x of potong) { const c = x.g.attributes.position!.count, i = x.g.index!; nomor.fill(x.n, o, o + c); for (let k = 0; k < i.count; k++) idx.push(o + i.getX(k)); o += c }
  h.setAttribute('aBagian', new BufferAttribute(nomor, 1)); h.setIndex(idx); h.name = 'robot-pel'; h.computeBoundingSphere()
  return h
})

/** Pita mendatar sepanjang lintasan robot. aJejak = (jarak dari awal lintasan, sisi -1..1); shader memudarkannya menurut letak robot. */
export function buatJejak(lebar: number): BufferGeometry {
  const J = LINTASAN_ROBOT, t = J.titikSudut, n = t.length, pos: number[] = [], a: number[] = [], idx: number[] = []; let d = 0
  t.forEach(([x, z], i) => {
    const q = t[i ? i - 1 : n - 2]!, r = t[i < n - 1 ? i + 1 : 1]!, l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, ux = -(r[1] - q[1]) / l, uz = (r[0] - q[0]) / l
    if (i) d += Math.hypot(x - t[i - 1]![0], z - t[i - 1]![1])
    for (const s of [-1, 1]) { pos.push(x + ux * s * lebar / 2, 0, z + uz * s * lebar / 2); a.push(d, s) }
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k) }
  })
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aJejak', new BufferAttribute(new Float32Array(a), 2)); g.setIndex(idx); g.name = 'jejak-basah'; g.computeBoundingSphere()
  return g
}

/** Semua koi: panjang badan 1, hidung di +0,5. aIkan = (nomor, 1 = bayangannya di dasar, jenis bagian: 0 badan, 1 sirip). Bayangan digambar lebih dulu. */
export const buatKoi = rakit('hidup.koi', (): BufferGeometry => {
  const p = new Penyusun(), RUAS = 11, SISI = 8, v = (x: number, y: number, z: number) => new Vector3(x, y, z)
  const badan: Vector3[][] = []
  for (let i = 0; i <= RUAS; i++) { const u = (i / RUAS) ** 1.35, x = 0.5 - u * 0.78, h = 1 - Math.min(1, u / 0.34), w = 0.002 + 0.104 * Math.sqrt(1 - h * h) * (1 - 0.86 * Math.max(0, (u - 0.34) / 0.66) ** 1.35); badan.push(Array.from({ length: SISI }, (_, k) => { const a = (k / SISI) * Math.PI * 2; return v(x, Math.sin(a) * w * 1.05, -Math.cos(a) * w) })) }
  p.cincin(badan, PUTIH, {}, true)
  const nBadan = p.jadi().attributes.position!.count
  const segi = (...t: Vector3[]) => { for (let i = 1; i + 1 < t.length; i++) { const f = (q: Vector3) => [q.x, q.y, q.z]; p.segi4(PUTIH, f(t[0]!), f(t[i]!), f(t[i + 1]!), f(t[i + 1]!)) } }
  // ekor bercabang yang direbahkan supaya terbaca dari atas; sirip dada melebar ke samping; sirip punggung tipis
  for (const s of [-1, 1]) {
    segi(v(-0.25, 0.01, 0), v(-0.36, 0.02, s * 0.055), v(-0.5, 0.025, s * 0.115), v(-0.485, 0.02, s * 0.06), v(-0.4, 0.015, 0))
    segi(v(0.24, 0, s * 0.075), v(0.2, 0.01, s * 0.17), v(0.12, 0.01, s * 0.2), v(0.1, 0, s * 0.13), v(0.16, 0, s * 0.08)); segi(v(-0.1, 0, s * 0.05), v(-0.15, 0, s * 0.1), v(-0.2, 0, s * 0.09), v(-0.17, 0, s * 0.03))
  }
  const satu = p.jadi(), P = satu.attributes.position!, Q = satu.attributes.normal!, c = P.count, I = satu.index!, m = KOI.length * 2, pos = new Float32Array(m * c * 3), nor = new Float32Array(m * c * 3), ikan = new Float32Array(m * c * 3), idx: number[] = []
  for (let b = 0; b < m; b++) {
    const bayang = b < KOI.length ? 1 : 0, no = b % KOI.length; pos.set(P.array, b * c * 3); nor.set(Q.array, b * c * 3)
    for (let i = 0; i < c; i++) ikan.set([no, bayang, i < nBadan ? 0 : 1], (b * c + i) * 3); for (let i = 0; i < I.count; i++) idx.push(b * c + I.getX(i))
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('aIkan', new BufferAttribute(ikan, 3)); g.setIndex(idx); g.name = 'koi'
  return g
})
