import { DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'

/** Tekstur prosedural. Seed sama selalu memberi bita yang sama. */
export const SEED = 7

/** Pembangkit acak 0..1 (mulberry32). */
export function acak(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Derau nilai yang berulang mulus, kisi kx × ky sel. Hasil 0..1. */
export function derauUbin(n: number, kx: number, ky: number, seed: number): Float32Array {
  const r = acak(seed), kisi = Float32Array.from({ length: kx * ky }, r), d = new Float32Array(n * n)
  const halus = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  for (let y = 0; y < n; y++) {
    const v = (y / n) * ky, y0 = Math.floor(v), fy = halus(v - y0), b0 = (y0 % ky) * kx, b1 = ((y0 + 1) % ky) * kx
    for (let x = 0; x < n; x++) {
      const u = (x / n) * kx, x0 = Math.floor(u), fx = halus(u - x0), x1 = (x0 + 1) % kx
      const a = kisi[b0 + x0]! * (1 - fx) + kisi[b0 + x1]! * fx, b = kisi[b1 + x0]! * (1 - fx) + kisi[b1 + x1]! * fx
      d[y * n + x] = a * (1 - fy) + b * fy
    }
  }
  return d
}

const jepit = (v: number) => (v < 0 ? 0 : v > 1 ? 255 : Math.round(v * 255))

/** R butir halus, G derau lebar, B sikat searah u, A tenunan. Semua berulang mulus, rata-rata 0,5. */
export function dataDerau(n: number, seed = SEED): Uint8Array<ArrayBuffer> {
  const h1 = derauUbin(n, n / 2, n / 2, seed), h2 = derauUbin(n, n / 8, n / 8, seed + 1)
  const l1 = derauUbin(n, 4, 4, seed + 2), l2 = derauUbin(n, 11, 11, seed + 3)
  const s1 = derauUbin(n, 4, n / 2, seed + 4), s2 = derauUbin(n, 16, n / 4, seed + 5)
  const d = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0
    d[i * 4] = jepit(h1[i]! * 0.65 + h2[i]! * 0.35)
    d[i * 4 + 1] = jepit(l1[i]! * 0.65 + l2[i]! * 0.35)
    d[i * 4 + 2] = jepit(s1[i]! * 0.6 + s2[i]! * 0.4)
    const naik = ((x >> 2) + (y >> 2)) & 1
    d[i * 4 + 3] = jepit(0.5 + 0.35 * Math.sin((((naik ? x : y) % 4) + 0.5) * Math.PI / 4) - 0.22)
  }
  return d
}

function jadikan(d: Uint8Array<ArrayBuffer>, w: number, h: number, warna: boolean, anisotropi: number): DataTexture {
  const t = new DataTexture(d, w, h, RGBAFormat, UnsignedByteType)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = anisotropi
  t.colorSpace = warna ? SRGBColorSpace : NoColorSpace
  t.needsUpdate = true
  return t
}

export function teksturDerau(n: number, anisotropi: number): DataTexture {
  const t = jadikan(dataDerau(n), n, n, false, anisotropi)
  t.name = 'derau'
  return t
}

/** Alur karet: satu ulangan = 1 m searah u dengan 5 alur. Geser lewat `map.offset.x` (meter). */
export function teksturAlur(anisotropi: number): DataTexture {
  const w = 256, h = 4, d = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const f = ((x / w) * 5) % 1, tepi = Math.min(f, 1 - f)
    // alur gelap selebar 2,4 cm, diapit bibir sedikit lebih terang
    const v = tepi < 0.06 ? 196 : tepi < 0.12 ? 255 : 244
    d.set([v, v, v, 255], (y * w + x) * 4)
  }
  const t = jadikan(d, w, h, true, anisotropi)
  t.name = 'alur'
  return t
}

/* ------------------------------------------------------------------ relief: satu larik tekstur untuk semua bahan rinci */

