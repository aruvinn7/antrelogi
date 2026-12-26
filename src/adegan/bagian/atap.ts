import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3, type Material } from 'three'
import { KELAS } from '../bahan'
import { denah, TAPAK } from '../denah'
import { rakit } from '../rakit'
import { uFajar } from '../suasana'
import type { Bingkai, PembuatBagian } from '../tipe'
import { Bentuk, garisAtap, linear, tinggiBarat, tinggiTimur, W, Z_TIMUR, type Hex } from './gedung'

/**
 * Tutup maket untuk tampilan Semua: atap melengkung yang meneruskan sayap di gedung.ts, dua pita kaca, dan dinding kaca di sekeliling lantai 2.
 * Terangkat sebagai satu benda. y dari muka lantai 2.
 * Sisi bawah atap tidak dibuat: kamera selalu melihat dari atas, jadi tidak pernah tampak.
 */

/** Muka atas atap di atas garis sayap; cukup untuk menutup rusuk dan lipatan sayap. */
const LAPIS = 0.17
export const tinggiAtap = (x: number, z: number) => garisAtap.y(x, z) + LAPIS

/** Pita kaca: pusat dan setengah lebar di tengah, menyempit ke ujung seperti daun. Pita depan memperlihatkan antrean dari sudut bawaan, pita belakang deret loket. */
export const X_KACA = 34
const PITA = [{ z: -3.6, r: 1.9 }, { z: 7.6, r: 4.3 }] as const
export const tepiPita = (i: 0 | 1, x: number): [number, number] => { const p = PITA[i]!, r = p.r * (1 - 0.5 * (x / X_KACA) ** 2); return [p.z - r, p.z + r] }

const halus = (a: number, b: number, n: number) => { const k = Math.min(1, Math.max(0, (n - a) / (b - a))); return k * k * (3 - 2 * k) }
const campur = (a: number, b: number, k: number) => a + (b - a) * k
/** Banyak ruas tiap bagian penampang: belakang, pita 1, punggung, pita 2, depan. */
const RUAS = [6, 3, 4, 6, 4] as const, MULAI = RUAS.map((_, i) => RUAS.slice(0, i).reduce((a, b) => a + b, 0)), SEMUA = MULAI[4]! + RUAS[4]
/** Titik penampang di x. Semua bagian memakai titik yang sama, jadi tidak ada celah di sambungannya. */
const penampang = (x: number): number[] => {
  const [a, b] = tepiPita(0, Math.max(-X_KACA, Math.min(X_KACA, x))), [c, d] = tepiPita(1, Math.max(-X_KACA, Math.min(X_KACA, x))), batas = [garisAtap.belakang(x), a, b, c, d, garisAtap.depan(x)]
  const z = [batas[0]!]
  RUAS.forEach((n, i) => { for (let k = 1; k <= n; k++) z.push(campur(batas[i]!, batas[i + 1]!, k / n)) })
  return z
}
const deret = (a: number, b: number, langkah: number) => { const n = Math.round((b - a) / langkah); return Array.from({ length: n + 1 }, (_, i) => campur(a, b, i / n)) }

/** Kerangka di permukaan atap: y tegak lurus atap, x dan z menyusurinya. */
const duduk = (x: number, z: number, putar = 0): Matrix4 => {
  const e = 0.2, Y = new Vector3(tinggiAtap(x - e, z) - tinggiAtap(x + e, z), 2 * e, tinggiAtap(x, z - e) - tinggiAtap(x, z + e)).normalize()
  const X = new Vector3(Math.cos(putar), 0, -Math.sin(putar)); X.addScaledVector(Y, -X.dot(Y)).normalize()
  return new Matrix4().makeBasis(X, Y, new Vector3().crossVectors(X, Y)).setPosition(x, tinggiAtap(x, z), z)
}

