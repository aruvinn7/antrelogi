// Menghasilkan angka temuan. Hari uji: seed 1-40 (jadwal dicari pada seed 101-106, jadi tidak "menyontek" hari uji).
import { writeFileSync } from 'node:fs'
import { banyakSeed, jalankan, penumpang, BAWAAN, rata, urut } from './mesin.mjs'
import { cariJadwal } from './jadwal.mjs'
const N = 40, RATA = Array(12).fill(6), IKUT = cariJadwal({ blok: 2 }).meja, IKUT30 = cariJadwal({ blok: 1 }).meja
const kasus = {
  awal: {}, satu: { antre: 'satu' }, pindah: { antre: 'pindah' }, acak: { antre: 'acak' }, maskapai: { antre: 'maskapai' },
  satuJauh: { antre: 'satu', gantiOrang: 15 },
  ikut: { meja: IKUT }, ikut30: { meja: IKUT30 }, tambah1: { meja: Array(12).fill(7) }, tambah2: { meja: Array(12).fill(8) }, kurang1: { meja: Array(12).fill(5) }, kurang2: { meja: Array(12).fill(4) },
  xray: { xray: 2 }, baki3: { baki: 3 }, jalur3: { jalur: 3 }, prioritas: { prioritas: true },
  ikutXray: { meja: IKUT, xray: 2 }, ikutBaki: { meja: IKUT, baki: 3 }, ikutJalur3: { meja: IKUT, jalur: 3 }, ikutPrioritas: { meja: IKUT, prioritas: true },
  semua: { meja: IKUT, baki: 3, antre: 'satu' }, ikutBakiPrioritas: { meja: IKUT, baki: 3, prioritas: true }, semuaPrioritas: { meja: IKUT, baki: 3, antre: 'satu', prioritas: true },
  ban2x: { lajuBan: 1 }, mesinKoper2: { mesinKoper: 2 }, kereta20: { isiKereta: 20 }, ikutBan2x: { meja: IKUT, lajuBan: 1 },
}
const H = {}; for (const [n, u] of Object.entries(kasus)) H[n] = banyakSeed(u, N)
const kol = ['ciRata', 'ciMed', 'ciP95', 'ciMaks', 'ciLama20', 'salip', 'kRata', 'kP95', 'kLama10', 'telat', 'ditolak', 'jamTunggu', 'bagPerjalanan', 'mepet', 'puncakCI', 'puncakK', 'sibukMeja', 'bagKeKereta', 'bagTotal', 'bagTelat', 'muatMaks', 'mesinMaks', 'periksaMaks', 'esk']
const ringkas = {}; for (const n in H) { ringkas[n] = {}; for (const c of kol) ringkas[n][c] = [H[n][c].m, H[n][c].lo, H[n][c].hi].map((x) => +x.toFixed(2)) }
const menang = (a, b, c) => H[a].semua.filter((x, i) => x[c] < H[b].semua[i][c]).length
// kapasitas jenuh satu jalur: 700 orang sekaligus, laju orang ke-100 sampai ke-500
const jenuh = (u) => { const R = []; for (let s = 1; s <= 20; s++) { const orang = penumpang({ ...BAWAAN, seed: s }).slice(0, 700).map((p) => ({ ...p, tiba: 0, koper: false })); jalankan({ ...u, seed: s, jalur: 1, orang }); const o = orang.map((p) => p.selesaiK).sort((a, b) => a - b); R.push((400 * 3600) / (o[500] - o[100])) } const v = urut(R); return [rata(v), v[0], v.at(-1)].map((x) => +x.toFixed(1)) }
const kapasitas = {}; for (const [n, u] of Object.entries({ dasar: {}, xray2: { xray: 2 }, sinar2x: { tBaki: 3.5 }, pindai2x: { tPindai: 4.5 }, ambil6: { ambil: 6 }, baki3: { baki: 3 }, baki4: { baki: 4 }, baki3xray2: { baki: 3, xray: 2 }, baki4ambil6: { baki: 4, ambil: 6, keluaran: 12 } })) kapasitas[n] = jenuh(u)
// orang di tiap tahap setiap menit (puncak dan rata-rata), untuk ukuran ruang dan jumlah orang 3D
const isi = (u) => { const maks = {}; const seri = []; for (let s = 1; s <= N; s++) { const P = penumpang({ ...BAWAAN, ...u, seed: s }); jalankan({ ...u, seed: s, orang: P }); for (let m = 0; m <= 370; m++) { const t = m * 60, c = { checkin: 0, keamanan: 0, gate: 0, total: 0 }; for (const p of P) { const pergi = p.tolak ? p.selesaiCI : Math.max(p.gerbang, p.berangkat - 1500 + (p.id % 60) * 15); if (t < p.tiba || t >= pergi) continue; c.total++; if (p.koper && t >= p.antreCI && t < p.selesaiCI) c.checkin++; if (t >= p.antreK && t < p.selesaiK) c.keamanan++; if (t >= p.gerbang) c.gate++ } for (const k in c) maks[k] = Math.max(maks[k] ?? 0, c[k]); if (s === 1) seri.push(c.total) } } return { maks, serisSeed1Per30Menit: seri.filter((_, i) => i % 30 === 0) } }
const profil = Array(12).fill(0); for (let s = 1; s <= N; s++) for (const p of penumpang({ ...BAWAAN, seed: s })) profil[Math.min(11, Math.floor(p.tiba / 1800))] += 2 / N
const out = { hariUji: N, jadwalRata: RATA, jadwalIkut: IKUT, jadwalIkut30: IKUT30, ringkas, kapasitas, profilDatangPerJam: profil.map(Math.round), isiRuang: { awal: isi({}), semua: isi(kasus.ikutBaki) }, bagJalanMenit: (BAWAAN.banTurun + BAWAAN.banSortir) / BAWAAN.lajuBan / 60,
  hariMembaik: { satuVsBanyakRata: menang('satu', 'awal', 'ciRata'), ikutVsRataTunggu: menang('ikut', 'awal', 'ciRata'), ikutVsRataTelat: menang('ikut', 'awal', 'telat'), ikutNaikkanAntreKeamanan: N - menang('ikut', 'awal', 'kRata'), semuaVsAwalTelat: menang('semua', 'awal', 'telat'), paketVsAwalTelat: menang('ikutBaki', 'awal', 'telat'), semuaVsTambah1Tunggu: menang('semua', 'tambah1', 'ciRata') } }
writeFileSync(new URL('hasil.json', import.meta.url), JSON.stringify(out, null, 1))
const p = (x) => `${x[0].toFixed(1)}(${x[1].toFixed(0)}-${x[2].toFixed(0)})`
console.log('jadwal', IKUT.join(' '), '|', IKUT30.join(' ')); console.log('profil', out.profilDatangPerJam.join(' '))
for (const n in ringkas) console.log(n.padEnd(15), ['ciRata', 'ciP95', 'ciMaks', 'ciLama20', 'salip', 'kRata', 'kP95', 'telat', 'puncakCI', 'puncakK', 'bagKeKereta', 'bagTotal', 'bagTelat'].map((c) => c + ' ' + p(ringkas[n][c])).join(' '))
console.log(JSON.stringify(kapasitas), JSON.stringify(out.isiRuang), JSON.stringify(out.hariMembaik))