/** Lapis di larik relief. Tiap lapis: RG = arah relief (normal bidang singgung), B = terang (0,5 = tetap), A = kekasaran (0,5 = tetap). */
export const LAPIS = { panel: 0, sikat: 1, karet: 2, kain: 3, butir: 4, kayu: 5, gumpal: 6, bilah: 7 } as const
export const JUMLAH_LAPIS = 8

const TAU = Math.PI * 2
/** Tinggi (m, kira-kira), terang, dan kasar untuk satu lapis; semuanya berulang mulus. */
function lapisan(l: number, n: number, seed: number): { h: Float32Array; t: Float32Array; k: Float32Array; kuat: number } {
  const N = n * n, h = new Float32Array(N), t = new Float32Array(N), k = new Float32Array(N), d = (kx: number, ky: number, s: number) => derauUbin(n, Math.max(1, Math.min(n, Math.round(kx))), Math.max(1, Math.min(n, Math.round(ky))), seed + l * 31 + s)
  const isi = (f: (i: number, u: number, v: number) => readonly [number, number, number]) => { for (let i = 0; i < N; i++) { const q = f(i, (i % n) / n, ((i / n) | 0) / n); h[i] = q[0]; t[i] = q[1]; k[i] = q[2] } }
  if (l === LAPIS.panel) {
    // cat bubuk di lembar logam: kulit jeruk halus dan sedikit bekas usap; tanpa gelombang lebar, supaya tidak tampak seperti kertas kusut
    const a = d(64, 64, 0), b = d(26, 26, 1), c = d(3, 5, 2)
    isi((i) => [a[i]! * 0.5 + b[i]! * 0.5, 0.5 + (b[i]! - 0.5) * 0.3 + (a[i]! - 0.5) * 0.4 + (c[i]! - 0.5) * 0.9, 0.5 + (c[i]! - 0.5) * 0.9])
    return { h, t, k, kuat: 0.018 }
  }
  if (l === LAPIS.sikat) {
    const a = d(3, n / 3, 0), b = d(7, n / 8, 1), c = d(2, 12, 2), e = d(12, 5, 3)
    isi((i) => { const s = a[i]! * 0.5 + b[i]! * 0.5; return [s, 0.5 + (s - 0.5) * 1.2 + (c[i]! - 0.5) * 0.2, 0.5 + (b[i]! - 0.5) * 0.9 + (e[i]! - 0.5) * 0.5] })
    return { h, t, k, kuat: 0.03 }
  }
  if (l === LAPIS.karet) {
    // cetakan belah ketupat pada muka ban, dengan bintik debu
    const a = d(n / 4, n / 4, 0), b = d(6, 18, 1), r = acak(seed + 77)
    isi((i, u, v) => {
      const p = Math.abs(Math.sin((u + v) * Math.PI * 14)), q = Math.abs(Math.sin((u - v) * Math.PI * 14)), alur = Math.min(1, Math.min(p, q) * 2.6)
      return [alur * 0.9 + a[i]! * 0.25, 0.36 + alur * 0.2 + (b[i]! - 0.5) * 0.5 + (a[i]! - 0.5) * 0.25 + (r() > 0.996 ? 0.3 : 0), 0.62 - alur * 0.2 + (b[i]! - 0.5) * 0.5]
    })
    return { h, t, k, kuat: 0.03 }
  }
  if (l === LAPIS.kain) {
    // rajutan kepar 2 cm, benang belang, dan lipatan lebar
    const b = d(n / 3, 14, 0), c = d(5, 4, 1), e = d(11, 7, 2), f = d(n / 2, n / 2, 3)
    isi((i, u, v) => {
      const benang = Math.sin((u + v) * TAU * 24) * 0.5 + 0.5, silang = Math.sin(v * TAU * 24) * 0.5 + 0.5, w = benang * 0.6 + silang * 0.4, lipat = c[i]! * 0.62 + e[i]! * 0.38
      return [w * 0.34 + lipat * 5.2, 0.5 + (w - 0.5) * 0.36 + (b[i]! - 0.5) * 0.5 + (lipat - 0.5) * 0.6 + (f[i]! - 0.5) * 0.2, 0.5]
    })
    return { h, t, k, kuat: 0.03 }
  }
  if (l === LAPIS.butir) {
    const a = d(n / 6, n / 6, 0), b = d(n / 14, n / 14, 1), c = d(4, 4, 2), g = d(5, n / 5, 3)
    isi((i) => { const gores = Math.max(0, g[i]! - 0.86) * 5; return [a[i]! * 0.5 + b[i]! * 0.6, 0.5 + (a[i]! - 0.5) * 0.35 + (c[i]! - 0.5) * 0.5 - gores * 0.25, 0.5 + (c[i]! - 0.5) * 0.7 + gores * 0.4] })
    return { h, t, k, kuat: 0.02 }
  }
  if (l === LAPIS.kayu) {
    const a = d(3, 7, 0), b = d(4, n / 3, 1), c = d(2, 3, 2), e = d(10, n / 2, 3)
    isi((i, _u, v) => {
      const cincin = Math.sin((v * 9 + a[i]! * 2.4 + c[i]! * 1.4) * TAU) * 0.5 + 0.5, urat = Math.pow(cincin, 2.2), pori = Math.max(0, e[i]! - 0.7) * 3
      return [b[i]! * 0.4 - pori * 0.5, 0.5 + (b[i]! - 0.5) * 0.5 - urat * 0.3 - pori * 0.35 + 0.12, 0.5 + pori * 0.5 + (b[i]! - 0.5) * 0.3]
    })
    return { h, t, k, kuat: 0.02 }
  }
  if (l === LAPIS.gumpal) {
    const a = d(n / 5, n / 5, 0), b = d(n / 12, n / 12, 1), c = d(8, 8, 2)
    isi((i) => { const v = a[i]! * 0.5 + b[i]! * 0.5; return [v * 1.6 + c[i]!, 0.5 + (v - 0.5) * 1.6 + (c[i]! - 0.5) * 0.4, 0.5] })
    return { h, t, k, kuat: 0.03 }
  }
  // bilah: delapan rusuk membulat per ulangan, celahnya gelap
  const a = d(9, 5, 0)
  isi((i, u) => { const s = Math.abs(Math.sin(u * Math.PI * 8)), r = Math.pow(s, 0.45); return [r * 2.6, 0.12 + 0.42 * Math.min(1, s * 3) + (a[i]! - 0.5) * 0.12, 0.5 + (a[i]! - 0.5) * 0.4] })
  return { h, t, k, kuat: 0.03 }
}

