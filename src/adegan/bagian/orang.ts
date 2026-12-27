import { DASAR } from '../lingkungan'
import {
  BackSide, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, OctahedronGeometry, type DataTexture, type Material, type MeshStandardMaterial, type WebGLProgramParametersWithUniforms,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Rekaman } from '../../mesin/tipe'
import type { AsetLod3 } from '../aset'
import { tandai } from '../bahan'
import { cacah, pembaca } from '../baca'
import { buatBahanBayangan } from '../bayangan'
import { buatBahanPantulan, tampakPantulan } from '../pantulan'
import { layarKecil } from '../mutu'
import { denah, URUTAN_JALUR, URUTAN_LOKET, Y_LANTAI2 } from '../denah'
import { isiOrangTiba, isiPetugasTiba, MAKS_ID_TIBA, ORANG_TIBA, warnaKoperTiba } from '../gerak-tiba'
import { buatPosisi, isiPosisi, KLIP, MAKS_ORANG, siapkanPosisi, type PosisiOrang } from '../posisi'
import type { Bingkai, PembuatBagian } from '../tipe'
import { buatCampuran, type Hasil } from './orangCampur'
import { BINGKAI, DURASI, muatTeksturGerak, teksturGerakPengganti, tubuhPengganti } from './orangPose'

/** Orang, petugas, dan bawaannya: satu tekstur gerak, satu gambar per tubuh per LOD. Posisi seluruhnya dari posisi.ts. */

const TUBUH = ['orang-pendek', 'orang-panjang', 'orang-hijab', 'orang-topi'] as const
const LAMA_LOD = 0.25, SIKLUS_MAKS = 2.2
/** Mutu rendah dan HP memakai LOD3 di bawah ppm ini (orang setinggi 15 piksel); naik lagi ke LOD2 di atas PPM_LOD3_NAIK. */
const PPM_LOD3 = 9, PPM_LOD3_NAIK = 10.5
/** Bentuk terinci orang baru dipakai bila tingginya di layar sekitar 200 piksel; histeresis supaya tidak berkedip. */
const PPM_LOD0_NAIK = 125, PPM_LOD0 = 115
/** ... dan hanya bila yang tampak sedikit, supaya kerumunan tidak melewati anggaran segitiga. */
const RAMAI_LOD0_NAIK = 30, RAMAI_LOD0 = 40
const MAKS_PETUGAS_TIBA = 40
const MENIT_KUNING = 10, MENIT_KORAL = 20

const KEPALA = /* glsl */ `
attribute vec4 aAkar; attribute vec4 aGerak; attribute vec4 aWarna; attribute vec3 aCampur; attribute vec2 aTulang; attribute vec2 aBobot;
uniform highp sampler2D uGerak;
// Satu putaran, bukan fungsi bertingkat: penyusun shader menyalin tiap fungsi ke tempat pemanggilnya, dan 108 pembacaan tekstur yang tersalin
// membuat satu program butuh 0,7 sampai 1,2 detik untuk disusun. Batas putarannya dari atribut, supaya tidak diurai kembali menjadi salinan.
// Bit putaran: 1 = tulang pegangan, 2 = tulang kedua, 4 dan 8 = klip kedua dan ketiga.
mat3x4 giPose() {
  mat3x4 m = mat3x4( 0. );
  vec3 klip = vec3( 1. - aCampur.x - aCampur.y, aCampur.xy );
  int akhir = abs( aCampur.y ) > .001 ? 12 : abs( aCampur.x ) > .001 ? 8 : 4;
  bool dua = aBobot.y > .01;
  for ( int i = 0; i < akhir; i ++ ) {
    bool kedua = ( i & 2 ) != 0, pegang = ( i & 1 ) != 0; int n = i >> 2;
    if ( kedua && ! dua ) continue;
    int b = int( ( kedua ? aTulang.y : aTulang.x ) + .5 );
    // aCampur.z = kuat memegang gagang koper: lengan 4 dan 6 beralih ke tulang 14 dan 15
    float z = b == 4 || b == 6 ? aCampur.z : 0.;
    float w = ( n == 0 ? klip.x : n == 1 ? klip.y : klip.z ) * ( dua ? ( kedua ? aBobot.y : aBobot.x ) : 1. ) * ( pegang ? z : 1. - z );
    if ( abs( w ) < .0005 ) continue;
    if ( pegang ) b = b == 4 ? 14 : 15;
    float baris = n == 0 ? aGerak.x : n == 1 ? aGerak.y : aGerak.z, k = floor( baris / ${BINGKAI}. ) * ${BINGKAI}., f = baris - k, u = fract( f );
    ivec2 p = ivec2( b * 3, int( k + floor( f ) ) ), q = ivec2( b * 3, int( k + mod( floor( f ) + 1., ${BINGKAI}. ) ) ), x1 = ivec2( 1, 0 ), x2 = ivec2( 2, 0 );
    m += mat3x4( mix( texelFetch( uGerak, p, 0 ), texelFetch( uGerak, q, 0 ), u ), mix( texelFetch( uGerak, p + x1, 0 ), texelFetch( uGerak, q + x1, 0 ), u ), mix( texelFetch( uGerak, p + x2, 0 ), texelFetch( uGerak, q + x2, 0 ), u ) ) * w;
  }
  return m;
}
// Tiap orang punya angka acaknya sendiri dari tingginya (aGerak.w), jadi tidak perlu atribut baru
float giAcak( float k ) { return fract( sin( aGerak.w * 9173.7 + k * 78.233 ) * 43758.5453 ); }
/** Ada yang kurus dan ada yang gempal; koper dan ransel (tulang 11, 16, 17) tidak ikut melebar. */
vec3 giLebar() { return aTulang.x > 15.5 || abs( aTulang.x - 11. ) < .5 ? vec3( 1. ) : vec3( .93 + .2 * giAcak( 1. ) * giAcak( 1. ), 1., .95 + .12 * giAcak( 1. ) ); }
vec3 giPutar( vec3 p ) { float c = cos( aAkar.w ), s = sin( aAkar.w ); return vec3( c * p.x + s * p.z, p.y, c * p.z - s * p.x ); }
`
// v * M dengan M 3 kolom × 4 baris = perkalian matriks 3x4 dengan titik
const LETAK = 'giPutar( ( vec4( position * giLebar(), 1. ) * giM ) * aGerak.w ) + aAkar.xyz'

