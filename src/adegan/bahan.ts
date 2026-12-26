import {
  BackSide, BufferAttribute, Color, DataTexture, Float32BufferAttribute, FrontSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Scene, SphereGeometry, Vector4, type BufferGeometry, type IUniform, type Material, type Object3D, type ShaderMaterial, type Texture, type WebGLCubeRenderTarget, type WebGLProgramParametersWithUniforms, type WebGLRenderer,
} from 'three'
import { GANTI_KILAP } from './cahaya'
import { jeda } from './cicil'
import { TAPAK, Y_LANTAI2 } from './denah'
import { BATAS, buatPeta, type PetaCahaya } from './peta'
import { layarKecil } from './mutu'
import { SUASANA, siapkanPetaLampu, uniformSuasana } from './suasana'
import { LAPIS, muatTeksturBahan, SISI_TERASO, teksturAlur, uTajam } from './tekstur'
import type { Bahan, Mutu, NamaBahan } from './tipe'

/*
 * Cara memakai:
 * - Semua pola (nat, butir) dihitung dari koordinat dunia, jadi UV tidak wajib. Pengecualian: 'karet' memakai UV dalam meter, u searah ban;
 *   geser dengan `material.map.offset.x`.
 * - Geometri dari aset.ts membawa `color` dan `aData` (AO, topeng warna instance, menyala, kekasaran). Bila ada, warna dan kekasarannya
 *   berasal dari geometri dan warna bahan diabaikan; pakai 'dinding' untuk model campuran, 'cat' atau 'pesawat' untuk yang berkilap.
 * - Geometri biasa boleh memakai atribut `color` sendiri (dikalikan warna bahan) dan `instanceColor`.
 * - Atribut `aBahan` (u8, nomor KELAS) memberi relief, butir, dan kilap menurut jenis bendanya: baja disikat, kain, kayu, dan seterusnya. Pasang
 *   dengan `tandai(geometri)`. Polanya menempel pada koordinat benda, jadi ikut bergerak. Tanpa atribut itu benda tampil polos seperti semula.
 * - Jangan mengubah bahan bersama. Butuh varian: `ambil(nama).clone()`, sisipan shader di berkas ini ikut tersalin, dan pemanggil yang membuangnya.
 */

type Jenis = 'lantai' | 'dinding' | 'tanah' | 'daun' | 'kaca' | 'sikat' | 'kain' | 'polos'
interface Resep {
  jenis: Jenis; warna: string; kasar: number; logam?: number
  /** kekuatan pantulan lingkungan; 0 = tanpa */
  kilap?: number
  /** tanah: jarak nat (m), kuat butir, kuat derau lebar */
  tanah?: readonly [nat: number, butir: number, lebar: number]
}

export const RESEP: Readonly<Record<NamaBahan, Resep>> = {
  lantai: { jenis: 'lantai', warna: '#FFFFFF', kasar: 0.45 },
  dinding: { jenis: 'dinding', warna: '#FFFFFF', kasar: 0.7 },
  trim: { jenis: 'polos', warna: '#6EC6F0', kasar: 0.4 },
  kaca: { jenis: 'kaca', warna: '#CBEAFA', kasar: 0.05, kilap: 0.25 },
  baja: { jenis: 'sikat', warna: '#D8E2E9', kasar: 0.35, logam: 0.8, kilap: 1 },
  karet: { jenis: 'polos', warna: '#73899A', kasar: 0.7 },
  kain: { jenis: 'kain', warna: '#FFFFFF', kasar: 0.85 },
  koper: { jenis: 'polos', warna: '#FFFFFF', kasar: 0.4 },
  cat: { jenis: 'polos', warna: '#FFFFFF', kasar: 0.25, kilap: 0.25 },
  pesawat: { jenis: 'polos', warna: '#FFFFFF', kasar: 0.25, kilap: 0.25 },
  aspal: { jenis: 'tanah', warna: '#D3DCE1', kasar: 0.9, tanah: [0, 0.03, 0.02] },
  apron: { jenis: 'tanah', warna: '#EDF2F4', kasar: 0.85, tanah: [5, 0.02, 0.01] },
  tanah: { jenis: 'tanah', warna: '#EDF3F0', kasar: 1, tanah: [0, 0.012, 0.02] },
  daun: { jenis: 'daun', warna: '#93BF9A', kasar: 0.9 },
}

/* ------------------------------------------------------------------ kelas rinci */

