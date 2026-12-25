import { describe, expect, it } from 'vitest'
import { letakLalu, letakLayanan } from '../../src/adegan/bagian/kendaraan'
import { PETAK_PARKIR } from '../../src/adegan/bagian/jalan'
import { buatLalu, jarakLalu, LAMA_SEBERANG, LINTAS, SIKLUS, ZEBRA } from '../../src/adegan/bagian/maket-lintas'
import { BANGKU, dudukan, LEBAR_BANGKU, letakOrang, orangLuar, ULANG_ORANG, type Keadaan } from '../../src/adegan/bagian/maket-orang'
import { DURASI } from '../../src/adegan/bagian/orangPose'
import { denah } from '../../src/adegan/denah'
import { sisaSudut } from '../../src/adegan/gerak-lintasan'
import { KLIP } from '../../src/adegan/posisi'
import type { Letak } from '../../src/adegan/prosedural/jadwal-kendaraan'
import { DEPAN, TROTOAR } from '../../src/adegan/prosedural/terrain'

const semua = orangLuar(), baru = (): Keadaan => ({ x: 0, z: 0, arah: 0, klip: 0, fase: 0, langkah: 0 }), K = semua.map(baru)
const isi = (t: number) => semua.forEach((o, i) => letakOrang(o, i, t, K[i]!, DURASI))
const L: Letak = { x: 0, z: 0, arah: 0, larut: 0, diam: true }
/** Jarak titik ke badan mobil (4,8 x 1,9 m; bus 9,8 x 2,5 m). */
const keMobil = (x: number, z: number, jenis: number) => { const dx = x - L.x, dz = z - L.z, c = Math.cos(L.arah), s = Math.sin(L.arah), a = Math.abs(dx * c - dz * s), b = Math.abs(dx * s + dz * c); return Math.hypot(Math.max(0, a - (jenis === 4 ? 4.9 : 2.4)), Math.max(0, b - (jenis === 4 ? 1.25 : 0.95))) }

