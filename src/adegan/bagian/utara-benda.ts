import { BufferAttribute, Matrix4, Vector3, type BufferGeometry, type IUniform, type Material } from 'three'
import { BENDA, MUKA } from '../prosedural/bahan-luar'
import { Penyusun, type Opsi } from '../prosedural/penyusun'
import {
  HOTEL, JEMBATAN, KAFE, KIOS, KOLAM, LAMPU_UTARA, LATAR, MEJA_ATAP, MEJA_KIOS, MEJA_TERAS, PINTU_KAFE, PLAZA, SEKAT_KAFE, SETAPAK, TANGGA, TERAS, TERAS_ATAP, tepiKolam, Y_ATAP, Y_TERAS, type Meja } from '../prosedural/rencana-utara'
import { Y_TANAH } from '../prosedural/terrain'
import { rakit } from '../rakit'

/** Bentuk kawasan utara. Semua yang tegak, termasuk itik, ada dalam satu geometri; geraknya di shader menurut aGerak. */
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
const B = { tint: BENDA.beton } as const, K = { tint: BENDA.kaca, kasar: 0.12 } as const
const PUTIH = '#FFFFFF', LANGIT = '#6EC6F0', LAUT = '#2F8FCB', TUA = '#2B5D8A', KAYU = '#E2CBAC', KAYU_TUA = '#D0B38C', KACA = '#7FB4D2', KACA_GELAP = '#5B8FB2', HIJAU = '#BCD3A2', BAJA = '#EBF0F4'

/* ------------------------------------------------------------------ muka tanah: setapak dan pelataran */
export const buatMukaUtara = rakit('utara.muka', (): BufferGeometry => {
  const p = new Penyusun(), ubin = { tint: MUKA.ubin }, polos = { tint: MUKA.polos }
  const pita = (q: readonly (readonly [number, number])[], lebar: number, y: number, warna: string, o: Opsi) => {
    const n = q.length, tutup = q[0]![0] === q[n - 1]![0] && q[0]![1] === q[n - 1]![1], sisi = q.map(([x, z], i) => { const a = q[i ? i - 1 : tutup ? n - 2 : 0]!, b = q[i < n - 1 ? i + 1 : tutup ? 1 : n - 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * lebar / 2, nz = ((b[0] - a[0]) / l) * lebar / 2; return [[x + nx, y, z + nz], [x - nx, y, z - nz]] as const })
    for (let i = 1; i < n; i++) p.segi4(warna, sisi[i - 1]![0], sisi[i]![0], sisi[i]![1], sisi[i - 1]![1], o)
  }
  for (const s of SETAPAK) pita(s.p, s.lebar, 0.012, '#F6F7F6', polos)
  for (const s of SETAPAK) pita(s.p, s.lebar - 0.36, 0.024, '#EFEBE2', ubin)
  for (const t of LATAR) {
    p.rata('#F7F8F8', t.x0, t.x1, t.z0, t.z1, 0.03, polos)
    const datar = t.x1 - t.x0, n = Math.max(1, Math.round(datar / 2.4)), m = Math.max(1, Math.round((t.z1 - t.z0) / 2.4)), a = datar / n, b = (t.z1 - t.z0) / m
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) p.rata((i + j) % 2 ? '#F0F2F3' : '#E7ECEE', t.x0 + i * a + 0.09, t.x0 + (i + 1) * a - 0.09, t.z0 + j * b + 0.09, t.z0 + (j + 1) * b - 0.09, 0.036, ubin)
  }
  return p.jadi('utara-muka')
})

