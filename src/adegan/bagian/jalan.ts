import { Group, Matrix4, Mesh, Vector3, type BufferGeometry } from 'three'
import { denah } from '../denah'
import { BENDA, MUKA, pinjamBahanLuar } from '../prosedural/bahan-luar'
import { kabutkan, Penyusun } from '../prosedural/penyusun'
import { LAJUR_DEPAN, LAJUR_LAYANG, LAMPU_JALAN } from '../prosedural/rencana-jalan'
import { ALAS, DEPAN as depan, PUTARAN, Y_TANAH } from '../prosedural/terrain'
import { rakit } from '../rakit'
import type { PembuatBagian } from '../tipe'

export { LAJUR_DEPAN, LAJUR_LAYANG }
// Warna aspal datang dari tekstur makro; yang di sini hanya marka dan dek
const ASPAL = '#FFFFFF', PUTIH = '#FFFFFF', KUNING = '#FFCB52', BIRU = '#9ACEEF', BETON = '#F2F6F7'
const B = { tint: BENDA.beton } as const
const parkir = denah.benda('parkir'), akses = denah.benda('akses-parkir'), layang = denah.benda('jalan-layang'), dek = denah.benda('dek-turun')
export const Y_JALAN = depan.y0 + depan.h
export const Y_LAYANG = layang.y0 + layang.h
const halte = denah.benda('halte')
/** Yang menunggu penumpang di depan aula bagasi: jenis 3 taksi, 4 bus. */
export const TUNGGU_HALTE = [{ x: -31, z: 21.15, jenis: 4 }, { x: -23.45, z: 20.75, jenis: 3 }, { x: -23.45, z: 23.35, jenis: 3 }] as const
const TEPI = 0.3, MARKA = 0.012

/** 9 petak tegak lurus di sisi terminal dan 4 petak sejajar di sisi jalan. arah = putaran y untuk mobil yang depannya +X. */
export const PETAK_PARKIR: readonly { x: number; z: number; arah: number }[] = [
  ...Array.from({ length: 9 }, (_, i) => ({ x: parkir.x0 + ((i + 0.5) * (parkir.x1 - parkir.x0)) / 9, z: parkir.z0 + 2.65, arah: i % 4 === 1 ? -Math.PI / 2 : Math.PI / 2 })),
  ...[parkir.x0 + 3, parkir.x0 + 9, akses.x1 + 3, akses.x1 + 9].map((x) => ({ x, z: parkir.z1 - 1.35, arah: 0 })),
]

function putus(p: Penyusun, sumbu: 'x' | 'z', tetap: number, a: number, b: number, y: number, lebar = 0.15) {
  for (let u = a + 1.5; u + 3 <= b; u += 6) if (sumbu === 'z') p.rata(PUTIH, tetap - lebar / 2, tetap + lebar / 2, u, u + 3, y); else p.rata(PUTIH, u, u + 3, tetap - lebar / 2, tetap + lebar / 2, y)
}
/** Panah lajur; arah 0 = +x, sudut y. */
function panah(p: Penyusun, x: number, z: number, arah: number, y: number) {
  const m = new Matrix4().makeRotationY(arah).setPosition(x, 0, z)
  p.rata(PUTIH, -1.3, 0.3, -0.09, 0.09, y, { m })
  p.segi4(PUTIH, [0.3, y, -0.42], [0.3, y, 0.42], [1.3, y, 0.02], [1.3, y, -0.02], { m })
}
function zebraX(p: Penyusun, x: number, z0: number, z1: number, y: number, lebar = 3) { for (let z = z0 + 0.4; z + 0.5 < z1; z += 1) p.rata(PUTIH, x - lebar / 2, x + lebar / 2, z, z + 0.5, y) }
function zebraZ(p: Penyusun, x0: number, x1: number, z: number, y: number, lebar = 3) { for (let x = x0 + 0.4; x + 0.5 < x1; x += 1) p.rata(PUTIH, x, x + 0.5, z - lebar / 2, z + lebar / 2, y) }

