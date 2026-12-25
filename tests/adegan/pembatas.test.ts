import { describe, expect, it } from 'vitest'
import { ruasBerkelok, ruasLajur, susunanUntuk, type Ruas } from '../../src/adegan/bagian/pembatas'
import { denah } from '../../src/adegan/denah'
import { buatPosisi, garisAntre, isiPosisi } from '../../src/adegan/posisi'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

const jarak = (x: number, z: number, [a, b, c, d]: Ruas) => { const l = (c - a) ** 2 + (d - b) ** 2, u = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); return Math.hypot(x - a - (c - a) * u, z - b - (d - b) * u) }
const dariPita = (p: Float32Array): Ruas[] => Array.from({ length: p.length / 4 }, (_, i) => [p[i * 4]!, p[i * 4 + 1]!, p[i * 4 + 2]!, p[i * 4 + 3]!])

describe('pembatas antrean', () => {
  it('pita mengapit garis denah tanpa memotongnya', () => {
    const loket = Array.from({ length: 8 }, (_, i) => denah.jalan(`antre-loket${i + 1}`)), k = { x: 0, z: 0, arah: 0 }
    const semua: [readonly (typeof loket)[number][], Ruas[]][] = [[loket, ruasLajur(loket.map((l) => l.titikSudut))]]
    for (const id of ['antre-tunggal', 'antre-keamanan']) semua.push([[denah.jalan(id)], ruasBerkelok(denah.jalan(id).titikSudut)])
    for (const [jalan, ruas] of semua) for (const j of jalan) for (let d = 0; d <= j.panjang; d += 0.1) { j.titik(d, k); for (const r of ruas) expect(jarak(k.x, k.z, r), `${j.id} ${d}`).toBeGreaterThan(0.4) }
  })
  it('jalan lain di sekitar antrean tidak terhalang', () => {
    const k = { x: 0, z: 0, arah: 0 }, ruas = [...ruasBerkelok(denah.jalan('antre-tunggal').titikSudut), ...ruasLajur(Array.from({ length: 8 }, (_, i) => denah.jalan(`antre-loket${i + 1}`).titikSudut))]
    for (const id of ['langsung', 'ke-keamanan']) { const j = denah.jalan(id); for (let d = 0; d <= j.panjang; d += 0.1) { j.titik(d, k); for (const r of ruas) expect(jarak(k.x, k.z, r), id).toBeGreaterThan(id === 'langsung' ? 0.5 : 0.35) } }
  })
  it('orang yang berjalan ke antrean hampir tidak pernah menembus pita', () => {
    for (const antrean of ['banyak', 'satu'] as const) for (const loket of [6, 4]) {
      const r = buatRekaman({ ...KENDALI_AWAL, antrean, loket }, 16), s = susunanUntuk(garisAntre(r)), atas = dariPita(s.checkin.pita), bawah = dariPita(s.keamanan.pita), o = buatPosisi()
      let semua = 0, kena = 0
      for (let t = 600; t < 14000; t += 197) { const n = isiPosisi(r, t, o); for (let i = 0; i < n; i++) { const p = [...atas, ...bawah]; semua++; if (p.some((q) => jarak(o.x[i]!, o.z[i]!, q) < 0.12)) kena++ } }
      console.log(antrean, loket, `menembus pita: ${kena} dari ${semua}`)
      expect(kena / semua).toBeLessThan(0.005)
      expect(s.checkin.tiang.length / 2).toBeLessThanOrEqual(320)
    }
  }, 20000)
})
