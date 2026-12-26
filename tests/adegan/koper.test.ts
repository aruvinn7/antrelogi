import { InstancedMesh, MeshStandardMaterial, OrthographicCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { buatRekaman } from '../../src/mesin/rekaman'
import { acak } from '../../src/mesin/acak'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Coba, type Kendali } from '../../src/mesin/tipe'
import { buatKoper } from '../../src/adegan/bagian/koper'
import { perjalananRekaman, RUTE } from '../../src/adegan/bagian/apron'
import { DI_MESIN, PERGI, posisiKereta, posisiKoper, posisiTraktor, susunKoper, TAMPAK, TIADA, UKURAN, type PosisiKoper } from '../../src/adegan/gerak-koper'
import { denah } from '../../src/adegan/denah'
import type { Alat, Bingkai } from '../../src/adegan/tipe'

const KASUS: [string, Kendali, number, Coba?][] = [
  ['awal', KENDALI_AWAL, 16], ['perbaikan', KENDALI_PERBAIKAN, 1], ['ban 2x', KENDALI_AWAL, 16, { ban: 2 }],
  ['ramai', { ...KENDALI_AWAL, penumpangPersen: 140, loket: 8, jadwal: 'gelombang', jalur: 4, baki: 4 }, 2],
]
const baru = (): PosisiKoper => ({ x: 0, y: 0, z: 0, arah: 0, skala: 0 })
const Y2 = 7

/** Selisih proyeksi terbesar (SAT) dua kotak berputar di bidang lantai; > 0 = terpisah. */
function celah(a: PosisiKoper, b: PosisiKoper): number {
  let paling = -Infinity
  for (const s of [a.arah, a.arah + Math.PI / 2, b.arah, b.arah + Math.PI / 2]) {
    const ux = Math.cos(s), uz = -Math.sin(s)
    let jari = 0
    for (const k of [a, b]) jari += (Math.abs(Math.cos(k.arah) * ux - Math.sin(k.arah) * uz) * UKURAN.panjang + Math.abs(Math.sin(k.arah) * ux + Math.cos(k.arah) * uz) * UKURAN.lebar) / 2 * k.skala
    paling = Math.max(paling, Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz) - jari)
  }
  return paling
}

