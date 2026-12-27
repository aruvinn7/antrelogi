import { DASAR } from '../lingkungan'
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, FloatType, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, NearestFilter, PlaneGeometry, RGBAFormat,
  ShaderMaterial, Vector3, type Material, type MeshStandardMaterial,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { AsetLod3 } from '../aset'
import { tandai } from '../bahan'
import { buatBahanBayangan } from '../bayangan'
import { ARAH_SURYA } from '../cahaya'
import { buatJalan, TAPAK, Y_LANTAI2, type Titik } from '../denah'
import { bulatkan } from '../gerak-tiba'
import { KLIP } from '../posisi'
import { layarKecil } from '../mutu'
import { pinjamBahanLuar } from '../prosedural/bahan-luar'
import { mulus } from '../prosedural/kebisingan'
import { ALAS } from '../prosedural/terrain'
import { rakit } from '../rakit'
import { uFajar } from '../suasana'
import type { Bingkai, PembuatBagian } from '../tipe'
import { letakPesawat, type LetakPesawat } from '../prosedural/gerak-apron'
import { bahanMaket, buatBendaMaket, DUDUKAN, type UniformMaket } from './maket-benda'
import { letakOrang, orangLuar, type Keadaan } from './maket-orang'
import { KEPALA_ORANG, LETAK_ORANG, sisipkanOrang } from './orang'
import { buatCampuran } from './orangCampur'
import { DURASI, muatTeksturGerak, teksturGerakPengganti } from './orangPose'

/** Dunia kecil di atas meja: alas, awan, burung, bendera, pesawat kecil, dan orang di luar gedung. Semuanya fungsi murni b.angin. */

// ---------- pesawat kecil yang sesekali melintas
const Y_TERBANG = 16, LAJU_TERBANG = 13, ULANG_TERBANG = 80, MULA_TERBANG = 9
/** Datang dari barat menyusuri tepi depan, berbelok di timur, lalu pulang di belakang maket. Tidak pernah di atas terminal. */
export const JALUR_TERBANG = buatJalan('pesawat-kecil', 'T', 1, 0, bulatkan([[-240, 69], [122, 69], [122, -78], [-240, -78]], 38))
const A: Titik = { x: 0, z: 0, arah: 0 }, B: Titik = { x: 0, z: 0, arah: 0 }, C: Titik = { x: 0, z: 0, arah: 0 }
const mA = new Matrix4(), mB = new Matrix4(), vK = new Vector3()
/** Nilai balik: besar pesawat 0..1. */
export function letakTerbang(t: number, m: Matrix4): number {
  const J = JALUR_TERBANG, d = ((((t + MULA_TERBANG) % ULANG_TERBANG) + ULANG_TERBANG) % ULANG_TERBANG) * LAJU_TERBANG, k = mulus(0, 40, d) * (1 - mulus(J.panjang - 40, J.panjang, d))
  J.titik(d - 7, A); J.titik(d + 7, B); J.titik(d, C)
  const arah = Math.atan2(-(B.z - A.z), B.x - A.x); let belok = B.arah - A.arah; belok -= Math.round(belok / (2 * Math.PI)) * 2 * Math.PI
  m.makeRotationY(arah).multiply(mA.makeRotationX(-belok * 1.25 + 0.03 * Math.sin(t * 0.9))).multiply(mB.makeRotationZ(0.03 * Math.sin(t * 0.7))).scale(vK.set(k, k, k))
  m.setPosition((A.x + B.x + C.x) / 3, Y_TERBANG + 0.5 * Math.sin(t * 0.5), (A.z + B.z + C.z) / 3)
  return k
}

