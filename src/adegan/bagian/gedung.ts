import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, Matrix4, Mesh, Quaternion, Shape, Vector2, Vector3, type Material,
} from 'three'
import { KELAS, kelasBenda, type Kelas } from '../bahan'
import { denah, TAPAK, Y_LANTAI2 } from '../denah'
import { PINTU_DEPAN, SETENGAH_PINTU } from '../gerak-tiba'
import { rakit } from '../rakit'
import type { Bingkai, PembuatBagian } from '../tipe'
import { lukisLantai } from './alur-lantai'

/* ------------------------------------------------------------------ alat bentuk, dipakai juga oleh lantai2.ts, alur-lantai.ts, dan pembatas.ts */

export const W = {
  putih: '#FFFFFF', biru: '#6EC6F0', laut: '#2F8FCB', tua: '#2B5D8A', kuning: '#FFCB52', koral: '#DB4A36', kaca: '#CBEAFA',
  karet: '#2B3940', baja: '#EBF0F4', abu: '#F9FCFD', bawah: '#EEF2F4', nat: '#F3F6F7', daun: '#93BF9A', kayu: '#E9D9C4', langit: '#E3F4FD',
} as const
export type Hex = `#${string}`

export interface Opsi { r?: number; m?: Matrix4; bawah?: Hex; kasar?: number; nyala?: number; ao?: number; /** pengali warna menurut letak, untuk gradasi pada bidang luas */ rona?: (x: number, y: number, z: number) => readonly [number, number, number]; /** jenis permukaan (bahan.ts); bawaannya ditebak dari warna */ kelas?: Kelas }
const cache = new Map<string, Color>()
export const linear = (h: string) => { let c = cache.get(h); if (!c) cache.set(h, (c = new Color(h))); return c }
const v = new Vector3(), vn = new Vector3()

/** Mengumpulkan bentuk ke satu geometri: posisi, normal, uv (meter), warna, dan aData seperti hasil aset.ts (AO, topeng, nyala, kasar). */
export class Bentuk {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private d: number[] = []; private b: number[] = []; private i: number[] = []
  get titik() { return this.p.length / 3 }

  private simpul(x: number, y: number, z: number, nx: number, ny: number, nz: number, a: number, b: number, w: Color, o: Opsi) {
    if (o.m) { v.set(x, y, z).applyMatrix4(o.m); vn.set(nx, ny, nz).transformDirection(o.m); this.p.push(v.x, v.y, v.z); this.n.push(vn.x, vn.y, vn.z) }
    else { this.p.push(x, y, z); this.n.push(nx, ny, nz) }
    const q = o.rona?.(x, y, z); this.u.push(a, b); if (q) this.c.push(w.r * q[0], w.g * q[1], w.b * q[2]); else this.c.push(w.r, w.g, w.b); this.d.push((o.ao ?? 1) * 255, 0, (o.nyala ?? 0) * 255, (o.kasar ?? 0.55) * 255)
    this.b.push(o.kelas ?? (o.nyala ? KELAS.polos : kelasBenda(w.r, w.g, w.b)))
  }

  /** Balok dengan tepi tumpul. 24 titik: normal muka tetap rata, tepinya menghalus sendiri. r = 0 memberi balok tajam. */
  kotak(w: Hex, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Opsi = {}): this {
    const r = Math.min(o.r ?? 0.02, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01), d = this.titik
    const atas = linear(w), bawah = o.bawah ? linear(o.bawah) : atas
    for (let k = 0; k < 8; k++) {
      const sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1, sz = k & 4 ? 1 : -1
      const X = sx > 0 ? x1 : x0, Y = sy > 0 ? y1 : y0, Z = sz > 0 ? z1 : z0, c = sy > 0 ? atas : bawah
      this.simpul(X, Y - sy * r, Z - sz * r, sx, 0, 0, Z, Y, c, o)
      this.simpul(X - sx * r, Y, Z - sz * r, 0, sy, 0, X, Z, c, o)
      this.simpul(X - sx * r, Y - sy * r, Z, 0, 0, sz, X, Y, c, o)
    }
    const segi = (a: number, b: number, c: number, e: number, balik: boolean) => { if (balik) this.i.push(d + a, d + c, d + b, d + a, d + e, d + c); else this.i.push(d + a, d + b, d + c, d + a, d + c, d + e) }
    for (let a = 0; a < 3; a++) {
      const B = 1 << ((a + 1) % 3), C = 1 << ((a + 2) % 3), A = 1 << a
      for (const s of [0, 1]) { const q = s * A; segi(q * 3 + a, (q + B) * 3 + a, (q + B + C) * 3 + a, (q + C) * 3 + a, s === 0) }
      // rusuk sejajar sumbu a, di antara muka b dan c
      if (r > 0) for (const sb of [0, 1]) for (const sc of [0, 1]) {
        const q = sb * B + sc * C, b = (a + 1) % 3, c = (a + 2) % 3
        segi(q * 3 + b, (q + A) * 3 + b, (q + A) * 3 + c, q * 3 + c, sb === sc)
      }
    }
    if (r > 0) for (let k = 0; k < 8; k++) {
      const ganjil = ((k & 1) + ((k >> 1) & 1) + ((k >> 2) & 1)) % 2 === 1, q = d + k * 3
      if (ganjil) this.i.push(q, q + 1, q + 2); else this.i.push(q, q + 2, q + 1)
    }
    return this
  }

