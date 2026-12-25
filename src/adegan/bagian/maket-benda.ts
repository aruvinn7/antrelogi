import { BufferAttribute, BufferGeometry, Matrix4, Vector3, type IUniform, type Material } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { acak } from '../../mesin/acak'
import { denah } from '../denah'
import { BENDA } from '../prosedural/bahan-luar'
import { Penyusun } from '../prosedural/penyusun'
import { ALAS, DEPAN, PELATARAN, PUTARAN, SEED, Y_TANAH } from '../prosedural/terrain'
import { rakit } from '../rakit'
import { BANGKU, LEBAR_BANGKU } from './maket-orang'

/**
 * Alas maket dan semua benda kecil yang bergerak di luar gedung, dalam SATU geometri dan satu panggilan gambar. Geraknya di shader menurut
 * aGerak (jenis, a, b, c) dan aPoros; uAngin = Bingkai.angin.
 */
const JENIS = { diam: 0, bendera: 1, kantong: 2, putar: 3, lampu: 4, burung: 5, terbang: 6, baling: 7, lampuPesawat: 8, lampuTerbang: 9 } as const

/** Alas: tapak maket setebal TEBAL, di atas dudukan putih yang lebih lebar. */
export const TEBAL = 1.5, DUDUKAN = { lebar: 2.4, bulat: 4.5, bawah: -4.3 } as const
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** Pita mengelilingi persegi bersudut bulat. Tiap titik profil: [jarak keluar dari tapak, y]. */
function pita(p: Penyusun, warna: string, profil: readonly (readonly [number, number])[], tint: number) {
  const n = 12, dasar = DUDUKAN.bulat - DUDUKAN.lebar, sudut = [[ALAS.x1 - dasar, ALAS.z1 - dasar, 0], [ALAS.x0 + dasar, ALAS.z1 - dasar, 1], [ALAS.x0 + dasar, ALAS.z0 + dasar, 2], [ALAS.x1 - dasar, ALAS.z0 + dasar, 3]] as const
  const arah = sudut.flatMap(([x, z, q]) => Array.from({ length: n + 1 }, (_, i) => { const a = ((q + i / n) * Math.PI) / 2; return [x, z, Math.cos(a), Math.sin(a)] as const })), pos: number[] = [], nor: number[] = [], idx: number[] = []
  for (let k = 0; k + 1 < profil.length; k++) {
    const [a, y0] = profil[k]!, [b, y1] = profil[k + 1]!, l = Math.hypot(b - a, y1 - y0) || 1, nh = (y0 - y1) / l, ny = (b - a) / l, o = pos.length / 3
    for (const [x, z, c, s] of arah) for (const [d, y] of [[a, y0], [b, y1]] as const) { pos.push(x + c * (dasar + d), y, z + s * (dasar + d)); nor.push(c * nh, ny, s * nh) }
    for (let i = 0; i < arah.length; i++) { const e = o + i * 2, f = o + ((i + 1) % arah.length) * 2; idx.push(e, f, e + 1, e + 1, f, f + 1) }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx)
  p.tempel(g, warna, { tint })
}
/** Potongan tanah: lapis permukaan menurut yang ada di atasnya, lalu tanah bergelombang, lalu batu pucat. */
function irisan(p: Penyusun) {
  const a = ALAS, apron = denah.benda('apron'), jalan = DEPAN, r = acak(SEED + 71), f = [r() * 6, r() * 6, r() * 6]
  const gelombang = (u: number) => -0.86 + 0.12 * Math.sin(u * 0.21 + f[0]!) + 0.07 * Math.sin(u * 0.57 + f[1]!) + 0.03 * Math.sin(u * 1.7 + f[2]!)
  const sisi = (titik: (u: number) => readonly [number, number], u0: number, u1: number, jenis: (u: number) => 'rumput' | 'beton' | 'aspal', keliling: number) => {
    const n = Math.round((u1 - u0) / 1.5)
    for (let i = 0; i < n; i++) {
      const s = u0 + ((u1 - u0) * i) / n, e = u0 + ((u1 - u0) * (i + 1)) / n, [ax, az] = titik(s), [bx, bz] = titik(e), j = jenis((s + e) / 2), atas = j === 'rumput' ? Y_TANAH : 0.05, tipis = j === 'rumput' ? -0.2 : -0.36
      const lapis = (w: string, a0: number, a1: number, b0: number, b1: number, tint: number) => p.segi4(w, [ax, a0, az], [bx, b0, bz], [bx, b1, bz], [ax, a1, az], { tint })
      const ga = gelombang(keliling + s), gb = gelombang(keliling + e)
      lapis(j === 'rumput' ? '#B7BF93' : j === 'beton' ? '#E3E9EC' : '#A3AEB6', tipis, atas, tipis, atas, BENDA.cat)
      lapis('#DCC9AE', ga, tipis, gb, tipis, BENDA.kerikil); lapis('#EDE6DB', -TEBAL, ga, -TEBAL, gb, BENDA.beton)
    }
  }
  sisi((u) => [u, a.z1], a.x0, a.x1, (u) => (u > apron.x0 ? 'beton' : 'rumput'), 0)
  sisi((u) => [a.x1, -u], -a.z1, -a.z0, () => 'beton', 200)
  sisi((u) => [-u, a.z0], -a.x1, -a.x0, (u) => (-u > apron.x0 ? 'beton' : 'rumput'), 400)
  sisi((u) => [a.x0, u], a.z0, a.z1, (u) => (u > jalan.z0 && u < jalan.z1 ? 'aspal' : 'rumput'), 600)
}
function bangku(p: Penyusun, x: number, z: number, balik = false) {
  const lama = p.dasar, W = LEBAR_BANGKU
  p.dasar = balik ? new Matrix4().makeRotationY(Math.PI).setPosition(x + W, 0, z) : new Matrix4().makeTranslation(x, 0, z)
  for (let i = 0; i < 4; i++) p.kotak(i % 2 ? '#D9BE9C' : '#E2CBAC', 0, W, 0.45, 0.5, 0.12 + i * 0.12, 0.22 + i * 0.12, { bawah: true })
  for (let i = 0; i < 3; i++) p.kotak(i % 2 ? '#D9BE9C' : '#E2CBAC', 0, W, 0.6 + i * 0.13, 0.7 + i * 0.13, 0.05, 0.09, { bawah: true })
  for (const u of [0.15, 1.45]) { p.kotak('#6F828D', u, u + 0.08, 0.05, 0.45, 0.12, 0.56); p.kotak('#6F828D', u, u + 0.08, 0.45, 0.98, 0.02, 0.06) }
  p.dasar = lama
}
/** Bangku, tempat sampah, peneduh bus, dan rambu. */
function perabot(p: Penyusun) {
  for (const b of BANGKU) {
    bangku(p, b.x, b.z, b.balik)
    if (b.z < 30) continue
    const z = b.z + (b.balik ? -0.35 : 0.35), x = b.x + 2.25
    p.tabung('#7F919B', x, z, 0.05, 0.8, 0.2, 0.22, 14); p.tabung('#6EC6F0', x, z, 0.8, 0.88, 0.24, 0.2, 14)
  }
  const x0 = -35.4, x1 = -31.9, z0 = 16.9, z1 = 18.2, zr = PELATARAN.depan.z1 - 0.3
  for (const x of [x0 + 0.1, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) p.kotak('#FFFFFF', x - 0.04, x + 0.04, 0.05, 2.4, z - 0.04, z + 0.04)
  p.bulat('#FFFFFF', x0 - 0.15, x1 + 0.15, 2.4, 2.5, z0 - 0.15, z1 + 0.25, 0.04, 1); p.kotak('#6EC6F0', x0 - 0.16, x1 + 0.16, 2.43, 2.47, z0 - 0.16, z1 + 0.26); bangku(p, x0 + 0.9, z0 + 0.15)
  for (const [x, w] of [[-31.2, '#2F8FCB'], [-21.4, '#FFCB52']] as const) { p.tabung('#FFFFFF', x, zr, 0.05, 2.5, 0.045, 0.045, 8); p.bulat(w, x - 0.32, x + 0.32, 1.95, 2.6, zr - 0.04, zr + 0.04, 0.03, 1); p.kotak('#FFFFFF', x - 0.2, x + 0.2, 2.18, 2.38, zr + 0.04, zr + 0.05) }
}

/** Tiang bendera di pulau bundaran (dari pusatnya) dan kantong angin di tepi apron. */
export const TIANG_BENDERA = [[-1.5, 0.5, 7.6, '#2F8FCB', '#FFFFFF'], [0, -0.35, 8.6, '#FFFFFF', '#6EC6F0'], [1.5, 0.5, 7.6, '#6EC6F0', '#FFFFFF']] as const
export const KANTONG_ANGIN = { x: 57.6, z: 57.6, tinggi: 6.2 } as const
export const KAWANAN = [9, 6] as const

function bendera(w: string, garis: string): BufferGeometry {
  const p = new Penyusun(), n = 12, L = 2.5, H = 1.5
  for (const [y0, y1, c] of [[0, 0.36, w], [0.36, 0.64, garis], [0.64, 1, w]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * L, b = ((i + 1) / n) * L, u = y0 * H, v = y1 * H
    p.segi4(c, [a, u, 0], [b, u, 0], [b, v, 0], [a, v, 0]); p.segi4(c, [b, u, 0], [a, u, 0], [a, v, 0], [b, v, 0])
  }
  return p.jadi()
}
function kantong(): BufferGeometry {
  const p = new Penyusun(), n = 10, m = 12, L = 3.2, cin = (k: number, r = 1) => { const R = (0.5 - 0.24 * k) * r; return Array.from({ length: m }, (_, i) => v3(k * L, Math.sin((i / m) * 6.2832) * R, -Math.cos((i / m) * 6.2832) * R)) }
  for (let i = 0; i < n; i++) { const w = i % 4 < 2 ? '#E4694F' : '#FFFFFF'; p.cincin([cin(i / n), cin((i + 1) / n)], w); p.cincin([cin(i / n, 0.97), cin((i + 1) / n, 0.97)], i % 4 < 2 ? '#B9503B' : '#D8E2E9', {}, true) }
  return p.jadi()
}
function burung(): BufferGeometry {
  const p = new Penyusun(), W = '#FFFFFF', G = '#6F8796'
  p.cincin([[-0.42, 0.02, 0.05], [-0.15, 0.09, 0], [0.12, 0.1, 0], [0.34, 0.06, 0.03], [0.46, 0.01, 0.03]].map(([x, r, y]) => Array.from({ length: 5 }, (_, i) => v3(x!, y! + Math.sin((i / 5) * 6.2832) * r!, -Math.cos((i / 5) * 6.2832) * r!))), W)
  const sayap = (s: number) => {
    const a = [0.2, 0.04, 0], b = [-0.16, 0.04, 0], c = [-0.12, 0.04, s * 0.5], d = [0.2, 0.04, s * 0.45], e = [-0.2, 0.04, s * 1.05]
    for (const [q, w] of [[[a, d, c, b], '#A9BBC7'], [[d, e, e, c], G]] as const) { const [i, j, k, l] = q; p.segi4(w, i, j, k, l); p.segi4(w, l, k, j, i) }
  }
  sayap(1); sayap(-1)
  p.segi4(W, [-0.38, 0.05, -0.02], [-0.38, 0.05, 0.02], [-0.62, 0.05, 0.12], [-0.62, 0.05, -0.12]); p.segi4(W, [-0.62, 0.05, -0.12], [-0.62, 0.05, 0.12], [-0.38, 0.05, 0.02], [-0.38, 0.05, -0.02])
  return p.jadi()
}
/** Pesawat kecil bersayap atas. Depan = +X, titik nol di tengah badan. */
function pesawatKecil(): { badan: BufferGeometry; baling: BufferGeometry } {
  const p = new Penyusun(), q = new Penyusun(); p.kasar = 0.3
  const cin = [[-4.4, 0.08, 0.45], [-3, 0.26, 0.3], [-1.2, 0.52, 0.1], [0.2, 0.68, 0.05], [1.4, 0.66, 0], [2.4, 0.52, -0.08], [2.9, 0.34, -0.1], [3.05, 0.1, -0.1]].map(([x, r, y]) => Array.from({ length: 14 }, (_, i) => v3(x!, y! + Math.sin((i / 14) * 6.2832) * r! * 1.08, -Math.cos((i / 14) * 6.2832) * r!)))
  p.cincin(cin, (i, j) => ((j >= 9 && j <= 12) || i < 1 ? '#2F8FCB' : '#FFFFFF'))
  p.sayat('#8FC0DE', [[-0.7, 0.35], [1.35, 0.3], [0.75, 0.88], [-0.5, 0.92]], 1.16, 0.08, 1, { kasar: 0.15 })
  p.bulat('#FFFFFF', -0.62, 0.86, 0.88, 1.04, -5.6, 5.6, 0.07, 1); for (const s of [-1, 1]) { p.bulat('#2F8FCB', -0.63, 0.87, 0.875, 1.045, s > 0 ? 4.3 : -5.62, s > 0 ? 5.62 : -4.3, 0.07, 1); p.batang('#FFFFFF', v3(0.3, -0.25, s * 0.55), v3(0.2, 0.9, s * 2.5), 0.05, 0.05, 6) }
  p.bulat('#FFFFFF', -4.5, -3.6, 0.46, 0.55, -1.9, 1.9, 0.04, 1); p.sayat('#2F8FCB', [[-4.6, 0.5], [-3.3, 0.5], [-4.1, 1.95], [-4.75, 1.95]], 0.12, 0.03, 1)
  for (const [x, s] of [[0.5, -1], [0.5, 1], [2.2, 0]] as const) { p.batang('#B4C0C6', v3(x, -0.4, s * 0.4), v3(x, -1.05, s * 1.05), 0.05, 0.05, 5); p.sayat('#2B3940', Array.from({ length: 12 }, (_, i) => [x + 0.27 * Math.cos((i / 12) * 6.2832), -1.1 + 0.27 * Math.sin((i / 12) * 6.2832)] as const), 0.18, 0.03, 1, {}, s * 1.1) }
  q.bulat('#5B6F7B', -0.03, 0.03, -1.15, 1.15, -0.09, 0.09, 0.02, 1); q.bulat('#FFCB52', -0.05, 0.22, -0.16, 0.16, -0.16, 0.16, 0.1, 1)
  return { badan: p.jadi(), baling: q.jadi() }
}

type Isi = { g: BufferGeometry; gerak: readonly number[]; poros: readonly number[] }
export const buatBendaMaket = rakit('maket.benda', (): BufferGeometry => {
  const isi: Isi[] = [], pasang = (g: BufferGeometry, gerak: readonly number[] = [0, 0, 0, 0], poros: readonly number[] = [0, 0, 0]) => { isi.push({ g, gerak, poros }) }
  const p = new Penyusun(), o = DUDUKAN.lebar, y = -TEBAL
  irisan(p)
  // dudukan: bibir atas, garis biru yang sedikit masuk, badan putih, dan kaki yang mundur
  pita(p, '#FFFFFF', [[-0.6, y], [o - 0.14, y], [o, y - 0.14], [o, y - 0.62]], BENDA.cat); pita(p, '#8CC8ED', [[o - 0.07, y - 0.62], [o - 0.07, y - 0.86]], BENDA.cat)
  pita(p, '#FBFCFD', [[o - 0.07, y - 0.86], [o, y - 0.86], [o, DUDUKAN.bawah + 0.42], [o - 0.12, DUDUKAN.bawah + 0.3]], BENDA.cat); pita(p, '#C3D0D8', [[o - 0.45, DUDUKAN.bawah + 0.3], [o - 0.45, DUDUKAN.bawah]], BENDA.cat)
  perabot(p)
  const lampu = (w: string, x: number, y: number, z: number, r: number, selang: number, fase: number, jenis: number = JENIS.lampu, c = 0) => { const q = new Penyusun(); q.bulat(w, x - r, x + r, y - r, y + r, z - r, z + r, r, 1); pasang(q.jadi(), [jenis, selang, fase, c], [x, y, z]) }
  for (const [i, [dx, dz, h, w, s]] of TIANG_BENDERA.entries()) {
    const x = PUTARAN.x + dx, z = PUTARAN.z + dz
    p.tabung('#EEF2F4', x, z, 0.2, 0.5, 0.2, 0.16, 12); p.tabung('#FFFFFF', x, z, 0.5, h, 0.07, 0.045, 8); p.bulat('#FFCB52', x - 0.1, x + 0.1, h, h + 0.2, z - 0.1, z + 0.1, 0.1, 2)
    pasang(bendera(w, s), [JENIS.bendera, i * 1.9, 0, 0], [x, h - 1.65, z])
  }
  { // kantong angin
    const { x, z, tinggi: h } = KANTONG_ANGIN
    p.tabung('#EEF2F4', x, z, 0.05, 0.3, 0.5, 0.45, 14, { tint: BENDA.beton }); for (let i = 0; i < 6; i++) p.tabung(i % 2 ? '#FFFFFF' : '#E4694F', x, z, 0.3 + (i * (h + 0.3)) / 6, 0.3 + ((i + 1) * (h + 0.3)) / 6, 0.1 - i * 0.006, 0.094 - i * 0.006, 10)
    pasang(kantong(), [JENIS.kantong, 0, 0, 0], [x, h, z]); lampu('#E4543C', x, h + 0.75, z, 0.14, 2.4, 0.3)
  }
  { // radar di puncak menara dan lampunya
    const b = denah.benda('menara'), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, y = b.h - 0.95, q = new Penyusun()
    q.dasar = new Matrix4().makeTranslation(x, y, z); q.tabung('#8FA1AD', 0, 0, -0.35, 0.1, 0.22, 0.16, 12); q.sayat('#FFFFFF', [[-1.7, -0.02], [1.7, -0.02], [1.45, 0.62], [-1.45, 0.62]], 0.1, 0.03, 1, {}, 0.32); q.kotak('#6EC6F0', -1.5, 1.5, 0.22, 0.34, 0.37, 0.385); q.kotak('#8FA1AD', -0.5, 0.5, 0.1, 0.2, -0.1, 0.3, { bawah: true })
    for (let i = -3; i <= 3; i++) q.kotak('#C3CED4', i * 0.42 - 0.02, i * 0.42 + 0.02, 0.02, 0.58, 0.25, 0.27)
    pasang(q.jadi(), [JENIS.putar, 1.15, 0, 0], [x, y, z]); lampu('#E4543C', x, b.h + 0.18, z, 0.24, 2.2, 0)
  }
  // lampu badan dan ujung sayap kedua pesawat yang parkir; ikut bergerak bersama pesawatnya
  denah.pesawat.z.forEach((z, g) => { const X = denah.pesawat.hidung, s = denah.pesawat.bentang / 2 - 0.2; lampu('#E4543C', X + 12.5, 5.98, z, 0.19, 1.6, g * 0.4, JENIS.lampuPesawat, g); lampu('#E4543C', X + 22.5, 4.6, z + s, 0.13, 1.6, g * 0.4 + 0.5, JENIS.lampuPesawat, g); lampu('#5CC58B', X + 22.5, 4.6, z - s, 0.13, 1.6, g * 0.4 + 0.5, JENIS.lampuPesawat, g) })
  KAWANAN.forEach((n, k) => { for (let i = 0; i < n; i++) pasang(burung(), [JENIS.burung, i, k, 0]) })
  const w = pesawatKecil(); pasang(w.badan, [JENIS.terbang, 0, 0, 0]); pasang(w.baling, [JENIS.baling, 0, 0, 0], [3.12, -0.1, 0])
  lampu('#E4543C', -4.45, 2.05, 0, 0.14, 1.3, 0, JENIS.lampuTerbang)
  pasang(p.jadi())
  for (const { g, gerak, poros } of isi) {
    const n = g.attributes.position!.count, a = new Float32Array(n * 4), b = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { a.set(gerak, i * 4); b.set(poros, i * 3) }
    g.setAttribute('aGerak', new BufferAttribute(a, 4)); g.setAttribute('aPoros', new BufferAttribute(b, 3))
  }
  const h = mergeGeometries(isi.map((x) => x.g))!; for (const x of isi) x.g.dispose()
  h.name = 'maket-benda'; h.computeBoundingSphere()
  return h
})

const KEPALA = /* glsl */ `
attribute vec4 aGerak; attribute vec3 aPoros;
uniform float uAngin; uniform mat4 uTerbang; uniform vec4 uParkir[ 2 ];
vec3 gP; mat3 gR; float gNyala;
mat3 putarY( float a ) { float c = cos( a ), s = sin( a ); return mat3( c, 0., -s, 0., 1., 0., s, 0., c ); }
// lintasan kawanan: dua putaran bertumpuk supaya tidak pernah persis berulang di layar
vec3 jalur( float k, float u ) {
  return k < .5 ? vec3( 2. + 30. * cos( u ) + 5. * sin( u * 2. ), 14.5 + 2. * sin( u * 1.7 ), -40. + 9. * sin( u ) + 4. * cos( u * 2. + 1. ) )
    : vec3( 22. + 17. * cos( u + 2. ) + 4. * cos( u * 2. ), 11.5 + 1.6 * sin( u * 1.3 ), 52. + 7. * sin( u + 2. ) );
}
void gerakkan() {
  gP = position; gR = mat3( 1. ); gNyala = -1.;
  int j = int( aGerak.x + .5 );
  if ( j == 0 ) return;
  float t = uAngin; vec3 q = position - aPoros;
  if ( j <= 2 ) {
    // angin dari barat: hembusan pelan, kain bergelombang makin besar ke ujung
    float hembus = .5 + .5 * sin( t * .43 + sin( t * .17 ) * 2. ), a = .49 + .16 * sin( t * .61 + aGerak.y ), s = position.x;
    gR = putarY( a ); q = position;
    if ( j == 1 ) {
      float k = s / 2.5, f = s * 2.6 - t * 4.6 + aGerak.y, kuat = ( .13 + .09 * hembus ) * k * ( 1. + .4 * k );
      q.z += kuat * sin( f ) + .05 * k * sin( f * 1.9 + position.y * 2. ); q.y -= ( .3 - .2 * hembus ) * k * k * 1.2; q.x *= .96;
      gR = gR * mat3( 1., 0., 0., 0., 1., 0., -2.6 * kuat * cos( f ), 0., 1. );
    } else { float k = s / 3.2; q.y -= ( .95 - .62 * hembus ) * k * k * 1.15; q.z += .12 * k * sin( s * 2.1 - t * 4.2 ); q.x -= ( .3 - .2 * hembus ) * k * k * .5; }
    gP = aPoros + putarY( a ) * q;
  } else if ( j == 3 ) { gR = putarY( t * aGerak.y ); gP = aPoros + gR * q; }
  else if ( j == 5 ) {
    float i = aGerak.y, k = aGerak.z, u = t * ( k < .5 ? .105 : -.12 ) + 1.1 + k, sisi = mod( i, 2. ) * 2. - 1., baris = floor( ( i + 1. ) * .5 );
    vec3 c = jalur( k, u ), maju = normalize( jalur( k, u + ( k < .5 ? .02 : -.02 ) ) - c ), kanan = normalize( cross( maju, vec3( 0., 1., 0. ) ) );
    // terbang dalam bentuk V yang longgar
    c += -maju * baris * ( 1.5 + .25 * sin( t * .5 + i ) ) + kanan * sisi * baris * ( 1.25 + .3 * sin( t * .37 + i * 2. ) ); c.y += .35 * sin( t * .8 + i * 1.7 );
    float kepak = smoothstep( -.35, .25, sin( t * .55 + i * .9 + k ) ), f = sin( t * 9.5 + i * 1.3 ), z = abs( position.z );
    vec3 b = position; b.y += z * ( kepak * ( .62 * f + .12 ) + ( 1. - kepak ) * .16 ) - .1 * kepak * f; b.z *= 1. - .18 * kepak * f * f;
    gR = mat3( maju, normalize( cross( kanan, maju ) ), kanan ); gP = c + gR * b * 1.25;
  } else if ( j == 6 ) { gR = mat3( uTerbang ); gP = ( uTerbang * vec4( position, 1. ) ).xyz; }
  else if ( j == 7 ) { float c = cos( t * 21. ), s = sin( t * 21. ); q = position; q.yz = mat2( c, s, -s, c ) * q.yz; gR = mat3( uTerbang ); gP = ( uTerbang * vec4( q + aPoros, 1. ) ).xyz; }
  else {
    float f = fract( t / aGerak.y + aGerak.z ); gNyala = smoothstep( 0., .05, f ) * ( 1. - smoothstep( .1, .34, f ) );
    q = aPoros + q * ( .6 + .85 * gNyala );
    if ( j == 8 ) {
      vec4 g = aGerak.w < .5 ? uParkir[ 0 ] : uParkir[ 1 ]; vec3 o = putarY( g.z ) * ( aPoros - vec3( ${denah.pesawat.hidung.toFixed(1)}, 0., aGerak.w < .5 ? ${denah.pesawat.z[0]!.toFixed(1)} : ${denah.pesawat.z[1]!.toFixed(1)} ) ) + vec3( g.x, 0., g.y );
      q = o + ( q - aPoros ) * g.w * step( abs( o.z ), ${(ALAS.z1 + 1).toFixed(1)} );
    }
    else if ( j == 9 ) { gR = mat3( uTerbang ); q = ( uTerbang * vec4( q, 1. ) ).xyz; }
    gP = q;
  }
}
`
export interface UniformMaket { uAngin: { value: number }; uTerbang: { value: Matrix4 }; /** tiap pesawat: x dan z hidung, putaran, ada */ uParkir: { value: Float32Array } }
/** Bahan benda luar yang sama, ditambah gerak di atas. */
export function bahanMaket(asal: Material, u: UniformMaket): Material {
  const m = asal.clone(), kunci = asal.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-maket`
  m.onBeforeCompile = (sh, r) => {
    asal.onBeforeCompile.call(asal, sh, r); Object.assign(sh.uniforms, u as unknown as Record<string, IUniform>)
    sh.vertexShader = (KEPALA + sh.vertexShader).replace('#include <beginnormal_vertex>', 'gerakkan(); vec3 objectNormal = gR * normal;').replace('#include <begin_vertex>', 'vec3 transformed = gP;')
      .replace('vJenis = aData.y;', 'vJenis = aData.y; if ( gNyala >= 0. ) vData.z = .25 + .75 * gNyala;')
  }
  return m
}