describe.each(KASUS)('koper: %s', (_, kendali, seed, coba) => {
  const r = buatRekaman(kendali, seed, coba), j = susunKoper(r), w = r.waktuKoper

  it('jumlah koper = hitungan dari waktuKoper pada 100 waktu acak', () => {
    const u = acak(seed), p = baru()
    for (let k = 0; k < 100; k++) {
      const t = u() * r.akhir
      let ada = 0, hitung = 0, mesin = 0, pindai = 0
      for (let i = 0; i < r.jumlah; i++) {
        const s = posisiKoper(j, i, t, Y2, p)
        if (s === TAMPAK || s === DI_MESIN) ada++
        if (s === DI_MESIN) mesin++
        if (w.serah[i]! <= t && !(w.kereta[i]! <= t)) hitung++
        if (w['pindai-koper'][i]! <= t && t < w.sortir[i]!) pindai++
      }
      expect(ada).toBe(hitung)
      expect(mesin).toBeLessThanOrEqual(2)
      if (mesin) expect(pindai + 1).toBeGreaterThan(0)
    }
  })

  it('tiba di X-ray, di ujung cabang, dan di kereta tepat waktu', () => {
    for (let q = 0; q < j.urut.length; q++) {
      const i = j.urut[q]!
      expect(j.sampaiMulut[q]!, `mulut ${i}`).toBeLessThanOrEqual(w['pindai-koper'][i]! + 0.01)
      if (w.kereta[i]! >= 0) expect(j.naikKereta[q]! + 2.5, `kereta ${i}`).toBeLessThanOrEqual(w.kereta[i]! + 0.01)
      expect(j.tempat[q]!).toBeLessThan(w.kereta[i]! >= 0 ? 40 : 120)
    }
  })

  it('tidak menumpuk', () => {
    const a = Array.from({ length: 600 }, baru), id: number[] = []
    let buruk = 0, contoh = ''
    for (let t = 0; t < r.akhir; t += 7.3) {
      let n = 0
      for (let i = 0; i < r.jumlah; i++) {
        const s = posisiKoper(j, i, t, Y2, a[n]!), q = j.nomor[i]!
        // Yang sedang diangkat tangan boleh melintas di atas yang lain
        const angkat = q >= 0 && ((t >= j.tibaUjung[q]! && t < j.tibaUjung[q]! + 2.5) || (t >= j.naikKereta[q]! && t < j.naikKereta[q]! + 2.5))
        if ((s === TAMPAK || s === PERGI) && !angkat) id[n++] = i
      }
      for (let x = 0; x < n; x++) for (let y = 0; y < x; y++) {
        const A = a[x]!, B = a[y]!
        if (Math.abs(A.y - B.y) >= UKURAN.tinggi * Math.min(A.skala, B.skala) - 0.001 || Math.abs(A.x - B.x) > 0.9 || Math.abs(A.z - B.z) > 0.9) continue
        if (celah(A, B) < -0.02) { buruk++; contoh ||= JSON.stringify([t, id[x], id[y], A, B]) }
      }
    }
    expect(buruk, contoh).toBe(0)
  }, 60_000)

  it('tidak melompat', () => {
    const p = baru(), l = baru(), dt = 0.25
    for (let i = 0; i < r.jumlah; i += 7) {
      if (j.nomor[i]! < 0) continue
      const akhir = Math.min(r.akhir, w.kereta[i]! >= 0 ? w.kereta[i]! + 30 : r.akhir)
      let lalu = posisiKoper(j, i, w.serah[i]! - dt, Y2, l) as number
      for (let t = w.serah[i]!; t < akhir; t += dt) {
        const s = posisiKoper(j, i, t, Y2, p) as number
        if ((s === TAMPAK || s === PERGI) && (lalu === TAMPAK || lalu === PERGI)) { const d = Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z); /* mengecil lalu muncul di zona-koper-tertinggal */ const kecil = Math.min(p.skala, l.skala) < 0.4 && w.kereta[i]! >= 0 === false; if (d > 1.1 && !kecil) throw new Error(`koper ${i} melompat ${d} pada ${t}`) }
        else if (s !== lalu && s !== DI_MESIN && lalu !== DI_MESIN && Math.max(s === TIADA ? 0 : p.skala, lalu === TIADA ? 0 : l.skala) > 0.7) throw new Error(`koper ${i} muncul mendadak pada ${t}`)
        lalu = s; Object.assign(l, p)
      }
    }
  }, 60_000)

  it('koper tertinggal pindah ke zonanya dan tetap di sana sampai akhir pagi', () => {
    const p = baru(), zona = denah.benda('zona-koper-tertinggal')
    for (const t of [9000, 12000, 21600]) {
      let n = 0
      for (let i = 0; i < r.jumlah; i++) if (posisiKoper(j, i, t, Y2, p) === TAMPAK && p.x > zona.x0 && p.x < zona.x1 && p.z > zona.z0 && p.z < zona.z1 && p.skala === 1) n++
      expect(n).toBe(j.tertinggalSejak.filter((s) => s <= t - 8.6).length)
    }
  })

  it('muatan ikut kereta keluar pintu timur sampai ke pesawat tanpa melompat', () => {
    const l = susunKoper(r); l.luar = perjalananRekaman(r).map((k) => ({ ...k, rute: RUTE[k.gate]! }))
    const p = baru(), a = baru(), ujung = Math.min(...RUTE.map((g) => g.titikSudut.at(-1)![0])); let sampai = 0
    for (let q = 0; q < l.urut.length; q += 5) {
      const i = l.urut[q]!, d = l.berangkat[q]!
      if (!(d >= 0)) continue
      let ada = false, jauh = 0
      for (let t = d; t < d + 200; t += 0.25) {
        const s = posisiKoper(l, i, t, Y2, p)
        if (s === PERGI && ada) { const u = Math.hypot(p.x - a.x, p.z - a.z); if (u > 1.6) throw new Error(`koper ${i} melompat ${u} pada ${t}`) }
        ada = s === PERGI; if (ada) { Object.assign(a, p); jauh = p.x }
      }
      if (jauh > ujung - 3.06 - 1.2) sampai++
    }
    expect(sampai).toBeGreaterThan(20)
  }, 60_000)

  it('kereta dan traktor tidak bersinggungan, berangkat paling lambat satu menit sesudah rekaman', () => {
    const a = Array.from({ length: 30 }, baru), id: string[] = []
    const penting = j.kereta.map((k) => k.berangkat).filter(Number.isFinite)
    for (const d of penting) for (let t = d - 12; t < d + 14; t += 0.1) {
      let n = 0
      for (let k = 0; k < j.kereta.length; k++) {
        if (posisiKereta(j, k, t, a[n]!)) id[n++] = `kereta ${k}`
        if (posisiTraktor(j, k, t, a[n]!)) id[n++] = `traktor ${k}`
      }
      for (let x = 0; x < n; x++) for (let y = 0; y < x; y++) {
        // Panjang kereta 2,4 dan traktor 3,0; batang sambungan boleh bertemu
        const px = ((id[x]![0] === 'k' ? 2.4 : 3) * a[x]!.skala + (id[y]![0] === 'k' ? 2.4 : 3) * a[y]!.skala) / 2, pz = (1.54 * (a[x]!.skala + a[y]!.skala)) / 2
        if (Math.abs(a[x]!.x - a[y]!.x) < px - 0.05 && Math.abs(a[x]!.z - a[y]!.z) < pz - 0.05) throw new Error(`${id[x]} menyentuh ${id[y]} pada ${t}: ${JSON.stringify([a[x], a[y]])}`)
      }
    }
    for (let q = 0; q < j.urut.length; q++) { const asli = w.kereta[j.urut[q]!]!; if (asli >= 0) { expect(j.berangkat[q]! - asli).toBeGreaterThanOrEqual(0); expect(j.berangkat[q]! - asli).toBeLessThan(60) } }
  })

  it('mundur memberi posisi yang sama', () => {
    const p = baru(), q = baru(), i = j.urut[200]!
    for (const d of [5, 40, 85, 150, 300]) {
      const t = w.serah[i]! + d, a = posisiKoper(j, i, t, Y2, p)
      posisiKoper(j, i, t + 500, Y2, q); posisiKoper(j, j.urut[10]!, t, Y2, q)
      if (a === TAMPAK) { expect(posisiKoper(j, i, t, Y2, q)).toBe(a); expect(q).toEqual(p) }
    }
  })
})