  /** Menambahkan geometri three.js, lalu membuangnya. */
  tambah(w: Hex, g: BufferGeometry, o: Opsi = {}): this {
    const d = this.titik, c = linear(w), P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv')
    for (let k = 0; k < P.count; k++) this.simpul(P.getX(k), P.getY(k), P.getZ(k), N.getX(k), N.getY(k), N.getZ(k), U ? U.getX(k) : 0, U ? U.getY(k) : 0, c, o)
    const balik = !!o.m && o.m.determinant() < 0, I = g.index, n = I ? I.count : P.count
    for (let k = 0; k < n; k += 3) {
      const a = I ? I.getX(k) : k, b = I ? I.getX(k + 1) : k + 1, e = I ? I.getX(k + 2) : k + 2
      this.i.push(d + a, d + (balik ? e : b), d + (balik ? b : e))
    }
    g.dispose()
    return this
  }

  /** Batang bulat dari titik a ke b. */
  batang(w: Hex, a: readonly [number, number, number], b: readonly [number, number, number], r: number, n = 8, o: Opsi = {}, r2 = r): this {
    const A = new Vector3(...a), B = new Vector3(...b), arah = B.clone().sub(A), l = arah.length()
    const m = new Matrix4().compose(A.add(B).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), arah.normalize()), new Vector3(1, 1, 1))
    return this.tambah(w, new CylinderGeometry(r2, r, l, n), { ...o, m: o.m ? o.m.clone().multiply(m) : m })
  }

  /** Poligon yang ditebalkan. 'xy': titik (x, y), tebal sepanjang z. 'zy': titik (z, y), tebal sepanjang x. */
  prisma(w: Hex, titik: readonly (readonly [number, number])[], t0: number, t1: number, bidang: 'xy' | 'zy' = 'xy', o: Opsi = {}): this {
    const r = o.r ?? 0.012
    const g = new ExtrudeGeometry(new Shape(titik.map((q) => new Vector2(q[0], q[1]))), { depth: t1 - t0 - 2 * r, bevelEnabled: r > 0, bevelSize: r, bevelOffset: -r, bevelThickness: r, bevelSegments: 1, curveSegments: 1 })
    g.translate(0, 0, t0 + r)
    return this.tambah(w, g, bidang === 'xy' ? o : { ...o, m: new Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1) })
  }

  /** Permukaan halus yang merentang antarstasiun t. `garis(t)` memberi titik (a, y) sama banyak; sumbu 'x': t = x, a = z; 'z': t = z, a = x. `hadap` menentukan sisi luarnya. */
  rentang(w: Hex, stasiun: readonly number[], garis: (t: number) => readonly (readonly [number, number])[], sumbu: 'x' | 'z', hadap: readonly [number, number, number], o: Opsi = {}): this {
    const p: number[] = [], u: number[] = [], ix: number[] = [], baris = stasiun.map(garis), n = baris[0]!.length
    baris.forEach((q, i) => { const t = stasiun[i]!; let l = 0; q.forEach(([a, y], k) => { if (k) l += Math.hypot(a - q[k - 1]![0], y - q[k - 1]![1]); if (sumbu === 'x') p.push(t, y, a); else p.push(a, y, t); u.push(t, l) }) })
    const A = new Vector3().fromArray(p, 0), B = new Vector3().fromArray(p, 3), C = new Vector3().fromArray(p, n * 3), balik = C.sub(A).cross(B.sub(A)).dot(new Vector3(...hadap)) < 0
    for (let i = 0; i < baris.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; if (balik) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1) }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2)); g.setIndex(ix)
    g.computeVertexNormals()
    return this.tambah(w, g, o)
  }

  /** model = false: tanpa aData, sehingga bahan memakai pola dan warnanya sendiri (lantai, karet, kaca). */
  jadi(model = true): BufferGeometry {
    const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n)
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3))
    g.setAttribute('aBahan', new BufferAttribute(new Uint8Array(this.b), 1))
    if (model) g.setAttribute('aData', new BufferAttribute(new Uint8Array(this.d), 4, true))
    g.setIndex(new BufferAttribute(this.titik > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1))
    g.computeBoundingSphere()
    return g
  }
}

/** Tidak membuat geometri apa pun. Untuk mengambil hal lain (rambu, letak tanaman) dari fungsi yang geometrinya sudah dihitung Worker. */
export class BentukBisu extends Bentuk {
  override kotak(): this { return this }
  override tambah(_w: Hex, g: BufferGeometry): this { g.dispose(); return this }
  override batang(): this { return this }
  override prisma(): this { return this }
  override rentang(): this { return this }
}

/** Melarutkan sekumpulan mesh dengan pola derau layar. Saat tidak memudar, bahan aslinya yang dipakai (tanpa `discard`). */
export class Pudar {
  private u = { value: 1 }
  private isi: { mesh: Mesh; asli: Material; larut: Material }[] = []
  private bahan = new Map<Material, Material>()
  private pemanas = new Group()
  private hangat = 0
  constructor(private akar: Group) { this.pemanas.name = 'pemanas'; akar.add(this.pemanas) }

