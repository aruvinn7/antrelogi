import { acak } from '../../mesin/acak'
import { denah, Y_LANTAI2 } from '../denah'
import { rakit } from '../rakit'
import { mulus, simplex } from './kebisingan'
import { sebar } from './sebaran'
import { diKolam, HOTEL, KAFE, KIOS, KOLAM, PLAZA, POHON_UTARA, TERAS, tepiKolam, Y_ATAP } from './rencana-utara'
import { ALAS, DEPAN, jarakBangunan, jarakKotak, PELATARAN, PUTARAN, SEED, TROTOAR } from './terrain'

/** Rencana taman: letak dan sifat semua tanaman luar. Dipakai adegan (sekitar.ts) dan pelukis tanah (lukis-luar.ts), jadi tanpa three dan DOM. */
const APRON = denah.benda('apron').x0
/** Ruang di muka lantai 1 yang terbuka: tidak boleh ada pohon atau semak tinggi di sini. */
export const TAPAK_KOSONG = { x0: -14, x1: 36, z0: 14, z1: 30 } as const
export const JENIS = ['pohon-bulat', 'pohon-rindang', 'pohon-tinggi', 'pohon-sakura', 'pohon-cemara'] as const
const SAKURA = 3, CEMARA = 4, LEWAT = 43
/** Jari-jari tajuk model (m). */
const JARI = [1.6, 1.95, 1.2, 1.85, 1.4] as const
export interface Pohon {
  x: number; z: number; r: number; jenis: number; /** skala mendatar dan tegak */ k: number; ky: number
  /** paling banyak 0,6 rad: terang-gelapnya dipanggang untuk satu arah matahari */ putar: number
  /** warna musim gugur: 0 tetap hijau, 0,4 emas, 0,6 jingga, 0,8 merah bata, 1 cokelat */ palet: number
  /** bagian tajuk yang berbunga di musim semi */ mekar: number
  terang: number
}
/** Letak dari denah; jenisnya berkelompok seperti ditanam per petak, bukan acak per pohon. Di utara jenisnya ditentukan rencana-utara.ts. */
export const POHON: readonly Pohon[] = (() => {
  const rs = acak(SEED), ru = acak(SEED + 33), petak = simplex(SEED + 31), nada = simplex(SEED + 32), utara = new Map(POHON_UTARA.map((p) => [`${p[0]} ${p[1]}`, p[3]]))
  for (let i = 0; i < LEWAT; i++) rs() // supaya pohon di selatan tetap persis seperti sebelum pohon utara punya angka acak sendiri
  return denah.pohon.map((p) => {
    const tentu = utara.get(`${p.x} ${p.z}`), r = tentu === undefined ? rs : ru
    const n = petak(p.x / 21, p.z / 15) * 0.5 + 0.5 + (r() - 0.5) * 0.5, belakang = p.z < -45
    let jenis = n < 0.22 ? CEMARA : n < 0.44 ? 0 : n < 0.62 ? 1 : n < 0.8 ? SAKURA : 2
    if (jenis === CEMARA && !belakang && r() < 0.6) jenis = 0
    if (jenis === 2 && p.r > 1.85) jenis = 1
    if (tentu !== undefined) jenis = tentu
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
/** Tanaman yang ditata di utara: rumpun air dan semak di tepi kolam, bunga di muka hotel, teras kafe, dan pelataran. */
export function tanamanUtara(): { semak: Rumpun[]; bunga: Rumpun[] } {
  const r = acak(SEED + 60), s: Rumpun[] = [], b: Rumpun[] = [], tepi = tepiKolam(80, 0.55)
  tepi.forEach(([x, z], i) => {
    if (i % 80 === 0 && i || Math.abs(x - KOLAM.jembatan) < 1.9) return
    const u = Math.sin(i * 0.43) + Math.sin(i * 0.19 + 1) // berkelompok, dengan sela supaya airnya terlihat
    if (u > 0.55) { b.push({ x: x + (r() - 0.5) * 0.3, y: 0.02, z: z + (r() - 0.5) * 0.3, r: 0.5 + r() * 0.2, tegak: 0.75 + r() * 0.5, palet: 0.5, mekar: i % 4 === 0 ? 1 : 0 }) }
    else if (u < -1.1 && i % 2) s.push({ x, y: 0, z, r: 0.5 + r() * 0.2, tegak: 0.5 + r() * 0.2, palet: 0.3 + r() * 0.6, mekar: i % 3 === 0 ? 0.7 : 0 })
  })
  /** Satu baris semak dan bunga berseling. */
  const baris = (x0: number, x1: number, z: number, tiap = 0.62) => { for (let x = x0, i = 0; x <= x1; x += tiap, i++) if (i % 4 === 3) b.push({ x, y: 0.05, z, r: 0.44, tegak: 0.5, palet: 0.5, mekar: 1 }); else s.push({ x, y: 0.02, z, r: 0.46 + r() * 0.1, tegak: 0.5 + r() * 0.12, palet: 0.25 + r() * 0.6, mekar: i % 5 === 0 ? 0.6 : 0 }) }
  baris(HOTEL.x0 + 0.5, -30.2, HOTEL.z1 + 0.6); baris(-27.2, HOTEL.x1 - 0.4, HOTEL.z1 + 0.6)
  baris(KIOS.x0 + 0.2, KIOS.x1 - 0.2, KIOS.z0 - 0.45)
  baris(TERAS.x0 + 0.4, 2.4, TERAS.z1 + 0.45); baris(5.6, TERAS.x1 - 0.3, TERAS.z1 + 0.45)
  baris(PLAZA.x0 + 2, PLAZA.x1 - 0.8, PLAZA.z0 + 0.6)
  // atap hijau hotel dan kios, bak di teras atap kafe, serta bak bundar di pelataran
  const atas = (x0: number, x1: number, z0: number, z1: number, y: number, n: number) => { for (let i = 0; i < n; i++) { const q = { x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), y }; if (i % 3) s.push({ ...q, r: 0.4 + r() * 0.3, tegak: 0.4 + r() * 0.3, palet: 0.2 + r() * 0.7, mekar: i % 4 === 0 ? 0.7 : 0 }); else b.push({ ...q, r: 0.5, tegak: 0.5, palet: 0.5, mekar: 1 }) } }
  atas(HOTEL.x0 + 1, HOTEL.x0 + 4.3, HOTEL.z0 + 1.2, HOTEL.z1 - 1, HOTEL.h - 0.45, 12); atas(KIOS.x0 - 0.1, KIOS.x1 - 1, KIOS.z1 - 0.3, KIOS.z1 + 0.9, KIOS.h, 11); atas(KIOS.x0 - 0.1, KIOS.x1 - 1.4, KIOS.z0 + 0.1, KIOS.z0 + 1.5, KIOS.h, 9)
  for (let i = 0; i < 13; i++) s.push({ x: KAFE.x0 + 0.95 + i * 0.68, y: Y_ATAP + 0.42, z: KAFE.z0 + 0.75, r: 0.44, tegak: 0.5 + (i % 3) * 0.08, palet: 0.3 + (i % 4) * 0.17, mekar: i % 3 === 0 ? 0.7 : 0 })
  for (let i = 0; i < 7; i++) { const a = i * 0.8976; s.push({ x: 29.6 + 1.05 * Math.cos(a), y: 0.5, z: -48.4 + 1.05 * Math.sin(a), r: 0.55, tegak: 0.55 + r() * 0.15, palet: 0.35 + (i % 3) * 0.2, mekar: i % 2 ? 0.8 : 0 }) }
  return { semak: s, bunga: b.filter((q) => (q.y ?? 0) > 1 || !diKolam(q.x, q.z)) }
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
