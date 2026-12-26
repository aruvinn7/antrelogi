import { BufferAttribute, BufferGeometry, Color, Matrix4, SphereGeometry, Vector3 } from 'three'
import { rakit } from '../rakit'
import { KUPU, LANGKAH_KUCING, SKALA_KUCING, type Pose } from './hidup-gerak'

/**
 * Kucing dan anjing: satu kulit mulus tiap ekor. Bentuknya gabungan lembut kapsul (medan jarak) yang dijadikan jaring, jadi tidak ada sambungan;
 * geraknya 17 tulang yang dihitung di CPU dan dibengkokkan di shader. Ruang benda: depan +x, atas +y, berdiri di y = 0, sebelum diskalakan.
 */
export const TULANG = 17
const PANGGUL = 0, DADA = 1, KEPALA = 2, EKOR = 3, DEPAN = 7, BELAKANG = 11
type V3 = readonly [number, number, number]
interface Kapsul { t: number; a: V3; b: V3; ra: number; rb: number; k: number }
interface Rupa { badan: number; kaki: number; kepala: number; moncong: number; ekor: number; ruasEkor: number; anjing: boolean }
const RUPA: readonly Rupa[] = [
  { badan: 1, kaki: 1, kepala: 1, moncong: 0, ekor: 1, ruasEkor: 0.068, anjing: false },
  { badan: 1.13, kaki: 1.22, kepala: 1.08, moncong: 0.03, ekor: 1.5, ruasEkor: 0.044, anjing: true },
]
// sendi dalam sikap berdiri
const H = [-0.17, 0.235] as const, M = [-0.02, 0.245] as const, N = [0.15, 0.262] as const, E0 = [-0.222, 0.25] as const
const BAHU = [0.13, 0.21] as const, SIKU = [0.095, 0.115] as const, TAPAK_D = [0.13, 0.022] as const
const PAHA = [-0.17, 0.21] as const, LUTUT = [-0.133, 0.128] as const, TUMIT = [-0.207, 0.068] as const, JARI = [-0.182, 0.018] as const
const Z_DEPAN = 0.037, Z_BELAKANG = 0.043
const pj = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]), sd = (a: readonly [number, number], b: readonly [number, number]) => Math.atan2(b[1] - a[1], b[0] - a[0])
const PJ_LA = pj(BAHU, SIKU), PJ_LB = pj(SIKU, TAPAK_D), PJ_PA = pj(PAHA, LUTUT), PJ_PB = pj(LUTUT, TUMIT)
const SD_LA = sd(BAHU, SIKU), SD_LB = sd(SIKU, TAPAK_D), SD_PA = sd(PAHA, LUTUT), SD_PB = sd(LUTUT, TUMIT), SD_KAKI = sd(TUMIT, JARI)