  tambah<T extends Mesh>(mesh: T): T {
    const asli = mesh.material as Material
    let larut = this.bahan.get(asli)
    if (!larut) {
      larut = asli.clone()
      larut.onBeforeCompile = (sh, r) => {
        asli.onBeforeCompile(sh, r)
        sh.uniforms.uLarut = this.u
        sh.fragmentShader = 'uniform float uLarut;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uLarut) discard;`)
      }
      larut.onBeforeRender = asli.onBeforeRender
      larut.customProgramCacheKey = () => 'larut|' + asli.customProgramCacheKey()
      this.bahan.set(asli, larut)
      // Dikompilasi saat memuat, bukan saat lantai pertama kali memudar
      const g = new BufferGeometry()
      for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) g.setAttribute(n, new BufferAttribute(new Float32Array(s * 3), s))
      const p = new Mesh(g, larut)
      p.frustumCulled = false
      this.pemanas.add(p)
    }
    this.isi.push({ mesh, asli, larut })
    this.akar.add(mesh)
    return mesh
  }

  atur(lihat: number) {
    if (this.hangat < 3 && ++this.hangat === 3) this.pemanas.visible = false
    this.u.value = lihat
    const penuh = lihat > 0.995
    for (let i = 0; i < this.isi.length; i++) { const k = this.isi[i]!; k.mesh.visible = lihat > 0.005; k.mesh.material = penuh ? k.asli : k.larut }
  }

  buang() {
    for (const k of this.isi) k.mesh.geometry.dispose()
    for (const m of this.bahan.values()) m.dispose()
    for (const p of this.pemanas.children) (p as Mesh).geometry.dispose()
  }
}

/** Panel kaca berjajar dengan tiang dan rel, sepanjang sumbu x atau z. */
export function pagarKaca(cat: Bentuk, kaca: Bentuk, sumbu: 'x' | 'z', a: number, b: number, tetap: number, h: number, ruas = 2) {
  const n = Math.max(1, Math.round((b - a) / ruas)), l = (b - a) / n
  const k = (t: Bentuk, w: Hex, u0: number, u1: number, y0: number, y1: number, tebal: number, r: number) =>
    sumbu === 'x' ? t.kotak(w, u0, u1, y0, y1, tetap - tebal, tetap + tebal, { r }) : t.kotak(w, tetap - tebal, tetap + tebal, y0, y1, u0, u1, { r })
  k(cat, W.putih, a, b, 0, 0.1, 0.06, 0.015)
  k(cat, W.putih, a, b, h - 0.04, h + 0.02, 0.045, 0.02)
  for (let i = 0; i <= n; i++) k(cat, W.putih, a + i * l - 0.03, a + i * l + 0.03, 0.1, h - 0.04, 0.03, 0.01)
  for (let i = 0; i < n; i++) k(kaca, W.putih, a + i * l + 0.05, a + (i + 1) * l - 0.05, 0.12, h - 0.05, 0.012, 0)
}

/* ------------------------------------------------------------------ gedung */

const TEBAL = 0.4
/** Tebal pelat lantai 2; dinding lantai 1 berhenti di bawahnya. */
export const TEBAL_PELAT = 0.9
const T_L1 = Y_LANTAI2 - TEBAL_PELAT
/** Batas timur aula bagasi datang di lantai 1. */
const X_AULA = -11.1
interface Pintu { a: number; b: number; y1: number }
type Kotak = (t: Bentuk, w: Hex, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, o?: Opsi) => void
/** Kotak menurut arah dinding: u sepanjang dinding, d ke dalam ruangan. */
const arahDinding = (sumbu: 'x' | 'z', muka: number, s: 1 | -1): Kotak => (t, w, u0, u1, y0, y1, d0, d1, o = {}) => {
  const p = muka + s * d0, q = muka + s * d1, a = Math.min(p, q), b = Math.max(p, q)
  if (sumbu === 'x') t.kotak(w, u0, u1, y0, y1, a, b, o); else t.kotak(w, a, b, y0, y1, u0, u1, o)
}