/** Badan jalan dan semua marka. Tambalan, jejak ban, dan noda ada di tekstur makro. */
export const buatAspal = rakit('jalan.aspal', (): BufferGeometry => {
  const p = new Penyusun(), y = Y_JALAN, m = y + MARKA
  p.rata(ASPAL, depan.x0, depan.x1, depan.z0, depan.z1, y)
  p.rata(ASPAL, parkir.x0, parkir.x1, parkir.z0, parkir.z1, y); p.rata(ASPAL, akses.x0, akses.x1, akses.z0, akses.z1, y)
  const busur = (n: number, a0: number, a1: number, f: (ax: number, az: number, bx: number, bz: number) => void, r: number) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n; f(PUTARAN.x + r * Math.cos(a), PUTARAN.z + r * Math.sin(a), PUTARAN.x + r * Math.cos(b), PUTARAN.z + r * Math.sin(b)) } }
  busur(48, 0, Math.PI * 2, (ax, az, bx, bz) => p.segi4(ASPAL, [PUTARAN.x, y - 0.004, PUTARAN.z], [bx, y - 0.004, bz], [(ax + bx) / 2, y - 0.004, (az + bz) / 2], [ax, y - 0.004, az]), PUTARAN.r)
  p.jenis = MUKA.marka
  busur(44, -2.42, 2.42, (ax, az, bx, bz) => p.garis(PUTIH, ax, az, bx, bz, 0.12, m), PUTARAN.r - 0.41); busur(24, 0, Math.PI * 2, (ax, az, bx, bz) => p.garis(PUTIH, ax, az, bx, bz, 0.12, m), PUTARAN.pulau + 0.45)
  // jalan depan
  const td = (depan.z0 + depan.z1) / 2, xa = depan.x0
  putus(p, 'x', td, xa, depan.x1 - 5, m)
  p.rata(PUTIH, depan.x0, akses.x0 - 0.2, depan.z0 + 0.35, depan.z0 + 0.47, m); p.rata(PUTIH, akses.x1 + 0.2, depan.x1, depan.z0 + 0.35, depan.z0 + 0.47, m); p.rata(PUTIH, depan.x0, depan.x1, depan.z1 - 0.47, depan.z1 - 0.35, m)
  zebraX(p, akses.x1 + 3.2, depan.z0 + 0.3, depan.z1 - 0.3, m)
  for (const x of [-30, 9]) { panah(p, x, LAJUR_DEPAN[0]!.z, 0, m); panah(p, x + 2, LAJUR_DEPAN[1]!.z, Math.PI, m) }
  // parkir
  const lp = (parkir.x1 - parkir.x0) / 9, zp = parkir.z0 + 5.1
  for (let i = 0; i <= 9; i++) { const x = Math.min(parkir.x1 - 0.06, Math.max(parkir.x0 + 0.06, parkir.x0 + i * lp)); p.rata(PUTIH, x - 0.06, x + 0.06, parkir.z0 + 0.15, zp, m) }
  p.rata(BIRU, parkir.x0 + 8 * lp + 0.12, parkir.x1 - 0.18, parkir.z0 + 0.2, zp - 0.05, y + 0.006)
  for (const [a, b] of [[parkir.x0, akses.x0], [akses.x1, parkir.x1]] as const) { p.rata(PUTIH, a + 0.06, b - 0.06, parkir.z1 - 2.6, parkir.z1 - 2.48, m); for (const x of [a + 0.12, (a + b) / 2, b - 0.12]) p.rata(PUTIH, x - 0.06, x + 0.06, parkir.z1 - 2.5, parkir.z1 - 0.15, m) }
  zebraZ(p, akses.x0 + 0.2, akses.x1 - 0.2, akses.z1 - 1.6, m, 1.8); panah(p, akses.x0 + 1.5, akses.z0 + 1.6, Math.PI / 2 + Math.PI, m); panah(p, akses.x1 - 1.5, akses.z0 + 1.6, Math.PI / 2, m)
  // tempat taksi dan bus: beton terang, petak bus biru muda, petak taksi kuning
  p.rata('#E9EEF1', halte.x0, halte.x1, halte.z0, halte.z1, y, { tint: MUKA.polos })
  for (const x of [-33, -30, -27, -24]) p.rata('#CFD8DD', x - 0.015, x + 0.015, halte.z0, halte.z1, y + 0.004, { tint: MUKA.polos })
  const petak = (w: string, x0: number, x1: number, z0: number, z1: number) => { for (const [a, b, d, e] of [[x0, x1, z0, z0 + 0.12], [x0, x1, z1 - 0.12, z1], [x0, x0 + 0.12, z0, z1], [x1 - 0.12, x1, z0, z1]] as const) p.rata(w, a, b, d, e, m) }
  petak(BIRU, -35.9, -26.4, 19.65, 22.7); petak(KUNING, -26.2, -21.1, 19.65, 22); petak(KUNING, -26.2, -21.1, 22.2, 24.5); panah(p, -30, 26.2, 0, m)
  // jalan layang dan dek turun
  const Y = Y_LAYANG, M = Y + MARKA, L = LAJUR_LAYANG
  p.rata(ASPAL, layang.x0, layang.x1, layang.z0, layang.z1, Y, { tint: MUKA.aspal })
  putus(p, 'z', (L.datang + L.pergi) / 2, layang.z0, layang.z1, M); putus(p, 'z', (L.datang + L.turun) / 2, layang.z0, layang.z1, M, 0.2)
  p.rata(PUTIH, layang.x0 + 0.6, layang.x0 + 0.72, layang.z0, layang.z1, M)
  for (const z of [-44, -20, 24, 46]) for (const x of [L.datang, L.pergi]) panah(p, x, z, -Math.PI / 2, M)
  p.rata(KUNING, layang.x1 - 0.42, layang.x1 - 0.3, dek.z0, dek.z1, M)
  p.rata(BETON, dek.x0, dek.x1, dek.z0, dek.z1, Y + 0.12, { tint: MUKA.ubin })
  p.rata(KUNING, dek.x0 + 0.42, dek.x0 + 0.72, dek.z0, dek.z1, Y + 0.127, { tint: MUKA.ubin }) // ubin pemandu
  for (const id of ['masuk', 'langsung']) { const z = denah.jalan(id).titikSudut[0]![1]; for (let x = L.datang - 1.6; x + 0.5 < layang.x1 - 0.5; x += 1) p.rata(PUTIH, x, x + 0.5, z - 1.1, z + 1.1, M) }
  return p.jadi('aspal')
})