// ---------- awan
/** x mula, y, z, setengah panjang. */
export const AWAN = [[24, 23, -58, 8.5], [62, 26, -62, 7.5], [112, 24.5, -36, 6.2], [-20, 17, 106, 7]] as const
const X_AWAN = [-84, 122] as const, LAJU_AWAN = 0.75
/** Satu permukaan dari gabungan beberapa bola: tiap arah ditarik sampai kulit terluar, dasarnya diratakan. */
export const buatAwan = rakit('maket.awan', (): BufferGeometry => {
  const semua = AWAN.map((_, n) => {
    const bola = [[[0, 0.1, 0, 0.42], [-0.44, 0, 0.05, 0.3], [0.42, 0, -0.04, 0.33], [0.16, 0.24, 0.05, 0.3], [-0.72, -0.05, 0, 0.19], [0.75, -0.05, 0.04, 0.2], [-0.2, 0.18, -0.1, 0.3], [0.1, -0.02, 0.24, 0.27]], [[0.1, 0.12, 0, 0.4], [-0.36, 0.04, 0, 0.32], [0.5, -0.02, 0.06, 0.26], [-0.7, -0.05, 0.02, 0.2], [-0.1, 0.02, 0.25, 0.27], [0.78, -0.07, 0, 0.16]], [[-0.14, 0.12, 0, 0.42], [0.34, 0.06, 0.03, 0.34], [-0.58, -0.02, 0, 0.25], [0.68, -0.05, -0.02, 0.2], [0.05, 0, 0.26, 0.26]]][n % 3]!
    const g = bolaLonjong(), p = g.attributes.position!, d = new Vector3(), q = new Vector3()
    const jauh = (d: Vector3) => { let m = 0; for (const [x, y, z, r] of bola) { const b = d.x * x! + d.y * y! + d.z * z!, c = x! * x! + y! * y! + z! * z! - r! * r!, h = b * b - c; if (h > 0) m = Math.max(m, b + Math.sqrt(h)) } return m }
    for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); q.copy(d).multiplyScalar(Math.max(0.12, jauh(d))); if (q.y < -0.1) q.y = -0.1 + (q.y + 0.1) * 0.22; p.setXYZ(i, q.x, q.y, q.z) }
    g.computeVertexNormals(); g.setAttribute('aAwan', new BufferAttribute(new Float32Array(p.count).fill(n), 1)); return g
  })
  const h = mergeGeometries(semua)!; h.name = 'awan'; return h
})
/** Titik yang berhimpit disatukan supaya normalnya mulus; arahnya dirapatkan ke x tempat awannya panjang. */
function bolaLonjong(): BufferGeometry {
  const g = new IcosahedronGeometry(1, 7), p = g.attributes.position!, no = new Map<string, number>(), v: number[] = [], idx: number[] = []
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let j = no.get(k); if (j === undefined) { j = no.size; no.set(k, j); v.push(p.getX(i) * 1.9, p.getY(i), p.getZ(i)) } idx.push(j) }
  const h = new BufferGeometry(); h.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); h.setIndex(new BufferAttribute(new Uint16Array(idx), 1)); g.dispose(); return h
}

