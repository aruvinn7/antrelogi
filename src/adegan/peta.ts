import {
  CustomBlending, DoubleSide, SrcColorFactor, AddEquation, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NoToneMapping, OrthographicCamera,
  PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector4, WebGLRenderTarget, ZeroFactor, type Texture, type WebGLRenderer, Color,
} from 'three'
import { ARAH_SURYA } from './cahaya'
import { jeda } from './cicil'
import { denah, TAPAK, type Lantai } from './denah'

/**
 * Peta cahaya dihitung GPU sekali saat memuat, langsung dari denah. R = bagian langit yang terlihat (rumus bentuk Lambert, tanpa derau),
 * G = kena matahari, dengan tepi yang makin lembut makin jauh dari benda, B = garis kontak di kaki benda. Tata letak sama dengan panggang.py, jadi bisa ditukar dengan hasil Blender.
 */
export interface PetaCahaya { L1: Texture; L2: Texture; T: Texture; /** gambarnya selesai */ siap: Promise<void>; buang(): void }
export const BATAS: Readonly<Record<Lantai, readonly [x0: number, x1: number, z0: number, z1: number]>> = { L1: [-TAPAK.x, TAPAK.x, -TAPAK.z, TAPAK.z], L2: [-TAPAK.x, TAPAK.x, -TAPAK.z, TAPAK.z], T: [-56, 96, -60, 60] }

export interface Penghalang { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; bola: boolean; /** dua ujungnya setengah lingkaran, memanjang searah x */ lonjong?: boolean }
const LEWATI = new Set(['kaca', 'cadangan', 'jalan', 'apron'])
/** Benda berkaki: kolongnya terbuka, jadi lantai di bawahnya tidak segelap di bawah kotak penuh. */
const kolong = (id: string) => (id.startsWith('kursi') || id.startsWith('bangku') ? 0.35 : id.startsWith('rol-') || id.startsWith('ban-') || id.startsWith('cabang') ? 0.4 : 0)
/** Kolom lantai 1; letaknya sama dengan yang dibuat lantai1() di bagian/gedung.ts. */
export const KOLOM_L1: readonly (readonly [number, number])[] = Array.from({ length: 10 }, (_, i) => -TAPAK.x + i * 8).flatMap((u) => [TAPAK.z + 0.15, 2, -8].filter((q) => !(u === -4 && q === -8)).map((q) => [u === -TAPAK.x ? u + 0.3 : u, q] as const))
export function penghalang(l: Lantai): Penghalang[] {
  const h: Penghalang[] = denah.semuaBenda.filter((b) => b.l === l && !LEWATI.has(b.m) && !/^kereta\d/.test(b.id) && b.h > 0.1) // kereta bergerak, bayangannya digambar koper.ts
    .map((b) => ({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0 + (b.y0 > 0.5 ? 0 : Math.min(kolong(b.id), b.h * 0.8)), y1: b.y0 + b.h, bola: false, ...(/^karusel\d/.test(b.id) ? { lonjong: true } : {}) }))
  if (l === 'T') {
    // Terminal di denah hanya 5 m; badannya sampai rel lantai 2, lalu atap melengkung di atasnya (bagian/atap.ts dan sayap belakang gedung.ts)
    const { x, z } = TAPAK, i = h.findIndex((b) => b.x1 - b.x0 > 60 && b.z1 - b.z0 > 20 && b.y0 === 0)
    if (i >= 0) h[i] = { ...h[i]!, y1: 8.4 }
    h.push({ x0: -x - 1, x1: x + 1, z0: -z - 1.2, z1: 2, y0: 11, y1: 12.4, bola: false })
    // Menara di denah selebar 4 m, badannya jauh lebih ramping daripada kabinnya
    const m = denah.semuaBenda.find((b) => b.id === 'menara'), j = m ? h.findIndex((b) => b.x0 === m.x0 && b.z0 === m.z0) : -1
    if (m && j >= 0) { const cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2; h[j] = { ...h[j]!, x0: cx - 1.05, x1: cx + 1.05, z0: cz - 1.05, z1: cz + 1.05, y1: m.h - 5 }; h.push({ x0: cx - 1.9, x1: cx + 1.9, z0: cz - 1.9, z1: cz + 1.9, y0: m.h - 5, y1: m.h - 1, bola: false }) }
  }
  if (l === 'T') for (const p of denah.pohon) h.push({ x0: p.x - p.r, x1: p.x + p.r, z0: p.z - p.r, z1: p.z + p.r, y0: 3.4 - p.r * 1.3, y1: 3.4 + p.r * 1.3, bola: true })
  else {
    // Lantai 1 berdinding rapat; dinding lantai 2 kaca, jadi hanya kakinya yang menahan cahaya
    const y1 = l === 'L1' ? 3.5 : 0.62, { x, z } = TAPAK
    if (l === 'L1') for (const [cx, cz] of KOLOM_L1) h.push({ x0: cx - 0.19, x1: cx + 0.19, z0: cz - 0.19, z1: cz + 0.19, y0: 0, y1: 5.6, bola: false })
    h.push({ x0: -x - 0.4, x1: -x, z0: -z - 0.4, z1: z, y0: 0, y1, bola: false }, { x0: -x - 0.4, x1: x + 0.4, z0: -z - 0.4, z1: -z, y0: 0, y1, bola: false })
  }
  return h
}

