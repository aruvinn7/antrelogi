import { FramebufferTexture, HalfFloatType, Mesh, NoBlending, NormalBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type Material, type Object3D, type Texture, type WebGLRenderer } from 'three'
import { aturTajam, TAJAM } from './tekstur'

/* ------------------------------------------------------------------ urutan gambar */

interface Butir { id: number; groupOrder: number; renderOrder: number; z: number; object: Object3D; material: Material }
/**
 * Kamera selalu melihat dari atas, jadi yang paling atas digambar dulu: atap, isi lantai 2, pelatnya, isi lantai 1, lantainya, benda luar, jalan, tanah.
 * Di GPU bawaan biaya terbesar adalah piksel bersampel empat yang ditulis lalu tertutup; urutan ini memangkasnya (checkin ±13%).
 * Daun terakhir: tepinya dipotong di shader, sehingga tidak bisa menghalangi lebih awal.
 */
function lapis(x: Butir): number {
  const n = x.object.name, m = x.material.name
  if (x.renderOrder < 0) return 0
  if (m === 'luar-daun' || m === 'luar-jatuh') return 9
  if (n === 'tanah') return 8
  if (m === 'luar-muka') return 7
  if (n === 'lantai1-alas') return 5
  if (n === 'lantai2-alas') return 2
  if (m === 'luar-benda' || m === 'cat' || m === 'pesawat') return 6
  return /lantai1|tiba|bawah|kereta|karusel|luar|utara/.test(n) ? 4 : 1
}
export function urutanBuram(): (a: Butir, b: Butir) => number {
  const ingat = new Map<number, number>(), l = (x: Butir) => { let v = ingat.get(x.object.id); if (v === undefined) ingat.set(x.object.id, (v = lapis(x))); return v }
  return (a, b) => a.groupOrder - b.groupOrder || l(a) - l(b) || a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.z - b.z || a.id - b.id
}

/* ------------------------------------------------------------------ gambar diam yang dihaluskan */

/** Banyak gambar yang dirata-ratakan saat adegan diam; masing-masing bergeser kurang dari satu piksel. */
export const BANYAK_HALUS = 8
const halton = (i: number, b: number) => { let f = 1, r = 0; for (let k = i; k > 0; k = Math.floor(k / b)) { f /= b; r += f * (k % b) } return r }
/** Geseran ke-i dalam piksel, -0,5..0,5; yang pertama nol supaya gambar tidak bergeser saat penghalusan mulai. */
export const geseran = (i: number): [number, number] => (i === 0 ? [0, 0] : [halton(i, 2) - 0.5, halton(i, 3) - 0.5])

const V = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4( position.xy * 2., 0., 1. ); }'
/**
 * Saat dijeda, tidak ada yang bergerak: beberapa gambar berselisih kurang dari satu piksel dirata-ratakan, satu per bingkai layar, lalu berhenti.
 * Hasilnya setara 32 sampel per piksel dengan tekstur setajam rasio 2, tanpa kanvas yang lebih besar.
 */
export class Penghalus {
  private n = 0
  private salin: FramebufferTexture | null = null
  private jumlah: WebGLRenderTarget | null = null
  private readonly bidang = new PlaneGeometry(1, 1)
  private readonly kamera = new OrthographicCamera()
  private readonly mSalin = new ShaderMaterial({ vertexShader: V, fragmentShader: 'uniform sampler2D uT; uniform float uA; varying vec2 vU; void main() { gl_FragColor = vec4( texture2D( uT, vU ).rgb, uA ); }', uniforms: { uT: { value: null as Texture | null }, uA: { value: 1 } }, transparent: true, blending: NormalBlending, depthTest: false, depthWrite: false })
  // Penajaman ringan mengembalikan tepi yang dilunakkan rata-rata
  private readonly mTampil = new ShaderMaterial({ vertexShader: V, fragmentShader: `uniform sampler2D uT; uniform vec2 uP; varying vec2 vU;
void main() { vec3 c = texture2D( uT, vU ).rgb, s = texture2D( uT, vU + vec2( uP.x, 0. ) ).rgb + texture2D( uT, vU - vec2( uP.x, 0. ) ).rgb + texture2D( uT, vU + vec2( 0., uP.y ) ).rgb + texture2D( uT, vU - vec2( 0., uP.y ) ).rgb;
  gl_FragColor = vec4( clamp( c + .22 * ( c - s * .25 ), 0., 1. ), 1. ); }`, uniforms: { uT: { value: null as Texture | null }, uP: { value: new Vector2() } }, blending: NoBlending, depthTest: false, depthWrite: false })
  private readonly sSalin = new Scene()
  private readonly sTampil = new Scene()
  constructor(private readonly renderer: WebGLRenderer) { for (const [s, m] of [[this.sSalin, this.mSalin], [this.sTampil, this.mTampil]] as const) { const x = new Mesh(this.bidang, m); x.frustumCulled = false; s.add(x) } }

  /** Ada gambar baru yang bergerak: mulai lagi dari awal nanti. */
  ulang(): void { this.n = 0 }
  get selesai(): boolean { return this.n >= BANYAK_HALUS }
  /** Satu gambar lagi. `adegan` belum berubah sejak gambar terakhir. */
  langkah(adegan: Scene, kamera: OrthographicCamera): void {
    if (this.selesai) return
    const r = this.renderer, u = r.getDrawingBufferSize(new Vector2())
    if (!this.salin || this.salin.image.width !== u.x || this.salin.image.height !== u.y) {
      this.salin?.dispose(); this.jumlah?.dispose()
      this.salin = new FramebufferTexture(u.x, u.y); this.jumlah = new WebGLRenderTarget(u.x, u.y, { type: HalfFloatType, depthBuffer: false })
      this.n = 0
    }
    const [x, y] = geseran(this.n)
    aturTajam(TAJAM.diam)
    // Geseran langsung di matriks proyeksi, karena setViewOffset sudah dipakai kamera.ts untuk menyisihkan tempat kartu
    const P = kamera.projectionMatrix.elements, px = P[12]!, py = P[13]!
    P[12] = px + (2 * x) / u.x; P[13] = py + (2 * y) / u.y
    r.render(adegan, kamera)
    P[12] = px; P[13] = py
    aturTajam(TAJAM.jalan)
    r.copyFramebufferToTexture(this.salin)
    const bersih = r.autoClear
    r.autoClear = false
    this.mSalin.uniforms.uT!.value = this.salin; this.mSalin.uniforms.uA!.value = 1 / (this.n + 1)
    r.setRenderTarget(this.jumlah); r.render(this.sSalin, this.kamera); r.setRenderTarget(null)
    this.mTampil.uniforms.uT!.value = this.jumlah!.texture; (this.mTampil.uniforms.uP!.value as Vector2).set(1 / u.x, 1 / u.y)
    r.render(this.sTampil, this.kamera)
    r.autoClear = bersih
    this.n++
  }
  /** Melepas dua gambar seukuran layar; dibuat lagi bila adegan diam lagi. */
  lepas(): void { this.salin?.dispose(); this.jumlah?.dispose(); this.salin = null; this.jumlah = null; this.n = 0 }
  buang(): void { this.lepas(); this.bidang.dispose(); this.mSalin.dispose(); this.mTampil.dispose() }
}
