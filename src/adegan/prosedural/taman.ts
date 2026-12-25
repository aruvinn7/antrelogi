import { acak } from '../../mesin/acak'
import { denah, Y_LANTAI2 } from '../denah'
import { rakit } from '../rakit'
import { mulus, simplex } from './kebisingan'
import { sebar } from './sebaran'
import { ALAS, DEPAN, jarakBangunan, jarakKotak, PELATARAN, PUTARAN, SEED, TROTOAR } from './terrain'

/** Rencana taman: letak dan sifat semua tanaman luar. Dipakai adegan (sekitar.ts) dan pelukis tanah (lukis-luar.ts), jadi tanpa three dan DOM. */
const APRON = denah.benda('apron').x0
/** Ruang di muka lantai 1 yang terbuka: tidak boleh ada pohon atau semak tinggi di sini. */
export const TAPAK_KOSONG = { x0: -14, x1: 36, z0: 14, z1: 30 } as const
export const JENIS = ['pohon-bulat', 'pohon-rindang', 'pohon-tinggi', 'pohon-sakura', 'pohon-cemara'] as const
const SAKURA = 3, CEMARA = 4
/** Jari-jari tajuk model (m). */
const JARI = [1.6, 1.95, 1.2, 1.85, 1.4] as const
export interface Pohon {
  x: number; z: number; r: number; jenis: number; /** skala mendatar dan tegak */ k: number; ky: number
  /** paling banyak 0,6 rad: terang-gelapnya dipanggang untuk satu arah matahari */ putar: number
  /** warna musim gugur: 0 tetap hijau, 0,4 emas, 0,6 jingga, 0,8 merah bata, 1 cokelat */ palet: number
  /** bagian tajuk yang berbunga di musim semi */ mekar: number
  terang: number
}
/** Letak dari denah; jenisnya berkelompok seperti ditanam per petak, bukan acak per pohon. */
export const POHON: readonly Pohon[] = (() => {
  const r = acak(SEED), petak = simplex(SEED + 31), nada = simplex(SEED + 32)
  return denah.pohon.map((p) => {
    const n = petak(p.x / 21, p.z / 15) * 0.5 + 0.5 + (r() - 0.5) * 0.5, belakang = p.z < -45
    let jenis = n < 0.22 ? CEMARA : n < 0.44 ? 0 : n < 0.62 ? 1 : n < 0.8 ? SAKURA : 2
    if (jenis === CEMARA && !belakang && r() < 0.6) jenis = 0
    if (jenis === 2 && p.r > 1.85) jenis = 1
    const hutan = p.z < -15 && p.x > -36, k = (p.r / JARI[jenis]!) * (0.98 + r() * 0.24) * (jenis === 2 ? 0.86 : 1), u = r()
    const palet = [0.55, 0.36, 0.3, 0.76, 0][jenis]! + nada(p.x / 14, p.z / 14) * 0.17 + (r() - 0.5) * 0.2
    return { x: p.x, z: p.z, r: p.r, jenis, k, ky: k * (0.92 + r() * 0.3) * (hutan ? 0.94 : 1), putar: (r() - 0.5) * 1.2, palet: jenis === CEMARA || u < 0.07 ? 0 : Math.min(1, Math.max(0.16, palet)), mekar: jenis === SAKURA ? 0.82 + r() * 0.18 : 0, terang: 0.92 + r() * 0.16 }
  })
})()