/* ------------------------------------------------------------------ alat kecil */
/** Garis huruf sederhana, satuan = tinggi huruf besar. Goresan bertepi persegi, menghadap +z. */
const busur = (cx: number, cy: number, r: number, a0: number, a1: number, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const })
const HURUF: Record<string, { w: number; g: readonly (readonly (readonly [number, number])[])[] }> = {
  K: { w: 0.7, g: [[[0.08, 0], [0.08, 1]], [[0.62, 1], [0.1, 0.42]], [[0.28, 0.6], [0.66, 0]]] },
  H: { w: 0.8, g: [[[0.08, 0], [0.08, 1]], [[0.7, 0], [0.7, 1]], [[0.08, 0.5], [0.7, 0.5]]] },
  e: { w: 0.7, g: [[[0.08, 0.34], [0.6, 0.34], ...busur(0.34, 0.34, 0.27, 0, 315, 14)]] },
  t: { w: 0.46, g: [[[0.2, 0.9], [0.2, 0.2], ...busur(0.36, 0.2, 0.16, 180, 280, 4)], [[0.03, 0.62], [0.42, 0.62]]] },
  a: { w: 0.7, g: [busur(0.34, 0.33, 0.27, 0, 360, 14), [[0.6, 0.64], [0.6, 0]]] },
  o: { w: 0.72, g: [busur(0.35, 0.33, 0.27, 0, 360, 14)] },
  l: { w: 0.24, g: [[[0.1, 0], [0.1, 1]]] },
  r: { w: 0.46, g: [[[0.1, 0], [0.1, 0.64]], busur(0.36, 0.36, 0.26, 180, 75, 5)] },
  g: { w: 0.7, g: [busur(0.34, 0.33, 0.27, 0, 360, 14), [[0.6, 0.64], [0.6, -0.04], ...busur(0.34, -0.04, 0.26, 0, -150, 7)]] },
  f: { w: 0.42, g: [[[0.16, 0], [0.16, 0.78], ...busur(0.32, 0.8, 0.16, 180, 70, 4)], [[0, 0.6], [0.38, 0.6]]] },
}
export const lebarTulisan = (s: string, h: number) => [...s].reduce((n, c) => n + HURUF[c]!.w * h, 0)
export function tulis(p: Penyusun, s: string, x: number, y: number, z: number, h: number, warna: string, tebal = 0.17) {
  const t = (h * tebal) / 2
  for (const c of s) {
    for (const g of HURUF[c]!.g) for (let i = 1; i < g.length; i++) {
      const [ax, ay] = g[i - 1]!, [bx, by] = g[i]!, l = Math.hypot(bx - ax, by - ay) || 1, ux = ((bx - ax) / l) * t * 0.8, uy = ((by - ay) / l) * t * 0.8, nx = -uy / 0.8, ny = ux / 0.8
      // hanya ujung goresan yang dipanjangkan penuh; di dalam lengkung cukup menutup sambungannya, supaya tepinya tidak bergerigi
      const e = i > 1 ? 0.3 : 1, f = i < g.length - 1 ? 0.3 : 1
      const A = [x + ax * h - ux * e, y + ay * h - uy * e], C = [x + bx * h + ux * f, y + by * h + uy * f]
      p.segi4(warna, [A[0]! - nx, A[1]! - ny, z], [C[0]! - nx, C[1]! - ny, z], [C[0]! + nx, C[1]! + ny, z], [A[0]! + nx, A[1]! + ny, z])
    }
    x += HURUF[c]!.w * h
  }
}
/** Menebalkan penampang (z, y) sepanjang x; titik berlawanan jarum jam dilihat dari timur dengan utara di kanan. */
const SUMBU_X = new Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1)
/** Penampang (u, y) dengan u = -z. */
function sepanjangX(p: Penyusun, warna: string, titik: readonly (readonly [number, number])[], x0: number, x1: number, o: Opsi = {}, bevel = 0.03) { p.sayat(warna, titik.map(([z, y]) => [-z, y] as const), x1 - x0, bevel, 1, { ...o, m: new Matrix4().makeTranslation((x0 + x1) / 2, 0, 0).multiply(SUMBU_X) }) }
/** Lembar atap melengkung sepanjang x. `y(z)` = muka atas. */
function atapLengkung(p: Penyusun, x0: number, x1: number, z0: number, z1: number, y: (z: number) => number, tebal: number, n: number, kisi: number, kaca: readonly [number, number] | null, bibir = LANGIT) {
  const zs = Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n)
  for (let i = 0; i < n; i++) {
    const a = zs[i]!, b = zs[i + 1]!, ya = y(a), yb = y(b), m = Math.max(1, Math.round((x1 - x0) / kisi)), lx = (x1 - x0) / m, terang = kaca && (a + b) / 2 > kaca[0] && (a + b) / 2 < kaca[1]
    if (terang) for (let k = 0; k < m; k++) { p.segi4(PUTIH, [x0 + k * lx, ya, b], [x0 + k * lx + 0.3, ya, b], [x0 + k * lx + 0.3, ya, a], [x0 + k * lx, ya, a]); p.segi4('#A5CEE6', [x0 + k * lx + (k ? 0.22 : 0.4), yb, b], [x0 + (k + 1) * lx - (k === m - 1 ? 0.4 : 0), yb, b], [x0 + (k + 1) * lx - (k === m - 1 ? 0.4 : 0), ya, a], [x0 + k * lx + (k ? 0.22 : 0.4), ya, a], K) }
    p.segi4('#FBFCFD', [x0, yb - (terang ? 0.03 : 0), b], [x1, yb - (terang ? 0.03 : 0), b], [x1, ya - (terang ? 0.03 : 0), a], [x0, ya - (terang ? 0.03 : 0), a])
    p.segi4('#DCE6EC', [x0, ya - tebal, a], [x1, ya - tebal, a], [x1, yb - tebal, b], [x0, yb - tebal, b])
    p.segi4(bibir, [x1, yb - tebal, b], [x1, ya - tebal, a], [x1, ya, a], [x1, yb, b]); p.segi4(bibir, [x0, ya - tebal, a], [x0, yb - tebal, b], [x0, yb, b], [x0, ya, a])
    if (!terang) for (let k = 1; k < m; k++) { const x = x0 + k * lx; p.segi4('#D3DEE5', [x - 0.03, yb + 0.012, b], [x + 0.03, yb + 0.012, b], [x + 0.03, ya + 0.012, a], [x - 0.03, ya + 0.012, a]) }
  }
  p.segi4(bibir, [x0, y(z1) - tebal, z1], [x1, y(z1) - tebal, z1], [x1, y(z1), z1], [x0, y(z1), z1]); p.segi4(bibir, [x1, y(z0) - tebal, z0], [x0, y(z0) - tebal, z0], [x0, y(z0), z0], [x1, y(z0), z0])
}
/** Dinding kaca berangka di muka z tetap (hadap +z bila `s` = 1) atau x tetap. */
function kisiKaca(p: Penyusun, sumbu: 'x' | 'z', a0: number, a1: number, di: number, s: 1 | -1, y0: number, y1: number, petak: number, baris: readonly number[], warna = KACA) {
  const q = (a: number, y: number, d: number) => (sumbu === 'x' ? [a, y, di + d * s] : [di + d * s, y, a]) as [number, number, number], balik = (sumbu === 'x') === (s > 0)
  const segi = (w: string, a: number, b: number, c: number, d: number, e: number, o: Opsi = {}) => { if (balik) p.segi4(w, q(a, c, e), q(b, c, e), q(b, d, e), q(a, d, e), o); else p.segi4(w, q(b, c, e), q(a, c, e), q(a, d, e), q(b, d, e), o) }
  segi(warna, a0, a1, y0, y1, 0.02, K)
  const n = Math.max(1, Math.round((a1 - a0) / petak)); for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; segi(PUTIH, a - 0.06, a + 0.06, y0, y1, 0.06) }
  for (const y of [y0, ...baris, y1]) segi(PUTIH, a0, a1, y - 0.06, y + 0.06, 0.065)
}
function lampuTaman(p: Penyusun, x: number, z: number, y = 0.02) { p.tabung(BAJA, x, z, y, y + 0.25, 0.1, 0.08, 6); p.tabung('#F2F6F8', x, z, y + 0.25, y + 3.1, 0.045, 0.035, 5); p.tabung('#FFF6DC', x, z, y + 3.1, y + 3.32, 0.14, 0.17, 8, { menyala: 0.6 }); p.tabung(PUTIH, x, z, y + 3.32, y + 3.4, 0.27, 0.24, 8) }
export interface BangkuUtara { x: number; z: number; y: number; /** arah hadap orang yang duduk, sudut y; +X = 0 */ arah: number }
/** Bangku panjang 1,7 m; titik nol di tengah tepi belakang. */
function bangku(p: Penyusun, b: BangkuUtara) {
  const lama = p.dasar; p.dasar = new Matrix4().makeRotationY(b.arah + Math.PI / 2).setPosition(b.x, b.y, b.z)
  for (let i = 0; i < 2; i++) p.kotak(i ? '#D9BE9C' : '#E2CBAC', -0.85, 0.85, 0.41, 0.46, 0.12 + i * 0.24, 0.34 + i * 0.24, { bawah: true })
  p.kotak('#E2CBAC', -0.85, 0.85, 0.6, 0.9, 0.04, 0.09, { bawah: true }); for (const u of [-0.7, 0.62]) { p.kotak('#6F828D', u, u + 0.08, 0, 0.41, 0.12, 0.56); p.kotak('#6F828D', u, u + 0.08, 0.41, 0.9, 0, 0.04) }
  p.dasar = lama
}
/** Bangku taman dan pelataran; orangnya di utara-orang.ts. */
export const BANGKU_UTARA: readonly BangkuUtara[] = [
  { x: -7, z: -43.5, y: 0.02, arah: -Math.PI / 2 }, { x: 8, z: -43.5, y: 0.02, arah: -Math.PI / 2 }, { x: -3.5, z: -28.7, y: 0.02, arah: Math.PI / 2 }, { x: 7, z: -28.1, y: 0.02, arah: Math.PI / 2 },
  { x: 18.6, z: -49.5, y: 0.02, arah: -Math.PI / 2 }, { x: 22, z: -49.5, y: 0.02, arah: -Math.PI / 2 }, { x: 28, z: -53, y: 0.03, arah: -Math.PI / 2 }, { x: 32, z: -53, y: 0.03, arah: -Math.PI / 2 },
]