/** Dinding kaca berangka putih; tingginya boleh melandai. muka = sisi dalam, s = arah ke dalam ruangan. */
function tirai(cat: Bentuk, kaca: Bentuk, sumbu: 'x' | 'z', a: number, b: number, muka: number, s: 1 | -1, tinggi: (u: number) => number, pintu: readonly Pintu[] = [], tepi = true) {
  const k = arahDinding(sumbu, muka, s), potong = [a, b, ...pintu.flatMap((p) => [p.a, p.b])], n = Math.round((b - a) / 2)
  for (let i = 1; i < n; i++) { const u = a + ((b - a) * i) / n; if (!pintu.some((p) => u > p.a - 0.6 && u < p.b + 0.6)) potong.push(u) }
  potong.sort((p, q) => p - q)
  const prisma = (t: Bentuk, w: Hex, titik: [number, number][], d0: number, d1: number, o: Opsi) => { const p = muka + s * d0, q = muka + s * d1; t.prisma(w, titik, Math.min(p, q), Math.max(p, q), sumbu === 'x' ? 'xy' : 'zy', o) }
  for (let i = 0; i < potong.length - 1; i++) {
    const u0 = potong[i]!, u1 = potong[i + 1]!, h0 = tinggi(u0), h1 = tinggi(u1), p = pintu.find((q) => u0 >= q.a - 0.01 && u1 <= q.b + 0.01), h = Math.min(h0, h1), dasar = p ? p.y1 + 0.3 : 0.62
    if (!p) { k(cat, W.putih, u0, u1, 0, 0.62, -0.3, 0, { r: 0.012 }); k(cat, W.tua, u0, u1, 0, 0.1, -0.02, 0.02, { r: 0 }) }
    if (h > dasar + 0.2) prisma(kaca, W.putih, [[u0, dasar], [u1, dasar], [u1, h1 - 0.1], [u0, h0 - 0.1]], -0.19, -0.15, { r: 0 })
    for (const y of [2.5, 4.3]) if (y > dasar + 0.3 && y < h - 0.5) k(cat, W.putih, u0, u1, y - 0.035, y + 0.035, -0.27, -0.08, { r: 0.01 })
    prisma(cat, W.putih, [[u0, h0 - 0.14], [u1, h1 - 0.14], [u1, h1 + 0.06], [u0, h0 + 0.06]], -TEBAL, 0.04, { r: 0.012 })
    if (tepi) prisma(cat, W.biru, [[u0, h0 + 0.06], [u1, h1 + 0.06], [u1, h1 + 0.12], [u0, h0 + 0.12]], -TEBAL - 0.03, 0.07, { r: 0 })
  }
  for (const u of potong) {
    if (pintu.some((p) => Math.abs(u - p.a) < 0.01 || Math.abs(u - p.b) < 0.01)) { k(cat, W.putih, u - 0.06, u + 0.06, 0, tinggi(u) - 0.05, -0.34, 0.02, { r: 0.015 }); continue }
    // tiang ramping dengan sirip luar yang berirama
    k(cat, W.putih, Math.max(a, u - 0.035), Math.min(b, u + 0.035), 0.62, tinggi(u) - 0.1, -0.52, -0.06, { r: 0.012 })
  }
  for (const p of pintu) {
    for (const u of [p.a, p.b]) k(cat, W.biru, u - 0.09, u + 0.09, 0, p.y1 + 0.1, -TEBAL - 0.06, 0.1, { kasar: 0.4 })
    k(cat, W.biru, p.a - 0.09, p.b + 0.09, p.y1 - 0.02, p.y1 + 0.3, -TEBAL - 0.06, 0.1, { kasar: 0.4 })
    const d = (p.b - p.a) * 0.22
    for (const [u0, u1] of [[p.a + 0.1, p.a + d], [p.b - d, p.b - 0.1]] as const) k(kaca, W.putih, u0, u1, 0.05, p.y1 - 0.06, -0.24, -0.2, { r: 0 })
    for (const u of [p.a + d, p.b - d]) k(cat, W.putih, u - 0.03, u + 0.03, 0, p.y1 - 0.04, -0.26, -0.18, { r: 0.01 })
    k(cat, W.baja, p.a + 0.1, p.b - 0.1, 0, 0.02, -TEBAL, 0.04, { r: 0.006, kasar: 0.35 })
  }
}

/** Dinding lantai 1 yang rapat: panel 2 m, jendela pita di atas, pintu gulung bongkar muat. Muka luar sama rapinya dengan muka dalam. */
function rapat(cat: Bentuk, kaca: Bentuk, sumbu: 'x' | 'z', a: number, b: number, muka: number, s: 1 | -1, gulung: readonly number[] = []) {
  const k = arahDinding(sumbu, muka, s), n = Math.round((b - a) / 2), l = (b - a) / n, y0 = 3.5, y1 = 5.2
  for (let i = 0; i < n; i++) {
    const u0 = a + i * l, u1 = u0 + l
    k(cat, W.putih, u0, u1, 0, y0, -TEBAL, 0, { r: 0.018, kasar: 0.7 })
    // muka luar: bilah biru pucat di dua dari empat petak
    if (i % 4 > 1 && !gulung.some((q) => u1 > q - 2.5 && u0 < q + 2.5)) k(cat, W.langit, u0 + 0.06, u1 - 0.06, 0.3, y0 - 0.25, -TEBAL - 0.03, -TEBAL + 0.01, { r: 0.012, kelas: KELAS.bilah })
    k(cat, W.putih, u0, u1, y1, T_L1, -TEBAL, 0, { r: 0.018, kasar: 0.7 })
    k(kaca, W.putih, u0, u1, y0, y1, -0.22, -0.18, { r: 0 })
    k(cat, W.putih, Math.max(a, u0 - 0.04), u0 + 0.04, y0, y1, -0.44, -0.02, { r: 0.01 })
  }
  k(cat, W.putih, a, b, y0 - 0.05, y0 + 0.04, -TEBAL - 0.08, 0.05, { r: 0.012 })
  for (const d of [[-0.01, 0.03], [-TEBAL - 0.03, -TEBAL + 0.01]] as const) { k(cat, W.tua, a, b, 0, 0.16, d[0], d[1], { r: 0.008 }); k(cat, W.biru, a, b, y1, y1 + 0.1, d[0], d[1], { r: 0.008, kasar: 0.4 }) }
  for (const u of gulung) {
    k(cat, W.langit, u - 1.7, u + 1.7, 0.02, 3, -TEBAL - 0.05, -TEBAL + 0.02, { r: 0.01, kelas: KELAS.bilah })
    for (const q of [u - 1.8, u + 1.8]) k(cat, W.biru, q - 0.1, q + 0.1, 0, 3.1, -TEBAL - 0.12, -TEBAL + 0.02, { kasar: 0.4 })
    k(cat, W.biru, u - 1.9, u + 1.9, 3, 3.24, -TEBAL - 0.16, -TEBAL + 0.02, { kasar: 0.4 })
    for (const q of [u - 2.3, u + 2.3]) for (let i = 0; i < 3; i++) k(cat, i % 2 ? W.tua : W.kuning, q - 0.09, q + 0.09, i * 0.3, (i + 1) * 0.3, -TEBAL - 0.5, -TEBAL - 0.32, { r: 0.012 })
  }
}

