import { BufferAttribute, BufferGeometry, Shape, ShapeGeometry } from 'three'
import { denah, TAPAK } from '../denah'
import { JALUR_KERETA } from '../gerak-tiba'
import { jumlahAwal, letakKoperTertinggal, letakTerlambat } from '../tertinggal'
import type { Bentuk, Hex } from './gedung'

/* Pita alur, zona, dan angka zona di lantai. Semuanya menyatu dengan mesh lantai (warna verteks di atas teraso), jadi tanpa panggilan gambar tambahan. */

export type Titik2 = readonly [number, number]
export type Garis = readonly Titik2[]
/** Tinggi tiap lapis di atas lantai (m). */
export const LAPIS_LANTAI = { zona: 0.003, tepi: 0.005, angka: 0.007, pita: 0.009, panah: 0.012 } as const
export const RONA = { zona: '#FAFDFF', zonaTua: '#F4FAFE', tepi: '#C9E7F7', angka: '#A5D8F2', pita: '#8FD2F3', tipis: '#CDEAF8', panah: '#1F7DBA', kopZona: '#FFFEFA', kopTepi: '#FFE7AE', kopAngka: '#FFD46F', kopPita: '#FFCB52', kopPanah: '#8A5A00', telat: '#EE9C8E', telatIsi: '#FFFBFA', telatBayang: '#E5937F', jalur: '#D3EAF7' } as const satisfies Record<string, Hex>

/** Membulatkan sudut garis dengan jari r. */
export function tumpulkan(p: Garis, r: number): Titik2[] {
  const h: Titik2[] = [p[0]!]
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), d = Math.min(r, l1 / 2, l2 / 2)
    if (d < 1e-4) { h.push(b); continue }
    const s: Titik2 = [b[0] + ((a[0] - b[0]) / l1) * d, b[1] + ((a[1] - b[1]) / l1) * d], e: Titik2 = [b[0] + ((c[0] - b[0]) / l2) * d, b[1] + ((c[1] - b[1]) / l2) * d]
    for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; h.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]) }
  }
  h.push(p[p.length - 1]!)
  return h.filter((q, i) => i === 0 || Math.hypot(q[0] - h[i - 1]![0], q[1] - h[i - 1]![1]) > 1e-4)
}

/** Garis tebal rebah di lantai, menghadap ke atas. */
export function goresan(p: Garis, lebar: number, y: number): BufferGeometry {
  const n = p.length, pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), uv = new Float32Array(n * 4), ix: number[] = []
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[Math.min(n - 1, i + 1)]!
    let ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1]
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz)
    if (la) { ax /= la; az /= la } else { ax = bx / lb; az = bz / lb }
    if (lb) { bx /= lb; bz /= lb } else { bx = ax; bz = az }
    let mx = -(az + bz), mz = ax + bx
    const lm = Math.hypot(mx, mz) || 1
    mx /= lm; mz /= lm
    const s = lebar / 2 / Math.max(0.35, mx * -az + mz * ax)
    pos.set([b[0] + mx * s, y, b[1] + mz * s, b[0] - mx * s, y, b[1] - mz * s], i * 6)
    nor.set([0, 1, 0, 0, 1, 0], i * 6)
    if (i) { const q = i * 2; ix.push(q - 2, q, q - 1, q - 1, q, q + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(ix)
  return g
}

const persegi = (x0: number, x1: number, z0: number, z1: number, r: number): Titik2[] => {
  const h: Titik2[] = []
  for (const [cx, cz, m] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]] as const) for (let k = 0; k <= 6; k++) { const a = ((m + k / 6) * Math.PI) / 2; h.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]) }
  return h
}
/** Bidang zona bersudut bulat dengan garis tepi tipis. */
export function zona(b: Bentuk, x0: number, x1: number, z0: number, z1: number, isi: Hex, tepi: Hex) {
  const q = persegi(x0, x1, z0, z1, 0.9), s = new Shape()
  q.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)))
  b.tambah(isi, new ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, LAPIS_LANTAI.zona, 0))
  b.tambah(tepi, goresan([...q, q[0]!, q[1]!], 0.07, LAPIS_LANTAI.tepi))
}