export const KELAS = { polos: 0, panel: 1, baja: 2, ban: 3, kain: 4, plastik: 5, kayu: 6, karpet: 7, tanah: 8, bilah: 9, anakTangga: 10, koper: 11, rambut: 12, karet: 13, semak: 14 } as const
export type Kelas = (typeof KELAS)[keyof typeof KELAS]
/** Per kelas: lapis relief, ulangan per meter, kuat relief, kuat terang; lalu kuat kekasaran, logam, kilap, 1 = pola diputar 90 derajat. */
const RINCI: readonly (readonly [readonly [number, number, number, number], readonly [number, number, number, number]])[] = [
  [[0, 1, 0, 0], [0, 0, 0, 0]],
  [[LAPIS.panel, 1, 0.16, 0.035], [0.2, 0, 0, 0]],
  [[LAPIS.sikat, 1.8, 0.13, 0.2], [0.35, 0.65, 1, 0]],
  [[LAPIS.karet, 1.6, 0.8, 0.34], [0.3, 0, 0.35, 0]],
  [[LAPIS.kain, 1.9, 0.8, 0.18], [0, 0, 0, 0]],
  [[LAPIS.butir, 2.2, 0.22, 0.08], [0.3, 0, 0.9, 0]],
  [[LAPIS.kayu, 0.9, 0.5, 0.42], [0.2, 0, 0.6, 0]],
  [[LAPIS.gumpal, 2.6, 0.9, 0.24], [0, 0, 0, 0]],
  [[LAPIS.gumpal, 2.5, 1, 0.6], [0, 0, 0, 0]],
  [[LAPIS.bilah, 1.6, 0.6, 0.3], [0.1, 0, 0.3, 0]],
  [[LAPIS.bilah, 2.2, 0.9, 0.6], [0.2, 0.45, 0.8, 1]],
  [[LAPIS.butir, 2.4, 0.6, 0.14], [0.35, 0, 1, 0]],
  [[LAPIS.sikat, 3, 0.9, 0.4], [0.2, 0, 0.5, 1]],
  [[LAPIS.butir, 2, 0.6, 0.16], [0.2, 0, 0.4, 0]],
  [[LAPIS.gumpal, 1.3, 1.1, 0.55], [0, 0, 0, 0]],
]
export const JUMLAH_KELAS = RINCI.length

/** Peta warna ke kelas. Warna yang tidak terdaftar menjadi plastik. */
const KELAS_WARNA: readonly (readonly [string, Kelas])[] = [
  ['#D8E2E9', KELAS.baja], ['#2B3940', KELAS.karet], ['#73899A', KELAS.ban], ['#E9D9C4', KELAS.kayu], ['#FFFFFF', KELAS.panel], ['#FAFCFE', KELAS.panel], ['#F3F8FB', KELAS.panel],
  ['#8A7564', KELAS.tanah], ['#9FB0B8', KELAS.anakTangga], ['#D6E4EE', KELAS.karpet], ['#E3F4FD', KELAS.karpet], ['#93BF9A', KELAS.semak],
]
const KELAS_ORANG: readonly (readonly [string, Kelas])[] = [['#2B3940', KELAS.rambut], ['#D9A982', KELAS.polos]]
const linier = (d: readonly (readonly [string, Kelas])[]) => d.map(([h, k]) => { const c = new Color(h); return [c.r, c.g, c.b, k] as const })
const DAFTAR_BENDA = linier(KELAS_WARNA), DAFTAR_ORANG = linier(KELAS_ORANG)
function cari(d: ReturnType<typeof linier>, r: number, g: number, b: number, lain: Kelas): Kelas {
  for (const x of d) if (Math.abs(x[0] - r) + Math.abs(x[1] - g) + Math.abs(x[2] - b) < 0.02) return x[3]
  return lain
}
export const kelasBenda = (r: number, g: number, b: number): Kelas => cari(DAFTAR_BENDA, r, g, b, KELAS.plastik)

/** Memasang `aBahan` menurut warna verteks. `orang`: baju dan celana kain; `koper`: bagian berwarna instance menjadi cangkang. Yang menyala tetap polos. */
export function tandai<G extends BufferGeometry | null>(g: G, untuk: 'benda' | 'orang' | 'koper' | 'ransel' = 'benda', nama = ''): G {
  const c = g?.getAttribute('color')
  if (!g || !c || g.getAttribute('aBahan')) return g
  const d = g.getAttribute('aData'), k = new Uint8Array(c.count)
  for (let i = 0; i < c.count; i++) {
    if (d && d.getZ(i) > 0.1) continue
    const x = c.getX(i), y = c.getY(i), z = c.getZ(i), topeng = !!d && d.getY(i) > 0.5
    k[i] = untuk === 'orang' ? cari(DAFTAR_ORANG, x, y, z, KELAS.kain) : topeng && untuk !== 'benda' ? (untuk === 'koper' ? KELAS.koper : KELAS.kain) : topeng ? KELAS.plastik : kelasBenda(x, y, z)
  }
  g.setAttribute('aBahan', new BufferAttribute(k, 1))
  if (untuk === 'orang' && d) tandaiTubuh(g, nama)
  return g
}

