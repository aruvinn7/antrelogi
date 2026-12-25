// Antrean terpanjang pada rancangan paling berat di simulator (batas PRD 5.1), 10 pagi.
import { banyakSeed } from './mesin.mjs'
const f = (o, c) => `${c} ${o[c].m.toFixed(0)} (maks ${o[c].hi.toFixed(0)})`
for (const [n, u] of [['satu jalur tutup (preset)', { jalur: 1 }], ['beban 140%, 4 loket, 2 jalur', { kursi: 252, meja: Array(12).fill(4) }], ['beban 140%, 8 loket, 1 jalur, 1 baki', { kursi: 252, meja: Array(12).fill(8), jalur: 1, baki: 1 }], ['beban 130% (mudik)', { kursi: 234 }]]) { const o = banyakSeed(u, 10); console.log(n.padEnd(38), f(o, 'puncakCI'), f(o, 'puncakK'), f(o, 'telat'), 'tunggu keamanan', o.kRata.m.toFixed(0), 'mnt') }