function susunKapsul(r: Rupa): Kapsul[] {
  const h: Kapsul[] = [], c = (t: number, a: V3, b: V3, ra: number, rb: number, k = 0.026) => h.push({ t, a, b, ra, rb, k }), b = r.badan, kp = r.kepala, l = r.kaki
  c(PANGGUL, [-0.165, 0.226, 0], [-0.05, 0.232, 0], 0.066 * b, 0.064 * b); c(DADA, [-0.05, 0.232, 0], [0.112, 0.226, 0], 0.064 * b, 0.067 * b); c(DADA, [0.13, 0.206, 0], [0.142, 0.222, 0], 0.052 * b, 0.05 * b)
  c(KEPALA, [0.142, 0.246, 0], [0.198, 0.3, 0], 0.047 * b, 0.042 * kp)
  // tengkorak melebar, pipi, dan moncong
  c(KEPALA, [0.222, 0.326, -0.013], [0.222, 0.326, 0.013], 0.056 * kp, 0.056 * kp); c(KEPALA, [0.236, 0.307, -0.02], [0.236, 0.307, 0.02], 0.038 * kp, 0.038 * kp, 0.02)
  if (r.anjing) c(KEPALA, [0.262, 0.306, 0], [0.292 + r.moncong * 0.6, 0.3, 0], 0.032, 0.024, 0.022); else c(KEPALA, [0.266, 0.306, -0.008], [0.266, 0.306, 0.008], 0.021, 0.021, 0.016)
  for (let i = 0; i < 4; i++) { const x = E0[0] - i * r.ruasEkor, a = (0.0205 - i * 0.0012) * r.ekor, e = r.anjing ? (i === 3 ? 0.6 : 1 + 0.12 * i) : 1; c(EKOR + i, [x, E0[1], 0], [x - r.ruasEkor, E0[1], 0], a * e, (0.0193 - i * 0.0012) * r.ekor * (r.anjing && i === 3 ? 0.35 : e), 0.014) }
  for (const s of [0, 1]) {
    const z = (s ? 1 : -1) * Z_DEPAN * (0.5 + b / 2), w = (s ? 1 : -1) * Z_BELAKANG * (0.5 + b / 2), d = DEPAN + s * 2, k = BELAKANG + s * 3
    c(d, [BAHU[0], BAHU[1] - 0.008, z * 0.92], [SIKU[0], SIKU[1], z], 0.036 * l, 0.024 * l, 0.02); c(d + 1, [SIKU[0], SIKU[1], z], [TAPAK_D[0], TAPAK_D[1], z], 0.0235 * l, 0.0175 * l, 0.012); c(d + 1, [0.13, 0.0185 * l, z], [0.15, 0.0165 * l, z], 0.0195 * l, 0.0175 * l, 0.01)
    c(k, [PAHA[0] + 0.004, PAHA[1] - 0.008, w * 0.9], [LUTUT[0], LUTUT[1], w], 0.052 * l, 0.035 * l, 0.022); c(k + 1, [LUTUT[0], LUTUT[1], w], [TUMIT[0], TUMIT[1], w], 0.029 * l, 0.0185 * l, 0.014)
    c(k + 2, [TUMIT[0], TUMIT[1], w], [JARI[0], JARI[1] + 0.003, w], 0.0175 * l, 0.0175 * l, 0.01); c(k + 2, [JARI[0], 0.0185 * l, w], [JARI[0] + 0.026, 0.0165 * l, w], 0.0185 * l, 0.017 * l, 0.01)
  }
  return h
}
function jarakKapsul(c: Kapsul, x: number, y: number, z: number): number {
  const ux = c.b[0] - c.a[0], uy = c.b[1] - c.a[1], uz = c.b[2] - c.a[2], px = x - c.a[0], py = y - c.a[1], pz = z - c.a[2], t = Math.min(1, Math.max(0, (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)))
  return Math.hypot(px - ux * t, py - uy * t, pz - uz * t) - c.ra - (c.rb - c.ra) * t
}
function medan(ks: readonly Kapsul[], x: number, y: number, z: number): number {
  let d = 1
  for (const c of ks) { const e = jarakKapsul(c, x, y, z), h = Math.max(c.k - Math.abs(d - e), 0) / c.k; d = Math.min(d, e) - (h * h * c.k) / 4 }
  return d
}

