import { BufferGeometry, Color, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, Shape, type Material } from 'three'
import { KELAS } from '../bahan'
import { buatBahanBayangan } from '../bayangan'
import { denah, TAPAK } from '../denah'
import { halus, jepit, tengahX, UKURAN } from '../gerak-koper'
import {
  alurKarusel, BANGKU, KAKI_TIBA, KARUSEL, KELILING_KARUSEL, LAJU_BAN, LAJU_KARUSEL, LEBAR_KARUSEL, letakForklift, MEJA_LAYANAN, MESIN_MINUM, OPERATOR, PAPAN_DATANG, PINTU_DEPAN, SETENGAH_PINTU, TANAMAN, TEMPAT_PALET, tiapKereta, tiapKoperTiba,
  TROLI, warnaKoperTiba, X_DATANG, X_LERENG, Y_RENDAH, yBan, yTurun, Z_BAN, Z_LERENG, type LetakForklift,
} from '../gerak-tiba'
import { pinjamBahanLuar } from '../prosedural/bahan-luar'
import { beriPengemudi } from '../prosedural/pengemudi'
import { buatSemak } from '../prosedural/tumbuhan'
import { rakit } from '../rakit'
import type { Bingkai, PembuatBagian } from '../tipe'
import { Bentuk, BentukBisu, pagarKaca, W, type Hex } from './gedung'
import { instans, ModelLod, tulisMatriks } from './keamanan'
import { Pudar } from './gedung'
import { geometriKoper, geometriTraktor, rebahkan } from './koper'
import { Rambu } from './lantai2'

/**
 * Kehidupan di lantai 1 selain koper berangkat: aula bagasi datang di barat, ban tinggi, tempat bongkar, ruang kendali, rak, palet, dan forklift.
 * Semua geraknya dari gerak-tiba.ts. Warnanya sengaja lebih tenang daripada alur koper berangkat: tidak ada pita kuning di sini.
 */

const KARET: Hex = '#B4C8D4', LANGIT = W.langit
const B1 = denah.benda('ban-tiba'), TURUN = [denah.benda('ban-tiba-turun1'), denah.benda('ban-tiba-turun2')]
type T2 = [number, number]

/** Lonjong seperti karusel: dua setengah lingkaran berjari-jari r, sejajar x. Rebah, alas di y0. */
function lonjong(k: { x: number; z: number; S: number }, r: number, y0: number, h: number, ruas = 14): BufferGeometry {
  const s = new Shape()
  s.absarc(k.S, 0, r, -Math.PI / 2, Math.PI / 2, false); s.absarc(-k.S, 0, r, Math.PI / 2, Math.PI * 1.5, false); s.closePath()
  return new ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: ruas }).rotateX(-Math.PI / 2).translate(k.x, y0, k.z)
}
/** Pita tegak tipis sepanjang stasiun t: bagian atas f(t)+a, bawah f(t)+b. */
const profil = (t: readonly number[], f: (t: number) => number, a: number, b: number): T2[] => [...t.map((u): T2 => [u, f(u) + b]), ...[...t].reverse().map((u): T2 => [u, f(u) + a])]

/** Ban datang: badan putih, permukaan karet pucat, kaki ramping. */
function banTiba(c: Bentuk) {
  const x0 = B1.x0, x1 = B1.x1 - 0.3, xs = [x0, X_LERENG[1], X_LERENG[0], x1], z0 = B1.z0, z1 = B1.z1
  c.prisma(KARET, profil(xs, yBan, 0, -0.05), z0 + 0.07, z1 - 0.07, 'xy', { r: 0, kelas: KELAS.polos }).prisma(W.putih, profil(xs, yBan, -0.05, -0.2), z0 + 0.05, z1 - 0.05, 'xy', { r: 0 })
  const tepi = (a: number, b: number, z: number) => {
    const t = [a, ...xs.filter((x) => x > a + 0.01 && x < b - 0.01), b]
    c.prisma(W.putih, profil(t, yBan, 0.07, -0.24), z, z + 0.08, 'xy', { r: 0.008 }).prisma(W.biru, profil(t, yBan, -0.05, -0.12), z - 0.008, z + 0.088, 'xy', { r: 0 })
  }
  tepi(x0, x1, z0)
  // tepi depan terputus di kedua ban turun
  let a = x0
  for (const b of [...TURUN.map((t) => [t.x0 + 0.08, t.x1 - 0.08] as const), [x1, x1] as const]) { if (b[0] - a > 0.1) tepi(a, b[0], z1 - 0.08); a = b[1] }
  c.kotak(W.putih, x0 - 0.02, x0 + 0.06, yBan(x0) - 0.24, yBan(x0) + 0.07, z0, z1, { r: 0.008 }).kotak(W.putih, x1 - 0.06, x1 + 0.02, yBan(x1) - 0.24, yBan(x1) + 0.07, z0, z1, { r: 0.008 })
  for (const b of TURUN) {
    const zs = [z1 - 0.1, Z_LERENG[0], Z_LERENG[1]]
    c.prisma(KARET, profil(zs, yTurun, 0, -0.05), b.x0 + 0.07, b.x1 - 0.07, 'zy', { r: 0, kelas: KELAS.polos }).prisma(W.putih, profil(zs, yTurun, -0.05, -0.2), b.x0 + 0.05, b.x1 - 0.05, 'zy', { r: 0 })
    for (const x of [b.x0, b.x1 - 0.08]) c.prisma(W.putih, profil(zs, yTurun, 0.09, -0.24), x, x + 0.08, 'zy', { r: 0.008 }).prisma(W.biru, profil(zs, yTurun, -0.05, -0.12), x - 0.008, x + 0.088, 'zy', { r: 0 })
    // peluncur pendek dari ujung ban ke karusel
    c.prisma(W.baja, [[4.68, Y_RENDAH - 0.06], [5.2, 0.45], [5.2, 0.49], [4.68, Y_RENDAH]], b.x0 + 0.04, b.x1 - 0.04, 'zy', { r: 0, kasar: 0.3 })
  }
  for (const [x, z] of KAKI_TIBA) {
    const h = (Math.abs(z - Z_BAN) < 0.5 ? yBan(x) : yTurun(z)) - 0.2
    for (const s of [-0.38, 0.38]) c.batang(W.putih, Math.abs(z - Z_BAN) < 0.5 && !(x < -16.9 && x > -17.1) && x !== -26.5 ? [x, 0, z + s] : [x + s, 0, z], Math.abs(z - Z_BAN) < 0.5 && !(x < -16.9 && x > -17.1) && x !== -26.5 ? [x, h, z + s] : [x + s, h, z], 0.05, 8)
  }
  // kaki bagian rendah di tempat bongkar
  for (const x of [27.4, 29.6, 31.4]) for (const z of [z0 + 0.15, z1 - 0.15]) c.kotak(W.putih, x - 0.045, x + 0.045, 0, Y_RENDAH - 0.2, z - 0.045, z + 0.045, { r: 0.01 })
}