/** Isi aData.y untuk bagian tubuh yang warnanya berbeda tiap orang (dibaca orang.ts). Di atas 0,5 tetap berarti baju. */
export const TUBUH_BEDA = { kulit: 0.1, rambut: 0.2, hijab: 0.3, celana: 0.4, topi: 0.46 } as const
const WARNA_TUBUH = (['#D9A982', '#C99A7B', '#2B3940', '#2B5D8A', '#6EC6F0'] as const).map((h) => new Color(h))
/** Petugas berseragam: hanya kulit dan rambutnya yang berbeda. */
function tandaiTubuh(g: BufferGeometry, nama: string): void {
  const c = g.getAttribute('color'), d = g.getAttribute('aData'), p = g.getAttribute('position'), seragam = nama === 'petugas'
  for (let i = 0; i < c.count; i++) {
    if (d.getY(i) > 0.05) continue
    const n = WARNA_TUBUH.findIndex((w) => Math.abs(c.getX(i) - w.r) + Math.abs(c.getY(i) - w.g) + Math.abs(c.getZ(i) - w.b) < 0.03), y = p.getY(i)
    const k = n === 0 || n === 1 ? TUBUH_BEDA.kulit : n === 2 && y > 1.15 ? (nama === 'orang-hijab' ? TUBUH_BEDA.hijab : TUBUH_BEDA.rambut) : seragam ? 0 : n === 3 ? TUBUH_BEDA.celana : n === 4 && y > 1.4 ? TUBUH_BEDA.topi : 0
    if (k) d.setY(i, k)
  }
}

