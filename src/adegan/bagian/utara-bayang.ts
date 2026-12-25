import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DstColorFactor, LinearFilter, LinearMipmapLinearFilter, OneFactor, RedFormat, ShaderMaterial, UnsignedByteType, Vector3, ZeroFactor } from 'three'
import { ARAH_SURYA } from '../cahaya'
import { KERETA, PENEDUH, PERON, REL, X_LENYAP, Y_PERON, type Kotak } from '../prosedural/rencana-utara'
import { tinggiTanah } from '../prosedural/terrain'
import { rakit } from '../rakit'

/** Bayangan bangunan utara dan kereta: satu tekstur kecil yang dihitung sekali di Worker, dikalikan ke tanah hanya di tempat yang teduh. */
const PPM = 5, TANAH: Kotak = { x0: -57, x1: 33, z0: -60, z1: -30 }, JALUR: Kotak = { x0: KERETA.x0 - 3, x1: KERETA.x1 + 3, z0: -50.8, z1: -48.2 }
const px = (b: Kotak) => [Math.round((b.x1 - b.x0) * PPM), Math.round((b.z1 - b.z0) * PPM)] as const
const [WT, HT] = px(TANAH), [WP, HP] = px(PERON), [WJ, HJ] = px(JALUR)
export const LEBAR = Math.ceil(WT / 4) * 4, TINGGI = HT + HP + HJ + 4
/** 1 = terang, 0 = teduh penuh, untuk titik setinggi y. */
export function terang(x: number, y: number, z: number, isi: readonly { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }[]): number {
  const s = ARAH_SURYA; let h = 1
  for (const b of isi) {
    if (b.y1 <= y + 0.05) continue
    const X0 = b.x0 - x, X1 = b.x1 - x, Z0 = b.z0 - z, Z1 = b.z1 - z, ax = X0 / s.x, bx = X1 / s.x, az = Z0 / s.z, bz = Z1 / s.z, masuk = Math.max(Math.min(ax, bx), Math.min(az, bz), b.y0 - y, 0), keluar = Math.min(Math.max(ax, bx), Math.max(az, bz), b.y1 - y), lembut = 0.35 + 0.1 * masuk, k = Math.min(1, Math.max(0, (keluar - masuk) / lembut + 0.25))
    // gelap lembut di kaki dinding
    const d = Math.hypot(Math.max(X0, 0, -X1), Math.max(Z0, 0, -Z1)), kaki = b.y0 < y + 0.3 && d > 0 ? 0.42 * Math.exp(-d / 0.9) : 0
    h = Math.min(h, (1 - k) * (1 - kaki))
  }
  return h
}
export const buatBayangUtara = rakit('utara.bayang', (): { bentuk: BufferGeometry; piksel: BufferGeometry } => {
  const data = new Uint8Array(LEBAR * TINGGI).fill(255), dasar = PENEDUH.filter((b) => b.y1 > 1.2 || b.y0 > 0), rendah = PENEDUH
  const lukis = (b: Kotak, w: number, h: number, baris: number, f: (x: number, z: number) => number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[(baris + j) * LEBAR + i] = Math.round(255 * f(b.x0 + (i + 0.5) / PPM, b.z0 + (j + 0.5) / PPM)) }
  lukis(TANAH, WT, HT, 0, (x, z) => terang(x, 0, z, rendah)); lukis(PERON, WP, HP, HT + 2, (x, z) => terang(x, Y_PERON, z, dasar))
  const badan = [{ x0: KERETA.x0 + 0.8, x1: KERETA.x1 - 0.8, z0: REL.z - KERETA.lebar / 2, z1: REL.z + KERETA.lebar / 2, y0: 0.4, y1: KERETA.y1 - 0.2 }]; lukis(JALUR, WJ, HJ, HT + HP + 4, (x, z) => Math.min(1, terang(x, Y_PERON, z, badan) + (z < JALUR.z0 + 0.25 ? 1 : 0)))
  const pos: number[] = [], uv: number[] = [], ikut: number[] = [], idx: number[] = []
  const petak = (b: Kotak, baris: number, x0: number, x1: number, z0: number, z1: number, y: (x: number, z: number) => number, k: number) => {
    const o = pos.length / 3; for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] as const) { pos.push(x, y(x, z), z); uv.push(((x - b.x0) * PPM) / LEBAR, (baris + (z - b.z0) * PPM) / TINGGI); ikut.push(k) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  // hanya petak yang memang teduh
  const S = 1.5; for (let z = TANAH.z0; z < TANAH.z1 - 0.01; z += S) for (let x = TANAH.x0 + 1; x < TANAH.x1 - 0.01; x += S) {
    const x1 = Math.min(TANAH.x1, x + S), z1 = Math.min(TANAH.z1, z + S); let gelap = false
    for (let j = Math.floor((z - TANAH.z0) * PPM); j < (z1 - TANAH.z0) * PPM && !gelap; j++) for (let i = Math.floor((x - TANAH.x0) * PPM); i < (x1 - TANAH.x0) * PPM; i++) if (data[j * LEBAR + i]! < 247) { gelap = true; break }
    if (gelap && !PENEDUH.some((b) => b.y0 === 0 && x >= b.x0 && x1 <= b.x1 && z >= b.z0 && z1 <= b.z1)) petak(TANAH, 0, x, x1, z, z1, (a, c) => Math.max(tinggiTanah(a, c), 0.03), 0)
  }
  petak(PERON, HT + 2, PERON.x0, PERON.x1, PERON.z0, PERON.z1, () => Y_PERON + 0.01, 0)
  const n = 6; for (let i = 0; i < n; i++) petak(JALUR, HT + HP + 4, JALUR.x0 + ((JALUR.x1 - JALUR.x0) * i) / n, JALUR.x0 + ((JALUR.x1 - JALUR.x0) * (i + 1)) / n, JALUR.z0, JALUR.z1, () => Y_PERON + 0.015, 1)
  const g = new BufferGeometry(), t = new BufferGeometry(); g.name = 'utara-bayang'; t.name = 'utara-bayang-piksel'
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aIkut', new BufferAttribute(new Float32Array(ikut), 1)); g.setIndex(new BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere()
  t.setAttribute('piksel', new BufferAttribute(data, 1)); return { bentuk: g, piksel: t }
})
export function bahanBayangUtara(piksel: BufferGeometry, uKereta: { value: Vector3 }, uMusim: { value: number }): { bahan: ShaderMaterial; tekstur: DataTexture } {
  const tekstur = new DataTexture(piksel.getAttribute('piksel').array as Uint8Array<ArrayBuffer>, LEBAR, TINGGI, RedFormat, UnsignedByteType)
  tekstur.minFilter = LinearMipmapLinearFilter; tekstur.magFilter = LinearFilter; tekstur.generateMipmaps = true; tekstur.unpackAlignment = 1; tekstur.needsUpdate = true
  const bahan = new ShaderMaterial({
    name: 'utara-bayang', transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    uniforms: { uT: { value: tekstur }, uKereta, uMusim },
    vertexShader: /* glsl */ `attribute float aIkut; uniform vec3 uKereta; varying vec2 vU;
void main() { vU = uv; vec3 p = position; if ( aIkut > .5 ) { p.x = max( p.x - uKereta.x, ${X_LENYAP.toFixed(1)} ); if ( p.x < ${PERON.x0.toFixed(1)} ) p.y = .06; }
  gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1. ); gl_Position.z -= .0009 * gl_Position.w; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uT; uniform float uMusim; varying vec2 vU; void main() { gl_FragColor = vec4( mix( mix( vec3( .79, .83, .875 ), vec3( .745, .81, .885 ), uMusim ), vec3( 1. ), texture2D( uT, vU ).r ), 1. ); }`,
  })
  return { bahan, tekstur }
}
