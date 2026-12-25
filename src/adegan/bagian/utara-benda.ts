import { BufferAttribute, Matrix4, Shape, Vector3, type BufferGeometry, type IUniform, type Material } from 'three'
import { BENDA, MUKA } from '../prosedural/bahan-luar'
import { Penyusun, type Opsi } from '../prosedural/penyusun'
import {
  BALAI, HOTEL, JEMBATAN, KAFE, KERETA, KOLAM, LATAR, MEJA_KAFE, PERLINTASAN_X, PERON, PLAZA, REL, SETAPAK, TEROWONGAN, tepiKolam, X_LENYAP, Y_PERON,
} from '../prosedural/rencana-utara'
import { Y_TANAH } from '../prosedural/terrain'
import { rakit } from '../rakit'

/** Bentuk kawasan utara. Semua yang tegak, termasuk kereta dan itik, ada dalam satu geometri; geraknya di shader menurut aGerak. */
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
const B = { tint: BENDA.beton } as const, K = { tint: BENDA.kaca, kasar: 0.12 } as const
const PUTIH = '#FFFFFF', LANGIT = '#6EC6F0', LAUT = '#2F8FCB', TUA = '#2B5D8A', KACA = '#7FB4D2', KACA_GELAP = '#5B8FB2', HIJAU = '#BCD3A2', BAJA = '#EBF0F4'

/* ------------------------------------------------------------------ muka tanah: setapak, pelataran, alas rel, peron */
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
  // jalan masuk hotel dan alas rel dari kerikil
  const r = REL, k = '#CBD0D1', a = r.setengah
  p.rata(k, TEROWONGAN.x1, r.x1, r.z - a + 0.5, r.z + a - 0.5, 0.1, polos)
  p.segi4('#BFC5C6', [TEROWONGAN.x1, -0.04, r.z + a], [r.x1, -0.04, r.z + a], [r.x1, 0.1, r.z + a - 0.5], [TEROWONGAN.x1, 0.1, r.z + a - 0.5], polos)
  p.segi4('#BFC5C6', [r.x1, -0.04, r.z - a], [TEROWONGAN.x1, -0.04, r.z - a], [TEROWONGAN.x1, 0.1, r.z - a + 0.5], [r.x1, 0.1, r.z - a + 0.5], polos)
  // muka peron: ubin terang, garis aman kuning, ubin pemandu
  const q = PERON, y = Y_PERON
  p.rata('#F3F5F6', q.x0, q.x1, q.z0, q.z1, y, ubin)
  p.rata('#FFFFFF', q.x0, q.x1, q.z1 - 0.32, q.z1, y + 0.005, polos); p.rata('#FFCB52', q.x0, q.x1, q.z1 - 0.62, q.z1 - 0.42, y + 0.006, polos)
  for (let x = q.x0 + 2.4; x < q.x1; x += 2.4) p.rata('#DDE4E8', x - 0.03, x + 0.03, q.z0, q.z1 - 0.7, y + 0.004, polos)
  // tanjakan landai di ujung timur
  p.segi4('#E9EDEF', [q.x1, y, q.z1], [q.x1 + 4.6, 0.04, q.z1], [q.x1 + 4.6, 0.04, q.z0 + 1], [q.x1, y, q.z0 + 1], ubin)
  // papan perlintasan di antara rel
  for (let i = 0; i < 9; i++) { const z = r.z - 1.75 + i * 0.44; if (Math.abs(Math.abs(z + 0.18 - r.z) - 0.72) < 0.2) continue; p.rata('#E2CBAC', PERLINTASAN_X - 1.1, PERLINTASAN_X + 1.1, z, z + 0.36, 0.235, polos) }
  return p.jadi('utara-muka')
})