const VERTEKS_ATAS = /* glsl */ `
attribute vec4 aData;
#ifdef RINCI
  attribute float aBahan;
  uniform vec4 uKelas[ ${JUMLAH_KELAS * 2} ];
  varying vec3 vObjek;
  varying vec3 vNObjek;
  // Sengaja tanpa kata flat: di ANGLE D3D11 kata itu menambah belasan milidetik
  varying vec4 vKa;
  varying vec4 vKb;
#endif
varying vec3 vDunia;
varying vec4 vData;
#ifdef J_DAUN
  varying vec3 vRona;
#endif
`
// Atribut yang tidak ada bernilai (0,0,0,1) di WebGL. AO dari aset.ts selalu > 0, jadi AO 0 berarti "geometri tanpa aData".
const VERTEKS_WARNA = /* glsl */ `
#ifdef RINCI
  int kelas = int( aBahan + .5 );
  vKa = uKelas[ kelas * 2 ]; vKb = uKelas[ kelas * 2 + 1 ];
  vObjek = position; vNObjek = normal;
#endif
bool adaData = aData.x > 0.;
vData = adaData ? aData : vec4( 1., 1., 0., -1. );
vColor = vec4( !adaData && color.r + color.g + color.b == 0. ? vec3( 1. ) : color.rgb, 1. );
#ifdef USE_INSTANCING_COLOR
  vColor.rgb *= mix( vec3( 1. ), instanceColor.rgb, vData.y );
#endif
`
const VERTEKS_DUNIA = /* glsl */ `
#include <project_vertex>
vec4 dunia = vec4( transformed, 1. );
#ifdef USE_BATCHING
  dunia = batchingMatrix * dunia;
#endif
#ifdef USE_INSTANCING
  dunia = instanceMatrix * dunia;
#endif
vDunia = ( modelMatrix * dunia ).xyz;
#ifdef J_DAUN
  #ifdef USE_INSTANCING
    vec2 pusat = instanceMatrix[ 3 ].xz;
  #else
    vec2 pusat = modelMatrix[ 3 ].xz;
  #endif
  float a1 = fract( sin( dot( pusat, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 2. - 1.;
  float a2 = fract( sin( dot( pusat, vec2( 39.346, 11.135 ) ) ) * 24634.6345 ) * 2. - 1.;
  vRona = ( 1. + .08 * a2 ) * vec3( 1. + .06 * a1, 1., 1. - .06 * a1 );
#endif
`
const FRAGMEN_ATAS = /* glsl */ `
varying vec3 vDunia;
varying vec4 vData;
/** bagian yang bersinar sendiri saat fajar; potongan tambahan boleh menaikkannya */
float gNyala = 0.;
uniform sampler2D uDerau;
uniform float uRinci;
uniform float uTajam;
#ifdef RINCI
  uniform mediump sampler2DArray uRelief;
  varying vec3 vObjek;
  varying vec3 vNObjek;
  varying vec4 vKa;
  varying vec4 vKb;
#endif
// Ruang bandara yang terpantul: lantai pucat di bawah, langit-langit putih di atas, dan deret lampu memanjang. k = kekasaran.
vec3 lingkungan( vec3 r, float k ) {
  vec3 c = mix( vec3( .50, .58, .63 ), vec3( .80, .87, .91 ), smoothstep( -.7 - k, .05 + k, r.y ) );
  c = mix( c, vec3( 1. ), smoothstep( -.05 - k * .5, .75 + k, r.y ) );
  float l = sin( ( r.x * 1.3 + r.z * .7 ) / ( abs( r.y ) + .35 ) * 4. ) * .5 + .5;
  return c + smoothstep( .62 - k * .6, .92 + k * .3, l ) * smoothstep( -.1, .4, r.y ) * .9 * ( 1. - k );
}
#ifdef J_DAUN
  varying vec3 vRona;
#endif
#ifdef J_DINDING
  uniform float uYLantai2;
#endif
#if defined( J_LANTAI ) || defined( J_TANAH )
  uniform sampler2D uPetaA;
  uniform vec4 uBatasA;
#endif
#ifdef J_LANTAI
  uniform sampler2D uPetaB;
  uniform sampler2D uTeraso;
#endif
#ifdef J_TANAH
  uniform vec3 uTanah;
#endif
// Bagian piksel yang tertutup garis selebar l setiap jarak s. Lebih sempit dari satu piksel tetap benar: memudar, bukan berkedip.
float garis( float x, float s, float l ) {
  float w = max( fwidth( x ), 1e-5 );
  float a = ( x + l * .5 ) / s, b = w / s;
  vec2 u = vec2( a - b * .5, a + b * .5 );
  vec2 k = floor( u ) * ( l / s ) + min( fract( u ), vec2( l / s ) );
  return clamp( ( k.y - k.x ) / b, 0., 1. );
}
`
const FRAGMEN_WARNA = /* glsl */ `
vec3 nD = normalize( cross( dFdx( vDunia ), dFdy( vDunia ) ) );
bool model = vData.w >= 0.;
diffuseColor.rgb = model ? vColor.rgb : diffuseColor.rgb * vColor.rgb;
#ifdef J_LANTAI
  float licin = .5;
  if ( !model && nD.y > .5 ) {
    vec2 p = vDunia.xz, ubin = floor( p / 1.2 ), gx = dFdx( p ) * uTajam / ${SISI_TERASO.toFixed(1)}, gy = dFdy( p ) * uTajam / ${SISI_TERASO.toFixed(1)}, up = p / ${SISI_TERASO.toFixed(1)};
    float h = fract( sin( dot( ubin, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), h2 = fract( h * 91.7 );
    // tiap ubin memotong bagian teraso yang berbeda, separuhnya diputar
    if ( h2 > .5 ) { up = up.yx; gx = gx.yx; gy = gy.yx; }
    vec4 batu = textureGrad( uTeraso, up + vec2( h * 7.13, h2 * 5.71 ), gx, gy );
    float awan = texture2D( uDerau, p * .021 ).g * .6 + texture2D( uDerau, p.yx * .083 ).g * .4;
    licin = batu.a;
    diffuseColor.rgb *= batu.rgb * ( 1. - .015 * h2 * h2 ) * ( 1.02 - .035 * awan );
    // nat: celah gelap 1 cm dengan bibir terang di sampingnya
    float nat = max( garis( p.x, 1.2, .011 ), garis( p.y, 1.2, .011 ) ), bibir = max( garis( p.x - .013, 1.2, .012 ), garis( p.y - .013, 1.2, .012 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1. ), .6 * bibir );
    diffuseColor.rgb *= mix( vec3( 1. ), vec3( .76, .84, .89 ), nat );
    licin *= 1. - nat;
  }
  diffuseColor.rgb *= ${(1 / GANTI_KILAP).toFixed(4)};
#endif
#ifdef J_DINDING
  float kaki = 1.;
  bool dalam = abs( vDunia.x ) < ${(TAPAK.x + 0.6).toFixed(1)} && abs( vDunia.z ) < ${(TAPAK.z + 0.6).toFixed(1)};
  float tinggi = vDunia.y > uYLantai2 - .3 ? vDunia.y - uYLantai2 : vDunia.y;
  if ( !model && abs( nD.y ) < .5 ) {
    float s = abs( nD.x ) > abs( nD.z ) ? vDunia.z : vDunia.x;
    diffuseColor.rgb *= 1. - .16 * garis( s, 1.5, .014 );
    if ( dalam && tinggi > -.02 ) {
      float w = fwidth( vDunia.y );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .00605, .04971, .10702 ), 1. - smoothstep( .15 - w * .5, .15 + w * .5, tinggi ) );
      kaki = mix( .8, 1., smoothstep( 0., 1.2, tinggi ) );
    }
  }
  if ( nD.y < -.5 && !model ) diffuseColor.rgb *= vec3( .716, .783, .816 );
#endif
#ifdef J_TANAH
  if ( !model && nD.y > .5 ) {
    float butir = texture2D( uDerau, vDunia.xz * .25 ).r - .5;
    float lebar = texture2D( uDerau, vDunia.xz * .0061 ).g + texture2D( uDerau, vDunia.zx * .0173 ).g - 1.;
    diffuseColor.rgb *= 1. + 2. * uTanah.y * butir + 1.4 * uTanah.z * lebar;
    if ( uTanah.x > 0. ) diffuseColor.rgb *= 1. - .14 * max( garis( vDunia.x - 31., uTanah.x, .04 ), garis( vDunia.z, uTanah.x, .04 ) );
  }
#endif
#ifdef J_DAUN
  diffuseColor.rgb *= vRona * ( .96 + .08 * texture2D( uDerau, vec2( vDunia.x - vDunia.z, vDunia.y * 1.4 ) * .09 ).r );
#endif
#ifdef J_SIKAT
  vec2 us = abs( nD.y ) > .5 ? vDunia.xz : vec2( vDunia.x + vDunia.z, vDunia.y );
  float sikat = texture2D( uDerau, us * vec2( .5, 1.5 ) ).b - .5;
  diffuseColor.rgb *= 1. + .10 * sikat;
#endif
#ifdef J_KAIN
  diffuseColor.rgb *= .97 + .08 * texture2D( uDerau, vec2( vDunia.x + vDunia.z, vDunia.y ) * 1.5 ).a;
#endif
#ifdef RINCI
  // proyeksi satu sumbu dari koordinat benda; turunan diambil sebelum memilih sumbu supaya tidak ada garis di pertemuan muka
  vec4 relief = vec4( .5 ); vec2 rx = vec2( 0. ), ry = vec2( 0. );
  if ( vKa.w > 0. ) {
    vec3 ox = dFdx( vObjek ), oy = dFdy( vObjek ), an = abs( vNObjek ); vec2 uv;
    if ( an.y >= max( an.x, an.z ) ) { uv = vObjek.xz; rx = ox.xz; ry = oy.xz; }
    else if ( an.x > an.z ) { uv = vObjek.zy; rx = ox.zy; ry = oy.zy; }
    else { uv = vObjek.xy; rx = ox.xy; ry = oy.xy; }
    if ( vKb.w > .5 ) { uv = uv.yx; rx = rx.yx; ry = ry.yx; }
    relief = textureGrad( uRelief, vec3( uv * vKa.y, vKa.x ), rx * vKa.y * uTajam, ry * vKa.y * uTajam );
    diffuseColor.rgb *= 1. + vKa.w * ( relief.b * 2. - 1.25 );
  }
#endif
#ifdef J_KACA
  float hadap = abs( dot( nD, normalize( vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] ) ) ) );
  diffuseColor.a = nD.y > .5 && !model ? .9 : diffuseColor.a + ( 1. - diffuseColor.a ) * .55 * pow( 1. - hadap, 3. );
  if ( nD.y > .5 && !model ) diffuseColor.rgb = vec3( 1. );
  else {
    // kilap miring yang bergeser bersama kamera
    float g = fract( dot( vDunia, vec3( .23, .19, .21 ) ) + hadap * .6 );
    float kilau = smoothstep( .50, .53, g ) * ( 1. - smoothstep( .66, .69, g ) ) + .6 * smoothstep( .73, .75, g ) * ( 1. - smoothstep( .77, .79, g ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1. ), .75 * kilau );
    diffuseColor.a += .16 * kilau * ( 1. - diffuseColor.a );
  }
#endif
`
const FRAGMEN_KASAR = /* glsl */ `
#include <roughnessmap_fragment>
if ( model ) roughnessFactor = max( vData.w, .05 );
#ifdef RINCI
  if ( vKa.w > 0. ) roughnessFactor = clamp( roughnessFactor + vKb.x * ( relief.a * 2. - 1. ), .08, 1. );
#endif
#ifdef J_SIKAT
  roughnessFactor = clamp( roughnessFactor + .25 * sikat, .1, 1. );
#endif
`
const FRAGMEN_LOGAM = /* glsl */ `
#include <metalnessmap_fragment>
#ifdef RINCI
  metalnessFactor = max( metalnessFactor, vKb.y * uRinci );
#endif
`
const FRAGMEN_RELIEF = /* glsl */ `
#include <normal_fragment_maps>
#ifdef RINCI
  if ( vKa.z * uRinci > 0. ) {
    vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ), a1 = cross( q1, normal ), a0 = cross( normal, q0 );
    vec3 T = a1 * rx.x + a0 * ry.x, B = a1 * rx.y + a0 * ry.y;
    float det = max( dot( T, T ), dot( B, B ) );
    vec2 m = ( relief.rg * 2. - 1. ) * vKa.z * ( det == 0. ? 0. : inversesqrt( det ) );
    normal = normalize( T * m.x + B * m.y + normal );
  }
#endif
`
const FRAGMEN_MENYALA = /* glsl */ `
#include <emissivemap_fragment>
gNyala = max( gNyala, vData.z );
totalEmissiveRadiance += diffuseColor.rgb * vData.z;
diffuseColor.rgb *= 1. - vData.z;
`
const FRAGMEN_AO = /* glsl */ `
if ( model ) reflectedLight.indirectDiffuse *= vData.x;
vec3 arahLihat = vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] );
#ifdef RINCI
  if ( vKa.w > 0. ) {
    // AO model juga menahan sebagian cahaya langsung: celah dan pertemuan terbaca jelas
    float ao = model ? vData.x : 1.;
    if ( vKb.w < .5 && vKa.x != ${LAPIS.kain.toFixed(1)} ) ao *= mix( .74, 1., smoothstep( -.02, .4, vObjek.y + .4 * step( .5, vNObjek.y ) ) );
    reflectedLight.indirectDiffuse *= mix( 1., ao, .5 );
    reflectedLight.directDiffuse *= mix( 1., ao, .55 );
    if ( vKb.z * uRinci > 0. ) {
      vec3 nW = inverseTransformDirection( normal, viewMatrix ), f0 = mix( vec3( .04 ), diffuseColor.rgb, metalnessFactor );
      float k = roughnessFactor, f = pow( 1. - clamp( dot( nW, arahLihat ), 0., 1. ), 5. ) * ( 1. - k );
      reflectedLight.indirectSpecular += lingkungan( reflect( - arahLihat, nW ), k ) * ( f0 + ( 1. - f0 ) * f ) * vKb.z * ao;
    }
  }
#endif
#ifdef J_DINDING
  reflectedLight.indirectDiffuse *= kaki;
#endif
#if defined( J_LANTAI ) || defined( J_TANAH )
  if ( !model && nD.y > .5 ) {
    vec2 up = vec2( vDunia.x - uBatasA.x, uBatasA.w - vDunia.z ) / vec2( uBatasA.y - uBatasA.x, uBatasA.w - uBatasA.z );
    vec2 gx = dFdx( up ), gy = dFdy( up ); vec3 pc = vec3( 1. );
    #ifdef J_LANTAI
      if ( vDunia.y < 3. ) pc = textureGrad( uPetaA, up, gx, gy ).rgb; else pc = textureGrad( uPetaB, up, gx, gy ).rgb;
      const float JEPIT = .35;
    #else
      if ( vDunia.y < 2. ) pc.rg = textureGrad( uPetaA, up, gx, gy ).rg;
      const float JEPIT = .55;
    #endif
    #ifdef J_LANTAI
      // Lantai 1 dinaungi pelat lantai 2: makin dalam makin teduh, tetap bersih
      if ( vDunia.y < 3. ) pc.r *= mix( .8, 1., smoothstep( -12., 6., vDunia.z ) );
    #endif
    float buka = clamp( pc.r / .78, JEPIT, 1. );
    // yang tertutup hanya kena langit, jadi bayangan condong ke biru, bukan abu mati
    reflectedLight.indirectDiffuse *= buka * mix( vec3( .90, 1., 1.09 ), vec3( 1. ), buka * pc.g );
    reflectedLight.directDiffuse *= pc.g;
    #ifndef J_LANTAI
      reflectedLight.directSpecular *= pc.g;
    #endif
    #ifdef J_LANTAI
      // B: garis kontak sempit di kaki benda
      reflectedLight.directDiffuse *= pc.b; reflectedLight.indirectDiffuse *= mix( vec3( .93, .98, 1. ), vec3( 1. ), pc.b ) * pc.b;
      if ( uRinci > .5 ) {
        // Lantai poles memantulkan dinding di belakangnya dan deret lampu langit-langit; titik pantulnya bergeser bersama kamera
        vec2 w = texture2D( uDerau, vDunia.xz * .11 ).rg - .5;
        vec3 r = reflect( - arahLihat, normalize( vec3( w.x * .012, 1., w.y * .02 ) ) );
        float tx = r.x < -1e-3 ? ( ${(-TAPAK.x).toFixed(1)} - vDunia.x ) / r.x : 1e3, tz = r.z < -1e-3 ? ( ${(-TAPAK.z).toFixed(1)} - vDunia.z ) / r.z : 1e3, t = min( tx, tz ), y = r.y * t;
        float kena = ( 1. - smoothstep( 4.2, 5., y ) ) * exp( - y * .32 ), s = tx < tz ? vDunia.z + r.z * t : vDunia.x + r.x * t;
        float tua = 1. - smoothstep( .13, .19, y ), sambung = garis( s, 1.5, .05 );
        vec3 cermin = mix( vec3( .80, .85, .87 ) * ( 1. - .15 * sambung ), vec3( .05, .16, .27 ), tua );
        vec2 q = vDunia.xz + r.xz / max( r.y, .2 ) * 5.;
        float lampu = 1. - smoothstep( .1, .95, abs( fract( q.x / 4. + .5 ) - .5 ) * 4. );
        vec3 difus = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse;
        float kuat = licin * ( .38 + .5 * pow( 1. - arahLihat.y, 3. ) );
        reflectedLight.indirectDiffuse += difus * ( cermin - 1. ) * kena * kuat;
        reflectedLight.indirectDiffuse += vec3( .12 ) * lampu * licin * ( 1. - kena * .5 ) * pc.g;
      }
    #endif
  }
#endif
`
// Environment hanya untuk kilap. Bagian difusnya dibuang supaya jumlah cahaya pada putih tetap 1.
const tanpaDifusLingkungan = (s: string, potongan: string) => s.replace('#include <lights_fragment_maps>', potongan)