describe('bagian koper', () => {
  it('menggambar koper, kereta, dan tabung setinggi lantai 1', () => {
    const m = new MeshStandardMaterial()
    const b = buatKoper({ bahan: { ambil: () => m, buang() {} }, aset: { geometri: async () => null, buang() {} } } as unknown as Alat)
    const r = buatRekaman(KENDALI_AWAL, 16)
    b.rekaman!(r)
    const bingkai: Bingkai = { t: 6000, laju: 30, rekaman: r, angkat: 0, atap: 0, musim: 0, fajar: 0, angin: 0, yLantai2: 7, pos: 'koper', tampilan: 'keduanya', lihatL1: 1, lihatL2: 1, ppm: 42, lod: 1, kamera: new OrthographicCamera(), kurangiGerak: false }
    b.perbarui!(bingkai)
    expect((b.akar.getObjectByName('koper-bawah') as InstancedMesh).count).toBeGreaterThan(5)
    expect((b.akar.getObjectByName('kereta') as InstancedMesh).count).toBeGreaterThanOrEqual(5)
    const g = (b.akar.getObjectByName('tabung') as InstancedMesh).geometry
    g.computeBoundingBox()
    expect([g.boundingBox!.min.y, g.boundingBox!.max.y].map((v) => +v.toFixed(3))).toEqual([0, 6.1])
    let gambar = 0
    b.akar.traverse((o) => { if ('isMesh' in o && !o.parent!.name.startsWith('pemanas')) gambar++ })
    expect(gambar).toBeLessThanOrEqual(16)
    b.buang()
  })
})
