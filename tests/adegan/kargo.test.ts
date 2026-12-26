import { expect, it } from 'vitest'
import { RUTE, RUTE_PULANG } from '../../src/adegan/bagian/apron'
import { buatForkliftKargo, buatPetiKargo, buatTrukKargo } from '../../src/adegan/bagian/kargo'
import { KANTONG_ANGIN } from '../../src/adegan/bagian/maket-benda'
import { letakOrang, orangLuar } from '../../src/adegan/bagian/maket-orang'
import { denah } from '../../src/adegan/denah'
import { GUDANG, letakKargo, letakKargoAwal, N_PETI, TRUK, ULANG_KARGO, Z_MUAT, type LetakKargo } from '../../src/adegan/prosedural/gerak-kargo'
import { LAMPU_SOROT } from '../../src/adegan/prosedural/rencana-jalan'

const DT = 0.05, tiap = (f: (o: LetakKargo, t: number, lalu: LetakKargo) => void, dt = DT) => { let a = letakKargoAwal(), b = letakKargoAwal(); letakKargo(0, b); for (let t = dt; t < ULANG_KARGO; t += dt) { [a, b] = [b, a]; letakKargo(t, b); f(b, t, a) } }
/** Titik di badan truk (u ke depan, w ke samping). */
const diTruk = (o: LetakKargo, u: number, w: number) => { const c = Math.cos(o.truk.arah), s = Math.sin(o.truk.arah); return [o.truk.x + c * u + s * w, o.truk.z - s * u + c * w] as const }
/** Jarak titik ke badan truk. */
const keTruk = (o: LetakKargo, x: number, z: number) => { const c = Math.cos(o.truk.arah), s = Math.sin(o.truk.arah), dx = x - o.truk.x, dz = z - o.truk.z, u = dx * c - dz * s, w = dx * s + dz * c; return Math.hypot(Math.max(0, TRUK.belakang - u, u - TRUK.depan - 0.06), Math.max(0, Math.abs(w) - TRUK.setengah)) }

it('satu putaran: truk datang kosong, dimuati tiga peti satu per satu, lalu pergi membawa ketiganya', () => {
  const jumlah: number[] = []; let pergiPenuh = false, datangKosong = false
  tiap((o, _, l) => {
    const n = o.peti.slice(0, N_PETI).filter((p) => p.ada).length; if (jumlah.at(-1) !== n) jumlah.push(n)
    if (l.truk.ada && !o.truk.ada) pergiPenuh = l.peti.slice(0, N_PETI).every((p) => p.ada)
    if (!l.truk.ada && o.truk.ada) datangKosong = n === 0
  })
  expect(pergiPenuh && datangKosong).toBe(true); expect(jumlah.join()).toMatch(/3,0,1/); expect(ULANG_KARGO).toBeLessThan(150)
})
it('tidak ada yang meloncat: truk bergerak searah badannya, forklift lurus, dan peti berpindah tepat di tempatnya', () => {
  tiap((o, t, l) => {
    if (o.truk.ada && l.truk.ada) {
      const dx = o.truk.x - l.truk.x, dz = o.truk.z - l.truk.z, m = (o.truk.arah + l.truk.arah) / 2
      expect(Math.hypot(dx, dz) / DT, `truk ${t}`).toBeLessThan(3.8); expect(Math.abs(Math.sin(m) * dx + Math.cos(m) * dz), `menyamping ${t}`).toBeLessThan(0.002)
    } else if (o.truk.ada !== l.truk.ada) expect((o.truk.ada ? o : l).truk.z + TRUK.belakang).toBeGreaterThan(denah.benda('apron').z1 + 3.4)
    expect(Math.abs(o.forklift.z - l.forklift.z) / DT, `forklift ${t}`).toBeLessThan(1.8); expect(Math.abs(o.garpu - l.garpu)).toBeLessThan(0.06)
    // pindah jalur dan mengambil peti hanya jauh di dalam gudang
    if (o.forklift.x !== l.forklift.x) expect(o.forklift.z).toBeLessThan(GUDANG.z1 - 5)
    const [g, h] = [o.peti[N_PETI]!, l.peti[N_PETI]!]
    if (g.ada && !h.ada) expect(g.z).toBeLessThan(GUDANG.z1 - 4)
    if (!g.ada && h.ada) { const k = o.peti.findIndex((p, i) => p.ada && !l.peti[i]!.ada), p = o.peti[k]!; expect(Math.hypot(p.x - h.x, p.z - h.z, p.y - h.y), `taruh ${t}`).toBeLessThan(0.03) }
  })
})
it('truk dan forklift tidak menyentuh gudang, lampu, kantong angin, jalur koper, orang, atau satu sama lain', () => {
  const orang = orangLuar(), K = { x: 0, z: 0, arah: 0, klip: 0, fase: 0, langkah: 0 }, zKoper = Math.max(...[...RUTE, ...RUTE_PULANG].flatMap((r) => r.titikSudut.map((p) => p[1]))), { x0, x1, z1, pintu } = GUDANG
  tiap((o, t) => {
    if (o.truk.ada) {
      for (const l of LAMPU_SOROT) expect(keTruk(o, l.x, l.z), `lampu ${t}`).toBeGreaterThan(0.6)
      expect(keTruk(o, KANTONG_ANGIN.x, KANTONG_ANGIN.z)).toBeGreaterThan(1)
      // tumpukan peti dan tiang di depan gudang
      for (const [x, z] of [[x0, z1], [x1, z1], [x0 + 1.5, z1 + 2], [x0 + 0.2, z1 + 2], [pintu.x1 + 0.35, z1 + 0.5]] as const) expect(keTruk(o, x, z), `gudang ${t}`).toBeGreaterThan(0.6)
      for (const u of [TRUK.belakang, TRUK.depan]) for (const w of [-TRUK.setengah, TRUK.setengah]) { const [x, z] = diTruk(o, u, w); expect(x, `pagar ${t}`).toBeGreaterThan(denah.benda('apron').x0 + 0.1); expect(z).toBeGreaterThan(zKoper + 4) }
      for (const w of [-0.56, 0.56]) expect(keTruk(o, o.forklift.x + w, o.forklift.z + 0.6), `forklift ${t}`).toBeGreaterThan(0.03)
      const g = o.peti[N_PETI]!; if (g.ada && g.y < TRUK.yBak - 0.01) expect(keTruk(o, g.x, g.z + 0.8), `peti ${t}`).toBeGreaterThan(0.1)
    }
    expect(o.forklift.x - 0.65).toBeGreaterThan(pintu.x0); expect(o.forklift.x + 0.65).toBeLessThan(pintu.x1)
    orang.forEach((q, i) => { letakOrang(q, i, t, K, new Array<number>(40).fill(1)); if (o.truk.ada) expect(keTruk(o, K.x, K.z), `${q.nama} ${t}`).toBeGreaterThan(0.6); expect(Math.hypot(K.x - o.forklift.x, K.z - o.forklift.z)).toBeGreaterThan(1.5) })
  }, 0.2)
})
it('truk berhenti sejajar di tempat muat pada keadaan diam', () => {
  const o = letakKargoAwal(); letakKargo(0, o)
  expect(o.truk.ada).toBe(true); expect(o.truk.z).toBeCloseTo(Z_MUAT, 5); expect(o.truk.arah).toBeCloseTo(Math.PI, 5); expect(o.peti.some((p, i) => i < N_PETI && p.ada)).toBe(true)
})
it('bentuknya ringan', () => { for (const g of [buatTrukKargo(), buatForkliftKargo(), buatPetiKargo()]) expect(g.index!.count / 3, g.name).toBeLessThan(6000) })