/** Lembar kaca: posisi, normal, dan warna dengan tembus pandang; tiap lembar sedikit berbeda. */
class Kaca {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private i: number[] = []; private acak = 7
  /** Empat sudut berlawanan arah jarum jam dilihat dari luar. */
  lembar(a: Vector3, b: Vector3, c: Vector3, d: Vector3, alfa: number): void {
    this.acak = (this.acak * 16807) % 2147483647
    const o = this.p.length / 3, q = this.acak / 2147483647, n = new Vector3().subVectors(c, a).cross(new Vector3().subVectors(d, b)).normalize(), w = linear('#BFE3F6').clone().lerp(linear('#8CC9EC'), q * 0.7)
    for (const s of [a, b, c, d]) { this.p.push(s.x, s.y, s.z); this.n.push(n.x, n.y, n.z); this.c.push(w.r, w.g, w.b, alfa * (0.85 + 0.3 * q)) }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  jadi(): BufferGeometry {
    const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n)
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('aWarna', f(this.c, 4)); g.setIndex(new BufferAttribute(new Uint16Array(this.i), 1))
    g.computeBoundingSphere()
    return g
  }
}

/* ------------------------------------------------------------------ kulit atap */

/** Putih di punggung, meneduh biru ke tepi depan, belakang, dan ujung: lengkungnya terbaca walau cahayanya rata. */
const rona = (x: number, _y: number, z: number): [number, number, number] => {
  const f = halus(1, 17.5, z), b = halus(3, 13, -z), u = halus(33, 39.5, Math.abs(x)), k = Math.min(1, 0.85 * f + 0.6 * b + 0.45 * u)
  return [1 - 0.145 * k, 1 - 0.09 * k, 1 - 0.06 * k]
}
const LIPAT: Hex = '#CFE3EE', TEBAL_BIBIR = 0.42
function kulit(cat: Bentuk, kaca: Kaca) {
  const X = garisAtap.x, sisi = [...deret(X_KACA, 36, 1), 37, 38, X], tengah = deret(-X_KACA, X_KACA, 2)
  const potong = (x: number, dari: number, sampai: number, turun = 0): [number, number][] => penampang(x).slice(dari, sampai + 1).map((z) => [z, tinggiAtap(x, z) - turun])
  const lembar = (st: readonly number[], dari: number, sampai: number) => cat.rentang(W.putih, st, (x) => potong(x, dari, sampai), 'x', [0, 1, 0], { kasar: 0.45, kelas: KELAS.polos, rona })
  lembar(sisi, 0, SEMUA); lembar(sisi.map((x) => -x).reverse(), 0, SEMUA)
  for (const i of [0, 2, 4]) lembar(tengah, MULAI[i]!, MULAI[i]! + RUAS[i]!)
  // Bibir: pita putih, lalu garis biru muda di bawahnya, mengelilingi atap
  const tepi = [...sisi.map((x) => -x).reverse(), ...tengah.slice(1, -1), ...sisi]
  const bibir = (st: readonly number[], t: (u: number) => readonly [number, number], arah: 1 | -1, sumbu: 'x' | 'z', hadap: [number, number, number], tebal: number) => {
    cat.rentang(W.putih, st, (u) => { const [a, y] = t(u); return [[a, y], [a + arah * 0.06, y - 0.04], [a + arah * 0.06, y - tebal * 0.55]] }, sumbu, hadap, { kasar: 0.45, kelas: KELAS.polos })
    cat.rentang(W.biru, st, (u) => { const [a, y] = t(u); return [[a + arah * 0.06, y - tebal * 0.55], [a + arah * 0.02, y - tebal * 0.9], [a - arah * 0.1, y - tebal]] }, sumbu, hadap, { kasar: 0.35 })
  }
  bibir(tepi, (x) => [garisAtap.depan(x), tinggiAtap(x, garisAtap.depan(x))], 1, 'x', [0, 0, 1], TEBAL_BIBIR)
  bibir(tepi, (x) => [garisAtap.belakang(x), tinggiAtap(x, garisAtap.belakang(x))], -1, 'x', [0, 0, -1], LAPIS + 0.04)
  for (const s of [-1, 1] as const) bibir(penampang(X), (z) => [s * X, tinggiAtap(X, z)], s, 'z', [s, 0, 0], TEBAL_BIBIR)

  for (const i of [0, 1] as const) {
    const m = MULAI[i * 2 + 1]!, n = RUAS[i * 2 + 1]!
    // Kusen: sisi dalam lubang, lalu bingkai baja tipis di atasnya sebagai talang
    for (const [k, h] of [[0, 1], [1, -1]] as const) {
      cat.rentang(LIPAT, tengah, (x) => { const z = tepiPita(i, x)[k], y = tinggiAtap(x, z); return [[z, y], [z, y - 0.45]] }, 'x', [0, 0, h], { kasar: 0.5, kelas: KELAS.polos })
      cat.rentang(LIPAT, tengah, (x) => { const z = tepiPita(i, x)[k], y = (q: number) => tinggiAtap(x, q) + 0.035; return [[z - h * 0.24, y(z - h * 0.24)], [z + h * 0.02, y(z + h * 0.02)]] }, 'x', [0, 1, 0], { kasar: 0.4, kelas: KELAS.polos })
    }
    for (const s of [-1, 1]) cat.rentang(LIPAT, penampang(s * X_KACA).slice(m, m + n + 1), (z) => { const y = tinggiAtap(s * X_KACA, z); return [[s * X_KACA, y], [s * X_KACA, y - 0.45]] }, 'z', [-s, 0, 0], { kasar: 0.5, kelas: KELAS.polos })
    for (let j = 0; j < tengah.length - 1; j++) {
      const a = potong(tengah[j]!, m, m + n, 0.05), b = potong(tengah[j + 1]!, m, m + n, 0.05), v = (x: number, q: [number, number]) => new Vector3(x, q[1], q[0])
      for (let k = 0; k < n; k++) kaca.lembar(v(tengah[j]!, a[k]!), v(tengah[j]!, a[k + 1]!), v(tengah[j + 1]!, b[k + 1]!), v(tengah[j + 1]!, b[k]!), 0.3)
    }
    // Gording memanjang di atas kaca
    for (let k = 1; k < n; k++) cat.rentang(W.putih, tengah, (x) => { const z = penampang(x)[m + k]!; return [[z - 0.035, tinggiAtap(x, z - 0.035) + 0.01], [z + 0.035, tinggiAtap(x, z + 0.035) + 0.01]] }, 'x', [0, 1, 0], { kasar: 0.5, kelas: KELAS.polos })
  }

  // Sambungan lembar memanjang di bidang putih
  for (const [i, k] of [[0, 2], [0, 4], [4, 2]] as const) cat.rentang(LIPAT, tepi, (x) => { const q = penampang(x)[MULAI[i]! + k]!; return [[q - 0.035, tinggiAtap(x, q - 0.035) + 0.02], [q + 0.035, tinggiAtap(x, q + 0.035) + 0.02]] }, 'x', [0, 1, 0], { kasar: 0.5, kelas: KELAS.polos })

  // Rusuk: menerus dari belakang ke depan, melintasi kaca sebagai batangnya; segaris dengan lipatan sayap
  for (const x of deret(-36, 36, 2)) {
    const l = Math.round(x) % 4 === 0 ? 0.12 : 0.06, naik = 0.07, z = penampang(x)
    cat.rentang(l > 0.1 ? W.putih : LIPAT, [x - l, x + l], () => z.map((q) => [q, tinggiAtap(x, q) + naik]), 'x', [0, 1, 0], { kasar: 0.5, kelas: KELAS.polos })
    for (const s of [-1, 1]) cat.rentang(LIPAT, z, (q) => { const y = tinggiAtap(x, q); return [[x + s * l, y + naik], [x + s * l, y - 0.26]] }, 'z', [s, 0, 0], { kasar: 0.5, kelas: KELAS.polos })
  }
}

