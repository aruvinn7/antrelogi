// Berapa orang, koper, dan kendaraan yang harus digambar bersamaan? Dari mesin percobaan (hanya dibaca).
// Pakai: node hitung-isi.mjs
import { jalankan, penumpang, BAWAAN } from '../mesin/mesin.mjs'
const IKUT = [6, 6, 8, 8, 4, 4, 8, 8, 8, 8, 2, 2]
const kasus = { awal: {}, jadwal: { meja: IKUT }, semua: { meja: IKUT, baki: 3, antre: 'satu' }, ekstrem4loket: { meja: Array(12).fill(4) } }
for (const [n, u] of Object.entries(kasus)) for (const seeds of [[16], Array.from({ length: 40 }, (_, i) => i + 1)]) {
  const m = {}, naik = (k, v) => { m[k] = Math.max(m[k] ?? 0, v) }; let rata = 0, jml = 0
  for (const s of seeds) {
    const P = penumpang({ ...BAWAAN, ...u, seed: s }); jalankan({ ...u, seed: s, orang: P })
    for (let t = 0; t < 370 * 60; t += 20) {
      const c = { total: 0, lantai2Checkin: 0, antreCI: 0, eskalator: 0, antreKeamanan: 0, diJalur: 0, gate: 0, koper: 0, turunMobil90dtk: 0 }
      for (const p of P) {
        if (t >= p.tiba - 90 && t < p.tiba) c.turunMobil90dtk++
        const pergi = Math.max(p.gerbang, p.berangkat - 1500 + (p.id % 60) * 15) // perkiraan naik pesawat, sama dengan percobaan.mjs
        if (p.koper && t >= p.selesaiCI && t < Math.min(p.kereta ?? 1e9, p.berangkat)) c.koper++
        if (t < p.tiba || t >= pergi) continue
        c.total++
        if (p.koper && t >= p.antreCI && t < p.mulaiCI) c.antreCI++
        if (p.koper ? t < p.selesaiCI + 40 : t < p.tiba + 65) c.lantai2Checkin++
        if (t >= p.antreK && t < p.mulaiK) c.antreKeamanan++
        else if (t >= p.mulaiK && t < p.selesaiK) c.diJalur++
        else if (t >= p.gerbang) c.gate++
        else if (t >= p.selesaiK || (t < p.antreK && t >= p.antreK - 45)) c.eskalator++
      }
      for (const k in c) naik(k, c[k]); rata += c.total; jml++
    }
  }
  console.log(n.padEnd(14), seeds.length === 1 ? 'seed 16   ' : 'maks 40 hari', JSON.stringify(m), 'rata', Math.round(rata / jml))
}
// Antrean terpanjang bila simulator didorong ke ujung (seed 16 dan 1-10)
for (const [n, u] of [['1 jalur', { jalur: 1 }], ['jadwal+1 jalur', { jalur: 1, meja: IKUT }], ['mudik 130%', { isi: 1.105 }], ['140%', { isi: 1.19 }], ['140%, 4 loket', { isi: 1.19, meja: Array(12).fill(4) }], ['140%, 1 jalur 1 baki', { isi: 1.19, jalur: 1, baki: 1 }]]) {
  const R = Array.from({ length: 10 }, (_, i) => jalankan({ ...u, seed: i + 1 })), mx = (k) => Math.max(...R.map((r) => r[k])); console.log(n.padEnd(22), 'orang', R[0].n, 'antre check-in maks', mx('puncakCI'), 'antre keamanan maks', mx('puncakK'))
}