const V = /* glsl */ `
attribute vec4 aKotak; attribute vec3 aTinggi;
uniform vec4 uBatas; uniform vec3 uS;
varying vec2 vP; varying vec4 vK; varying vec3 vT;
void main() {
  float j = aTinggi.y * 6.;
  vec2 ge = uS.xz / uS.y * aTinggi.y;
  vec2 a = min( aKotak.xz - j, aKotak.xz - ge - 1. ), b = max( aKotak.yw + j, aKotak.yw - ge + 1. );
  vP = mix( a, b, position.xy + .5 ); vK = aKotak; vT = aTinggi;
  vec2 u = vec2( vP.x - uBatas.x, uBatas.w - vP.y ) / vec2( uBatas.y - uBatas.x, uBatas.w - uBatas.z );
  gl_Position = vec4( u * 2. - 1., 0., 1. );
}`
const F = /* glsl */ `
uniform vec3 uS;
varying vec2 vP; varying vec4 vK; varying vec3 vT;
float sisi( vec3 a, vec3 b ) { // satu tepi rumus Lambert, komponen y
  a = normalize( a ); b = normalize( b );
  vec3 c = cross( a, b ); float s = length( c );
  return s < 1e-6 ? 0. : c.y / s * atan( s, dot( a, b ) );
}
float bidang( vec3 a, vec3 b, vec3 c, vec3 d ) { return abs( sisi( a, b ) + sisi( b, c ) + sisi( c, d ) + sisi( d, a ) ) / 6.2831853; }
float lonjong( vec2 p ) {
  vec2 a = abs( p - vec2( vK.x + vK.y, vK.z + vK.w ) * .5 ), u = vec2( vK.y - vK.x, vK.w - vK.z ) * .5;
  return length( vec2( max( a.x - u.x + u.y, 0. ), a.y ) ) - u.y;
}
void main() {
  float langit = 1., surya = 1., kontak = 1.;
  if ( vT.z > 1.5 ) { // lonjong rendah: jarak ke garis tengahnya dikurangi jari-jari
    float h = vT.y, d = lonjong( vP ), j = max( d, 0. );
    langit = 1. - .5 * ( 1. - j / sqrt( j * j + h * h ) );
    kontak = 1. - .34 * exp( - j / .13 );
    vec2 g = uS.xz / uS.y * h;
    surya = smoothstep( -.03, .08, min( d, min( lonjong( vP + g * .5 ), lonjong( vP + g ) ) ) );
  } else if ( vT.z > .5 ) {
    vec3 p = vec3( ( vK.x + vK.y ) * .5, ( vT.x + vT.y ) * .5, ( vK.z + vK.w ) * .5 ), r = vec3( vK.y - vK.x, vT.y - vT.x, vK.w - vK.z ) * .5;
    vec3 k = p - vec3( vP.x, 0., vP.y ); float d2 = dot( k, k );
    langit = 1. - clamp( r.x * r.y / d2 * k.y / sqrt( d2 ), 0., .8 );
    vec3 o = -k / r, s = uS / r; float t = -dot( o, s ) / dot( s, s ), jarak = length( o + s * t );
    surya = smoothstep( .86, 1.08, jarak );
  } else {
    // kotak ditarik 2 mm supaya titik tepat di tepi tidak menghasilkan 0/0
    float x0 = vK.x - vP.x, x1 = vK.y - vP.x, z0 = vK.z - vP.y, z1 = vK.w - vP.y, y0 = vT.x, y1 = vT.y, f = 0.;
    bool dalam = x0 < 0. && x1 > 0. && z0 < 0. && z1 > 0.;
    y0 = max( y0, .002 );
    if ( x0 > 1e-3 ) f += bidang( vec3( x0, y0, z0 ), vec3( x0, y0, z1 ), vec3( x0, y1, z1 ), vec3( x0, y1, z0 ) );
    if ( x1 < -1e-3 ) f += bidang( vec3( x1, y0, z0 ), vec3( x1, y0, z1 ), vec3( x1, y1, z1 ), vec3( x1, y1, z0 ) );
    if ( z0 > 1e-3 ) f += bidang( vec3( x0, y0, z0 ), vec3( x1, y0, z0 ), vec3( x1, y1, z0 ), vec3( x0, y1, z0 ) );
    if ( z1 < -1e-3 ) f += bidang( vec3( x0, y0, z1 ), vec3( x1, y0, z1 ), vec3( x1, y1, z1 ), vec3( x0, y1, z1 ) );
    if ( vT.x > .05 ) f += bidang( vec3( x0, y0, z0 ), vec3( x1, y0, z0 ), vec3( x1, y0, z1 ), vec3( x0, y0, z1 ) );
    else if ( dalam ) f = .5;
    langit = 1. - clamp( f, 0., .95 );
    // garis kontak: jarak ke tepi alas, memudar 20 cm; benda berkaki hanya setengahnya
    vec2 jauh = max( max( vec2( x0, z0 ), vec2( - x1, - z1 ) ), 0. );
    kontak = 1. - ( vT.x > .05 ? .10 * step( vT.x, .6 ) : .34 ) * exp( - length( jauh ) / ( vT.x > .05 ? .35 : .13 ) );
    vec3 s = uS / uS.y;
    float tx0 = x0 / s.x, tx1 = x1 / s.x, tz0 = z0 / s.z, tz1 = z1 / s.z;
    // arah matahari boleh negatif, jadi sisi masuk dan keluar ditentukan dengan min dan max
    float masuk = max( max( min( tx0, tx1 ), min( tz0, tz1 ) ), max( vT.x, 0. ) ), keluar = min( min( max( tx0, tx1 ), max( tz0, tz1 ) ), y1 );
    float lembut = .05 + .07 * max( masuk, 0. );
    surya = 1. - smoothstep( 0., lembut * 2., keluar - masuk );
  }
  gl_FragColor = vec4( langit, surya, kontak, 1. );
}`