/* ---------- atap sayap: penampang (z, y dari muka lantai 2) berubah sepanjang x */

const jepit = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n), halus = (n: number) => { const k = jepit(n); return k * k * (3 - 2 * k) }
const X_SAYAP = 39
const sayap = (x: number) => {
  const e = halus((Math.abs(x) - 30) / (X_SAYAP - 30))
  return { zb: -17.7 + 2.6 * e * e, zd: -11.9 - 1.5 * e * e, dasar: 5.15 + 1.25 * (x / 36) ** 2, naik: 1.35 }
}
/** Tepi depan atap penuh (atap.ts): melengkung di denah, sudutnya sedikit terangkat seperti sayap. */
const DEPAN = 16.9
/** Lengkung dari bibir sayap sampai tepi depan atap, y dari muka lantai 2. Rusuk sayap menjulur sepanjang garis ini, jadi atap duduk tepat di atasnya. */
const lengkung = (x: number, z: number): number => {
  const q = sayap(x), e = halus((Math.abs(x) - 30) / (X_SAYAP - 30)), zf = DEPAN - 1.6 * e * e, L = zf - q.zd, t = Math.min(1, (z - q.zd) / L)
  const y0 = q.dasar + q.naik, y1 = 5.3 + 0.95 * (x / 36) ** 2, m0 = Math.min(0.42, 1.79 / (q.zd - q.zb)), m1 = -0.2, t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * L * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * L * m1
}
/** Muka atas sayap; s = 0 di belakang, 1 di bibir depan, lebih dari 1 untuk rusuk yang menjulur. */
const atasSayap = (x: number, s: number): [number, number] => {
  const q = sayap(x), z = q.zb + (q.zd - q.zb) * s
  return [z, s > 1 ? lengkung(x, z) : q.dasar + q.naik * s ** 1.7 + 0.16 * Math.sin(s * Math.PI)]
}
/** Ukuran bersama untuk atap penuh: batasnya di x, tepi belakang (di atas sayap) dan depan, dan tinggi garisnya. */
export const garisAtap = {
  x: X_SAYAP,
  belakang: (x: number) => atasSayap(x, 0.86)[0],
  depan: (x: number) => DEPAN - 1.6 * halus((Math.abs(x) - 30) / (X_SAYAP - 30)) ** 2,
  y: (x: number, z: number) => { const q = sayap(x), s = (z - q.zb) / (q.zd - q.zb); return s > 1 ? lengkung(x, z) : atasSayap(x, s)[1] },
}
const tebalSayap = (s: number) => 0.1 + 0.46 * Math.sin(Math.PI * jepit(s) ** 0.75)
const bawahSayap = (x: number, s: number): [number, number] => { const q = atasSayap(x, s); return [q[0], q[1] - tebalSayap(s)] }
/** Tinggi dinding belakang: tepat masuk ke sisi bawah sayap. */
export const tinggiDinding = (x: number) => { const q = sayap(x); return bawahSayap(x, (-TAPAK.z - 0.2 - q.zb) / (q.zd - q.zb))[1] + 0.12 }
const S = Array.from({ length: 11 }, (_, i) => i / 10)
const RENTANG = Array.from({ length: 53 }, (_, i) => -X_SAYAP + (i * 2 * X_SAYAP) / 52)