function pot(c: Bentuk, x: number, z: number) {
  c.batang(W.putih, [x, 0, z], [x, 0.55, z], 0.24, 14, {}, 0.32).batang('#8A7564', [x, 0.54, z], [x, 0.56, z], 0.28, 12)
}

/** Letak semak daun: dua tumpuk per pot, dan satu baris berseling di pulau tiap ban pengambilan. */
export function letakSemak(): { x: number; y: number; z: number; arah: number; s: number }[] {
  const a = TANAMAN.flatMap(([x, z], i) => [{ x, y: 0.5, z, arah: i * 1.7, s: 0.6 }, { x, y: 0.92, z, arah: i * 1.7 + 2, s: 0.4 }])
  for (const k of KARUSEL) for (let i = 0; i < 11; i++) { const u = (i / 10 - 0.5) * 5; if (Math.abs(u) > 0.35) a.push({ x: k.x + u, y: 0.76, z: k.z + (i % 2 ? 0.24 : -0.24) * (Math.abs(u) > 2.2 ? 0.4 : 1), arah: i * 2.4, s: 0.5 + ((i * 7) % 4) * 0.04 }) }
  return a
}

function karusel(c: Bentuk) {
  for (const k of KARUSEL) {
    c.tambah(W.tua, lonjong(k, k.R - 0.12, 0, 0.08), { kasar: 0.4 }).tambah(W.putih, lonjong(k, k.R, 0.08, 0.3), { kasar: 0.35, kelas: KELAS.polos }).tambah(W.biru, lonjong(k, k.R + 0.015, 0.25, 0.07), { kasar: 0.35, kelas: KELAS.polos })
    c.tambah('#7F95A5', lonjong(k, k.R - 0.05, 0.38, 0.04), { kelas: KELAS.polos })
    // pulau di tengah: dinding rendah, tanaman, dan tiang nomor
    const r = k.R - LEBAR_KARUSEL
    c.tambah(W.putih, lonjong(k, r, 0.4, 0.38), { kasar: 0.4, kelas: KELAS.polos }).tambah(W.biru, lonjong(k, r + 0.02, 0.72, 0.05), { kasar: 0.35, kelas: KELAS.polos }).tambah('#8A7564', lonjong(k, r - 0.12, 0.78, 0.02))
    c.batang(W.putih, [k.x, 0.78, k.z], [k.x, 2.1, k.z], 0.07, 12).kotak(W.laut, k.x - 0.75, k.x + 0.75, 2.05, 2.95, k.z - 0.09, k.z + 0.09, { r: 0.04, kasar: 0.35 })
  }
}

function bangku(c: Bentuk, x: number, z: number, arah: number) {
  const o = { m: new Matrix4().makeRotationY(arah).setPosition(x, 0, z) }
  c.kotak(W.baja, -0.04, 0.04, 0.3, 0.38, -0.8, 0.8, o)
  for (const s of [-0.6, 0.6]) c.kotak(W.baja, -0.2, 0.2, 0, 0.05, s - 0.03, s + 0.03, o).kotak(W.baja, -0.03, 0.03, 0.05, 0.32, s - 0.03, s + 0.03, o)
  for (let i = -1; i < 2; i++) c.kotak(W.biru, -0.22, 0.26, 0.38, 0.45, i * 0.54 - 0.24, i * 0.54 + 0.24, { ...o, r: 0.03 }).kotak(W.biru, -0.3, -0.22, 0.45, 0.88, i * 0.54 - 0.24, i * 0.54 + 0.24, { ...o, r: 0.03 })
}
function troli(c: Bentuk, x: number, z: number) {
  c.kotak(W.baja, x - 0.4, x + 0.45, 0.2, 0.25, z - 0.26, z + 0.26, { r: 0.012 }).kotak(W.biru, x + 0.42, x + 0.47, 0.2, 0.4, z - 0.26, z + 0.26, { r: 0.012 })
  for (const s of [-0.24, 0.24]) c.batang(W.baja, [x - 0.38, 0.24, z + s], [x - 0.5, 1, z + s], 0.018, 5)
  c.kotak(W.laut, x - 0.54, x - 0.47, 0.97, 1.03, z - 0.27, z + 0.27, { r: 0.015 }).kotak(LANGIT, x - 0.47, x - 0.43, 0.5, 0.78, z - 0.22, z + 0.22, { r: 0 })
  for (const u of [-0.32, 0.36]) for (const s of [-0.22, 0.22]) c.kotak(W.karet, x + u - 0.06, x + u + 0.06, 0, 0.13, z + s - 0.02, z + s + 0.02, { r: 0 })
}