const o3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** Tiang lampu; (dx, dz) arah lengan. */
function lampu(p: Penyusun, x: number, z: number, y: number, dx: number, dz: number, tinggi = 7) {
  const c = '#F2F6F8', a = y + tinggi
  p.tabung('#EBF0F4', x, z, y, y + 0.35, 0.17, 0.14, 10); p.tabung(c, x, z, y + 0.35, a - 0.5, 0.08, 0.055, 8)
  p.batang(c, o3(x, a - 0.55, z), o3(x + dx * 0.7, a - 0.05, z + dz * 0.7), 0.05, 0.045, 6); p.batang(c, o3(x + dx * 0.7, a - 0.05, z + dz * 0.7), o3(x + dx * 1.7, a + 0.05, z + dz * 1.7), 0.045, 0.04, 6)
  const m = new Matrix4().makeRotationY(Math.atan2(-dz, dx)).setPosition(x + dx * 1.95, a + 0.05, z + dz * 1.95)
  p.bulat('#FFFFFF', -0.45, 0.4, -0.05, 0.07, -0.16, 0.16, 0.05, 1, { m }); p.kotak('#FFF6DC', -0.38, 0.32, -0.07, -0.045, -0.12, 0.12, { m, bawah: true, menyala: 0.6 })
}
function pagar(p: Penyusun, titik: readonly (readonly [number, number])[]) {
  for (let i = 1; i < titik.length; i++) {
    const [ax, az] = titik[i - 1]!, [bx, bz] = titik[i]!, l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 2.5)), dx = (bx - ax) / l, dz = (bz - az) / l
    for (let k = 0; k <= n; k++) { const x = ax + (dx * l * k) / n, z = az + (dz * l * k) / n; p.kotak('#EBF0F4', x - 0.04, x + 0.04, Y_TANAH, 2.4, z - 0.04, z + 0.04) }
    for (const y of [0.25, 1.3, 2.32]) p.batang('#EBF0F4', o3(ax, y, az), o3(bx, y, bz), 0.025, 0.025, 4)
    for (let k = 0; k < l / 0.42; k++) { const x = ax + dx * k * 0.42, z = az + dz * k * 0.42; p.kotak('#EEF2F4', x - 0.012, x + 0.012, 0.25, 2.32, z - 0.012, z + 0.012) }
  }
}