/** Jaring permukaan (surface nets): satu titik per sel yang dilewati kulit, lalu ditarik tepat ke kulitnya. */
function jaring(f: (x: number, y: number, z: number) => number, min: V3, max: V3, s: number): { p: number[]; n: number[]; i: number[] } {
  const nx = Math.ceil((max[0] - min[0]) / s) + 1, ny = Math.ceil((max[1] - min[1]) / s) + 1, nz = Math.ceil((max[2] - min[2]) / s) + 1, v = new Float32Array(nx * ny * nz), id = (x: number, y: number, z: number) => (z * ny + y) * nx + x
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) v[id(x, y, z)] = f(min[0] + x * s, min[1] + y * s, min[2] + z * s)
  const no = new Int32Array(v.length).fill(-1), p: number[] = [], n: number[] = [], idx: number[] = [], g = [0, 0, 0], e = s * 0.2
  const arah = (x: number, y: number, z: number) => { g[0] = f(x + e, y, z) - f(x - e, y, z); g[1] = f(x, y + e, z) - f(x, y - e, z); g[2] = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(g[0]!, g[1]!, g[2]!) || 1; g[0]! /= l; g[1]! /= l; g[2]! /= l }
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0, a = 0, b = 0, c = 0
    for (let k = 0; k < 12; k++) {
      const u = k >> 2, q = k & 1, r = (k >> 1) & 1, A = u === 0 ? [0, q, r] : u === 1 ? [q, 0, r] : [q, r, 0], B = u === 0 ? [1, q, r] : u === 1 ? [q, 1, r] : [q, r, 1], va = v[id(x + A[0]!, y + A[1]!, z + A[2]!)]!, vb = v[id(x + B[0]!, y + B[1]!, z + B[2]!)]!
      if (va < 0 === vb < 0) continue
      const t = va / (va - vb); m++; a += A[0]! + (B[0]! - A[0]!) * t; b += A[1]! + (B[1]! - A[1]!) * t; c += A[2]! + (B[2]! - A[2]!) * t
    }
    if (!m) continue
    let X = min[0] + (x + a / m) * s, Y = min[1] + (y + b / m) * s, Z = min[2] + (z + c / m) * s
    for (let k = 0; k < 2; k++) { arah(X, Y, Z); const d = Math.max(-s * 0.5, Math.min(s * 0.5, f(X, Y, Z))); X -= g[0]! * d; Y -= g[1]! * d; Z -= g[2]! * d }
    arah(X, Y, Z); no[id(x, y, z)] = p.length / 3; p.push(X, Y, Z); n.push(g[0]!, g[1]!, g[2]!)
  }
  const segi = (a: number, b: number, c: number, d: number, balik: boolean) => { if (balik) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d) }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const o = v[id(x, y, z)]! < 0
    if (o !== v[id(x + 1, y, z)]! < 0) segi(no[id(x, y - 1, z - 1)]!, no[id(x, y, z - 1)]!, no[id(x, y, z)]!, no[id(x, y - 1, z)]!, !o)
    if (o !== v[id(x, y + 1, z)]! < 0) segi(no[id(x - 1, y, z - 1)]!, no[id(x - 1, y, z)]!, no[id(x, y, z)]!, no[id(x, y, z - 1)]!, !o)
    if (o !== v[id(x, y, z + 1)]! < 0) segi(no[id(x - 1, y - 1, z)]!, no[id(x, y - 1, z)]!, no[id(x, y, z)]!, no[id(x - 1, y, z)]!, !o)
  }
  return { p, n, i: idx }
}

/** Nomor hewan di `aHewan`; kupu-kupu ke-k bernomor KUPU_AWAL + k. */
export const KUCING = 0, ANJING_NO = 1, KUPU_AWAL = 2
/** Penampung satu geometri bersama: letak, normal, warna, aData (AO, jenis, menyala, kasar), dua tulang dan bobotnya, nomor hewan. */
export class Kulit {
  p: number[] = []; n: number[] = []; c: number[] = []; d: number[] = []; t: number[] = []; w: number[] = []; h: number[] = []; i: number[] = []
  get banyak() { return this.p.length / 3 }
  titik(x: number, y: number, z: number, nx: number, ny: number, nz: number, w: Color, ao: number, hewan: number, t: readonly number[], b: readonly number[]): number {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(w.r, w.g, w.b); this.d.push(ao, 0, 0, 0.8); this.t.push(t[0]!, t[1] ?? 0, t[2] ?? 0); this.w.push(b[0]!, b[1] ?? 0, b[2] ?? 0); this.h.push(hewan)
    return this.banyak - 1
  }
  jadi(): BufferGeometry {
    const g = new BufferGeometry(), f = (nama: string, a: number[], k: number) => g.setAttribute(nama, new BufferAttribute(new Float32Array(a), k))
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aData', this.d, 4); f('aRuas', this.t, 3); f('aBobot', this.w, 3); f('aHewan', this.h, 1); g.setIndex(this.i); g.name = 'hewan'
    return g
  }
}
const W = (h: string) => new Color(h), campur = (a: Color, b: Color, k: number) => a.clone().lerp(b, Math.min(1, Math.max(0, k))), tangga = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const WARNA = [
  { bulu: W('#EDB87F'), tua: W('#D99B5C'), putih: W('#FFFAF2'), telinga: W('#F0B6A6'), hidung: W('#D98880') },
  { bulu: W('#DBA874'), tua: W('#B98352'), putih: W('#FFF8EC'), telinga: W('#8E6040'), hidung: W('#2B3238') },
] as const