const POTONGAN_KILAP = /* glsl */ `
// tanah dan aspal kasar 0,85 ke atas: kilapnya tak terlihat, padahal menutupi sebagian besar layar
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular ) && ! defined( J_TANAH )
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
#endif
`

/** Lantai memakai Lambert: kamera ortografik dan satu matahari membuat kilap GGX di bidang rata selalu sama, padahal lantai menutupi separuh layar. Pantulannya digambar sendiri di FRAGMEN_AO. */
type BahanSisip = MeshStandardMaterial | MeshLambertMaterial
function pasangSisipan(m: BahanSisip, jenis: Jenis, uniform: Record<string, IUniform>, sebelumGambar: Material['onBeforeRender']): void {
  const rinci = !['lantai', 'tanah', 'daun', 'kaca'].includes(jenis)
  m.customProgramCacheKey = () => `giliran-${jenis}`
  m.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms) => {
    Object.assign(sh.uniforms, uniform, uniformSuasana)
    const def = `#define J_${jenis.toUpperCase()}\n${rinci ? '#define RINCI\n' : ''}`
    sh.vertexShader = def + VERTEKS_ATAS + sh.vertexShader.replace('#include <color_vertex>', VERTEKS_WARNA).replace('#include <project_vertex>', VERTEKS_DUNIA)
    sh.fragmentShader = def + SUASANA + FRAGMEN_ATAS + tanpaDifusLingkungan(sh.fragmentShader, POTONGAN_KILAP)
      .replace('#include <color_fragment>', FRAGMEN_WARNA)
      .replace('#include <roughnessmap_fragment>', FRAGMEN_KASAR)
      .replace('#include <metalnessmap_fragment>', FRAGMEN_LOGAM)
      .replace('#include <normal_fragment_maps>', FRAGMEN_RELIEF)
      .replace('#include <emissivemap_fragment>', FRAGMEN_MENYALA)
      .replace('#include <aomap_fragment>', FRAGMEN_AO)
      .replace('#include <colorspace_fragment>', `gl_FragColor.rgb = suasana( gl_FragColor.rgb, vDunia, ${jenis === 'kaca' ? '.55' : 'gNyala'} );\n#include <colorspace_fragment>`)
  }
  m.onBeforeRender = sebelumGambar
  m.clone = function (this: BahanSisip) {
    const k = 'roughness' in this ? new MeshStandardMaterial().copy(this) : new MeshLambertMaterial().copy(this)
    pasangSisipan(k, jenis, uniform, sebelumGambar)
    return k
  } as typeof m.clone
}

