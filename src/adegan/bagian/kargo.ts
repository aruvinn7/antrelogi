import { Matrix4, Vector3, type BufferGeometry } from 'three'
import { BENDA, MUKA } from '../prosedural/bahan-luar'
import { GUDANG, PETI, TRUK, Z_MUAT } from '../prosedural/gerak-kargo'
import type { Penyusun } from '../prosedural/penyusun'
import { Penyusun as Susun } from '../prosedural/penyusun'
import { dudukkan } from '../prosedural/pengemudi'
import { lebarTulisan, tulis } from './utara-benda'

/** Bentuk gudang kargo, truk, forklift, garpu, dan peti. Geraknya di prosedural/gerak-kargo.ts. */
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
const PUTIH = '#FFFFFF', LANGIT = '#6EC6F0', LAUT = '#2F8FCB', TUA = '#2B5D8A', GELAP = '#2B3940', BAJA = '#8FA1AD', KUNING = '#FFCB52'

const badanPeti = (p: Penyusun, x: number, y: number, z: number, warna: string, m?: Matrix4) => {
  const o = m ? { m } : {}, a = PETI.x / 2, b = PETI.z / 2
  for (const s of [-1, 0, 1]) p.kotak('#D0B38C', x - a, x + a, y, y + 0.12, z + s * (b - 0.08) - 0.07, z + s * (b - 0.08) + 0.07, { ...o, bawah: true })
  p.bulat(warna, x - a, x + a, y + 0.12, y + PETI.y, z - b, z + b, 0.04, 1, { ...o, kasar: 0.6 })
  for (const s of [-0.45, 0.45]) p.kotak(LAUT, x - a - 0.006, x + a + 0.006, y + 0.12, y + PETI.y + 0.006, z + s - 0.035, z + s + 0.035, o)
}
export function buatPetiKargo(): BufferGeometry { const p = new Susun(); badanPeti(p, 0, 0, 0, '#F2E7D8'); return p.jadi('peti-kargo') }

