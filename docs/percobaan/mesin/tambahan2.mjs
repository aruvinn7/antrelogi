// Jadwal siap pakai 4-8 meja, biaya petugas untuk tempat baki, dan perbandingan pagi contoh.
import { banyakSeed, jalankan, BAWAAN } from './mesin.mjs'
import { cariJadwal } from './jadwal.mjs'
const f = (o, c) => `${c} ${o[c].m.toFixed(1)} (${o[c].lo.toFixed(0)}-${o[c].hi.toFixed(0)})`, J = {}
for (const n of [4, 5, 6, 7, 8]) { const j = cariJadwal({ total: 12 * n }).meja; J[n] = j; const a = banyakSeed({ meja: Array(12).fill(n) }, 40), b = banyakSeed({ meja: j }, 40), c = banyakSeed({ meja: j, baki: 3 }, 40); console.log(n, 'meja,', 6 * n, 'jam | gelombang', j.filter((_, i) => i % 2 === 0).join(' '), '| rata', f(a, 'ciRata'), f(a, 'telat'), '| gelombang', f(b, 'ciRata'), f(b, 'telat'), '| + baki', f(c, 'telat')) }
console.log('--- tempat baki butuh petugas: jam diambil dari meja check-in (total tetap 36) atau diberikan juga ke kondisi awal')
const pk = { baki: 3 }
for (const [n, u] of [['paket, baki tanpa petugas (36 jam)', { ...pk, meja: J[6] }], ['paket, 1 petugas untuk 2 jalur (30+6)', { ...pk, meja: J[5] }], ['paket, 1 petugas per jalur (24+12)', { ...pk, meja: J[4] }], ['awal +6 jam ke meja (42)', { meja: Array(12).fill(7) }], ['awal +12 jam ke meja (48)', { meja: Array(12).fill(8) }], ['jadwal saja 42 jam', { meja: J[7] }], ['jadwal saja 36 jam', { meja: J[6] }]]) { const o = banyakSeed(u, 40); console.log(n.padEnd(42), f(o, 'telat'), f(o, 'ciRata'), f(o, 'kRata')) }
console.log('--- beban 70-140%'); for (const b of [0.7, 0.85, 1, 1.15, 1.3, 1.4]) { const kursi = BAWAAN.kursi * b, a = banyakSeed({ kursi }, 20), c = banyakSeed({ ...pk, kursi, meja: J[6] }, 20); console.log(b, 'awal', f(a, 'ciRata'), f(a, 'telat'), '| paket', f(c, 'ciRata'), f(c, 'telat')) }
const A = [], C = []; for (let s = 1; s <= 40; s++) { A.push(jalankan({ seed: s }).telat); C.push(jalankan({ ...pk, meja: J[6], seed: s }).telat) } console.log('telat per seed awal', A.join(' ')); console.log('telat per seed paket', C.join(' '))
