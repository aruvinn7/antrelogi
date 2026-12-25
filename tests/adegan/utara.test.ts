import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { buatAir } from '../../src/adegan/bagian/utara'
import { buatBayangUtara, LEBAR, TINGGI } from '../../src/adegan/bagian/utara-bayang'
import { BANGKU_UTARA, buatBendaUtara, buatMukaUtara } from '../../src/adegan/bagian/utara-benda'
import { letakOrangUtara, orangUtara } from '../../src/adegan/bagian/utara-orang'
import type { Keadaan } from '../../src/adegan/bagian/maket-orang'
import { DURASI } from '../../src/adegan/bagian/orangPose'
import { denah } from '../../src/adegan/denah'
import { diKolam, JADWAL, JARAK_KERETA, jarakUtara, KERETA, letakKereta, PERON, PINTU_KERETA, POHON_UTARA, REL, SETAPAK, TAPAK_UTARA, X_LENYAP } from '../../src/adegan/prosedural/rencana-utara'
import { sidik } from '../../src/adegan/prosedural/penyusun'
import { JENIS, POHON, semak, tanamanUtara } from '../../src/adegan/prosedural/taman'
import { ALAS, jarakBangunan, PELATARAN, tinggiTanah, Y_TANAH } from '../../src/adegan/prosedural/terrain'

const kotakTabrak = (a: { x0: number; x1: number; z0: number; z1: number }, b: typeof a) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0

