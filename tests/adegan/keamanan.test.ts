import { InstancedMesh, MeshStandardMaterial, OrthographicCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Coba, type Kendali } from '../../src/mesin/tipe'
import { buatKeamanan, posisiBaki, susunBaki, type PosisiBaki } from '../../src/adegan/bagian/keamanan'
import { denah } from '../../src/adegan/denah'
import { ruasSekat } from '../../src/adegan/bagian/keamanan'
import type { Alat, Bingkai } from '../../src/adegan/tipe'

const X_ALAT = (denah.benda('xray1').x0 + denah.benda('xray1').x1) / 2
const KASUS: [string, Kendali, number, Coba?][] = [
  ['awal', KENDALI_AWAL, 16], ['perbaikan', KENDALI_PERBAIKAN, 1], ['x-ray kedua', KENDALI_AWAL, 16, { xray: 2 }],
  ['ramai', { ...KENDALI_AWAL, penumpangPersen: 140, loket: 8, jadwal: 'gelombang', jalur: 4, baki: 4 }, 2], ['satu jalur', { ...KENDALI_AWAL, jalur: 1, baki: 4 }, 16],
]
const baru = (): PosisiBaki => ({ x: 0, y: 0, z: 0, skala: 0, jalur: 0, terisi: 0 })
const alat = (): Alat => {
  const b = new MeshStandardMaterial()
  return { bahan: { ambil: () => b, buang() {} }, aset: { geometri: async () => null, buang() {} }, mutu: 'sedang', pilihPos() {} } as unknown as Alat
}
const bingkai = (t: number, rekaman: Bingkai['rekaman']): Bingkai => ({ t, laju: 15, rekaman, angkat: 0, atap: 0, musim: 0, fajar: 0, angin: 0, yLantai2: 7, pos: 'keamanan', tampilan: 'keduanya', lihatL1: 1, lihatL2: 1, ppm: 57, lod: 0, kamera: new OrthographicCamera(), kurangiGerak: false })

describe.each(KASUS)('baki: %s', (_, kendali, seed, coba) => {
  const r = buatRekaman(kendali, seed, coba), j = susunBaki(r), w = r.waktu

  it('satu baki untuk tiap orang pada tahap baki dan ambil', () => {
    const p = baru()
    let belum = 0, semua = 0
    for (let t = 0; t < r.akhir; t += 13.7) for (let i = 0; i < r.jumlah; i++) {
      const ada = posisiBaki(j, i, t, p)
      if (ada && !(t >= w.baki[i]! && t < w.naik[i]!)) throw new Error('baki tanpa pemilik')
      if ((t >= w.baki[i]! && t < w.pindai[i]!) || (t >= w.ambil[i]! && t < w.naik[i]!)) { semua++; if (!ada) belum++ }
    }
    // Yang belum tampak hanya menunggu petak dikosongkan atau baru keluar dari X-ray
    expect(belum / semua).toBeLessThan(0.05)
    for (let i = 0; i < r.jumlah; i++) {
      if (r.ditolak[i]) continue
      expect(j.muncul[i]! - w.baki[i]!).toBeLessThan(5)
      expect(posisiBaki(j, i, w.naik[i]! - 0.9, p), `orang ${i} mengambil`).toBe(true)
      expect(p.skala).toBe(1)
    }
  })

  it('tidak menumpuk', () => {
    const a = Array.from({ length: 60 }, baru)
    for (let t = 0; t < r.akhir; t += 1.37) {
      let n = 0
      for (let i = 0; i < r.jumlah; i++) if (posisiBaki(j, i, t, a[n]!)) n++
      for (let x = 0; x < n; x++) for (let y = 0; y < x; y++) if (a[x]!.jalur === a[y]!.jalur) {
        const k = (a[x]!.skala + a[y]!.skala) / 2
        if (Math.abs(a[x]!.x - a[y]!.x) < 0.599 * k && Math.abs(a[x]!.z - a[y]!.z) < 0.419 * k) throw new Error(`bertumpuk pada ${t}: ${JSON.stringify([a[x], a[y]])}`)
      }
    }
  }, 60_000)

  it('tidak melompat, dan mundur memberi posisi yang sama', () => {
    const p = baru(), q = baru(), dt = 0.1
    for (let i = 0; i < r.jumlah; i += 5) for (let t = w.baki[i]! - 1; t < w.naik[i]! + 1; t += dt) {
      const ada = posisiBaki(j, i, t, p), lalu = posisiBaki(j, i, t - dt, q)
      if (ada && lalu) { if (Math.hypot(p.x - q.x, p.z - q.z) > 0.17) throw new Error(`melompat ${i} pada ${t}`) }
      else if (ada !== lalu) { const s = ada ? p : q; if (!(s.skala < 0.2 || Math.abs(Math.abs(s.x - X_ALAT) - 0.9) < 0.11)) throw new Error(`muncul mendadak ${JSON.stringify(s)}`) }
    }
    const akhir = w.naik[100]! - 3
    posisiBaki(j, 100, akhir, p); posisiBaki(j, 100, w.baki[100]! + 1, q); posisiBaki(j, 100, akhir, q)
    expect(q).toEqual(p)
  })
})

describe('bagian keamanan', () => {
  it('sekat tidak memotong jalur orang dan tidak menembus benda', () => {
    const k = { x: 0, z: 0, arah: 0 }
    for (const [x0, z0, x1, z1] of ruasSekat()) {
      for (const j of denah.semuaJalan) if (j.l === 'L2') for (let d = 0; d <= j.panjang; d += 0.1) { j.titik(d, k); const dx = Math.max(x0 - k.x, 0, k.x - x1), dz = Math.max(z0 - k.z, 0, k.z - z1); expect(Math.hypot(dx, dz), j.id).toBeGreaterThan(0.5) }
      for (const b of denah.semuaBenda) if (b.l === 'L2' && b.id !== 'sekat-kaca') expect(x1 < b.x0 || x0 > b.x1 || z1 < b.z0 || z0 > b.z1, b.id).toBe(true)
    }
  })
  it('jalur di luar kendali ditandai tutup, X-ray kedua hanya bila dipakai, baki di jalur yang buka', () => {
    const b = buatKeamanan(alat()), ambil = (n: string) => b.akar.getObjectByName(n) as InstancedMesh
    for (const [, kendali, seed, coba] of KASUS) {
      const r = buatRekaman(kendali, seed, coba)
      b.rekaman!(r)
      b.perbarui!(bingkai(7000, r))
      expect(ambil('tutup').count).toBe(4 - kendali.jalur)
      expect(ambil('xray').count).toBe(4 + (coba?.xray ? kendali.jalur : 0))
      expect(ambil('baki').count).toBeGreaterThan(0)
      const j = susunBaki(r), p = baru(), buka = [2, 3, 1, 0].slice(0, kendali.jalur)
      for (let i = 0; i < r.jumlah; i++) if (posisiBaki(j, i, 7000, p)) expect(buka).toContain(p.jalur)
    }
    expect(b.akar.children.filter((x) => 'isMesh' in x && !x.name.startsWith('pantulan')).length).toBeLessThanOrEqual(14)
    b.buang()
  })
})