/** Rak baja dengan dus; dua muka terbuka. */
function rak(c: Bentuk, x0: number, x1: number, z0: number, z1: number, benih: number) {
  const warna: Hex[] = [W.kayu, W.putih, W.biru, '#F2E7D8', LANGIT]
  for (const y of [0.12, 0.92, 1.72]) c.kotak(W.putih, x0, x1, y, y + 0.06, z0, z1, { r: 0.008 }).kotak(W.biru, x0, x1, y - 0.03, y + 0.05, z1 - 0.01, z1 + 0.02, { r: 0 })
  for (const u of [x0, (x0 + x1) / 2, x1]) for (const v of [z0, z1]) c.kotak(W.laut, u - 0.04, u + 0.04, 0, 2.3, v - 0.04, v + 0.04, { r: 0.008 })
  const n = Math.floor((x1 - x0 - 0.15) / 0.62)
  for (let t = 0; t < 3; t++) for (let i = 0; i < n; i++) { const g = (i * 7 + t * 5 + benih * 3) % 9; if (g === 4) continue; const x = x0 + 0.12 + i * 0.62, y = 0.18 + t * 0.8; c.kotak(warna[g % 5]!, x, x + 0.54, y, y + 0.32 + (g % 4) * 0.07, z0 + 0.1, z1 - 0.08, { r: 0.015 }) }
}

/** Ruang kendali: dari sini petugas memantau semua ban. */
function kendali(c: Bentuk, g: Bentuk, r: Rambu) {
  const k = denah.benda('ruang-kendali'), { x0, x1, z0, z1, h } = k, y = 0.08
  c.kotak(LANGIT, x0, x1, 0, y, z0, z1, { r: 0.02, kelas: KELAS.polos })
  // dinding belakang rendah untuk layar; tiga sisi lain kaca
  c.kotak(W.putih, x0, x1, y, h, z0, z0 + 0.12, { r: 0.015 })
  const panel = (sumbu: 'x' | 'z', a: number, b: number, d: number) => pagarKaca(c, g, sumbu, a, b, d, h - 0.1, 1.7)
  panel('z', z0, z1, x0 + 0.06); panel('z', z0, z1, x1 - 0.06); panel('x', x0, x1 - 1.5, z1 - 0.06)
  c.kotak(W.biru, x0 - 0.03, x1 + 0.03, h - 0.08, h + 0.02, z1 - 0.13, z1 + 0.03, { r: 0.01, kasar: 0.4 })
  for (const x of [x0 + 0.06, x1 - 0.06]) c.kotak(W.biru, x - 0.09, x + 0.09, h - 0.08, h + 0.02, z0, z1, { r: 0.01, kasar: 0.4 })
  // layar besar: denah ban dengan koper yang sedang berjalan
  const xa = x0 + 0.5, xb = x1 - 0.5, layar = r.pesan(800, 192, (q, w, t) => {
    q.fillStyle = '#1C4F7C'; q.fillRect(0, 0, w, t)
    q.lineCap = 'round'; q.lineJoin = 'round'; q.strokeStyle = '#6EC6F0'; q.lineWidth = 9
    q.beginPath(); q.moveTo(40, 40); q.lineTo(40, 100); q.lineTo(520, 100); q.stroke()
    for (let i = 0; i < 5; i++) { q.beginPath(); q.moveTo(170 + i * 80, 100); q.lineTo(170 + i * 80, 150); q.stroke() }
    q.fillStyle = '#FFCB52'; for (const [x, y] of [[40, 66], [96, 100], [205, 100], [250, 126], [310, 100], [410, 140], [455, 100]] as const) { q.beginPath(); q.arc(x, y, 9, 0, 7); q.fill() }
    q.fillStyle = '#2F8FCB'; q.fillRect(560, 26, 214, 140)
    q.fillStyle = '#FFFFFF'; for (let i = 0; i < 8; i++) { const v = [30, 46, 70, 96, 88, 64, 42, 28][i]!; q.fillRect(578 + i * 23, 152 - v, 15, v) }
  })
  c.kotak(W.tua, xa - 0.08, xb + 0.08, 1.02, 2.62, z0 + 0.12, z0 + 0.2, { r: 0.02 }); r.tegakZ(layar, (xa + xb) / 2, 1.82, z0 + 0.21, xb - xa, 1.5, 1, W.putih)
  for (const [x, z] of OPERATOR) {
    c.kotak(W.putih, x - 1.25, x + 1.25, 0.74, 0.8, z - 1.1, z - 0.42, { r: 0.02 }).kotak(W.biru, x - 1.25, x + 1.25, 0.66, 0.73, z - 0.46, z - 0.42, { r: 0 })
    for (const s of [-1.1, 1.1]) c.kotak(W.putih, x + s - 0.04, x + s + 0.04, y, 0.74, z - 1.05, z - 0.47, { r: 0.01 })
    for (const s of [-0.62, 0, 0.62]) c.kotak(W.tua, x + s - 0.27, x + s + 0.27, 0.9, 1.22, z - 0.95, z - 0.91, { r: 0.01 }).kotak(W.biru, x + s - 0.24, x + s + 0.24, 0.93, 1.19, z - 0.912, z - 0.9, { r: 0, nyala: 0.7 })
  }
}