function atap(cat: Bentuk) {
  cat.rentang(W.putih, RENTANG, (x) => S.map((s) => atasSayap(x, s)), 'x', [0, 1, 0], { kasar: 0.45, kelas: KELAS.polos })
  cat.rentang(W.putih, RENTANG, (x) => S.map((s) => bawahSayap(x, s)), 'x', [0, -1, 0], { kasar: 0.6, kelas: KELAS.polos, ao: 0.9 })
  // bibir depan, belakang, dan ujung sayap biru muda
  cat.rentang(W.biru, RENTANG, (x) => { const a = atasSayap(x, 1), b = bawahSayap(x, 1); return [a, [a[0] + 0.05, a[1] - 0.04], [b[0] + 0.05, b[1] - 0.02], b] }, 'x', [0, 0.4, 1], { kasar: 0.35 })
  cat.rentang(W.biru, RENTANG, (x) => { const a = atasSayap(x, 0), b = bawahSayap(x, 0); return [a, [a[0] - 0.05, a[1] - 0.03], [b[0] - 0.05, b[1] - 0.05], [b[0], b[1] - 0.08]] }, 'x', [0, 0.4, -1], { kasar: 0.35 })
  for (const t of [-1, 1]) { const x = t * X_SAYAP, z0 = atasSayap(x, 0)[0], z1 = atasSayap(x, 1)[0]; cat.rentang(W.biru, S.map((s) => z0 + (z1 - z0) * s), (z) => { const s = (z - z0) / (z1 - z0), a = atasSayap(x, s)[1], b = bawahSayap(x, s)[1]; return [[x, a], [x + t * 0.04, (a + b) / 2], [x, b]] }, 'z', [t, 0, 0], { kasar: 0.35 }) }
  for (let x = -36; x <= 36.01; x += 2) {
    const besar = Math.round(x) % 4 === 0, lebar = besar ? 0.075 : 0.05, ujung = besar ? 1.62 : 1.44
    // rusuk: menyatu di bawah sayap, menjulur melewati bibirnya, lalu meruncing
    const a: [number, number][] = [], c: [number, number][] = []
    for (let i = 0; i <= 12; i++) { const t = i / 12, q = atasSayap(x, 0.55 + (ujung - 0.55) * t); a.push([q[0], q[1] - 0.06]); c.push([q[0], q[1] - 0.13 - 0.62 * (1 - t) ** 0.8]) }
    cat.prisma(W.putih, [...a, ...c.reverse()], x - lebar, x + lebar, 'zy', { r: 0.012 })
    // lipatan atap di atas tiap rusuk, dan jendela atap biru pucat berselang-seling
    cat.rentang('#CFE3EE', [x - 0.05, x + 0.05], (u) => S.map((s) => { const q = atasSayap(u, s); return [q[0], q[1] + 0.05] as const }), 'x', [0, 1, 0], { kasar: 0.5, kelas: KELAS.polos })
    if (x < 35.9 && besar) cat.rentang('#D5EEFB', [x + 0.45, x + 1, x + 1.55], (u) => [0.3, 0.42, 0.54, 0.66, 0.78].map((s) => { const q = atasSayap(u, s); return [q[0], q[1] + 0.022] as const }), 'x', [0, 1, 0], { kasar: 0.15, kelas: KELAS.polos })
    if (Math.round(x + 36) % 8 === 0) {
      // penopang luar: dari tanah condong ke tepi belakang sayap
      const p = bawahSayap(x, 0.12), kaki = -TAPAK.z - TEBAL - 0.16
      cat.batang(W.putih, [x, -Y_LANTAI2, kaki], [x, -0.9, kaki - 0.05], 0.11, 12).batang(W.putih, [x, -0.9, kaki - 0.05], [x, p[1] + 0.05, p[0]], 0.11, 12, {}, 0.055)
      const q = atasSayap(x, 1.2); cat.batang(W.putih, [x, 3.1, -TAPAK.z + 0.02], [x, q[1] - 0.35, q[0]], 0.05, 10) }
  }
}

/** Dinding barat dan timur melandai ke depan seperti potongan maket. */
export const tinggiBarat = (z: number) => 3.35 + (tinggiDinding(-TAPAK.x) - 3.35) * jepit(1 - (z + TAPAK.z) / (2 * TAPAK.z)) ** 2.2
export const Z_TIMUR = -6
export const tinggiTimur = (z: number) => 1.12 + (tinggiDinding(TAPAK.x) - 1.12) * jepit((Z_TIMUR - z) / (Z_TIMUR + TAPAK.z)) ** 1.8
/** Pintu masuk: yang dilewati orang, dan kembarannya di dekat papan jadwal. */
export const PINTU_MASUK = (() => { const z = denah.jalan('masuk').titikSudut[0]![1]; return [z - 4, z] as const })()

/** Kulit lantai 2. y dari muka lantai 2. */
function kulit2() {
  const { x, z } = TAPAK, cat = new Bentuk(), kaca = new Bentuk()
  tirai(cat, kaca, 'x', -x - 0.3, x + 0.3, -z, 1, tinggiDinding, [], false)
  tirai(cat, kaca, 'z', -z, z + 0.2, -x, 1, tinggiBarat, PINTU_MASUK.map((p) => ({ a: p - 1.3, b: p + 1.3, y1: 2.65 })))
  tirai(cat, kaca, 'z', -z, Z_TIMUR, x, -1, tinggiTimur)
  atap(cat)
  pagarKaca(cat, kaca, 'x', -x - 0.1, x + 0.2, z + 0.2, 1.1)
  // Sisi timur terputus di dua gerbang gate
  let u = Z_TIMUR
  for (const g of denah.garbarata.map((q) => q[0]![1]).sort((a, b) => a - b)) {
    if (g - 1.35 - u > 0.4) pagarKaca(cat, kaca, 'z', u, g - 1.35, x + 0.2, 1.1)
    for (const s of [g - 1.27, g + 1.27]) cat.kotak(W.putih, x - 0.06, x + 0.46, 0, 2.62, s - 0.11, s + 0.11, { r: 0.03 }).kotak(W.biru, x - 0.075, x - 0.05, 0.02, 2.62, s - 0.05, s + 0.05, { r: 0, kasar: 0.4 })
    cat.kotak(W.putih, x - 0.06, x + 0.46, 2.56, 2.86, g - 1.38, g + 1.38, { r: 0.04 }).kotak(W.biru, x - 0.09, x + 0.49, 2.86, 2.93, g - 1.41, g + 1.41, { r: 0.02, kasar: 0.4 })
    cat.kotak(W.baja, x + 0.02, x + 0.38, 0, 0.03, g - 1.15, g + 1.15, { r: 0.008 })
    for (const s of [-1, 1]) kaca.kotak(W.putih, x + 0.18, x + 0.21, 0.05, 2.5, Math.min(g + s * 1.15, g + s * 0.75), Math.max(g + s * 1.15, g + s * 0.75), { r: 0 })
    u = g + 1.35
  }
  pagarKaca(cat, kaca, 'z', u, z + 0.2, x + 0.2, 1.1)
  return { cat, kaca }
}

