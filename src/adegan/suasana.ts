import { CanvasTexture, ClampToEdgeWrapping, DataTexture, LinearFilter, NoColorSpace, type IUniform, type Texture } from 'three'
import { denah, TAPAK } from './denah'
import { ALAS } from './prosedural/terrain'
import { LAMPU_JALAN, LAMPU_SOROT } from './prosedural/rencana-jalan'
import { BALAI, HOTEL, KAFE, LAMPU_UTARA, PERON } from './prosedural/rencana-utara'

/**
 * Suasana fajar: di luar gedung cahaya menjadi biru dan redup, di dalam tetap terang, dan lampu menerangi tanah di sekitarnya.
 * Satu fungsi GLSL dipasang di ujung semua shader adegan, jadi benda apa pun memakai cahaya yang sama. Saat uFajar = 0 tidak ada yang berubah.
 */
export const uFajar: IUniform<number> = { value: 0 }
export const uPetaLampu: IUniform<Texture | null> = { value: null }

const f = (x: number) => x.toFixed(2)
export const SUASANA = /* glsl */ `
uniform float uFajar; uniform sampler2D uPetaLampu;
vec3 suasana( vec3 c, vec3 p, float nyala ) {
  if ( uFajar < .002 ) return c;
  vec2 d = vec2( ${f(TAPAK.x + 0.45)}, ${f(TAPAK.z + 0.3)} ) - abs( p.xz );
  float dalam = smoothstep( -.12, .12, min( d.x, d.y ) ) * ( 1. - smoothstep( 9.9, 10.5, p.y + .06 * max( 0., abs( p.z ) - 8. ) * 4. ) );
  vec3 lampu = textureLod( uPetaLampu, ( p.xz - vec2( ${f(ALAS.x0)}, ${f(ALAS.z0)} ) ) / vec2( ${f(ALAS.x1 - ALAS.x0)}, ${f(ALAS.z1 - ALAS.z0)} ), 0. ).rgb;
  // cahaya lampu melemah ke atas; langit timur sedikit menghangatkan yang tinggi
  vec3 luar = vec3( .125, .205, .40 ) + vec3( .05, .03, .02 ) * smoothstep( 4., 22., p.y ) + lampu * lampu * 2.1 * ( 1. - .85 * smoothstep( 5.5, 11.5, p.y ) );
  vec3 kali = mix( luar, vec3( 1.02, .985, .93 ), max( dalam, nyala ) );
  return c * mix( vec3( 1. ), kali, uFajar );
}
`
/** Mengganti baris terakhir sebuah fragmen. `letak` = ekspresi vec3 posisi dunia, `nyala` = 0..1 bagian yang bersinar sendiri. */
export const pasangSuasana = (glsl: string, letak = 'vDunia', nyala = '0.'): string =>
  SUASANA + glsl.replace('#include <colorspace_fragment>', `gl_FragColor.rgb = suasana( gl_FragColor.rgb, ${letak}, ${nyala} );\n#include <colorspace_fragment>`)
export const uniformSuasana = { uFajar, uPetaLampu }

/** Ujung lengan lampu jalan, tempat bohlamnya. */
export const BOHLAM: readonly { x: number; y: number; z: number; r: number; dingin?: boolean }[] = [
  ...LAMPU_JALAN.map(([x, z, dx, dz, tinggi, atas]) => ({ x: x + dx * 1.95, y: (atas ? 7.7 : 0) + tinggi, z: z + dz * 1.95, r: 1.5 })),
  ...LAMPU_SOROT.map(({ x, z }) => ({ x, y: 14.6, z, r: 3.4, dingin: true })),
  ...LAMPU_UTARA.map(([x, z]) => ({ x, y: 3.35, z, r: 1.1 })),
]
/** Lampu tepi landas dan garis pandu apron: titik kecil biru dan hijau. */
export const TITIK_LANDAS: readonly { x: number; z: number; hijau: boolean }[] = (() => {
  const a = denah.benda('apron'), h: { x: number; z: number; hijau: boolean }[] = []
  for (let z = a.z0 + 2; z <= a.z1 - 1; z += 6) h.push({ x: a.x1 - 0.7, z, hijau: false })
  for (let x = a.x0 + 4; x <= a.x1 - 2; x += 6) for (const z of [a.z0 + 0.7, a.z1 - 0.7]) h.push({ x, z, hijau: false })
  return h
})()

/** Peta lampu dilihat dari atas, disimpan sebagai akar kuadratnya supaya pinggirnya halus di 8 bit. */
export function siapkanPetaLampu(): void {
  if (uPetaLampu.value) return
  if (typeof document === 'undefined') { const t = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; uPetaLampu.value = t; return }
  const S = 5, k = document.createElement('canvas'), W = (ALAS.x1 - ALAS.x0) * S, H = (ALAS.z1 - ALAS.z0) * S; k.width = W; k.height = H
  const g = k.getContext('2d')!
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'
  const px = (x: number) => (x - ALAS.x0) * S, pz = (z: number) => (z - ALAS.z0) * S
  const kolam = (x: number, z: number, r: number, warna: string, kuat: number) => {
    const q = g.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r * S)
    for (let i = 0; i <= 8; i++) { const u = i / 8, a = kuat * (1 - u) ** 1.7; q.addColorStop(u, `rgba(${warna},${a.toFixed(3)})`) }
    g.fillStyle = q; g.fillRect(px(x - r), pz(z - r), 2 * r * S, 2 * r * S)
  }
  /** Cahaya yang tumpah dari sebuah gedung: persegi yang tepinya dikaburkan. */
  const tumpah = (x0: number, x1: number, z0: number, z1: number, lebar: number, warna: string, kuat: number) => {
    g.save(); g.filter = `blur(${lebar * S}px)`; g.fillStyle = `rgba(${warna},${kuat})`; g.fillRect(px(x0), pz(z0), (x1 - x0) * S, (z1 - z0) * S); g.restore()
  }
  const HANGAT = '255,206,140', DINGIN = '214,232,255'
  for (const b of BOHLAM) kolam(b.x, b.z, b.dingin ? 30 : b.r > 1.2 ? 12.5 : 8, b.dingin ? DINGIN : HANGAT, b.dingin ? 0.72 : b.r > 1.2 ? 0.84 : 0.72)
  tumpah(-TAPAK.x, TAPAK.x, -TAPAK.z, TAPAK.z + 1.5, 3.2, '255,226,184', 0.7)
  for (const q of [HOTEL, BALAI, PERON, KAFE] as readonly { x0: number; x1: number; z0: number; z1: number }[]) tumpah(q.x0, q.x1, q.z0, q.z1, 2, '255,214,160', 0.5)
  const t = new CanvasTexture(k); t.colorSpace = NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping
  uPetaLampu.value = t
}