/** Papan berlatar warna sendiri. */
const papan = (r: Rambu, s: string, w: number, h: number, latar: string, tinta: string, ukuran = 0.6) => r.pesan(w, h, (c) => { c.fillStyle = latar; c.fillRect(0, 0, w, h); c.fillStyle = tinta; c.font = `800 ${Math.round(h * ukuran)}px "Overpass Variable", Overpass, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, h * 0.54, w * 0.92) })

export const LETAK_PALET: readonly (readonly [number, number, number])[] = [[5.5, -3.1, 0], [7, -3.1, 0], [5.5, -1.7, 0], [7, -1.7, 0], [34.6, 3.2, Math.PI / 2], [34.6, 4.6, Math.PI / 2], [34.6, 6, Math.PI / 2], [34.6, 7.4, Math.PI / 2]]
/** Traktor yang sedang mengisi daya dan gerbong kosong di tempat parkirnya. */
export const PARKIR = { gerbong: [3.4, 6.2], traktor: [9.4, 12.9], z: -12.4 } as const

/** `B` = BentukBisu bila hanya rambunya yang diperlukan. */
function isi(B = Bentuk) {
  const c = new B(), g = new B(), r = new Rambu(1024, 768), Z = TAPAK.z
  banTiba(c); karusel(c); kendali(c, g, r)

  // Sekat antara aula dan ruang kerja; terbuka di bawah ban tinggi
  const s = tengahX(denah.benda('sekat-bagasi')), H = denah.benda('sekat-bagasi').h
  for (const [a, b, h] of [[-Z, Z_BAN - 0.8, H], [Z_BAN - 0.8, Z_BAN + 0.8, 2.3], [Z_BAN + 0.8, Z - 0.1, H]] as const) { pagarKaca(c, g, 'z', a, b, s, h, 2); c.kotak(W.biru, s - 0.07, s + 0.07, h + 0.02, h + 0.09, a, b, { r: 0.01, kasar: 0.4 }) }

  // Pintu kedatangan di dinding belakang
  const x = X_DATANG, zb = -Z
  c.kotak(LANGIT, x - 1.5, x + 1.5, 0.02, 2.55, zb, zb + 0.04, { r: 0, nyala: 0.25 })
  for (const u of [-1.6, 1.6]) c.kotak(W.biru, x + u - 0.1, x + u + 0.1, 0, 2.6, zb, zb + 0.3, { kasar: 0.4 })
  c.kotak(W.laut, x - 1.7, x + 1.7, 2.55, 3.15, zb, zb + 0.32, { r: 0.03, kasar: 0.4 })
  r.tegakZ(papan(r, 'Kedatangan', 330, 72, '#2F8FCB', '#FFFFFF', 0.72), x, 2.85, zb + 0.33, 2.5, 0.5, 1, W.putih)
  for (const q of [-1, 1]) g.kotak(W.putih, x + q * 1.1 - 0.4, x + q * 1.1 + 0.4, 0.04, 2.5, zb + 0.14, zb + 0.17, { r: 0 })
  // gambar cerah di dinding belakang
  const gambar = r.pesan(256, 128, (q, w, h) => {
    q.fillStyle = '#CBEAFA'; q.fillRect(0, 0, w, h); q.fillStyle = '#FFCB52'; q.beginPath(); q.arc(196, 40, 18, 0, 7); q.fill()
    q.fillStyle = '#6EC6F0'; q.beginPath(); q.moveTo(0, 92); q.bezierCurveTo(60, 70, 110, 112, 256, 78); q.lineTo(256, 128); q.lineTo(0, 128); q.fill()
    q.fillStyle = '#A6CDA8'; q.beginPath(); q.ellipse(66, 92, 62, 26, 0, Math.PI, 0); q.fill(); q.fillStyle = '#2F8FCB'; q.beginPath(); q.moveTo(0, 108); q.bezierCurveTo(80, 92, 150, 122, 256, 102); q.lineTo(256, 128); q.lineTo(0, 128); q.fill()
  })
  for (const u of [-32.2, -15.4]) { c.kotak(W.putih, u - 1.9, u + 1.9, 1.05, 3, zb, zb + 0.1, { r: 0.03 }); r.tegakZ(gambar, u, 2.02, zb + 0.11, 3.6, 1.75, 1, W.putih) }

  // Meja layanan bagasi
  const m = MEJA_LAYANAN, mz = (m.z0 + m.z1) / 2, tb = papan(r, 'Layanan bagasi', 330, 64, '#2F8FCB', '#FFFFFF', 0.68)
  c.kotak(W.tua, m.x0 + 0.08, m.x1 - 0.08, 0, 0.1, m.z0 + 0.08, m.z1 - 0.08).kotak(W.putih, m.x0, m.x1 - 0.25, 0.1, 1.02, m.z0, m.z1, { r: 0.05, kasar: 0.4 }).kotak(W.biru, m.x0 - 0.012, m.x0 + 0.05, 0.3, 0.8, m.z0 + 0.15, m.z1 - 0.15, { r: 0.01, kasar: 0.4 }).kotak(W.kayu, m.x0 - 0.06, m.x1, 1.02, 1.08, m.z0 - 0.05, m.z1 + 0.05, { r: 0.02 })
  for (const q of [-0.9, 0.9]) c.kotak(W.tua, m.x0 + 0.42, m.x0 + 0.46, 1.18, 1.52, mz + q - 0.28, mz + q + 0.28, { r: 0.01 }).kotak(W.baja, m.x0 + 0.42, m.x0 + 0.47, 1.08, 1.2, mz + q - 0.04, mz + q + 0.04, { r: 0 })
  for (const q of [m.z0 + 0.1, m.z1 - 0.1]) c.batang(W.putih, [m.x1 - 0.12, 1.05, q], [m.x1 - 0.12, 2.35, q], 0.04, 8)
  c.kotak(W.laut, m.x1 - 0.2, m.x1 - 0.04, 2.3, 2.9, m.z0, m.z1, { r: 0.03, kasar: 0.4 }); r.tegakX(tb, m.x1 - 0.21, 2.6, mz, 3.1, 0.5, -1, W.putih); r.tegakX(tb, m.x1 - 0.03, 2.6, mz, 3.1, 0.5, 1, W.putih)

  KARUSEL.forEach((k, i) => { const p = papan(r, String(i + 1), 96, 72, '#2F8FCB', '#FFFFFF', 0.95); for (const a of [1, -1] as const) r.tegakZ(p, k.x, 2.5, k.z + a * 0.095, 1.1, 0.8, a, W.putih) })
  for (const [u, z, a] of BANGKU) bangku(c, u, z, a)
  for (const [u, z, n] of TROLI) for (let i = 0; i < n; i++) troli(c, u + i * 0.28, z)
  TANAMAN.forEach(([u, z]) => pot(c, u, z))

  // mesin minuman di dinding barat
  MESIN_MINUM.forEach((q, i) => {
    const w: Hex = i === 1 ? W.putih : W.laut
    c.kotak(w, q.x0, q.x1, 0.06, 1.95, q.z0, q.z1, { r: 0.04, kasar: 0.35 }).kotak(LANGIT, q.x1 - 0.01, q.x1 + 0.015, 0.75, 1.75, q.z0 + 0.1, q.z1 - 0.28, { r: 0, nyala: 0.5 }).kotak(W.tua, q.x1 - 0.01, q.x1 + 0.02, 0.28, 0.5, q.z0 + 0.12, q.z1 - 0.3, { r: 0 })
    for (let t = 0; t < 3; t++) for (let u = 0; u < 4; u++) c.kotak([W.kuning, W.biru, W.putih, '#A6CDA8' as Hex][(t + u + i) % 4]!, q.x1 + 0.01, q.x1 + 0.03, 0.82 + t * 0.31, 1.02 + t * 0.31, q.z0 + 0.15 + u * 0.15, q.z0 + 0.25 + u * 0.15, { r: 0 })
  })
  // Papan penerbangan yang baru tiba, dua muka
  const d = PAPAN_DATANG, dx = (d.x0 + d.x1) / 2, dz = (d.z0 + d.z1) / 2
  const datang = r.pesan(420, 200, (q, w, h) => {
    q.fillStyle = '#2B5D8A'; q.fillRect(0, 0, w, h); q.font = '800 32px "Overpass Variable", Overpass, system-ui, sans-serif'; q.textBaseline = 'middle'; q.textAlign = 'left'
    q.fillStyle = '#6EC6F0'; q.fillText('Baru tiba', 18, 28); q.fillText('Karusel', 280, 28)
    for (let i = 0; i < 3; i++) { if (i % 2 === 0) { q.fillStyle = '#23507A'; q.fillRect(8, 54 + i * 46, w - 16, 44) } q.fillStyle = '#FFFFFF'; q.fillText(['Penerbangan 1', 'Penerbangan 2', 'Penerbangan 3'][i]!, 18, 79 + i * 46); q.fillStyle = '#FFCB52'; q.fillText(['1', '2', '1'][i]!, 330, 79 + i * 46) }
  })
  for (const u of [d.x0 + 0.1, d.x1 - 0.1]) c.kotak(W.putih, u - 0.05, u + 0.05, 0, 1.1, dz - 0.05, dz + 0.05, { r: 0.01 }).kotak(W.putih, u - 0.12, u + 0.12, 0, 0.05, d.z0, d.z1, { r: 0.01 })
  c.kotak(W.tua, d.x0, d.x1, 1.05, 2.45, dz - 0.07, dz + 0.07, { r: 0.03 }); for (const a of [1, -1] as const) r.tegakZ(datang, dx, 1.75, dz + a * 0.075, d.x1 - d.x0 - 0.12, 1.25, a, W.putih)

  // Pintu keluar di muka kaca
  const keluar = papan(r, 'Keluar', 200, 72, '#2F8FCB', '#FFFFFF', 0.72)
  for (const p of PINTU_DEPAN) {
    const S = SETENGAH_PINTU
    for (const u of [-S, S]) c.kotak(W.biru, p + u - 0.09, p + u + 0.09, 0, 2.6, Z - 0.35, Z + 0.1, { kasar: 0.4 })
    c.kotak(W.laut, p - S - 0.09, p + S + 0.09, 2.5, 3.1, Z - 0.35, Z + 0.1, { r: 0.03, kasar: 0.4 }).kotak(W.baja, p - S, p + S, 0, 0.02, Z - 0.35, Z + 0.35, { r: 0.006 })
    for (const a of [1, -1] as const) r.tegakZ(keluar, p, 2.8, a > 0 ? Z + 0.11 : Z - 0.36, 1.4, 0.5, a, W.putih)
  }

  // ---------- timur: parkir dan pengisian daya, rak, rambu
  for (const u of PARKIR.traktor) {
    c.kotak(W.putih, u - 0.3, u + 0.3, 0, 1.5, -13.95, -13.6, { r: 0.05 }).kotak(W.biru, u - 0.2, u + 0.2, 0.95, 1.3, -13.61, -13.59, { r: 0, nyala: 0.6 }).kotak(W.laut, u - 0.31, u + 0.31, 1.38, 1.46, -13.96, -13.59, { r: 0 })
    const p: [number, number, number][] = [[u + 0.2, 0.75, -13.6], [u + 0.35, 0.3, -13.4], [u + 0.3, 0.45, -13.05]]
    for (let i = 1; i < 3; i++) c.batang(W.tua, p[i - 1]!, p[i]!, 0.025, 5)
  }
  // dinding belakang: pintu layanan, pintu gulung, dan papan petunjuk
  const biru = '#2F8FCB', tanda = (s: string, u: number, y: number, l: number) => { c.kotak(W.laut, u - l / 2, u + l / 2, y - 0.3, y + 0.3, zb, zb + 0.12, { r: 0.03, kasar: 0.4 }); r.tegakZ(papan(r, s, Math.round(l * 100), 56, biru, '#FFFFFF', 0.78), u, y, zb + 0.125, l - 0.2, 0.46, 1, W.putih) }
  for (const u of [2.2, 20.4]) c.kotak(W.biru, u - 0.62, u + 0.62, 0, 2.2, zb, zb + 0.08, { r: 0.02, kasar: 0.4 }).kotak(W.putih, u - 0.52, u + 0.52, 0.02, 2.1, zb + 0.06, zb + 0.1, { r: 0.015 }).kotak(W.baja, u + 0.34, u + 0.42, 0.95, 1.15, zb + 0.1, zb + 0.15, { r: 0.01 }).kotak(LANGIT, u - 0.2, u + 0.2, 1.4, 1.85, zb + 0.095, zb + 0.11, { r: 0 })
  c.kotak(W.biru, 14.9, 18.6, 0, 3, zb, zb + 0.1, { r: 0.02, kasar: 0.4 }).kotak(LANGIT, 15.1, 18.4, 0.02, 2.82, zb + 0.08, zb + 0.13, { r: 0, kelas: KELAS.bilah })
  for (const q of [14.6, 18.9]) for (let i = 0; i < 3; i++) c.kotak(i % 2 ? W.putih : W.laut, q - 0.08, q + 0.08, i * 0.3, (i + 1) * 0.3, zb + 0.15, zb + 0.31, { r: 0.012 })
  tanda('Khusus petugas', 2.2, 2.65, 2.6); tanda('Isi daya', 11.15, 2.65, 1.8); tanda('Bongkar bagasi datang', 27.5, 2.9, 4.4)

  rak(c, 4.5, 6.6, -6.7, -5.7, 1); rak(c, 4.8, 7.9, 0.9, 1.8, 2)
  // lemari listrik dan alat di dinding belakang, dekat tabung koper
  for (let i = 0; i < 6; i++) { const u = -5.6 + i * 0.95; c.kotak(W.putih, u, u + 0.9, 0.1, 2, -13.95, -13.3, { r: 0.02 }).kotak(W.biru, u + 0.12, u + 0.78, 1.55, 1.68, -13.31, -13.285, { r: 0 }).kotak(W.baja, u + 0.74, u + 0.8, 0.9, 1.15, -13.31, -13.27, { r: 0.005 }); if (i % 2) c.kotak(W.biru, u + 0.16, u + 0.24, 1.36, 1.44, -13.31, -13.285, { r: 0, nyala: 1 }) }
  // meja kerja petugas di sisi sekat
  c.kotak(W.kayu, -10.75, -10, 0.84, 0.9, 8.2, 10.6, { r: 0.015 }); for (const z of [8.3, 10.5]) c.kotak(W.putih, -10.7, -10.05, 0, 0.84, z - 0.05, z + 0.05, { r: 0.01 })
  c.kotak(W.laut, -10.6, -10.2, 0.9, 1.15, 8.4, 9, { r: 0.03 }).kotak(W.putih, -10.6, -10.25, 0.9, 1.1, 9.3, 9.7, { r: 0.02 }).kotak(W.biru, -10.55, -10.2, 0.9, 1.05, 9.9, 10.4, { r: 0.02 })
  // kerucut di tepi tempat bongkar
  for (const [u, z] of [[23.4, -9.1], [26, -8.9], [33.2, -9.1], [33.2, -10.8]] as const) c.kotak(W.kuning, u - 0.17, u + 0.17, 0, 0.04, z - 0.17, z + 0.17, { r: 0.01 }).batang(W.kuning, [u, 0.04, z], [u, 0.55, z], 0.12, 10, {}, 0.03).batang(W.putih, [u, 0.24, z], [u, 0.36, z], 0.088, 10, {}, 0.062)
  // nomor tiap cabang, kuning seperti alur koper berangkat
  denah.kereta.forEach((_, i) => {
    const b = denah.benda(`cabang${i + 1}`), u = b.x0 - 0.3, z = b.z1 - 0.1, p = papan(r, String(i + 1), 72, 72, '#FFCB52', '#16232B', 0.85)
    c.batang(W.putih, [u, 0, z], [u, 2.1, z], 0.04, 8).kotak(W.kuning, u - 0.32, u + 0.32, 1.9, 2.54, z - 0.05, z + 0.05, { r: 0.03 })
    for (const a of [1, -1] as const) r.tegakZ(p, u, 2.22, z + a * 0.055, 0.56, 0.56, a, W.putih)
  })
  // Pagar rendah melindungi zona palet timur dari pintu kereta
  for (const z of [2.3, 8.3]) c.batang(W.kuning, [33.6, 0.45, z], [35.6, 0.45, z], 0.04, 8).batang(W.kuning, [33.6, 0, z], [33.6, 0.5, z], 0.05, 8).batang(W.kuning, [35.6, 0, z], [35.6, 0.5, z], 0.05, 8)
  return { c, g, r }
}

const geometriGerbong = () => {
  const c = new Bentuk()
  c.kotak(W.putih, -1.1, 1.1, 0.3, 0.42, -0.7, 0.7, { r: 0.03 }).kotak(W.biru, -1.11, 1.11, 0.33, 0.38, -0.71, 0.71, { r: 0 })
  for (const s of [-1.07, 1.07]) { for (const z of [-0.62, 0, 0.62]) c.kotak(W.putih, s - 0.025, s + 0.025, 0.42, 1.15, z - 0.025, z + 0.025, { r: 0 }); c.kotak(W.laut, s - 0.03, s + 0.03, 1.1, 1.17, -0.66, 0.66, { r: 0.01 }) }
  for (const x of [-0.75, 0.75]) for (const z of [-0.58, 0.58]) c.batang(W.karet, [x, 0.15, z - 0.05], [x, 0.15, z + 0.05], 0.15, 10)
  return c.kotak(W.karet, 1.08, 1.55, 0.26, 0.31, -0.04, 0.04, { r: 0 }).jadi()
}
/** Garpu di +x; tengah badan di titik asal. */
const geometriForklift = () => {
  const c = new Bentuk()
  c.kotak(W.laut, -0.75, 0.35, 0.18, 0.62, -0.45, 0.45, { r: 0.08, kasar: 0.35 }).kotak(W.tua, -0.95, -0.55, 0.2, 0.9, -0.46, 0.46, { r: 0.1, kasar: 0.35 }).kotak(W.karet, -0.5, -0.1, 0.62, 0.74, -0.24, 0.24, { r: 0.04 }).kotak(W.karet, -0.55, -0.45, 0.74, 1.15, -0.24, 0.24, { r: 0.03 })
  for (const x of [-0.62, 0.3]) for (const z of [-0.4, 0.4]) c.batang(W.putih, [x, x < 0 ? 0.85 : 0.6, z], [x * 0.85, 1.95, z], 0.03, 6)
  c.kotak(W.putih, -0.66, 0.4, 1.93, 1.99, -0.46, 0.46, { r: 0.02 }).kotak(W.kuning, -0.3, -0.16, 1.99, 2.09, -0.07, 0.07, { r: 0.02, nyala: 0.6 })
  for (const z of [-0.26, 0.26]) c.kotak(W.tua, 0.5, 0.6, 0.06, 2.05, z - 0.04, z + 0.04, { r: 0.01 }).kotak(W.baja, 0.6, 1.75, 0.06, 0.1, z - 0.06, z + 0.06, { r: 0 })
  c.kotak(W.tua, 0.5, 0.6, 1.98, 2.05, -0.3, 0.3, { r: 0.01 }).kotak(W.tua, 0.58, 0.63, 0.1, 0.5, -0.4, 0.4, { r: 0.01 }).batang(W.karet, [0.16, 0.62, 0], [0.08, 0.95, 0], 0.03, 6)
  for (const x of [-0.6, 0.36]) for (const z of [-0.42, 0.42]) c.batang(W.karet, [x, 0.19, z - 0.07], [x, 0.19, z + 0.07], 0.19, 12)
  return c.jadi()
}
const geometriPalet = () => {
  const c = new Bentuk()
  for (const z of [-0.42, 0, 0.42]) c.kotak(W.kayu, -0.6, 0.6, 0, 0.12, z - 0.05, z + 0.05, { r: 0 })
  for (let i = 0; i < 5; i++) c.kotak(W.kayu, -0.58 + i * 0.245, -0.4 + i * 0.245, 0.12, 0.15, -0.5, 0.5, { r: 0 })
  const w: Hex[] = ['#F2E7D8', W.putih, LANGIT, '#F2E7D8', W.putih, W.kayu, '#F2E7D8', LANGIT]
  for (let i = 0; i < 8; i++) { const x = i & 1 ? 0.01 : -0.55, z = i & 2 ? 0.01 : -0.46, y = i & 4 ? 0.62 : 0.15; if (i !== 7) c.kotak(w[i]!, x, x + 0.54, y, y + 0.46, z, z + 0.45, { r: 0.015 }) }
  return c.kotak(W.biru, -0.56, 0.56, 0.36, 0.42, -0.467, 0.467, { r: 0 }).jadi()
}

/** Matriks koper: arah di sumbu y, lalu kemiringan th di bidang jalannya; `naik` dan `maju` menggeser titik asal. */
function tulisMiring(a: { [n: number]: number }, i: number, x: number, y: number, z: number, arah: number, th: number, s: number, maju: number) {
  const o = i * 16, c = Math.cos(arah), n = Math.sin(arah), ct = Math.cos(th) * s, st = Math.sin(th) * s
  a[o] = c * ct; a[o + 1] = st; a[o + 2] = -n * ct; a[o + 3] = 0
  a[o + 4] = -c * st; a[o + 5] = ct; a[o + 6] = n * st; a[o + 7] = 0
  a[o + 8] = n * s; a[o + 9] = 0; a[o + 10] = c * s; a[o + 11] = 0
  a[o + 12] = x + maju * c; a[o + 13] = y; a[o + 14] = z - maju * n; a[o + 15] = 1
}
const MIRING_NAIK = Math.atan2(yBan(X_LERENG[1]) - yBan(X_LERENG[0]), X_LERENG[0] - X_LERENG[1]), MIRING_TURUN = Math.atan2(yTurun(Z_LERENG[1]) - yTurun(Z_LERENG[0]), Z_LERENG[1] - Z_LERENG[0])
/** Kemiringan ban di tempat koper; diperhalus di kedua ujung lereng. */
function kemiringan(x: number, z: number): number {
  if (Math.abs(z - Z_BAN) < 0.06) return MIRING_NAIK * halus((X_LERENG[0] - x) / 0.7 + 0.5) * halus((x - X_LERENG[1]) / 0.7 + 0.5)
  return z > Z_BAN && z <= Z_LERENG[1] + 0.02 ? MIRING_TURUN * halus((z - Z_LERENG[0]) / 0.7 + 0.5) * halus((Z_LERENG[1] - z) / 0.5) : 0
}

const geometriIsi = rakit('lantai1.isi', () => { const { c, g } = isi(); return { c: c.jadi(), g: g.jadi(false) } })

export const buatLantai1: PembuatBagian = (alat) => {
  const akar = new Group(), pudar = new Pudar(akar), rendah = alat.mutu === 'rendah', dinding = alat.bahan.ambil('dinding'), polos = alat.bahan.ambil('koper')
  akar.name = 'lantai1'
  const geo = geometriIsi(), i = isi(BentukBisu), pasang = (nama: string, g: BufferGeometry, b: Material, urut = 0) => { const m = new Mesh(g, b); m.name = nama; m.renderOrder = urut; return pudar.tambah(m) }
  pasang('lantai1-isi', geo.c, dinding); pasang('lantai1-kaca-dalam', geo.g, alat.bahan.ambil('kaca'), 3)
  const rambu = i.r.jadi(() => alat.hamparan?.dispatchEvent(new Event('gambar')))
  rambu.mesh.name = 'lantai1-rambu'; pudar.tambah(rambu.mesh)

  const nBilah = Math.round(KELILING_KARUSEL / 0.34), jedaBilah = KELILING_KARUSEL / nBilah
  const kawan = (nama: string, g: BufferGeometry, n: number) => pudar.tambah(instans(nama, g, polos, n))
  const mBilah = kawan('bilah-karusel', new Bentuk().kotak(KARET, -0.18, 0.15, -0.02, 0.012, -0.46, 0.46, { r: 0, kelas: KELAS.polos, m: new Matrix4().makeRotationZ(0.035) }).jadi(), nBilah * 2)
  const mSirip = kawan('sirip-tiba', new Bentuk().kotak('#8FA8B7', -0.03, 0.03, -0.004, 0.008, -0.42, 0.42, { r: 0 }).jadi(), rendah ? 1 : 100)
  const mKoper = kawan('koper-tiba', geometriKoper(), 170), mGerbong = kawan('gerbong-tiba', geometriGerbong(), 10), mTraktor = kawan('traktor-tiba', geometriTraktor(), 6)
  const mForklift = kawan('forklift', geometriForklift(), 1), mPalet = kawan('palet', geometriPalet(), LETAK_PALET.length + 1)
  const semak = letakSemak(), gSemak = buatSemak(), mSemak = pudar.tambah(instans('semak-lantai1', gSemak, pinjamBahanLuar(alat).daun, semak.length))
  semak.forEach((q, i) => tulisMatriks(mSemak.instanceMatrix.array, i, q.x, q.y, q.z, q.arah, q.s)); mSemak.count = semak.length
  const mSemakModel = new ModelLod(mSemak, alat, 'semak')
  const mKoperModel = new ModelLod(mKoper, alat, 'koper-bagasi', rebahkan), mTraktorModel = new ModelLod(mTraktor, alat, 'traktor', beriPengemudi)
  const gelap = buatBahanBayangan({ tinggi: 1.5 }), bayangan = [mGerbong, mTraktor, mForklift].map((m) => { const b = new InstancedMesh(m.geometry, gelap, m.instanceMatrix.count); b.instanceMatrix = m.instanceMatrix; b.name = `bayangan-${m.name}`; b.frustumCulled = false; b.count = 0; akar.add(b); return { b, m } })

  const tulis = (m: InstancedMesh, x: number, y: number, z: number, arah: number, s = 1) => { if (m.count < m.instanceMatrix.count) tulisMatriks(m.instanceMatrix.array, m.count++, x, y, z, arah, s) }
  for (const q of LETAK_PALET) tulis(mPalet, q[0], 0, q[1], q[2])
  const warna = new Map<number, Color>(), warnaId = (id: number) => { let w = warna.get(id); if (!w) warna.set(id, (w = new Color(warnaKoperTiba(id)))); return w }
  mKoper.setColorAt(0, new Color('#FFFFFF'))
  const f: LetakForklift = { x: 0, z: 0, arah: 0, garpu: 0, palet: { x: TEMPAT_PALET[0]![0], z: TEMPAT_PALET[0]![1], arah: 0, y: 0 } }, q = { x: 0, z: 0, arah: 0 }
  const xAkhir = B1.x1 - 0.5, L1 = xAkhir - tengahX(TURUN[0]!), LT = Z_LERENG[1] - Z_BAN

  return {
    akar,
    perbarui(b: Bingkai) {
      pudar.atur(b.lihatL1)
      const tampak = b.lihatL1 > 0.005
      for (const x of bayangan) x.b.visible = b.lihatL1 > 0.5
      if (!tampak) return
      mKoperModel.pilih(b.lod === 0 && b.ppm < 90 ? 1 : b.lod); mTraktorModel.pilih(b.lod); mSemakModel.pilih(rendah ? 2 : b.lod)
      const t = b.t
      mBilah.count = mSirip.count = mKoper.count = mGerbong.count = mTraktor.count = mForklift.count = 0
      for (let c = 0; c < 2; c++) for (let k = 0; k < nBilah; k++) { alurKarusel(c, k * jedaBilah + ((t * LAJU_KARUSEL) % jedaBilah), 0, q); tulis(mBilah, q.x, KARUSEL[c]!.h, q.z, q.arah) }
      if (!rendah) {
        const g = (t * LAJU_BAN) % 1
        for (let d = g; d < L1; d++) { const x = xAkhir - d; tulis(mSirip, x, yBan(x), Z_BAN, Math.PI) }
        for (const u of TURUN) { const x = tengahX(u); for (let d = 0.55 + mod1(g + xAkhir - x); d < LT; d++) tulis(mSirip, x, yTurun(Z_BAN + d), Z_BAN + d, Math.PI * 1.5) }
      }
      tiapKoperTiba(t, (id, o) => {
        const n = mKoper.count
        if (n >= mKoper.instanceMatrix.count || o.larut >= 0.98) return
        const tegak = 1 - o.rebah, th = (tegak * Math.PI) / 2, s = o.skala * (1 - jepit(o.larut)), a = Math.sin(th)
        mKoper.setColorAt(n, warnaId(id))
        tulisMiring(mKoper.instanceMatrix.array, n, o.x, o.y + (a * UKURAN.panjang * s) / 2, o.z, o.arah, th + (tegak ? 0 : kemiringan(o.x, o.z)), s, (a * UKURAN.tinggi * s) / 2)
        mKoper.count = n + 1
      })
      tiapKereta(t, (j, l) => tulis(j ? mGerbong : mTraktor, l.x, 0, l.z, l.arah, 1 - l.larut))
      for (const x of PARKIR.gerbong) tulis(mGerbong, x, 0, PARKIR.z, 0)
      for (const x of PARKIR.traktor) tulis(mTraktor, x, 0, PARKIR.z, 0)
      letakForklift(t, f); tulis(mForklift, f.x, 0, f.z, f.arah)
      tulisMatriks(mPalet.instanceMatrix.array, LETAK_PALET.length, f.palet.x, f.palet.y, f.palet.z, f.palet.arah, 1); mPalet.count = LETAK_PALET.length + 1
      for (const x of bayangan) { x.b.count = x.m.count; x.b.geometry = x.m.geometry }
      for (const m of [mBilah, mSirip, mKoper, mGerbong, mTraktor, mForklift, mPalet]) m.instanceMatrix.needsUpdate = true
      mKoper.instanceColor!.needsUpdate = true
    },
    buang() {
      pudar.buang(); rambu.buang(); mKoperModel.buang(); mTraktorModel.buang(); mSemakModel.buang(); mSemak.dispose(); gelap.dispose()
      for (const x of bayangan) x.b.dispose()
      for (const m of [mBilah, mSirip, mKoper, mGerbong, mTraktor, mForklift, mPalet]) m.dispose()
      akar.clear()
    },
  }
}
const mod1 = (v: number) => v - Math.floor(v)
