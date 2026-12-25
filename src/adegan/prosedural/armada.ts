import { BufferAttribute, Vector3, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Aset } from '../tipe'
import { Penyusun } from './penyusun'

/** Sumbu depan dan belakang, jari-jari roda, dan jarak samping roda; sama dengan aset/blender/kendaraan.py. */
const RODA = { 'mobil-sedan': [-1.38, 1.4, 0.33, 0.785], 'mobil-suv': [-1.32, 1.36, 0.36, 0.81], 'mobil-mpv': [-1.4, 1.48, 0.33, 0.81], taksi: [-1.38, 1.4, 0.33, 0.785], bus: [-2.7, 3, 0.48, 1.05] } as const
export type NamaKendaraan = keyof typeof RODA
export const NAMA_KENDARAAN = Object.keys(RODA) as NamaKendaraan[]

/** Bentuk sederhana selama model belum termuat. Depan = +X. */
export function kendaraanCadangan(nama: NamaKendaraan): BufferGeometry {
  const p = new Penyusun(), [a, b, r, s] = RODA[nama], bus = nama === 'bus'; p.kasar = 0.3
  if (bus) { p.bulat('#FFFFFF', -4.8, 4.8, 0.4, 3, -1.22, 1.22, 0.2, 2, { tint: 1 }); p.bulat('#2B5D8A', -4.6, 4.84, 1.35, 2.4, -1.24, 1.24, 0.05, 1) }
  else { p.sayat('#FFFFFF', [[-2.25, 0.3], [2.25, 0.3], [2.28, 0.65], [1.2, 0.95], [-2.2, 1]], 1.8, 0.1, 2, { tint: 1 }); p.sayat('#2B5D8A', [[-1.9, 0.95], [1.2, 0.95], [0.3, 1.5], [-1.4, 1.5]], 1.55, 0.06); p.bulat('#FFFFFF', -1.35, 0.25, 1.47, 1.55, -0.68, 0.68, 0.04, 1, { tint: 1 }) }
  for (const x of [a, b]) for (const z of [-s, s]) p.sayat('#2B3940', Array.from({ length: 14 }, (_, i) => [x + r * Math.cos((i / 14) * 6.283), r + r * Math.sin((i / 14) * 6.283)] as const), 0.2, 0.02, 1, {}, z)
  return p.jadi(nama)
}
/** Pelat nomor, gril, bingkai lampu, sela kap, antena, dan penghapus kaca yang tidak ada di model. Letaknya dari ukuran model. */
function perinci(badan: BufferGeometry, nama: NamaKendaraan): BufferGeometry[] {
  const p = new Penyusun(), P = badan.attributes.position!, bus = nama === 'bus'; badan.computeBoundingBox()
  const { min, max } = badan.boundingBox!, G = '#2B3940'
  /** Letak muka badan terjauh di sekitar ketinggian y dan samping z. */
  const muka = (s: 1 | -1, y: number, z: number) => { let m = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < 0.16 && Math.abs(P.getZ(i)) < z + 0.35) m = Math.max(m, s * P.getX(i)); return s * (m || (s > 0 ? max.x : -min.x)) }
  const pelat = (s: 1 | -1, y: number) => {
    const x = muka(s, y, 0.1) + s * 0.012, a = Math.min(x, x + s * 0.02), b = Math.max(x, x + s * 0.02)
    p.kotak('#FBFCFD', a, b, y - 0.065, y + 0.065, -0.24, 0.24, { bawah: true }); const f = s > 0 ? b + 0.003 : a - 0.003
    for (let i = 0; i < 6; i++) { const z = -0.18 + i * 0.066 + (i > 0 && i < 5 ? 0 : i ? 0.02 : -0.02); p.kotak(G, Math.min(f, f + s * 0.002), Math.max(f, f + s * 0.002), y - 0.035, y + 0.035, z - 0.02, z + 0.02) }
  }
  pelat(-1, bus ? 0.62 : 0.5); pelat(1, bus ? 0.5 : 0.42)
  const yg = bus ? 0.78 : nama === 'mobil-suv' ? 0.68 : 0.57, xg = muka(1, yg, 0.3)
  p.kotak(G, xg - 0.02, xg + 0.012, yg - 0.055, yg + 0.055, -0.42, 0.42, { bawah: true }); for (const q of [-0.02, 0.02]) p.kotak('#EBF0F4', xg + 0.01, xg + 0.018, yg + q - 0.006, yg + q + 0.006, -0.4, 0.4, { kasar: 0.35 })
  if (!bus) { p.batang(G, new Vector3(-1.2, max.y - 0.06, 0.3), new Vector3(-1.45, max.y + 0.16, 0.3), 0.012, 0.006, 5); if (nama !== 'mobil-sedan' && nama !== 'taksi') for (const z of [-0.62, 0.62]) p.batang('#8FA1AD', new Vector3(-1.5, max.y + 0.02, z), new Vector3(0.3, max.y + 0.02, z), 0.022, 0.022, 6) }
  // model menyimpan aData sebagai bita ternormalkan; penggabungan menuntut jenis yang sama
  const g = p.jadi('perinci'), d = g.attributes.aData!.array
  g.setAttribute('aData', new BufferAttribute(Uint8Array.from(d, (v) => Math.round(v * 255)), 4, true))
  return [g]
}
/** Badan dan empat roda menjadi satu geometri, satu panggilan gambar per jenis. */
export async function muatKendaraan(aset: Aset, nama: NamaKendaraan, lod: 0 | 1 | 2): Promise<BufferGeometry | null> {
  const n = nama === 'bus' ? 'bus-roda' : 'mobil-roda', [badan, roda] = await Promise.all([aset.geometri(nama, nama, lod), aset.geometri(n, n, lod)])
  if (!badan || !roda) return null
  const [a, b, r, s] = RODA[nama], k = nama === 'bus' ? 1 : r / 0.33, isi = [badan.clone()]
  for (const x of [a, b]) for (const z of [-s, s]) isi.push(roda.clone().scale(k, k, k).translate(x, r, z))
  isi.push(...perinci(badan, nama))
  for (const g of isi) g.deleteAttribute('uv')
  const h = mergeGeometries(isi); for (const g of isi) g.dispose()
  if (h) { h.name = nama; h.computeBoundingSphere() }
  return h
}