/* ------------------------------------------------------------------ dinding kaca */

/** Muka kaca di antara rel atau dinding yang ada dan atap. u sepanjang muka. */
function muka(cat: Bentuk, kaca: Kaca, sumbu: 'x' | 'z', tetap: number, luar: 1 | -1, potong: readonly number[], bawah: (u: number) => number) {
  const atas = (u: number) => (sumbu === 'x' ? garisAtap.y(u, tetap) : garisAtap.y(tetap, u)) + 0.05
  const v = (u: number, y: number) => (sumbu === 'x' ? new Vector3(u, y, tetap) : new Vector3(tetap, y, u))
  const k = (w: Hex, u0: number, u1: number, y0: number, y1: number, t: number, r = 0.01) => (sumbu === 'x' ? cat.kotak(w, u0, u1, y0, y1, tetap - t, tetap + t, { r, kelas: KELAS.polos }) : cat.kotak(w, tetap - t, tetap + t, y0, y1, u0, u1, { r, kelas: KELAS.polos }))
  for (let i = 0; i < potong.length - 1; i++) {
    const a = potong[i]!, b = potong[i + 1]!, m = (a + b) / 2, d = (b - a) * 1e-3, ya = bawah(a + d), yb = bawah(b - d)
    if (Math.min(atas(a) - ya, atas(b) - yb) < 0.15) continue
    const s = [v(a, ya), v(b, yb), v(b, atas(b)), v(a, atas(a))] as const
    if ((sumbu === 'x') === (luar > 0)) kaca.lembar(s[0], s[1], s[2], s[3], 0.17); else kaca.lembar(s[1], s[0], s[3], s[2], 0.17)
    if (bawah(m) < 3 && atas(m) > 3.7) k(W.putih, a, b, 3.02, 3.09, 0.05)
  }
  potong.forEach((u, i) => { const y0 = Math.min(bawah(u - 1e-3), bawah(u + 1e-3)), l = i % 2 ? 0.035 : 0.06; if (atas(u) - y0 > 0.15) k(W.putih, u - l, u + l, y0 - 0.04, atas(u), i % 2 ? 0.05 : 0.09) })
}