const busur = (cx: number, cz: number, r: number, a: number, b: number): Titik2[] => Array.from({ length: 17 }, (_, i) => { const t = ((a + ((b - a) * i) / 16) * Math.PI) / 180; return [cx + r * Math.cos(t), cz + r * Math.sin(t)] as const })
const lengkung = (cx: number, cy: number, r: number, a: number, b: number, n = 18): Titik2[] => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as const })
/** Angka satu garis setinggi 1, x ke kanan, y ke atas. */
const ANGKA: Readonly<Record<number, readonly Garis[]>> = {
  1: [[[-0.2, 0.27], [0.06, 0.47], [0.06, -0.5]]],
  2: [[...lengkung(0, 0.18, 0.28, 172, -38), [-0.29, -0.44], [0.32, -0.44]]],
  3: [lengkung(0, 0.21, 0.24, 155, -90), lengkung(0, -0.18, 0.28, 90, -155)],
  4: [[[0.12, -0.5], [0.12, 0.42], [-0.32, -0.2], [0.34, -0.2]]],
  5: [[[0.26, 0.44], [-0.2, 0.44], [-0.24, 0.02], ...lengkung(-0.01, -0.16, 0.29, 128, -150)]],
  6: [lengkung(0, -0.17, 0.28, 0, 360, 30), [[0.14, 0.47], [-0.08, 0.24], [-0.22, 0.0], [-0.279, -0.19]]],
}
/** Angka besar rebah di lantai: kanan = +x, atas = -z, jadi terbaca tegak dari arah kamera. */
export function angka(b: Bentuk, n: number, x: number, z: number, tinggi: number, w: Hex) {
  for (const g of ANGKA[n]!) b.tambah(w, goresan(g.map(([u, v]) => [x + u * tinggi, z - v * tinggi] as const), tinggi * 0.13, LAPIS_LANTAI.angka))
}

/** Pita alur dengan panah kecil searah jalan. */
export function pita(b: Bentuk, p: Garis, lebar: number, w: Hex, panah: Hex | null, jeda = 2.6, r = 0.5) {
  const q = tumpulkan(p, r)
  b.tambah(w, goresan(q, lebar, LAPIS_LANTAI.pita))
  if (!panah) return
  let total = 0
  for (let i = 1; i < q.length; i++) total += Math.hypot(q[i]![0] - q[i - 1]![0], q[i]![1] - q[i - 1]![1])
  const n = Math.max(1, Math.round(total / jeda)), s = lebar * 0.27
  for (let k = 0; k < n; k++) {
    let d = ((k + 0.5) * total) / n
    for (let i = 1; i < q.length; i++) {
      const a = q[i - 1]!, c = q[i]!, l = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (d > l) { d -= l; continue }
      if (l < 0.35) break // panah di tengah belokan tampak miring
      const ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l, x = a[0] + ux * d, z = a[1] + uz * d, t = (u: number, v: number): Titik2 => [x + ux * u - uz * v, z + uz * u + ux * v]
      b.tambah(panah, goresan([t(-s * 0.6, -s), t(s * 0.6, 0), t(-s * 0.6, s)], lebar * 0.13, LAPIS_LANTAI.panah))
      break
    }
  }
}

export interface Pita { lantai: 'L1' | 'L2'; titik: Garis; lebar: number; utama: boolean }
/** Semua pita tetap, dari denah. Pita di dalam antrean mengikuti bentuk antrean pada rekaman dan dibuat pembatas.ts. */
export function daftarPita(): Pita[] {
  const j = (id: string) => denah.jalan(id).titikSudut, L2 = (titik: Garis, lebar = 0.56, utama = true): Pita => ({ lantai: 'L2', titik, lebar, utama }), L1 = (titik: Garis, lebar = 0.6): Pita => ({ lantai: 'L1', titik, lebar, utama: true })
  const keAman = j('ke-keamanan'), zl = keAman[1]![1], bagi = j('bagi-jalur'), tunggu = j('ke-tunggu'), xt = tunggu[0]![0], zt = tunggu[1]![1], jalur = denah.jalurKeamanan.map((q) => q.titikSudut)
  const h = [L2(j('masuk')), L2(j('langsung'), 0.34, false), L2([[denah.jalan('antre-loket1').titikSudut[0]![0], zl], ...keAman.slice(2)]), L2(bagi, 0.44), L2(j('bagi-jalur-belakang'), 0.44)]
  for (const q of jalur) h.push(L2([q[0]!, [xt, q[q.length - 1]![1]]], 0.5))
  h.push(L2([[xt, tunggu[0]![1]], [xt, zt], tunggu[tunggu.length - 1]!]), L2([[xt, jalur[0]![0]![1]], [xt, zt]]), L2(j('gate1')), L2(j('gate2')))
  // Koper: di sisi dalam ban, memutar di timur cabang terakhir, lalu keluar lewat pintu timur bersama kereta
  const maju = denah.benda('ban-maju'), sortir = denah.benda('ban-sortir'), tr = j('traktor'), xk = maju.x1 + 0.75, zk = sortir.z0 - 1.5, xe = sortir.x1 + 1.3, zTr = tr[0]![1]
  h.push(L1([[xk, maju.z0 + 0.3], [xk, zk], [xe, zk], [xe, zTr], [TAPAK.x + 0.4, zTr]]), L1([[tr[0]![0], zTr], [xe, zTr]]))
  return h
}

