// Acuan K1 (dipakai tests/mesin/usulan.test.ts): antrean tunggal dengan jarak jalan menurut denah, dibaca dari gantiOrangSatu di mesin.mjs.
import { writeFileSync } from 'node:fs'
import { banyakSeed, jalankan, BAWAAN } from './mesin.mjs'
const IKUT = [6, 6, 8, 8, 4, 4, 8, 8, 8, 8, 2, 2], S = { antre: 'satu' }, r = (x) => +x.toFixed(1)
const K = { awal: {}, satu: S, jadwal: { meja: IKUT }, 'jadwal+baki': { meja: IKUT, baki: 3 }, ketiganya: { ...S, meja: IKUT, baki: 3 }, 'mudik awal': { kursi: 234 }, 'mudik jadwal+baki': { kursi: 234, meja: IKUT, baki: 3 } }
const out = { jarakMeja: BAWAAN.gantiOrangSatu, kasus: {} }
for (const [n, u] of Object.entries(K)) {
  const o = banyakSeed(u, 40), h = jalankan({ ...u, seed: 16 })
  out.kasus[n] = { tunggu: r(o.ciRata.m), p95: r(o.ciP95.m), maks: r(o.ciMaks.m), disalip: r(o.salip.m), keamanan: r(o.kRata.m), telat: [r(o.telat.m), o.telat.lo, o.telat.hi], koper: r(o.bagTelat.m), seed16: { tunggu: r(h.ciRata), telat: h.telat, koper: h.bagTelat } }
}
let lama = 0; for (let s = 1; s <= 40; s++) if (jalankan({ ...S, seed: s }).ciRata > jalankan({ seed: s }).ciRata) lama++
out.satuLebihLama = `${lama} dari 40 pagi`
writeFileSync(new URL('usulan.json', import.meta.url), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out.kasus.satu), JSON.stringify(out.kasus.ketiganya), out.satuLebihLama)
