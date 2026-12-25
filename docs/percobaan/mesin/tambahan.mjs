import { banyakSeed, BAWAAN } from './mesin.mjs'
import { readFileSync } from 'node:fs'
const h = JSON.parse(readFileSync(new URL('hasil.json', import.meta.url))), f = (o, c) => `${c} ${o[c].m.toFixed(2)}`
console.log('mepet maks per kasus', Object.entries(h.ringkas).map(([n, r]) => r.mepet[2]).join(' '))
const a = banyakSeed({}, 40); for (const g of [5, 6, 7, 10]) { const s = banyakSeed({ antre: 'satu', gantiOrang: g }, 40); console.log('satu antrean, jarak', g, f(s, 'ciRata'), f(s, 'ciMaks'), 'lebih cepat di', s.semua.filter((x, i) => x.ciRata < a.semua[i].ciRata).length, 'hari') }
const i = banyakSeed({ meja: h.jadwalIkut }, 40), t = banyakSeed({ meja: Array(12).fill(7) }, 40); console.log('jadwal ikut vs +1 meja: tunggu lebih pendek di', i.semua.filter((x, n) => x.ciRata < t.semua[n].ciRata).length, 'hari; telat', f(i, 'telat'), f(t, 'telat'))
for (const tb of [7, 9, 11, 12, 13, 14]) { const x = banyakSeed({ meja: h.jadwalIkut, xray: 2, tBaki: tb }, 20), b = banyakSeed({ meja: h.jadwalIkut, baki: 3, tBaki: tb }, 20); console.log('dtk per baki', tb, 'X-ray', f(x, 'kRata'), '| baki', f(b, 'kRata')) }
for (const e of [0.6, 1.2, 2.4, 4.8, 7.2]) { const x = banyakSeed({ meja: h.jadwalIkut, baki: 3, eskalatorJeda: e }, 10); console.log('eskalator', Math.round(3600 / e), 'orang/jam', f(x, 'esk'), 'dtk', f(x, 'telat')) }
