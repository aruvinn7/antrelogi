import {
  BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, type IUniform, type Material, type Matrix4,
} from 'three'
import { buatBahanBayangan, GESER_BAYANGAN } from '../bayangan'
import { pasangSuasana, uniformSuasana } from '../suasana'
import { Y_LANTAI2 } from '../denah'
import { pinjamBahanLuar } from '../prosedural/bahan-luar'
import type { Bingkai, PembuatBagian } from '../tipe'
import { buatJejak, buatKoi, buatRobot, SIKAT } from './hidup-benda'
import {
  ANJING, BANYAK_RIAK, CANGKIR, jarakRobot, KOI, KUPU, letakAnjing, letakKoi, letakKucing, letakKupu, letakRiak, letakRobot, LINTASAN_ROBOT, poseKosong, PUSAT_KOLAM, SKALA_ANJING, SKALA_KUCING, TEMPAT_KUCING, type Letak, type LetakKupu, type Riak,
} from './hidup-gerak'
import { batasHewan, buatHewan, KUPU_AWAL, posekan, SEL_BAYANG, SEL_JARING, TULANG } from './hidup-hewan'
import { PudarInstans } from './keamanan'

/**
 * Kehidupan kecil: robot pembersih di lantai 2, koi dan riaknya, kupu-kupu, kucing, anjing, dan uap kopi. Geraknya fungsi murni b.angin (hidup-gerak.ts).
 * Delapan panggilan gambar: robot, jejak basah, hewan, bayangan hewan, bayangan lembut, koi, riak, uap.
 */
const n1 = (x: number) => x.toFixed(4), rapat = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const N_KUPU = KUPU.length, N_KOI = KOI.length, L = LINTASAN_ROBOT.panjang
/** Muka air di utara.ts ada di 0,06; koi dan riak digambar setipis mungkin di atasnya supaya tampak di dalam air. */
const Y_AIR = 0.063