/* ------------------------------------------------------------------ alat kecil */
/** Garis huruf sederhana, satuan = tinggi huruf besar. Goresan bertepi persegi, menghadap +z. */
const busur = (cx: number, cy: number, r: number, a0: number, a1: number, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const })
const HURUF: Record<string, { w: number; g: readonly (readonly (readonly [number, number])[])[] }> = {
  K: { w: 0.7, g: [[[0.08, 0], [0.08, 1]], [[0.62, 1], [0.1, 0.42]], [[0.28, 0.6], [0.66, 0]]] },
  H: { w: 0.8, g: [[[0.08, 0], [0.08, 1]], [[0.7, 0], [0.7, 1]], [[0.08, 0.5], [0.7, 0.5]]] },
  e: { w: 0.7, g: [[[0.08, 0.34], [0.6, 0.34], ...busur(0.34, 0.34, 0.27, 0, 315, 14)]] },
  r: { w: 0.46, g: [[[0.08, 0], [0.08, 0.66]], [[0.08, 0.36], ...busur(0.33, 0.36, 0.25, 160, 75, 4)]] },
  t: { w: 0.46, g: [[[0.2, 0.9], [0.2, 0.2], ...busur(0.36, 0.2, 0.16, 180, 280, 4)], [[0.03, 0.62], [0.42, 0.62]]] },
  a: { w: 0.7, g: [busur(0.34, 0.33, 0.27, 0, 360, 14), [[0.6, 0.64], [0.6, 0]]] },
  o: { w: 0.72, g: [busur(0.35, 0.33, 0.27, 0, 360, 14)] },
  l: { w: 0.24, g: [[[0.1, 0], [0.1, 1]]] },
  f: { w: 0.42, g: [[[0.16, 0], [0.16, 0.78], ...busur(0.32, 0.8, 0.16, 180, 70, 4)], [[0, 0.6], [0.38, 0.6]]] },
}
export const lebarTulisan = (s: string, h: number) => [...s].reduce((n, c) => n + HURUF[c]!.w * h, 0)
function tulis(p: Penyusun, s: string, x: number, y: number, z: number, h: number, warna: string, tebal = 0.17) {
  const t = (h * tebal) / 2
  for (const c of s) {
    for (const g of HURUF[c]!.g) for (let i = 1; i < g.length; i++) {
      const [ax, ay] = g[i - 1]!, [bx, by] = g[i]!, l = Math.hypot(bx - ax, by - ay) || 1, ux = ((bx - ax) / l) * t * 0.8, uy = ((by - ay) / l) * t * 0.8, nx = -uy / 0.8, ny = ux / 0.8
      const A = [x + ax * h - ux, y + ay * h - uy], C = [x + bx * h + ux, y + by * h + uy]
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
/** Bangku taman, peron, dan pelataran; orangnya di utara-orang.ts. */
export const BANGKU_UTARA: readonly BangkuUtara[] = [
  { x: -7, z: -43.5, y: 0.02, arah: -Math.PI / 2 }, { x: 8, z: -43.5, y: 0.02, arah: -Math.PI / 2 }, { x: -3.5, z: -28.7, y: 0.02, arah: Math.PI / 2 }, { x: 7, z: -28.1, y: 0.02, arah: Math.PI / 2 },
  { x: -10.4, z: -52.9, y: Y_PERON, arah: -Math.PI / 2 }, { x: 17.5, z: -52.9, y: Y_PERON, arah: -Math.PI / 2 }, { x: 28, z: -53, y: 0.03, arah: -Math.PI / 2 }, { x: 32, z: -53, y: 0.03, arah: -Math.PI / 2 },
]

/* ------------------------------------------------------------------ bangunan */
function balai(p: Penyusun, rinci: boolean) {
  const b = BALAI, y = Y_PERON, zD = b.z1
  // alas dan dinding belakang serta samping; depan kaca penuh
  p.kotak('#F2F5F7', b.x0, b.x1, Y_TANAH, y + 0.02, b.z0, b.z1, { ...B, ao: 0.8, aoTinggi: 0.6 })
  const atap = (z: number) => { const u = (z + 60) / 8.6; return 5.7 + 3.1 * Math.sin(Math.min(1, 0.12 + u * 0.98) * 2.35) * (1 - 0.13 * u) }
  const atas = (z: number) => atap(z) - 0.3
  const sisi = Array.from({ length: 9 }, (_, i) => b.z0 + ((b.z1 - b.z0) * i) / 8)
  sepanjangX(p, PUTIH, [[b.z1, y], ...sisi.slice().reverse().map((z) => [z, atas(z)] as const), [b.z0, y]], b.x0, b.x1, {}, 0)
  kisiKaca(p, 'x', b.x0 + 0.5, b.x1 - 0.5, zD, 1, y + 0.1, atas(zD) - 0.15, rinci ? 1.6 : 3.2, [3.3, 5.1])
  for (const [x, s] of [[b.x1, 1], [b.x0, -1]] as const) { kisiKaca(p, 'z', b.z0 + 1.1, b.z1 - 0.7, x, s, y + 0.5, 5.2, 1.5, [3.3]) }
  kisiKaca(p, 'x', b.x0 + 1, b.x1 - 1, b.z0, -1, 2.4, 4.4, 2.2, [])
  // pintu balai: relung gelap berbingkai biru, orang keluar-masuk di sini
  for (const x of PINTU_BALAI) { p.segi4(TUA, [x - 0.95, y + 0.02, zD + 0.08], [x + 0.95, y + 0.02, zD + 0.08], [x + 0.95, y + 2.4, zD + 0.08], [x - 0.95, y + 2.4, zD + 0.08], K); p.kotak(LAUT, x - 1.15, x + 1.15, y + 2.4, y + 2.62, zD, zD + 0.7, { bawah: true }); for (const u of [-1.1, 0.98]) p.kotak(LAUT, x + u, x + u + 0.12, y, y + 2.4, zD, zD + 0.16) }
  atapLengkung(p, b.x0 - 0.7, b.x1 + 0.7, -60, -51.7, atap, 0.3, rinci ? 14 : 8, 1.7, [-57.2, -54.2])
  // jam bundar di muka barat dan timur
  for (const [x, s] of [[b.x1 + 0.1, 1], [b.x0 - 0.1, -1]] as const) { const m = new Matrix4().makeRotationZ(s * -Math.PI / 2).setPosition(x, 6.45, -56.2); p.tabung(LAUT, 0, 0, -0.04, 0.05, 0.62, 0.62, 18, { m }); p.tabung(PUTIH, 0, 0, 0.05, 0.08, 0.52, 0.52, 18, { m }); for (const [dy, dz, l] of [[0.32, 0.03, 0.05], [0.03, 0.22, 0.05]] as const) p.kotak(TUA, x + s * 0.1 - 0.02, x + s * 0.1 + 0.02, 6.45 - l, 6.45 + dy, -56.2 - l, -56.2 + dz, { bawah: true }) }
}
/** x pintu balai di sisi peron. */
export const PINTU_BALAI = [0.8, 7.2] as const
function peron(p: Penyusun, rinci: boolean) {
  const q = PERON, y = Y_PERON
  // badan peron tanpa muka atas (muka atasnya ubin di mesh muka)
  p.segi4('#E4EAED', [q.x0, Y_TANAH, q.z1], [q.x1, Y_TANAH, q.z1], [q.x1, y - 0.02, q.z1], [q.x0, y - 0.02, q.z1], B); p.segi4('#F2F5F7', [q.x1, Y_TANAH, q.z0], [q.x0, Y_TANAH, q.z0], [q.x0, y, q.z0], [q.x1, y, q.z0], B)
  p.segi4('#F2F5F7', [q.x0, Y_TANAH, q.z0], [q.x0, Y_TANAH, q.z1], [q.x0, y, q.z1], [q.x0, y, q.z0], B); p.segi4('#F2F5F7', [q.x1, Y_TANAH, q.z1], [q.x1, Y_TANAH, q.z0], [q.x1, y, q.z0], [q.x1, y, q.z1], B)
  p.segi4('#F2F5F7', [q.x1, Y_TANAH, q.z1], [q.x1 + 4.6, Y_TANAH, q.z1], [q.x1 + 4.6, 0.03, q.z1], [q.x1, y, q.z1], B); p.segi4('#F2F5F7', [q.x1 + 4.6, Y_TANAH, q.z0 + 1], [q.x1, Y_TANAH, q.z0 + 1], [q.x1, y, q.z0 + 1], [q.x1 + 4.6, 0.03, q.z0 + 1], B)
  // pegangan tanjakan dan pagar belakang peron
  for (const z of [q.z1 - 0.08, q.z0 + 1.08]) { p.batang(LANGIT, v3(q.x1, y + 0.95, z), v3(q.x1 + 4.5, 1, z), 0.04, 0.04, 5); for (let i = 0; i <= 3; i++) { const k = i / 3; p.tabung(BAJA, q.x1 + 0.05 + 4.4 * k, z, y * (1 - k), y * (1 - k) + 0.95 * 1, 0.03, 0.03, 5) } }
  for (const [a, b] of [[q.x0, BALAI.x0], [BALAI.x1, q.x1]] as const) { for (let x = a + 0.1; x < b; x += 1.9) p.kotak(BAJA, x - 0.03, x + 0.03, y, y + 1.05, q.z0 + 0.02, q.z0 + 0.08); p.kotak('#BFE2F4', a, b, y + 0.2, y + 0.9, q.z0 + 0.03, q.z0 + 0.06, { ...K, bawah: true }); p.kotak(PUTIH, a, b, y + 1.02, y + 1.1, q.z0, q.z0 + 0.1, { bawah: true }) }
  // atap peron: sayap camar di atas satu baris tiang
  const x0 = q.x0 + 0.6, x1 = q.x1 - 0.4, tengah = -51.1, atap = (z: number) => 4.72 + 0.034 * (z - tengah) ** 2 * (z > tengah ? 2.2 : 2.6)
  for (const [a, b, w] of [[x0, BALAI.x0 - 1.1, 0], [BALAI.x0 - 1.1, BALAI.x1 + 1.1, 1], [BALAI.x1 + 1.1, x1, 0]] as const) atapLengkung(p, a, b, w ? -51.6 : -52.95, -48.75, atap, 0.2, rinci ? 6 : 3, 1.9, [-50.4, -49.4])
  for (let x = q.x0 + 3; x < q.x1; x += 6) {
    p.tabung(PUTIH, x, tengah, y, 3.7, 0.13, 0.1, 8); p.tabung('#D3DEE5', x, tengah, y, y + 0.12, 0.24, 0.22, 8)
    for (const s of [-1, 1]) p.batang(PUTIH, v3(x, 3.55, tengah), v3(x, 4.55, tengah + s * 1.25), 0.08, 0.05, 5)
    if (x + 3 < q.x1) p.kotak('#FFF6DC', x + 2.2, x + 3.8, 4.4, 4.46, tengah - 0.1, tengah + 0.1, { bawah: true, menyala: 0.5 })
  }
  // papan gantung bernomor dan kotak jadwal
  for (const x of [-12, 11]) { p.bulat(LAUT, x - 0.9, x + 0.9, 3.45, 4.02, -50.42, -50.3, 0.04, 1); p.kotak(PUTIH, x - 0.72, x - 0.32, 3.55, 3.92, -50.3, -50.285); p.kotak(PUTIH, x - 0.15, x + 0.7, 3.78, 3.88, -50.3, -50.285); p.kotak('#BFE2F4', x - 0.15, x + 0.4, 3.58, 3.68, -50.3, -50.285); for (const u of [-0.6, 0.6]) p.tabung(BAJA, x + u, -50.36, 4.02, 4.7, 0.02, 0.02, 4) }
  for (const x of [-15.5, 21]) { p.bulat(TUA, x - 0.45, x + 0.45, y, y + 1.95, -52.1, -51.8, 0.06, 1); p.kotak('#D9F0FC', x - 0.35, x + 0.35, y + 0.85, y + 1.8, -51.8, -51.79, { menyala: 0.3 }) }
  // papan nama besar di atas atap peron
  const h = 1.75, w = lebarTulisan('Kereta', h), a = -17, z = -49.7, yb = 5.75
  p.bulat(PUTIH, a, a + w + 3.3, yb, yb + 2.6, z - 0.12, z + 0.12, 0.1, 2); p.kotak(LANGIT, a + 0.15, a + w + 3.15, yb + 0.08, yb + 0.2, z + 0.12, z + 0.135, { bawah: true }); for (const u of [0.8, w + 2.5]) { p.kotak(BAJA, a + u - 0.06, a + u + 0.06, 4.7, yb, z - 0.06, z + 0.06); p.batang(BAJA, v3(a + u, yb + 1.6, z - 0.1), v3(a + u, 4.8, z - 1.3), 0.04, 0.04, 5) }
  tulis(p, 'Kereta', a + 2.55, yb + 0.5, z + 0.14, h, TUA, 0.19)
  p.dasar = new Matrix4().makeRotationY(Math.PI).setPosition(a + w + 3.3, 0, z); tulis(p, 'Kereta', 1.65, yb + 0.5, 0.14, h, TUA, 0.19); p.kotak(LANGIT, 0.15, w + 3.15, yb + 0.08, yb + 0.2, 0.12, 0.135, { bawah: true }); p.dasar = null
  // lambang kereta: muka gerbong di kotak biru
  p.bulat(LAUT, a + 0.3, a + 2.1, yb + 0.42, yb + 2.3, z + 0.02, z + 0.15, 0.05, 1); const m = a + 1.2, y0 = yb + 0.75
  p.sayat(PUTIH, [[m - 0.5, y0], [m + 0.5, y0], [m + 0.55, y0 + 0.8], [m + 0.3, y0 + 1.25], [m - 0.3, y0 + 1.25], [m - 0.55, y0 + 0.8]], 0.03, 0, 1, {}, z + 0.165); p.kotak(LAUT, m - 0.38, m + 0.38, y0 + 0.55, y0 + 0.95, z + 0.17, z + 0.19); for (const u of [-0.3, 0.14]) p.kotak(LAUT, m + u, m + u + 0.16, y0 + 0.16, y0 + 0.32, z + 0.17, z + 0.19)
}
function rel(p: Penyusun, rinci: boolean) {
  const r = REL, x0 = TEROWONGAN.x1 - 1
  if (rinci) for (let x = x0; x < r.x1 - 0.4; x += 0.72) p.kotak('#B9A78F', x - 0.13, x + 0.13, 0.09, 0.15, r.z - 1.2, r.z + 1.2)
  for (const s of [-0.72, 0.72]) { p.kotak('#93A1AA', x0, r.x1 - 0.5, 0.1, r.y, r.z + s - 0.05, r.z + s + 0.05, { atas: '#DDE5EA' }) }
  // ujung rel: penahan berpalang merah-putih
  p.kotak('#F2F5F7', r.x1 - 0.7, r.x1 + 0.5, Y_TANAH, 0.75, r.z - 1.5, r.z + 1.5, B); for (let i = 0; i < 6; i++) p.kotak(i % 2 ? PUTIH : '#E4694F', r.x1 - 0.8, r.x1 - 0.68, 0.85, 1.2, r.z - 1.5 + i * 0.5, r.z - 1 + i * 0.5, { bawah: true }); for (const s of [-0.9, 0.9]) p.kotak('#8FA1AD', r.x1 - 0.72, r.x1 - 0.6, 0.2, 1.05, r.z + s - 0.07, r.z + s + 0.07)
  // terowongan: kotak beton beratap rumput, muka lengkung
  const t = TEROWONGAN, muka = new Shape(); muka.moveTo(-t.z1 - 0.001, Y_TANAH); muka.lineTo(-t.z1, t.h - 0.6); muka.lineTo(-t.z0, t.h - 0.6); muka.lineTo(-t.z0, Y_TANAH); muka.lineTo(-r.z + 2.05, Y_TANAH); muka.lineTo(-r.z + 2.05, 2.9); muka.absarc(-r.z, 2.9, 2.05, 0, Math.PI, false); muka.lineTo(-r.z - 2.05, Y_TANAH); muka.closePath()
  p.sayat('#F7F9FA', muka, 0.5, 0, 1, { ...B, m: new Matrix4().makeTranslation(t.x1, 0, 0).multiply(SUMBU_X) }, 0, [], 14)
  p.kotak('#EEF2F4', t.x0 + 0.02, t.x1 - 0.2, Y_TANAH - 0.2, t.h - 0.62, t.z0, t.z1, { ...B, ao: 0.8 }); p.bulat('#FFFFFF', t.x0 + 0.02, t.x1 + 0.4, t.h - 0.65, t.h - 0.25, t.z0 - 0.25, t.z1 + 0.25, 0.06, 1, B)
  p.kotak(HIJAU, t.x0 + 0.3, t.x1 - 0.1, t.h - 0.3, t.h - 0.14, t.z0 + 0.2, t.z1 - 0.2, { tint: BENDA.kerikil }); p.kotak(LANGIT, t.x1 + 0.41, t.x1 + 0.43, t.h - 0.52, t.h - 0.38, t.z0, t.z1, { bawah: true })
  { // liang gelap tepat di balik muka
    const g = new Shape(); g.moveTo(-r.z - 2.05, Y_TANAH); g.lineTo(-r.z + 2.05, Y_TANAH); g.lineTo(-r.z + 2.05, 2.9); g.absarc(-r.z, 2.9, 2.05, 0, Math.PI, false); g.closePath()
    p.sayat('#2C3E4B', g, 0.06, 0, 1, { m: new Matrix4().makeTranslation(t.x1 - 0.18, 0, 0).multiply(SUMBU_X) }, 0, [], 14)
    // di tepi maket terowongannya tampak terpotong: cincin beton dengan liang gelap
    const besar = new Shape(); besar.moveTo(-r.z - 2.45, Y_TANAH); besar.lineTo(-r.z + 2.45, Y_TANAH); besar.lineTo(-r.z + 2.45, 2.55); besar.absarc(-r.z, 2.55, 2.45, 0, Math.PI, false); besar.closePath()
    for (const [bentuk, d, w] of [[besar, 0.012, PUTIH], [g, 0.004, '#3A5060']] as const) p.sayat(w, bentuk, 0.02, 0, 1, { m: new Matrix4().makeTranslation(t.x0 + d + (w === PUTIH ? 0 : -0.006), 0, 0).multiply(SUMBU_X) }, 0, [], 14)
  }
  // pagar rendah di sisi taman, dengan sela di perlintasan
  const zp = r.z + r.setengah + 0.75
  for (const [a, b] of [[-37.6, PERLINTASAN_X - 1.5], [PERLINTASAN_X + 1.5, r.x1]] as const) { for (let x = a; x <= b + 0.01; x += (b - a) / Math.round((b - a) / 2)) p.kotak(PUTIH, x - 0.05, x + 0.05, 0, 1, zp - 0.05, zp + 0.05); for (const y of [0.42, 0.88]) p.kotak(y > 0.5 ? LANGIT : BAJA, a, b, y, y + 0.07, zp - 0.02, zp + 0.02, { bawah: true }) }
  // tiang isyarat di perlintasan; lampunya berkedip selama kereta bergerak
  for (const [x, z] of [[PERLINTASAN_X + 1.3, r.z + 2.3], [PERLINTASAN_X - 1.3, r.z - 2.3]] as const) { p.tabung(PUTIH, x, z, 0, 2.5, 0.06, 0.05, 6); for (const a of [0.6, -0.6]) p.kotak('#E4694F', -0.55, 0.55, -0.07, 0.07, -0.02, 0.02, { bawah: true, m: new Matrix4().makeRotationZ(a).setPosition(x, 2.6, z + 0.07) }); p.bulat(TUA, x - 0.32, x + 0.32, 1.8, 2.1, z - 0.05, z + 0.1, 0.04, 1) }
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
function kafe(p: Penyusun, rinci: boolean) {
  const b = KAFE, a = b.h - 0.4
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
  MEJA_KAFE.forEach(([x, z], i) => {
    p.tabung(PUTIH, x, z, 0.72, 0.77, 0.45, 0.45, 12); p.tabung(BAJA, x, z, 0.03, 2.55, 0.035, 0.03, 5)
    for (const s of [-1, 1]) { p.kotak('#D9BE9C', x + s * 0.85 - 0.22, x + s * 0.85 + 0.22, 0.42, 0.47, z - 0.22, z + 0.22, { bawah: true }); p.kotak(BAJA, x + s * 0.85 - 0.04, x + s * 0.85 + 0.04, 0.03, 0.42, z - 0.04, z + 0.04); p.kotak('#D9BE9C', x + s * 1.07 - 0.02, x + s * 1.07 + 0.02, 0.47, 0.9, z - 0.22, z + 0.22) }
    const m = rinci ? 12 : 8; for (let k = 0; k < m; k++) { const a0 = (k / m) * 6.2832 + i, a1 = ((k + 1) / m) * 6.2832 + i, R = 1.45, q = (c: number, r: number, y: number) => [x + r * Math.cos(c), y, z + r * Math.sin(c)]; p.segi4(k % 2 ? PUTIH : [LANGIT, '#FFD77A', LANGIT][i]!, q(a1, R, 2.3), q(a0, R, 2.3), q(a0, 0.02, 2.85), q(a1, 0.02, 2.85)) }
  })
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
  // pelataran stasiun: bak pohon bundar, jam, sandaran sepeda
  const c = PLAZA, X = 29.6, Z = -48.4
  p.tabung(PUTIH, X, Z, 0.03, 0.5, 1.7, 1.75, rinci ? 28 : 14, B); p.tabung(HIJAU, X, Z, 0.5, 0.56, 1.55, 1.5, rinci ? 20 : 12, { tint: BENDA.kerikil }); p.tabung(LANGIT, X, Z, 0.36, 0.44, 1.76, 1.76, rinci ? 28 : 14)
  p.tabung(BAJA, X, Z, 0.7, 4.3, 0.09, 0.07, 8); for (const s of [0, 1, 2, 3]) { const m = new Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(X, 4.75, Z); p.kotak(PUTIH, -0.5, 0.5, -0.5, 0.5, 0.3, 0.5, { m, bawah: true }); p.kotak(TUA, -0.035, 0.035, -0.02, 0.34, 0.5, 0.52, { m, bawah: true }); p.kotak(TUA, 0, 0.24, -0.035, 0.035, 0.5, 0.52, { m, bawah: true }) } p.kotak(LAUT, X - 0.56, X + 0.56, 5.25, 5.36, Z - 0.56, Z + 0.56, { bawah: true })
  for (let i = 0; i < 4; i++) { const z = c.z0 + 2.4 + i * 1.1; p.batang('#8FA1AD', v3(c.x1 - 1.2, 0.03, z), v3(c.x1 - 1.2, 0.8, z), 0.03, 0.03, 5); p.batang('#8FA1AD', v3(c.x1 - 0.4, 0.03, z), v3(c.x1 - 0.4, 0.8, z), 0.03, 0.03, 5); p.batang('#8FA1AD', v3(c.x1 - 1.2, 0.8, z), v3(c.x1 - 0.4, 0.8, z), 0.03, 0.03, 5) }
}
export const LAMPU_UTARA: readonly (readonly [number, number])[] = [[-9.4, -43.2], [1.6, -43.6], [12.4, -42.8], [-16.3, -33.2], [12.6, -28.9], [-1, -28.4], [31.9, -40.6], [28.1, -29.4], [32.2, -24], [-27, -23], [-30, -36.6], [25.4, -52.6], [34, -44.2], [-35.8, -50.8]]

/* ------------------------------------------------------------------ kereta, dalam letak berhentinya */
const DIAM = 0, GERAK_KERETA = 1, ITIK = 2, LAMPU = 3
type Isi = { g: BufferGeometry; gerak: readonly [number, number, number, number] }
/** Separuh penampang kiri (utara) dari bawah ke atap: [setengah lebar, y, warna sesudah titik ini]. */
function kereta(rinci: boolean): Isi[] {
  const q = KERETA, z = REL.z, L = (q.x1 - q.x0 - q.sela * (q.gerbong - 1)) / q.gerbong, h = q.lebar / 2, badan = new Penyusun(), kiri = new Penyusun(), kanan = new Penyusun(); for (const p of [badan, kiri, kanan]) p.kasar = 0.3
  const PENAMPANG: readonly (readonly [number, number, string])[] = [[h * 0.9, 0.42, '#6F828D'], [h * 0.97, 0.62, LAUT], [h, 0.8, LAUT], [h, 1.12, LAUT], [h, 1.13, LANGIT], [h, 1.24, LANGIT], [h, 1.25, PUTIH], [h, 1.9, PUTIH], [h, 1.91, PUTIH], [h, 2.95, PUTIH], [h * 0.96, 3.35, PUTIH], [h * 0.8, 3.72, '#F3F7FA'], [h * 0.42, 3.93, '#E6EDF1'], [0, 3.98, '#E6EDF1']]
  const garis = [...PENAMPANG.map(([w, y, c]) => [-w, y, c] as const), ...PENAMPANG.slice(0, -1).reverse().map(([w, y, c]) => [w, y, c] as const)]
  const cincin = (x: number, s = 1, turun = 0) => garis.map(([w, y]) => v3(x, y - Math.max(0, y - 1.3) * turun, z + w * s)), warna = garis.map((g) => g[2])
  for (let g = 0; g < q.gerbong; g++) {
    const a = q.x0 + g * (L + q.sela), b = a + L, hidungB = g === 0, hidungT = g === q.gerbong - 1, N = 3.6, xa = a + (hidungB ? N : 0), xb = b - (hidungT ? N : 0)
    badan.cincin([cincin(xa), cincin(xb)], (_, j) => warna[j]!)
    // hidung miring: kaca depan gelap, moncong putih
    const hidung = (x0: number, s: 1 | -1) => {
      const isi = [0, 0.12, 0.3, 0.32, 0.52, 0.74, 0.76, 0.9, 1].map((u) => cincin(x0 + s * N * u, 1 - 0.3 * u ** 3.2, 0.93 * u ** 2.1)), gelap = (i: number, j: number) => i >= 3 && i <= 5 && garis[j]![1] > 1.9
      const w = (i: number, j: number) => (gelap(i, j) ? '#33546B' : warna[j]!)
      badan.cincin(s > 0 ? isi : isi.slice().reverse(), s > 0 ? w : (i, j) => w(8 - i, j)); const u = isi[8]!, xT = x0 + s * N
      for (let j = 0; j < u.length - 1; j++) { const k = u.length - 1 - j; if (j >= k - 1) break; const P = u[j]!, Q = u[j + 1]!, R = u[k - 1]!, S = u[k]!, t = (v: Vector3) => [v.x, v.y, v.z]; if (s > 0) badan.segi4(j < 4 ? LAUT : PUTIH, t(S), t(P), t(Q), t(R)); else badan.segi4(j < 4 ? LAUT : PUTIH, t(P), t(S), t(R), t(Q)) }
      for (const d of [-0.62, 0.62]) badan.bulat('#FFF6DC', xT - 0.12, xT + 0.12, 1.12, 1.3, z + d - 0.18, z + d + 0.18, 0.08, 1, { menyala: 0.8 })
      badan.bulat('#5B6F7B', xT - 0.25, xT + 0.25, 0.5, 0.72, z - 0.3, z + 0.3, 0.06, 1)
    }
    if (hidungT) hidung(xb, 1); if (hidungB) hidung(xa, -1)
    // sekat ujung dan sambungan antargerbong
    const tutup = (x: number, s: 1 | -1) => { for (let j = 0; j < garis.length / 2 - 1; j++) { const A = garis[j]!, C = garis[j + 1]!, D = garis[garis.length - 2 - j]!, E = garis[garis.length - 1 - j]!, P = (g: readonly [number, number, string]) => [x, g[1], z + g[0]]; if (s > 0) badan.segi4('#DDE5EA', P(E), P(A), P(C), P(D)); else badan.segi4('#DDE5EA', P(A), P(E), P(D), P(C)) } }
    if (!hidungT) { tutup(b, 1); badan.kotak('#6F828D', b, b + q.sela, 0.7, 3.5, z - 1.05, z + 1.05, { bawah: true }) } if (!hidungB) tutup(a, -1)
    // jendela menerus di antara pintu, dan pintunya
    const pintu = [a + L * 0.31, a + L * 0.69], ruas = [[xa + (hidungB ? 0.1 : 0.5), pintu[0]! - 0.95], [pintu[0]! + 0.95, pintu[1]! - 0.95], [pintu[1]! + 0.95, xb - (hidungT ? 0.1 : 0.5)]] as const
    for (const s of [1, -1] as const) {
      const muka = (p: Penyusun, w: string, x0: number, x1: number, y0: number, y1: number, d: number, o: Opsi = {}) => { const Z = z + s * (h + d); if (s > 0) p.segi4(w, [x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], o); else p.segi4(w, [x1, y0, Z], [x0, y0, Z], [x0, y1, Z], [x1, y1, Z], o) }
      for (const [x0, x1] of ruas) if (x1 - x0 > 0.6) { muka(badan, KACA_GELAP, x0, x1, 1.78, 2.78, 0.012, K); const n = Math.max(1, Math.round((x1 - x0) / 1.45)); for (let k = 1; k < n; k++) { const x = x0 + ((x1 - x0) * k) / n; muka(badan, '#3E6E8E', x - 0.045, x + 0.045, 1.78, 2.78, 0.018) } }
      for (const x of pintu) {
        muka(badan, '#2C4456', x - 0.7, x + 0.7, 0.85, 2.95, 0.006); if (s < 0) muka(badan, '#F6E9C8', x - 0.6, x + 0.6, 2.55, 2.8, 0.008, { menyala: 0.6 }); muka(badan, PUTIH, x - 0.8, x + 0.8, 2.95, 3.05, 0.05)
        for (const e of [-1, 1] as const) { const p = s > 0 ? badan : e < 0 ? kiri : kanan, x0 = e < 0 ? x - 0.7 : x + 0.02, x1 = e < 0 ? x - 0.02 : x + 0.7; muka(p, LANGIT, x0, x1, 0.85, 2.95, 0.03); muka(p, KACA_GELAP, x0 + 0.14, x1 - 0.14, 1.55, 2.75, 0.036, K) }
      }
      // roda di balik sasis
      if (rinci) for (const x of [a + L * 0.17, a + L * 0.17 + 1.7, a + L * 0.83 - 1.7, a + L * 0.83]) badan.tabung('#4B5F6C', 0, 0, -0.06, 0.06, 0.38, 0.38, 10, { m: new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, REL.y + 0.38, z + s * 1) })
      muka(badan, '#4B5F6C', a + (hidungB ? 1.2 : 0.4), b - (hidungT ? 1.2 : 0.4), 0.3, 0.46, -0.18)
    }
    // pendingin di atap
    for (const x of [a + L * 0.38, a + L * 0.66]) { badan.bulat('#F7F9FA', x - 1.1, x + 1.1, 3.86, 4.14, z - 0.75, z + 0.75, 0.08, 1); if (rinci) for (const u of [-0.5, 0.5]) badan.tabung('#8FA1AD', x + u, z, 4.14, 4.155, 0.32, 0.32, 10) }
  }
  return [{ g: badan.jadi(), gerak: [GERAK_KERETA, 0, 0, 0] }, { g: kiri.jadi(), gerak: [GERAK_KERETA, -0.64, 0, 0] }, { g: kanan.jadi(), gerak: [GERAK_KERETA, 0.64, 0, 0] }]
}
function itik(warna: string): BufferGeometry {
  const p = new Penyusun(), cin = (x: number, r: number, y: number) => Array.from({ length: 6 }, (_, i) => v3(x, y + Math.sin((i / 6) * 6.2832) * r * 0.8, -Math.cos((i / 6) * 6.2832) * r))
  p.cincin([cin(-0.36, 0.02, 0.2), cin(-0.2, 0.14, 0.1), cin(0.06, 0.17, 0.09), cin(0.26, 0.06, 0.12)], warna); p.cincin([cin(0.1, 0.03, 0.2), cin(0.16, 0.085, 0.3), cin(0.26, 0.08, 0.32), cin(0.32, 0.02, 0.31)], warna === PUTIH ? PUTIH : '#5C8A6A'); p.kotak('#FFCB52', 0.31, 0.42, 0.28, 0.32, -0.04, 0.04, { bawah: true })
  return p.jadi()
}

/** Semua benda tegak. Digabung manual: atribut aGerak = (jenis, geser pintu, fase, -). */
export const buatBendaUtara = rakit('utara.benda', (rinci: boolean): BufferGeometry => {
  const p = new Penyusun(); balai(p, rinci); peron(p, rinci); rel(p, rinci); hotel(p, rinci); kafe(p, rinci); taman(p, rinci)
  const lampu = [[PERLINTASAN_X + 1.3, REL.z + 2.3], [PERLINTASAN_X - 1.3, REL.z - 2.3]].flatMap(([x, z]) => [-0.16, 0.16].map((u, i): Isi => { const q = new Penyusun(); q.bulat('#E4543C', x! + u - 0.1, x! + u + 0.1, 1.85, 2.05, z! + 0.06, z! + 0.16, 0.05, 1); return { g: q.jadi(), gerak: [LAMPU, 0, i * 0.5, 0] } }))
  const isi: Isi[] = [{ g: p.jadi(), gerak: [DIAM, 0, 0, 0] }, ...kereta(rinci), ...lampu, ...(rinci ? [PUTIH, PUTIH, '#C9A27A', '#C9A27A'].map((w, i): Isi => ({ g: itik(w), gerak: [ITIK, 0, i, 0] })) : [])]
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

export interface UniformUtara { uAngin: { value: number }; /** jarak mundur kereta (m), bukaan pintu 0..1, 1 = bergerak */ uKereta: { value: Vector3 } }
/** Kereta masuk terowongan dengan menjepit titiknya di balik muka terowongan, jadi tidak perlu `discard`. */
const KEPALA = /* glsl */ `
attribute vec4 aGerak; uniform float uAngin; uniform vec3 uKereta; vec3 gP; vec3 gN; float gNyala;
void gerakkan() {
  gP = position; gN = normal; gNyala = -1.; int j = int( aGerak.x + .5 );
  if ( j == ${GERAK_KERETA} ) { gP.x = max( position.x - uKereta.x + aGerak.y * uKereta.y, ${X_LENYAP.toFixed(1)} ); }
  else if ( j == ${ITIK} ) {
    // itik berenang pelan mengitari sisi kolamnya, sesekali berayun
    float i = aGerak.z, sisi = i < 1.5 ? -1. : 1., t = uAngin * ( .045 + .008 * i ) + i * 1.9; vec2 c = vec2( ${KOLAM.x.toFixed(1)} + ( sisi < 0. ? -4.6 : 7.9 ), ${KOLAM.z.toFixed(1)} ), r = sisi < 0. ? vec2( 3.4, 1.7 ) : vec2( 1.9, 1.2 );
    vec2 a = vec2( cos( t ), sin( t ) ), m = normalize( vec2( -sin( t ), cos( t ) ) * r ); mat3 R = mat3( m.x, 0., m.y, 0., 1., 0., -m.y, 0., m.x );
    gP = R * position * 1.5 + vec3( c.x + a.x * r.x, .03 + .02 * sin( uAngin * 1.3 + i * 2. ), c.y + a.y * r.y ); gN = R * normal;
  }
  else if ( j == ${LAMPU} ) { gNyala = uKereta.z * step( .5, fract( uAngin * .9 + aGerak.z ) ); }
}
`
export function bahanUtara(asal: Material, u: UniformUtara): Material {
  const m = asal.clone(), kunci = asal.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-utara`
  m.onBeforeCompile = (sh, r) => {
    asal.onBeforeCompile.call(asal, sh, r); Object.assign(sh.uniforms, u as unknown as Record<string, IUniform>)
    sh.vertexShader = (KEPALA + sh.vertexShader).replace('#include <beginnormal_vertex>', 'gerakkan(); vec3 objectNormal = gN;').replace('#include <begin_vertex>', 'vec3 transformed = gP;')
      .replace('vJenis = aData.y;', 'vJenis = aData.y; if ( gNyala >= 0. ) { vData.z = gNyala; vColor.rgb *= .45 + .55 * gNyala; }')
  }
  return m
}
