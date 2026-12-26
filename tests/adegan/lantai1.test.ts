import { InstancedMesh, Mesh, MeshStandardMaterial, OrthographicCamera, type Material } from 'three'
import { describe, expect, it } from 'vitest'
import { buatLantai1, LETAK_PALET, PARKIR } from '../../src/adegan/bagian/lantai1'
import { denah } from '../../src/adegan/denah'
import { isiPetugasTiba, letakForklift, PUTARAN, tiapKereta, type LetakForklift } from '../../src/adegan/gerak-tiba'
import { buatPosisi } from '../../src/adegan/posisi'
import type { Alat, Bingkai } from '../../src/adegan/tipe'

const bahan = new Map<string, Material>()
const alat = (mutu: Alat['mutu']) => ({ mutu, bahan: { ambil: (n: string) => { let m = bahan.get(n); if (!m) bahan.set(n, (m = new MeshStandardMaterial())); return m }, buang() {} }, aset: { geometri: async () => null, buang() {} } }) as unknown as Alat
const bingkai = (t: number): Bingkai => ({ t, laju: 1, rekaman: null, angkat: 0, atap: 0, musim: 0, fajar: 0, angin: 0, yLantai2: 7, pos: 'koper', tampilan: 'lantai1', lihatL1: 1, lihatL2: 0, ppm: 20, lod: 1, kamera: new OrthographicCamera(), kurangiGerak: false })
const hitung = (mutu: Alat['mutu']) => {
  const mula = performance.now(), b = buatLantai1(alat(mutu)), lama = performance.now() - mula
  let gambar = 0, segitiga = 0
  for (let i = 0; i < 5; i++) b.perbarui!(bingkai(6600 + i))
  b.akar.traverseVisible((o) => {
    const m = o as Mesh; if (!m.isMesh) return
    const n = m instanceof InstancedMesh ? m.count : 1; if (!n) return
    expect(Array.from(m.geometry.getAttribute('position')!.array).every(Number.isFinite)).toBe(true)
    if (m instanceof InstancedMesh) for (let i = 0; i < n * 16; i++) if (!Number.isFinite(m.instanceMatrix.array[i]!)) throw new Error(`${m.name} ${i}`)
    gambar++; segitiga += (n * (m.geometry.index?.count ?? m.geometry.getAttribute('position')!.count)) / 3
  })
  b.buang()
  return { gambar, segitiga, lama }
}

describe('lantai 1', () => {
  it('di dalam anggaran, dan mutu rendah lebih ringan', () => {
    const a = hitung('tinggi'), r = hitung('rendah')
    console.log(a, r)
    expect(a.gambar).toBeLessThanOrEqual(14); expect(a.segitiga).toBeLessThanOrEqual(120_000)
    expect(r.segitiga).toBeLessThan(a.segitiga)
  })
  it('palet dan traktor parkir tidak mengganggu forklift, kereta datang, petugas, atau benda denah', () => {
    const f: LetakForklift = { x: 0, z: 0, arah: 0, garpu: 0, palet: { x: 0, z: 0, arah: 0, y: 0 } }, p = buatPosisi()
    const diam = [...LETAK_PALET.map(([x, z]) => [x, z, 0.65] as const), ...[...PARKIR.gerbong, ...PARKIR.traktor].map((x) => [x, PARKIR.z, 1.2] as const)]
    for (const [x, z, r] of diam) for (const b of denah.semuaBenda) if (b.l === 'L1' && b.m !== 'zona' && b.y0 < 2) expect(Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), `${b.id} ${x} ${z}`).toBeGreaterThan(Math.min(r, 0.6))
    for (let t = 0; t < 2 * PUTARAN; t += 0.5) {
      letakForklift(t, f)
      for (const [x, z, r] of diam) {
        expect(Math.hypot(f.x - x, f.z - z), `forklift ${t} ${x} ${z}`).toBeGreaterThan(r + 0.7); expect(Math.hypot(f.palet.x - x, f.palet.z - z), `palet ${t}`).toBeGreaterThan(1.25)
        tiapKereta(t, (_, l) => expect(Math.hypot(l.x - x, l.z - z), `kereta ${t} ${x} ${z}`).toBeGreaterThan(r + 0.8))
      }
      const n = isiPetugasTiba(t, p, 0); for (let i = 0; i < n; i++) for (const [x, z, r] of diam) expect(Math.hypot(p.x[i]! - x, p.z[i]! - z)).toBeGreaterThan(r + 0.2)
    }
  })
})