/* ------------------------------------------------------------------ hewan: tulang dan sayap di shader */
interface UniformHewan { uRuas: { value: Float32Array }; uTempat: { value: Float32Array }; uKupu: { value: Float32Array } }
const KEPALA_HEWAN = /* glsl */ `
attribute vec3 aRuas; attribute vec3 aBobot; attribute float aHewan;
uniform vec4 uRuas[ ${TULANG * 2 * 3} ]; uniform vec4 uTempat[ 2 ]; uniform vec4 uKupu[ ${N_KUPU * 2} ];
vec3 hP; vec3 hN; float hLantai;
void letakkanHewan( vec3 p, vec3 n ) {
  int h = int( aHewan + .5 );
  if ( h < ${KUPU_AWAL} ) {
    vec4 a = vec4( 0. ), b = vec4( 0. ), c = vec4( 0. );
    for ( int k = 0; k < 3; k ++ ) { int i = ( h * ${TULANG} + int( aRuas[ k ] + .5 ) ) * 3; float w = aBobot[ k ]; a += uRuas[ i ] * w; b += uRuas[ i + 1 ] * w; c += uRuas[ i + 2 ] * w; }
    vec4 q = vec4( p, 1. ); p = vec3( dot( a, q ), dot( b, q ), dot( c, q ) ); n = normalize( vec3( dot( a.xyz, n ), dot( b.xyz, n ), dot( c.xyz, n ) ) );
    vec4 t = uTempat[ h ]; float s = sin( t.w ), k = cos( t.w ), u = h == 0 ? ${n1(SKALA_KUCING)} : ${n1(SKALA_ANJING)};
    hP = vec3( k * p.x + s * p.z, p.y, -s * p.x + k * p.z ) * u + t.xyz; hN = vec3( k * n.x + s * n.z, n.y, -s * n.x + k * n.z ); hLantai = t.y;
  } else {
    // sayap terlipat di engsel badan; badan sedikit mendongak
    vec4 t = uKupu[ ( h - ${KUPU_AWAL} ) * 2 ], v = uKupu[ ( h - ${KUPU_AWAL} ) * 2 + 1 ]; float a = v.x * abs( aRuas.x );
    p = vec3( p.x, p.y + abs( p.z ) * sin( a ), p.z * ( abs( aRuas.x ) > .5 ? cos( a ) : 1. ) ); p.y += p.x * .28;
    float s = sin( t.w ), k = cos( t.w ); hP = vec3( k * p.x + s * p.z, p.y, -s * p.x + k * p.z ) * v.y + t.xyz;
    // sayap tipis menerima cahaya dari kedua sisi: normalnya selalu condong ke langit
    hN = normalize( vec3( s * aRuas.x * sin( a ) * -.5, 1., k * aRuas.x * sin( a ) * -.5 ) ); hLantai = v.z;
  }
}
`
/** Rinci bulu: serat halus, belang kucing, dan kalung. vBulu = letak di sikap berdiri, jadi ikut bergerak bersama kulitnya. */
const BULU_F = /* glsl */ `
if ( vHewan < 1.5 ) {
  bool kucing = vHewan < .5; vec3 b = vBulu; float putih = smoothstep( .62, .86, diffuseColor.b / max( diffuseColor.r, .01 ) );
  float serat = texture2D( uRinci, vec2( b.x * 1.1 + b.z * .7, b.y * 2.3 + b.z ) ).r - .5, gumpal = texture2D( uRinci, b.xy * .55 + b.z * .6 ).g - .5;
  if ( kucing ) {
    float atas = smoothstep( .185, .235, b.y ), g = b.x * 150. + 9. * gumpal + 14. * abs( b.z ), belang = smoothstep( .25, .75, sin( g ) ) * atas;
    if ( b.x > .19 ) belang = smoothstep( .35, .8, sin( b.z * 230. ) ) * smoothstep( .345, .36, b.y ) * step( b.y, .385 );
    if ( b.x < -.23 ) belang = smoothstep( .1, .6, sin( b.x * 125. ) );
    diffuseColor.rgb *= mix( vec3( 1. ), vec3( .82, .66, .5 ), belang * ( 1. - putih ) * .85 );
  }
  diffuseColor.rgb *= 1. + .5 * serat * ( 1. - .5 * putih ) + .3 * gumpal * ( 1. - .6 * putih );
  // kalung dengan liontin kecil di dada
  float s = dot( b.xy - vec2( .164, .268 ), vec2( .72, .694 ) );
  if ( b.y > .2 && abs( s ) < .0085 && b.x < .23 ) diffuseColor.rgb = kucing ? vec3( .028, .274, .597 ) : vec3( .7, .09, .05 );
  if ( length( b - vec3( .199, .222, 0. ) ) < .0135 ) diffuseColor.rgb = vec3( 1., .6, .09 );
}
`
function bahanHewan(asal: Material, u: UniformHewan): Material {
  const m = asal.clone(), kunci = asal.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-hidup`
  m.onBeforeCompile = (sh, r) => {
    asal.onBeforeCompile.call(asal, sh, r); Object.assign(sh.uniforms, u as unknown as Record<string, IUniform>)
    sh.vertexShader = `${KEPALA_HEWAN}varying vec3 vBulu; varying float vHewan;\n${sh.vertexShader}`.replace('#include <beginnormal_vertex>', 'letakkanHewan( position, normal ); vBulu = position; vHewan = aHewan; vec3 objectNormal = hN;').replace('#include <begin_vertex>', 'vec3 transformed = hP;')
    sh.fragmentShader = `varying vec3 vBulu; varying float vHewan;\n${sh.fragmentShader}`.replace('#include <alphamap_fragment>', `${BULU_F}\n#include <alphamap_fragment>`)
  }
  return m
}