describe('rencana utara', () => {
  it('di dalam maket, tidak menabrak denah (menara, tiang jalan layang, pelataran, pagar)', () => {
    const l = denah.benda('jalan-layang')
    for (const b of TAPAK_UTARA) {
      expect(b.x0).toBeGreaterThanOrEqual(ALAS.x0); expect(b.z0).toBeGreaterThanOrEqual(ALAS.z0); expect(b.x1).toBeLessThan(denah.benda('apron').x0)
      expect(kotakTabrak(b, denah.benda('menara'))).toBe(false); expect(kotakTabrak(b, PELATARAN.belakang)).toBe(false)
      for (let z = l.z0 + 4.4; z < l.z1; z += 12.8) expect(kotakTabrak(b, { x0: (l.x0 + l.x1) / 2 - 1.5, x1: (l.x0 + l.x1) / 2 + 1.5, z0: z - 1.2, z1: z + 1.2 }), `tiang ${z}`).toBe(false)
    }
  })
  it('pohon utara sama dengan denah, jenisnya menurut rencana, dan tidak berdiri di atas apa pun', () => {
    const u = denah.pohon.filter((p) => p.z < -14); expect(u.map((p) => [p.x, p.z, p.r])).toEqual(POHON_UTARA.map((p) => p.slice(0, 3)))
    expect(POHON.filter((p) => p.z < -14).map((p) => p.jenis)).toEqual(POHON_UTARA.map((p) => p[3])); expect(JENIS.length).toBe(5)
    for (const [x, z] of POHON_UTARA) expect(jarakBangunan(x, z), `${x} ${z}`).toBeGreaterThan(0.45)
    for (const [i, a] of POHON_UTARA.entries()) for (const b of POHON_UTARA.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `${a} ${b}`).toBeGreaterThan(1.9)
  })
  it('tanah rata di bawah semua bangunan, kolam, dan setapak', () => {
    for (let x = -55.5; x < 42; x += 0.8) for (let z = -59.5; z < -18; z += 0.8) if (jarakUtara(x, z) < 1) expect(tinggiTanah(x, z)).toBe(Y_TANAH)
    expect(jarakUtara(0, -36)).toBe(0); expect(diKolam(0, -36)).toBe(true); expect(diKolam(0, -30)).toBe(false)
    for (const s of SETAPAK) for (const [x, z] of s.p) expect(diKolam(x, z)).toBe(false)
    for (const p of semak()) expect(jarakUtara(p.x, p.z)).toBeGreaterThan(p.r)
    for (const p of tanamanUtara().bunga) expect(diKolam(p.x, p.z)).toBe(false)
  })
})
describe('kereta', () => {
  it('berhenti dengan pintu terbuka pada saat nol, menerus, dan seluruhnya di terowongan saat pergi', () => {
    expect(letakKereta(0)).toEqual({ mundur: 0, pintu: 1, bergerak: false })
    let lalu = letakKereta(0), pernah = false
    for (let t = 0; t <= JADWAL.ulang * 2; t += 0.05) {
      const k = letakKereta(t); expect(Math.abs(k.mundur - lalu.mundur)).toBeLessThan(0.55); expect(Math.abs(k.pintu - lalu.pintu)).toBeLessThan(0.06)
      if (k.mundur > 0) expect(k.pintu).toBe(0)
      if (k.mundur === JARAK_KERETA) pernah = true
      lalu = k
    }
    expect(pernah).toBe(true); expect(KERETA.x1 - JARAK_KERETA).toBeLessThan(X_LENYAP); expect(letakKereta(-5).mundur).toBe(letakKereta(JADWAL.ulang - 5).mundur)
    for (const x of PINTU_KERETA) { expect(x).toBeGreaterThan(PERON.x0 + 1); expect(x).toBeLessThan(PERON.x1 - 1) }
    expect(REL.z + KERETA.lebar / 2).toBeLessThan(REL.z + REL.setengah); expect(REL.z - KERETA.lebar / 2).toBeGreaterThan(PERON.z1)
  })
})
describe('orang utara', () => {
  const semua = orangUtara(), K: Keadaan[] = semua.map(() => ({ x: 0, z: 0, arah: 0, klip: 0, fase: 0, langkah: 0 }))
  it('tidak saling menembus, tidak di kolam atau pohon, dan hanya masuk kereta saat pintunya terbuka', () => {
    const buruk = new Map<string, string>()
    for (let t = 0; t < 330; t += 0.2) {
      const ada = semua.map((o, i) => letakOrangUtara(o, i, t, K[i]!, DURASI)), k = letakKereta(t)
      for (let i = 0; i < semua.length; i++) {
        if (!ada[i]) continue; const a = K[i]!, n = semua[i]!.nama
        for (let j = i + 1; j < semua.length; j++) if (ada[j] && Math.hypot(a.x - K[j]!.x, a.z - K[j]!.z) < 0.5) buruk.set(`${n} ${semua[j]!.nama}`, t.toFixed(1))
        if (diKolam(a.x, a.z)) buruk.set(`${n} kolam`, t.toFixed(1)); for (const p of denah.pohon) if (Math.hypot(p.x - a.x, p.z - a.z) < 0.6) buruk.set(`${n} pohon`, t.toFixed(1))
        if (!semua[i]!.tetap) for (const [q, b] of BANGKU_UTARA.entries()) if (Math.abs(a.x - b.x) < 1 && Math.abs(a.z - b.z) < 0.4) buruk.set(`${n} bangku ${q}`, t.toFixed(1))
        if (semua[i]!.sekali && a.z > PERON.z1 - 0.2 && (k.mundur > 0 || k.pintu < 0.9)) buruk.set(`${n} pintu`, t.toFixed(1))
      }
    }
    expect([...buruk]).toEqual([])
  })
  it('gerak menerus selama terlihat', () => {
    semua.forEach((o, i) => { let x = NaN, z = NaN; for (let t = 0; t < 110; t += 0.1) { if (!letakOrangUtara(o, i, t, K[i]!, DURASI)) { x = NaN; continue } if (!Number.isNaN(x)) expect(Math.hypot(K[i]!.x - x, K[i]!.z - z), `${o.nama} ${t}`).toBeLessThan(0.17); x = K[i]!.x; z = K[i]!.z } })
  })
})
it('geometri: tetap, tanpa angka rusak, jenis permukaan seragam per segitiga, dan di bawah anggaran', () => {
  const b = buatBendaUtara(true), m = buatMukaUtara(), a = buatAir(), s = buatBayangUtara(), n = (g: BufferGeometry) => g.index!.count / 3
  for (const g of [b, m, a, s.bentuk]) expect(Array.from(g.attributes.position!.array).every(Number.isFinite), g.name).toBe(true)
  for (const g of [b, m]) { const d = g.attributes.aData!, i = g.index!; for (let t = 0; t < i.count; t += 3) { const j = d.getY(i.getX(t)); if (!Number.isInteger(j) || d.getY(i.getX(t + 1)) !== j || d.getY(i.getX(t + 2)) !== j) throw new Error(`${g.name} ${t}`) } }
  expect(sidik(b)).toBe(sidik(buatBendaUtara(true))); expect(s.piksel.getAttribute('piksel').count).toBe(LEBAR * TINGGI)
  const p = b.attributes.position!; for (let i = 0; i < p.count; i++) if (p.getX(i) < ALAS.x0 - 0.02 || p.getZ(i) < ALAS.z0 - 0.35) throw new Error(`keluar maket ${p.getX(i)} ${p.getZ(i)}`)
  const jumlah = n(b) + n(m) + n(a) + n(s.bentuk); expect(jumlah, `benda ${n(b)} muka ${n(m)} air ${n(a)} bayang ${n(s.bentuk)}`).toBeLessThan(36000); expect(n(buatBendaUtara(false))).toBeLessThan(n(b) * 0.8)
})