function kulitHewan(k: Kulit, no: 0 | 1, sel: number): void {
  const r = RUPA[no]!, w = WARNA[no]!, ks = susunKapsul(r), f = (x: number, y: number, z: number) => medan(ks, x, y, z), m = jaring(f, [E0[0] - 4 * r.ruasEkor - 0.05, -0.03, -0.12], [0.38, 0.42, 0.12], sel), awal = k.banyak
  const jarak = new Float64Array(TULANG)
  for (let q = 0; q < m.p.length; q += 3) {
    const x = m.p[q]!, y = m.p[q + 1]!, z = m.p[q + 2]!, nx = m.n[q]!, ny = m.n[q + 1]!, nz = m.n[q + 2]!
    jarak.fill(1); for (const c of ks) jarak[c.t] = Math.min(jarak[c.t]!, jarakKapsul(c, x, y, z))
    // tiga tulang terdekat; bobotnya turun mulus supaya lekukan sendi tidak patah
    const u = Array.from(jarak.keys()).sort((a, b) => jarak[a]! - jarak[b]!).slice(0, 3), d0 = jarak[u[0]!]!, b = u.map((t) => Math.exp(-(jarak[t]! - d0) / 0.0085)), batas = Math.exp(-(jarak[u[2]!]! - d0) / 0.0085) * 0.5
    b[2] = b[2]! - batas; b[1] = b[1]! - batas * 0.999; const jumlah = b[0]! + b[1]! + b[2]!; for (let e = 0; e < 3; e++) b[e]! /= jumlah
    // teduh di lekuk: seberapa cepat medan menjauh ke arah normal
    const ao = 0.62 + 0.38 * Math.min(1, Math.max(0, f(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05) / 0.045)), ekor = u[0]! >= EKOR && u[0]! < DEPAN
    let c = campur(w.bulu, w.tua, 0.5 * tangga(0.26, 0.31, y) * (x < 0.14 ? 1 : 0) + 0.18 * ny * (ekor ? 1 : 0))
    let p: number
    if (r.anjing) {
      p = Math.max(tangga(0.225, 0.19, y) * (x > -0.24 ? 1 : 0), tangga(0.07, 0.03, y), tangga(0.235, 0.262, x) * tangga(0.335, 0.31, y), tangga(0.14, 0.18, x) * tangga(0.29, 0.25, y), tangga(0.012, 0.004, Math.abs(z)) * tangga(0.225, 0.25, x))
      if (ekor) p = Math.max(tangga(0.25, 0.225, y), tangga(E0[0] - 3 * r.ruasEkor, E0[0] - 4 * r.ruasEkor, x))
      if (u[0]! >= DEPAN) p *= tangga(0.14, 0.08, y) 
    } else {
      p = Math.max(tangga(0.05, 0.036, y), tangga(0.248, 0.262, x) * tangga(0.322, 0.31, y), tangga(0.12, 0.155, x) * tangga(0.262, 0.235, y), u[0]! < EKOR ? tangga(0.185, 0.172, y) : 0)
      if (ekor) p = tangga(E0[0] - 3.35 * r.ruasEkor, E0[0] - 3.65 * r.ruasEkor, x)
    }
    c = campur(c, w.putih, p)
    k.titik(x, y, z, nx, ny, nz, c, ao, no, u, b)
  }
  for (const i of m.i) k.i.push(awal + i)
  // mata, hidung, dan telinga menempel pada tulang kepala
  const tempel = (g: BufferGeometry, wa: Color, ao = 1) => { const P = g.attributes.position!, Q = g.attributes.normal!, a = k.banyak; for (let i = 0; i < P.count; i++) k.titik(P.getX(i), P.getY(i), P.getZ(i), Q.getX(i), Q.getY(i), Q.getZ(i), wa, ao, no, [KEPALA], [1]); for (let i = 0; i < g.index!.count; i++) k.i.push(a + g.index!.getX(i)); g.dispose() }
  const bola = (x: number, y: number, z: number, s: number, wa: Color, sx = 1, sy = 1) => tempel(new SphereGeometry(s, 8, 6).scale(sx, sy, 1).translate(x, y, z), wa)
  const kp = r.kepala, hitam = W('#22292F'), dahi = 0.222 + 0.05 * kp
  for (const s of [-1, 1]) { bola(dahi - 0.003, 0.333, s * 0.028 * kp, 0.0122, hitam, 0.75, 1.12); bola(dahi + 0.0055, 0.339, s * 0.025 * kp, 0.0038, w.putih) }
  if (r.anjing) bola(0.292 + r.moncong * 0.6 + 0.019, 0.312, 0, 0.0105, w.hidung, 0.8, 0.85); else bola(0.286, 0.315, 0, 0.0058, w.hidung, 0.8, 0.8)
  for (const s of [-1, 1]) telinga(tempel, r, s, w.bulu.clone().lerp(w.tua, r.anjing ? 0.55 : 0.35), w.telinga)
}
/** Telinga segitiga berujung bulat, sedikit cekung ke depan dan miring keluar. */
function telinga(tempel: (g: BufferGeometry, w: Color, ao?: number) => void, r: Rupa, s: number, luar: Color, dalam: Color): void {
  const T = r.anjing ? 0.062 : 0.058, L = r.anjing ? 0.029 : 0.031, m = new Matrix4().makeRotationY(-s * 0.5).premultiply(new Matrix4().makeRotationX(s * 0.3)).premultiply(new Matrix4().makeRotationZ(-0.12)).setPosition(0.208, 0.326 + 0.036 * r.kepala, s * 0.031 * r.kepala)
  // muka: 1 = punggung telinga (menghadap -x), -1 = sisi dalam
  for (const muka of [1, -1] as const) {
    const p: number[] = [], n: number[] = [], idx: number[] = [], B = 6, K = 6, ciut = muka > 0 ? 1 : 0.7
    for (let a = 0; a <= B; a++) for (let b = 0; b <= K; b++) {
      const v = (a / B) * (muka > 0 ? 1 : 0.86), u = (b / K) * 2 - 1, lebar = L * ciut * (1 - v ** 1.5) ** 0.75, tebal = 0.013 * (1 - v * 0.8) * (1 - u * u), x = muka > 0 ? -tebal : 0.0025 - tebal * 0.25
      p.push(x + 0.006 * u * u, v * T, u * lebar); const q = new Vector3(muka > 0 ? -1 : 1, 0.25, u * (muka > 0 ? 0.9 : -0.35)).normalize(); n.push(q.x, q.y, q.z)
    }
    for (let a = 0; a < B; a++) for (let b = 0; b < K; b++) { const i = a * (K + 1) + b, j = i + 1, k = i + K + 1, l = k + 1; if (muka > 0) idx.push(i, j, l, i, l, k); else idx.push(i, l, j, i, k, l) }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx); g.applyMatrix4(m); tempel(g, muka > 0 ? luar : dalam, muka > 0 ? 1 : 0.9)
  }
}