/** Kulit, rambut, hijab, celana, dan topi berbeda tiap orang; kodenya di aData.y (TUBUH_BEDA di bahan.ts). Tanpa kuning dan merah: itu warna lama menunggu. */
const lin = (h: string) => { const c = new Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )` }
const pilih = (n: string, warna: readonly string[]) => warna.map((h, i) => (i < warna.length - 1 ? `${n} < ${((i + 1) / warna.length).toFixed(3)} ? ${lin(h)} : ` : lin(h))).join('')
const WARNA_ORANG = /* glsl */ `
vec3 giWarna( vec3 asal, float k ) {
  if ( k < .05 ) return asal;
  if ( k > .5 ) return asal * aWarna.rgb;
  float a = giAcak( 2. ), b = giAcak( 3. );
  if ( k < .15 ) return mix( mix( ${lin('#EBC3A0')}, ${lin('#C98F66')}, smoothstep( 0., .7, a ) ), ${lin('#8A5A3C')}, smoothstep( .72, 1., a ) );
  if ( k < .25 ) return ${pilih('b', ['#262B30', '#33291F', '#262B30', '#4A3425', '#2B2522', '#6B4A30', '#1F2428', '#A3A6A6'])};
  if ( k < .35 ) return ${pilih('b', ['#F1EEE8', '#2B3940', '#E3B9BD', '#8FB6D6', '#D9CBB6', '#54708C', '#B9A3C4', '#7F9C93'])};
  if ( k < .43 ) return ${pilih('b', ['#24405E', '#3A4149', '#B9A98F', '#5B83A8', '#23282D', '#7D8489', '#33506F', '#8C7B66'])};
  return ${pilih('b', ['#6EC6F0', '#2B5D8A', '#F4F7F9', '#7F9C93', '#3A4149'])};
}`
function sisipkan(m: MeshStandardMaterial, uniform: { uGerak: { value: DataTexture }; uLarut: { value: number } }): void {
  const dasar = m.onBeforeCompile.bind(m), kunci = m.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-orang`
  m.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms, r) => {
    dasar(sh, r)
    Object.assign(sh.uniforms, uniform)
    sh.vertexShader = `varying float vLarut; varying vec2 vCorak;\n${KEPALA}\n${WARNA_ORANG}\n${sh.vertexShader}`
      .replace('#include <beginnormal_vertex>', 'vColor.rgb = giWarna( color.rgb, aData.y ); vLarut = aWarna.a; vCorak = vec2( aData.y > .5 && abs( aTulang.x - 11. ) > .5 && aTulang.x < 15.5 ? 1. : 0., giAcak( 5. ) );\nmat3x4 giM = giPose(); vec3 objectNormal = giPutar( vec4( normal, 0. ) * giM );')
      .replace('#include <begin_vertex>', `vec3 transformed = ${LETAK};`)
    // Larut memakai pola derau layar. uLarut > 0: LOD baru muncul; < 0: LOD lama hilang, dengan piksel yang saling melengkapi.
    sh.fragmentShader = `varying float vLarut; varying vec2 vCorak; uniform float uLarut;\n${sh.fragmentShader}`
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float giD = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( .06711056, .00583715 ) ) ) );
if ( giD >= vLarut || ( uLarut >= 0. ? giD >= uLarut : giD < 1. + uLarut ) ) discard;`)
      // Tepi gelap: orang kuning tetap terbaca di lantai putih (desain-3d.md 1.3)
      .replace('#include <roughnessmap_fragment>', `if ( vCorak.x > .99 ) {
  // Jahitan baju: ritsleting atau kancing, keliman, manset, dan pada sebagian orang garis-garis. Hanya terang-gelapnya, supaya warna lama menunggu tetap murni.
  float w = fwidth( vObjek.y ) + fwidth( vObjek.z ), dekat = clamp( 1.6 - w * 45., 0., 1. ), g = 1.;
  if ( vObjek.x > .03 && abs( vObjek.z ) < .16 ) g -= .4 * ( 1. - smoothstep( .004, .004 + w, abs( vObjek.z ) ) );
  g -= .22 * ( 1. - smoothstep( .012, .012 + w, abs( vObjek.y - .81 ) ) ) + .25 * smoothstep( 1.45, 1.47, vObjek.y ) * step( abs( vObjek.z ), .12 );
  if ( vCorak.y < .22 ) g -= .2 * step( .5, fract( vObjek.y * 13. ) ) * step( abs( vObjek.z ), .3 );
  else if ( vCorak.y < .4 ) g -= .24 * smoothstep( 1.27, 1.275, vObjek.y );
  else if ( vCorak.y < .5 ) g += .5 * step( abs( vObjek.y - 1.22 ), .035 ) - .18;
  diffuseColor.rgb *= mix( 1., g, dekat );
}
diffuseColor.rgb *= mix( .28, 1., smoothstep( .12, .62, clamp( normalize( vNormal ).z, 0., 1. ) ) );
#include <roughnessmap_fragment>`)
  }
}