function dinding(cat: Bentuk, kaca: Kaca) {
  const { x, z } = TAPAK, X = x + 0.2, Z = z + 0.2, REL = 1.125
  muka(cat, kaca, 'x', Z, 1, [-X, ...deret(-34, 34, 2), X], () => REL)
  muka(cat, kaca, 'z', -X, -1, deret(-z, Z, 2.02), (u) => tinggiBarat(Math.min(z, u)) + 0.1)
  // Sisi timur: di atas dinding, rel, dan ambang kedua gerbang gate
  const gerbang = denah.garbarata.map((q) => q[0]![1]), di = (u: number) => gerbang.some((g) => Math.abs(u - g) < 1.4)
  const tiang = [...new Set([...deret(-z, Z_TIMUR, 2), ...gerbang.flatMap((g) => [g - 1.4, g + 1.4]), ...deret(3.4, Z, 1.8)].map((u) => Math.round(u * 1000) / 1000))].sort((a, b) => a - b)
  muka(cat, kaca, 'z', X, 1, tiang, (u) => (u <= Z_TIMUR ? tinggiTimur(u) + 0.1 : di(u) ? 2.92 : REL))
  // Penopang tepi depan: bercabang dua dari tiang muka kaca, segaris dengan kolom lantai 1
  for (const u of deret(-32, 32, 8)) for (const s of [-1, 1]) {
    const q = u + s * 1.5, zq = garisAtap.depan(q) - 0.7
    cat.batang(W.putih, [u, 1.3, Z + 0.06], [q, garisAtap.y(q, zq) + 0.05, zq], 0.075, 8, { kelas: KELAS.polos }, 0.045)
  }
  for (const s of [-1, 1]) cat.kotak(W.putih, s * X - 0.11, s * X + 0.11, REL - 0.05, garisAtap.y(s * X, Z) + 0.03, Z - 0.11, Z + 0.11, { r: 0.03, kelas: KELAS.polos })
}

/* ------------------------------------------------------------------ perlengkapan di atas atap */

