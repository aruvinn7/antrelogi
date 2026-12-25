import { acak, type Acak } from '../../mesin/acak'
import { SEED } from './terrain'

/**
 * Atlas `gugus`: gambar gugusan daun untuk kartu pohon, semak, rumput, dan daun jatuh. 4 x 2 sel, baris 0 di bawah (v = 0).
 *   R terang-gelap, G nomor acak per helai (rona dan kelopak), B 1 = kelopak bunga, A bentuk: makin ke tengah helai makin penuh.
 * Tingkat mip dibuat sendiri supaya luas daun yang lolos uji alfa tetap sama dari jauh; mip biasa membuat pohon jauh menggundul.
 */
export const SEL = { lebar: 0, halus: 1, jarum: 2, semak: 3, rumput: 4, bunga: 5, helai: 6, kembang: 7 } as const
export const KOLOM = 4, BARIS = 2
export interface Tingkat { data: Uint8Array<ArrayBuffer>; width: number; height: number }

type Profil = (t: number) => number
const OVAL: Profil = (t) => Math.sin(Math.PI * t ** 0.78), LANCIP: Profil = (t) => Math.sin(Math.PI * (0.12 + 0.88 * t) ** 0.7), BULAT: Profil = (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))
/** Tepi berlekuk seperti maple dan ek. */
const LEKUK: Profil = (t) => OVAL(t) * (1 + 0.32 * Math.cos(t * 19))

class Sel {
  readonly d: Float32Array
  constructor(readonly n: number, readonly r: Acak) { this.d = new Float32Array(n * n * 4) }
  /** Satu helai dari (x, y) searah a; ukuran dalam pecahan sel. Yang belakangan menutup dan menggelapkan yang di bawahnya. */
  helai(x: number, y: number, a: number, L: number, W: number, profil: Profil, terang: number, kelopak = 0, id = this.r()) {
    const n = this.n, c = Math.cos(a), s = Math.sin(a), x0 = x * n, y0 = y * n, l = L * n, w = W * n, m = w + 0.02 * n, D = this.d, lunak = Math.max(1.6, n * 0.012)
    const X = [x0, x0 + c * l], Y = [y0, y0 + s * l]
    for (let j = Math.max(1, Math.floor(Math.min(...Y) - m)); j < Math.min(n - 1, Math.max(...Y) + m); j++) for (let i = Math.max(1, Math.floor(Math.min(...X) - m)); i < Math.min(n - 1, Math.max(...X) + m); i++) {
      const u = i + 0.5 - x0, v = j + 0.5 - y0, p = (u * c + v * s) / l, q = v * c - u * s
      const h = p > 0 && p < 1 ? w * profil(p) - Math.abs(q) : -Math.hypot(p < 0 ? p * l : (p - 1) * l, q), o = (j * n + i) * 4, alfa = Math.min(1, 0.5 + h / (2 * lunak))
      if (h > -0.022 * n && h < 0) D[o] = D[o]! * (0.8 + 0.2 * Math.min(1, -h / (0.022 * n)))
      if (alfa <= 0) continue
      if (alfa >= 0.5 || alfa > D[o + 3]!) { D[o] = terang + 0.13 * (p - 0.4) + (q > 0 ? 0.045 : -0.045) + (Math.abs(q) < 0.0035 * n ? 0.09 : 0); D[o + 1] = id; D[o + 2] = kelopak }
      D[o + 3] = Math.max(D[o + 3]!, alfa)
    }
  }
  /** Ranting tipis yang gelap. */
  ranting(x: number, y: number, a: number, L: number, w = 0.006) { this.helai(x, y, a, L, w, () => 1, 0.16, 0, 0.5) }
}
const antara = (r: Acak, a: number, b: number) => a + r() * (b - a)