/* ------------------------------------------------------------------ robot */
function bahanRobot(asal: Material, u: { uSikat: IUniform; uKedip: IUniform }): Material {
  const m = asal.clone(), dasar = m.onBeforeCompile, kunci = m.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-robot`
  m.onBeforeCompile = (sh, r) => {
    dasar.call(m, sh, r); Object.assign(sh.uniforms, u)
    sh.vertexShader = `attribute float aBagian; uniform float uSikat; uniform float uKedip;\n${sh.vertexShader}`.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
if ( aBagian > .5 && aBagian < 2.5 ) { float s = aBagian < 1.5 ? 1. : -1., a = uSikat * s, c = cos( a ), e = sin( a ); transformed = vec3( c * position.x + e * position.z + ${n1(SIKAT.x)}, position.y, -e * position.x + c * position.z + s * ${n1(SIKAT.z)} ); }
else if ( aBagian > 2.5 ) { vData.z *= uKedip; vColor.rgb *= .72 + .28 * uKedip; }`)
  }
  return m
}

/* ------------------------------------------------------------------ bahan tembus pandang */
const DERAU = /* glsl */ `
float acak( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float derau( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( acak( i ), acak( i + vec2( 1., 0. ) ), f.x ), mix( acak( i + vec2( 0., 1. ) ), acak( i + 1. ), f.x ), f.y ); }
`
const lembut = (nama: string, uniforms: Record<string, IUniform>, vertexShader: string, fragmentShader: string) => { const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...uniforms, ...uniformSuasana }, vertexShader, fragmentShader: pasangSuasana(fragmentShader) }); m.name = nama; return m }
/** Lantai basah: sedikit lebih gelap dan sejuk, mengilap di tengah, lalu mengering dari tepi menjadi pulau-pulau kecil. */
const PANJANG_JEJAK = 11
const bahanJejak = (u: Record<string, IUniform>) => lembut('jejak-basah', u, /* glsl */ `
attribute vec2 aJejak; varying vec2 vJ; varying vec3 vDunia;
void main() { vJ = aJejak; vec4 d = modelMatrix * vec4( position, 1. ); vDunia = d.xyz; gl_Position = projectionMatrix * viewMatrix * d; }`, /* glsl */ `
uniform float uJarak; uniform float uLihat; varying vec2 vJ; varying vec3 vDunia;${DERAU}
void main() {
  float d = mod( uJarak - vJ.x + ${n1(L)}, ${n1(L)} ), kering = ( d - .42 ) / ${n1(PANJANG_JEJAK)};
  if ( kering > 1. || d < .42 ) discard;
  float n = derau( vDunia.xz * 5.5 ) * .6 + derau( vDunia.xz * 14. ) * .4, tepi = 1. - abs( vJ.y );
  float basah = smoothstep( 0., .07, tepi - .55 * kering * kering + .3 * kering * ( n - .5 ) + .05 * ( n - .5 ) ) * smoothstep( 1., .35, kering + .9 * ( n - .5 ) * kering ) * smoothstep( 0., .05, kering * ${n1(PANJANG_JEJAK)} * .3 );
  float kilau = smoothstep( .5, .72, derau( vec2( vDunia.x * 2.6 - vDunia.z * 4.8, vDunia.x * .9 + vDunia.z * .5 ) ) + .12 * ( n - .5 ) );
  gl_FragColor = vec4( mix( vec3( .3, .53, .67 ), vec3( .75, .9, .98 ), kilau ), basah * uLihat * mix( .3, .36, kilau ) );
  #include <colorspace_fragment>
}`)
/** Bayangan lembut: elips yang memudar ke tepi. aLetak = (x, y, z, arah), aRupa = (setengah panjang, setengah lebar, kuat, milik lantai 2). */
const bahanLembut = (u: Record<string, IUniform>) => lembut('bayangan-lembut', u, /* glsl */ `
attribute vec4 aLetak; attribute vec4 aRupa; uniform float uLihat; varying vec2 vU; varying float vA; varying vec3 vDunia;
void main() { vU = position.xy * 2.; float c = cos( aLetak.w ), s = sin( aLetak.w ); vec2 q = vU * aRupa.xy; vA = aRupa.z * mix( 1., uLihat, aRupa.w );
  vDunia = aLetak.xyz + vec3( c * q.x + s * q.y, 0., -s * q.x + c * q.y ); gl_Position = projectionMatrix * viewMatrix * vec4( vDunia, 1. ); }`, /* glsl */ `
varying vec2 vU; varying float vA; varying vec3 vDunia;
void main() { float d = length( vU ), a = 1. - smoothstep( .35, 1., d ); if ( a * vA < .004 ) discard; gl_FragColor = vec4( .1, .2, .3, a * vA );
  #include <colorspace_fragment>
}`)
/** Koi di bawah muka air: badan melenggok makin kuat ke ekor, warnanya larut ke warna air menurut kedalaman, bayangannya jatuh di dasar. */
const bahanKoi = (u: Record<string, IUniform>) => lembut('koi', u, /* glsl */ `
attribute vec3 aIkan; uniform vec4 uKoi[ ${N_KOI} ]; uniform vec4 uSifat[ ${N_KOI} ]; uniform float uAngin;
varying vec3 vB; varying vec3 vN; varying vec3 vI; varying float vDalam; varying vec3 vDunia;
void main() {
  int i = int( aIkan.x + .5 ); vec4 k = uKoi[ i ], f = uSifat[ i ]; float u = .5 - position.x, fase = uAngin * f.z + aIkan.x * 2.4;
  // gelombang merambat dari kepala ke ekor; badan ikut miring searah lenggoknya
  float ayun = ( .012 + .1 * u * u ) * sin( u * 5.2 - fase ), miring = .55 * u * cos( u * 5.2 - fase ); vec3 p = position; p.z += ayun; p.x += ( aIkan.z > .5 ? 0. : .12 * position.z * miring );
  if ( aIkan.z > .5 && abs( position.z ) > .06 && position.x > 0. ) p.x += .02 * sin( uAngin * 2.1 + aIkan.x );
  float c = cos( k.w ), s = sin( k.w ); vec2 q = p.xz * f.x; vB = position; vI = aIkan; vDalam = f.y; vN = vec3( c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z );
  vDunia = vec3( k.x + c * q.x + s * q.y, ${n1(Y_AIR)} + p.y * .04, k.z - s * q.x + c * q.y );
  if ( aIkan.y > .5 ) { vDunia.xz += vec2( ${n1(GESER_BAYANGAN.x)}, ${n1(GESER_BAYANGAN.z)} ) * ( .24 - .14 * f.y ); vDunia.y = ${n1(Y_AIR - 0.001)}; }
  gl_Position = projectionMatrix * viewMatrix * vec4( vDunia, 1. );
}`, /* glsl */ `
uniform float uTampak; uniform float uAngin; varying vec3 vB; varying vec3 vN; varying vec3 vI; varying float vDalam; varying vec3 vDunia;${DERAU}
void main() {
  if ( vI.y > .5 ) { gl_FragColor = vec4( .02, .2, .33, .11 * uTampak ); }
  else {
    float no = floor( vI.x + .5 ), jenis = mod( no, 4. ), b = derau( vB.xz * vec2( 6.5, 7. ) + no * 7.3 + 3. ), b2 = derau( vB.xz * vec2( 9., 9. ) + no * 3.1 + 40. ), lebar = fwidth( b ) + .02;
    vec3 putih = vec3( .98, .95, .9 ), jingga = vec3( .93, .22, .035 ), w = putih;
    // kohaku, emas, jingga polos, dan sanke
    if ( jenis < .5 ) w = mix( putih, jingga, smoothstep( .47 - lebar, .47 + lebar, b ) );
    else if ( jenis < 1.5 ) w = mix( vec3( 1., .62, .1 ), vec3( 1., .8, .32 ), b );
    else if ( jenis < 2.5 ) w = mix( jingga, vec3( 1., .4, .08 ), b );
    else { w = mix( putih, jingga, smoothstep( .54 - lebar, .54 + lebar, b ) ); w = mix( w, vec3( .03, .04, .05 ), smoothstep( .68, .74, b2 ) ); }
    if ( vI.z > .5 ) w = mix( w, putih, .55 );
    float mata = smoothstep( .022, .012, length( vec2( vB.x - .4, abs( vB.z ) - .052 ) ) ) * step( 0., vB.y ); w = mix( w, vec3( .02 ), mata );
    float atas = vI.z > .5 ? .9 : .62 + .38 * clamp( normalize( vN ).y, 0., 1. ), pantul = derau( vDunia.xz * 4. + vec2( uAngin * .5, -uAngin * .35 ) );
    w = w * atas * ( .93 + .2 * pantul ); float air = .05 + .42 * vDalam; w = mix( w, vec3( .1, .45, .62 ), air );
    gl_FragColor = vec4( w, uTampak * ( vI.z > .5 ? .6 : 1. - .22 * vDalam ) );
  }
  #include <colorspace_fragment>
}`)
/** Riak: tiga cincin yang melebar dan melemah; terang di punggung gelombang, gelap di lembahnya. */
const bahanRiak = (u: Record<string, IUniform>) => lembut('riak', u, /* glsl */ `
uniform vec4 uRiak[ ${BANYAK_RIAK} ]; attribute float aNomor; varying vec2 vU; varying float vT; varying vec3 vDunia;
void main() { vec4 r = uRiak[ int( aNomor + .5 ) ]; vU = position.xy * 2.; vT = r.w; vDunia = vec3( r.x + vU.x * r.z, ${n1(Y_AIR + 0.004)}, r.y + vU.y * r.z ); gl_Position = vT > .995 ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( vDunia, 1. ); }`, /* glsl */ `
uniform float uTampak; varying vec2 vU; varying float vT; varying vec3 vDunia;
void main() {
  float d = length( vU ), muka = 1. - ( 1. - vT ) * ( 1. - vT ), x = ( muka - d ) / .3, selubung = smoothstep( 0., .12, x ) * smoothstep( 1., .3, x ), h = sin( x * 15.7 );
  float a = selubung * ( 1. - vT ) * smoothstep( 1., .85, d ) * uTampak;
  gl_FragColor = vec4( mix( vec3( .05, .3, .45 ), vec3( 1. ), step( 0., h ) ), a * abs( h ) * mix( .3, .85, step( 0., h ) ) );
  #include <colorspace_fragment>
}`)
/** Uap: satu kartu menghadap kamera per cangkir; dua helai tipis yang meliuk, menipis, dan hilang di atas. */
const bahanUap = (u: Record<string, IUniform>) => lembut('uap', u, /* glsl */ `
attribute vec4 aLetak; varying vec2 vU; varying float vN; varying vec3 vDunia;
void main() { vU = vec2( position.x * 2., position.y + .5 ); vN = aLetak.w; vec3 kanan = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
  vDunia = aLetak.xyz + kanan * position.x * .34 + vec3( 0., vU.y * .62, 0. ); gl_Position = projectionMatrix * viewMatrix * vec4( vDunia, 1. ); }`, /* glsl */ `
uniform float uAngin; uniform float uTampak; varying vec2 vU; varying float vN; varying vec3 vDunia;${DERAU}
void main() {
  float y = vU.y, t = uAngin * .42 + vN * 5., a = 0.;
  for ( int k = 0; k < 2; k ++ ) {
    float s = k == 0 ? -1. : 1., liuk = ( derau( vec2( y * 2.6 - t * 1.6, vN * 7. + s * 3. ) ) - .5 ) * 1.1 * y + s * .1, lebar = .07 + .2 * y, d = ( vU.x - liuk ) / lebar;
    a += exp( -d * d ) * ( .45 + .75 * derau( vec2( y * 4.5 - t * 2.6, s * 9. + vN ) ) );
  }
  a *= smoothstep( 0., .1, y ) * pow( 1. - y, 1.3 ) * smoothstep( 1., .7, abs( vU.x ) );
  gl_FragColor = vec4( .8, .88, .93, min( a, 1. ) * .9 * uTampak );
  #include <colorspace_fragment>
}`)