/** Kupu-kupu ke-k: badan kapsul kecil dan empat sayap bertepi lengkung. Sisi sayap ada di aRuas.x (-1, 0, 1); engselnya di z = 0. */
const WARNA_KUPU = [['#FFFFFF', '#BFD9E8', '#6A8596'], ['#7CC4F0', '#2F8FCB', '#2B5D8A'], ['#FFD968', '#F5B63E', '#A86F2A'], ['#F7B7CB', '#E58AAA', '#94546C'], ['#F9A65A', '#E5742F', '#4A3A36']] as const
/** `ringkas`: satu muka dan satu kipas per sayap, cukup untuk bayangannya. */
function kupu(k: Kulit, no: number, warna: number, ringkas: boolean): void {
  const [terang, tengah, tepi] = WARNA_KUPU[warna]!.map((h) => W(h)) as [Color, Color, Color], hewan = KUPU_AWAL + no
  // garis luar sayap (x ke depan, z keluar), pangkal di titik nol; sayap depan lalu belakang
  const SAYAP: readonly (readonly (readonly [number, number])[])[] = [
    [[0.09, 0.03], [0.36, 0.22], [0.52, 0.5], [0.5, 0.72], [0.36, 0.78], [0.18, 0.66], [0.04, 0.42], [-0.02, 0.12]],
    [[0, 0.1], [0.06, 0.4], [-0.02, 0.58], [-0.2, 0.62], [-0.38, 0.5], [-0.44, 0.32], [-0.32, 0.14], [-0.1, 0.03]],
  ]
  for (const s of [-1, 1]) for (const [q, l] of SAYAP.entries()) for (const atas of ringkas ? [1] : [1, -1]) {
    const cx = l.reduce((a, b) => a + b[0], 0) / l.length, cz = l.reduce((a, b) => a + b[1], 0) / l.length, y = q ? -0.006 : 0, a = k.banyak
    const t = (x: number, z: number, w: Color) => k.titik(x, y + atas * 0.002, s * z, 0, atas, 0, w, 1, hewan, [s], [1])
    t(cx * 0.8, cz * 0.75, terang); for (const u of ringkas ? [1] : [0.74, 1]) for (const [x, z] of l) t(cx + (x - cx) * u, cz + (z - cz) * u, u < 1 ? tengah.clone().lerp(terang, 0.55) : Math.hypot(x, z) > 0.3 ? tepi : tengah)
    const m = l.length, lurus = s * atas > 0
    for (let i = 0; i < m; i++) { const j = (i + 1) % m, b = a + 1 + i, c = a + 1 + j, d = b + m, e = c + m; for (const [f, g, h] of ringkas ? [[a, b, c]] as const : [[a, b, c], [b, d, e], [b, e, c]] as const) if (lurus) k.i.push(f, h, g); else k.i.push(f, g, h) }
  }
  const g = new SphereGeometry(0.045, 5, 4).scale(4.6, 1, 1).translate(0.02, 0, 0), P = g.attributes.position!, Q = g.attributes.normal!, a = k.banyak, gelap = W('#4B5963')
  for (let i = 0; i < P.count; i++) k.titik(P.getX(i), P.getY(i), P.getZ(i), Q.getX(i), Q.getY(i), Q.getZ(i), gelap, 1, hewan, [0], [1]); for (let i = 0; i < g.index!.count; i++) k.i.push(a + g.index!.getX(i)); g.dispose()
}