/** Kanopi pintu: sayap kecil senada sayap atap, bertumpu pada dua tiang bercabang. y dari tanah. */
function kanopi(): Bentuk {
  const d = denah.benda('dek-turun'), cat = new Bentuk(), zt = (PINTU_MASUK[0] + PINTU_MASUK[1]) / 2, P = 7.2, xd = -TAPAK.x - 0.35, xl = d.x0 - 3.3
  const st = Array.from({ length: 25 }, (_, i) => zt - P + (i * 2 * P) / 24)
  const muka = (z: number, s: number): [number, number] => { const e = halus((Math.abs(z - zt) - P * 0.45) / (P * 0.55)), x1 = xd - 0.1 * e, x0 = xl + 2 * e * e; return [x1 + (x0 - x1) * s, Y_LANTAI2 + 3.55 + 1.05 * s ** 1.6 + 0.3 * ((z - zt) / P) ** 2] }
  const bawah = (z: number, s: number): [number, number] => { const q = muka(z, s); return [q[0], q[1] - 0.07 - 0.24 * Math.sin(Math.PI * jepit(s) ** 0.7)] }
  cat.rentang(W.putih, st, (z) => S.map((s) => muka(z, s)), 'z', [0, 1, 0], { kasar: 0.45, kelas: KELAS.polos })
  cat.rentang(W.putih, st, (z) => S.map((s) => bawah(z, s)), 'z', [0, -1, 0], { kasar: 0.6, kelas: KELAS.polos })
  cat.rentang(W.biru, st, (z) => { const a = muka(z, 1), b = bawah(z, 1); return [a, [a[0] - 0.05, a[1] - 0.03], [b[0] - 0.05, b[1] - 0.04], [b[0], b[1] - 0.06]] }, 'z', [-1, 0.4, 0], { kasar: 0.35 })
  for (const e of [-1, 1]) { const z = zt + e * P, x0 = muka(z, 0)[0], x1 = muka(z, 1)[0]; cat.rentang(W.biru, S.map((s) => x0 + (x1 - x0) * s), (x) => { const s = (x - x0) / (x1 - x0), a = muka(z, s)[1], b = bawah(z, s)[1]; return [[z, a], [z + e * 0.03, (a + b) / 2], [z, b]] }, 'x', [0, 0, e], { kasar: 0.35 }) }
  for (let i = -3; i <= 3; i++) cat.rentang('#D5EEFB', [-0.5, 0, 0.5].map((q) => zt + i * 1.6 + q), (z) => [0.25, 0.4, 0.55, 0.7, 0.82].map((s) => { const q = muka(z, s); return [q[0], q[1] + 0.02] as const }), 'z', [0, 1, 0], { kasar: 0.15, kelas: KELAS.polos })
  for (let i = -3; i <= 4; i++) cat.rentang('#CFE3EE', [-0.035, 0.035].map((q) => zt + (i - 0.5) * 1.6 + q), (z) => S.map((s) => { const q = muka(z, s); return [q[0], q[1] + 0.03] as const }), 'z', [0, 1, 0], { kasar: 0.5, kelas: KELAS.polos })
  const xt = d.x0 + 0.45, sT = (xt - xd) / (xl - xd), y = Y_LANTAI2 + 2.3
  for (const e of [-1, 1]) {
    const z = zt + e * 3.9
    cat.batang(W.putih, [xt, Y_LANTAI2, z], [xt, y, z], 0.13, 16, {}, 0.1).batang(W.tua, [xt, Y_LANTAI2, z], [xt, Y_LANTAI2 + 0.2, z], 0.17, 16)
    for (const [q, s] of [[-1.7, sT + 0.25], [1.7, sT + 0.25], [-1.1, sT - 0.3], [1.1, sT - 0.3]] as const) { const p = bawah(z + q, s); cat.batang(W.putih, [xt, y - 0.05, z], [p[0], p[1] + 0.03, z + q], 0.075, 10, {}, 0.04) }
  }
  return cat
}