const N_AWAN = AWAN.length
function bahanAwan(uAwan: { value: number[] }, uTampak: { value: number[] }) {
  return new ShaderMaterial({
    name: 'awan', transparent: true, depthWrite: true, uniforms: { uAwan, uTampak, uS: { value: ARAH_SURYA.clone().normalize() }, uFajar },
    vertexShader: /* glsl */ `
attribute float aAwan; uniform vec4 uAwan[ ${N_AWAN} ]; uniform float uTampak[ ${N_AWAN} ]; varying vec3 vN; varying vec3 vV; varying float vA; varying float vT;
void main() { int i = int( aAwan + .5 ); vec4 a = uAwan[ i ]; vA = uTampak[ i ]; vT = position.y; vN = normal; vV = transpose( mat3( viewMatrix ) ) * vec3( 0., 0., 1. );
  gl_Position = vA < .004 ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( a.xyz + position * a.w, 1. ); }`,
    fragmentShader: /* glsl */ `
uniform vec3 uS; uniform float uFajar; varying vec3 vN; varying vec3 vV; varying float vA; varying float vT;
void main() { vec3 n = normalize( vN ); float terang = clamp( .62 + .3 * n.y + .22 * dot( n, uS ), 0., 1. );
  vec3 w = mix( vec3( .56, .71, .84 ), vec3( 1. ), smoothstep( .28, .86, terang ) * ( .86 + .14 * smoothstep( -.12, .3, vT ) ) );
  w *= mix( vec3( 1. ), mix( vec3( .15, .21, .38 ), vec3( .62, .40, .42 ), smoothstep( .55, .95, terang ) ), uFajar );
  gl_FragColor = vec4( w, vA * smoothstep( .02, .5, dot( n, vV ) ) );
  #include <colorspace_fragment>
}`,
  })
}
/** Bayangan awan dan pesawat kecil di tanah: bulatan lembut yang berhenti di tepi maket. Digeser sedikit ke kamera supaya bukit rendah tidak memotongnya. */
function bahanTeduh() {
  return new ShaderMaterial({
    name: 'teduh-awan', uniforms: { uFajar }, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: /* glsl */ `
attribute vec4 aLetak; attribute vec4 aRupa; varying vec2 vU; varying vec2 vD; varying vec2 vR;
void main() { vU = position.xy * 2.; vR = aRupa.zw; float c = cos( aRupa.y ), s = sin( aRupa.y ); vec2 q = vU * aLetak.zw; vD = aLetak.xy + vec2( c * q.x + s * q.y, -s * q.x + c * q.y );
  gl_Position = projectionMatrix * viewMatrix * vec4( vD.x, .12, vD.y, 1. ); gl_Position.z -= .0072 * gl_Position.w; }`,
    fragmentShader: /* glsl */ `
uniform float uFajar; varying vec2 vU; varying vec2 vD; varying vec2 vR;
void main() {
  float a; vec2 u = abs( vU );
  if ( vR.y < .5 ) { float d = min( length( vU * vec2( 1.05, 1.35 ) ), min( length( ( vU - vec2( .38, .12 ) ) * vec2( 1.7, 1.6 ) ), length( ( vU + vec2( .4, .1 ) ) * vec2( 1.8, 1.7 ) ) ) ); a = 1. - smoothstep( .3, 1., d ); }
  else { float sayap = max( u.y - .88, abs( vU.x - .03 ) - .13 ), badan = max( abs( vU.x + .1 ) - .6, u.y - .1 ), ekor = max( u.y - .3, abs( vU.x + .65 ) - .08 ); a = 1. - smoothstep( -.03, .09, min( sayap, min( badan, ekor ) ) ); }
  vec2 e = smoothstep( vec2( 0. ), vec2( .5 ), min( vD - vec2( ${ALAS.x0.toFixed(1)}, ${ALAS.z0.toFixed(1)} ), vec2( ${ALAS.x1.toFixed(1)}, ${ALAS.z1.toFixed(1)} ) - vD ) );
  gl_FragColor = vec4( .16, .3, .4, a * e.x * e.y * vR.x * ( 1. - uFajar ) );
}`,
  })
}
/** Bayangan maket di meja: gelap di dekat kaki, memudar jauh, dan sedikit condong menjauhi matahari. */
function bayanganMeja(): Mesh {
  const L = 34, x = (ALAS.x0 + ALAS.x1) / 2, z = (ALAS.z0 + ALAS.z1) / 2, hx = (ALAS.x1 - ALAS.x0) / 2 + DUDUKAN.lebar, hz = (ALAS.z1 - ALAS.z0) / 2 + DUDUKAN.lebar, g = new PlaneGeometry(2 * (hx + L), 2 * (hz + L)).rotateX(-Math.PI / 2)
  const m = new Mesh(g, new ShaderMaterial({
    name: 'bayangan-meja', uniforms: { uFajar }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: /* glsl */ `
uniform float uFajar; varying vec2 vP;
float kotak( vec2 p ) { vec2 q = abs( p ) - vec2( ${(hx - DUDUKAN.bulat).toFixed(2)}, ${(hz - DUDUKAN.bulat).toFixed(2)} ); return length( max( q, 0. ) ) + min( max( q.x, q.y ), 0. ) - ${DUDUKAN.bulat.toFixed(2)}; }
void main() { float d = max( kotak( vP ), 0. ), e = max( kotak( vP + vec2( -3.8, 4.1 ) ), 0. );
  float a = .2 * exp( - d / 1. ) + .08 * exp( - e * e / 50. ) + .085 * exp( - e / 7.5 );
  gl_FragColor = vec4( mix( vec3( .2, .33, .43 ), vec3( .008, .016, .04 ), uFajar ), a * ( 1. + 1.6 * uFajar ) * ( 1. - smoothstep( ${(L * 0.55).toFixed(1)}, ${L.toFixed(1)}, d ) ) ); }`,
  }))
  m.position.set(x, DUDUKAN.bawah, z); m.updateMatrix(); m.matrixAutoUpdate = false; m.name = 'bayangan-meja'; m.renderOrder = -2
  return m
}