/** Besar sel jaring (m, sebelum diskalakan): badan, dan bayangannya yang cukup kasar. */
export const SEL_JARING = 0.0172, SEL_BAYANG = 0.03
/** Semua hewan darat dan udara dalam satu geometri, berurutan menurut nomornya; batas indeksnya dihitung `batasHewan`. */
export const buatHewan = rakit('hidup.hewan', (sel: number): BufferGeometry => { const k = new Kulit(); kulitHewan(k, 0, sel); kulitHewan(k, 1, sel * 1.06); KUPU.forEach((q, i) => kupu(k, i, q.warna, sel >= SEL_BAYANG)); return k.jadi() }, [[SEL_JARING], [SEL_BAYANG]])
/** Indeks pertama tiap nomor hewan, ditambah jumlahnya di ujung. */
export function batasHewan(g: BufferGeometry, banyak: number): number[] {
  const h = g.getAttribute('aHewan'), i = g.index!, b = new Array<number>(banyak + 1).fill(i.count); let lalu = -1
  for (let k = 0; k < i.count; k++) { const n = h.getX(i.getX(k)); if (n !== lalu) { b[n] = k; lalu = n } }
  return b
}

/* ------------------------------------------------------------------ pose */
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Menulis matriks tulang b (3 baris x 4): putaran `sudut` di bidang tegak lalu `yaw`, memindahkan titik asal (px, py, pz) ke (qx, qy, qz). */
function tulis(o: Float32Array, b: number, px: number, py: number, pz: number, qx: number, qy: number, qz: number, sudut: number, yaw = 0, besar = 1): void {
  const c = Math.cos(sudut) * besar, s = Math.sin(sudut) * besar, a = Math.cos(yaw), e = Math.sin(yaw), i = b * 12
  o[i] = a * c; o[i + 1] = -a * s; o[i + 2] = e * besar; o[i + 4] = s; o[i + 5] = c; o[i + 6] = 0; o[i + 8] = -e * c; o[i + 9] = e * s; o[i + 10] = a * besar
  o[i + 3] = qx - (o[i]! * px + o[i + 1]! * py + o[i + 2]! * pz); o[i + 7] = qy - (s * px + c * py); o[i + 11] = qz - (o[i + 8]! * px + o[i + 9]! * py + o[i + 10]! * pz)
}
const D2 = { a: 0, b: 0, x: 0, y: 0 }
/** Dua ruas dari (rx, ry) menuju (tx, ty): arah kedua ruas dan letak sendi tengahnya. `tanda` memilih arah tekukan. */
function tekuk(rx: number, ry: number, tx: number, ty: number, a: number, b: number, tanda: number): void {
  const dx = tx - rx, dy = ty - ry, d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(dx, dy))), u = Math.atan2(dy, dx) + tanda * Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))))
  D2.a = u; D2.x = rx + a * Math.cos(u); D2.y = ry + a * Math.sin(u); D2.b = Math.atan2(ty - D2.y, tx - D2.x)
}
/** Urutan langkah jalan empat ketuk: depan kiri, depan kanan, belakang kiri, belakang kanan. */
const FASE = [0.25, 0.75, 0, 0.5] as const, TAPAK = 0.64, LAJU_TAPAK = (TAPAK * (LANGKAH_KUCING / SKALA_KUCING)) / 2
const L2 = { x: 0, y: 0 }
function langkah(fase: number, kuat: number): void {
  const f = fase - Math.floor(fase)
  if (f < TAPAK) { L2.x = kuat * LAJU_TAPAK * (1 - (2 * f) / TAPAK); L2.y = 0; return }
  const u = (f - TAPAK) / (1 - TAPAK); L2.x = kuat * LAJU_TAPAK * -Math.cos(u * Math.PI); L2.y = kuat * 0.034 * Math.sin(u * Math.PI)
}
/** Mengisi 17 matriks tulang dari pose. Telapak kaki selalu dijaga di tanah oleh `tekuk`, juga selama duduk dan bangun. */
export function posekan(p: Pose, anjing: boolean, o: Float32Array): void {
  const s = p.duduk, g = p.langkah, r = RUPA[anjing ? 1 : 0]!, naik = g * (0.005 * Math.sin(p.fase * 4 * Math.PI) - 0.012)
  const hx = lerp(H[0], -0.118, s), hy = lerp(H[1], anjing ? 0.083 : 0.078, s) + naik, pg = 0.82 * s + 0.02 * g * Math.sin(p.fase * 4 * Math.PI + 1), dd = 0.52 * s + 0.012 * p.napas * (0.4 + 0.6 * s) - 0.02 * g
  tulis(o, PANGGUL, H[0], H[1], 0, hx, hy, 0, pg)
  let vx = M[0] - H[0], vy = M[1] - H[1]; const mx = hx + vx * Math.cos(pg) - vy * Math.sin(pg), my = hy + vx * Math.sin(pg) + vy * Math.cos(pg)
  tulis(o, DADA, M[0], M[1], 0, mx, my, 0, dd, 0, 1)
  const cd = Math.cos(dd), sd = Math.sin(dd); vx = N[0] - M[0]; vy = N[1] - M[1]
  tulis(o, KEPALA, N[0], N[1], 0, mx + vx * cd - vy * sd, my + vx * sd + vy * cd, 0, 0.16 * s + p.angguk + 0.03 * g * Math.sin(p.fase * 4 * Math.PI), p.toleh)
  // ekor: melengkung ke atas saat berjalan, melingkari badan saat duduk; ekor anjing melengkung di atas punggung
  const cp = Math.cos(pg), sp = Math.sin(pg); vx = E0[0] - H[0]; vy = E0[1] - H[1]
  let ex = hx + vx * cp - vy * sp, ey = hy + vx * sp + vy * cp, ez = 0
  for (let i = 0; i < 4; i++) {
    const v = (i + 1) / 4, l = r.ruasEkor
    let naikan: number, yaw: number
    if (anjing) { naikan = -(0.95 + 0.5 * i); yaw = p.ekor * 0.42 * (0.6 + 0.4 * v) } else {
      naikan = lerp(-(0.45 + 0.42 * i - 0.5 * Math.max(0, i - 2)), i ? -0.05 - 0.2 * Math.max(0, p.ekor) * v * v * v : 0.1, s)
      yaw = lerp(0.22 * p.ekor * v, -0.45 - 0.6 * i - 0.34 * p.ekor * v * v * v, s)
    }
    tulis(o, EKOR + i, E0[0] - i * l, E0[1], 0, ex, ey, ez, naikan, yaw)
    ex -= l * Math.cos(yaw) * Math.cos(naikan); ey -= l * Math.sin(naikan); ez += l * Math.sin(yaw) * Math.cos(naikan)
  }
  const lebar = 0.5 + r.badan / 2
  for (let k = 0; k < 2; k++) {
    const z = (k ? 1 : -1) * Z_DEPAN * lebar, w = (k ? 1 : -1) * Z_BELAKANG * lebar, d = DEPAN + k * 2, b = BELAKANG + k * 3
    langkah(p.fase + FASE[k]!, g); vx = BAHU[0] - M[0]; vy = BAHU[1] - M[1]
    // saat duduk bahu merosot sedikit dan paha naik di sisi perut, supaya kaki depan lurus dan pinggul rata dengan tanah
    let rx = mx + vx * cd - vy * sd, ry = my + vx * sd + vy * cd - 0.028 * s; tekuk(rx, ry, TAPAK_D[0] + L2.x, TAPAK_D[1] + L2.y, PJ_LA, PJ_LB, -1)
    tulis(o, d, BAHU[0], BAHU[1], z, rx, ry, z, D2.a - SD_LA); tulis(o, d + 1, SIKU[0], SIKU[1], z, D2.x, D2.y, z, D2.b - SD_LB)
    langkah(p.fase + FASE[2 + k]!, g); vx = PAHA[0] - H[0]; vy = PAHA[1] - H[1]; rx = hx + vx * cp - vy * sp; ry = hy + vx * sp + vy * cp + (anjing ? 0.04 : 0.036) * s
    // duduk: tumit rebah ke tanah dan telapak menghadap depan, lutut membuka sedikit
    const tx = lerp(TUMIT[0], -0.137, s) + L2.x, ty = lerp(TUMIT[1], 0.024, s) + L2.y, buka = (k ? 1 : -1) * 0.012 * s
    tekuk(rx, ry, tx, ty, PJ_PA, PJ_PB, 1)
    tulis(o, b, PAHA[0], PAHA[1], w, rx, ry, w + buka, D2.a - SD_PA); tulis(o, b + 1, LUTUT[0], LUTUT[1], w, D2.x, D2.y, w + buka, D2.b - SD_PB); tulis(o, b + 2, TUMIT[0], TUMIT[1], w, tx, ty, w + buka, lerp(0, -SD_KAKI, s) - g * 0.5 * L2.y / 0.034)
  }
}