/** Kulit lantai 1: alas, dinding belakang dan barat, muka kaca aula bagasi datang, kolom ramping. Isinya di lantai1.ts dan koper.ts. */
function lantai1() {
  const { x, z } = TAPAK, cat = new Bentuk(), kaca = new Bentuk(), alas = new Bentuk()
  alas.kotak(W.putih, -x - TEBAL, x + TEBAL, -0.5, 0, -z - TEBAL, z + TEBAL, { r: 0 })
  lukisLantai(alas, 'L1')
  cat.kotak(W.abu, -x - TEBAL - 0.25, x + TEBAL + 0.25, -0.5, -0.12, -z - TEBAL - 0.25, z + TEBAL + 0.25, { r: 0.04 })
  rapat(cat, kaca, 'x', -x, x, -z, 1, [0, 16])
  rapat(cat, kaca, 'z', -z, z - 0.3, -x, 1)
  // Muka kaca aula: setinggi orang saja, supaya karusel dan orangnya terlihat jelas dari depan
  const H = 2.9, batas = [-x, ...PINTU_DEPAN.flatMap((p) => [p - SETENGAH_PINTU, p + SETENGAH_PINTU]), X_AULA]
  for (let i = 0; i < batas.length; i += 2) { pagarKaca(cat, kaca, 'x', batas[i]!, batas[i + 1]!, z - 0.15, H, 2.2); cat.kotak(W.biru, batas[i]!, batas[i + 1]!, H + 0.02, H + 0.1, z - 0.23, z - 0.07, { r: 0.01, kasar: 0.4 }) }
  // Kolom ramping tiap 8 m, melebar di puncak
  for (let u = -x; u <= x + 0.01; u += 8) for (const q of [z + 0.15, 2, -8]) {
    if (u === -4 && q === -8) continue // di depan tabung koper
    const c = u === -x ? u + 0.3 : u
    cat.batang(W.putih, [c, 0, q], [c, T_L1 - 0.7, q], 0.2, 20, {}, 0.16).batang(W.putih, [c, T_L1 - 0.7, q], [c, T_L1, q], 0.16, 20, {}, 0.5).batang(W.biru, [c, 0, q], [c, 0.14, q], 0.22, 20, { kasar: 0.4 })
  }
  // Pintu timur untuk kereta koper: tiang belang di sisi dalam jalur
  const j = denah.jalan('traktor'), a = j.titikSudut.at(-1)![1] - j.lebar / 2 - 0.25
  for (let i = 0; i < 4; i++) cat.kotak(i % 2 ? W.tua : W.kuning, x + 0.1, x + 0.3, i * 0.3, (i + 1) * 0.3, a - 0.1, a + 0.1, { r: 0.012 })
  // terbuka di jalan masuk kereta datang dan jalan keluarnya bersama forklift
  for (const [p, q] of [[-z, -13.8], [-11.2, -7.6], [-3.4, a - 0.2]] as const) pagarKaca(cat, kaca, 'z', p, q, x + 0.2, 1.1)
  for (const q of [-13.8, -11.2, -7.6, -3.4]) for (let i = 0; i < 3; i++) cat.kotak(i % 2 ? W.tua : W.kuning, x + 0.1, x + 0.3, i * 0.38, (i + 1) * 0.38, q - 0.1, q + 0.1, { r: 0.012 })
  return { cat, kaca, alas }
}

const geometriSatu = rakit('gedung.lantai1', () => { const { cat, kaca, alas } = lantai1(); return { cat: cat.jadi(), kaca: kaca.jadi(false), alas: alas.jadi(false) } })
const geometriDua = rakit('gedung.lantai2', () => { const { cat, kaca } = kulit2(); return { cat: cat.jadi(), kaca: kaca.jadi(false) } })
const geometriKanopi = rakit('gedung.kanopi', () => kanopi().jadi())

/** Kulit gedung, atap sayap, dan kanopi. Pelat dan isi lantai 2 ada di lantai2.ts. */
export const buatGedung: PembuatBagian = ({ bahan }) => {
  const akar = new Group(), g1 = new Group(), g2 = new Group()
  akar.name = 'gedung'; akar.add(g1, g2)
  const cat = bahan.ambil('dinding'), kaca = bahan.ambil('kaca'), p1 = new Pudar(g1), p2 = new Pudar(g2)
  const pasang = (p: Pudar, nama: string, g: BufferGeometry, m: Material) => { const o = new Mesh(g, m); o.name = nama; if (m === kaca) o.renderOrder = 3; return p.tambah(o) }
  const satu = geometriSatu(), dua = geometriDua()
  pasang(p1, 'lantai1-alas', satu.alas, bahan.ambil('lantai')).renderOrder = 2; pasang(p1, 'lantai1-kulit', satu.cat, cat); pasang(p1, 'lantai1-kaca', satu.kaca, kaca)
  pasang(p2, 'lantai2-kulit', dua.cat, cat); pasang(p2, 'lantai2-kaca', dua.kaca, kaca)
  const k = new Mesh(geometriKanopi(), cat)
  k.name = 'kanopi'; akar.add(k)
  return {
    akar,
    perbarui(b: Bingkai) { p1.atur(b.lihatL1); p2.atur(b.lihatL2); g2.position.y = b.yLantai2 },
    buang() { p1.buang(); p2.buang(); k.geometry.dispose() },
  }
}