/** Dipakai juga oleh orang di luar gedung (maket.ts). */
export { KEPALA as KEPALA_ORANG, LETAK as LETAK_ORANG, sisipkan as sisipkanOrang }

interface Kawanan { n: number; pantul: Mesh<InstancedBufferGeometry, Material>; akar: Float32Array; gerak: Float32Array; warna: Float32Array; campur: Float32Array; atribut: InstancedBufferAttribute[]; rentang: { start: number; count: number }[]; mesh: Mesh<InstancedBufferGeometry, Material>[]; /** [dari dekat (LOD2), biasa (LOD3)] */ bayangan: Mesh<InstancedBufferGeometry, Material>[]; asal: (BufferGeometry | null)[] }

/** Isian per orang: aAkar, aGerak, aWarna, aCampur. */
const UKURAN = [4, 4, 4, 3] as const

/**
 * Isi uLarut tingkat l saat berganti LOD: yang baru digambar pada derau < maju, yang lama (nilai negatif) pada derau >= 1 + nilai = maju,
 * jadi tiap piksel selalu terisi tepat satu tingkat.
 */
export const larutLod = (l: number, kini: number, maju: number): number => (l === kini ? (maju >= 1 ? 1 : maju) : maju - 1)

/**
 * Membuang geometri yang atributnya dipakai bersama. dispose() ikut menghapus penyangga GPU semua atributnya, padahal tingkat LOD lain masih menunjuk
 * ke sana dan sejak itu menggambar isi lama; jadi atributnya dilepas dulu.
 */
export function lepasGeometri(g: BufferGeometry): void { g.index = null; for (const n of Object.keys(g.attributes)) g.deleteAttribute(n); g.dispose() }

/** Kuat langkah dari posisi.ts; yang bergerak tanpa mengisinya dianggap melangkah penuh. */
const kuatLangkah = (o: PosisiOrang, k: number) => o.langkah[k]! || (o.cepat[k]! > 0.4 ? 1 : 0)
const acak = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }

export const buatOrang: PembuatBagian = (alat) => {
  const akar = new Group()
  akar.name = 'orang'
  const hp = layarKecil()
  const pengganti = teksturGerakPengganti(), uGerak = { value: pengganti }, uLarut = [0, 1, 2, 3].map(() => ({ value: 1 }))
  let hidup = true, gerakAsli: DataTexture | null = null
  const bahan = uLarut.map((u) => { const m = alat.bahan.ambil('koper').clone() as MeshStandardMaterial; sisipkan(m, { uGerak, uLarut: u }); return m })
  const bahanBayangan = buatBahanBayangan({ sisipan: { kunci: 'orang', kepala: KEPALA, badan: `mat3x4 giM = giPose(); vec3 transformed = aWarna.a < .5 ? aAkar.xyz : ${LETAK};`, lantai: 'aAkar.y', uniform: { uGerak } } })
  const bahanPantul = buatBahanPantulan({ kuat: 0.34, tinggi: 1.15, sisipan: { kepala: `${KEPALA}\nattribute vec4 aData;${WARNA_ORANG}`, badan: `mat3x4 giM = giPose(); titik = ${LETAK}; warna = giWarna( color.rgb, aData.y ); ada = aWarna.a * step( 3., aAkar.y ); lantai = aAkar.y;`, uniform: { uGerak } } }); bahanPantul.vertexColors = true
  const milikSendiri: BufferGeometry[] = []

  const kawanan: Kawanan[] = []
  const pasangGeometri = (w: Kawanan, lod: number, g: BufferGeometry) => {
    w.asal[lod] = g
    for (const m of lod >= 2 ? [w.mesh[lod]!, w.bayangan[lod - 2]!, ...(lod === 2 ? [w.pantul] : [])] : [w.mesh[lod]!]) {
      lepasGeometri(m.geometry)
      const baru = new InstancedBufferGeometry()
      baru.index = g.index
      for (const a of ['position', 'normal', 'color', 'aData', 'aBahan', 'aTulang', 'aBobot']) { const x = g.getAttribute(a); if (x) baru.setAttribute(a, x) }
      baru.setAttribute('aAkar', w.atribut[0]!); baru.setAttribute('aGerak', w.atribut[1]!); baru.setAttribute('aWarna', w.atribut[2]!); baru.setAttribute('aCampur', w.atribut[3]!)
      baru.instanceCount = w.n
      m.geometry = baru
    }
  }
  const tambahKawanan = (nama: string, maks: number): Kawanan => {
    const larik = UKURAN.map((u) => new Float32Array(maks * u)), atribut = larik.map((l, a) => new InstancedBufferAttribute(l, UKURAN[a]!).setUsage(DynamicDrawUsage) as InstancedBufferAttribute)
    const buat = (m: Material, n: string) => { const kosong = new InstancedBufferGeometry(); kosong.setAttribute('normal', new BufferAttribute(new Float32Array(3), 3)) /* three menyusun program lain untuk geometri tanpa normal */; const x = new Mesh(kosong, m); x.name = n; x.frustumCulled = false; x.visible = false; x.matrixAutoUpdate = false; akar.add(x); return x }
    const w: Kawanan = { n: 0, akar: larik[0]!, gerak: larik[1]!, warna: larik[2]!, campur: larik[3]!, atribut, rentang: atribut.map(() => ({ start: 0, count: 0 })), mesh: bahan.map((b, l) => buat(b, `${nama}_LOD${l}`)), bayangan: ['-dekat', ''].map((n) => buat(bahanBayangan, `${nama}-bayangan${n}`)), pantul: buat(bahanPantul, `${nama}-pantulan`), asal: [null, null, null, null] }
    kawanan.push(w)
    return w
  }
  /** Bawaan tidak punya tulang sendiri: seluruhnya menempel pada satu tulang. */
  const tempel = (g: BufferGeometry, tulang: number, geser: readonly [number, number, number], putarY = 0): BufferGeometry => {
    const h = g.clone(), n = h.getAttribute('position').count
    if (putarY) h.rotateY(putarY)
    if (geser[0] || geser[1] || geser[2]) h.translate(geser[0], geser[1], geser[2])
    h.setAttribute('aTulang', new BufferAttribute(new Uint8Array(n * 2).fill(tulang), 2))
    h.setAttribute('aBobot', new BufferAttribute(new Uint8Array(n * 2).map((_, i) => (i % 2 ? 0 : 255)), 2, true))
    milikSendiri.push(h)
    return h
  }
  const LODS = [3, 2, 1, 0] as const, aset = alat.aset as AsetLod3
  const muat = (w: Kawanan, nama: string, olah: (g: BufferGeometry) => BufferGeometry = (g) => g) => {
    for (const l of LODS) void aset.geometri(nama, nama, l).then((g) => { if (g && hidup) { pasangGeometri(w, l, tandai(olah(g), nama === 'ransel' ? 'ransel' : 'orang', nama)); alat.hamparan.dispatchEvent(new Event('gambar')) } })
  }
  const orang = TUBUH.map((n) => tambahKawanan(n, MAKS_ORANG)), petugas = tambahKawanan('petugas', 64)
  for (const l of LODS) {
    const g = tubuhPengganti(l), p = tubuhPengganti(l, '#2B5D8A')
    milikSendiri.push(g, p)
    tandai(g, 'orang'); tandai(p, 'orang', 'petugas')
    orang.forEach((w) => pasangGeometri(w, l, g)); pasangGeometri(petugas, l, p)
  }
  orang.forEach((w, i) => muat(w, TUBUH[i]!)); muat(petugas, 'petugas')
  const bagasi = tambahKawanan('koper-bagasi', 400), kabin = tambahKawanan('koper-kabin', 500), ransel = tambahKawanan('ransel', 400)
  // Gagang terulur hanya pada koper yang dibawa orang; koper di ban dan yang diletakkan memakai modelnya sendiri tanpa gagang
  for (const [w, nama] of [[bagasi, 'koper-bagasi'], [kabin, 'koper-kabin']] as const) for (const l of LODS) void Promise.all([aset.geometri(nama, nama, l), aset.geometri('koper-kabin', 'koper-gagang', l)]).then(([k, t]) => {
    if (!k || !hidup) return
    const badan = tandai(tempel(k, 11, [0, 0, 0]), 'koper'), lengkap = t && mergeGeometries([badan, tandai(tempel(t, 16, [0, 0, 0], Math.PI), 'koper')])
    if (lengkap) milikSendiri.push(lengkap)
    pasangGeometri(w, l, lengkap || badan); alat.hamparan.dispatchEvent(new Event('gambar'))
  })
  muat(ransel, 'ransel', (g) => tempel(g, 17, [-0.215, 0.98, 0]))
  void muatTeksturGerak(`${DASAR}model/orang-gerak.bin`).then((t) => { if (!t) return; if (!hidup) { t.dispose(); return } gerakAsli = uGerak.value = t; alat.hamparan.dispatchEvent(new Event('gambar')) })

  // Tanda belah ketupat untuk yang menunggu ≥ 20 menit; kulit luarnya menjadi garis tepi gelap
  const gTanda = new OctahedronGeometry(0.175), gTepi = new OctahedronGeometry(0.235), bTanda = new MeshBasicMaterial({ color: '#DB4A36' }), bTepi = new MeshBasicMaterial({ color: '#5A1B12', side: BackSide })
  const tanda = new InstancedMesh(gTanda, bTanda, MAKS_ORANG), tepi = new InstancedMesh(gTepi, bTepi, MAKS_ORANG)
  tepi.instanceMatrix = tanda.instanceMatrix
  tanda.instanceMatrix.setUsage(DynamicDrawUsage)
  tanda.frustumCulled = tepi.frustumCulled = false; tanda.count = tepi.count = 0
  const mTanda = tanda.instanceMatrix.array as Float32Array, rentangTanda = { start: 0, count: 0 }
  akar.add(tanda, tepi)

  // Petugas: tempatnya dari denah, muncul bila loket atau jalurnya buka
  interface Tugas { x: number; z: number; arah: number; klip: number; lantai: 1 | 2; loket: number; jalur: number; larut: number }
  const tugas: Tugas[] = [], xKedua = denah.benda('tempat-xray-kedua1').x1 + 0.35
  const tambahTugas = (x: number, z: number, arah: number, klip: number, lantai: 1 | 2, loket = -1, jalur = -1) => tugas.push({ x, z, arah, klip, lantai, loket, jalur, larut: 0 })
  denah.loket.forEach((b, i) => tambahTugas((b.x0 + b.x1) / 2, b.z0 - 0.55, -Math.PI / 2, KLIP.ketik, 2, i))
  for (let j = 0; j < 4; j++) { const x = denah.benda(`xray${j + 1}`); tambahTugas(x.x1 - 0.3, x.z1 + 0.3, Math.PI, KLIP.berdiri, 2, -1, j) }
  for (const id of ['meja-gate1', 'meja-gate2']) { const b = denah.benda(id); tambahTugas(b.x1 + 0.45, (b.z0 + b.z1) / 2, Math.PI, KLIP.ketik, 2) }
  { const m = denah.benda('meja-periksa'); tambahTugas((m.x0 + m.x1) / 2, m.z1 + 0.45, Math.PI / 2, KLIP.baki, 1) } // petugas lantai 1 lainnya dari gerak-tiba.ts

  const biru = new Color('#6EC6F0'), tengah = new Color('#A5D6BC'), kuning = new Color('#FFCB52'), koral = new Color('#DB4A36')
  // Baju yang tidak sedang mengantre: tenang, dan tidak sama dengan kursi. Warna lama menunggu hanya untuk yang mengantre.
  const warnaBaju = ['#FFFFFF', '#FAFCFE', '#D8E2E9', '#AEBDC6', '#E0F1FB', '#CFE8F8', '#2B5D8A', '#4F7FA8', '#FFFFFF', '#6EC6F0'].map((c) => new Color(c))
  const warnaKoper = ['#2B5D8A', '#FFFFFF', '#8FA3AD', '#2F8FCB', '#4F7FA8', '#D8E2E9'].map((c) => new Color(c))
  const warnaTiba = Array.from({ length: MAKS_ID_TIBA }, (_, n) => new Color(warnaKoperTiba(ORANG_TIBA + n)))
  /** Penumpang; penumpang yang baru tiba di lantai 1; petugas lantai 1. */
  const posisi = buatPosisi(), tiba = buatPosisi(MAKS_ID_TIBA), petugasTiba = buatPosisi(MAKS_PETUGAS_TIBA), proyeksi = new Matrix4()
  const gerak = buatCampuran()
  let terakhir = new Float64Array(0), antre = new Float32Array(0), genggam = new Float32Array(0), menit = new Float32Array(0)
  let rekaman: Rekaman | null = null, jam = 0, nyata = 0, waktuNyata = 0, mutu = alat.mutu, lod: 0 | 1 | 2 | 3 = 2, lodLama = -1, majuLod = 1, pertama = true, tampak = Infinity

  const tulis = (w: Kawanan, x: number, y: number, z: number, arah: number, h: Hasil, skala: number, r: number, g: number, bl: number, larut: number, pegang = 0) => {
    const o = w.n * 4
    if (o >= w.akar.length) return
    w.akar[o] = x; w.akar[o + 1] = y; w.akar[o + 2] = z; w.akar[o + 3] = arah
    w.gerak[o] = h.a; w.gerak[o + 1] = h.b; w.gerak[o + 2] = h.c; w.gerak[o + 3] = skala; w.campur[w.n * 3] = h.wb; w.campur[w.n * 3 + 1] = h.wc; w.campur[w.n * 3 + 2] = pegang
    w.warna[o] = r; w.warna[o + 1] = g; w.warna[o + 2] = bl; w.warna[o + 3] = larut
    w.n++
  }
  const kirim = (a: InstancedBufferAttribute, r: { start: number; count: number }, n: number) => { r.start = 0; r.count = n; a.updateRanges.length = 0; a.updateRanges.push(r); a.needsUpdate = true }

  const perbarui = (b: Bingkai) => {
    const kini = performance.now(), dt = Math.min(0.05, (kini - nyata) / 1000)
    nyata = kini; waktuNyata += dt
    if (b.laju > 0 && !b.kurangiGerak) jam += dt

    // LOD: kedua tingkat digambar bersama 250 ms dengan piksel yang saling melengkapi
    const sasaran = b.lod === 0 && (b.ppm < (lod === 0 ? PPM_LOD0 : PPM_LOD0_NAIK) || tampak > (lod === 0 ? RAMAI_LOD0 : RAMAI_LOD0_NAIK)) ? 1 : b.lod === 2 && (mutu === 'rendah' || hp) && b.ppm < (lod === 3 ? PPM_LOD3_NAIK : PPM_LOD3) ? 3 : b.lod
    if (sasaran !== lod) { lodLama = pertama || b.kurangiGerak ? -1 : lod; lod = sasaran; majuLod = lodLama < 0 ? 1 : 0 }
    else if (majuLod < 1) majuLod = Math.min(1, majuLod + dt / LAMA_LOD)
    pertama = false
    if (majuLod >= 1) lodLama = -1
    else alat.hamparan.dispatchEvent(ACARA)
    for (let l = 0; l < 4; l++) uLarut[l]!.value = larutLod(l, lod, majuLod)

    for (let k = 0; k < kawanan.length; k++) kawanan[k]!.n = 0
    let nTanda = 0, nOrang = 0, menggenggam = false
    const r = rekaman
    if (r) {
      isiPosisi(r, b.t, posisi)
      if (b.lihatL1 > 0.01) { isiOrangTiba(b.t, tiba, 0); isiPetugasTiba(b.t, petugasTiba, 0, r) } else tiba.jumlah = petugasTiba.jumlah = 0
      const P = proyeksi.multiplyMatrices(b.kamera.projectionMatrix, b.kamera.matrixWorldInverse).elements, tepiX = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[0]!), tepiY = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[5]!)
      const mulaiBaki = r.waktu.baki, selesaiAmbil = r.waktu.naik
      const skalaTanda = Math.max(1, 7 / (0.35 * b.ppm))
      for (let rombongan = 0; rombongan < 2; rombongan++) { const o = rombongan ? tiba : posisi; for (let k = 0; k < o.jumlah; k++) {
        const id = o.orang[k]!, L = o.lantai[k]!, x = o.x[k]!, z = o.z[k]!, y = L === 1 ? 0 : Y_LANTAI2
        // i = tempat keadaan geraknya; yang baru tiba memakai tempat sesudah semua penumpang rekaman
        const i = rombongan ? r.jumlah + id - ORANG_TIBA : id
        const larut = o.larut[k]! * (L === 2 ? b.lihatL2 : L === 1 ? b.lihatL1 : 1)
        if (larut <= 0.01) continue
        if (Math.abs(P[0]! * x + P[4]! * y + P[8]! * z + P[12]!) > tepiX || Math.abs(P[1]! * x + P[5]! * y + P[9]! * z + P[13]!) > tepiY) continue

        nOrang++
        const bagasiAda = o.bawaKoper[k] === 1, sifat = rombongan ? 1 : acak(id, 3), diperiksa = !rombongan && b.t >= mulaiBaki[i]! && b.t < selesaiAmbil[i]!, kabinAda = !bagasiAda && !diperiksa && sifat < 0.3, ranselAda = !diperiksa && sifat >= 0.3 && sifat < 0.6
        let klip = o.klip[k]!, fase = o.fase[k]!
        const siklus = (o.cepat[k]! * b.laju) / (klip === KLIP.maju ? 0.8 : 1.4)
        if (klip === KLIP.maju && siklus > 1.6) { klip = bagasiAda ? KLIP.jalanKoper : KLIP.jalan; fase = (jam * 1.6 + acak(id, 5)) % 1 }
        else if (klip <= KLIP.jalanKoper) { if (siklus > SIKLUS_MAKS) fase = (jam * SIKLUS_MAKS + acak(id, 5)) % 1 }
        else if (klip !== KLIP.maju && klip !== KLIP.dudukTurun && !rombongan) fase = (fase + (jam * (0.86 + 0.28 * acak(id, 7))) / DURASI[klip]!) % 1
        if (klip === KLIP.jalan || klip === KLIP.jalanKoper) klip = bagasiAda || kabinAda ? KLIP.jalanKoper : KLIP.jalan

        // Warna berganti halus selama 0,3 detik saat masuk dan keluar antrean
        const mengantre = o.tunggu[k]! > 0, baru = waktuNyata - terakhir[i]! > 0.5
        if (mengantre) menit[i] = o.tunggu[k]! / 60
        antre[i] = baru || b.kurangiGerak ? (mengantre ? 1 : 0) : Math.max(0, Math.min(1, antre[i]! + (mengantre ? dt : -dt) / 0.3))
        // Tangan mencapai gagang, atau melepasnya, dalam 0,3 detik
        genggam[i] = baru || b.kurangiGerak ? (bagasiAda || kabinAda ? 1 : 0) : Math.max(0, Math.min(1, genggam[i]! + (bagasiAda || kabinAda ? dt : -dt) / 0.3))
        if (genggam[i]! > 0 && genggam[i]! < 1) menggenggam = true
        const skala = 0.92 + 0.15 * acak(id, 1), h = gerak.hitung(i, klip, fase, kuatLangkah(o, k), skala, dt, baru || b.kurangiGerak)
        terakhir[i] = waktuNyata

        const m = menit[i]!, u0 = Math.min(2.999, m < MENIT_KUNING ? (m / MENIT_KUNING) * 2 : 2 + (m - MENIT_KUNING) / (MENIT_KORAL - MENIT_KUNING)), u = u0 % 1
        // Lewat hijau pucat: biru langsung ke kuning menjadi abu-abu di tengah
        const c1 = u0 < 1 ? biru : u0 < 2 ? tengah : kuning, c2 = u0 < 1 ? tengah : u0 < 2 ? kuning : koral
        const s1 = warnaBaju[Math.floor(acak(id, 6) * warnaBaju.length)]!, q1 = antre[i]!, a = o.arah[k]! + (mengantre ? (1 - Math.min(1, kuatLangkah(o, k))) * antre[i]! * ((acak(id, 8) - 0.5) * 0.5 + 0.09 * Math.sin(jam * 0.23 + id)) : 0)
        tulis(orang[Math.floor(acak(id, 2) * 4)]!, x, y, z, a, h, skala, s1.r + (c1.r + (c2.r - c1.r) * u - s1.r) * q1, s1.g + (c1.g + (c2.g - c1.g) * u - s1.g) * q1, s1.b + (c1.b + (c2.b - c1.b) * u - s1.b) * q1, larut, genggam[i])
        if (bagasiAda || kabinAda || ranselAda) { const w = rombongan ? warnaTiba[id - ORANG_TIBA]! : warnaKoper[Math.floor(acak(id, 4) * 6)]!; tulis(bagasiAda ? bagasi : kabinAda ? kabin : ransel, x, y, z, a, h, skala, w.r, w.g, w.b, larut) }
        if (mengantre && m >= MENIT_KORAL && larut > 0.5) {
          const q = nTanda++ * 16, s = skalaTanda
          mTanda.fill(0, q, q + 16)
          mTanda[q] = s * 0.8; mTanda[q + 5] = s; mTanda[q + 10] = s * 0.8; mTanda[q + 12] = x; mTanda[q + 13] = y + 1.95 + 0.2 * s; mTanda[q + 14] = z; mTanda[q + 15] = 1
        }
      } }

      const buka = r.loketBuka[Math.max(0, Math.min(r.loketBuka.length - 1, Math.floor(b.t / 1800)))]!, baca = pembaca(r)
      for (let k = 0; k < tugas.length; k++) {
        const g = tugas[k]!
        let ada = true
        if (g.loket >= 0) {
          ada = URUTAN_LOKET.indexOf((g.loket + 1) as (typeof URUTAN_LOKET)[number]) < buka
          // Loket yang baru tutup menyelesaikan orang terakhirnya
          if (!ada) { const q = baca.perLoket[g.loket]!, n = cacah(q.layan, b.t); ada = n > 0 && r.waktu.turun[q.orang[n - 1]!]! > b.t }
        } else if (g.jalur >= 0) ada = URUTAN_JALUR.indexOf((g.jalur + 1) as (typeof URUTAN_JALUR)[number]) < r.kendali.jalur
        // Pilihan "+ X-ray" memakai petak tempat petugas jalur berdiri; ia pindah ke ujung keluar alat
        const gx = g.jalur >= 0 && r.coba?.xray === 2 ? xKedua : g.x
        g.larut = b.kurangiGerak || dt >= 0.05 ? (ada ? 1 : 0) : Math.max(0, Math.min(1, g.larut + (ada ? dt : -dt) / 0.3))
        const larut = g.larut * (g.lantai === 1 ? b.lihatL1 : b.lihatL2)
        if (larut > 0.01) tulis(petugas, gx, g.lantai === 1 ? 0 : b.yLantai2, g.z, g.arah, gerak.satu(g.klip, (jam / DURASI[g.klip]! + acak(k, 9)) % 1), 0.96 + 0.08 * acak(k, 8), 1, 1, 1, larut)
      }
    }

    if (r) for (let k = 0, o = petugasTiba; k < o.jumlah; k++) {
      const klip = o.klip[k]!, id = o.orang[k]!, siklus = (o.cepat[k]! * b.laju) / 1.4
      const fase = klip === KLIP.jalan && siklus > SIKLUS_MAKS ? (jam * SIKLUS_MAKS + acak(id, 5)) % 1 : o.fase[k]!, larut = o.larut[k]! * b.lihatL1
      if (larut <= 0.01) continue
      const i = r.jumlah + MAKS_ID_TIBA + (id % MAKS_PETUGAS_TIBA), skala = 0.96 + 0.08 * acak(id, 8), baru = waktuNyata - terakhir[i]! > 0.5
      tulis(petugas, o.x[k]!, o.y[k]!, o.z[k]!, o.arah[k]!, gerak.hitung(i, klip, fase, kuatLangkah(o, k), skala, dt, baru || b.kurangiGerak), skala, 1, 1, 1, larut)
      terakhir[i] = waktuNyata
    }

    for (let k = 0; k < kawanan.length; k++) {
      const w = kawanan[k]!
      if (w.n) for (let a = 0; a < 4; a++) kirim(w.atribut[a]!, w.rentang[a]!, w.n * UKURAN[a]!)
      for (let l = 0; l < 4; l++) { const m = w.mesh[l]!; m.visible = w.n > 0 && w.asal[l] !== null && (l === lod || l === lodLama); m.geometry.instanceCount = w.n }
      { const m = w.pantul; m.visible = w.n > 0 && w.asal[2] !== null && tampakPantulan(b, mutu); m.geometry.instanceCount = w.n }
      for (let l = 0; l < 2; l++) { const m = w.bayangan[l]!; m.visible = w.n > 0 && w.asal[l + 2] !== null && (l === 0) === (lod === 0); m.geometry.instanceCount = w.n }
    }
    tampak = nOrang
    if (gerak.berpindah() || menggenggam) alat.hamparan.dispatchEvent(ACARA) // jam berhenti di tengah peralihan: selesaikan dulu
    tanda.count = tepi.count = nTanda
    tanda.visible = tepi.visible = nTanda > 0
    if (nTanda) kirim(tanda.instanceMatrix, rentangTanda, nTanda * 16)
  }
  const ACARA = new Event('gambar')

  return {
    akar,
    perbarui,
    mutu(m) { mutu = m },
    rekaman(r) {
      rekaman = r
      siapkanPosisi(r)
      const n = r.jumlah + MAKS_ID_TIBA + MAKS_PETUGAS_TIBA
      if (terakhir.length < n) { gerak.siapkan(n); terakhir = new Float64Array(n); antre = new Float32Array(n); genggam = new Float32Array(n); menit = new Float32Array(n) }
      terakhir.fill(-1)
    },
    buang() {
      hidup = false
      for (const w of kawanan) { for (const m of w.mesh) m.geometry.dispose(); for (const m of w.bayangan) m.geometry.dispose(); w.pantul.geometry.dispose() }
      for (const g of milikSendiri) g.dispose()
      for (const x of [...bahan, bahanBayangan, bahanPantul, bTanda, bTepi, gTanda, gTepi, pengganti]) x.dispose()
      tanda.dispose(); tepi.dispose(); gerakAsli?.dispose()
    },
  }
}
