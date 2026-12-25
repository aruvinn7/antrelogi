import { expect, it } from 'vitest'
import { buatPendorong, buatPintuPerut, buatGarbarata, garisGarbarata, GERBONG, jarakKereta, mundurPemuat, perjalananRekaman, RUTE, RUTE_PULANG, SETENGAH_BADAN, titikKereta, type Perjalanan } from '../../src/adegan/bagian/apron'
import { beriPengemudi, buatPengemudi } from '../../src/adegan/prosedural/pengemudi'
import { BufferAttribute, BufferGeometry } from 'three'
import { denah, type Titik } from '../../src/adegan/denah'
import { JARAK_TUNGGU, jadwalKoper } from '../../src/adegan/gerak-koper'
import { JADWAL_GATE, LAMA_BERANGKAT, LAMA_DATANG, LAMA_PULANG_TRAKTOR, BATANG, letakPendorong, letakPesawat, SIAP_LAGI, type LetakPesawat, type LetakTraktor } from '../../src/adegan/prosedural/gerak-apron'
import { orangLuar, letakOrang } from '../../src/adegan/bagian/maket-orang'
import { KELILING } from '../../src/adegan/bagian/kendaraan'
import { KANTONG_ANGIN } from '../../src/adegan/bagian/maket-benda'
import { LAMPU_SOROT } from '../../src/adegan/prosedural/rencana-jalan'
import { BAWAAN } from '../../src/mesin/data'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'