/** Teksturnya langsung bisa dipasang ke bahan; isinya digambar sedikit demi sedikit sesudah shader-nya terkompilasi tanpa memblokir. */
export function buatPeta(renderer: WebGLRenderer, kecil: boolean): PetaCahaya {
  const skala = kecil ? 0.5 : 1, kamera = new OrthographicCamera(), bidang = new PlaneGeometry(1, 1)
  const uBatas = { value: new Vector4() }, bahan = new ShaderMaterial({
    vertexShader: V, fragmentShader: F, uniforms: { uBatas, uS: { value: ARAH_SURYA } }, side: DoubleSide, depthTest: false, depthWrite: false, transparent: true,
    // hasil = lama × baru, jadi beberapa penghalang tidak pernah membuat nilai negatif
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: SrcColorFactor,
  })
  const sasaran = (w: number, h: number) => new WebGLRenderTarget(w * skala, h * skala, { format: RGBAFormat, type: UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()) })
  const rt: Record<Lantai, WebGLRenderTarget> = { L1: sasaran(2048, 796), L2: sasaran(2304, 896), T: sasaran(3072, 2424) }
  const benda = (l: Lantai) => {
    const daftar = penghalang(l), g = new InstancedBufferGeometry(), k = new Float32Array(daftar.length * 4), t = new Float32Array(daftar.length * 3)
    daftar.forEach((b, i) => { k.set([b.x0, b.x1, b.z0, b.z1], i * 4); t.set([b.y0, b.y1, b.bola ? 1 : b.lonjong ? 2 : 0], i * 3) })
    g.index = bidang.index
    g.setAttribute('position', bidang.getAttribute('position'))
    g.setAttribute('aKotak', new InstancedBufferAttribute(k, 4))
    g.setAttribute('aTinggi', new InstancedBufferAttribute(t, 3))
    g.instanceCount = daftar.length
    const m = new Mesh(g, bahan), s = new Scene()
    m.frustumCulled = false
    s.add(m)
    return { s, g }
  }
  /** Mengganti keadaan renderer hanya selama `kerja`; di antara dua irisan renderer milik yang lain. */
  const pinjam = <T,>(l: Lantai, kerja: () => T): T => {
    const lama = { sasaran: renderer.getRenderTarget(), warna: renderer.getClearColor(new Color()), alfa: renderer.getClearAlpha(), nada: renderer.toneMapping, bersih: renderer.autoClear }
    renderer.setClearColor('#ffffff', 1); renderer.toneMapping = NoToneMapping; renderer.autoClear = true
    renderer.setRenderTarget(rt[l])
    try { return kerja() } finally {
      renderer.setRenderTarget(lama.sasaran); renderer.setClearColor(lama.warna, lama.alfa); renderer.toneMapping = lama.nada; renderer.autoClear = lama.bersih
    }
  }
  let dibuang = false
  const gambar = async () => {
    const isi = { L1: benda('L1'), L2: benda('L2'), T: benda('T') }
    try {
      await pinjam('L1', () => renderer.compileAsync(isi.L1.s, kamera))
      for (const l of ['L1', 'L2', 'T'] as const) {
        await jeda()
        if (dibuang) return
        pinjam(l, () => { uBatas.value.fromArray(BATAS[l] as unknown as number[]); renderer.clear(); renderer.render(isi[l].s, kamera) })
      }
    } catch (e) {
      console.warn('Peta cahaya tidak dibuat, lantai memakai cahaya langsung.', e)
      if (!dibuang) for (const l of ['L1', 'L2', 'T'] as const) pinjam(l, () => renderer.clear())
    } finally { for (const l of ['L1', 'L2', 'T'] as const) isi[l].g.dispose(); bahan.dispose(); bidang.dispose() }
  }
  return { L1: rt.L1.texture, L2: rt.L2.texture, T: rt.T.texture, siap: gambar(), buang() { dibuang = true; for (const l of ['L1', 'L2', 'T'] as const) rt[l].dispose() } }
}
