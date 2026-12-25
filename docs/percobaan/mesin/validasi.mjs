// Validasi terhadap teori: M/M/c (Erlang C), M/D/1 vs M/M/1 (Pollaczek-Khinchine), hukum Little, urutan tahap, dan hasil yang selalu sama.
import { jalankan, acak, BAWAAN, penumpang } from './mesin.mjs'
import { createHash } from 'node:crypto'
let gagal = 0
const cek = (nama, a, b, tol) => { const beda = Math.abs(a - b) / Math.max(1e-9, Math.abs(b)), ok = beda <= tol; if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', nama.padEnd(40), 'mesin', a.toFixed(3), 'teori', b.toFixed(3), `beda ${(100 * beda).toFixed(1)}%`) }
const erlangC = (c, a) => { let s = 0, t = 1; for (let n = 0; n < c; n++) { s += t; t *= a / (n + 1) } const x = (t * c) / (c - a); return x / (s + x) }
const buatan = (seed, n, lam, svc) => { const r = acak(seed), P = []; let t = 0; for (let i = 0; i < n; i++) { t += -Math.log(1 - r()) / lam; P.push({ id: i, f: 0, berangkat: 1e12, tiba: t, koper: true, ci: svc(r), lepas: 1, nBaki: 1, baki: 1, raba: false, ambil: 1, u: r(), periksa: false }) } return P }
const N = 150000, E = 150
// 8 ulangan bebas per kasus: lulus bila teori ada dalam 3 galat baku DAN bedanya <= 3%
for (const [c, rho] of [[1, 0.7], [6, 0.8], [6, 0.9], [8, 0.85]]) {
  const lam = (rho * c) / E, R = []; let lt = 0
  for (let i = 0; i < 8; i++) { const o = jalankan({ orang: buatan(1000 * c + 17 * i + 1, N, lam, (r) => -Math.log(1 - r()) * E), meja: Array(12).fill(c), antre: 'satu', gantiOrang: 0, jalur: 60 }); R.push(o.ciRata * 60); lt = Math.max(lt, Math.abs(o.luasCI / o.akhir / ((N / o.akhir) * o.ciRata * 60) - 1)) }
  const m = R.reduce((x, y) => x + y) / 8, gb = Math.sqrt(R.reduce((x, y) => x + (y - m) ** 2, 0) / 7 / 8), w = (erlangC(c, rho * c) * E) / (c - rho * c)
  const ok = Math.abs(m - w) <= 3 * gb && Math.abs(m / w - 1) <= 0.03; if (!ok || lt > 1e-6) gagal++
  console.log(ok ? 'LULUS' : 'GAGAL', `M/M/${c} rho ${rho}`.padEnd(16), `mesin ${m.toFixed(1)} ± ${gb.toFixed(1)} dtk, teori ${w.toFixed(1)}, beda ${(100 * (m / w - 1)).toFixed(1)}%`, `| Little L = lambda W, beda maks ${lt.toExponential(1)}`)
}
{ const rho = 0.8, o = jalankan({ orang: buatan(3, N, rho / E, () => E), meja: Array(12).fill(1), antre: 'satu', gantiOrang: 0, jalur: 60 }); cek('M/D/1 rho 0.8 tunggu (dtk)', o.ciRata * 60, (rho * E) / (2 * (1 - rho)), 0.05) }
for (const s of [1, 2, 3]) for (const u of [{}, { antre: 'satu' }, { antre: 'pindah' }, { antre: 'acak', prioritas: true }]) {
  const k = { ...BAWAAN, ...u, seed: s }, orang = penumpang(k), o = jalankan({ ...u, seed: s, orang })
  const salah = orang.filter((p) => !(p.gerbang > p.selesaiK && p.selesaiK > p.mulaiK && p.mulaiK >= p.antreK && p.antreK > p.tiba && (!p.koper || (p.antreCI <= p.mulaiCI && p.mulaiCI < p.selesaiCI && p.selesaiCI < p.antreK && (p.koperTelat || p.kereta >= p.tibaKereta))))).length
  if (salah || o.n !== 1224) { gagal++; console.log('GAGAL urutan tahap', s, u, salah) }
}
console.log('LULUS urutan tahap: 12 hari, semua orang melewati semua tahap berurutan')
const hash = () => { const orang = penumpang(BAWAAN); jalankan({ orang }); return createHash('sha1').update(orang.map((p) => p.gerbang.toFixed(3)).join()).digest('hex').slice(0, 12) }
const a = hash(), b = hash(); if (a !== b) gagal++
console.log(a === b ? 'LULUS' : 'GAGAL', 'seed sama, hasil sama', a)
const t = performance.now(); for (let s = 0; s < 50; s++) jalankan({ seed: s }); console.log('satu hari simulasi', ((performance.now() - t) / 50).toFixed(1), 'ms,', jalankan().nEv, 'kejadian')
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exitCode = gagal ? 1 : 0
