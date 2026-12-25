import { DataTexture, MeshLambertMaterial, type IUniform, type Material, type MeshStandardMaterial, type Texture, type WebGLProgramParametersWithUniforms } from 'three'
import { denah } from '../denah'
import { layarKecil } from '../mutu'
import { BATAS } from '../peta'
import type { Alat } from '../tipe'
import { ALAS } from './terrain'
import { MAKRO, UBIN_RINCI } from './lukis-luar'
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
float jenis = floor( vJenis + .5 );
vec2 pm = vDunia.y > 3. ? vec2( vDunia.z - ${ALAS.z0.toFixed(1)}, vDunia.x + uLayang ) : vDunia.xz - vec2( ${ALAS.x0.toFixed(1)}, ${ALAS.z0.toFixed(1)} );
vec3 makro = texture2D( uMakro, pm / vec2( ${MAKRO.lebar.toFixed(1)}, ${MAKRO.tinggi.toFixed(1)} ) ).rgb;
vec4 rinci = texture2D( uRinci, vDunia.xz * ${(1 / UBIN_RINCI).toFixed(4)} ) - .5;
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
  w *= mix( vec3( 1. + .7 * rinci.g + .3 * rinci.r ), vec3( 1. + 1.05 * rinci.b ) + vec3( .1, 0., -.12 ) * rinci.b, hijau );
}
else if ( jenis < 4.5 ) w = vColor.rgb * ( 1. + .75 * rinci.a + .25 * rinci.g ) * mix( vec3( 1. ), makro / max( max( makro.r, makro.g ), makro.b ), .15 );
else w = vColor.rgb * ( 1. + .4 * rinci.g );
diffuseColor.rgb = w * ${SETARA};
`
const MUKA_AO = /* glsl */ `
if ( vDunia.y < 2. ) {
  vec2 pc = texture2D( uPetaA, vec2( vDunia.x - ${BT[0].toFixed(1)}, ${BT[3].toFixed(1)} - vDunia.z ) / vec2( ${(BT[1] - BT[0]).toFixed(1)}, ${(BT[3] - BT[2]).toFixed(1)} ) ).rg;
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
  vec4 rinci = texture2D( uRinci, ud * ${(1 / UBIN_RINCI).toFixed(4)} ) - .5;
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
  } else w *= 1. + 1.2 * ( texture2D( uDaun, ud * .55 ).r - .5 );
}
diffuseColor.rgb = w * ${SETARA};
`
const DAUN_V = /* glsl */ `
bool batang = color.r > color.g; vBatang = batang ? 1. : 0.;
vColor = vec4( color.rgb, 1. );
#ifdef USE_INSTANCING_COLOR
  if ( !batang ) vColor.rgb *= instanceColor.rgb;
#endif
`
const DAUN_F = /* glsl */ `
vec3 nA = abs( vArah );
vec2 ud = nA.y > nA.x && nA.y > nA.z ? vDunia.xz : nA.x > nA.z ? vDunia.zy : vDunia.xy;
float helai = texture2D( uDaun, ud * ( vBatang > .5 ? vec2( .9, .16 ) : vec2( .62 ) ) ).r - .5;
// atas kekuningan dan terang, bawah dan sisi dalam lebih gelap kebiruan
vec3 rona = vBatang > .5 ? vec3( 1. + .9 * helai ) : mix( vec3( .66, .78, .8 ), vec3( 1.1, 1.08, .97 ), smoothstep( -.75, .95, vArah.y ) ) * ( 1. + 1.25 * helai );
diffuseColor.rgb = vColor.rgb * rona * ${SETARA};
`

export interface BahanLuar { muka: Material; benda: Material; daun: Material; lepas(): void }
interface Simpan extends BahanLuar { pemakai: number }
const simpanan = new WeakMap<Alat['bahan'], Simpan>()

/** Satu set bahan dan tekstur untuk semua bagian luar yang memakai `alat.bahan` yang sama; dibuang saat pemakai terakhir melepas. */
export function pinjamBahanLuar(alat: Alat): BahanLuar {
  const ada = simpanan.get(alat.bahan)
  if (ada) { ada.pemakai++; return ada }
  const rendah = alat.mutu === 'rendah' || layarKecil(), putih = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); putih.needsUpdate = true
  const tekstur = muatTeksturLuar(rendah), { rinci, daun, makro } = tekstur
  alat.tunggu?.(tekstur.siap)
  const u: Record<string, IUniform> = { uMakro: { value: makro }, uRinci: { value: rinci }, uDaun: { value: daun }, uPetaA: { value: petaTapak(alat, putih) }, uLayang: { value: MAKRO.lajur - LAJUR_MAKRO.x0 } }
  const buat = (nama: string, kepala: string, warna: string, ao: string, rangkaV = '', deklarasi = '') => {
    const m = new MeshLambertMaterial({ vertexColors: true }); m.name = nama
    m.customProgramCacheKey = () => nama
    m.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms) => {
      Object.assign(sh.uniforms, u)
      sh.vertexShader = UMUM_V + deklarasi + sh.vertexShader.replace('#include <color_vertex>', rangkaV || 'vColor = vec4( color.rgb, 1. );').replace('#include <project_vertex>', DUNIA_V + (deklarasi ? 'vArah = normalize( ( modelMatrix * vec4( objekN( objectNormal ), 0. ) ).xyz );' : ''))
      sh.fragmentShader = `varying vec3 vDunia; varying vec4 vData; varying float vJenis;\n${deklarasi.replace(/vec3 objekN[^]*$/, '')}${kepala}${sh.fragmentShader}`
        .replace('#include <color_fragment>', warna).replace('#include <aomap_fragment>', ao)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vData.z; diffuseColor.rgb *= 1. - vData.z;')
    }
    return m
  }
  const muka = buat('luar-muka', `uniform sampler2D uMakro; uniform sampler2D uRinci; uniform sampler2D uPetaA; uniform float uLayang;\n${GARIS}`, MUKA_F, MUKA_AO)
  const benda = buat('luar-benda', 'uniform sampler2D uRinci; uniform sampler2D uDaun;\n', BENDA_F, `// sisi teduh menerima pantulan langit dan tanah yang pucat: sedikit lebih terang dan sejuk, bukan abu mati
reflectedLight.indirectDiffuse *= vData.x * mix( vec3( 1.05, 1.09, 1.12 ), vec3( 1. ), clamp( reflectedLight.directDiffuse.g * 5. / max( diffuseColor.g, .05 ), 0., 1. ) );`)
  const tajuk = buat('luar-daun', 'uniform sampler2D uDaun;\n', DAUN_F, 'reflectedLight.indirectDiffuse *= vData.x;', DAUN_V, `varying vec3 vArah; varying float vBatang;
vec3 objekN( vec3 n ) {
  #ifdef USE_INSTANCING
    return mat3( instanceMatrix ) * n;
  #else
    return n;
  #endif
}
`)
  const s: Simpan = {
    pemakai: 1, muka, benda, daun: tajuk,
    lepas() { if (--s.pemakai > 0) return; simpanan.delete(alat.bahan); for (const m of [muka, benda, tajuk]) m.dispose(); tekstur.buang(); putih.dispose() },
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
}
`