type Uniform = Record<string, IUniform>
/** Isi PMREMGenerator yang dipakai untuk mencicil; bila three.js mengubahnya, langitnya dibuat sekaligus. */
interface DalamanPmrem { _setSize?(n: number): void; _allocateTarget?(): WebGLCubeRenderTarget; _renderCube?(t: WebGLCubeRenderTarget, lod: number, m: ShaderMaterial): void }

/**
 * Kubah putih, bidang terang di atas, cakrawala sejuk. Dibuat sekali, tanpa berkas.
 * Teksturnya langsung bisa dipasang; isinya menyusul sesudah shader-nya terkompilasi tanpa memblokir, satu langkah per tugas.
 */
function buatLangit(renderer: WebGLRenderer): { tekstur: Texture; siap: Promise<void>; buang(): void } {
  const s = new Scene(), g = new SphereGeometry(10, 32, 16), warna = g.getAttribute('position'), c = new Float32Array(warna.count * 3)
  const bawah = new Color('#C3D1D8'), cakrawala = new Color('#DCE8ED'), atas = new Color('#FFFFFF'), k = new Color()
  for (let i = 0; i < warna.count; i++) {
    const y = warna.getY(i) / 10
    k.copy(cakrawala).lerp(y > 0 ? atas : bawah, Math.min(1, Math.abs(y) * 1.8))
    c.set([k.r, k.g, k.b], i * 3)
  }
  g.setAttribute('color', new Float32BufferAttribute(c, 3))
  const mk = new MeshBasicMaterial({ vertexColors: true, side: BackSide }), pg = new PlaneGeometry(7, 7), mp = new MeshBasicMaterial({ color: new Color(2.4, 2.4, 2.4) })
  const panel = new Mesh(pg, mp)
  panel.position.set(2.5, 8, 4)
  panel.lookAt(0, 0, 0)
  s.add(new Mesh(g, mk), panel)
  const p = new PMREMGenerator(renderer), d = p as unknown as DalamanPmrem, sebar = d._renderCube
  const beres = () => { p.dispose(); for (const x of [g, mk, pg, mp]) x.dispose() }
  if (!sebar || !d._setSize || !d._allocateTarget) {
    const rt = p.fromScene(s, 0.03)
    beres()
    return { tekstur: rt.texture, siap: Promise.resolve(), buang: () => rt.dispose() }
  }
  d._setSize(256)
  const rt = d._allocateTarget(), kamera = new PerspectiveCamera()
  renderer.initRenderTarget(rt)
  let dibuang = false
  /** Varian shader bergantung pada sasaran gambar, jadi dikompilasi seolah menggambar ke `rt`. */
  const kompilasi = (x: Object3D) => {
    const lama = renderer.getRenderTarget()
    renderer.setRenderTarget(rt)
    try { return renderer.compileAsync(x, kamera) } finally { renderer.setRenderTarget(lama) }
  }
  const isi = async () => {
    try {
      await kompilasi(s); await jeda()
      if (dibuang) return
      // Langkah penyaringan dicatat dulu, lalu diputar satu per satu
      const langkah: { t: WebGLCubeRenderTarget; lod: number; m: ShaderMaterial; nilai: [string, unknown][] }[] = []
      d._allocateTarget = () => rt
      d._renderCube = (t, lod, m) => { langkah.push({ t, lod, m, nilai: Object.entries(m.uniforms as Uniform).map(([n, u]) => [n, u.value]) }) }
      p.fromScene(s, 0.03)
      const contoh = new Scene()
      for (const m of new Set(langkah.map((q) => q.m))) contoh.add(new Mesh(pg, m))
      await kompilasi(contoh)
      for (const q of langkah) {
        await jeda()
        if (dibuang) return
        for (const [n, nilai] of q.nilai) q.m.uniforms[n]!.value = nilai
        sebar.call(p, q.t, q.lod, q.m)
      }
    } catch (e) { console.warn('Pantulan langit tidak dibuat.', e) } finally { beres() }
  }
  return { tekstur: rt.texture, siap: isi(), buang() { dibuang = true; rt.dispose() } }
}