/* ------------------------------------------------------------------ bangunan */
/** Meja bundar, dua kursi, dan payungnya. */
function meja(p: Penyusun, m: Meja, i: number, rinci: boolean) {
  const { x, z, y } = m
  p.tabung(PUTIH, x, z, y + 0.69, y + 0.74, 0.45, 0.45, 12); p.tabung(BAJA, x, z, y, y + (m.payung ? 2.52 : 0.69), 0.035, 0.03, 5); p.tabung('#C3CED4', x, z, y, y + 0.05, 0.28, 0.24, 8)
  for (const s of [-1, 1]) { p.kotak('#D9BE9C', x + s * 0.85 - 0.22, x + s * 0.85 + 0.22, y + 0.39, y + 0.44, z - 0.22, z + 0.22, { bawah: true }); p.kotak(BAJA, x + s * 0.85 - 0.04, x + s * 0.85 + 0.04, y, y + 0.39, z - 0.04, z + 0.04); p.kotak('#D9BE9C', x + s * 1.07 - 0.02, x + s * 1.07 + 0.02, y + 0.44, y + 0.87, z - 0.22, z + 0.22)
    if (rinci) { p.tabung(PUTIH, x + s * 0.24, z + s * 0.1, y + 0.74, y + 0.755, 0.085, 0.09, 8); p.tabung(i % 2 ? LAUT : PUTIH, x + s * 0.24, z + s * 0.1, y + 0.755, y + 0.84, 0.038, 0.052, 8); p.tabung('#7A5236', x + s * 0.24, z + s * 0.1, y + 0.84, y + 0.843, 0.044, 0.044, 8) } }
  if (m.payung) { const n = rinci ? 12 : 8; for (let k = 0; k < n; k++) { const a0 = (k / n) * 6.2832 + i, a1 = ((k + 1) / n) * 6.2832 + i, r = 1.45, q = (c: number, r: number, h: number) => [x + r * Math.cos(c), y + h, z + r * Math.sin(c)]; p.segi4(k % 2 ? PUTIH : m.payung, q(a1, r, 2.27), q(a0, r, 2.27), q(a0, 0.02, 2.82), q(a1, 0.02, 2.82)); p.segi4(k % 2 ? PUTIH : m.payung, q(a1, r, 2.13), q(a0, r, 2.13), q(a0, r, 2.27), q(a1, r, 2.27)) } }
}
/** Tenda miring bergaris sepanjang x. */
function tenda(p: Penyusun, x0: number, x1: number, z: number, keluar: number, y: number, warna = LANGIT) {
  const n = Math.round((x1 - x0) / 0.42), l = (x1 - x0) / n
  for (let i = 0; i < n; i++) { const x = x0 + i * l, w = i % 2 ? PUTIH : warna; p.segi4(w, [x, y, z + keluar], [x + l, y, z + keluar], [x + l, y + 0.5, z], [x, y + 0.5, z]); p.segi4(w, [x, y - 0.18, z + keluar], [x + l, y - 0.18, z + keluar], [x + l, y, z + keluar], [x, y, z + keluar]) }
}
/** Kabel melengkung dengan bohlam hangat; bohlamnya menyala saat fajar. */
function untaian(p: Penyusun, a: Vector3, b: Vector3, turun: number, rinci: boolean) {
  const n = Math.max(3, Math.round(a.distanceTo(b) / (rinci ? 0.85 : 1.7))), q = (i: number) => { const u = i / n; return new Vector3().lerpVectors(a, b, u).setY(a.y + (b.y - a.y) * u - turun * 4 * u * (1 - u)) }
  for (let i = 0; i < n; i++) { p.batang('#8A98A2', q(i), q(i + 1), 0.012, 0.012, 3); if (i) { const c = q(i); p.tabung('#FFF0C4', c.x, c.z, c.y - 0.17, c.y - 0.01, 0.075, 0.04, 6, { menyala: 0.85 }) } }
}
/** Cangkir kopi beserta tatakannya; `r` = jari-jari bibir. Kupingnya ke arah +x. */
function cangkir(p: Penyusun, x: number, y: number, z: number, r: number, rinci: boolean) {
  const n = rinci ? 28 : 14
  p.tabung('#F4F8FB', x, z, y, y + r * 0.1, r * 1.15, r * 1.5, n); p.tabung(LANGIT, x, z, y + r * 0.1, y + r * 0.13, r * 1.5, r * 1.48, n)
  for (const [a, b, c, d, w] of [[0.13, 0.42, 0.58, 0.86, PUTIH], [0.42, 0.86, 0.86, 0.97, PUTIH], [0.86, 1.06, 0.97, 1, LAUT], [1.06, 1.42, 1, 1.02, PUTIH]] as const) p.tabung(w, x, z, y + r * a, y + r * b, r * c, r * d, n)
  p.tabung('#7A5236', x, z, y + r * 1.42, y + r * 1.435, r * 0.92, r * 0.92, n); p.tabung('#E7CFA9', x - r * 0.1, z + r * 0.05, y + r * 1.435, y + r * 1.445, r * 0.42, r * 0.42, 14)
  const k = Array.from({ length: 8 }, (_, i) => { const a = -1.25 + (i / 7) * 2.5; return v3(x + r * (0.9 + 0.55 * Math.cos(a)), y + r * (0.85 + 0.42 * Math.sin(a)), z) }); for (let i = 1; i < k.length; i++) p.batang(PUTIH, k[i - 1]!, k[i]!, r * 0.1, r * 0.1, 7)
}
function kafe(p: Penyusun, rinci: boolean) {
  const b = KAFE, y = Y_TERAS, S = SEKAT_KAFE, t = TERAS
  // teras papan kayu dengan bibir putih dan dua anak tangga ke jalan kolam
  p.kotak('#F2F5F7', t.x0, t.x1, Y_TANAH, y - 0.02, t.z0, t.z1, B)
  const papan = rinci ? 34 : 17, dz = (t.z1 - 0.12 - t.z0) / papan; for (let i = 0; i < papan; i++) p.rata([KAYU, '#DDC4A2', '#E8D4B8'][(i * 7) % 3]!, t.x0 + 0.12, t.x1 - 0.12, t.z0 + i * dz, t.z0 + (i + 1) * dz - 0.02, y); p.rata(KAYU_TUA, t.x0, t.x1, t.z0, t.z1, y - 0.012)
  p.kotak(PUTIH, 2.9, 5.1, Y_TANAH, 0.11, t.z1, t.z1 + 0.35)
  // aula: badan putih beratap lengkung, muka kaca, tenda bergaris
  const atap = (z: number) => { const u = (z + 59.4) / 9; return 4.4 + 2.7 * Math.sin(Math.min(1, 0.12 + u * 0.98) * 2.35) * (1 - 0.13 * u) }, atas = (z: number) => atap(z) - 0.28
  sepanjangX(p, PUTIH, [[b.z1, 0], ...Array.from({ length: 9 }, (_, i) => { const z = b.z1 - ((b.z1 - b.z0) * i) / 8; return [z, atas(z)] as const }), [b.z0, 0]], S, b.x1, {}, 0)
  kisiKaca(p, 'x', S + 0.5, b.x1 - 0.5, b.z1, 1, y + 0.1, atas(b.z1) - 0.15, rinci ? 1.6 : 3.2, [2.95], '#8FC0DA'); kisiKaca(p, 'z', b.z0 + 1, b.z1 - 0.5, b.x1, 1, y + 0.4, 4.7, 1.5, [2.95], '#8FC0DA'); kisiKaca(p, 'x', S + 1, b.x1 - 1, b.z0, -1, 1.6, 3.4, 2.2, [])
  p.kotak(KAYU, S + 0.4, b.x1 - 0.4, y, y + 0.62, b.z1, b.z1 + 0.1); p.kotak(KAYU, b.x1, b.x1 + 0.1, y - 0.1, y + 0.6, b.z0 + 0.9, b.z1 - 0.4)
  for (const x of PINTU_KAFE) { p.kotak(TUA, x - 0.95, x + 0.95, y, y + 2.3, b.z1 + 0.04, b.z1 + 0.13, K); for (const u of [-1.05, -0.04, 0.95]) p.kotak(KAYU_TUA, x + u, x + u + 0.1, y, y + 2.4, b.z1 + 0.04, b.z1 + 0.18); p.rata('#5E7F98', x - 0.8, x + 0.8, b.z1 + 0.25, b.z1 + 1.05, y + 0.008) }
  tenda(p, S + 0.6, b.x1 - 0.6, b.z1 + 0.1, 1.25, 2.72)
  atapLengkung(p, S - 0.35, b.x1 + 0.6, -59.4, -50.5, atap, 0.28, rinci ? 14 : 8, 1.7, [-57, -53.8])
  // papan nama di muka aula, dengan lambang cangkir
  const h = 1.5, w = lebarTulisan('Kafe', h), a = 3.1, z = b.z1 + 0.34, yb = 3.42
  p.bulat(PUTIH, a, a + w + 3.2, yb, yb + 2.2, z - 0.24, z, 0.1, 2); p.kotak(LANGIT, a + 0.15, a + w + 3.05, yb + 0.08, yb + 0.18, z, z + 0.015, { bawah: true }); tulis(p, 'Kafe', a + 2.5, yb + 0.46, z + 0.02, h, TUA, 0.19)
  { const m = a + 1.2, o = yb + 0.52; p.bulat(LAUT, a + 0.35, a + 2.05, yb + 0.32, yb + 1.98, z - 0.02, z + 0.04, 0.05, 1); p.sayat(PUTIH, [[m - 0.32, o + 0.1], [m + 0.2, o + 0.1], [m + 0.38, o + 0.72], [m - 0.5, o + 0.72]], 0.03, 0, 1, {}, z + 0.06); p.kotak(PUTIH, m - 0.56, m + 0.44, o - 0.04, o + 0.04, z + 0.045, z + 0.075, { bawah: true }); const k = busur(m + 0.36, o + 0.45, 0.19, -80, 80, 6); for (let i = 1; i < k.length; i++) p.batang(PUTIH, v3(k[i - 1]![0], k[i - 1]![1], z + 0.06), v3(k[i]![0], k[i]![1], z + 0.06), 0.035, 0.035, 4); for (const u of [-0.24, 0, 0.24]) p.batang(PUTIH, v3(m - 0.06 + u, o + 0.86, z + 0.06), v3(m + u, o + 1.14, z + 0.06), 0.032, 0.032, 4) }
  // sayap bar: dapur di belakang, relung terbuka di depan
  const zb = -53.6, T = TERAS_ATAP
  p.kotak('#FBFCFD', b.x0, S, 0, 3.5, b.z0, zb, { ao: 0.86, aoTinggi: 0.8 }); p.kotak(KAYU, b.x0 + 0.05, S - 0.05, y, 3.5, zb, zb + 0.06); if (rinci) for (let x = b.x0 + 0.4; x < S; x += 0.4) p.kotak(KAYU_TUA, x, x + 0.03, y, 3.5, zb + 0.06, zb + 0.075)
  p.kotak('#FBFCFD', b.x0, b.x0 + 0.2, y, 3.5, zb, b.z1); kisiKaca(p, 'z', b.z0 + 0.6, zb - 0.3, b.x0, -1, 1.2, 3, 1.4, [])
  for (let i = 0; i < 4; i++) { const x = -8.6 + i * 1.85; p.bulat(TUA, x, x + 1.6, 2, 3.2, zb + 0.08, zb + 0.14, 0.04, 1); for (let k = 0; k < 4; k++) p.kotak(k ? '#D9F0FC' : '#FFCB52', x + 0.18, x + (k ? 1.1 + ((k + i) % 2) * 0.25 : 0.95), 2.94 - k * 0.24, 3.02 - k * 0.24, zb + 0.14, zb + 0.15, { menyala: 0.35 }) }
  for (let i = 0; i < 9; i++) p.tabung([PUTIH, LANGIT, PUTIH, '#FFD77A'][i % 4]!, -8.2 + i * 0.75, zb + 0.2, 1.66, 1.84, 0.07, 0.09, 7); p.kotak(KAYU_TUA, -8.6, -1.6, 1.6, 1.66, zb + 0.06, zb + 0.34)
  p.kotak(PUTIH, -8.6, -1.4, y, 1.2, -52.7, -52.15); p.kotak(LANGIT, -8.61, -1.39, 0.5, 0.62, -52.71, -52.14, { bawah: true }); p.kotak(KAYU, -8.7, -1.3, 1.2, 1.27, -52.78, -52.05)
  // mesin kopi, etalase kue, mesin kasir
  p.bulat('#DCE6EC', -7.9, -6.7, 1.27, 1.86, -52.7, -52.2, 0.06, 1); p.kotak(LAUT, -7.85, -6.75, 1.66, 1.78, -52.2, -52.19); for (const x of [-7.6, -7]) p.tabung('#5B6F7B', x, -52.16, 1.42, 1.56, 0.05, 0.05, 6)
  p.kotak('#CFE8F4', -3.6, -1.7, 1.27, 1.85, -52.65, -52.2, K); for (let i = 0; i < 5; i++) p.tabung(['#C98B4B', '#F4B6C2', '#7A5236', '#FFD77A', '#C98B4B'][i]!, -3.4 + i * 0.38, -52.17, 1.32, 1.46, 0.12, 0.1, 8); p.kotak(TUA, -5.15, -4.75, 1.27, 1.6, -52.5, -52.42)
  // pelat atap yang menjadi teras atas, pagar kaca, bak tanaman, dan tangganya
  p.bulat(PUTIH, b.x0 - 0.2, S - 0.02, 3.5, Y_ATAP - 0.05, b.z0 - 0.15, T.z1 + 0.35, 0.08, 1); p.kotak(LAUT, b.x0 - 0.212, S - 0.02, 3.6, 3.7, b.z0 - 0.162, T.z1 + 0.362, { bawah: true }); for (const x of [b.x0 + 0.1, -5, S - 0.35]) p.tabung(PUTIH, x, T.z1 + 0.1, y, 3.5, 0.07, 0.07, 7)
  const m = rinci ? 22 : 11, lx = (T.x1 - T.x0) / m; p.rata(KAYU_TUA, T.x0, T.x1, T.z0, T.z1, Y_ATAP - 0.012); for (let i = 0; i < m; i++) p.rata([KAYU, '#E8D4B8', '#DDC4A2'][(i * 5) % 3]!, T.x0 + i * lx, T.x0 + (i + 1) * lx - 0.02, T.z0, T.z1, Y_ATAP)
  const pagar = (x0: number, x1: number, z0: number, z1: number) => { const g = (d: number) => [x0 - (x0 === x1 ? d : 0), x1 + (x0 === x1 ? d : 0), z0 - (z0 === z1 ? d : 0), z1 + (z0 === z1 ? d : 0)] as const, f = (w: string, d: number, a: number, c: number, o = {}) => { const [i, j, k, l] = g(d); p.kotak(w, i, j, Y_ATAP + a, Y_ATAP + c, k, l, { bawah: true, ...o }) }; f('#BFE2F4', 0.015, 0.08, 0.92, K); f(PUTIH, 0.045, 0.92, 1) }
  pagar(T.x0, T.x1, T.z1, T.z1); pagar(T.x0, T.x0, T.z0 + 2, T.z1); pagar(T.x0, T.x1, T.z0, T.z0)
  p.kotak(PUTIH, b.x0 + 0.6, S - 0.7, Y_ATAP, Y_ATAP + 0.45, b.z0 + 0.45, b.z0 + 1.05); p.kotak(HIJAU, b.x0 + 0.66, S - 0.76, Y_ATAP + 0.4, Y_ATAP + 0.46, b.z0 + 0.5, b.z0 + 1)
  cangkir(p, -8.35, Y_ATAP + 0.02, -52.75, 0.92, rinci)
  const G = TANGGA, n = rinci ? 18 : 9, lz = (G.z1 - G.z0) / n; for (let i = 0; i < n; i++) { const h = ((i + 1) / n) * Y_ATAP; p.kotak(i % 2 ? '#F4F7F9' : PUTIH, G.x0, G.x1, Math.max(Y_TANAH, h - 0.55), h, G.z1 - (i + 1) * lz, G.z1 - i * lz) }
  p.batang(LANGIT, v3(G.x0 + 0.05, 1.1, G.z1), v3(G.x0 + 0.05, Y_ATAP + 1, G.z0), 0.04, 0.04, 5); for (let i = 0; i <= 5; i++) { const u = i / 5, z = G.z1 + (G.z0 - G.z1) * u; p.tabung(BAJA, G.x0 + 0.05, z, u * Y_ATAP, u * (Y_ATAP - 0.1) + 1.1, 0.025, 0.025, 4) }
  p.kotak(PUTIH, G.x0, b.x0, Y_ATAP - 0.4, Y_ATAP, G.z0 - 0.9, G.z0)
  // meja, dan lampu untai dari muka kafe ke tiang di tepi teras serta di atas teras atap
  for (const [i, q] of [...MEJA_TERAS, ...MEJA_ATAP].entries()) meja(p, q, i, rinci)
  const tiang = [-11.7, -5.6, 1.2, 8.9, 15.7]; for (const x of tiang) p.tabung(PUTIH, x, t.z1 + 0 - 0.2, y, 3.55, 0.05, 0.045, 6)
  tiang.forEach((x, i) => { untaian(p, v3(Math.max(b.x0, Math.min(b.x1, x)), 3.35, -50.95), v3(x, 3.5, t.z1 - 0.2), 0.35, rinci); if (i) untaian(p, v3(tiang[i - 1]!, 3.5, t.z1 - 0.2), v3(x, 3.5, t.z1 - 0.2), 0.45, rinci) })
  for (const [x, z] of [[T.x0 + 0.1, T.z1 - 0.1], [T.x0 + 0.1, T.z0 + 0.1]] as const) p.tabung(PUTIH, x, z, Y_ATAP, Y_ATAP + 2.7, 0.045, 0.04, 6)
  untaian(p, v3(T.x0 + 0.1, Y_ATAP + 2.6, T.z1 - 0.1), v3(S - 0.4, 6.1, -52.2), 0.4, rinci); untaian(p, v3(T.x0 + 0.1, Y_ATAP + 2.6, T.z0 + 0.1), v3(S - 0.4, 6.2, -57), 0.4, rinci); untaian(p, v3(T.x0 + 0.1, Y_ATAP + 2.6, T.z1 - 0.1), v3(T.x0 + 0.1, Y_ATAP + 2.6, T.z0 + 0.1), 0.35, rinci)
}
function hotel(p: Penyusun, rinci: boolean) {
  const b = HOTEL, lt = 3.1, n = 3, W = b.x1 - b.x0
  p.kotak(PUTIH, b.x0 + 0.25, b.x1 - 0.25, Y_TANAH, n * lt, b.z0 + 0.25, b.z1 - 0.25, { ao: 0.84, aoTinggi: 1 })
  // lantai dasar: lobi kaca; di atasnya kamar berjendela dengan balkon
  kisiKaca(p, 'x', b.x0 + 0.8, b.x1 - 0.8, b.z1 - 0.25, 1, 0.25, 2.75, 1.45, [2.2], '#8FC0DA')
  for (const [x, s] of [[b.x1 - 0.25, 1], [b.x0 + 0.25, -1]] as const) kisiKaca(p, 'z', b.z0 + 0.8, b.z1 - 0.8, x, s, 0.25, 2.75, 1.6, [])
  for (let i = 1; i <= n; i++) { const y = i * lt; p.bulat(PUTIH, b.x0, b.x1, y - 0.16, y + 0.12, b.z0, b.z1 + (i < n ? 0.75 : 0.1), 0.05, 1); p.kotak(i === n ? LAUT : LANGIT, b.x0 - 0.012, b.x1 + 0.012, y - 0.06, y + 0.02, b.z0 - 0.012, b.z1 + (i < n ? 0.762 : 0.112), { bawah: true }) }
  const kamar = 7, lw = (W - 0.9) / kamar
  for (let i = 1; i < n; i++) {
    const y = i * lt + 0.12
    for (let k = 0; k < kamar; k++) {
      const x = b.x0 + 0.45 + k * lw
      p.kotak(KACA, x + 0.22, x + lw - 0.22, y + 0.1, y + 2.35, b.z1 - 0.26, b.z1 - 0.22, K); p.kotak(PUTIH, x + lw / 2 - 0.05, x + lw / 2 + 0.05, y + 0.1, y + 2.35, b.z1 - 0.22, b.z1 - 0.18)
      if (rinci && (k * 5 + i * 3) % 4 < 2) p.kotak((k + i) % 3 ? '#F4F0E4' : '#CFE8F8', x + 0.26, x + 0.26 + (lw - 0.5) * 0.36, y + 0.12, y + 2.3, b.z1 - 0.22, b.z1 - 0.2) // tirai
      if (k) p.kotak(PUTIH, x - 0.06, x + 0.06, y, y + 2.75, b.z1 - 0.25, b.z1 + 0.7)
      const zk = b.z0 + 0.24; p.kotak(KACA_GELAP, x + 0.4, x + lw - 0.4, y + 0.7, y + 2.1, zk - 0.03, zk, K)
    }
    p.kotak('#BFE2F4', b.x0 + 0.1, b.x1 - 0.1, y, y + 0.9, b.z1 + 0.66, b.z1 + 0.7, { ...K, bawah: true }); p.kotak(PUTIH, b.x0 + 0.06, b.x1 - 0.06, y + 0.9, y + 0.97, b.z1 + 0.62, b.z1 + 0.74, { bawah: true })
    for (const [x, s] of [[b.x1 - 0.25, 1], [b.x0 + 0.25, -1]] as const) for (let k = 0; k < 3; k++) { const z = b.z0 + 0.9 + k * 1.75, a = s > 0 ? x : x - 0.04, c = s > 0 ? x + 0.04 : x; p.kotak(KACA, a, c, y + 0.6, y + 2.2, z, z + 1.1, K); p.kotak(PUTIH, s > 0 ? c : a - 0.03, s > 0 ? c + 0.03 : a, y + 0.5, y + 0.6, z - 0.08, z + 1.18, { bawah: true }) }
  }
  // atap: tembok pembatas, taman kecil, unit pendingin, papan surya
  const y = n * lt + 0.12, k = 0.18
  for (const [x0, x1, z0, z1] of [[b.x0, b.x1, b.z1 - k + 0.1, b.z1 + 0.1], [b.x0, b.x1, b.z0, b.z0 + k], [b.x0, b.x0 + k, b.z0, b.z1], [b.x1 - k, b.x1, b.z0, b.z1]] as const) p.kotak('#FBFCFD', x0, x1, y - 0.02, y + 0.5, z0, z1)
  p.kotak(HIJAU, b.x0 + 0.7, b.x0 + 4.6, y, y + 0.2, b.z0 + 0.8, b.z1 - 0.7, { tint: BENDA.kerikil }); p.kotak('#E2CBAC', b.x0 + 4.9, b.x0 + 8, y, y + 0.06, b.z0 + 0.7, b.z1 - 0.7)
  for (let i = 0; i < 2; i++) { const x = b.x1 - 5.6 + i * 2.5; p.bulat('#EEF2F4', x, x + 1.9, y, y + 1, b.z0 + 0.9, b.z0 + 2.5, 0.06, 1); p.tabung('#7F919B', x + 0.95, b.z0 + 1.7, y + 1, y + 1.05, 0.6, 0.6, 14); p.tabung('#C3CED4', x + 0.95, b.z0 + 1.7, y + 1.05, y + 1.07, 0.2, 0.2, 8) }
  for (let i = 0; i < 3; i++) { const x = b.x1 - 5.7 + i * 1.75; p.segi4('#3F78A6', [x, y + 0.15, b.z1 - 0.6], [x + 1.6, y + 0.15, b.z1 - 0.6], [x + 1.6, y + 0.85, b.z1 - 2.5], [x, y + 0.85, b.z1 - 2.5], K) }
  // tenda masuk dan tulisan di tepi atap
  p.bulat(PUTIH, -30.3, -27.1, 2.72, 2.92, b.z1 - 0.3, b.z1 + 2, 0.05, 1); p.kotak(LAUT, -30.31, -27.09, 2.77, 2.85, b.z1 - 0.3, b.z1 + 2.01, { bawah: true }); for (const x of [-30.1, -27.3]) p.tabung(BAJA, x, b.z1 + 1.8, 0.03, 2.75, 0.05, 0.05, 6)
  const h = 1.15, w = lebarTulisan('Hotel', h), x = b.x0 + 9.6; p.bulat(PUTIH, x - 0.45, x + w + 0.4, y + 0.3, y + 1.95, b.z1 - 0.12, b.z1 + 0.06, 0.06, 1); p.kotak(LAUT, x - 0.45, x + w + 0.4, y + 0.36, y + 0.44, b.z1 + 0.06, b.z1 + 0.075, { bawah: true }); tulis(p, 'Hotel', x, y + 0.6, b.z1 + 0.08, h, TUA, 0.2)
}
/** Kios es krim di tepi timur kolam. */
function kios(p: Penyusun, rinci: boolean) {
  const b = KIOS, a = b.h - 0.4
  p.kotak('#FBFCFD', b.x0, b.x1, 0, a, b.z0, b.z1, { ao: 0.86, aoTinggi: 0.8 })
  kisiKaca(p, 'x', b.x0 + 0.3, b.x1 - 2.4, b.z1, 1, 0.25, a - 0.15, 1.2, [2.3], '#8FC0DA'); kisiKaca(p, 'z', b.z0 + 0.6, b.z1 - 0.3, b.x1, 1, 0.25, a - 0.15, 1.3, [2.3], '#8FC0DA'); kisiKaca(p, 'z', b.z0 + 0.6, b.z1 - 0.3, b.x0, -1, 0.9, a - 0.15, 1.3, [])
  // loket layan dengan tenda bergaris
  p.kotak('#E2CBAC', b.x1 - 2.2, b.x1 - 0.2, 0, 1.05, b.z1, b.z1 + 0.35); p.kotak(TUA, b.x1 - 2.1, b.x1 - 0.3, 1.05, 2.4, b.z1, b.z1 + 0.03, K)
  for (let i = 0; i < 6; i++) { const x = b.x1 - 2.4 + i * 0.4; p.segi4(i % 2 ? PUTIH : LANGIT, [x, 2.35, b.z1 + 1.1], [x + 0.4, 2.35, b.z1 + 1.1], [x + 0.4, 2.85, b.z1 + 0.05], [x, 2.85, b.z1 + 0.05]) }
  p.bulat(PUTIH, b.x0 - 0.8, b.x1 + 0.8, a, b.h, b.z0 - 0.5, b.z1 + 1.5, 0.12, 2); p.kotak(LAUT, b.x0 - 0.815, b.x1 + 0.815, a + 0.12, a + 0.24, b.z0 - 0.515, b.z1 + 1.515, { bawah: true }); p.kotak(HIJAU, b.x0 - 0.4, b.x1 + 0.4, b.h - 0.05, b.h + 0.07, b.z0 - 0.1, b.z1 + 1.1, { tint: BENDA.kerikil })
  // jendela atap dan jalur teknisi memecah atap hijau
  for (let i = 0; i < 3; i++) { const x = b.x0 + 1.5 + i * 1.75; p.kotak(PUTIH, x, x + 1.45, b.h, b.h + 0.3, b.z0 + 1.9, b.z0 + 3.9); p.rata('#A5CEE6', x + 0.12, x + 1.33, b.z0 + 2.02, b.z0 + 3.78, b.h + 0.31, K) }
  p.kotak('#EDF1F3', b.x1 - 0.75, b.x1 - 0.1, b.h, b.h + 0.1, b.z0 - 0.1, b.z1 + 1.1); p.bulat('#EEF2F4', b.x1 - 0.95, b.x1 + 0.1, b.h, b.h + 0.75, b.z0 + 0.3, b.z0 + 1.3, 0.06, 1); p.tabung('#7F919B', b.x1 - 0.42, b.z0 + 0.8, b.h + 0.75, b.h + 0.78, 0.36, 0.36, 12)
  for (const x of [b.x0 - 0.5, (b.x0 + b.x1) / 2, b.x1 + 0.5]) p.tabung(PUTIH, x, b.z1 + 1.2, 0.03, a, 0.06, 0.06, 6)
  MEJA_KIOS.forEach((m, i) => meja(p, m, i, rinci))
  // es krim raksasa di sudut atap
  const x = b.x1 + 0.1, z = b.z1 + 0.7, n = rinci ? 14 : 8; p.tabung('#E3B778', x, z, b.h, b.h + 1.25, 0.1, 0.5, n); p.tabung('#C98B4B', x, z, b.h + 1.2, b.h + 1.32, 0.54, 0.54, n)
  for (const [w, y0, r] of [['#F7C6D0', 1.3, 0.56], [PUTIH, 1.85, 0.44]] as const) { const c = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI * 0.96 - 1.3; return Array.from({ length: n }, (_, k) => v3(x + Math.max(0.02, r * Math.cos(a)) * Math.cos((k / n) * 6.2832), b.h + y0 + r * 0.5 + r * Math.sin(a) * 0.9, z - Math.max(0.02, r * Math.cos(a)) * Math.sin((k / n) * 6.2832))) }); p.cincin(c, w) }
}
function taman(p: Penyusun, rinci: boolean) {
  // bibir batu kolam
  const dalam = tepiKolam(rinci ? 72 : 36), luar = tepiKolam(rinci ? 72 : 36, 0.42), y = 0.17
  for (let i = 1; i < dalam.length; i++) {
    const a = dalam[i - 1]!, b = dalam[i]!, c = luar[i - 1]!, d = luar[i]!, w = i % 2 ? '#F6F7F7' : '#E9EDEE'
    p.segi4(w, [a[0], y, a[1]], [c[0], y, c[1]], [d[0], y, d[1]], [b[0], y, b[1]], B)
    p.segi4('#E0E6E8', [d[0], Y_TANAH, d[1]], [d[0], y, d[1]], [c[0], y, c[1]], [c[0], Y_TANAH, c[1]], B); p.segi4('#C9D6DC', [a[0], -0.02, a[1]], [a[0], y, a[1]], [b[0], y, b[1]], [b[0], -0.02, b[1]], B)
  }
  // jembatan putih melengkung
  const j = JEMBATAN, n = rinci ? 12 : 6, L = j.z1 - j.z0, naik = (z: number) => 0.05 + j.naik * Math.sin(((z - j.z0) / L) * Math.PI) ** 0.9, x0 = j.x - j.lebar / 2, x1 = j.x + j.lebar / 2
  for (let i = 0; i < n; i++) {
    const a = j.z0 + (L * i) / n, b = j.z0 + (L * (i + 1)) / n, ya = naik(a), yb = naik(b)
    p.segi4(i % 2 ? '#E2CBAC' : '#DCC29E', [x0, yb, b], [x1, yb, b], [x1, ya, a], [x0, ya, a])
    for (const [x, s] of [[x1, 1], [x0, -1]] as const) {
      const q = (yy0: number, yy1: number, w: string, d = 0) => { const e = x + s * d; if (s > 0) p.segi4(w, [e, yb + yy0, b], [e, ya + yy0, a], [e, ya + yy1, a], [e, yb + yy1, b]); else p.segi4(w, [e, ya + yy0, a], [e, yb + yy0, b], [e, yb + yy1, b], [e, ya + yy1, a]) }
      q(-0.3, 0.06, PUTIH, 0.03); p.batang(PUTIH, v3(x, ya + 0.9, a), v3(x, yb + 0.9, b), 0.045, 0.045, 5); p.batang(LANGIT, v3(x, ya + 0.5, a), v3(x, yb + 0.5, b), 0.025, 0.025, 4); p.kotak(PUTIH, x - 0.035, x + 0.035, ya, ya + 0.9, a - 0.035, a + 0.035)
    }
  }
  for (const b of BANGKU_UTARA) bangku(p, b)
  for (const [x, z] of LAMPU_UTARA) lampuTaman(p, x, z)
  // pelataran: bak pohon bundar, jam, sandaran sepeda
  const c = PLAZA, X = 29.6, Z = -48.4
  p.tabung(PUTIH, X, Z, 0.03, 0.5, 1.7, 1.75, rinci ? 28 : 14, B); p.tabung(HIJAU, X, Z, 0.5, 0.56, 1.55, 1.5, rinci ? 20 : 12, { tint: BENDA.kerikil }); p.tabung(LANGIT, X, Z, 0.36, 0.44, 1.76, 1.76, rinci ? 28 : 14)
  p.tabung(BAJA, X, Z, 0.7, 4.3, 0.09, 0.07, 8); for (const s of [0, 1, 2, 3]) { const m = new Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(X, 4.75, Z); p.kotak(PUTIH, -0.5, 0.5, -0.5, 0.5, 0.3, 0.5, { m, bawah: true }); p.kotak(TUA, -0.035, 0.035, -0.02, 0.34, 0.5, 0.52, { m, bawah: true }); p.kotak(TUA, 0, 0.24, -0.035, 0.035, 0.5, 0.52, { m, bawah: true }) } p.kotak(LAUT, X - 0.56, X + 0.56, 5.25, 5.36, Z - 0.56, Z + 0.56, { bawah: true })
  for (let i = 0; i < 4; i++) { const z = c.z0 + 2.4 + i * 1.1; p.batang('#8FA1AD', v3(c.x1 - 1.2, 0.03, z), v3(c.x1 - 1.2, 0.8, z), 0.03, 0.03, 5); p.batang('#8FA1AD', v3(c.x1 - 0.4, 0.03, z), v3(c.x1 - 0.4, 0.8, z), 0.03, 0.03, 5); p.batang('#8FA1AD', v3(c.x1 - 1.2, 0.8, z), v3(c.x1 - 0.4, 0.8, z), 0.03, 0.03, 5) }
}
export { LAMPU_UTARA } from '../prosedural/rencana-utara'

