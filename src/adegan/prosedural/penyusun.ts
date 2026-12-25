import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Matrix4, Path, Shape, Vector2, Vector3 } from 'three'
import { mulus } from './kebisingan'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export interface Opsi {
  /** 1 = ikut warna instance */
  tint?: number
  m?: Matrix4
  /** gelapkan kaki: nilai pada alas, memudar sampai 1 setinggi `aoTinggi` */
  ao?: number
  aoTinggi?: number
  /** 0..1 bercahaya sendiri */
  menyala?: number
  kasar?: number
}
const v = new Vector3(), n = new Vector3(), c = new Color()
interface PolaBulat { /** tanda sudut (x, y, z) lalu normal, enam angka per verteks */ v: Float32Array; i: Uint16Array }
const polaBulat = new Map<number, PolaBulat>()
/**
 * Bentuk RoundedBoxGeometry yang sudah disatukan verteksnya: letak = tanda × (setengah ukuran − jari-jari) + normal × jari-jari.
 * Dihitung sekali per jumlah segmen. Rupanya sama persis, verteksnya seperenam, dan jauh lebih murah daripada membuat geometri tiap kotak.
 */
function pola(seg: number): PolaBulat {
  const ada = polaBulat.get(seg)
  if (ada) return ada
  const g = new RoundedBoxGeometry(2, 2, 2, seg, 0.5), p = g.attributes.position!, q = g.attributes.normal!, no = new Map<string, number>(), v: number[] = [], i: number[] = []
  for (let k = 0; k < p.count; k++) {
    const kunci = `${Math.round(p.getX(k) * 1e4)},${Math.round(p.getY(k) * 1e4)},${Math.round(p.getZ(k) * 1e4)}`
    let j = no.get(kunci)
    if (j === undefined) { j = no.size; no.set(kunci, j); v.push(Math.sign(p.getX(k)), Math.sign(p.getY(k)), Math.sign(p.getZ(k)), q.getX(k), q.getY(k), q.getZ(k)) }
    i.push(j)
  }
  g.dispose()
  const jadi = { v: Float32Array.from(v), i: Uint16Array.from(i) }; polaBulat.set(seg, jadi)
  return jadi
}
const pt = (p: readonly (readonly [number, number])[]) => p.map(([x, y]) => new Vector2(x, y))

/** Warna yang menghasilkan `h` setelah dikalikan warna bahan `dasar` (bahan tanah, aspal, apron). */
export const terhadap = (h: string, dasar: string) => { const a = new Color(h), b = new Color(dasar); return a.setRGB(a.r / b.r, a.g / b.g, a.b / b.b) }

/** Larik angka yang tumbuh sendiri; jauh lebih murah daripada number[] yang lalu disalin. */
class Larik<T extends Float32Array | Uint32Array> {
  n = 0
  constructor(public a: T) {}
  ruang(k: number): void {
    if (this.n + k <= this.a.length) return
    const b = new (this.a.constructor as new (n: number) => T)(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b
  }
  isi(): T { return this.a.slice(0, this.n) as T }
}
/** Menggabungkan banyak bentuk menjadi satu geometri berwarna per verteks: satu panggilan gambar. */
export class Penyusun {
  private pos = new Larik(new Float32Array(1536)); private nor = new Larik(new Float32Array(1536)); private col = new Larik(new Float32Array(1536)); private dat = new Larik(new Float32Array(2048)); private idx = new Larik(new Uint32Array(1536))
  /** diterapkan sesudah `Opsi.m`; untuk menyusun benda di tempatnya */
  dasar: Matrix4 | null = null
  kasar = 0.8
  /** nilai `tint` bila tidak disebut; di bahan luar ruang artinya jenis permukaan (lihat bahan-luar.ts) */
  jenis = 0

  get segitiga() { return this.idx.n / 3 }

