import { Group, Mesh, MeshStandardMaterial, OrthographicCamera, Raycaster, Vector3, type BufferGeometry, type Material } from 'three'
import { describe, expect, it } from 'vitest'
import { buatAtap, geometriAtap, gerakAtap, tepiPita, tinggiAtap, X_KACA } from '../../src/adegan/bagian/atap'
import { garisAtap, tinggiBarat, tinggiTimur } from '../../src/adegan/bagian/gedung'
import { denah, TAPAK } from '../../src/adegan/denah'
import type { Alat, Bingkai } from '../../src/adegan/tipe'

const bahan = new Map<string, Material>()
const alat = { bahan: { ambil: (n: string) => { let m = bahan.get(n); if (!m) bahan.set(n, (m = new MeshStandardMaterial())); return m }, buang() {} }, aset: { geometri: async () => null, buang() {} } } as unknown as Alat
const bingkai = (atap: number): Bingkai => ({ t: 0, laju: 1, rekaman: null, angkat: 0, atap, musim: 0, fajar: 0, angin: 0, yLantai2: 7, pos: 'ringkasan', tampilan: 'keduanya', lihatL1: 1, lihatL2: 1, ppm: 20, lod: 1, kamera: new OrthographicCamera(), kurangiGerak: false })
const terlihat = (g: Group) => { const n: string[] = []; g.traverseVisible((o) => { if ((o as Mesh).isMesh) n.push(o.name) }); return n }
const kena = (g: BufferGeometry, dari: Vector3, arah: Vector3) => new Raycaster(dari, arah.normalize()).intersectObject(new Mesh(g, new MeshStandardMaterial({ side: 2 })))[0]

describe('atap', () => {
  it('menutup seluruh lantai 2 tanpa celah: tiap titik kena panel atau kaca', () => {
    const { cat, kaca } = geometriAtap(), turun = new Vector3(0, -1, 0)
    for (let x = -36; x <= 36; x += 1.7) for (let z = -14; z <= 14.4; z += 1.3) {
      const dari = new Vector3(x, 30, z), a = kena(cat, dari, turun.clone()), b = kena(kaca, dari, turun.clone()), y = Math.max(a?.point.y ?? -1, b?.point.y ?? -1)
      if (z < garisAtap.belakang(x)) continue // di sana sayap gedung.ts yang menutup
      expect(y, `${x} ${z}`).toBeGreaterThan(tinggiAtap(x, z) - 0.12)
    }
  })
  it('di atas orang, rambu, dinding samping, dan gerbang gate', () => {
    const tertinggi = Math.max(...denah.semuaBenda.filter((b) => b.l === 'L2').map((b) => b.y0 + b.h))
    for (let x = -39; x <= 39; x += 3) for (let z = -13; z <= 15; z += 2) expect(garisAtap.y(x, z)).toBeGreaterThan(tertinggi + 1)
    for (let z = -14; z <= 14; z += 1) { expect(garisAtap.y(-TAPAK.x, z)).toBeGreaterThan(tinggiBarat(z) - 0.2); expect(garisAtap.y(TAPAK.x, z)).toBeGreaterThan(tinggiTimur(z) - 0.2) }
  })
  it('menyambung halus dari sayap dan menjulur di depan', () => {
    for (let x = -39; x <= 39; x += 1.5) { let lalu = garisAtap.y(x, garisAtap.belakang(x)); for (let z = garisAtap.belakang(x) + 0.1; z < garisAtap.depan(x); z += 0.1) { const y = garisAtap.y(x, z); expect(Math.abs(y - lalu)).toBeLessThan(0.2); lalu = y } expect(garisAtap.depan(x)).toBeGreaterThan(TAPAK.z + 1) }
  })
  it('dari sudut bawaan antrean check-in terlihat lewat pita kaca', () => {
    const { cat } = geometriAtap(), arah = () => { const a = 62 * Math.PI / 180, e = 30 * Math.PI / 180; return new Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)) }
    let bebas = 0, semua = 0
    for (let x = -28; x <= -10; x += 0.7) for (let z = -5; z <= 2; z += 0.7) { semua++; if (!kena(cat, new Vector3(x, 1.2, z), arah())) bebas++ }
    expect(bebas / semua).toBeGreaterThan(0.6)
  })
  it('pita kaca tidak bertemu dan tetap di dalam atap', () => {
    for (let x = -X_KACA; x <= X_KACA; x += 2) { const [a, b] = tepiPita(0, x), [c, d] = tepiPita(1, x); expect(garisAtap.belakang(x) + 1).toBeLessThan(a); expect(a).toBeLessThan(b); expect(b + 2).toBeLessThan(c); expect(c).toBeLessThan(d); expect(d + 1).toBeLessThan(garisAtap.depan(x)) }
  })
  it('geraknya searah, mendarat pelan, dan tidak melompat', () => {
    expect(gerakAtap(1)).toEqual({ naik: 0, lihat: 1 }); expect(gerakAtap(0).lihat).toBe(0)
    for (let a = 0.02; a <= 1.0001; a += 0.02) { const p = gerakAtap(a - 0.02), q = gerakAtap(a); expect(q.naik).toBeLessThan(p.naik); expect(p.naik - q.naik).toBeLessThan(0.25); expect(q.lihat).toBeGreaterThanOrEqual(p.lihat); expect(q.lihat - p.lihat).toBeLessThan(0.06) }
    expect(gerakAtap(0.98).naik).toBeLessThan(0.02)
  })
  it('dua panggilan gambar saat terpasang, tidak ada saat terbuka, segitiga terbatas', () => {
    const b = buatAtap(alat)
    for (let i = 0; i < 4; i++) b.perbarui!(bingkai(1))
    expect(terlihat(b.akar)).toEqual(['atap-panel', 'atap-kaca'])
    b.perbarui!(bingkai(0.5)); expect(terlihat(b.akar)).toEqual(['atap-lapis', 'atap-samar', 'atap-kaca'])
    b.perbarui!(bingkai(0)); expect(terlihat(b.akar)).toEqual([])
    const { cat, kaca } = geometriAtap(), n = (cat.index!.count + kaca.index!.count) / 3
    expect(n).toBeLessThan(25_000)
    console.log('segitiga atap', cat.index!.count / 3, kaca.index!.count / 3)
    b.buang()
  })
})