/** Gudang dengan satu pintu lebar ke selatan. Dindingnya cangkang, jadi isinya tampak dari luar. */
export function susunGudang(p: Penyusun, y: number): void {
  const { x0, x1, z0, z1, h, pintu: d } = GUDANG, t = 0.2
  p.kotak(PUTIH, x0, x1, y, h, z0, z0 + t); p.kotak(PUTIH, x0, x0 + t, y, h, z0, z1); p.kotak(PUTIH, x1 - t, x1, y, h, z0, z1)
  p.kotak(PUTIH, x0, d.x0, y, h, z1 - t, z1); p.kotak(PUTIH, d.x1, x1, y, h, z1 - t, z1); p.kotak(PUTIH, d.x0, d.x1, d.h, h, z1 - t, z1, { bawah: true })
  // lantai dalam yang lebih teduh, kusen biru, dan daun pintu gulung yang terangkat
  p.rata('#C9D3DA', x0 + t, x1 - t, z0 + t, z1, y + 0.02, { tint: BENDA.beton })
  for (const x of [d.x0, d.x1]) p.kotak(LANGIT, x - 0.12, x + 0.12, y, d.h + 0.12, z1 - 0.06, z1 + 0.07)
  p.kotak(LANGIT, d.x0 - 0.12, d.x1 + 0.12, d.h, d.h + 0.14, z1 - 0.06, z1 + 0.07, { bawah: true }); for (let i = 0; i < 3; i++) p.kotak('#DCE5EA', d.x0 + 0.12, d.x1 - 0.12, d.h - 0.13 - i * 0.13, d.h - 0.02 - i * 0.13, z1 - 0.16, z1 - 0.1, { bawah: true })
  // rusuk dinding dan lis biru
  for (let x = x0 + 0.4; x < x1; x += 0.6) if (x < d.x0 - 0.3 || x > d.x1 + 0.3) p.kotak('#E6ECEF', x - 0.02, x + 0.02, y + 0.3, h - 0.3, z1, z1 + 0.02)
  for (let z = z0 + 0.4; z < z1; z += 0.6) p.kotak('#E6ECEF', x1, x1 + 0.02, y + 0.3, h - 0.3, z - 0.02, z + 0.02)
  // atap: tepi bibir, lubang cahaya, dan kipas
  p.bulat(PUTIH, x0 - 0.18, x1 + 0.18, h - 0.04, h + 0.2, z0 - 0.18, z1 + 0.18, 0.05, 1); p.bulat(LANGIT, x0 - 0.2, x1 + 0.2, h + 0.02, h + 0.12, z0 - 0.2, z1 + 0.2, 0.03, 1)
  p.rata('#EEF3F5', x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, h + 0.206, { tint: BENDA.beton })
  for (let i = 0; i < 3; i++) { const x = x0 + 1.5 + i * 2.5; p.bulat(PUTIH, x - 0.55, x + 0.55, h + 0.2, h + 0.36, z0 + 1.4, z1 - 2.4, 0.04, 1); p.kotak('#9FC6DF', x - 0.46, x + 0.46, h + 0.36, h + 0.38, z0 + 1.5, z1 - 2.5, { tint: BENDA.kaca, kasar: 0.12 }) }
  for (const z of [z0 + 2, z0 + 4]) { p.tabung('#EBF0F4', x1 - 1.1, z, h + 0.2, h + 0.6, 0.4, 0.4, 16); p.tabung(BAJA, x1 - 1.1, z, h + 0.6, h + 0.63, 0.3, 0.3, 12) }
  // kanopi dan papan nama
  p.bulat(PUTIH, d.x0 - 0.3, d.x1 + 0.3, d.h + 0.22, d.h + 0.34, z1, z1 + 0.9, 0.04, 1); p.kotak(LANGIT, d.x0 - 0.3, d.x1 + 0.3, d.h + 0.24, d.h + 0.32, z1 + 0.9, z1 + 0.92)
  const u = 0.95, w = lebarTulisan('Kargo', u), a = (d.x0 + d.x1) / 2 - w / 2, yb = h - 0.35
  p.bulat(PUTIH, a - 0.4, a + w + 0.4, yb, yb + 1.75, z1 + 0.02, z1 + 0.34, 0.05, 1); p.kotak(LANGIT, a - 0.4, a + w + 0.4, yb + 0.06, yb + 0.14, z1 + 0.34, z1 + 0.35); tulis(p, 'Kargo', a, yb + 0.55, z1 + 0.355, u, TUA)
  // peti yang menunggu di dalam dan di samping pintu, tiang pelindung, lampu dinding
  badanPeti(p, x0 + 1.15, y, z1 - 1.4, '#F2E7D8'); badanPeti(p, x1 - 1, y, z1 - 1.4, '#E3F0F8'); badanPeti(p, x1 - 1, y + PETI.y, z1 - 1.4, '#F2E7D8')
  badanPeti(p, x0 + 0.85, y, z1 + 1.15, '#E3F0F8'); badanPeti(p, x0 + 0.85, y + PETI.y, z1 + 1.15, '#F2E7D8')
  for (const x of [d.x0 - 0.35, d.x1 + 0.35]) { p.tabung(KUNING, x, z1 + 0.4, y, 0.95, 0.09, 0.09, 10); p.tabung(GELAP, x, z1 + 0.4, 0.5, 0.68, 0.094, 0.094, 10) }
}
/** Marka di beton: jalur forklift dari pintu, dan kotak tempat truk dimuati. */
export function susunMarkaKargo(p: Penyusun, m: number): void {
  const { pintu: d, z1 } = GUDANG, biru = '#71BBE8', a = Z_MUAT - 1.55, b = Z_MUAT + 1.55, x0 = 51, x1 = 58.4
  for (const x of [d.x0, d.x1]) p.rata(biru, x - 0.06, x + 0.06, z1 + 0.1, a - 0.2, m)
  for (const [q, r, s, t] of [[x0, x1, a, a + 0.12], [x0, x1, b - 0.12, b], [x1 - 0.12, x1, a, b]] as const) p.rata(biru, q, r, s, t, m)
  p.rata('#C4CED4', d.x0 + 0.06, d.x1 - 0.06, z1, a - 0.2, m - 0.006, { tint: MUKA.beton })
}
const roda = (p: Penyusun, x: number, z: number, r: number, t: number) => { for (const [w, k, e] of [[GELAP, 1, 0], ['#EBF0F4', 0.55, 0.02], [BAJA, 0.2, 0.035]] as const) p.batang(w, v3(x, r, z - t / 2 - e), v3(x, r, z + t / 2 + e), r * k, r * k, 16) }
export function buatTrukKargo(): BufferGeometry {
  const p = new Susun(), T = TRUK, s = T.setengah, c0 = T.bak + 0.12
  p.kotak(BAJA, T.belakang + 0.1, T.depan - 0.3, 0.52, 0.78, -0.42, 0.42, { bawah: true })
  p.bulat('#E9EEF1', T.belakang, T.bak, 0.8, T.yBak, -s, s, 0.03, 1); for (const z of [-s, s]) p.kotak(LANGIT, T.belakang, T.bak, 0.8, 0.92, z - 0.012, z + 0.012, { bawah: true })
  p.kotak(PUTIH, T.bak - 0.06, T.bak + 0.02, T.yBak, 2.1, -s, s); for (const z of [-0.8, 0.8]) p.kotak('#DB4A36', T.belakang - 0.012, T.belakang, 0.82, 0.93, z - 0.16, z + 0.16)
  // kabin
  p.sayat(PUTIH, [[c0, 0.45], [T.depan, 0.45], [T.depan, 1.35], [T.depan - 0.3, 2.35], [c0, 2.4]], s * 2 - 0.06, 0.05, 2, { kasar: 0.3 }); p.kotak(LAUT, c0 + 0.02, T.depan - 0.02, 0.98, 1.12, -s - 0.012, s + 0.012)
  p.segi4(TUA, [T.depan + 0.055, 1.4, 0.9], [T.depan + 0.055, 1.4, -0.9], [T.depan - 0.21, 2.26, -0.84], [T.depan - 0.21, 2.26, 0.84], { kasar: 0.15 })
  for (const z of [-1, 1]) { p.kotak(TUA, c0 + 0.28, T.depan - 0.42, 1.42, 2.12, z * (s + 0.02) - 0.01, z * (s + 0.02) + 0.01, { kasar: 0.15 }); p.kotak(GELAP, T.depan - 0.12, T.depan - 0.02, 1.5, 1.95, z * (s + 0.2) - 0.05, z * (s + 0.2) + 0.05, { bawah: true }); p.kotak('#FFF6DC', T.depan + 0.05, T.depan + 0.065, 0.72, 0.9, z * 0.8 - 0.16, z * 0.8 + 0.16, { menyala: 0.7 }) }
  p.kotak(GELAP, T.depan + 0.05, T.depan + 0.06, 0.7, 0.92, -0.5, 0.5); p.bulat('#FF9F2E', c0 + 0.2, c0 + 0.42, 2.42, 2.56, -0.11, 0.11, 0.05, 1, { menyala: 0.6 })
  for (const x of [0, 3.35]) for (const z of [-s + 0.18, s - 0.18]) roda(p, x, z, 0.42, 0.28)
  return p.jadi('truk-kargo')
}
export function buatForkliftKargo(): BufferGeometry {
  const p = new Susun()
  p.bulat(LAUT, -0.95, 0.5, 0.24, 0.72, -0.56, 0.56, 0.08, 1, { kasar: 0.35 }); p.bulat(TUA, -1.2, -0.7, 0.26, 1.05, -0.56, 0.56, 0.1, 1, { kasar: 0.35 }); p.bulat(GELAP, -0.7, -0.2, 0.72, 0.88, -0.28, 0.28, 0.05, 1); p.bulat(GELAP, -0.82, -0.68, 0.85, 1.35, -0.28, 0.28, 0.04, 1)
  for (const z of [-0.5, 0.5]) { p.batang(PUTIH, v3(-1, 1, z), v3(-0.85, 2.28, z), 0.035, 0.035, 6); p.batang(PUTIH, v3(0.42, 0.7, z), v3(0.2, 2.28, z), 0.035, 0.035, 6) }
  p.bulat(PUTIH, -0.92, 0.28, 2.26, 2.33, -0.56, 0.56, 0.03, 1); p.bulat('#FF9F2E', -0.75, -0.57, 2.33, 2.47, -0.09, 0.09, 0.05, 1, { menyala: 0.6 })
  p.batang(GELAP, v3(0.32, 0.7, 0), v3(0.08, 1.12, 0), 0.03, 0.03, 6); p.kotak('#DB4A36', -1.212, -1.2, 0.7, 0.82, -0.42, -0.24); p.kotak('#DB4A36', -1.212, -1.2, 0.7, 0.82, 0.24, 0.42)
  for (const z of [-0.3, 0.3]) p.kotak(GELAP, 0.5, 0.6, 0.08, 2.15, z - 0.05, z + 0.05, { bawah: true }); for (const y of [0.35, 1.2, 2.07]) p.kotak(GELAP, 0.5, 0.58, y, y + 0.08, -0.35, 0.35, { bawah: true })
  for (const x of [-0.78, 0.3]) for (const z of [-0.5, 0.5]) roda(p, x, z, 0.26, 0.18)
  dudukkan(p, -0.42, 0.9, 0)
  return p.jadi('forklift-kargo')
}
/** Garpu dan sandarannya; y = 0 pada muka atas garpu. */
export function buatGarpuKargo(): BufferGeometry {
  const p = new Susun()
  for (const z of [-0.36, 0.36]) p.kotak(BAJA, 0.6, 2.05, -0.025, 0.02, z - 0.07, z + 0.07, { bawah: true })
  for (const y of [0.02, 0.42, 0.82]) p.kotak(GELAP, 0.6, 0.66, y, y + 0.07, -0.52, 0.52, { bawah: true }); for (const z of [-0.5, -0.17, 0.17, 0.5]) p.kotak(GELAP, 0.6, 0.65, 0.02, 0.89, z - 0.025, z + 0.025)
  return p.jadi('garpu-kargo')
}