/* ------------------------------------------------------------------ bagian */
export const buatHidup: PembuatBagian = (alat) => {
  const akar = new Group(); akar.name = 'hidup'
  const luar = pinjamBahanLuar(alat), geometri: BufferGeometry[] = [], bahan: Material[] = []
  const pasang = (g: BufferGeometry, m: Material, urut: number) => { const x = new Mesh(g, m); x.name = g.name; x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = urut; akar.add(x); geometri.push(g); bahan.push(m); return x }

  // robot: bahan dalam ruang, memudar bersama lantai 2
  const uSikat = { value: 0 }, uKedip = { value: 1 }, mRobot = bahanRobot(alat.bahan.ambil('cat'), { uSikat, uKedip }), pudar = new PudarInstans(akar), robot = pudar.tambah(new Mesh(buatRobot(), mRobot)); bahan.push(mRobot)
  geometri.push(robot.geometry); robot.name = 'robot-pel'; robot.matrixAutoUpdate = false
  const uJarak = { value: 0 }, uLihat = { value: 1 }, jejak = pasang(buatJejak(0.66), bahanJejak({ uJarak, uLihat }), 1); jejak.position.y = Y_LANTAI2 + 0.016; jejak.updateMatrix(); jejak.frustumCulled = true

  // kucing, anjing, kupu-kupu
  const ruas = new Float32Array(TULANG * 2 * 12), ruasK = ruas.subarray(0, TULANG * 12), ruasA = ruas.subarray(TULANG * 12), tempat = new Float32Array(8), kupu = new Float32Array(N_KUPU * 8), uHewan: UniformHewan = { uRuas: { value: ruas }, uTempat: { value: tempat }, uKupu: { value: kupu } }
  const gHewan = buatHewan(alat.mutu === 'rendah' ? 0.019 : SEL_JARING), gGelap = buatHewan(SEL_BAYANG), batas = batasHewan(gHewan, KUPU_AWAL + N_KUPU), batasG = batasHewan(gGelap, KUPU_AWAL + N_KUPU), hewan = pasang(gHewan, bahanHewan(luar.benda, uHewan), 0)
  const mGelap = buatBahanBayangan({ kaki: '#7F8F9A', ujung: '#A9B7C0', tinggi: 0.9, angkat: 0.03, sisipan: { kunci: 'hidup', kepala: KEPALA_HEWAN, badan: 'letakkanHewan( position, normal ); vec3 transformed = hP;', lantai: 'hLantai', uniform: uHewan as unknown as Record<string, IUniform> } })
  const gelap = new Mesh(gGelap, mGelap); gelap.name = 'bayangan-hewan'; gelap.frustumCulled = false; gelap.matrixAutoUpdate = false; gelap.renderOrder = 1; akar.add(gelap); bahan.push(mGelap); geometri.push(gGelap)

  // bayangan lembut: robot (jatuh, kaki), kucing, anjing
  const bidang = new PlaneGeometry(1, 1), kartu = (n: number) => { const g = new InstancedBufferGeometry(); g.index = bidang.index; g.setAttribute('position', bidang.getAttribute('position')); g.instanceCount = n; return g }; geometri.push(bidang)
  const N_LEMBUT = 4, gLembut = kartu(N_LEMBUT), aLetak = new InstancedBufferAttribute(new Float32Array(N_LEMBUT * 4), 4), aRupa = new InstancedBufferAttribute(new Float32Array([0.62, 0.5, 0.2, 1, 0.6, 0.5, 0.34, 1, 0.34, 0.2, 0.3, 0, 0.36, 0.24, 0.32, 0]), 4)
  gLembut.setAttribute('aLetak', aLetak); gLembut.setAttribute('aRupa', aRupa); gLembut.name = 'bayangan-lembut'; const teduh = pasang(gLembut, bahanLembut({ uLihat }), 1)

  // kolam
  const uAngin = { value: 0 }, uTampak = { value: 1 }, koi4 = new Float32Array(N_KOI * 4), sifat = new Float32Array(N_KOI * 4), riak4 = new Float32Array(BANYAK_RIAK * 4)
  KOI.forEach((k, i) => sifat.set([k.panjang, k.dalam, 5.2 + 0.5 * (i % 4), 0], i * 4))
  const koi = pasang(buatKoi(), bahanKoi({ uKoi: { value: koi4 }, uSifat: { value: sifat }, uAngin, uTampak }), 2)
  const gRiak = kartu(BANYAK_RIAK); gRiak.setAttribute('aNomor', new InstancedBufferAttribute(Float32Array.from({ length: BANYAK_RIAK }, (_, i) => i), 1)); gRiak.name = 'riak'; const riak = pasang(gRiak, bahanRiak({ uRiak: { value: riak4 }, uTampak }), 3)

  const uUap = { value: 0 }, gUap = kartu(CANGKIR.length); gUap.setAttribute('aLetak', new InstancedBufferAttribute(new Float32Array(CANGKIR.flatMap((c, i) => [c.x, c.y, c.z, i])), 4)); gUap.name = 'uap'; const uap = pasang(gUap, bahanUap({ uAngin, uTampak: uUap }), 4)

  const R: Letak = { x: 0, z: 0, arah: 0 }, Q: LetakKupu = { x: 0, y: 0, z: 0, arah: 0, sayap: 0, hinggap: 0 }, K = poseKosong(), J = poseKosong(), air: Riak[] = Array.from({ length: BANYAK_RIAK }, () => ({ x: 0, z: 0, jari: 1, umur: 1, ke: NaN }))
  let hangat = 0
  /** Titik dunia terlihat, dengan kelonggaran `r` meter? Kameranya ortografik. */
  const terlihat = (e: Matrix4['elements'], v: Matrix4['elements'], x: number, y: number, z: number, r: number) => {
    const a = v[0]! * x + v[4]! * y + v[8]! * z + v[12]!, b = v[1]! * x + v[5]! * y + v[9]! * z + v[13]!
    return Math.abs(e[0]! * a + e[12]!) < 1 + r * Math.abs(e[0]!) && Math.abs(e[5]! * b + e[13]!) < 1 + r * Math.abs(e[5]!)
  }
  const isiLembut = (i: number, x: number, y: number, z: number, arah: number) => { const a = aLetak.array; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = arah }

  return {
    akar,
    perbarui(b: Bingkai) {
      const t = b.angin, panas = hangat < 5, e = b.kamera.projectionMatrix.elements, v = b.kamera.matrixWorldInverse.elements, ada = (x: number, y: number, z: number, r: number) => panas || terlihat(e, v, x, y, z, r); if (panas) hangat++
      uAngin.value = t; uLihat.value = b.lihatL2

      // lantai 2
      const dalam = b.lihatL2 > 0.005; letakRobot(t, R); pudar.atur(b.lihatL2)
      jejak.visible = dalam || panas
      if (dalam) {
        const m = robot.matrix.elements, c = Math.cos(R.arah), s = Math.sin(R.arah), y = Y_LANTAI2 + 0.004
        m[0] = c; m[2] = -s; m[8] = s; m[10] = c; m[12] = R.x; m[13] = y; m[14] = R.z; robot.matrixWorldNeedsUpdate = true
        uJarak.value = jarakRobot(t); uSikat.value = (t * 7) % (Math.PI * 2); uKedip.value = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.2)) ** 2
        isiLembut(0, R.x + GESER_BAYANGAN.x * 0.42, y + 0.02, R.z + GESER_BAYANGAN.z * 0.42, R.arah); isiLembut(1, R.x, y + 0.02, R.z, R.arah)
      }
      const dekat = rapat(34, 58, b.ppm) * b.lihatL2 * (1 - b.atap); uUap.value = dekat; uap.visible = panas || (dekat > 0.01 && ada(CANGKIR[0]!.x, CANGKIR[0]!.y, CANGKIR[0]!.z, 3))

      // hewan: hanya yang terlihat yang dihitung dan digambar
      const pergi = b.musim * (N_KUPU + 3); let awal = 99, akhir = -1
      const pakai = (n: number) => { if (n < awal) awal = n; if (n > akhir) akhir = n }
      if (ada(TEMPAT_KUCING[0].x, 0, TEMPAT_KUCING[0].z, 4)) { letakKucing(t, K); posekan(K, false, ruasK); tempat[0] = K.x; tempat[1] = K.y; tempat[2] = K.z; tempat[3] = K.arah; isiLembut(2, K.x, K.y + 0.004, K.z, K.arah); pakai(0) }
      if (ada(ANJING.x, 0, ANJING.z, 2)) { letakAnjing(t, J); posekan(J, true, ruasA); tempat[4] = J.x; tempat[5] = J.y; tempat[6] = J.z; tempat[7] = J.arah; isiLembut(3, J.x, J.y + 0.004, J.z, J.arah); pakai(1) }
      const besar = Math.min(0.4, Math.max(0.25, 10 / b.ppm))
      for (let i = 0; i < N_KUPU; i++) {
        // musim gugur: pergi satu per satu dengan mengecil
        const k = KUPU[i]!, s = 1 - rapat(0, 2.5, pergi - i); if (s < 0.01 && !panas || !ada(k.x, k.y, k.z, 4)) continue
        letakKupu(i, t, Q); const o = i * 8; kupu[o] = Q.x; kupu[o + 1] = Q.y; kupu[o + 2] = Q.z; kupu[o + 3] = Q.arah; kupu[o + 4] = Q.sayap; kupu[o + 5] = besar * s; kupu[o + 6] = Math.min(k.y - 0.4, Q.y); pakai(KUPU_AWAL + i)
      }
      hewan.visible = gelap.visible = akhir >= 0; if (akhir >= 0) { gHewan.setDrawRange(batas[awal]!, batas[akhir + 1]! - batas[awal]!); gGelap.setDrawRange(batasG[awal]!, batasG[akhir + 1]! - batasG[awal]!) }
      aLetak.needsUpdate = true; teduh.visible = true

      // kolam
      const jauh = rapat(6, 11, b.ppm); uTampak.value = jauh; koi.visible = riak.visible = jauh > 0.01 && ada(PUSAT_KOLAM.x, 0, PUSAT_KOLAM.z, 13) || panas
      if (koi.visible) {
        for (let i = 0; i < N_KOI; i++) { letakKoi(i, t, R); const o = i * 4; koi4[o] = R.x; koi4[o + 2] = R.z; koi4[o + 3] = R.arah }
        for (let i = 0; i < BANYAK_RIAK; i++) { const r = air[i]!, o = i * 4; letakRiak(i, t, r); riak4[o] = r.x; riak4[o + 1] = r.z; riak4[o + 2] = r.jari; riak4[o + 3] = r.umur }
      }
    },
    buang() { pudar.buang(); for (const g of geometri) g.dispose(); for (const m of bahan) m.dispose(); luar.lepas(); akar.clear() },
  }
}