/** Tempat menumpuknya yang tertinggal: bingkai koral tipis, dan garis bayangan untuk tiap tempat yang terisi pada kondisi awal. */
function zonaTertinggal(b: Bentuk, id: 'zona-koper-tertinggal' | 'zona-terlambat') {
  const q = denah.benda(id), l = { x: 0, z: 0, arah: 0 }, y = LAPIS_LANTAI.angka, koper = id === 'zona-koper-tertinggal', n = koper ? jumlahAwal().koper : jumlahAwal().orang
  // Bingkai koper pas untuk kondisi awal; pada keadaan yang lebih buruk kopernya terlihat meluber ke luar bingkai
  let x1 = q.x1
  if (koper) { x1 = 0; for (let i = 0; i < n; i++) if (letakKoperTertinggal(i, l)) x1 = Math.max(x1, l.x + 0.8) }
  zona(b, q.x0, x1, q.z0, q.z1, RONA.telatIsi, RONA.telat)
  const bulat = Array.from({ length: 15 }, (_, i): Titik2 => [0.27 * Math.cos((i * Math.PI) / 7), 0.27 * Math.sin((i * Math.PI) / 7)])
  for (let i = 0; i < n; i++) {
    if (!(koper ? letakKoperTertinggal : letakTerlambat)(i, l)) break
    const u = 0.4, v = 0.27, p: Titik2[] = koper ? [[0, -v], [u, -v], [u, v], [-u, v], [-u, -v], [0, -v]] : bulat
    b.tambah(RONA.telatBayang, goresan(p.map(([s, t]) => [l.x + s, l.z + t] as const), 0.06, y))
  }
}
/** Lajur kereta datang: dua garis tipis dari pintu timur, menyusuri tempat bongkar, lalu keluar lagi. */
function lajurDatang(b: Bentuk) {
  const p: Titik2[] = [], q = { x: 0, z: 0, arah: 0 }
  for (let d = 0; d < JALUR_KERETA.panjang; d += 0.4) { JALUR_KERETA.titik(d, q); if (q.x < TAPAK.x + 0.3) p.push([q.x, q.z]) }
  for (const s of [-0.95, 0.95]) b.tambah(RONA.jalur, goresan(p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)]!, c = p[Math.min(p.length - 1, i + 1)]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [x - ((c[1] - a[1]) / l) * s, z + ((c[0] - a[0]) / l) * s] as const }), 0.09, LAPIS_LANTAI.tepi))
}

/** Zona, angka, dan pita satu lantai. */
export function lukisLantai(b: Bentuk, lantai: 'L1' | 'L2') {
  const R = RONA
  if (lantai === 'L2') {
    zona(b, -35.4, -31.5, -8.4, 13.3, R.zona, R.tepi); angka(b, 1, -33.6, 4.9, 2.7, R.angka)
    zona(b, -31, -8.05, -9.5, 13.3, R.zonaTua, R.tepi); angka(b, 2, -20, 9.55, 2.3, R.angka)
    zona(b, -35.4, -31.5, -13.4, -8.9, R.zonaTua, R.tepi); angka(b, 3, -33.4, -10.4, 2.3, R.angka)
    zona(b, -7.9, 21, -7.4, 13.3, R.zona, R.tepi); angka(b, 4, 6.4, 9.6, 3.2, R.angka)
    zona(b, 21.6, 35.4, -13.4, 13.3, R.zonaTua, R.tepi); angka(b, 6, 33.4, 5.75, 1.9, R.angka)
    zonaTertinggal(b, 'zona-terlambat')
  } else {
    zona(b, -10.4, 35.2, -13.4, 13.75, R.kopZona, R.kopTepi); angka(b, 5, -5, 10.4, 3.6, R.kopAngka)
    zona(b, -35.4, -11.6, -13.4, 13.4, R.zona, R.tepi); lajurDatang(b); zonaTertinggal(b, 'zona-koper-tertinggal')
    for (const id of ['parkir-kereta', 'bongkar-tiba']) { const q = denah.benda(id); zona(b, q.x0, q.x1, q.z0, q.z1, R.zona, R.tepi) }
    // garis tunggu di sekeliling tiap karusel
    for (const id of ['karusel1', 'karusel2']) { const q = denah.benda(id), r = (q.z1 - q.z0) / 2, z = (q.z0 + q.z1) / 2; b.tambah(R.tepi, goresan([...busur(q.x1 - r, z, r + 0.5, -90, 90), ...busur(q.x0 + r, z, r + 0.5, 90, 270), [q.x1 - r, z - r - 0.5]], 0.09, LAPIS_LANTAI.angka)) }
  }
  for (const p of daftarPita()) if (p.lantai === lantai) {
    if (lantai === 'L1') pita(b, p.titik, p.lebar, R.kopPita, R.kopPanah, 3)
    else pita(b, p.titik, p.lebar, p.utama ? R.pita : R.tipis, p.utama ? R.panah : R.pita)
  }
}
