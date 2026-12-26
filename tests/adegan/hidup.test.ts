import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { BANGKU, orangLuar } from '../../src/adegan/bagian/maket-orang'
import { buatJejak, buatKoi, buatRobot } from '../../src/adegan/bagian/hidup-benda'
import {
  ANJING, BANYAK_RIAK, CANGKIR, KOI, KUPU, LAJU_ROBOT, letakAnjing, letakKoi, letakKucing, letakKupu, letakRiak, letakRobot, LINTASAN_ROBOT, poseKosong, SKALA_ANJING, SKALA_KUCING, TEMPAT_KUCING, ULANG_KUCING, ULANG_RIAK, UKURAN_ROBOT, jarakTepiKolam, type LetakKupu, type Riak,
} from '../../src/adegan/bagian/hidup-gerak'
import { batasHewan, buatHewan, KUPU_AWAL, posekan, SEL_BAYANG, SEL_JARING, TULANG } from '../../src/adegan/bagian/hidup-hewan'
import { ruasSekat } from '../../src/adegan/bagian/keamanan'
import { letakOrangUtara, orangUtara } from '../../src/adegan/bagian/utara-orang'
import { DURASI } from '../../src/adegan/bagian/orangPose'
import { denah } from '../../src/adegan/denah'
import { buatPosisi, garisAntre, isiPosisi } from '../../src/adegan/posisi'
import { diKolam, PUTARAN_KOLAM } from '../../src/adegan/prosedural/rencana-utara'
import { tinggiTanah, Y_TANAH } from '../../src/adegan/prosedural/terrain'
import { letakTerlambat } from '../../src/adegan/tempat-tertinggal'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL as A, KENDALI_PERBAIKAN as P, type Kendali } from '../../src/mesin/tipe'

const L = () => ({ x: 0, z: 0, arah: 0 }), beda = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
/** Kotak yang disapu badan robot sepanjang lintasannya, tiap 20 cm. */
const JEJAK = Array.from({ length: Math.ceil(LINTASAN_ROBOT.panjang / 0.2) }, (_, i) => { const o = L(); letakRobot((i * 0.2) / LAJU_ROBOT, o); return o })
const JARI = Math.hypot(UKURAN_ROBOT.x, UKURAN_ROBOT.z)

describe('robot pembersih', () => {
  it('melaju 0,5 m/dtk tanpa loncatan, juga di sambungan putaran', () => {
    const a = L(), b = L(), T = LINTASAN_ROBOT.panjang / LAJU_ROBOT
    for (let t = 0; t < 2 * T; t += 0.05) { letakRobot(t, a); letakRobot(t + 0.05, b); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.028); expect(beda(a.arah, b.arah), `${t}`).toBeLessThan(0.12) }
    letakRobot(1, a); letakRobot(1 + T, b); expect(b.x).toBeCloseTo(a.x, 6); expect(b.z).toBeCloseTo(a.z, 6)
  })
  it('jauh dari perabot, bak tanaman, sekat kaca, dan tiang antrean', () => {
    for (const q of JEJAK) {
      expect(q.z).toBeLessThan(13 - JARI); expect(q.z).toBeGreaterThan(6.67 + JARI)
      for (const b of denah.semuaBenda) if (b.l === 'L2' && b.h > 0) expect(Math.hypot(Math.max(b.x0 - q.x, 0, q.x - b.x1), Math.max(b.z0 - q.z, 0, q.z - b.z1)), b.id).toBeGreaterThan(JARI)
      for (const [x0, z0, x1, z1] of ruasSekat()) expect(Math.hypot(Math.max(Math.min(x0, x1) - q.x, 0, q.x - Math.max(x0, x1)), Math.max(Math.min(z0, z1) - q.z, 0, q.z - Math.max(z0, z1)))).toBeGreaterThan(JARI)
      const o = L(); for (let n = 0; letakTerlambat(n, o); n++) expect(Math.hypot(o.x - q.x, o.z - q.z)).toBeGreaterThan(JARI + 0.35)
    }
  })
  it.each<[string, Kendali]>([
    ['awal', A], ['satu', { ...A, antrean: 'satu' }], ['perbaikan', P], ['gelombang', { ...A, jadwal: 'gelombang' }], ['4 jalur 4 baki', { ...P, jalur: 4, baki: 4 }], ['1 jalur', { ...A, jalur: 1 }],
    ['140% 4 loket', { ...A, penumpangPersen: 140, loket: 4 }], ['140% satu', { ...A, penumpangPersen: 140, loket: 4, antrean: 'satu' }], ['140% 8 loket 1 jalur gelombang', { ...A, penumpangPersen: 140, loket: 8, jalur: 1, jadwal: 'gelombang' }],
  ])('tidak pernah didekati orang: %s', (_, k) => {
    for (const seed of [16, 3]) {
      const r = buatRekaman(k, seed), o = buatPosisi(); let dekat = Infinity
      for (const g of garisAntre(r)) if (g.l === 'L2') for (const [x, z] of g.titik) for (const q of JEJAK) dekat = Math.min(dekat, Math.hypot(q.x - x, q.z - z) - 0.5)
      for (let t = 0; t < Math.min(r.akhir, 22000); t += 23) {
        isiPosisi(r, t, o)
        for (let i = 0; i < o.jumlah; i++) { const x = o.x[i]!, z = o.z[i]!; if (o.lantai[i] !== 2 || x < 2 || x > 23 || z < 5) continue; for (const q of JEJAK) dekat = Math.min(dekat, Math.hypot(q.x - x, q.z - z)) }
      }
      expect(dekat).toBeGreaterThan(JARI + 0.4)
    }
  }, 60_000)
})