export interface Rumpun { x: number; y?: number; z: number; r: number; tegak: number; palet: number; mekar: number }
/** Semak tersebar Poisson di taman: tidak menyentuh jalan, gedung, trotoar, atau batang pohon. */
export const semak = rakit('sekitar.letak-semak', () => sebar({
  x0: ALAS.x0 + 2, x1: APRON - 3, z0: ALAS.z0 + 2, z1: ALAS.z1 - 2, rMin: 0.45, rMaks: 0.95, maks: 110, coba: 5000, seed: SEED,
  boleh: (x, z, r) => jarakBangunan(x, z) > r + 0.5 && denah.pohon.every((p) => Math.hypot(p.x - x, p.z - z) > r + 0.6) && denah.pohon.some((p) => Math.hypot(p.x - x, p.z - z) < 3.4) && !(x > TAPAK_KOSONG.x0 && x < TAPAK_KOSONG.x1 && z > TAPAK_KOSONG.z0 && z < TAPAK_KOSONG.z1),
}))
/** Bak di pelataran depan dan belakang; kotaknya digambar sekitar.ts. */
export const BAK: readonly { x0: number; x1: number; z0: number; z1: number }[] = (() => {
  const t = PELATARAN.depan, u = PELATARAN.belakang, h: { x0: number; x1: number; z0: number; z1: number }[] = [], za = t.z1 - 1.55, zb = t.z1 - 0.5
  for (let x = -7.6; x + 7.9 < t.x1 - 3.8; x += 8.4) h.push({ x0: x, x1: x + 5.6, z0: za, z1: zb })
  h.push({ x0: -19.4, x1: -15.2, z0: za, z1: zb })
  for (let x = u.x0 + 2; x + 5.6 < u.x1; x += 11.2) h.push({ x0: x, x1: x + 5.6, z0: u.z0 + 0.5, z1: u.z0 + 1.55 })
  return h
})()
/** Letak z bak tanaman di dek turun. */
export const BAK_DEK = [-11.5, -5.5, 0.6, 12] as const
/** Semak kecil di bak, pulau bundaran, dan dek turun, serta rumpun bunga di antaranya. */
export function bedengan(): { semak: Rumpun[]; bunga: Rumpun[] } {
  const r = acak(SEED + 40), s: Rumpun[] = [], b: Rumpun[] = []
  for (const k of BAK) for (let x = k.x0 + 0.4, i = 0; x < k.x1 - 0.25; x += 0.55, i++) {
    const z = (k.z0 + k.z1) / 2 + (i % 2 ? 0.16 : -0.16)
    if (i % 3 === 2) b.push({ x, y: 0.42, z, r: 0.42, tegak: 0.46, palet: 0.5, mekar: 1 })
    else s.push({ x, y: 0.4, z, r: 0.47 + r() * 0.1, tegak: 0.42 + r() * 0.14, palet: 0.3 + r() * 0.6, mekar: i % 5 === 0 ? 0.6 : 0 })
  }
  const P = PUTARAN
  for (const [n, j, g] of [[11, 2.2, 0.72], [6, 1.15, 0.8], [1, 0, 0.95]] as const) for (let i = 0; i < n; i++) { const a = ((i + 0.3 * n) / n) * 6.283; s.push({ x: P.x + j * Math.cos(a), y: 0.2, z: P.z + j * Math.sin(a), r: g * (0.92 + r() * 0.2), tegak: g * (1.05 + r() * 0.4), palet: [0.78, 0.42, 0.62][i % 3]!, mekar: i % 3 === 1 ? 0.7 : 0 }) }
  // bak di dek turun; kotaknya digambar jalan.ts, tinggi dek sama dengan lantai 2
  const dek = denah.benda('dek-turun')
  for (const z of BAK_DEK) for (let i = 0; i < 4; i++) s.push({ x: dek.x1 - 0.575 + (i % 2 ? 0.08 : -0.08), y: Y_LANTAI2 + 0.66, z: z - 0.54 + i * 0.36, r: 0.36, tegak: 0.4 + (i % 3) * 0.06, palet: 0.3 + i * 0.16, mekar: i === 2 ? 0.5 : 0 })
  return { semak: s, bunga: b }
}
/** Rumpun rumput tinggi dan bunga liar. Yang pertama `jauh` buah tetap digambar dari jauh; sisanya hanya saat dekat. */
export function padang(jauh: number, dekat: number): Rumpun[] {
  const r = acak(SEED + 50), h: Rumpun[] = [], kebun = lahanBunga()
  for (let coba = 0; coba < 40000 && h.length < jauh + dekat; coba++) {
    const awal = h.length < jauh, x = ALAS.x0 + 0.5 + r() * (APRON - 0.5 - ALAS.x0), z = ALAS.z0 + 0.5 + r() * (ALAS.z1 - ALAS.z0 - 1), b = kebun(x, z)
    if (awal ? r() > b * 1.3 + 0.05 : r() < 0.3 && b < 0.3) continue
    if (jarakBangunan(x, z) < (awal ? 0.8 : 0.3) || PUTARAN.x - 11 < x && x < PUTARAN.x + 9 && Math.abs(z - PUTARAN.z) < 9) continue
    const bunga = r() < (awal ? 0.62 : 0.05 + b * 0.5)
    h.push({ x, z, r: (awal ? 0.62 : 0.34) * (0.8 + r() * 0.5), tegak: (awal ? 0.5 : 0.3) * (0.75 + r() * 0.6), palet: r(), mekar: bunga ? 1 : 0 })
  }
  return h
}
/** Petak bunga liar di rumput, 0..1. */
export function lahanBunga(): (x: number, z: number) => number {
  const a = simplex(SEED + 41), b = simplex(SEED + 42)
  return (x, z) => mulus(0.12, 0.55, a(x / 9, z / 9) * 0.7 + b(x / 3.2, z / 3.2) * 0.35)
}