/** Bibir luar bundaran dan pulau tanaman rendah di tengahnya. */
function bundaran(p: Penyusun, y: number) {
  const { x, z, r, pulau } = PUTARAN, awal = Math.PI - Math.asin((depan.z1 - depan.z0) / 2 / r), n = 40
  for (let i = 0; i < n; i++) {
    const a = -awal + ((i + 0.5) / n) * awal * 2, l = ((r + TEPI) * awal) / n, m = new Matrix4().makeRotationY(-a).setPosition(x + r * Math.cos(a), 0, z + r * Math.sin(a))
    p.kotak('#F1F3F4', 0, TEPI, Y_TANAH, y + 0.12, -l, l - 0.02, { ...B, atas: '#F8FAFA', m })
  }
  p.tabung('#F8FAFA', x, z, y, y + 0.2, pulau, pulau, 40, B); p.tabung('#CFC3B0', x, z, y + 0.2, y + 0.23, pulau - 0.25, pulau - 0.25, 40, { tint: BENDA.kerikil })
  for (const [k, j, g] of [[16, 2.35, 0.42], [10, 1.45, 0.5], [4, 0.5, 0.6]] as const) for (let i = 0; i < k; i++) {
    const a = ((i + k * 0.13) / k) * Math.PI * 2, u = x + j * Math.cos(a), w = z + j * Math.sin(a), s = g * (0.88 + ((i * 7) % 5) * 0.06)
    p.bulat(['#A9CFA4', '#8FBB93', '#B7D6A9'][(i * 2 + k) % 3]!, u - s, u + s, y + 0.1, y + 0.45 + g * 0.8, w - s, w + s, s * 0.8, 2, { kasar: 0.95, tint: BENDA.daun, ao: 0.7, aoTinggi: 0.4 })
  }
}