/** Tingkat rinci tiap kumpulan bahan. Mutu bisa turun sesudah bahan dibuat; tidak ada shader yang dikompilasi ulang. */
const SAKLAR = new WeakMap<Bahan, IUniform<number>>()
/** Dipanggil bagian saat mutu berganti. 'rendah' mematikan relief, logam, dan pantulan; butir warnanya tetap. */
export function aturRinci(b: Bahan, mutu: Mutu): void { const u = SAKLAR.get(b); if (u) u.value = mutu === 'rendah' ? 0 : 1 }

/** `siap` = tekstur dan peta cahaya sudah terisi. Bahannya sendiri langsung boleh dipasang dan dikompilasi. */
export function buatBahan(renderer: WebGLRenderer, mutu: Mutu): Bahan & { siap: Promise<void> } {
  siapkanPetaLampu()
  const kecil = mutu === 'rendah' || layarKecil(), anis = Math.min(kecil ? 2 : 4, renderer.capabilities.getMaxAnisotropy())
  const tekstur = muatTeksturBahan(kecil ? { derau: 256, relief: 128, teraso: 256 } : { derau: 512, relief: 256, teraso: 512 }, anis), { derau, relief, teraso } = tekstur, alur = teksturAlur(anis)
  const putih = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  putih.needsUpdate = true
  const langit = buatLangit(renderer)
  let peta: PetaCahaya | null = null
  try { peta = buatPeta(renderer, kecil) } catch (e) { console.warn('Peta cahaya tidak dibuat, lantai memakai cahaya langsung.', e) }

  const uYLantai2 = { value: Y_LANTAI2 }
  const uRinci = { value: mutu === 'rendah' ? 0 : 1 }, uUmum = { uDerau: { value: derau }, uRinci, uTajam }
  const uKelas = { value: RINCI.flatMap(([a, b]) => [new Vector4(...a), new Vector4(...b)]) }, uRelief = { value: relief }
  // Tinggi lantai 2 dibaca dari kelompok teratas benda yang digambar, jadi kaki dinding ikut naik tanpa diberi tahu Panggung.
  const cariLantai: Material['onBeforeRender'] = (_r, _s, _k, _g, benda) => {
    let o: Object3D = benda as unknown as Object3D
    while (o.parent && o.parent.parent) o = o.parent
    const y = o.matrixWorld.elements[13]!
    if (y >= Y_LANTAI2 - 0.01) uYLantai2.value = y
  }
  const diam: Material['onBeforeRender'] = () => {}

  const uniformUntuk = (r: Resep): Record<string, IUniform> => {
    if (r.jenis === 'lantai') return { ...uUmum, uTeraso: { value: teraso }, uPetaA: { value: peta?.L1 ?? putih }, uPetaB: { value: peta?.L2 ?? putih }, uBatasA: { value: [...BATAS.L1] } }
    if (r.jenis === 'tanah') return { ...uUmum, uPetaA: { value: peta?.T ?? putih }, uBatasA: { value: [...BATAS.T] }, uTanah: { value: r.tanah! } }
    if (r.jenis === 'dinding') return { ...uUmum, uYLantai2, uKelas, uRelief }
    return { ...uUmum, uKelas, uRelief }
  }

  const jadi = new Map<NamaBahan, BahanSisip>()
  const bahan: Bahan & { siap: Promise<void> } = {
    siap: Promise.all([tekstur.siap, peta?.siap, langit.siap]).then(() => {}),
    ambil(nama) {
      const ada = jadi.get(nama)
      if (ada) return ada
      const r = RESEP[nama]
      const m = r.jenis === 'lantai' ? new MeshLambertMaterial({ color: r.warna, vertexColors: true, side: FrontSide }) : new MeshStandardMaterial({ color: r.warna, roughness: r.kasar, metalness: r.logam ?? 0, vertexColors: true, side: FrontSide })
      m.name = nama
      if (r.kilap && 'envMapIntensity' in m) { m.envMap = langit.tekstur; m.envMapIntensity = r.kilap }
      if (nama === 'karet') m.map = alur
      if (r.jenis === 'kaca') { m.transparent = true; m.opacity = 0.22; m.depthWrite = false }
      pasangSisipan(m, r.jenis, uniformUntuk(r), r.jenis === 'dinding' ? cariLantai : diam)
      jadi.set(nama, m)
      return m
    },
    buang() {
      for (const m of jadi.values()) m.dispose()
      jadi.clear()
      for (const t of [alur, putih]) t.dispose()
      tekstur.buang()
      langit.buang()
      peta?.buang()
    },
  }
  SAKLAR.set(bahan, uRinci)
  return bahan
}