/** Topeng tanah, 4 piksel per meter: R daun gugur, G bunga liar, B kelopak yang rontok, A warna daunnya (palet). Baris 0 = ALAS.z0. */
export function lukisSerakan(k = 4): { data: Uint8Array<ArrayBuffer>; w: number; h: number } {
  const w = (ALAS.x1 - ALAS.x0) * k, h = (ALAS.z1 - ALAS.z0) * k, d = new Float32Array(w * h * 3), rona = new Float32Array(w * h).fill(0.5), t1 = simplex(SEED + 51), t2 = simplex(SEED + 52), bunga = lahanBunga()
  const terap = (x: number, z: number, j: number, f: (x: number, z: number, o: number) => void) => { for (let b = Math.max(0, Math.floor((z - j - ALAS.z0) * k)); b < Math.min(h, (z + j - ALAS.z0) * k); b++) for (let a = Math.max(0, Math.floor((x - j - ALAS.x0) * k)); a < Math.min(w, (x + j - ALAS.x0) * k); a++) f(ALAS.x0 + (a + 0.5) / k, ALAS.z0 + (b + 0.5) / k, (b * w + a) * 3) }
  // angin membawa daun sedikit ke timur; paling tebal di pangkal, bertepi koyak
  for (const p of POHON) if (p.palet > 0) terap(p.x + 0.35, p.z + 0.2, p.r * 2.6, (x, z, o) => {
    const u = Math.hypot(x - p.x - 0.35, z - p.z - 0.2) / (p.r * (1.75 + 0.55 * t1(x / 2.3, z / 2.3))), v = (1 - mulus(0.25, 1.1, u)) * (0.72 + 0.35 * t2(x / 0.9, z / 0.9))
    if (v > d[o]!) { d[o] = v; rona[o / 3] = p.palet }
    if (p.mekar) d[o + 2] = Math.max(d[o + 2]!, v * 0.62)
  })
  // tertahan kanstin: lajur tipis di tepi jalan, trotoar, dan bundaran
  const kotak = [...TROTOAR.map((t) => [t, 0.32] as const), [DEPAN, 0.5] as const, [denah.benda('akses-parkir'), 0.4] as const, [denah.benda('parkir'), 0.45] as const]
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    const x = ALAS.x0 + (a + 0.5) / k, z = ALAS.z0 + (b + 0.5) / k, o = (b * w + a) * 3; if (x > APRON - 1) continue
    let tepi = 0
    for (const [t, L] of kotak) { const dalam = Math.min(x - t.x0, t.x1 - x, z - t.z0, t.z1 - z), j = dalam > 0 ? dalam : jarakKotak(t, x, z); tepi = Math.max(tepi, 1 - j / (L * (dalam > 0 ? 1.4 : 1))) }
    const l = Math.abs(Math.hypot(x - PUTARAN.x, z - PUTARAN.z) - PUTARAN.r + 0.3); tepi = Math.max(tepi, 1 - l / 0.6)
    const tebal = mulus(-0.1, 0.65, t1(x / 6.5, z / 6.5) + 0.4 * t2(x / 1.4, z / 1.4)); d[o] = Math.max(d[o]!, tepi * tebal * 0.85)
    if (jarakBangunan(x, z) > 0.15) { d[o] = Math.max(d[o]!, 0.13 * mulus(0, 0.8, t2(x / 4, z / 4))); d[o + 1] = bunga(x, z) }
  }
  const data = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { for (let q = 0; q < 3; q++) data[i * 4 + q] = Math.round(255 * Math.min(1, Math.max(0, d[i * 3 + q]!))); data[i * 4 + 3] = Math.round(255 * rona[i]!) }
  return { data, w, h }
}