/** Seluruh lapis relief berukuran n × n, berurutan. */
export function dataRelief(n: number, seed = SEED): Uint8Array<ArrayBuffer> {
  const d = new Uint8Array(n * n * 4 * JUMLAH_LAPIS)
  for (let l = 0; l < JUMLAH_LAPIS; l++) {
    const { h, t, k, kuat } = lapisan(l, n, seed), o = l * n * n * 4, g = kuat * n * 0.5
    for (let y = 0; y < n; y++) {
      const b = y * n, ba = ((y + 1) % n) * n, bb = ((y + n - 1) % n) * n
      for (let x = 0; x < n; x++) {
        const i = b + x, dx = (h[b + ((x + 1) % n)]! - h[b + ((x + n - 1) % n)]!) * g, dy = (h[ba + x]! - h[bb + x]!) * g, s = 1 / Math.sqrt(1 + dx * dx + dy * dy)
        d[o + i * 4] = Math.round((-dx * s * 0.5 + 0.5) * 255); d[o + i * 4 + 1] = Math.round((-dy * s * 0.5 + 0.5) * 255)
        d[o + i * 4 + 2] = jepit(t[i]!); d[o + i * 4 + 3] = jepit(k[i]!)
      }
    }
  }
  return d
}

export function teksturRelief(n: number, anisotropi: number): DataArrayTexture {
  const t = new DataArrayTexture(dataRelief(n), n, n, JUMLAH_LAPIS)
  t.format = RGBAFormat
  t.type = UnsignedByteType
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = anisotropi
  t.colorSpace = NoColorSpace
  t.name = 'relief'
  t.needsUpdate = true
  return t
}