const L: LetakPesawat = { x: 0, z: 0, arah: 0, parkir: true, ada: true }, M: LetakPesawat = { ...L }, D: LetakTraktor = { x: 0, z: 0, arah: 0, laju: 0 }
it('pesawat ada di gate saat orang naik dan pergi sesudah jam terbang', () => {
  expect(JADWAL_GATE.flat().sort((a, b) => a - b)).toEqual(BAWAAN.terbang.map((m) => m * 60))
  JADWAL_GATE.forEach((d, g) => d.forEach((jam) => {
    for (const s of [1500, 600, 0]) { if (s && d.some((q) => jam - s < q + SIAP_LAGI && q < jam)) continue; letakPesawat(g, jam - s, L); expect(L, `gate ${g} jam ${jam} -${s}`).toEqual({ x: denah.pesawat.hidung, z: denah.pesawat.z[g], arah: 0, parkir: true, ada: true }) }
    letakPesawat(g, jam + 300, L); expect(L.ada).toBe(false)
  }))
})
type T2 = readonly [number, number]
/** Bentuk pesawat dari atas, dalam potongan cembung (hidung di titik nol, ekor ke +x). `rendah` = yang setinggi kendaraan: mesin dan roda. */
const cermin = (p: readonly T2[]): T2[][] => [p.map(([x, z]) => [x, z] as const), p.map(([x, z]) => [x, -z] as const)]
const RENDAH: readonly (readonly T2[])[] = [...cermin([[11, 4.6], [17, 4.6], [17, 7], [11, 7]]), ...cermin([[16.6, 2.6], [18.3, 2.6], [18.3, 4.4], [16.6, 4.4]])]
const PESAWAT: readonly (readonly T2[])[] = [...RENDAH, [[0, -0.4], [3, -1.7], [5, -1.97], [30, -1.97], [37.6, -0.4], [37.6, 0.4], [30, 1.97], [5, 1.97], [3, 1.7], [0, 0.4]], ...cermin([[11.6, 1.8], [20.4, 17.9], [22.8, 17.9], [20.5, 1.8]]), ...cermin([[31.5, 0.3], [35.6, 6.7], [37.6, 6.7], [36.8, 0.3]])]
const dunia = (p: readonly (readonly T2[])[], q: { x: number; z: number; arah: number }) => { const c = Math.cos(q.arah), s = Math.sin(q.arah); return p.map((k) => k.map(([x, z]) => [q.x + c * x + s * z, q.z - s * x + c * z] as const)) }
const kotak = (x0: number, x1: number, z0: number, z1: number): T2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
function kena(a: readonly T2[], b: readonly T2[]): boolean {
  for (const p of [a, b]) for (let i = 0; i < p.length; i++) {
    const [x0, z0] = p[i]!, [x1, z1] = p[(i + 1) % p.length]!, nx = z1 - z0, nz = x0 - x1, u = (q: readonly T2[]) => q.map(([x, z]) => x * nx + z * nz), A = u(a), B = u(b)
    if (Math.max(...A) <= Math.min(...B) || Math.max(...B) <= Math.min(...A)) return false
  }
  return true
}
const bentrok = (a: readonly (readonly T2[])[], b: readonly (readonly T2[])[]) => a.some((p) => b.some((q) => kena(p, q)))
const BADAN_PENDORONG = [kotak(-1.95, 1.95, -1.05, 1.05)]
/** Detik-detik ketika ada yang bergerak di salah satu gate. */
const SIBUK = JADWAL_GATE.flatMap((d, g) => d.flatMap((jam) => { const h: number[] = []; for (let t = jam; t < jam + LAMA_PULANG_TRAKTOR + 5; t += 0.5) h.push(t); if (jam !== d.at(-1)) for (let t = jam + SIAP_LAGI - LAMA_DATANG[g]! - 2; t < jam + SIAP_LAGI + 20; t += 0.5) h.push(t); return h }))
const TETAP: (readonly T2[])[] = [
  // kepala garbarata, menara, dan yang berdiri di apron lebih tinggi daripada mesin
  ...denah.pesawat.z.map((z) => kotak(51.85, 56.1, z + SETENGAH_BADAN, z + 8.6)), ...[denah.benda('menara')].map((b) => kotak(b.x0, b.x1, b.z0, b.z1)), ...LAMPU_SOROT.map((l) => kotak(l.x - 1.2, l.x + 1.2, l.z - 1.2, l.z + 1.2)),
  kotak(KANTONG_ANGIN.x - 0.5, KANTONG_ANGIN.x + 3.2, KANTONG_ANGIN.z - 1.5, KANTONG_ANGIN.z + 1.5), kotak(59.4, 61.6, 24.4, 32.7),
  kotak(Math.min(...KELILING.titikSudut.map((p) => p[0])) - 1.2, Math.max(...KELILING.titikSudut.map((p) => p[0])) + 1.2, 33.5, 55), ...[0, 1].flatMap((g) => garisGarbarata(g).slice(1).map((b, i) => { const a = garisGarbarata(g)[i]!; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), nx = (-dz / l) * 1.5, nz = (dx / l) * 1.5; return [[a.x + nx, a.z + nz], [b.x + nx, b.z + nz], [b.x - nx, b.z - nz], [a.x - nx, a.z - nz]] as const })),
]
it('pesawat berangkat dan datang tanpa menembus garbarata, pesawat lain, menara, lampu, atau benda di apron', () => {
  for (const t of SIBUK) {
    letakPesawat(0, t, L); letakPesawat(1, t, M)
    const a = dunia(PESAWAT, L), b = dunia(PESAWAT, M)
    if (L.ada && M.ada && bentrok(a, b)) throw new Error(`t ${t}: kedua pesawat bersentuhan`)
    for (const [q, p, g] of [[L, a, 0], [M, b, 1]] as const) if (q.ada && !q.parkir) TETAP.forEach((k, i) => { if (bentrok(p, [k])) throw new Error(`t ${t} gate ${g} jam ${JADWAL_GATE[g]!.findLast((j) => j <= t)}: menembus benda ${i}, hidung ${q.x} ${q.z} arah ${q.arah}`) })
  }
})
it('pesawat bergerak mulus, searah badannya, dan hanya hilang di luar tepi maket', () => {
  const dt = 0.1, Z = denah.benda('apron').z1
  JADWAL_GATE.forEach((d, g) => d.forEach((jam, n) => {
    const rentang: [number, number][] = [[jam, jam + LAMA_BERANGKAT[g]! + 2]]
    if (n < d.length - 1) rentang.push([jam + SIAP_LAGI - LAMA_DATANG[g]! - 2, jam + SIAP_LAGI + 1])
    for (const [a, b] of rentang) {
      let lalu: LetakPesawat | null = null, belok = 0
      for (let t = a; t < b; t += dt) {
        letakPesawat(g, t, L)
        const semua = dunia(PESAWAT, L).flat()
        if (lalu && lalu.ada !== L.ada) { const luar = L.ada ? semua : dunia(PESAWAT, lalu).flat(); expect(Math.min(...luar.map(([, z]) => Math.abs(z))), `gate ${g} ${t}`).toBeGreaterThanOrEqual(Z + 3) }
        if (lalu?.ada && L.ada) {
          // roda utama tidak pernah menggeser menyamping, dan tidak ada loncatan
          const roda = (q: LetakPesawat) => [q.x + Math.cos(q.arah) * 17.4, q.z - Math.sin(q.arah) * 17.4] as const, [x0, z0] = roda(lalu), [x1, z1] = roda(L), dx = x1 - x0, dz = z1 - z0, m = (lalu.arah + L.arah) / 2
          expect(Math.hypot(dx, dz) / dt).toBeLessThan(7.5); expect(Math.abs(Math.sin(m) * dx + Math.cos(m) * dz)).toBeLessThan(0.004)
          belok = Math.max(belok, Math.abs(L.arah - lalu.arah) / dt)
        }
        lalu = { ...L }
      }
      expect(belok * 57.3).toBeLessThan(14); expect(belok).toBeGreaterThan(0.05)
    }
  }))
})
it('traktor pendorong bergerak searah hadapnya, menempel di roda hidung selama mendorong, dan tidak menabrak apa pun', () => {
  const dt = 0.1, luar = orangLuar(), K = { x: 0, z: 0, arah: 0, klip: 0, fase: 0, langkah: 0 }
  JADWAL_GATE.forEach((d, g) => d.forEach((jam) => {
    let x = NaN, z = NaN, arah = 0, mundur = 0, mendorong = 0
    for (let t = jam; t < jam + LAMA_PULANG_TRAKTOR + 3; t += dt) {
      letakPendorong(g, t, D); letakPesawat(g, t, L)
      if (!Number.isNaN(x)) {
        const dx = D.x - x, dz = D.z - z, m = (arah + D.arah) / 2, maju = Math.cos(m) * dx - Math.sin(m) * dz
        expect(Math.hypot(dx, dz) / dt).toBeLessThan(4); expect(Math.abs(Math.sin(m) * dx + Math.cos(m) * dz), `menyamping ${t - jam}`).toBeLessThan(0.02)
        if (maju < -0.01) mundur += -maju
      }
      x = D.x; z = D.z; arah = D.arah
      const ujung = [D.x + Math.cos(D.arah) * BATANG, D.z - Math.sin(D.arah) * BATANG], hidung = [L.x + Math.cos(L.arah) * 4.9, L.z - Math.sin(L.arah) * 4.9]
      if (L.ada && t < jam + 28) { expect(Math.hypot(ujung[0]! - hidung[0]!, ujung[1]! - hidung[1]!), `lepas ${t - jam}`).toBeLessThan(0.12); mendorong++ }
      const b = dunia(BADAN_PENDORONG, D)
      if (L.ada && bentrok(dunia(RENDAH, L), b)) throw new Error(`gate ${g} ${t - jam}: traktor menabrak roda atau mesin`)
      TETAP.forEach((k, i) => { if (i < 2 || (i > 2 && i < 7)) if (bentrok(b, [k])) throw new Error(`gate ${g} ${t - jam}: traktor menabrak benda ${i}`) })
      // ban pemuat yang sudah mundur
      if (bentrok(b, [kotak(56.2, 58.5, denah.pesawat.z[g]! + 3.9, denah.pesawat.z[g]! + 13.2)])) throw new Error(`gate ${g} ${t - jam}: traktor menabrak ban pemuat`)
      luar.forEach((o, i) => { letakOrang(o, i, t, K, new Array<number>(40).fill(1)); if (Math.hypot(K.x - D.x, K.z - D.z) < 1.5) throw new Error(`gate ${g} ${t - jam}: traktor menabrak ${o.nama}`) })
    }
    expect(mendorong).toBeGreaterThan(200); expect(mundur).toBeLessThan(28)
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
  JADWAL_GATE.forEach((d, g) => d.forEach((jam) => { for (let t = jam; t <= jam + 600; t += 5) { letakPesawat(g, t, L); if (!L.parkir) expect(mundurPemuat(g, t)).toBe(1) } expect(mundurPemuat(g, jam - 60)).toBe(0) }))
})
it('kereta koper tidak pernah bersentuhan dengan pesawat yang bergerak atau traktor pendorong', () => {
  const q: Titik = { x: 0, z: 0, arah: 0 }
  for (const { nama, p } of SEMUA) for (const t of SIBUK) for (const k of p) {
    const d = jarakKereta(k, t); if (Number.isNaN(d)) continue
    for (let i = 0; i <= GERBONG; i++) {
      if (titikKereta(k, d, i, q) >= 1) continue
      const b = dunia([kotak(-1.5, 1.5, -0.77, 0.77)], q)
      for (const g of [0, 1]) { letakPesawat(g, t, L); letakPendorong(g, t, D); if ((L.ada && bentrok(dunia(PESAWAT, L), b) && !L.parkir) || bentrok(dunia(BADAN_PENDORONG, D), b)) throw new Error(`${nama} t ${t} gate ${g}: kereta ${q.x} ${q.z}`) }
    }
  }
})
it('traktor koper berpengemudi: duduk di jok, di bawah atap, dan geometrinya tetap utuh serta hemat', () => {
  const n = (g: BufferGeometry) => g.index!.count / 3, g = new BufferGeometry(); g.name = 'traktor_LOD0'
  g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); g.setAttribute('aData', new BufferAttribute(new Uint8Array(12).fill(255), 4, true)); g.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2)); g.setIndex([0, 1, 2])
  const h = beriPengemudi(g), p = buatPengemudi(), q = new BufferGeometry().copy(p); q.computeBoundingBox()
  expect(h.attributes.position!.count).toBe(3 + p.attributes.position!.count); expect(n(h)).toBe(1 + n(p)); expect(h.attributes.uv!.count).toBe(h.attributes.position!.count)
  // AO 1 dan tidak ikut warna instance
  expect(h.attributes.aData!.getX(3)).toBe(1); expect(h.attributes.aData!.getY(3)).toBe(0)
  const b = q.boundingBox!; expect(b.max.y).toBeLessThan(1.9); expect(b.min.y).toBeGreaterThan(0.45); expect(b.min.x).toBeGreaterThan(-0.72); expect(Math.max(-b.min.z, b.max.z)).toBeLessThan(0.6)
  expect(n(p)).toBeLessThan(500); expect(n(buatPengemudi(true))).toBeLessThan(60); expect(2 * (n(buatPendorong()) + n(buatPintuPerut()))).toBeLessThan(5000)
})