function perlengkapan(cat: Bentuk) {
  // Papan surya: dua kelompok di punggung atap
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) for (const z of [0.15, 1.45]) {
    const m = duduk(s * (11 + i * 2), z)
    cat.kotak(W.baja, -0.82, 0.82, 0.1, 0.15, -0.56, 0.56, { m, r: 0 }).kotak('#3A78A8', -0.78, 0.78, 0.15, 0.175, -0.52, 0.52, { m, r: 0, kasar: 0.25, kelas: KELAS.polos })
    for (const u of [-0.26, 0.26]) cat.kotak(LIPAT, u - 0.012, u + 0.012, 0.17, 0.182, -0.52, 0.52, { m, r: 0 })
  }
  // Unit pendingin dengan kipas, dan saluran di antaranya
  for (const x of [-5, -1.7, 1.7, 5]) {
    const m = duduk(x, 0.9)
    cat.kotak(W.abu, -1.05, 1.05, 0.12, 0.95, -0.8, 0.8, { m, r: 0.05, ao: 0.95 }).kotak(W.biru, -1.07, 1.07, 0.24, 0.32, -0.82, 0.82, { m, r: 0, kasar: 0.4 }).kotak(LIPAT, -1.1, 1.1, 0.02, 0.12, -0.85, 0.85, { m, r: 0 })
    for (const u of [-0.5, 0.5]) for (const [w, r, y] of [[W.baja, 0.4, 0.99], [W.tua, 0.32, 1.005]] as const) cat.tambah(w, new CylinderGeometry(r, r, 0.08, 14), { m: m.clone().multiply(new Matrix4().makeTranslation(u, y, 0)), kasar: 0.5 })
  }
  for (const x of [-3.35, 0, 3.35]) cat.kotak(W.baja, -0.7, 0.7, 0.2, 0.55, -0.25, 0.25, { m: duduk(x, 0.9), r: 0.03 })
  // Lubang udara bertopi di lereng belakang dan ujung punggung
  for (const x of [-30, -27, 27, 30, -21, -9, 9, 21]) {
    const m = duduk(x, Math.abs(x) > 25 ? 1 : -8.6)
    cat.tambah(W.baja, new CylinderGeometry(0.2, 0.24, 0.5, 12), { m: m.clone().multiply(new Matrix4().makeTranslation(0, 0.25, 0)) }).tambah(W.putih, new CylinderGeometry(0.16, 0.36, 0.14, 12), { m: m.clone().multiply(new Matrix4().makeTranslation(0, 0.56, 0)) })
  }
  // Jalur teknisi menyusuri punggung atap, dengan pegangan di sisi belakang
  const st = deret(-33, 33, 2), z = 2.75
  cat.rentang('#DCE6EC', st, (x) => [[z - 0.32, tinggiAtap(x, z - 0.32) + 0.1], [z + 0.32, tinggiAtap(x, z + 0.32) + 0.1]], 'x', [0, 1, 0], { kasar: 0.8, kelas: KELAS.polos })
  for (const x of st) if (Math.round(x) % 2) cat.batang(W.baja, [x, tinggiAtap(x, z - 0.36), z - 0.36], [x, tinggiAtap(x, z - 0.36) + 0.75, z - 0.36], 0.022, 5)
  for (let i = 0; i < st.length - 1; i++) { const y = (x: number) => tinggiAtap(x, z - 0.36) + 0.75; cat.batang(W.baja, [st[i]!, y(st[i]!), z - 0.36], [st[i + 1]!, y(st[i + 1]!), z - 0.36], 0.025, 5) }
  // Lampu tepi atap
  for (const s of [-1, 1]) for (const q of [garisAtap.belakang(s * 38) + 0.7, garisAtap.depan(s * 38) - 0.6]) {
    const m = duduk(s * 38, q)
    cat.kotak(W.baja, -0.09, 0.09, 0, 0.2, -0.09, 0.09, { m }).tambah(W.koral, new CylinderGeometry(0.07, 0.09, 0.16, 10), { m: m.clone().multiply(new Matrix4().makeTranslation(0, 0.28, 0)), nyala: 0.5 })
  }
}

export const geometriAtap = rakit('atap.tutup', () => {
  const cat = new Bentuk(), kaca = new Kaca()
  kulit(cat, kaca); dinding(cat, kaca); perlengkapan(cat)
  return { cat: cat.jadi(), kaca: kaca.jadi() }
})

/* ------------------------------------------------------------------ bagian */

const NAIK = 7
/** Tinggi angkat dan ketampakan menurut `b.atap`. Bergerak dulu, memudar sesudah lepas dari dinding; mendarat dengan laju nol. */
export const gerakAtap = (atap: number) => ({ naik: NAIK * halus(0, 1, 1 - atap), lihat: 1 - halus(0.2, 0.92, 1 - atap) })

