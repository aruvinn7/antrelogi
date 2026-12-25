import { expect, it } from 'vitest'
import { buatGarbarata, garisGarbarata, GERBONG, jarakKereta, JADWAL_GATE, letakPesawat, mundurPemuat, perjalananRekaman, RUTE, RUTE_PULANG, SETENGAH_BADAN, titikKereta, type Perjalanan } from '../../src/adegan/bagian/apron'
import { denah, type Titik } from '../../src/adegan/denah'
import { JARAK_TUNGGU, jadwalKoper } from '../../src/adegan/gerak-koper'
import { LAMPU_SOROT } from '../../src/adegan/prosedural/rencana-jalan'
import { BAWAAN } from '../../src/mesin/data'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'

const L = { geser: 0, larut: 0 }
it('pesawat ada di gate saat orang naik dan pergi sesudah jam terbang', () => {
  expect(JADWAL_GATE.flat().sort((a, b) => a - b)).toEqual(BAWAAN.terbang.map((m) => m * 60))
  JADWAL_GATE.forEach((d, g) => d.forEach((jam) => {
    for (const s of [1500, 600, 0]) { letakPesawat(g, jam - s, L); expect(L, `gate ${g} jam ${jam} -${s}`).toEqual({ geser: 0, larut: 0 }) }
    letakPesawat(g, jam + 300, L); expect(L.larut).toBe(1)
  }))
})
it('garbarata tidak menembus pesawat', () => {
  const p = buatGarbarata().tetap.attributes.position!, { hidung, z, panjang } = denah.pesawat
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), pz = p.getZ(i); for (const c of z) if (x > hidung && x < hidung + panjang && Math.abs(pz - c) < SETENGAH_BADAN) throw new Error(`${x} ${pz}`) }
})
it('garbarata landai, paling curam 1:11,5', () => {
  for (const g of [0, 1]) { const t = garisGarbarata(g); for (let i = 1; i < t.length; i++) { const a = t[i - 1]!, b = t[i]!; expect(Math.abs(b.y - a.y) / Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1 / 11.5) } }
})
const SEMUA: { nama: string; p: Perjalanan[]; pintu: number[] }[] = [1, 2, 16].flatMap((seed) => [KENDALI_AWAL, KENDALI_PERBAIKAN].map((kendali) => [seed, kendali] as const)).map(([seed, kendali]) => { const r = buatRekaman(kendali, seed); return { nama: `seed ${seed} ${kendali.jadwal}`, p: perjalananRekaman(r), pintu: jadwalKoper(r).kereta.filter((k) => Number.isFinite(k.berangkat)).map((k) => k.berangkat) } })
it('semua kereta yang keluar lewat pintu timur diteruskan, dan tempat bongkar kosong saat pesawat bergerak', () => {
  for (const { nama, p, pintu } of SEMUA) {
    expect(p.length, nama).toBe(pintu.length)
    for (const k of p) {
      expect(pintu.some((d) => k.keluar - d > 0 && k.keluar - d < 20), nama).toBe(true); expect(k.pulang).toBeGreaterThanOrEqual(k.tiba + 30)
      const habis = k.pulang + RUTE_PULANG[k.gate]!.panjang / 2.5
      for (const d of JADWAL_GATE[k.gate]!) expect(habis <= d || k.tiba >= d + 600, `${nama} ${k.tiba}-${habis} terbang ${d}`).toBe(true)
    }
  }
})
/** Uji sumbu pemisah dua persegi panjang berputar; setengah ukuran traktor 1,5 x 0,77 dan kereta 1,2 x 0,77. */
function bersentuhan(a: Titik & { h: number }, b: Titik & { h: number }): boolean {
  for (const s of [a.arah, a.arah + Math.PI / 2, b.arah, b.arah + Math.PI / 2]) {
    const ux = Math.cos(s), uz = -Math.sin(s)
    let jari = 0
    for (const k of [a, b]) jari += Math.abs(Math.cos(k.arah) * ux - Math.sin(k.arah) * uz) * k.h + Math.abs(Math.sin(k.arah) * ux + Math.cos(k.arah) * uz) * 0.77
    if (Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz) >= jari) return false
  }
  return true
}
it('rangkaian kereta tidak bertabrakan dan tidak melompat', () => {
  for (const { nama, p } of SEMUA) {
    const lalu = new Map<string, Titik>()
    for (let t = 0; t < 21600; t += 0.5) {
      const ada = p.filter((k) => !Number.isNaN(jarakKereta(k, t))); if (ada.length > 6) throw new Error(`${nama} t ${t}: ${ada.length}`)
      const letak = ada.map((k) => Array.from({ length: GERBONG + 1 }, (_, i) => { const q = { x: 0, z: 0, arah: 0, h: i ? 1.2 : 1.5 }, l = titikKereta(k, jarakKereta(k, t), i, q); return l < 1 ? [{ ...q, id: `${k.keluar} ${i}` }] : [] }).flat())
      for (let i = 0; i < ada.length; i++) for (let j = i + 1; j < ada.length; j++) for (const a of letak[i]!) for (const b of letak[j]!) if (bersentuhan(a, b)) throw new Error(`${nama} t ${t}: ${JSON.stringify([a, b])}`)
      for (const q of letak.flat()) { const l = lalu.get(q.id); if (l && Math.hypot(l.x - q.x, l.z - q.z) > 1.4) throw new Error(`${nama} t ${t}: ${q.id} melompat`); lalu.set(q.id, q) }
    }
  }
})
it('yang menunggu berhenti di titik tunggu, bukan di belakang pesawat yang bergerak', () => {
  for (const { p } of SEMUA) for (const k of p) { expect(k.tiba - k.lanjut).toBeCloseTo(JARAK_TUNGGU / 2.5, 5); expect(k.lanjut).toBeGreaterThanOrEqual(k.keluar) }
})
it('rute kereta bebas dari pesawat, tiang garbarata, dan lampu sorot', () => {
  const { hidung, z } = denah.pesawat, p: Titik = { x: 0, z: 0, arah: 0 }
  for (const r of [...RUTE, ...RUTE_PULANG]) for (let s = 0; s <= r.panjang; s += 0.5) {
    r.titik(s, p)
    for (const l of LAMPU_SOROT) expect(Math.hypot(l.x - p.x, l.z - p.z)).toBeGreaterThan(1.8)
    for (const g of [0, 1]) { const c = garisGarbarata(g)[2]!; expect(Math.hypot(c.x - p.x, c.z - p.z)).toBeGreaterThan(1.8) }
    for (const c of z) expect(p.x > hidung - 1 && Math.abs(p.z - c) < 9, `${p.x} ${p.z}`).toBe(false)
  }
})
it('ban pemuat mundur selama pesawat bergerak', () => {
  JADWAL_GATE.forEach((d, g) => d.forEach((jam) => { for (let t = jam; t <= jam + 600; t += 5) { letakPesawat(g, t, L); if (L.geser > 0) expect(mundurPemuat(g, t)).toBe(1) } expect(mundurPemuat(g, jam - 60)).toBe(0) }))
})
