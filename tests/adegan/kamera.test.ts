import { OrthographicCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { AZIMUT, BIDIKAN, KameraAdegan, pilihLod } from '../../src/adegan/kamera'
import type { Pos } from '../../src/adegan/tipe'

const buat = (w = 1920, h = 1080) => { const k = new KameraAdegan(); k.aturLayar(w, h); return k }
const tunggu = (k: KameraAdegan, dt = 1 / 60) => { let t = 0; while (k.langkah(dt) && t < 10) t += dt; return t }

describe('LOD', () => {
  it('memakai histeresis tabel 3.4', () => {
    expect([18, 20, 22, 54, 55].map((p) => pilihLod(p, 2))).toEqual([2, 2, 1, 1, 0])
    expect([60, 48, 47, 19, 18].map((p) => pilihLod(p, 0))).toEqual([0, 0, 1, 1, 2])
    expect([54, 20, 18.9].map((p) => pilihLod(p, 1))).toEqual([1, 1, 2])
  })
  it('ppm dibaca dari tujuan sebelum kamera bergerak, dan orang cukup besar di tiap pos', () => {
    const k = buat()
    for (const pos of Object.keys(BIDIKAN) as Pos[]) {
      k.bidik(pos, 'keduanya', false)
      const b = BIDIKAN[pos]
      expect(k.ppm(1), pos).toBeCloseTo(1080 / Math.max(b.tinggi, (b.lebar * 1080) / (1920 - 372)), 5)
      if (pos !== 'ringkasan') expect(k.ppm(1), pos).toBeGreaterThan(24)
    }
  })
})

describe('kamera', () => {
  it('sampai di tujuan, tidak melewatinya, lalu diam', () => {
    const k = buat(); k.bidik('ringkasan', 'keduanya', true); tunggu(k)
    k.bidik('checkin', 'lantai2', false)
    let terjauh = Infinity
    for (let i = 0; i < 600 && k.langkah(1 / 60); i++) terjauh = Math.min(terjauh, k.kini[0]!)
    expect(k.bergerak).toBe(false)
    expect(terjauh).toBeGreaterThanOrEqual(BIDIKAN.checkin.x - 0.05)
    expect([...k.kini]).toEqual([...k.tujuan])
    expect(k.langkah(1 / 60)).toBe(false)
  })
  it('titik bidik tampak di tengah bagian kanvas yang bebas kartu', () => {
    for (const [w, h, x] of [[1920, 1080, 372 / 1920], [390, 844, 0]] as const) {
      const k = buat(w, h), c = new OrthographicCamera()
      k.bidik('checkin', 'keduanya', true); k.terapkan(c)
      const p = new Vector3(BIDIKAN.checkin.x, 7, BIDIKAN.checkin.z).project(c)
      expect(p.x).toBeCloseTo(x, 5); expect(p.y).toBeCloseTo(w < 1024 ? -124 / h : 0, 5)
    }
  })
  it('seluruh terminal muat di layar tegak dan di samping kartu', () => {
    for (const [w, h] of [[390, 844], [360, 320], [1024, 768], [1366, 768], [1920, 1080]] as const) {
      const k = buat(w, h), c = new OrthographicCamera()
      k.bidik('ringkasan', 'keduanya', true); k.terapkan(c)
      for (const x of [-36, 36]) for (const z of [-14, 14]) for (const y of [0, 10]) {
        const p = new Vector3(x, y, z).project(c)
        expect(Math.abs(p.y), `${w}`).toBeLessThan(1); expect(p.x).toBeLessThan(1); expect((p.x + 1) * w / 2).toBeGreaterThan(k.geser * 2)
      }
    }
  })
  it('geser mengikuti jari', () => {
    const k = buat(), c = new OrthographicCamera(), titik = new Vector3(-12, 7, 0)
    k.bidik('checkin', 'keduanya', true); k.terapkan(c); const a = titik.clone().project(c)
    k.geserLayar(100, 40); k.lompat(); k.terapkan(c); const b = titik.clone().project(c)
    expect((b.x - a.x) * 960).toBeCloseTo(100, 3); expect((b.y - a.y) * -540).toBeCloseTo(40, 3)
  })
  it('berputar penuh, elevasi dan zoom dijepit; berhenti menghentikan gerak', () => {
    const k = buat(); k.bidik('ringkasan', 'keduanya', true)
    k.putar(500, 500); expect([k.tujuan[3], k.tujuan[4]]).toEqual([AZIMUT + 500, 85])
    k.putar(-1000, -500); expect([k.tujuan[3], k.tujuan[4]]).toEqual([AZIMUT - 500, 15])
    k.lompat(); k.bidik('ringkasan', 'keduanya', false); expect(Math.abs(k.kini[3]! - AZIMUT)).toBeLessThanOrEqual(180)
    k.perbesar(1000, 1); expect(k.ppm(1)).toBeCloseTo(150)
    k.perbesar(1e-6, 1); expect(k.ppm(1)).toBeCloseTo(1080 / 140)
    k.langkah(0.016); k.berhenti(); const x = [...k.kini]; k.langkah(0.016); expect([...k.kini]).toEqual(x)
  })
  it('zoom mempertahankan titik di bawah kursor', () => {
    for (const [w, h] of [[1920, 1080], [390, 844]] as const) {
      const k = buat(w, h), c = new OrthographicCamera(), titik = new Vector3(-12, 7, 6)
      k.bidik('checkin', 'keduanya', true); k.terapkan(c); const a = titik.clone().project(c)
      k.perbesar(2, 1, ((a.x + 1) / 2) * w, ((1 - a.y) / 2) * h); k.lompat(); k.terapkan(c)
      const b = titik.clone().project(c)
      expect(b.x).toBeCloseTo(a.x, 4); expect(b.y).toBeCloseTo(a.y, 4)
    }
  })
  it('HP miring: pusat pandangan digeser ke ruang di kanan kartu', () => {
    const k = buat(844, 390), c = new OrthographicCamera(); k.bidik('checkin', 'lantai2', true); k.terapkan(c)
    const p = new Vector3(k.kini[0]!, k.kini[1]!, k.kini[2]!).project(c)
    expect((p.x + 1) / 2).toBeCloseTo(0.5 + 0.47 / 2, 2); expect(p.y).toBeCloseTo(0, 2)
  })
  it('ubah ukuran menjaga perbesaran pengunjung', () => {
    const k = buat(); k.bidik('ringkasan', 'keduanya', true); k.perbesar(2, 1); k.lompat()
    const l = buat(1366, 768); l.bidik('ringkasan', 'keduanya', true)
    k.aturLayar(1366, 768); expect(k.kini[5]).toBeCloseTo(l.kini[5]! / 2)
  })
  it('alur terbaca dari kiri ke kanan, dan pembukaan berakhir di bidikan yang sama', () => {
    const k = buat(), c = new OrthographicCamera()
    k.bidik('ringkasan', 'keduanya', true); k.terapkan(c)
    const x = [-30, -20, 0, 14, 28, 40].map((v) => new Vector3(v, 7, 0).project(c).x)
    expect(x).toEqual([...x].sort((a, b) => a - b))
    const tujuan = [...k.tujuan]; k.buka(); expect(k.kini[5]).toBeGreaterThan(tujuan[5]!); tunggu(k); expect([...k.kini]).toEqual(tujuan)
  })
})