// ---------- orang luar: satu geometri untuk semua orang, keadaannya dari tekstur kecil
const ATRIBUT = 'attribute vec4 aAkar; attribute vec4 aGerak; attribute vec4 aWarna; attribute vec3 aCampur;'
const KEPALA_LUAR = 'attribute float aNomor; uniform highp sampler2D uIsi; vec4 aAkar; vec4 aGerak; vec4 aWarna; vec3 aCampur;\nvoid bacaIsi() { int i = int( aNomor + .5 ); aAkar = texelFetch( uIsi, ivec2( 0, i ), 0 ); aGerak = texelFetch( uIsi, ivec2( 1, i ), 0 ); aWarna = texelFetch( uIsi, ivec2( 2, i ), 0 ); aCampur = texelFetch( uIsi, ivec2( 3, i ), 0 ).xyz; }'
const WARNA_TAS = ['#2B5D8A', '#2F8FCB', '#8CC8ED', '#D8E2E9'].map((c) => new Color(c)), PAKAI = ['position', 'normal', 'color', 'aData', 'aBahan', 'aTulang', 'aBobot', 'aNomor']
type Lod = 1 | 2 | 3

export const buatMaket: PembuatBagian = (alat) => {
  const akar = new Group(); akar.name = 'maket'
  const luar = pinjamBahanLuar(alat), milik = new Set<BufferGeometry>(), bahan: Material[] = []
  let mutu = alat.mutu, hidup = true
  const hp = layarKecil()

  const uTerbang = new Matrix4().makeScale(0, 0, 0), u: UniformMaket = { uAngin: { value: 0 }, uTerbang: { value: uTerbang }, uParkir: { value: new Float32Array(8) } }
  const mBenda = bahanMaket(luar.benda, u), benda = new Mesh(buatBendaMaket(), mBenda); benda.name = 'maket-benda'; benda.frustumCulled = false; benda.matrixAutoUpdate = false; akar.add(benda); milik.add(benda.geometry); bahan.push(mBenda)
  const meja = bayanganMeja(); akar.add(meja); milik.add(meja.geometry); bahan.push(meja.material as Material)

  const uAwan = { value: new Array<number>(N_AWAN * 4).fill(0) }, uTampak = { value: new Array<number>(N_AWAN).fill(0) }
  // di atas kaca atap (renderOrder sampai 5), karena awan selalu yang paling tinggi
  const mAwan = bahanAwan(uAwan, uTampak), awan = new Mesh(buatAwan(), mAwan); awan.name = 'awan'; awan.frustumCulled = false; awan.renderOrder = 20; akar.add(awan); milik.add(awan.geometry); bahan.push(mAwan)
  const bidang = new PlaneGeometry(1, 1), gTeduh = new InstancedBufferGeometry(), N_TEDUH = N_AWAN + 1, aLetak = new InstancedBufferAttribute(new Float32Array(N_TEDUH * 4), 4), aRupa = new InstancedBufferAttribute(new Float32Array(N_TEDUH * 4), 4)
  gTeduh.index = bidang.index; gTeduh.setAttribute('position', bidang.getAttribute('position')); gTeduh.setAttribute('aLetak', aLetak); gTeduh.setAttribute('aRupa', aRupa); gTeduh.instanceCount = N_TEDUH
  const mTeduh = bahanTeduh(), teduh = new Mesh(gTeduh, mTeduh); teduh.name = 'teduh-awan'; teduh.frustumCulled = false; teduh.renderOrder = 2; akar.add(teduh); milik.add(gTeduh); milik.add(bidang); bahan.push(mTeduh)

  // orang
  const daftar = orangLuar(), n = daftar.length, isi = new Float32Array(n * 16), tIsi = new DataTexture(isi, 4, n, RGBAFormat, FloatType); tIsi.minFilter = tIsi.magFilter = NearestFilter
  const pengganti = teksturGerakPengganti(), uGerak = { value: pengganti as DataTexture }, uIsi = { value: tIsi }, campuran = buatCampuran(n), K: Keadaan = { x: 0, z: 0, arah: 0, klip: 0, fase: 0, langkah: 0 }
  const mOrang = alat.bahan.ambil('koper').clone() as MeshStandardMaterial; sisipkanOrang(mOrang, { uGerak, uLarut: { value: 1 } }); bahan.push(mOrang)
  { const dasar = mOrang.onBeforeCompile, kunci = mOrang.customProgramCacheKey(); mOrang.customProgramCacheKey = () => `${kunci}-luar`; mOrang.onBeforeCompile = (sh, r) => { dasar.call(mOrang, sh, r); sh.uniforms.uIsi = uIsi; sh.vertexShader = sh.vertexShader.replace(ATRIBUT, `${KEPALA_LUAR}\n`).replace('void main() {', 'void main() {\nbacaIsi();') } }
  const mBayang = buatBahanBayangan({ kaki: '#7F8F9A', ujung: '#A9B7C0', sisipan: { kunci: 'orang-luar', kepala: KEPALA_ORANG.replace(ATRIBUT, KEPALA_LUAR), badan: `bacaIsi(); mat3x4 giM = giPose(); vec3 transformed = ${LETAK_ORANG};`, lantai: 'aAkar.y', uniform: { uGerak, uIsi } } }); bahan.push(mBayang)
  const kosong = new BufferGeometry(); for (const a of ['position', 'normal']) kosong.setAttribute(a, new BufferAttribute(new Float32Array(9), 3)); milik.add(kosong)
  const orang = new Mesh(kosong, mOrang), bayang = new Mesh(kosong, mBayang); orang.name = 'orang-luar'; bayang.name = 'bayangan-orang-luar'; bayang.renderOrder = 1
  for (const m of [orang, bayang]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; akar.add(m) }
  const geo: Partial<Record<Lod, { g: BufferGeometry; awal: number[] }>> = {}, aset = alat.aset as AsetLod3
  /** Semua orang dan bawaannya pada satu tingkat rincian menjadi satu geometri; awal[i] = indeks pertama orang ke-i. */
  const susun = async (l: Lod) => {
    const ambil = new Map<string, BufferGeometry | null>()
    await Promise.all([...new Set([...daftar.map((o) => o.tubuh), 'koper-kabin', 'koper-gagang', 'ransel'])].map(async (t) => { ambil.set(t, await aset.geometri(t === 'koper-gagang' ? 'koper-kabin' : t, t, l)) }))
    if (!hidup) return
    const potong: BufferGeometry[] = [], awal: number[] = []; let jumlah = 0
    const tambah = (g: BufferGeometry, i: number) => { const c = g.attributes.position!.count; g.setAttribute('aNomor', new BufferAttribute(new Float32Array(c).fill(i), 1)); for (const a of Object.keys(g.attributes)) if (!PAKAI.includes(a)) g.deleteAttribute(a); potong.push(g); jumlah += g.index!.count }
    const tas = (nama: string, i: number, tulang: number, geser: readonly [number, number, number], putar = 0) => {
      const a = ambil.get(nama); if (!a) return
      const h = tandai(a.clone(), nama === 'ransel' ? 'ransel' : 'koper'), c = h.attributes.position!.count, w = WARNA_TAS[i % WARNA_TAS.length]!, col = h.attributes.color!, d = h.attributes.aData!
      if (putar) h.rotateY(putar); h.translate(...geser)
      h.setAttribute('aTulang', new BufferAttribute(new Uint8Array(c * 2).fill(tulang), 2)); h.setAttribute('aBobot', new BufferAttribute(new Uint8Array(c * 2).map((_, q) => (q % 2 ? 0 : 255)), 2, true))
      // warna instance di sini milik baju, jadi warna tas ditulis langsung ke verteks
      for (let q = 0; q < c; q++) if (d.getY(q) > 0.5) { col.setXYZ(q, col.getX(q) * w.r, col.getY(q) * w.g, col.getZ(q) * w.b); d.setY(q, 0) }
      tambah(h, i)
    }
    daftar.forEach((o, i) => {
      awal.push(jumlah); const g = ambil.get(o.tubuh); if (g) tambah(tandai(g.clone(), 'orang', o.tubuh), i)
      if (o.bawa === 'ransel') tas('ransel', i, 17, [-0.215, 0.98, 0]); else if (o.bawa === 'koper') { tas('koper-kabin', i, 11, [0, 0, 0]); tas('koper-gagang', i, 16, [0, 0, 0], Math.PI) }
    }); awal.push(jumlah)
    const g = potong.length ? mergeGeometries(potong) : null; for (const x of potong) x.dispose()
    if (!g) return
    g.name = `orang-luar_LOD${l}`; milik.add(g); geo[l] = { g, awal }; alat.hamparan.dispatchEvent(ACARA)
  }
  const ACARA = new Event('gambar')
  void susun(3).then(() => susun(2)).then(() => (alat.mutu === 'rendah' ? undefined : susun(1))).catch((e: unknown) => console.error('orang luar', e))
  void muatTeksturGerak(`${DASAR}model/orang-gerak.bin`).then((t) => { if (!t) return; if (!hidup) { t.dispose(); return } uGerak.value = t; alat.hamparan.dispatchEvent(ACARA) })
  const warna = daftar.map((o) => new Color(o.baju)), pv = new Matrix4()
  let terakhir = 0, pertama = true
  const perbaruiOrang = (b: Bingkai) => {
    const kini = performance.now(), dt = Math.min(0.05, (kini - terakhir) / 1000), langsung = pertama || kini - terakhir > 500 || b.kurangiGerak; terakhir = kini; pertama = false
    const e = pv.multiplyMatrices(b.kamera.projectionMatrix, b.kamera.matrixWorldInverse).elements, mx = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[0]!), my = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[5]!)
    let a = n, z = -1
    for (let i = 0; i < n; i++) {
      const o = daftar[i]!; letakOrang(o, i, b.angin, K, DURASI)
      const koper = o.bawa === 'koper', klip = koper && K.klip === KLIP.jalan ? KLIP.jalanKoper : K.klip, h = campuran.hitung(i, klip, K.fase, K.langkah, o.skala, dt, langsung), q = i * 16, w = warna[i]!
      if (Math.abs(e[0]! * K.x + e[4]! * o.y + e[8]! * K.z + e[12]!) < mx && Math.abs(e[1]! * K.x + e[5]! * o.y + e[9]! * K.z + e[13]!) < my) { a = Math.min(a, i); z = i }
      isi[q] = K.x; isi[q + 1] = o.y; isi[q + 2] = K.z; isi[q + 3] = K.arah; isi[q + 4] = h.a; isi[q + 5] = h.b; isi[q + 6] = h.c; isi[q + 7] = o.skala; isi[q + 8] = w.r; isi[q + 9] = w.g; isi[q + 10] = w.b; isi[q + 11] = 1; isi[q + 12] = h.wb; isi[q + 13] = h.wc; isi[q + 14] = koper ? 1 : 0
    }
    tIsi.needsUpdate = true
    const badan = geo[mutu === 'rendah' || (hp && b.ppm < 9) ? 3 : b.lod === 2 ? 2 : 1] ?? geo[2] ?? geo[3], gelap = geo[b.lod === 0 ? 2 : 3] ?? geo[3]
    for (const [m, s] of [[orang, badan], [bayang, gelap]] as const) { m.visible = !!s && z >= 0; if (s && z >= 0) { m.geometry = s.g; s.g.setDrawRange(s.awal[a]!, s.awal[z + 1]! - s.awal[a]!) } }
    if (campuran.berpindah()) alat.hamparan.dispatchEvent(ACARA)
  }
  const P: LetakPesawat = { x: 0, z: 0, arah: 0, parkir: true, ada: true }, pandang = new Vector3(), S = ARAH_SURYA
  /** Jarak di layar (meter) dari terminal ke titik ini menurut arah pandang, diukur dari lantai 2 sampai puncak atap. */
  const dariTerminal = (x: number, y: number, z: number) => {
    let d = Infinity
    for (const Y of [0, Y_LANTAI2, 14]) { const k = (y - Y) / Math.max(0.12, -pandang.y), px = x + pandang.x * k, pz = z + pandang.z * k; d = Math.min(d, Math.hypot(Math.max(-TAPAK.x - 3 - px, 0, px - TAPAK.x - 6), Math.max(-TAPAK.z - pz, 0, pz - TAPAK.z))) }
    return d
  }
  const perbaruiAwan = (b: Bingkai) => {
    // awan hanya untuk pandangan luas, dan menyingkir bila jatuh di depan terminal dari arah kamera saat ini
    const dekat = 1 - mulus(17, 26, b.ppm / alat.renderer.getPixelRatio()), L = aLetak.array, R = aRupa.array, t = b.angin; pandang.set(0, 0, -1).transformDirection(b.kamera.matrixWorld)
    let ada = false
    AWAN.forEach(([x0, y, z, r], i) => {
      const x = X_AWAN[0] + ((x0 - X_AWAN[0] + t * LAJU_AWAN * (1 + i * 0.07)) % (X_AWAN[1] - X_AWAN[0])), yy = y + 0.4 * Math.sin(t * 0.21 + i * 2), ujung = mulus(X_AWAN[0], X_AWAN[0] + 16, x) * (1 - mulus(X_AWAN[1] - 16, X_AWAN[1], x))
      const jelas = dekat * ujung * mulus(r + 1, r + 9, dariTerminal(x, yy, z)), k = i * 4; if (jelas > 0.004) ada = true
      uAwan.value[k] = x; uAwan.value[k + 1] = yy; uAwan.value[k + 2] = z; uAwan.value[k + 3] = r * (0.75 + 0.25 * ujung); uTampak.value[i] = jelas * 0.96
      L[k] = x - S.x * yy; L[k + 1] = z - S.z * yy; L[k + 2] = r * 1.25; L[k + 3] = r * 0.8; R[k + 2] = 0.2 * ujung * (0.35 + 0.65 * dekat)
    })
    awan.visible = ada
    const besar = letakTerbang(t, uTerbang), m = uTerbang.elements, i = N_AWAN * 4
    L[i] = m[12]! - S.x * m[13]!; L[i + 1] = m[14]! - S.z * m[13]!; L[i + 2] = L[i + 3] = 6.2; R[i + 1] = Math.atan2(-m[2]!, m[0]!); R[i + 2] = besar * 0.3; R[i + 3] = 1
    aLetak.needsUpdate = aRupa.needsUpdate = true
  }
  return {
    akar,
    mutu(m) { mutu = m },
    perbarui(b) {
      u.uAngin.value = b.angin
      for (let g = 0; g < 2; g++) { letakPesawat(g, b.t, P); const v = u.uParkir.value, i = g * 4; v[i] = P.x; v[i + 1] = P.z; v[i + 2] = P.arah; v[i + 3] = P.ada ? 1 : 0 }
      perbaruiAwan(b); perbaruiOrang(b)
    },
    buang() { hidup = false; for (const g of milik) g.dispose(); for (const m of bahan) m.dispose(); tIsi.dispose(); if (uGerak.value !== pengganti) uGerak.value.dispose(); pengganti.dispose(); luar.lepas(); akar.clear() },
  }
}
