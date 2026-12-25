import { describe, expect, it } from 'vitest'
import { denah } from '../../src/adegan/denah'
import { cariRencana, letakForklift, TEMPAT, type LetakForklift, alurKarusel, HALANG, isiOrangTiba, isiPetugasTiba, jarakHalang, LANGSUNG, KARUSEL, KELILING_KARUSEL, MAKS_ID_TIBA, N, ORANG_TIBA, PINTU_BUS, PUTARAN, rencana, tiapKereta, tiapKoperTiba, type KoperTiba } from '../../src/adegan/gerak-tiba'
import { buatPosisi } from '../../src/adegan/posisi'

const DT = 0.2
describe('bagasi datang', () => {
  it('tiap koper diambil satu orang, dan orangnya sudah menunggu', () => {
    const r = rencana()
    expect(r.length).toBe(N)
    for (const q of r) { expect(q.sampai).toBeLessThan(q.ambil - 5); expect(q.pergi).toBeGreaterThan(q.ambil + 1.5); expect(q.hilang - q.muncul).toBeLessThanOrEqual(PUTARAN) }
  })
  it('orang tidak bersentuhan dengan orang lain, benda, atau petugas, dan tidak melompat', () => {
    const o = buatPosisi(), p = buatPosisi(), lalu = new Map<number, [number, number]>()
    // batas lompat mengikuti laju berjalan terbesar di docs/gerak-orang.md (dulu semua orang 0,85 m/s)
    let paling = 0, dekat = Infinity
    const DIAM = ORANG_TIBA + 128 + 2 * LANGSUNG // yang duduk dan menunggu sendiri termasuk HALANG
    for (let t = 5000; t < 5000 + 2 * PUTARAN; t += DT) {
      const n = isiOrangTiba(t, o, 0), m = isiPetugasTiba(t, p, 0), kini = new Map<number, [number, number]>()
      paling = Math.max(paling, n)
      for (let i = 0; i < n; i++) {
        const x = o.x[i]!, z = o.z[i]!, id = o.orang[i]!
        if (kini.has(id) || id - ORANG_TIBA >= MAKS_ID_TIBA || o.lantai[i] !== 1) throw new Error(`nomor atau lantai salah: ${t} ${id}`)
        if (z < 14 && id < DIAM && jarakHalang(x, z) <= 0.24) throw new Error(`terlalu dekat benda: ${t} ${x} ${z}`)
        for (let j = 0; j < i; j++) dekat = Math.min(dekat, Math.hypot(x - o.x[j]!, z - o.z[j]!))
        for (let j = 0; j < m; j++) if (Math.hypot(x - p.x[j]!, z - p.z[j]!) <= 0.6) throw new Error(`terlalu dekat petugas: ${t} ${id}`)
        const l = lalu.get(id)
        if (l) { if (Math.hypot(x - l[0], z - l[1]) >= 1.4 * DT) throw new Error(`orang ${id} melompat pada ${t}`) } else if (t > 5000 && o.larut[i]! > 0.35) throw new Error(`orang ${id} muncul mendadak ${o.larut[i]}`)
        kini.set(id, [x, z])
      }
      for (const id of lalu.keys()) if (!kini.has(id)) { const q = lalu.get(id)!; expect(q[1] > PINTU_BUS.zKulit || q[0] < denah.benda('jalan-layang').x1 - 4, `menghilang di ${q}, bukan di dalam bus atau di kolong`).toBe(true) }
      lalu.clear(); for (const [a, b] of kini) lalu.set(a, b)
    }
    expect(dekat).toBeGreaterThan(0.5)
    expect(paling).toBeGreaterThan(18); expect(paling).toBeLessThanOrEqual(90)
  })
  it('koper tidak melompat, tidak bertumpuk, dan berpindah tepat ke tangan pemiliknya', () => {
    const o = buatPosisi(), lalu = new Map<number, KoperTiba>()
    let maks = 0, buruk = ''
    for (let t = 9000; t < 9000 + PUTARAN; t += DT) {
      const kini = new Map<number, KoperTiba>()
      tiapKoperTiba(t, (id, k) => kini.set(id, { ...k }))
      maks = Math.max(maks, kini.size)
      const d = [...kini.entries()]
      for (const [id, k] of d) {
        const l = lalu.get(id)
        if (l) { const j = Math.hypot(k.x - l.x, k.y - l.y, k.z - l.z); if (j > 0.62) throw new Error(`koper ${id} melompat ${j} pada ${t}`) } else if (t > 9000 && k.larut < 0.7) throw new Error(`koper ${id} muncul mendadak`)
      }
      for (const [id, l] of lalu) if (!kini.has(id) && l.larut < 0.7) {
        const n = isiOrangTiba(t, o, 0); let ada = false
        for (let i = 0; i < n; i++) if (o.orang[i] === id && o.bawaKoper[i] === 1) ada = Math.hypot(o.x[i]! - l.x, o.z[i]! - l.z) < 0.7
        if (!ada) throw new Error(`koper ${id} hilang tanpa pemilik`)
      }
      // yang rebah di ban dan karusel, bukan yang sedang dipegang
      const ban = d.filter(([, k]) => k.rebah === 1 && k.skala > 0.85 && !(k.z < -10.05 && k.x > 27))
      for (let i = 0; i < ban.length; i++) for (let j = 0; j < i; j++) { const a = ban[i]![1], b = ban[j]![1], s = Math.hypot(a.x - b.x, a.z - b.z); if (s < 0.72 && Math.abs(a.y - b.y) < 0.28) buruk ||= `${t} ${s} ${JSON.stringify([a, b])}` }
      lalu.clear(); for (const [a, b] of kini) lalu.set(a, b)
    }
    expect(buruk).toBe(''); expect(maks).toBeLessThanOrEqual(160)
  })
  it('kereta datang tidak saling menyentuh dan bebas dari kolom, kaki ban, dan zona koper', () => {
    const Z = denah.benda('zona-koper-tertinggal'), kolom = [20, 28, 36].flatMap((x) => [-8, 2].map((z) => [x, z] as const)), lalu = new Map<string, [number, number]>()
    for (let t = 9000; t < 9000 + PUTARAN; t += DT) {
      const d: { x: number; z: number; arah: number }[] = []
      tiapKereta(t, (_, l) => d.push({ ...l }))
      for (let i = 0; i < d.length; i++) {
        const a = d[i]!
        for (let j = 0; j < i; j++) expect(Math.hypot(a.x - d[j]!.x, a.z - d[j]!.z), `t ${t}`).toBeGreaterThan(1.7)
        for (const [x, z] of [...kolom, [40, -6.65] as const]) { const dx = x - a.x, dz = z - a.z, u = dx * Math.cos(a.arah) - dz * Math.sin(a.arah), w = dx * Math.sin(a.arah) + dz * Math.cos(a.arah); expect(Math.abs(u) > 1.75 || Math.abs(w) > 0.95, `kolom ${x} ${z} t ${t}`).toBe(true) }
        if (a.x < Z.x1) expect(a.z).toBeLessThan(Z.z0 - 0.75)
      }
    }
    expect(lalu.size).toBe(0)
  })
  it('rencana yang disalin sama dengan hasil pencarian', () => { expect(cariRencana()).toEqual([...TEMPAT]) })
  it('forklift dan paletnya bergerak halus, bebas dari kereta datang, kolom, zona koper, dan petugas', () => {
    const Z = denah.benda('zona-koper-tertinggal'), f = (): LetakForklift => ({ x: 0, z: 0, arah: 0, garpu: 0, palet: { x: 0, z: 0, arah: 0, y: 0 } }), a = f(), b = f(), p = buatPosisi()
    const kolom = [4, 12, 20, 28, 36].flatMap((x) => [-8, 2].map((z) => [x, z] as const))
    const w = (o: { x: number; z: number; arah: number }, x: number, z: number) => { const dx = x - o.x, dz = z - o.z; return [Math.abs(dx * Math.cos(o.arah) - dz * Math.sin(o.arah)), Math.abs(dx * Math.sin(o.arah) + dz * Math.cos(o.arah))] as const }
    letakForklift(0, a)
    for (let t = 0; t < 2 * PUTARAN; t += 0.1) {
      letakForklift(t, b)
      expect(Math.hypot(a.x - b.x, a.z - b.z), `t ${t}`).toBeLessThan(0.14); expect(Math.hypot(a.palet.x - b.palet.x, a.palet.z - b.palet.z), `palet t ${t}`).toBeLessThan(0.25); expect(Math.abs(Math.sin((a.arah - b.arah) / 2)), `arah t ${t}`).toBeLessThan(0.06)
      for (const [x, z] of kolom) { const [u, v] = w(b, x, z); expect(u > 1.3 || v > 0.85, `kolom ${x} ${z} t ${t}`).toBe(true) }
      tiapKereta(t, (_, l) => expect(Math.hypot(l.x - b.x, l.z - b.z), `kereta t ${t}`).toBeGreaterThan(2.6))
      const m = isiPetugasTiba(t, p, 0); for (let i = 0; i < m; i++) expect(Math.hypot(p.x[i]! - b.x, p.z[i]! - b.z)).toBeGreaterThan(1.6)
      if (b.x < Z.x1 + 0.6) expect(b.z).toBeLessThan(Z.z0 - 0.7)
      Object.assign(a, b, { palet: { ...b.palet } })
    }
  })
  it('alur karusel bersambung', () => {
    const a = { x: 0, z: 0, arah: 0 }, b = { ...a }
    for (let d = 0; d < KELILING_KARUSEL; d += 0.1) { alurKarusel(0, d, 0, a); alurKarusel(0, d + 0.1, 0, b); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.101); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.09) }
    expect(KARUSEL.length).toBe(2); expect(HALANG.length).toBeGreaterThan(20)
  })
})