/** Bibir jalan, struktur jalan layang, pagar, lampu, rambu, dan perabot dek. */
export const buatStruktur = rakit('jalan.struktur', (): BufferGeometry => {
  const p = new Penyusun(), y = Y_JALAN
  /** Kanstin beton pracetak: potongan 1,2 m dengan nat. */
  const bibir = (x0: number, x1: number, z0: number, z1: number) => {
    p.kotak('#F1F3F4', x0, x1, Y_TANAH, y + 0.12, z0, z1, { ...B, atas: '#F8FAFA' })
    const datar = x1 - x0 > z1 - z0, h = y + 0.123, e = 0.004
    for (let u = 1.2; u < (datar ? x1 - x0 : z1 - z0) - 0.1; u += 1.2) if (datar) { p.rata('#B4BFC5', x0 + u - 0.014, x0 + u + 0.014, z0, z1, h); p.segi4('#B4BFC5', [x0 + u - 0.014, y, z1 + e], [x0 + u + 0.014, y, z1 + e], [x0 + u + 0.014, h, z1 + e], [x0 + u - 0.014, h, z1 + e]) } else { p.rata('#B4BFC5', x0, x1, z0 + u - 0.014, z0 + u + 0.014, h); p.segi4('#B4BFC5', [x1 + e, y, z0 + u + 0.014], [x1 + e, y, z0 + u - 0.014], [x1 + e, h, z0 + u - 0.014], [x1 + e, h, z0 + u + 0.014]) }
  }
  bibir(depan.x0, akses.x0, depan.z0 - TEPI, depan.z0); bibir(akses.x1, depan.x1, depan.z0 - TEPI, depan.z0); bibir(depan.x0, depan.x1, depan.z1, depan.z1 + TEPI)
  bundaran(p, y)
  bibir(parkir.x0 - TEPI, parkir.x1 + TEPI, parkir.z0 - TEPI, parkir.z0); bibir(parkir.x0 - TEPI, parkir.x0, halte.z1, parkir.z1); bibir(halte.x0 - TEPI, halte.x0, halte.z0 - TEPI, halte.z1 + TEPI); bibir(halte.x0, parkir.x0 - TEPI, halte.z0 - TEPI, halte.z0); bibir(halte.x0, parkir.x0 - TEPI, halte.z1, halte.z1 + TEPI); bibir(parkir.x1, parkir.x1 + TEPI, parkir.z0, parkir.z1); bibir(parkir.x0 - TEPI, akses.x0, parkir.z1, parkir.z1 + TEPI); bibir(akses.x1, parkir.x1 + TEPI, parkir.z1, parkir.z1 + TEPI)
  bibir(akses.x0 - TEPI, akses.x0, parkir.z1 + TEPI, depan.z0 - TEPI); bibir(akses.x1, akses.x1 + TEPI, parkir.z1 + TEPI, depan.z0 - TEPI)
  for (const q of PETAK_PARKIR.slice(0, 9)) p.bulat('#FFFFFF', q.x - 0.8, q.x + 0.8, y, y + 0.12, parkir.z0 + 0.2, parkir.z0 + 0.38, 0.03, 1)

  // jalan layang: gelagar kotak bersisi miring, dinding tepi, tiang berkepala
  const Y = Y_LAYANG, a = layang, xc = (a.x0 + a.x1) / 2
  p.sayat('#F7F9FA', [[a.x0, a.y0 + 0.45], [a.x0, Y - 0.02], [a.x1, Y - 0.02], [a.x1, a.y0 + 0.45], [a.x1 - 2.2, a.y0 + 0.2], [a.x1 - 3.2, a.y0 - 0.6], [a.x0 + 3.2, a.y0 - 0.6], [a.x0 + 2.2, a.y0 + 0.2]], a.z1 - a.z0, 0, 2, B)
  // sambungan muai, garis cor, lubang air, dan bantalan di sisi gelagar
  for (let z = a.z0 + 4.4; z < a.z1; z += 6.4) for (const s of [0, 1]) {
    const x = s ? a.x1 + 0.006 : a.x0 - 0.006, muai = Math.round((z - a.z0 - 4.4) / 6.4) % 2 === 1, t = muai ? 0.05 : 0.018, q = s ? [z + t, z - t] : [z - t, z + t]
    p.segi4(muai ? '#7F8E98' : '#BCC8CE', [x, a.y0 + 0.45, q[0]!], [x, a.y0 + 0.45, q[1]!], [x, Y - 0.36, q[1]!], [x, Y - 0.36, q[0]!])
    if (z + 2.2 < a.z1) p.batang('#B9C5CB', o3(s ? a.x1 : a.x0, a.y0 + 0.62, z + 2.1), o3(s ? a.x1 + 0.16 : a.x0 - 0.16, a.y0 + 0.56, z + 2.1), 0.05, 0.05, 8)
  }
  const dinding = (x0: number, x1: number, z0: number, z1: number, dalam: number) => {
    p.bulat('#FFFFFF', x0, x1, Y - 0.35, Y + 0.72, z0, z1, 0.06, 1, B)
    for (let z = z0 + 2; z < z1 - 0.1; z += 4) for (const s of [0, 1]) { const x = s ? x1 + 0.004 : x0 - 0.004, q = s ? [z + 0.02, z - 0.02] : [z - 0.02, z + 0.02]; p.segi4('#B4C0C6', [x, Y - 0.3, q[0]!], [x, Y - 0.3, q[1]!], [x, Y + 0.66, q[1]!], [x, Y + 0.66, q[0]!]) }
    p.kotak('#9ACEEF', x0 + 0.1, x1 - 0.1, Y + 0.98, Y + 1.05, z0, z1, { bawah: true })
    for (let z = z0 + 1; z < z1; z += 2) p.kotak('#EBF0F4', (x0 + x1) / 2 - 0.03, (x0 + x1) / 2 + 0.03, Y + 0.7, Y + 1, z - 0.03, z + 0.03)
    for (let z = z0 + 4; z < z1; z += 4) p.kotak('#EEF2F4', dalam - 0.005, dalam + 0.005, Y, Y + 0.68, z - 0.02, z + 0.02)
  }
  dinding(a.x0, a.x0 + 0.32, a.z0, a.z1, a.x0 + 0.325); dinding(a.x1 - 0.02, a.x1 + 0.3, a.z0, dek.z0, a.x1 - 0.025); dinding(a.x1 - 0.02, a.x1 + 0.3, dek.z1, a.z1, a.x1 - 0.025)
  for (let z = a.z0 + 4.4; z < a.z1; z += 12.8) {
    // tiang yang jatuh di jalan depan digeser ke tepinya
    const q = z > depan.z0 - 1.6 && z < depan.z1 + 1.6 ? (z < (depan.z0 + depan.z1) / 2 ? depan.z0 - 1.7 : depan.z1 + 1.7) : z
    p.sayat('#F7F9FA', [[xc - 0.95, Y_TANAH], [xc + 0.95, Y_TANAH], [xc + 1.05, 4], [xc + 2.6, a.y0 - 0.6], [xc - 2.6, a.y0 - 0.6], [xc - 1.05, 4]], 1.5, 0.14, 2, { ao: 0.75, aoTinggi: 2, ...B }, q)
    p.tabung('#EBF0F4', xc + 1.16, q + 0.45, Y_TANAH, 5.1, 0.07, 0.07, 8); for (const k of [1, 2.6, 4.2]) p.kotak('#8FA1AD', xc + 1.02, xc + 1.26, k, k + 0.06, q + 0.35, q + 0.55, { bawah: true })
    for (const k of [1.35, 2.7]) p.kotak('#C3CED4', xc - 1.02, xc + 1.02, k, k + 0.025, q - 0.756, q + 0.756, { bawah: true })
    p.bulat('#EEF2F4', xc - 1.5, xc + 1.5, Y_TANAH, 0.3, q - 1.2, q + 1.2, 0.06, 1, B)
  }
  // dek turun: pelat, bibir, bangku, pot, tiang pembatas, troli
  p.kotak('#F7F9FA', dek.x0, dek.x1, dek.y0, Y + 0.118, dek.z0, dek.z1, { bawah: true, ...B })
  for (const z of [dek.z0, dek.z1 - 0.12]) { p.kotak('#9ACEEF', dek.x0 + 0.2, dek.x1, Y + 1.05, Y + 1.12, z, z + 0.12, { bawah: true }); for (const x of [dek.x0 + 0.3, dek.x1 - 0.3]) p.kotak('#EBF0F4', x - 0.03, x + 0.03, Y + 0.1, Y + 1.06, z + 0.03, z + 0.09) }
  const pintu = ['masuk', 'langsung'].map((id) => denah.jalan(id).titikSudut[0]![1]), jauh = (z: number, d: number) => pintu.every((q) => Math.abs(q - z) > d)
  for (let z = dek.z0 + 0.9; z < dek.z1; z += 1.5) if (jauh(z, 1.2)) { p.tabung('#FFFFFF', dek.x0 + 0.2, z, Y + 0.1, Y + 0.95, 0.075, 0.075, 10); p.tabung('#6EC6F0', dek.x0 + 0.2, z, Y + 0.72, Y + 0.82, 0.08, 0.08, 10) }
  for (const z of [-11.5, -5.5, 0.6, 12]) {
    p.bulat('#FFFFFF', dek.x1 - 0.95, dek.x1 - 0.2, Y + 0.12, Y + 0.72, z - 0.75, z + 0.75, 0.1, 2)
    for (let i = 0; i < 5; i++) p.bulat(i % 2 ? '#A6CDA8' : '#93BF9A', dek.x1 - 0.9 + (i % 2) * 0.16, dek.x1 - 0.42 + (i % 2) * 0.16, Y + 0.62, Y + 1.08 + (i % 3) * 0.1, z - 0.72 + i * 0.26, z - 0.3 + i * 0.26, 0.2, 2, { kasar: 0.95, tint: BENDA.daun, ao: 0.75, aoTinggi: 0.4 })
  }
  for (let i = 0; i < 6; i++) { const z = -9.4 + i * 0.42, x = dek.x1 - 0.8; p.kotak('#EBF0F4', x - 0.3, x + 0.45, Y + 0.3, Y + 0.34, z, z + 0.3, { bawah: true }); p.batang('#8FA1AD', o3(x - 0.3, Y + 0.3, z + 0.15), o3(x - 0.42, Y + 1.12, z + 0.15), 0.02, 0.02, 5); p.kotak('#6EC6F0', x - 0.46, x - 0.39, Y + 1.08, Y + 1.14, z - 0.02, z + 0.32) }

  for (const [x, z, dx, dz, tinggi, atas] of LAMPU_JALAN) lampu(p, x, z, atas ? Y + 0.7 : Y_TANAH, dx, dz, tinggi)
  // palang parkir
  p.bulat('#FFFFFF', akses.x1 - 0.1, akses.x1 + 0.35, y, y + 1.15, akses.z0 + 3, akses.z0 + 3.4, 0.05, 1); p.kotak('#FFCB52', akses.x0 + 3.1, akses.x1, y + 0.92, y + 1.02, akses.z0 + 3.16, akses.z0 + 3.24, { bawah: true }); for (const x of [0.4, 1.4]) p.kotak('#2B5D8A', akses.x0 + 3.1 + x, akses.x0 + 3.6 + x, y + 0.915, y + 1.025, akses.z0 + 3.155, akses.z0 + 3.245)
  for (const id of ['pagar-apron', 'pagar-belakang']) pagar(p, denah.jalan(id).titikSudut)
  return kabutkan(p.jadi('struktur-jalan'), 0.18)
})
export const TEPI_MAKET = { awal: ALAS.z0, akhir: ALAS.z1 } as const

export const buatJalan: PembuatBagian = (alat) => {
  const akar = new Group(), luar = pinjamBahanLuar(alat); akar.name = 'jalan'
  const isi = [new Mesh(buatAspal(), luar.muka), new Mesh(buatStruktur(), luar.benda)]
  for (const m of isi) { m.name = m.geometry.name; m.matrixAutoUpdate = false; akar.add(m) }
  isi[0]!.renderOrder = 4
  return { akar, buang() { for (const m of isi) m.geometry.dispose(); luar.lepas(); akar.clear() } }
}