describe('kolam', () => {
  it('koi berenang mulus, tidak mundur, dan seluruh badannya tetap di air', () => {
    const a = L(), b = L()
    for (let i = 0; i < KOI.length; i++) for (let t = 0; t < 900; t += 0.25) {
      letakKoi(i, t, a); letakKoi(i, t + 0.05, b); const v = Math.hypot(a.x - b.x, a.z - b.z) / 0.05
      expect(v).toBeLessThan(0.85); expect(v, `koi ${i} t ${t}`).toBeGreaterThan(0.03); expect(beda(a.arah, b.arah), `koi ${i} t ${t}`).toBeLessThan(0.12)
      expect(diKolam(a.x, a.z), `koi ${i} t ${t}`).toBe(true); expect(jarakTepiKolam(a.x, a.z), `koi ${i} t ${t}`).toBeGreaterThan(0.6)
    }
  })
  it('riak tidak melewati bibir kolam dan hasilnya hanya bergantung pada waktu', () => {
    const r: Riak = { x: 0, z: 0, jari: 0, umur: 0, ke: NaN }, s: Riak = { ...r }
    for (let n = 0; n < BANYAK_RIAK; n++) for (let t = 0; t < 300; t += 0.7) { letakRiak(n, t, r); expect(r.jari).toBeGreaterThan(0.4); expect(jarakTepiKolam(r.x, r.z)).toBeGreaterThan(r.jari); s.ke = NaN; letakRiak(n, t, s); expect(s.x).toBeCloseTo(r.x, 6) }
    expect(ULANG_RIAK).toBeGreaterThan(8)
  })
})

it('kupu-kupu: mengembara halus di atas tanah dekat bunganya, dan sesekali hinggap', () => {
  const a: LetakKupu = { x: 0, y: 0, z: 0, arah: 0, sayap: 0, hinggap: 0 }, b = { ...a }
  expect(KUPU.length).toBeGreaterThanOrEqual(10); expect(KUPU.length).toBeLessThanOrEqual(14)
  KUPU.forEach((k, i) => {
    let hinggap = 0, terbang = 0
    for (let t = 0; t < 240; t += 0.1) {
      letakKupu(i, t, a); letakKupu(i, t + 0.02, b); expect(Math.hypot(a.x - b.x, a.z - b.z) / 0.02).toBeLessThan(2.4); expect(Math.hypot(a.x - k.x, a.z - k.z)).toBeLessThan(k.r * 1.45)
      expect(a.y).toBeGreaterThan(tinggiTanah(a.x, a.z) + 0.1); if (a.hinggap > 0.99) hinggap++; else if (a.hinggap < 0.01) terbang++
    }
    expect(hinggap, `${i}`).toBeGreaterThan(200); expect(terbang, `${i}`).toBeGreaterThan(600)
  })
})