/** Ranting bercabang dari dasar sel, daun berselang-seling di sepanjangnya. */
function gugusan(c: Sel, cabang: number, daun: number, L: number, W: number, profil: Profil, sebar: number) {
  const r = c.r, helai: [number, number, number, number][] = []
  for (let k = 0; k < cabang; k++) {
    const a = Math.PI / 2 + (((k + 0.5) / cabang) * 2 - 1) * sebar + antara(r, -0.12, 0.12), l = antara(r, 0.54, 0.8) * (1 - 0.5 * Math.abs(Math.cos(a))), x0 = 0.5 + Math.cos(a) * 0.03, y0 = 0.1 + r() * 0.12
    c.ranting(x0, y0, a, l * 0.92)
    for (let i = 0; i < daun; i++) { const t = 0.16 + 0.84 * ((i + r() * 0.6) / daun), s = i % 2 ? 1 : -1; helai.push([x0 + Math.cos(a) * l * t, y0 + Math.sin(a) * l * t, a + s * antara(r, 0.35, 1.25) * (1.1 - t * 0.7), t]) }
  }
  // yang di pangkal lebih dulu: ujungnya di atas dan lebih terang
  helai.sort((a, b) => a[3] - b[3] + (r() - 0.5) * 0.3)
  for (const [x, y, a, t] of helai) { const b = antara(r, 0.75, 1.15); c.helai(x, y, a, L * b, W * b, profil, 0.36 + 0.16 * t + antara(r, -0.1, 0.1)) }
}
function tangkaiLentur(c: Sel, x: number, miring: number, tinggi: number, lebar: number, terang: number): [number, number] {
  let y = 0.01, a = Math.PI / 2 - miring * 0.25; const n = 7, id = c.r()
  for (let i = 0; i < n; i++) { const l = tinggi / n; c.helai(x, y, a, l * 1.35, lebar * (1 - (i / n) * 0.8), () => 1, terang + i * 0.035, 0, id); x += Math.cos(a) * l; y += Math.sin(a) * l; a -= miring * 0.22 }
  return [x, y]
}
function bungaKecil(c: Sel, x: number, y: number, j: number, putar: number, id: number) {
  for (let k = 0; k < 5; k++) c.helai(x, y, putar + (k * 6.283) / 5, j, j * 0.42, BULAT, 0.55 + 0.05 * (k % 2), 1, id)
  c.helai(x - j * 0.2, y, 0, j * 0.4, j * 0.2, BULAT, 0.36, 0.55, id)
}
const PELUKIS: Record<number, (c: Sel) => void> = {
  [SEL.lebar]: (c) => gugusan(c, 7, 8, 0.2, 0.052, LEKUK, 1.35),
  [SEL.halus]: (c) => gugusan(c, 9, 12, 0.115, 0.032, OVAL, 1.45),
  [SEL.jarum]: (c) => {
    c.ranting(0.5, 0, Math.PI / 2, 0.94, 0.011)
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
      const t = i / 12, y = 0.03 + t * 0.86, l = (0.44 * Math.sin(Math.PI * (0.22 + 0.74 * t)) + 0.05) * antara(c.r, 0.66, 1.1), a = Math.PI / 2 - s * (1.05 - 0.35 * t), n = Math.max(4, Math.round(l * 34))
      for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; for (const q of [-1, 1]) c.helai(0.5 + Math.cos(a) * l * u, y + Math.sin(a) * l * u, a + q * antara(c.r, 0.4, 0.75), 0.075 * (1.1 - 0.4 * u), 0.0085, LANCIP, 0.1 + 0.26 * t + 0.2 * u + antara(c.r, -0.07, 0.07)) }
    }
  },
  [SEL.semak]: (c) => gugusan(c, 9, 10, 0.125, 0.045, OVAL, 1.5),
  [SEL.rumput]: (c) => { for (let i = 0; i < 34; i++) { const m = antara(c.r, -1.1, 1.1); tangkaiLentur(c, 0.5 + m * 0.16 + antara(c.r, -0.1, 0.1), m, antara(c.r, 0.45, 0.95), 0.013, 0.2 + antara(c.r, 0, 0.14)) } },
  [SEL.bunga]: (c) => {
    for (let i = 0; i < 14; i++) { const m = antara(c.r, -1.1, 1.1); tangkaiLentur(c, 0.5 + m * 0.2, m, antara(c.r, 0.25, 0.5), 0.015, 0.22) }
    const ujung = Array.from({ length: 9 }, (_, i) => { const m = ((i + 0.5) / 9) * 2 - 1; return tangkaiLentur(c, 0.5 + m * 0.2, m * 0.55, antara(c.r, 0.55, 0.84), 0.008, 0.26) })
    for (const [x, y] of ujung) bungaKecil(c, x, Math.min(0.9, y), antara(c.r, 0.052, 0.075), c.r() * 6, c.r())
  },
  // empat helai lepas, satu di tiap perempat sel
  [SEL.helai]: (c) => { [LEKUK, OVAL, LANCIP, OVAL].forEach((p, i) => { const x = (i % 2) * 0.5 + 0.06, y = (i >> 1) * 0.5 + 0.06; c.ranting(x, y, 0.785, 0.12, 0.012); c.helai(x + 0.05, y + 0.05, 0.785, 0.46, [0.13, 0.1, 0.07, 0.14][i]!, p, 0.45, 0, 0.2 + i * 0.2) }) },
  [SEL.kembang]: (c) => {
    gugusan(c, 6, 3, 0.09, 0.022, OVAL, 1.4)
    for (let i = 0; i < 78; i++) { const a = c.r() * 6.283, l = Math.sqrt(c.r()) * 0.4; bungaKecil(c, 0.5 + Math.cos(a) * l, 0.52 + Math.sin(a) * l * 0.95, antara(c.r, 0.04, 0.058), c.r() * 6, c.r()) }
  },
}

