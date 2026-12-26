import { AddEquation, Color, CustomBlending, DataTexture, DoubleSide, MeshLambertMaterial, OneFactor, ShaderMaterial, Vector2, ZeroFactor, type IUniform, type Material, type MeshStandardMaterial, type Texture, type WebGLProgramParametersWithUniforms } from 'three'
import { denah } from '../denah'
import { layarKecil } from '../mutu'
import { BATAS } from '../peta'
import type { Alat, Bingkai } from '../tipe'
import { ALAS } from './terrain'
import { ARAH_SURYA } from '../cahaya'
import { MAKRO, UBIN_RINCI, ukuranLuar } from './lukis-luar'
import { BARIS, KOLOM, SEL } from './lukis-daun'
import { pasangSuasana, SUASANA, uniformSuasana } from '../suasana'
import { uBias } from '../tekstur'
import { muatTeksturLuar } from './tekstur-luar'
import { LAJUR_MAKRO } from './rencana-jalan'

/**
 * Bahan luar ruang. Memakai Lambert, bukan Standard: tanah dan jalan menutupi sebagian besar layar dan kilapnya tidak terlihat.
 * `aData.y` (Opsi.tint pada Penyusun) menyatakan jenis permukaan, karena geometri ini tidak pernah diwarnai per instance.
 */
export const MUKA = { aspal: 0, marka: 1, beton: 2, kebun: 3, ubin: 4, polos: 5 } as const
export const BENDA = { cat: 0, beton: 1, kerikil: 2, kaca: 3, daun: 4 } as const

// Tanpa kata flat: di ANGLE D3D11 kata itu sangat mahal. Aman karena tiga verteks tiap segitiga selalu berjenis sama (diuji), lalu dibulatkan di fragmen.
const UMUM_V = /* glsl */ `
attribute vec4 aData;
varying vec3 vDunia; varying vec4 vData; varying float vJenis;
`
const DUNIA_V = /* glsl */ `
#include <project_vertex>
vec4 dunia = vec4( transformed, 1. );
#ifdef USE_INSTANCING
  dunia = instanceMatrix * dunia;
#endif
vDunia = ( modelMatrix * dunia ).xyz; vData = aData; vJenis = aData.y;
`
const GARIS = /* glsl */ `
float garisL( float x, float s, float l ) {
  float w = max( fwidth( x ), 1e-5 ), a = ( x + l * .5 ) / s, b = w / s; vec2 u = vec2( a - b * .5, a + b * .5 ), k = floor( u ) * ( l / s ) + min( fract( u ), vec2( l / s ) );
  return clamp( ( k.y - k.x ) / b, 0., 1. );
}
`
/** Lambert mengembalikan cahaya utuh, sedangkan lampu adegan dinaikkan 5,6% untuk Standard (lihat GANTI_KILAP di cahaya.ts). */
const SETARA = '.947'

const A = denah.benda('apron'), BT = BATAS.T // batas peta cahaya tanah milik peta.ts, boleh lebih lebar daripada tapak