const DIAM = 0, ITIK = 1
type Isi = { g: BufferGeometry; gerak: readonly [number, number, number, number] }
function itik(warna: string): BufferGeometry {
  const p = new Penyusun(), cin = (x: number, r: number, y: number) => Array.from({ length: 6 }, (_, i) => v3(x, y + Math.sin((i / 6) * 6.2832) * r * 0.8, -Math.cos((i / 6) * 6.2832) * r))
  p.cincin([cin(-0.36, 0.02, 0.2), cin(-0.2, 0.14, 0.1), cin(0.06, 0.17, 0.09), cin(0.26, 0.06, 0.12)], warna); p.cincin([cin(0.1, 0.03, 0.2), cin(0.16, 0.085, 0.3), cin(0.26, 0.08, 0.32), cin(0.32, 0.02, 0.31)], warna === PUTIH ? PUTIH : '#5C8A6A'); p.kotak('#FFCB52', 0.31, 0.42, 0.28, 0.32, -0.04, 0.04, { bawah: true })
  return p.jadi()
}

/** Semua benda tegak. Digabung manual: atribut aGerak = (jenis, -, fase, -). */
export const buatBendaUtara = rakit('utara.benda', (rinci: boolean): BufferGeometry => {
  const p = new Penyusun(); kafe(p, rinci); hotel(p, rinci); kios(p, rinci); taman(p, rinci)
  const isi: Isi[] = [{ g: p.jadi(), gerak: [DIAM, 0, 0, 0] }, ...(rinci ? [PUTIH, PUTIH, '#C9A27A', '#C9A27A'].map((w, i): Isi => ({ g: itik(w), gerak: [ITIK, 0, i, 0] })) : [])]
  return satukan(isi)
}, [[true]])
function satukan(isi: readonly Isi[]): BufferGeometry {
  const g = isi[0]!.g.clone(), n = isi.reduce((a, x) => a + x.g.attributes.position!.count, 0), m = isi.reduce((a, x) => a + x.g.index!.count, 0), gerak = new Float32Array(n * 4), idx = new Uint32Array(m)
  for (const nama of ['position', 'normal', 'color', 'aData']) { const k = isi[0]!.g.attributes[nama]!.itemSize, a = new Float32Array(n * k); let o = 0; for (const x of isi) { a.set(x.g.attributes[nama]!.array, o); o += x.g.attributes[nama]!.array.length } g.setAttribute(nama, new BufferAttribute(a, k)) }
  let v = 0, i = 0
  for (const x of isi) { const c = x.g.attributes.position!.count, I = x.g.index!; for (let k = 0; k < c; k++) gerak.set(x.gerak, (v + k) * 4); for (let k = 0; k < I.count; k++) idx[i + k] = I.getX(k) + v; v += c; i += I.count; x.g.dispose() }
  g.setAttribute('aGerak', new BufferAttribute(gerak, 4)); g.setIndex(new BufferAttribute(idx, 1)); g.name = 'utara-benda'; g.computeBoundingSphere()
  return g
}