  titik(x: number, y: number, z: number, nx: number, ny: number, nz: number, o: Opsi, y0: number): number {
    if (o.m || this.dasar) {
      v.set(x, y, z); n.set(nx, ny, nz)
      if (o.m) { v.applyMatrix4(o.m); n.transformDirection(o.m) }
      if (this.dasar) { v.applyMatrix4(this.dasar); n.transformDirection(this.dasar) }
    } else { v.x = x; v.y = y; v.z = z; n.x = nx; n.y = ny; n.z = nz }
    const k = o.ao === undefined ? 1 : o.ao + (1 - o.ao) * Math.min(1, Math.max(0, (y - y0) / (o.aoTinggi ?? 1.2))), { pos, nor, col, dat } = this, i = pos.n, j = dat.n
    pos.ruang(3); nor.ruang(3); col.ruang(3); dat.ruang(4)
    const P = pos.a, N = nor.a, C = col.a, D = dat.a
    P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; N[i] = n.x; N[i + 1] = n.y; N[i + 2] = n.z; C[i] = c.r * k; C[i + 1] = c.g * k; C[i + 2] = c.b * k
    D[j] = 1; D[j + 1] = o.tint ?? this.jenis; D[j + 2] = o.menyala ?? 0; D[j + 3] = o.kasar ?? this.kasar
    pos.n = nor.n = col.n = i + 3; dat.n = j + 4
    return i / 3
  }
  private segi3(a: number, b: number, e: number): void { const x = this.idx; x.ruang(3); const A = x.a; A[x.n] = a; A[x.n + 1] = b; A[x.n + 2] = e; x.n += 3 }
  tempel(g: BufferGeometry, warna: string | Color, o: Opsi = {}): this {
    const p = g.attributes.position!, q = g.attributes.normal!, a = this.pos.n / 3
    let y0 = Infinity
    if (o.ao !== undefined) for (let i = 0; i < p.count; i++) y0 = Math.min(y0, p.getY(i))
    c.set(warna)
    for (let i = 0; i < p.count; i++) this.titik(p.getX(i), p.getY(i), p.getZ(i), q.getX(i), q.getY(i), q.getZ(i), o, y0)
    const I = g.index, m = I ? I.count : p.count; for (let i = 0; i < m; i += 3) if (I) this.segi3(a + I.getX(i), a + I.getX(i + 1), a + I.getX(i + 2)); else this.segi3(a + i, a + i + 1, a + i + 2)
    g.dispose()
    return this
  }
  /** Segi empat; urutan a-b-c-d berlawanan jarum jam dilihat dari luar. */
  segi4(warna: string | Color, a: readonly number[], b: readonly number[], d: readonly number[], e: readonly number[], o: Opsi = {}): this {
    const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, wx = e[0]! - a[0]!, wy = e[1]! - a[1]!, wz = e[2]! - a[2]!
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
    c.set(warna)
    const y0 = Math.min(a[1]!, b[1]!, d[1]!, e[1]!), i = this.titik(a[0]!, a[1]!, a[2]!, nx, ny, nz, o, y0)
    for (const q of [b, d, e]) this.titik(q[0]!, q[1]!, q[2]!, nx, ny, nz, o, y0)
    this.segi3(i, i + 1, i + 2); this.segi3(i, i + 2, i + 3)
    return this
  }
  /** Bidang mendatar menghadap atas. */
  rata(warna: string | Color, x0: number, x1: number, z0: number, z1: number, y: number, o: Opsi = {}): this {
    return this.segi4(warna, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], o)
  }
  /** Garis tebal mendatar di antara dua titik. */
  garis(warna: string | Color, ax: number, az: number, bx: number, bz: number, lebar: number, y: number, o: Opsi = {}): this {
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * lebar / 2, nz = (bx - ax) / l * lebar / 2
    return this.segi4(warna, [ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], o)
  }
  /** Kotak tajam, tanpa muka bawah kecuali diminta. Muka atas boleh berwarna lain. */
  kotak(warna: string | Color, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Opsi & { bawah?: boolean; atas?: string } = {}): this {
    const s = o
    this.segi4(warna, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s)
    this.segi4(warna, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], s)
    this.segi4(warna, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], s)
    this.segi4(warna, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s)
    this.segi4(o.atas ?? warna, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], { ...o, ao: undefined })
    if (o.bawah) this.segi4(warna, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s)
    return this
  }
  /** Kotak bersudut bulat. */
  bulat(warna: string | Color, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.08, seg = 2, o: Opsi = {}): this {
    const hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2, R = Math.min(r, hx, hy, hz), X = (x0 + x1) / 2, Y = (y0 + y1) / 2, Z = (z0 + z1) / 2, { v: q, i } = pola(seg), a = this.pos.n / 3
    c.set(warna)
    for (let k = 0; k < q.length; k += 6) this.titik(X + q[k]! * (hx - R) + q[k + 3]! * R, Y + q[k + 1]! * (hy - R) + q[k + 4]! * R, Z + q[k + 2]! * (hz - R) + q[k + 5]! * R, q[k + 3]!, q[k + 4]!, q[k + 5]!, o, y0)
    for (let k = 0; k < i.length; k += 3) this.segi3(a + i[k]!, a + i[k + 1]!, a + i[k + 2]!)
    return this
  }
  tabung(warna: string | Color, x: number, z: number, y0: number, y1: number, r0: number, r1 = r0, sisi = 12, o: Opsi = {}): this {
    const g = new CylinderGeometry(r1, r0, y1 - y0, sisi); g.translate(x, (y0 + y1) / 2, z)
    return this.tempel(g, warna, o)
  }
  /** Batang bulat antara dua titik sembarang. */
  batang(warna: string | Color, a: Vector3, b: Vector3, r0: number, r1 = r0, sisi = 8, o: Opsi = {}): this {
    const g = new CylinderGeometry(r1, r0, a.distanceTo(b), sisi), d = b.clone().sub(a).normalize(), s = Math.abs(d.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
    const x = s.cross(d).normalize(), z = x.clone().cross(d)
    g.applyMatrix4(new Matrix4().makeBasis(x, d, z).setPosition(a.clone().add(b).multiplyScalar(0.5)))
    return this.tempel(g, warna, o)
  }
  /** Penampang pada bidang xy, ditebalkan ke arah z secara simetris, bertepi bulat. */
  sayat(warna: string | Color, titik: readonly (readonly [number, number])[] | Shape, tebal: number, bevel = 0.05, seg = 2, o: Opsi = {}, z = 0, lubang: Path[] = [], lengkung = 6): this {
    const s = titik instanceof Shape ? titik : new Shape(pt(titik)); s.holes.push(...lubang)
    const g = new ExtrudeGeometry(s, { depth: tebal - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: lengkung })
    g.translate(0, 0, z - tebal / 2 + bevel)
    return this.tempel(g, warna, o)
  }
  /** Permukaan mulus dari beberapa cincin bertitik sama banyak. `warna` boleh ditentukan per titik. */
  cincin(ring: readonly (readonly Vector3[])[], warna: string | ((i: number, j: number, p: Vector3) => string), o: Opsi = {}, balik = false): this {
    const m = ring[0]!.length, a = this.pos.n / 3, norm = ring.map((r) => r.map(() => new Vector3())), e1 = new Vector3(), e2 = new Vector3(), f = new Vector3(), tri: number[] = []
    const tambah = (p: [number, number], q: [number, number], r: [number, number]) => {
      const P = ring[p[0]]![p[1]]!
      f.crossVectors(e1.subVectors(ring[q[0]]![q[1]]!, P), e2.subVectors(ring[r[0]]![r[1]]!, P))
      for (const [i, j] of [p, q, r]) norm[i]![j]!.add(f)
      tri.push(a + p[0] * m + p[1], a + q[0] * m + q[1], a + r[0] * m + r[1])
    }
    for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < m; j++) {
      const k = (j + 1) % m, A: [number, number] = [i, j], B: [number, number] = [i, k], C: [number, number] = [i + 1, k], D: [number, number] = [i + 1, j]
      if (balik) { tambah(A, D, C); tambah(A, C, B) } else { tambah(A, B, C); tambah(A, C, D) }
    }
    ring.forEach((r, i) => r.forEach((q, j) => { const N = norm[i]![j]!.normalize(); c.set(typeof warna === 'string' ? warna : warna(i, j, q)); this.titik(q.x, q.y, q.z, N.x, N.y, N.z, o, 0) }))
    for (let k = 0; k < tri.length; k += 3) this.segi3(tri[k]!, tri[k + 1]!, tri[k + 2]!)
    return this
  }
  /** `polos`: tanpa aData, sehingga warna dikalikan warna bahan dan pola bahan (nat, butir, peta cahaya) tetap tampil. */
  jadi(nama = '', polos = false): BufferGeometry {
    const g = new BufferGeometry(); g.name = nama
    const f = (l: Larik<Float32Array>, k: number) => new BufferAttribute(l.isi(), k)
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); if (!polos) g.setAttribute('aData', f(this.dat, 4))
    g.setIndex(new BufferAttribute(this.idx.isi(), 1)); g.computeBoundingSphere()
    return g
  }
}

export const kabut = (x: number, z: number) => mulus(48, 92, Math.hypot(x * 0.95, z))
/** Memucatkan warna ke putih makin jauh dari terminal, supaya tepi maket tidak merebut perhatian. */
export function kabutkan(g: BufferGeometry, kuat = 0.5): BufferGeometry {
  const p = g.attributes.position!, w = g.attributes.color!
  for (let i = 0; i < p.count; i++) { const k = kabut(p.getX(i), p.getZ(i)) * kuat; w.setXYZ(i, w.getX(i) + (1 - w.getX(i)) * k, w.getY(i) + (1 - w.getY(i)) * k, w.getZ(i) + (1 - w.getZ(i)) * k) }
  return g
}

/** Sidik jari geometri untuk uji "seed sama, bentuk sama". */
export function sidik(g: BufferGeometry): number {
  let h = 2166136261
  for (const nama of ['position', 'color']) { const a = g.attributes[nama]!.array; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i]! * 1000), 16777619) }
  return h >>> 0
}