/** Semua tingkat mip, dari yang terbesar. `s` = sisi satu sel, pangkat dua. */
export function lukisGugus(s: number, seed = SEED): Tingkat[] {
  const sel = Array.from({ length: KOLOM * BARIS }, (_, i) => { const c = new Sel(s, acak(seed + 300 + i)); PELUKIS[i]!(c); return c.d })
  const rantai = sel.map((d) => { const r = [d]; for (let n = s; n > 1; n >>= 1) r.push(kecilkan(r.at(-1)!, n)); return r })
  for (const r of rantai) {
    const lolos = cakupan(r[0]!, 1)
    for (let t = r.length - 1; t >= 0; t--) {
      const d = r[t]!, n = s >> t, induk = r[t + 1]
      // warna di celah kosong diambil dari tingkat yang lebih kasar, supaya tepi daun tidak menghitam
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4, a = Math.min(1, d[o + 3]! * 4); if (a >= 1 || !induk) continue; const q = ((j >> 1) * (n >> 1) + (i >> 1)) * 4; for (let k = 0; k < 3; k++) d[o + k] = d[o + k]! * a + induk[q + k]! * (1 - a) }
      if (!t || n < 2) continue
      let lo = 1, hi = 8; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (cakupan(d, m) < lolos) lo = m; else hi = m }
      for (let i = 3; i < d.length; i += 4) d[i] = Math.min(1, d[i]! * lo)
    }
  }
  return rantai[0]!.map((_, t) => {
    const n = s >> t, w = n * KOLOM, data = new Uint8Array(w * n * BARIS * 4)
    rantai.forEach((r, i) => { const d = r[t]!, x = (i % KOLOM) * n, y = Math.floor(i / KOLOM) * n; for (let j = 0; j < n; j++) for (let k = 0; k < n * 4; k++) data[((y + j) * w + x) * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, d[j * n * 4 + k]!))) })
    return { data, width: w, height: n * BARIS }
  })
}
function kecilkan(d: Float32Array, n: number): Float32Array {
  const m = n >> 1, h = new Float32Array(m * m * 4)
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const o = (j * m + i) * 4; let w = 0
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const q = ((j * 2 + b) * n + i * 2 + a) * 4, v = d[q + 3]! + 1e-4; w += v; for (let k = 0; k < 3; k++) h[o + k] = h[o + k]! + d[q + k]! * v; h[o + 3] = h[o + 3]! + d[q + 3]! / 4 }
    for (let k = 0; k < 3; k++) h[o + k] = h[o + k]! / w
  }
  return h
}
const cakupan = (d: Float32Array, kali: number) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]! * kali >= 0.5) n++; return n / (d.length / 4) }