const MUKA_F = /* glsl */ `
float jenis = floor( vJenis + .5 ); vec2 goyah = vec2( 0. );
vec2 pm = vDunia.y > 3. ? vec2( vDunia.z - ${ALAS.z0.toFixed(1)}, vDunia.x + uLayang ) : vDunia.xz - vec2( ${ALAS.x0.toFixed(1)}, ${ALAS.z0.toFixed(1)} );
vec3 makro = texture2D( uMakro, pm / vec2( ${MAKRO.lebar.toFixed(1)}, ${MAKRO.tinggi.toFixed(1)} ), uBias ).rgb;
vec4 rinci = texture2D( uRinci, vDunia.xz * ${(1 / UBIN_RINCI).toFixed(4)}, uBias ) - .5;
vec3 w = makro;
if ( jenis < .5 ) w *= 1. + 1.15 * rinci.r;
else if ( jenis < 1.5 ) {
  // cat jalan aus: hilang lebih dulu di puncak butir dan di lintasan roda yang gelap
  float pudar = dot( makro, vec3( .333 ) ), sisa = smoothstep( -.02, .16, .2 + ( pudar - .5 ) * .55 - rinci.r * .55 + rinci.g * .35 );
  w = mix( makro * ( 1. + 1.15 * rinci.r ), vColor.rgb * ( .985 + .3 * rinci.r ), .3 + .7 * sisa );
}
else if ( jenis < 2.5 ) {
  w *= 1. + .5 * rinci.g;
  vec2 sel = vec2( vDunia.x - ${A.x0.toFixed(1)}, vDunia.z - ${A.z0.toFixed(1)} );
  float nat = max( garisL( sel.x, 5., .05 ), garisL( sel.y, 5., .05 ) ), bibir = max( garisL( sel.x + .05, 5., .04 ), garisL( sel.y + .05, 5., .04 ) );
  w *= 1. - .4 * nat + .06 * bibir;
}
else if ( jenis < 3.5 ) {
  float hijau = smoothstep( -.03, .05, ( makro.g - makro.r ) * 1.1 - .02 + rinci.b * .16 );
  // rumput menguning di musim gugur, tidak serempak
  float layu = uMusim * smoothstep( .015, .075, makro.g - makro.r ) * ( .7 + .6 * ( makro.g - .55 ) + .5 * rinci.g ), l = dot( w, vec3( .3, .6, .1 ) );
  w = mix( w, l * vec3( 1.2, 1., .54 ), clamp( layu, 0., .85 ) );
  w *= mix( vec3( 1. + .7 * rinci.g + .3 * rinci.r ), vec3( 1. + 1.05 * rinci.b ) + vec3( .1, 0., -.12 ) * rinci.b, hijau );
  goyah = ( rinci.rg * vec2( 1., -1. ) + rinci.ba ) * 1.5;
}
else if ( jenis < 4.5 ) w = vColor.rgb * ( 1. + .75 * rinci.a + .25 * rinci.g ) * mix( vec3( 1. ), makro / max( max( makro.r, makro.g ), makro.b ), .15 );
else w = vColor.rgb * ( 1. + .4 * rinci.g );
if ( vDunia.y < 2. && ( jenis < 1.5 || jenis > 2.5 ) ) {
  // daun gugur, atau kelopak dan bunga liar di musim semi; kepadatannya dari topeng, bentuknya dari ubin helai
  vec4 topeng = textureLod( uSerakan, vec2( vDunia.x - ${ALAS.x0.toFixed(1)}, vDunia.z - ${ALAS.z0.toFixed(1)} ) / vec2( ${(ALAS.x1 - ALAS.x0).toFixed(1)}, ${(ALAS.z1 - ALAS.z0).toFixed(1)} ), 0. );
  float semi = ( jenis > 2.5 && jenis < 3.5 ? topeng.g * .34 : 0. ) + topeng.b * .5, padat = mix( semi, topeng.r, uMusim );
  vec3 tegak = cross( dFdx( vDunia ), dFdy( vDunia ) );
  if ( padat > .02 && abs( tegak.y ) > .7 * length( tegak ) ) {
    vec2 h = textureLod( uDaun, vDunia.xz * uSkalaHelai.x, uSkalaHelai.y ).rg; float no = fract( h.g * 7.31 );
    float ada = smoothstep( -.13, .13, padat - .06 - h.g ) * step( .004, h.g );
    vec3 kelopak = topeng.b > .1 ? vec3( .93, .66, .74 ) : no < .55 ? vec3( .96 ) : no < .8 ? vec3( .95, .78, .3 ) : vec3( .9, .62, .74 );
    w = mix( w, mix( kelopak, gugur( topeng.a - .2 + .42 * no ) * 1.1, uMusim ) * ( 1. + 1.1 * ( h.r - .5 ) ), ada * mix( .8, .92, uMusim ) );
  }
}
diffuseColor.rgb = w * ${SETARA};
`
const MUKA_AO = /* glsl */ `
if ( vDunia.y < 2. ) {
  vec2 pc = texture2D( uPetaA, ( vec2( vDunia.x - ${BT[0].toFixed(1)}, ${BT[3].toFixed(1)} - vDunia.z ) + goyah ) / vec2( ${(BT[1] - BT[0]).toFixed(1)}, ${(BT[3] - BT[2]).toFixed(1)} ) ).rg;
  float buka = clamp( pc.r / .78, .5, 1. );
  reflectedLight.indirectDiffuse *= buka * mix( vec3( .88, .99, 1.09 ), vec3( 1. ), buka * pc.g );
  reflectedLight.directDiffuse *= pc.g;
}
`
const BENDA_F = /* glsl */ `
float jenis = floor( vJenis + .5 );
vec3 nD = normalize( cross( dFdx( vDunia ), dFdy( vDunia ) ) ), nA = abs( nD );
vec2 ud = nA.y > .6 ? vDunia.xz : nA.x > nA.z ? vDunia.zy : vDunia.xy;
vec3 w = vColor.rgb;
if ( jenis > .5 ) {
  vec4 rinci = texture2D( uRinci, ud * ${(1 / UBIN_RINCI).toFixed(4)}, uBias ) - .5;
  if ( jenis < 1.5 ) {
    // satu sampel saja: alur air tegak di dinding, noda lebar di muka datar
    float alir = texture2D( uRinci, nA.y > .6 ? ud * .021 : vec2( ud.x * .23, ud.y * .011 ) ).g - .5;
    w *= 1. + .3 * rinci.g - .5 * max( alir, 0. ) - .1 * smoothstep( 1.4, 0., vDunia.y ) * ( 1. - nA.y ) - .03;
  } else if ( jenis < 2.5 ) w *= 1. + .95 * rinci.r;
  else if ( jenis < 3.5 ) {
    // kaca memantulkan langit: awan lebar yang miring dan menerus dari jendela ke jendela, plus dua kilau tipis
    float miring = ud.x * .8 + ud.y, awan = texture2D( uRinci, vec2( miring, ud.y - ud.x * .3 ) * .009, 4.5 ).g - .5, k = fract( miring / 9.3 );
    float kilau = smoothstep( .1, .13, k ) * smoothstep( .3, .27, k ) + .6 * smoothstep( .34, .35, k ) * smoothstep( .4, .39, k );
    w = mix( w, vec3( .86, .95, 1. ), clamp( .16 + 1.5 * awan + .2 * kilau, 0., .62 ) );
    // fajar: sebagian jendela sudah menyala, masing-masing dengan terangnya sendiri
    if ( uFajar > .002 && nA.y < .6 ) {
      vec2 kamar = floor( ud / vec2( 1.6, 1.65 ) ); float hidup = fract( sin( dot( kamar, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
      float nyala = smoothstep( .34, .4, hidup ) * uFajar;
      w = mix( w, vec3( 1., .74, .40 ) * ( .7 + .4 * hidup ) * ( .82 + .18 * smoothstep( .1, .9, fract( ud.y / 1.65 ) ) ), nyala ); gNyala = nyala;
    }
  } else {
    // semak pangkas: isi gelap di balik kartu daun
    w = mix( w * vec3( .5, .62, .4 ), vec3( .3, .2, .07 ), uMusim * .6 ) * ( 1. + 1.4 * ( texture2D( uDaun, ud * .55 ).r - .5 ) );
  }
}
diffuseColor.rgb = w * ${SETARA};
`
const lin = (h: string) => { const c = new Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )` }
/** Warna musim gugur sepanjang 0 (masih hijau) .. 1 (cokelat merah). */
const GUGUR = /* glsl */ `
vec3 gugur( float u ) {
  u = clamp( u, 0., 1. ) * 5.;
  vec3 c = mix( ${lin('#7E9A4C')}, ${lin('#C2B24A')}, clamp( u, 0., 1. ) );
  c = mix( c, ${lin('#EBBE45')}, clamp( u - 1., 0., 1. ) ); c = mix( c, ${lin('#EC9A3A')}, clamp( u - 2., 0., 1. ) );
  c = mix( c, ${lin('#D2603A')}, clamp( u - 3., 0., 1. ) ); return mix( c, ${lin('#A4553A')}, clamp( u - 4., 0., 1. ) );
}
`
const S = ARAH_SURYA.clone().normalize(), SURYA_V = `vec3( ${S.x.toFixed(4)}, ${S.y.toFixed(4)}, ${S.z.toFixed(4)} )`
/**
 * Kartu daun. Atribut (pohon.py dan tumbuhan.ts): color = (matahari, langit, acak kartu atau rona kayu), aData = (1, kayu, lentur, ikut musim).
 * instanceColor bukan warna: (palet gugur 0..1, bagian berbunga 0..1, terang). Cahaya dan warna dihitung per verteks; fragmen hanya satu sampel.
 */
/** Terang-gelap model pohon dipanggang untuk matahari pohon.py; seluruh tanaman diputar supaya sisi terangnya menghadap ARAH_SURYA. */
const PUTAR = Math.atan2(ARAH_SURYA.z, ARAH_SURYA.x) - Math.atan2(0.62, 0.3), PUTAR_V = `mat3( ${Math.cos(PUTAR).toFixed(5)}, 0., ${Math.sin(PUTAR).toFixed(5)}, 0., 1., 0., ${(-Math.sin(PUTAR)).toFixed(5)}, 0., ${Math.cos(PUTAR).toFixed(5)} )`
const DAUN_V = /* glsl */ `
attribute vec4 aData;
uniform float uMusim; uniform float uAngin;
varying vec4 vUv; varying vec3 vA; varying vec3 vB; varying vec3 vK; varying vec3 vDunia;
${GUGUR}
float acak( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
void main() {
  vec3 sifat = vec3( .5, 0., 1. ); mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    sifat = instanceColor;
  #endif
  vec3 asal = M[ 3 ].xyz, n = normalize( mat3( M ) * ( ${PUTAR_V} * normal ) ); vec4 p = M * vec4( ${PUTAR_V} * position, 1. );
  float h = acak( floor( asal.xz * 8. ) ), h2 = fract( h * 57.31 ), kayu = aData.y, kartu = color.b;
  // tiap pohon, lalu tiap gugusan, berganti pada saatnya sendiri
  float m = smoothstep( 0., 1., clamp( uMusim * 1.7 - h * .4 - kartu * .3, 0., 1. ) ) * step( .1, aData.w ), hijauTetap = step( aData.w, .1 );

  // angin: hembusan berjalan melintasi taman, ayunan per pohon, getar per gugusan
  float hembus = .5 + .5 * sin( dot( asal.xz, vec2( .075, .05 ) ) - uAngin * .75 ), ayun = sin( uAngin * 1.25 + h * 6.283 ) + .45 * sin( uAngin * 2.7 + h2 * 6.283 + p.y * .8 );
  float lentur = aData.z * length( M[ 1 ].xyz );
  p.xz += vec2( .9, .45 ) * lentur * ( .05 + .1 * hembus ) * ( ayun + .8 * hembus ); p.y += ( 1. - kayu ) * lentur * .05 * sin( uAngin * 4.1 + kartu * 40. );

  vec2 sel = floor( uv * vec2( ${KOLOM}., ${BARIS}. ) ), u = uv; float tipis = 0., rumput = step( ${SEL.rumput}. - .5, sel.x + sel.y * ${KOLOM}. );
  if ( kayu < .5 ) {
    // musim gugur: sebagian gugusan rontok lebih dulu, di sebagian pohon lebih banyak
    tipis = smoothstep( 0., .22, m * ( .08 + .5 * h2 ) * smoothstep( .7, 1., aData.w ) - kartu ) * ( 1. - rumput );
    if ( rumput > .5 ) { if ( sifat.y > .5 ) u.x += ${SEL.bunga - SEL.rumput}. / ${KOLOM}.; }
    else if ( fract( kartu * 7.3 ) < sifat.y ) {
      // kembang mengecil hilang, lalu daun tumbuh di tempatnya
      if ( m < .5 ) u = ( fract( uv * vec2( ${KOLOM}., ${BARIS}. ) ) + vec2( ${SEL.kembang % KOLOM}., ${Math.floor(SEL.kembang / KOLOM)}. ) ) / vec2( ${KOLOM}., ${BARIS}. );
      tipis = max( tipis, m < .5 ? smoothstep( .12, .5, m ) : 1. - smoothstep( .5, .85, m ) );
    }
  }
  vUv = vec4( u, tipis, kayu );

  float nl = dot( n, ${SURYA_V} ), surya = color.r * ( max( 0., nl * .8 + .2 ) * .92 + max( 0., -nl ) * .2 * ( 1. - kayu ) );
  vec3 cahaya = ( ( .24 + .52 * color.g ) * ( .84 + .16 * n.y ) * vec3( .9, 1., 1.06 ) + surya * mix( vec3( 1.1, 1.02, .84 ), vec3( 1.24, 1.02, .7 ), uMusim ) ) * sifat.z;
  if ( kayu > .5 ) { vA = mix( ${lin('#8C705A')}, ${lin('#EDEBE4')}, kartu ) * cahaya; vB = vec3( uv.x, p.y, h ); vK = vec3( kartu ); }
  else {
    vec3 a = mix( ${lin('#8AB26A')}, ${lin('#6A9E5E')}, h2 ), b = mix( ${lin('#B6D388')}, ${lin('#98C67C')}, h2 );
    a = mix( a, ${lin('#55835A')}, hijauTetap ); b = mix( b, ${lin('#86AE72')}, hijauTetap );
    float w = sifat.x + ( kartu - .5 ) * .2; vec3 ga = gugur( w - .05 ), gb = gugur( w + .14 );
    if ( rumput > .5 ) { a = ${lin('#7FAE5E')}; b = ${lin('#A8CC78')}; ga = mix( ${lin('#B9A560')}, ${lin('#A99255')}, h2 ); gb = ${lin('#DBC587')}; }
    vA = mix( a, ga, m ) * cahaya; vB = mix( b, gb, m ) * cahaya;
    vec3 k = rumput > .5 ? ( h2 < .4 ? ${lin('#FFFFFF')} : h2 < .62 ? ${lin('#FFD968')} : h2 < .84 ? ${lin('#F3A9C4')} : ${lin('#9CC8F0')} ) : ${lin('#F2B4C8')};
    vK = mix( k, ${lin('#A47C48')}, m * rumput ) * ( cahaya * .75 + .3 );
  }
  vDunia = p.xyz; gl_Position = projectionMatrix * viewMatrix * p;
}
`
const DAUN_F = pasangSuasana(/* glsl */ `varying vec3 vDunia;
uniform sampler2D uGugus; uniform sampler2D uDaun; uniform float uSerat; uniform float uBias;
varying vec4 vUv; varying vec3 vA; varying vec3 vB; varying vec3 vK;
void main() {
  #include <clipping_planes_fragment>
  vec4 t = texture2D( uGugus, vUv.xy, uBias );
  if ( vUv.w > .5 ) {
    float serat = textureLod( uDaun, vK.x > .7 ? vec2( vB.x * .1, vB.y * .42 + vB.z ) : vec2( vB.x * .7 + vB.z, vB.y * .16 ), uSerat ).r - .5;
    gl_FragColor = vec4( vA * ( vK.x > .7 ? 1. - .6 * smoothstep( .12, .2, serat ) : 1. + 1.3 * serat ), 1. );
  } else {
    float batas = .5 + .5 * vUv.z, a = clamp( ( t.a - batas ) / max( fwidth( t.a ), .02 ) + .5, 0., 1. ) * step( vUv.z, .98 );
    if ( a < .1 ) discard;
    vec3 c = mix( mix( vA, vB, t.g ), mix( vK, vec3( max( vK.r, max( vK.g, vK.b ) ) ), .75 * t.g ), t.b );
    gl_FragColor = vec4( c * ( .42 + 1.25 * t.r ), a );
  }
  #include <colorspace_fragment>
}
`)
/** Daun dan kelopak yang jatuh: letaknya fungsi murni dari uAngin, berulang tanpa loncatan karena mengecil di kedua ujung. aAsal = titik lepas dan musimnya, aAcak = empat angka acak. */
const JATUH_V = /* glsl */ `
attribute vec4 aAsal; attribute vec4 aAcak;
uniform float uMusim; uniform float uAngin; uniform float uHelai;
varying vec2 vU; varying vec3 vC; varying vec3 vDunia;
${GUGUR}
void main() {
  float lama = 7. + 6. * aAcak.x, t = fract( uAngin / lama + aAcak.y ), jatuh = min( 1., t / .82 ), y = mix( aAsal.y, .06, jatuh ), s = 1. - jatuh;
  float besar = uHelai * ( .8 + .5 * aAcak.z ) * smoothstep( 0., .07, t ) * ( 1. - smoothstep( .92, 1., t ) ), daun = step( .5, aAsal.w );
  besar *= mix( .62 * ( 1. - smoothstep( .25, .6, uMusim ) ), smoothstep( .35, .9, uMusim ), daun );
  float g = uAngin * ( .9 + aAcak.z ) + aAcak.w * 6.283, putar = g * 1.7 * step( .001, s ) , diam = smoothstep( 0., .06, s );
  vec3 p = vec3( aAsal.x, y, aAsal.z ) + vec3( .9, 0., .45 ) * ( .8 + 3.2 * aAcak.w * aAcak.w ) * jatuh * jatuh + vec3( cos( g ), 0., sin( g * .8 ) ) * .55 * diam * jatuh;
  // helai berayun seperti perahu lalu rebah di tanah
  float a = aAcak.w * 6.283 + putar * .35 * diam, k = sin( g * 1.9 ) * 1.1 * diam;
  vec3 x = vec3( cos( a ), 0., sin( a ) ), z = vec3( -sin( a ) * cos( k ), sin( k ), cos( a ) * cos( k ) );
  p += ( x * position.x + z * position.y ) * besar;
  float perempat = floor( aAcak.z * 4. );
  vU = ( ( position.xy + .5 + vec2( mod( perempat, 2. ), floor( perempat * .5 ) ) ) * .5 + vec2( ${SEL.helai % KOLOM}., ${Math.floor(SEL.helai / KOLOM)}. ) ) / vec2( ${KOLOM}., ${BARIS}. );
  vC = mix( mix( ${lin('#F5BFD0')}, ${lin('#FFF6F8')}, aAcak.x ), gugur( .3 + .62 * fract( aAcak.x * 9.7 ) ) * 1.08, daun ) * ( .84 + .22 * abs( cos( k ) ) );
  vDunia = p; gl_Position = besar < .001 ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( p, 1. );
}
`
const JATUH_F = pasangSuasana(/* glsl */ `varying vec3 vDunia;
uniform sampler2D uGugus; varying vec2 vU; varying vec3 vC;
void main() {
  vec4 t = texture2D( uGugus, vU ); float a = clamp( ( t.a - .3 ) / max( fwidth( t.a ), .02 ) + .5, 0., 1. ); if ( a < .1 ) discard;
  gl_FragColor = vec4( vC * ( .5 + 1.1 * t.r ), a );
  #include <colorspace_fragment>
}
`)

export interface BahanLuar { muka: Material; benda: Material; daun: Material; /** daun dan kelopak yang jatuh */ jatuh: Material; /** musim, angin, dan kerapatan piksel; cukup dipanggil satu bagian tiap frame */ suasana(b: Pick<Bingkai, 'musim' | 'angin' | 'ppm'>): void; lepas(): void }
interface Simpan extends BahanLuar { pemakai: number }
const simpanan = new WeakMap<Alat['bahan'], Simpan>()

/** Satu set bahan dan tekstur untuk semua bagian luar yang memakai `alat.bahan` yang sama; dibuang saat pemakai terakhir melepas. */
export function pinjamBahanLuar(alat: Alat): BahanLuar {
  const ada = simpanan.get(alat.bahan)
  if (ada) { ada.pemakai++; return ada }
  const rendah = alat.mutu === 'rendah' || layarKecil(), putih = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); putih.needsUpdate = true
  const tekstur = muatTeksturLuar(rendah), { rinci, daun, gugus, serakan, makro } = tekstur, nDaun = ukuranLuar(rendah).daun
  alat.tunggu?.(tekstur.siap)
  const u: Record<string, IUniform> = { uMakro: { value: makro }, uRinci: { value: rinci }, uDaun: { value: daun }, uPetaA: { value: petaTapak(alat, putih) }, uLayang: { value: MAKRO.lajur - LAJUR_MAKRO.x0 }, uGugus: { value: gugus }, uSerakan: { value: serakan }, uMusim: { value: 0 }, uAngin: { value: 0 }, uSkalaHelai: { value: new Vector2(0.3, 0) }, uSerat: { value: 0 }, uHelai: { value: 0.3 }, uBias }
  const buat = (nama: string, kepala: string, warna: string, ao: string) => {
    const m = new MeshLambertMaterial({ vertexColors: true }); m.name = nama
    m.customProgramCacheKey = () => nama
    m.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms) => {
      Object.assign(sh.uniforms, u, uniformSuasana)
      sh.vertexShader = UMUM_V + sh.vertexShader.replace('#include <color_vertex>', 'vColor = vec4( color.rgb, 1. );').replace('#include <project_vertex>', DUNIA_V)
      sh.fragmentShader = `varying vec3 vDunia; varying vec4 vData; varying float vJenis; float gNyala = 0.;\n${SUASANA}${kepala}${sh.fragmentShader}`
        .replace('#include <color_fragment>', warna).replace('#include <aomap_fragment>', ao)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ngNyala = max( gNyala, vData.z ); totalEmissiveRadiance += diffuseColor.rgb * vData.z; diffuseColor.rgb *= 1. - vData.z;')
        .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = suasana( gl_FragColor.rgb, vDunia, gNyala );\n#include <colorspace_fragment>')
    }
    return m
  }
  const muka = buat('luar-muka', `uniform sampler2D uMakro; uniform sampler2D uRinci; uniform sampler2D uPetaA; uniform float uLayang;\nuniform sampler2D uSerakan; uniform sampler2D uDaun; uniform float uMusim; uniform vec2 uSkalaHelai; uniform float uBias;\n${GARIS}${GUGUR}`, MUKA_F, MUKA_AO)
  const benda = buat('luar-benda', 'uniform sampler2D uRinci; uniform sampler2D uDaun; uniform float uMusim; uniform float uBias;\n', BENDA_F, `// sisi teduh menerima pantulan langit dan tanah yang pucat: sedikit lebih terang dan sejuk, bukan abu mati
reflectedLight.indirectDiffuse *= vData.x * mix( vec3( 1.05, 1.09, 1.12 ), vec3( 1. ), clamp( reflectedLight.directDiffuse.g * 5. / max( diffuseColor.g, .05 ), 0., 1. ) );`)
  /** Tepi daun dihaluskan MSAA lewat alphaToCoverage; alfa kanvas dibiarkan 1 supaya halaman di belakangnya tidak tembus. */
  const kartu = (nama: string, vertexShader: string, fragmentShader: string, vertexColors: boolean) => {
    const m = new ShaderMaterial({ vertexShader, fragmentShader, vertexColors, side: DoubleSide, alphaToCoverage: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor })
    m.name = nama; m.customProgramCacheKey = () => nama; m.onBeforeCompile = (sh) => { sh.uniforms = { ...u, ...uniformSuasana } } // bukan ke m.uniforms: salinan bahan (Pudar) akan ikut menggandakan teksturnya
    return m
  }
  const tajuk = kartu('luar-daun', DAUN_V, DAUN_F, true), jatuh = kartu('luar-jatuh', JATUH_V, JATUH_F, false)
  const s: Simpan = {
    pemakai: 1, muka, benda, daun: tajuk, jatuh,
    suasana(b) {
      u.uMusim!.value = b.musim * b.musim * (3 - 2 * b.musim); u.uAngin!.value = b.angin
      // Kamera ortografik: tingkat mip sama di seluruh layar, jadi cukup dihitung di sini. Helai di tanah dibesarkan dari jauh supaya tetap berbintik.
      const helai = b.ppm < 24 ? 0.2 : b.ppm < 55 ? 0.32 : 0.55
      ;(u.uSkalaHelai!.value as Vector2).set(helai, Math.max(0, Math.log2((nDaun * helai * 1.25) / b.ppm))); u.uSerat!.value = Math.max(0, Math.log2((nDaun * 0.16) / b.ppm)); u.uHelai!.value = Math.min(0.72, Math.max(0.34, 8.5 / b.ppm))
    },
    lepas() { if (--s.pemakai > 0) return; simpanan.delete(alat.bahan); for (const m of [muka, benda, tajuk, jatuh]) m.dispose(); tekstur.buang(); putih.dispose() },
  }
  simpanan.set(alat.bahan, s)
  return s
}
/** Peta cahaya tapak milik bahan.ts, dibaca dari uniform bahan 'tanah'. Bila tidak ada, tanah tampil tanpa bayangan panggang. */
function petaTapak(alat: Alat, cadangan: Texture): Texture {
  const sh = { uniforms: {} as Record<string, IUniform>, vertexShader: '', fragmentShader: '' }
  try { alat.bahan.ambil('tanah').onBeforeCompile(sh as unknown as WebGLProgramParametersWithUniforms, alat.renderer) } catch { /* pakai cadangan */ }
  return (sh.uniforms.uPetaA?.value as Texture | undefined) ?? cadangan
}

/**
 * Menyisipkan warna tambahan ke salinan bahan bersama (cat kendaraan, pesawat). `vLok` = posisi di ruang model, `vNLok` = normalnya.
 * Potongan boleh mengubah `diffuseColor` dan `roughnessFactor`.
 */
export function rincikan(m: MeshStandardMaterial, kunci: string, potongan: string): MeshStandardMaterial {
  const lama = m.onBeforeCompile, k = m.customProgramCacheKey()
  m.customProgramCacheKey = () => `${k}-${kunci}`
  m.onBeforeCompile = (sh, r) => {
    lama.call(m, sh, r)
    sh.vertexShader = 'varying vec3 vLok; varying vec3 vNLok;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLok = position; vNLok = normal;')
    sh.fragmentShader = `varying vec3 vLok; varying vec3 vNLok;\n${GARIS}${sh.fragmentShader}`.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${potongan}`)
  }
  return m
}
/** Kaca bergradasi dengan kilau miring, cat mengilap, debu di kaki. */
export const RINCI_KENDARAAN = /* glsl */ `
if ( vData.y < .5 && abs( vData.w - .25 ) < .03 ) {
  float s = abs( vNLok.z ) > .5 ? vLok.x : vLok.z * 1.4, k = fract( ( s + vLok.y * .75 ) / 1.7 ), kilau = smoothstep( .1, .14, k ) * smoothstep( .36, .32, k ) + .7 * smoothstep( .43, .45, k ) * smoothstep( .52, .5, k );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .2, .42, .54 ), .1 + .5 * kilau + .25 * max( vNLok.y, 0. ) );
  roughnessFactor = .12;
  // kabin yang lampunya menyala saat fajar
  if ( uFajar > .002 ) { diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .5, .42, .3 ), .35 * uFajar ); gNyala = .25 * uFajar; }
} else if ( vData.y > .5 ) {
  vec3 nl = normalize( vNLok );
  roughnessFactor = .22;
  // cakrawala terpantul di sisi badan: terang di atas garis bahu, gelap di bawahnya
  diffuseColor.rgb *= mix( 1., mix( .8, 1.04, smoothstep( .28, .95, vLok.y ) ), 1. - abs( nl.y ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .62, .6, .55 ), .28 * smoothstep( .46, .2, vLok.y ) );
}
`
/** Garis panel, sekat sayap, dan livery putih-biru rekaan. */
export const RINCI_PESAWAT = /* glsl */ `
bool badan = abs( vLok.z ) < 2.03 && vLok.x < 37. && vLok.y > 1.8 && vLok.y < 6.3 && ( vLok.x > 26. || length( vec2( vLok.y - 3.92, vLok.z ) ) > min( 1.6, vLok.x * .4 ) );
bool cerah = diffuseColor.r > .7 && diffuseColor.b > .7;
if ( cerah ) {
  float jauh = clamp( 1.5 - fwidth( vLok.x ) * 14., 0., 1. );
  if ( badan && abs( vNLok.y ) < ( vLok.x > 31. ? .96 : .995 ) ) {
    float naik = smoothstep( 21., 35., vLok.x ), y0 = 3.38 + 2.7 * naik * naik, tebal = .13 + 1.1 * naik, d = fwidth( vLok.y ) * .7 + .004;
    float perut = 1. - smoothstep( y0 - tebal - d, y0 - tebal + d, vLok.y ), pita = ( 1. - perut ) * ( 1. - smoothstep( y0 + tebal - d, y0 + tebal + d, vLok.y ) );
    float tipis = smoothstep( y0 + tebal + .09 - d, y0 + tebal + .09 + d, vLok.y ) * ( 1. - smoothstep( y0 + tebal + .17 - d, y0 + tebal + .17 + d, vLok.y ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .66, .74, .79 ), perut * .55 );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( .028, .274, .597 ), vec3( .156, .565, .871 ), smoothstep( -.4, .6, ( vLok.y - y0 ) / tebal ) ), pita );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .156, .565, .871 ), tipis );
    float panel = max( garisL( vLok.x - .6, 2.1, .02 ), garisL( atan( vLok.y - 3.92, abs( vLok.z ) ) * 1.98, 1.04, .016 ) );
    diffuseColor.rgb *= 1. - .3 * jauh * panel;
  } else if ( abs( vLok.z ) > 2. ) {
    float sayap = abs( vLok.z ), miring = vLok.x - sayap * .5;
    diffuseColor.rgb *= 1. - .24 * jauh * max( garisL( sayap, 1.7, .022 ), garisL( miring, 1.45, .02 ) );
    diffuseColor.rgb *= .96 + .06 * step( .5, fract( floor( sayap / 1.7 ) * .37 + floor( miring / 1.45 ) * .61 ) );
  }
  roughnessFactor = .24;
} else if ( uFajar > .002 && badan && diffuseColor.b > diffuseColor.r ) {
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1., .8, .5 ), uFajar ); gNyala = uFajar;
}
`