const bahanKaca = () => new ShaderMaterial({
  name: 'kaca-atap', transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uLihat: { value: 1 }, uFajar, uAngin: { value: 0 } },
  vertexShader: `attribute vec4 aWarna; varying vec4 vWarna; varying vec3 vDunia; varying float vHadap; varying vec3 vN;
void main() {
  vN = normal;
  vec4 d = modelMatrix * vec4( position, 1. );
  vWarna = aWarna; vDunia = d.xyz;
  vHadap = abs( dot( normal, vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] ) ) );
  gl_Position = projectionMatrix * viewMatrix * d;
}`,
  // Kaca memantulkan langit: biru di atas, cakrawala pucat di bawah, awan yang lewat, dan kilau miring yang bergeser saat kamera berputar
  fragmentShader: `uniform float uLihat; uniform float uFajar; uniform float uAngin; varying vec4 vWarna; varying vec3 vDunia; varying float vHadap; varying vec3 vN;
float gumpal( vec2 p ) { return .5 + .25 * sin( p.x + 1.7 * sin( p.y * .6 ) ) + .25 * sin( p.y * 1.3 - p.x * .45 + 1.3 * sin( p.x * .7 ) ); }
void main() {
  float g = fract( dot( vDunia, vec3( .047, .03, .036 ) ) + vHadap * .8 ), dinding = 1. - smoothstep( .3, .6, abs( vN.y ) );
  float kilau = smoothstep( .42, .5, g ) * ( 1. - smoothstep( .66, .7, g ) ) + .6 * smoothstep( .75, .77, g ) * ( 1. - smoothstep( .81, .84, g ) );
  float tepi = 1. - vHadap, naik = smoothstep( 7.8, 12.2, vDunia.y ), s = vDunia.x + vDunia.z;
  float awan = dinding < .01 ? 0. : smoothstep( .5, .8, gumpal( vec2( s * .17 - uAngin * .05, vDunia.y * .5 - s * .06 ) ) );
  vec3 langit = mix( mix( vec3( .60, .83, .95 ), vec3( .20, .56, .84 ), naik ), vec3( 1. ), .85 * awan );
  vec3 w = mix( mix( vWarna.rgb, vec3( 1. ), .7 * kilau ), mix( langit, vec3( 1. ), .5 * kilau ), dinding );
  float a = vWarna.a + .3 * tepi * tepi * tepi + .13 * kilau + dinding * ( .05 + .3 * naik + .12 * awan );
  // fajar: isi gedung yang terang menembus kaca, pantulan langitnya tinggal sedikit
  w *= mix( vec3( 1. ), vec3( .30, .42, .66 ), uFajar ); a *= 1. - .55 * uFajar;
  gl_FragColor = vec4( w, a * uLihat );
  #include <colorspace_fragment>
}`,
})

export const buatAtap: PembuatBagian = ({ bahan }) => {
  const akar = new Group(), isi = new Group(), g = geometriAtap(), asli = bahan.ambil('dinding')
  akar.name = 'atap'; akar.add(isi)
  const pasang = <M extends Material>(nama: string, geo: BufferGeometry, m: M, urutan: number) => { const o = new Mesh(geo, m); o.name = nama; o.renderOrder = urutan; isi.add(o); return o }
  // Digambar paling dulu: isi gedung yang tertutup panel tidak ikut dihitung warnanya
  const panel = pasang('atap-panel', g.cat, asli, -1)
  // Selama memudar: kedalamannya dulu, lalu warnanya sekali lapis, supaya bagian dalam atap tidak saling tembus dan tidak berbintik
  const lapis = pasang('atap-lapis', g.cat, new MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), 4)
  const samar = asli.clone(); samar.transparent = true
  const panelSamar = pasang('atap-samar', g.cat, samar, 4.5), kaca = pasang('atap-kaca', g.kaca, bahanKaca(), 5)
  let hangat = 0
  return {
    akar,
    perbarui(b: Bingkai) {
      const { naik, lihat } = gerakAtap(b.atap), ada = lihat > 0.004, penuh = lihat > 0.996
      // Beberapa gambar pertama memakai semuanya supaya GPU sudah siap saat atap pertama kali terangkat
      const siapkan = hangat < 3 && ++hangat < 3
      isi.position.y = b.yLantai2 + naik
      samar.opacity = lihat; kaca.material.uniforms.uLihat!.value = lihat; kaca.material.uniforms.uAngin!.value = b.angin
      panel.visible = ada && penuh; kaca.visible = ada || siapkan
      lapis.visible = panelSamar.visible = (ada && !penuh) || siapkan
    },
    buang() { g.cat.dispose(); g.kaca.dispose(); lapis.material.dispose(); samar.dispose(); kaca.material.dispose() },
  }
}