export interface UniformUtara { uAngin: { value: number } }
const KEPALA = /* glsl */ `
attribute vec4 aGerak; uniform float uAngin; vec3 gP; vec3 gN;
void gerakkan() {
  gP = position; gN = normal; int j = int( aGerak.x + .5 );
  if ( j == ${ITIK} ) {
    // itik berenang pelan mengitari sisi kolamnya, sesekali berayun
    float i = aGerak.z, sisi = i < 1.5 ? -1. : 1., t = uAngin * ( .045 + .008 * i ) + i * 1.9; vec2 c = vec2( ${KOLAM.x.toFixed(1)} + ( sisi < 0. ? -4.6 : 7.9 ), ${KOLAM.z.toFixed(1)} ), r = sisi < 0. ? vec2( 3.4, 1.7 ) : vec2( 1.9, 1.2 );
    vec2 a = vec2( cos( t ), sin( t ) ), m = normalize( vec2( -sin( t ), cos( t ) ) * r ); mat3 R = mat3( m.x, 0., m.y, 0., 1., 0., -m.y, 0., m.x );
    gP = R * position * 1.5 + vec3( c.x + a.x * r.x, .03 + .02 * sin( uAngin * 1.3 + i * 2. ), c.y + a.y * r.y ); gN = R * normal;
  }
}
`
export function bahanUtara(asal: Material, u: UniformUtara): Material {
  const m = asal.clone(), kunci = asal.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-utara`
  m.onBeforeCompile = (sh, r) => {
    asal.onBeforeCompile.call(asal, sh, r); Object.assign(sh.uniforms, u as unknown as Record<string, IUniform>)
    sh.vertexShader = (KEPALA + sh.vertexShader).replace('#include <beginnormal_vertex>', 'gerakkan(); vec3 objectNormal = gN;').replace('#include <begin_vertex>', 'vec3 transformed = gP;')
  }
  return m
}
