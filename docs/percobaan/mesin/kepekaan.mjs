// Apakah temuan bertahan bila asumsi diubah? Jadwal dicari ulang per asumsi (ramalan ikut berubah). 15 hari uji.
import { banyakSeed } from './mesin.mjs'
import { cariJadwal } from './jadwal.mjs'
import { writeFileSync } from 'node:fs'
const ci = (m) => ({ checkin: { m, sd: 0.32 * m, g: 0.4, lo: 0.36 * m, hi: 1.71 * m } })
const uji = {
  bawaan: {}, 'koper 45%': { porsiKoper: 0.45 }, 'koper 65%': { porsiKoper: 0.65 }, 'layanan 120 dtk': ci(120), 'layanan 180 dtk': ci(180),
  'datang rata-rata 75 mnt': { datangRata: 75 }, 'datang rata-rata 110 mnt': { datangRata: 110 }, 'datang sd 40': { datangSd: 40 },
  'terbang merata': { terbang: [135, 167, 199, 231, 263, 295, 327, 360] }, 'lepas 40 dtk': { tLepas: 40 }, 'baki X-ray 12 dtk': { tBaki: 12 }, 'baki X-ray 15 dtk': { tBaki: 15 },
}
const bagian = process.argv[2] === '2' ? 1 : 0, out = {}
for (const [i, [n, u]] of Object.entries(uji).entries()) { if (i % 2 !== bagian) continue
  const meja = cariJadwal({ blok: 2, ubah: u, latih: [101, 102, 103] }).meja, S = 15, h = (x) => banyakSeed({ ...u, ...x }, S)
  const a = h({}), s = h({ antre: 'satu' }), j = h({ meja }), x = h({ xray: 2, meja }), b = h({ baki: 3, meja }), sm = b
  out[n] = { meja: meja.join(' '), T1: [a.ciRata.m, s.ciRata.m], salip: a.salip.m, T2: [a.ciRata.m, j.ciRata.m], keamananAwalLaluIkut: [a.kRata.m, j.kRata.m], ikutXrayVsBaki: [x.kRata.m, b.kRata.m], T5: [a.telat.m, j.telat.m, sm.telat.m], koperTelat: [a.bagTelat.m, j.bagTelat.m] }
  console.log(n.padEnd(26), JSON.stringify(out[n], (_, v) => (typeof v === 'number' ? +v.toFixed(1) : v)))
}
writeFileSync(new URL(`kepekaan-${bagian + 1}.json`, import.meta.url), JSON.stringify(out, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v), 1))
