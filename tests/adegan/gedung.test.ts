import { Group, OrthographicCamera, Mesh, MeshStandardMaterial, Raycaster, Vector3, type Material } from 'three'
import { describe, expect, it } from 'vitest'
import { daftarPita, goresan, tumpulkan } from '../../src/adegan/bagian/alur-lantai'
import { Bentuk, buatGedung, tinggiDinding, W } from '../../src/adegan/bagian/gedung'
import { denah } from '../../src/adegan/denah'
import type { Alat, Bingkai } from '../../src/adegan/tipe'

const bahan = new Map<string, Material>()
const alat = { bahan: { ambil: (n: string) => { let m = bahan.get(n); if (!m) bahan.set(n, (m = new MeshStandardMaterial())); return m }, buang() {} }, aset: { geometri: async () => null, buang() {} } } as unknown as Alat
const kamera = new OrthographicCamera()
const bingkai = (u: Partial<Bingkai>): Bingkai => ({ t: 0, laju: 1, rekaman: null, angkat: 0, atap: 0, musim: 0, fajar: 0, angin: 0, yLantai2: 7, pos: 'ringkasan', tampilan: 'keduanya', lihatL1: 1, lihatL2: 1, ppm: 20, lod: 1, kamera, kurangiGerak: false, ...u })
const arahkan = (x: number, z: number) => { kamera.position.set(x, 60, z); kamera.lookAt(0, 0, 0); kamera.updateMatrixWorld() }

describe('gedung', () => {
  it('semua muka balok bertepi tumpul menghadap ke luar', () => {
    const g = new Bentuk().kotak(W.putih, -1, 1, -1, 1, -1, 1, { r: 0.1 }).jadi(), p = g.getAttribute('position'), ix = g.index!, a = new Vector3(), b = new Vector3(), c = new Vector3()
    expect(ix.count / 3).toBe(44)
    for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2)); expect(b.clone().sub(a).cross(c.clone().sub(a)).dot(a)).toBeGreaterThan(0) }
  })
  it('dinding belakang masuk ke sisi bawah sayap dan dinding tidak memudar dari belakang', () => {
    for (let x = -36; x <= 36; x += 4) { expect(tinggiDinding(x)).toBeGreaterThan(4.5); expect(tinggiDinding(x)).toBeCloseTo(tinggiDinding(-x), 6) }
    const b = buatGedung(alat), kulit = b.akar.getObjectByName('lantai2-kulit') as Mesh, asli = kulit.material
    for (const [x, z] of [[60, 60], [-60, 60], [-60, -60], [60, -60]] as const) { arahkan(x, z); b.perbarui!(bingkai({})); expect(kulit.visible).toBe(true); expect(kulit.material).toBe(asli) }
    b.buang()
  })
  it('atap dan rusuknya tidak menutupi loket dari arah kamera bawaan', () => {
    const b = buatGedung(alat), kulit = b.akar.getObjectByName('lantai2-kulit') as Mesh, sinar = new Raycaster()
    b.perbarui!(bingkai({})); b.akar.updateMatrixWorld(true)
    let kena = 0, semua = 0
    for (const az of [40, 60, 80]) for (const el of [20, 40, 58]) for (const l of denah.loket) {
      const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180
      sinar.set(new Vector3((l.x0 + l.x1) / 2, 7 + l.h + 0.1, (l.z0 + l.z1) / 2), new Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)))
      semua++; if (sinar.intersectObject(kulit).length) kena++
    }
    expect(kena / semua).toBeLessThan(0.1)
    b.buang()
  })
  it('lantai yang disembunyikan tidak digambar, dan panggilan gambar terbatas', () => {
    const b = buatGedung(alat), cari = (n: string) => b.akar.getObjectByName(n) as Mesh
    for (let i = 0; i < 4; i++) b.perbarui!(bingkai({}))
    let n = 0
    b.akar.traverseVisible((o) => { if ((o as Mesh).isMesh) n++ })
    expect(n).toBeLessThanOrEqual(6)
    b.perbarui!(bingkai({ lihatL2: 0 }))
    expect([cari('lantai1-kulit').visible, cari('lantai2-kulit').visible]).toEqual([true, false])
    b.perbarui!(bingkai({ lihatL1: 0 }))
    expect([cari('lantai1-kulit').visible, cari('lantai2-kulit').visible]).toEqual([false, true])
    expect(b.akar).toBeInstanceOf(Group)
    b.buang()
  })
  it('pita alur tidak melintasi benda, dan bersambung dari pintu sampai gate', () => {
    const pita = daftarPita()
    for (const p of pita) {
      const benda = denah.semuaBenda.filter((q) => q.l === p.lantai && q.m !== 'cadangan' && q.m !== 'zona' && q.y0 < 2.4) /* ban datang lewat di atas kepala */, g = p.titik
      for (let i = 1; i < g.length; i++) for (const q of benda) {
        const [a, c] = [g[i - 1]!, g[i]!], r = p.lebar / 2
        const bebas = Math.max(a[0], c[0]) + (a[0] === c[0] ? r : 0) <= q.x0 || Math.min(a[0], c[0]) - (a[0] === c[0] ? r : 0) >= q.x1 || Math.max(a[1], c[1]) + (a[1] === c[1] ? r : 0) <= q.z0 || Math.min(a[1], c[1]) - (a[1] === c[1] ? r : 0) >= q.z1
        expect(bebas, `${q.id} ${JSON.stringify(g)}`).toBe(true)
      }
    }
    const atas = pita.filter((p) => p.lantai === 'L2').flatMap((p) => p.titik)
    expect(Math.min(...atas.map((q) => q[0]))).toBe(-36); expect(Math.max(...atas.map((q) => q[0]))).toBe(36)
  })
  it('goresan lantai menghadap ke atas', () => {
    const g = goresan(tumpulkan([[0, 0], [4, 0], [4, 3], [1, 3]], 0.5), 0.5, 0.01), p = g.getAttribute('position'), ix = g.index!, a = new Vector3(), b = new Vector3(), c = new Vector3()
    for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2)); expect(b.sub(a).cross(c.sub(a)).y).toBeGreaterThan(0) }
  })
})