describe('orang di luar gedung', () => {
  it('tidak saling menembus', () => {
    const buruk = new Map<string, string>()
    for (let t = 0; t < ULANG_ORANG; t += 0.2) { isi(t); for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const d = Math.hypot(K[i]!.x - K[j]!.x, K[i]!.z - K[j]!.z); if (semua[i]!.y === semua[j]!.y && d < 0.5) buruk.set(`${semua[i]!.nama} ${semua[j]!.nama}`, `t ${t.toFixed(1)} ${d.toFixed(2)}`) } }
    expect([...buruk]).toEqual([])
  })
  it('tidak menembus pohon, bangku, atau mobil', () => {
    const lalu = buatLalu(), buruk = new Map<string, string>()
    for (let t = 0; t < ULANG_ORANG; t += 0.2) {
      isi(t)
      K.forEach((k, i) => {
        const o = semua[i]!, lapor = (apa: string) => buruk.set(`${o.nama} ${apa}`, `t ${t.toFixed(1)} (${k.x.toFixed(1)}, ${k.z.toFixed(1)})`)
        if (o.y > 1) return
        for (const p of denah.pohon) if (Math.hypot(p.x - k.x, p.z - k.z) < 0.6) lapor('pohon')
        const duduk = [KLIP.duduk, KLIP.dudukPonsel, KLIP.dudukTurun].includes(k.klip as never)
        if (!duduk) BANGKU.forEach((b, q) => { const z0 = b.balik ? b.z - 0.56 : b.z, z1 = b.balik ? b.z : b.z + 0.56; if (Math.hypot(Math.max(b.x - k.x, 0, k.x - b.x - LEBAR_BANGKU), Math.max(z0 - k.z, 0, k.z - z1)) < 0.15) lapor(`bangku ${q}`) })
        for (const l of lalu) { letakLalu(l, t, L); if (L.larut < 1 && keMobil(k.x, k.z, l.jenis) < 0.5) lapor('lalu lintas') }
        for (const j of [0, 1]) { letakLayanan(j, t, L); if (keMobil(k.x, k.z, 0) < 0.8) lapor('layanan') }
        PETAK_PARKIR.forEach((p, q) => { if ([3, 7, 11].includes(q)) return; L.x = p.x; L.z = p.z; L.arah = p.arah; if (keMobil(k.x, k.z, 0) < 0.12) lapor(`parkir ${q}`) })
      })
    }
    expect([...buruk]).toEqual([])
  })
  it('di jalan hanya lewat zebra, dan selebihnya di trotoar, pelataran, parkir, atau apron', () => {
    const buruk = new Set<string>(), parkir = denah.benda('parkir'), akses = denah.benda('akses-parkir'), apron = denah.benda('apron')
    const di = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, m = 0.05) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m
    for (let t = 0; t < ULANG_ORANG; t += 0.2) { isi(t); K.forEach((k, i) => {
      if (semua[i]!.y > 1) return
      if (k.z > DEPAN.z0 && k.z < DEPAN.z1 && k.x < 30) { if (Math.abs(k.x - ZEBRA.x) > ZEBRA.lebar / 2) buruk.add(`${semua[i]!.nama} jalan`); if (t % SIKLUS > LAMA_SEBERANG) buruk.add(`${semua[i]!.nama} terlambat ${t.toFixed(1)}`); return }
      if (![...TROTOAR, parkir, akses, apron].some((b) => di(b, k.x, k.z, 0.35))) buruk.add(`${semua[i]!.nama} ${k.x.toFixed(1)} ${k.z.toFixed(1)}`)
    }) }
    expect([...buruk].slice(0, 12)).toEqual([])
  })
  it('kaki tidak meluncur, gerak dan arahnya menerus', () => {
    const M = semua.map(baru), dt = 0.1
    let selip = 0, lompat = 0, balik = 0, contoh = ''
    for (let t = 0; t < ULANG_ORANG; t += dt) semua.forEach((o, i) => {
      if (!o.tabel) return
      const a = letakOrang(o, i, t, K[i]!, DURASI), b = letakOrang(o, i, t + dt, M[i]!, DURASI), d = Math.hypot(b.x - a.x, b.z - a.z)
      if (d > 0.17) { lompat++; contoh ||= `${o.nama} ${t.toFixed(1)}` }
      if (Math.abs(sisaSudut(b.arah - a.arah)) > 0.4) { balik++; contoh ||= `putar ${o.nama} ${t.toFixed(1)}` }
      if (a.klip === KLIP.jalan && b.klip === KLIP.jalan && a.langkah > 0.9 && d > 0.05) { const f = (((b.fase - a.fase) % 1) + 1) % 1; if (Math.abs(f * 1.4 - d) > 0.012 + d * 0.06) { selip++; contoh ||= `selip ${o.nama} ${t.toFixed(1)} ${f * 1.4} ${d}` } }
    })
    expect({ selip, lompat, balik, contoh }).toEqual({ selip: 0, lompat: 0, balik: 0, contoh: '' })
  })
})
describe('lalu lintas di zebra', () => {
  it('zebra kosong selama orang boleh menyeberang, dan tiap mobil tetap lewat', () => {
    const lalu = buatLalu()
    for (let t = 0; t < 120; t += 0.1) for (const l of lalu) { letakLalu(l, t, L); if (L.larut < 1 && t % SIKLUS < LAMA_SEBERANG && Math.abs(L.z - (DEPAN.z0 + DEPAN.z1) / 2) < 5.5) expect(Math.abs(L.x - ZEBRA.x) - (l.jenis === 4 ? 4.9 : 2.4), `t ${t.toFixed(1)} ${L.x}`).toBeGreaterThan(ZEBRA.lebar / 2 - 0.1) }
    for (const l of lalu) { let maks = 0, lama = -1; for (let t = 0; t < 120; t += 0.1) { const d = jarakLalu(l, l.mula + t); if (d >= 0) { expect(d).toBeGreaterThanOrEqual(lama - 1e-3); lama = d; maks = d } } expect(maks).toBeGreaterThan(LINTAS.panjang - 1.5) }
  })
})
it('bangku tidak menghalangi zebra dan semuanya di trotoar', () => {
  for (const b of BANGKU) { expect(b.x + LEBAR_BANGKU + 0.8 < ZEBRA.x - 1.5 || b.x > ZEBRA.x + 1.5 || b.z < 30).toBe(true); const d = dudukan(b, 0); expect(TROTOAR.some((t) => d.x > t.x0 && d.x < t.x1 && d.z > t.z0 && d.z < t.z1)).toBe(true) }
})