/* ------------------------------------------------------------------ teraso */

/** Sisi satu ulangan teraso (m). Tiap ubin 1,2 m mengambil potongan acak darinya, jadi ulangannya tidak terbaca. */
export const SISI_TERASO = 2.4
/** Dasar putih dengan pecahan batu: [r g b, bagian]. */
const BATU: readonly (readonly [number, number, number, number])[] = [
  [226, 232, 235, 0.34], [209, 218, 223, 0.2], [240, 243, 244, 0.16], [198, 209, 215, 0.1], [236, 226, 210, 0.09], [196, 224, 234, 0.08], [166, 182, 191, 0.03],
]
/** RGB sRGB, A = kilap (batu lebih licin daripada semen). */
export function dataTeraso(n: number, seed = SEED): Uint8Array<ArrayBuffer> {
  const r = acak(seed + 400), d = new Uint8Array(n * n * 4), ppm = n / SISI_TERASO, a = derauUbin(n, 7, 7, seed + 401), b = derauUbin(n, n / 4, n / 4, seed + 402)
  for (let i = 0; i < n * n; i++) { const v = 254 + (a[i]! - 0.5) * 5 + (b[i]! - 0.5) * 6; d[i * 4] = Math.min(255, v - 0.5); d[i * 4 + 1] = Math.min(255, v + 0.5); d[i * 4 + 2] = Math.min(255, v + 1); d[i * 4 + 3] = 150 + b[i]! * 40 }
  const batu = (jari: number) => {
    const cx = r() * n, cy = r() * n, R = jari * ppm, m = 5 + Math.floor(r() * 3), mulai = r() * TAU, pipih = 0.6 + r() * 0.4, putar = r() * TAU, cp = Math.cos(putar), sp = Math.sin(putar)
    // segi banyak cembung sebagai irisan setengah bidang
    const sisi = Array.from({ length: m }, (_, i) => { const t = mulai + ((i + (r() - 0.5) * 0.6) / m) * TAU; return [Math.cos(t), Math.sin(t), R * (0.62 + r() * 0.38)] as const })
    let q = r(), w = BATU[0]!
    for (const x of BATU) { w = x; q -= x[3]; if (q <= 0) break }
    const terang = (r() - 0.5) * 12, jauh = Math.ceil(R * 1.7)
    for (let y = -jauh; y <= jauh; y++) for (let x = -jauh; x <= jauh; x++) {
      const u = (x * cp + y * sp), v = (y * cp - x * sp) / pipih
      let s = Infinity
      for (const [nx, ny, l] of sisi) s = Math.min(s, l - u * nx - v * ny)
      const c = Math.min(1, Math.max(0, s + 0.5))
      if (c <= 0) continue
      const px = (((Math.floor(cx) + x) % n) + n) % n, py = (((Math.floor(cy) + y) % n) + n) % n, o = (py * n + px) * 4, urat = (b[py * n + px]! - 0.5) * 10
      for (let e = 0; e < 3; e++) d[o + e] = Math.min(255, d[o + e]! + (w[e as 0 | 1 | 2] + terang + urat - d[o + e]!) * c * 0.4)
      d[o + 3] = d[o + 3]! + (235 - d[o + 3]!) * c
    }
  }
  for (let i = 0; i < 90; i++) batu(0.022 + r() * 0.02)
  for (let i = 0; i < 420; i++) batu(0.011 + r() * 0.011)
  for (let i = 0; i < 1500; i++) batu(0.004 + r() * 0.006)
  return d
}
export function teksturTeraso(n: number, anisotropi: number): DataTexture {
  const t = jadikan(dataTeraso(n), n, n, true, anisotropi)
  t.name = 'teraso'
  return t
}