describe('kucing dan anjing', () => {
  it('kucing: menerus, tidak menginjak kolam, setapak, atau orang', () => {
    const a = poseKosong(), b = poseKosong(), o = orangUtara(), K = o.map(() => ({ x: 0, z: 0, arah: 0, klip: 0, fase: 0, langkah: 0 })); let jalan = 0
    for (let t = 0; t < ULANG_KUCING * 3; t += 0.05) {
      letakKucing(t, a); letakKucing(t + 0.05, b)
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.035); expect(beda(a.arah, b.arah)).toBeLessThan(0.1); expect(Math.abs(a.duduk - b.duduk)).toBeLessThan(0.07); expect(Math.abs(a.langkah - b.langkah)).toBeLessThan(0.3)
      if (a.langkah > 0.01) { expect(a.duduk).toBeLessThan(0.01); jalan++ }
      expect(diKolam(a.x, a.z)).toBe(false); expect(jarakTepiKolam(a.x, a.z)).toBeGreaterThan(0.5); expect(tinggiTanah(a.x, a.z)).toBe(Y_TANAH)
      o.forEach((x, i) => { if (letakOrangUtara(x, i, t, K[i]!, DURASI)) expect(Math.hypot(K[i]!.x - a.x, K[i]!.z - a.z)).toBeGreaterThan(0.6) })
    }
    expect(jalan * 0.05).toBeGreaterThan(20); for (const q of TEMPAT_KUCING) for (const [x, z] of PUTARAN_KOLAM) expect(Math.hypot(q.x - x, q.z - z)).toBeGreaterThan(0.95)
  })
  it('anjing duduk di samping bangku yang ada orangnya', () => {
    const p = poseKosong(); letakAnjing(5, p); expect(p.duduk).toBe(1); expect(ANJING.x).toBeLessThan(BANGKU[6]!.x - 0.4)
    expect(orangLuar().some((o) => o.tetap && Math.hypot(o.tetap.x - ANJING.x, o.tetap.z - ANJING.z) < 1.3)).toBe(true)
  })
  it('telapak tetap di tanah dan badan tidak terbenam pada semua pose', () => {
    const g = buatHewan(SEL_JARING), P = g.attributes.position!, T = g.attributes.aRuas!, B = g.attributes.aBobot!, H = g.attributes.aHewan!, o = new Float32Array(TULANG * 12), p = poseKosong()
    const terendah = (h: number) => { let y = 1; for (let i = 0; i < P.count; i++) { if (H.getX(i) !== h) continue; let v = 0; for (let k = 0; k < 3; k++) { const m = T.getComponent(i, k) * 12 + 4; v += B.getComponent(i, k) * (o[m]! * P.getX(i) + o[m + 1]! * P.getY(i) + o[m + 2]! * P.getZ(i) + o[m + 3]!) } y = Math.min(y, v) } return y }
    for (let t = 0; t < ULANG_KUCING / 2; t += t > 20 ? 0.25 : 4) { letakKucing(t, p); posekan(p, false, o); const y = terendah(0) * SKALA_KUCING; expect(y, `kucing ${t}`).toBeGreaterThan(-0.018); expect(y, `kucing ${t}`).toBeLessThan(0.02) }
    for (let t = 0; t < 20; t += 2.3) { letakAnjing(t, p); posekan(p, true, o); const y = terendah(1) * SKALA_ANJING; expect(y, `anjing ${t}`).toBeGreaterThan(-0.018); expect(y).toBeLessThan(0.02) }
  })
})

it('uap ada tepat di atas meja depan kios', () => { const t = denah.benda('toko'); for (const c of CANGKIR) { expect(c.x).toBeGreaterThan(t.x0); expect(c.x).toBeLessThan(t.x1); expect(c.z).toBeLessThan(t.z1) } })

it('geometri: tanpa angka rusak, menghadap keluar, dan di bawah 25 ribu segitiga', () => {
  const h = buatHewan(SEL_JARING), s = buatHewan(SEL_BAYANG), r = buatRobot(), k = buatKoi(), j = buatJejak(0.66), n = (g: BufferGeometry) => g.index!.count / 3
  for (const g of [h, r, k, j]) for (const a of Object.values(g.attributes)) expect(Array.from(a.array).every(Number.isFinite), g.name).toBe(true)
  // 10 = kartu bayangan lembut, riak, dan uap
  const jumlah = n(h) + n(s) + n(r) + n(k) + n(j) + 2 * 10; console.log('segitiga', { hewan: n(h), bayangan: n(s), robot: n(r), koi: n(k), jejak: n(j), jumlah }); expect(jumlah).toBeLessThan(25_000)
  const b = batasHewan(h, KUPU_AWAL + KUPU.length); for (let i = 1; i < b.length; i++) expect(b[i]!).toBeGreaterThan(b[i - 1]!)
  // arah segitiga searah normalnya
  for (const g of [h, r]) {
    const P = g.attributes.position!, N = g.attributes.normal!, I = g.index!; let balik = 0
    for (let t = 0; t < I.count; t += 3) {
      const [a, c, d] = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], ux = P.getX(c) - P.getX(a), uy = P.getY(c) - P.getY(a), uz = P.getZ(c) - P.getZ(a), vx = P.getX(d) - P.getX(a), vy = P.getY(d) - P.getY(a), vz = P.getZ(d) - P.getZ(a)
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l > 1e-9 && (nx * N.getX(a) + ny * N.getY(a) + nz * N.getZ(a)) / l < -0.2) balik++
    }
    expect(balik / (I.count / 3), g.name).toBeLessThan(0.01)
  }
})
