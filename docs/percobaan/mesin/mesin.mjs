// Prototipe sekali pakai: terminal keberangkatan, simulasi kejadian diskret. Waktu dalam detik sejak 04.00.
// Hanya + - x ÷, floor, sqrt: tanpa sin/exp/log supaya bisa dibuat sama di semua peramban.
export const acak = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
// Normal baku lewat jumlah 12 bilangan seragam (cukup untuk ekor sampai ±3)
export const normal = (r) => { let s = -6; for (let i = 0; i < 12; i++) s += r(); return s }
// Miring kanan (Cornish-Fisher), dijepit ke [lo, hi]
export const miring = (r, m, sd, g, lo, hi) => { const z = normal(r); return Math.min(hi, Math.max(lo, m + sd * (z + (g / 6) * (z * z - 1)))) }

export const BAWAAN = {
  seed: 1,
  terbang: [135, 150, 180, 195, 300, 315, 345, 360], // menit sejak 04.00: dua gelombang, 2 gerbang bergantian, jeda >= 45 menit per gerbang
  kursi: 180, isi: 0.85,
  datangRata: 90, datangSd: 30,            // menit sebelum berangkat, skew-normal alfa 3
  porsiKoper: 0.55,                        // perlu meja check-in; sisanya langsung ke keamanan
  checkin: { m: 161, sd: 51.5, g: 0.4, lo: 58, hi: 275 },
  gantiOrang: 5,                           // detik dari kepala antrean ke meja (antrean terpisah)
  gantiOrangSatu: [7.2, 5.2, 9.1, 6.4, 11, 8.3, 12.9, 10.2], // antrean tunggal, menurut urutan buka loket 4 5 3 6 2 7 1 8; dihitung dari denah.json, dijaga tests/mesin/jarak-denah.test.ts
  antre: 'banyak',                         // satu | banyak | pindah | acak | maskapai
  meja: Array(12).fill(6),                 // meja buka per 30 menit, 04.00-10.00
  jalur: 2, baki: 2, xray: 1, ambil: 4,    // jalur buka; sisanya per jalur
  tLepas: 50, tBaki: 7, tPindai: 9, porsiRaba: 0.1, tRaba: 25, tAmbil: 60,
  penyangga: 4, keluaran: 8,               // jumlah baki yang muat sebelum dan sesudah X-ray
  prioritas: false, ambangMepet: 45,       // menit sebelum berangkat
  jalan: { masuk: 25, keEskalator: 40, turun: 45, naik: 60, keGerbang: 40 },
  eskalatorJeda: 0.6,                      // 6.000 orang/jam
  tutupGerbang: 10,
  tutupCheckin: 30, tTolak: 20,             // menit sebelum berangkat (0 = tidak pernah tutup); detik di loket untuk memberi tahu yang ditolak
  // koper
  lajuBan: 0.5, banTurun: 40, banSortir: 60, // m/dtk, m, m (rata-rata sampai petak penerbangan)
  mesinKoper: 1, tMesin: 9, porsiPeriksa: 0.08, tPeriksa: 120, pemeriksa: 1,
  pemuat: 2, tMuat: 15, isiKereta: 35, keretaTerakhir: 20, // menit sebelum berangkat
}

export function penumpang(k) {
  const r = acak(k.seed), out = []
  const d = 3 / Math.sqrt(10), w = k.datangSd / Math.sqrt(1 - (2 * d * d) / 3.141592653589793), xi = k.datangRata - w * d * 0.7978845608
  k.terbang.forEach((berangkat, f) => {
    const n = Math.round(k.kursi * k.isi)
    for (let i = 0; i < n; i++) {
      const a = normal(r), b = normal(r)
      const lead = Math.max(20, Math.min(230, xi + w * (d * Math.abs(a) + Math.sqrt(1 - d * d) * b)))
      out.push({
        f, berangkat: berangkat * 60, tiba: Math.max(0, (berangkat - lead) * 60), koper: r() < k.porsiKoper,
        ci: miring(r, k.checkin.m, k.checkin.sd, k.checkin.g, k.checkin.lo, k.checkin.hi),
        lepas: miring(r, 1, 0.4, 0.8, 0.3, 2.8), nBaki: 1 + (r() < 0.65 ? 1 : 0) + (r() < 0.35 ? 1 : 0),
        baki: miring(r, 1, 0.35, 0.8, 0.4, 2.5), raba: r() < k.porsiRaba, ambil: miring(r, 1, 0.4, 0.8, 0.3, 2.8), u: r(), periksa: r() < k.porsiPeriksa,
      })
    }
  })
  out.sort((a, b) => a.tiba - b.tiba || a.f - b.f)
  out.forEach((p, i) => (p.id = i))
  return out
}

export class Tumpukan { // heap biner (t, urut)
  constructor() { this.a = []; this.n = 0 }
  push(t, fn, x) { const e = { t, s: this.n++, fn, x }, a = this.a; let i = a.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (a[p].t < t || (a[p].t === t && a[p].s < e.s)) break; a[i] = a[p]; i = p } a[i] = e }
  pop() { const a = this.a, top = a[0], e = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && (a[c + 1].t < a[c].t || (a[c + 1].t === a[c].t && a[c + 1].s < a[c].s))) c++; if (e.t < a[c].t || (e.t === a[c].t && e.s < a[c].s)) break; a[i] = a[c]; i = c } a[i] = e } return top }
}

export function jalankan(ubah = {}) {
  const k = { ...BAWAAN, ...ubah }, P = ubah.orang ?? penumpang(k), H = new Tumpukan()
  let now = 0, nEv = 0, luasCI = 0
  const nMeja = Math.max(...k.meja), M = Array.from({ length: nMeja }, (_, i) => ({ i, sibuk: false, q: [], kerja: 0 }))
  const buka = (i) => i < k.meja[Math.min(k.meja.length - 1, Math.floor(now / 1800))]
  const Q = []; let puncakCI = 0, puncakK = 0, nCI = 0
  // ---------- check-in
  const layani = (m, p) => { nCI--; m.sibuk = true; p.mulaiCI = now; p.tolak = k.tutupCheckin > 0 && now > p.berangkat - k.tutupCheckin * 60; const s = (k.antre === 'satu' && ubah.gantiOrang === undefined ? k.gantiOrangSatu[m.i] : k.gantiOrang) + (p.tolak ? k.tTolak : p.ci); m.kerja += s; H.push(now + s, selesaiCI, { m, p }) }
  const cariMeja = (m) => {
    if (m.sibuk || !buka(m.i)) return
    if (k.antre === 'satu') { if (Q.length) layani(m, Q.shift()); return }
    if (m.q.length) return layani(m, m.q.shift())
    if (k.antre === 'pindah') { let b = null; for (const x of M) if (x !== m && x.q.length && (!b || x.q.length > b.q.length)) b = x; if (b) layani(m, b.q.pop()) }
  }
  const pilih = (p) => {
    let pool = M.filter((m) => buka(m.i))
    if (k.antre === 'maskapai') pool = pool.filter((m) => m.i % 2 === p.f % 2)
    if (k.antre === 'acak') return pool[Math.floor(p.u * pool.length)]
    let best = pool[0], bn = 1e9; for (const m of pool) { const n = m.q.length + (m.sibuk ? 1 : 0); if (n < bn) { bn = n; best = m } } return best
  }
  const masukCI = (p) => { p.antreCI ??= now; nCI++; if (k.antre === 'satu') { Q.push(p); for (const m of M) if (Q.length) cariMeja(m) } else { const m = pilih(p); m.q.push(p); cariMeja(m); if (k.antre === 'pindah') M.forEach(cariMeja) } puncakCI = Math.max(puncakCI, nCI) }
  const selesaiCI = ({ m, p }) => { m.sibuk = false; p.selesaiCI = now; if (p.tolak) return cariMeja(m); H.push(now + k.jalan.keEskalator, eskTurun, p); H.push(now + k.banTurun / k.lajuBan, tibaMesin, p); cariMeja(m) }
  const gantiJadwal = () => { // meja tutup: antreannya pindah ke meja lain
    for (const m of M) if (!buka(m.i) && m.q.length) { const pindah = m.q.splice(0); nCI -= pindah.length; pindah.forEach(masukCI) }
    M.forEach(cariMeja)
  }
  for (let b = 1; b < k.meja.length; b++) H.push(b * 1800, gantiJadwal)
  // ---------- eskalator (jeda minimum antar-orang)
  let eT = 0, eN = 0, tungguEsk = 0
  const eskTurun = (p) => { const t = Math.max(now, eT); eT = t + k.eskalatorJeda; tungguEsk = Math.max(tungguEsk, t - now); H.push(t + k.jalan.turun, masukK, p) }
  const eskNaik = (p) => { const t = Math.max(now, eN); eN = t + k.eskalatorJeda; tungguEsk = Math.max(tungguEsk, t - now); H.push(t + k.jalan.naik + k.jalan.keGerbang, tibaGerbang, p) }
  // ---------- keamanan: baki -> X-ray -> pindai -> ambil barang, dengan macet balik
  const L = Array.from({ length: k.jalur }, () => ({ lepas: 0, depan: [], nDepan: 0, blok: [], x: 0, keluar: 0, pindai: false, qPindai: [], qAmbil: [], ambil: 0 }))
  const K = []
  const masukK = (p) => { p.antreK = now; if (k.prioritas && p.berangkat - now < k.ambangMepet * 60) { let i = 0; while (i < K.length && K[i].cepat) i++; p.cepat = true; K.splice(i, 0, p) } else K.push(p); bagi(); puncakK = Math.max(puncakK, K.length) }
  const bagi = () => { while (K.length) { let l = null; for (const x of L) if (x.lepas < k.baki && (!l || x.lepas + x.depan.length < l.lepas + l.depan.length)) l = x; if (!l) return; const p = K.shift(); p.mulaiK = now; l.lepas++; H.push(now + 4 + k.tLepas * p.lepas, selesaiLepas, { l, p }) } }
  const selesaiLepas = (e) => { e.l.blok.push(e.p); dorong(e.l) }
  const dorong = (l) => { while (l.blok.length && l.nDepan + l.blok[0].nBaki <= Math.max(k.penyangga, l.blok[0].nBaki)) { const p = l.blok.shift(); l.lepas--; p.sisa = p.nBaki; l.nDepan += p.nBaki; for (let i = 0; i < p.nBaki; i++) l.depan.push(p); l.qPindai.push(p) } sinar(l); pindai(l); bagi() }
  const sinar = (l) => { while (l.x < k.xray && l.depan.length && l.keluar + l.x < k.keluaran) { const p = l.depan.shift(); l.nDepan--; l.x++; H.push(now + k.tBaki * p.baki, selesaiSinar, { l, p }) } }
  const selesaiSinar = ({ l, p }) => { l.x--; l.keluar++; if (!--p.sisa) siapAmbil(l, p); dorong(l) }
  const pindai = (l) => { if (!l.pindai && l.qPindai.length) { l.pindai = true; const p = l.qPindai.shift(); H.push(now + k.tPindai + (p.raba ? k.tRaba : 0), selesaiPindai, { l, p }) } }
  const selesaiPindai = ({ l, p }) => { l.pindai = false; p.lewat = true; siapAmbil(l, p); pindai(l) }
  const siapAmbil = (l, p) => { if (p.lewat && p.sisa === 0) { l.qAmbil.push(p); mulaiAmbil(l) } }
  const mulaiAmbil = (l) => { while (l.ambil < k.ambil && l.qAmbil.length) { const p = l.qAmbil.shift(); l.ambil++; H.push(now + k.tAmbil * p.ambil, selesaiAmbil, { l, p }) } }
  const selesaiAmbil = ({ l, p }) => { l.ambil--; l.keluar -= p.nBaki; p.selesaiK = now; H.push(now + 10, eskNaik, p); mulaiAmbil(l); dorong(l) }
  const tibaGerbang = (p) => { p.gerbang = now }
  // ---------- koper
  const server = (n, lama, lanjut) => { const q = []; let s = 0; const st = { maks: 0 }; const go = () => { while (s < n && q.length) { const p = q.shift(); s++; H.push(now + lama, sel, p) } st.maks = Math.max(st.maks, q.length) }; const sel = (p) => { s--; lanjut(p); go() }; st.masuk = (p) => { q.push(p); go() }; return st }
  const kereta = k.terbang.map(() => [])
  const keKereta = (p) => { p.tibaKereta = now; const batas = p.berangkat - k.keretaTerakhir * 60; if (now > batas) { p.koperTelat = true; return } const c = kereta[p.f]; c.push(p); if (c.length >= k.isiKereta) { for (const x of c) x.kereta = now; c.length = 0 } }
  k.terbang.forEach((b, f) => H.push((b - k.keretaTerakhir) * 60 + 0.001, () => { for (const x of kereta[f]) x.kereta = now; kereta[f].length = 0 }))
  const muat = server(k.pemuat, k.tMuat, keKereta), keSortir = (p) => H.push(now + k.banSortir / k.lajuBan, muat.masuk, p)
  const periksa = server(k.pemeriksa, k.tPeriksa, keSortir), mesin = server(k.mesinKoper, k.tMesin, (p) => (p.periksa ? periksa.masuk(p) : keSortir(p)))
  const tibaMesin = (p) => mesin.masuk(p)
  // ---------- jalan
  for (const p of P) { for (const key of ['antreCI', 'mulaiCI', 'selesaiCI', 'antreK', 'mulaiK', 'selesaiK', 'gerbang', 'tibaKereta', 'kereta', 'koperTelat']) p[key] = undefined; p.lewat = p.cepat = p.tolak = false; p.sisa = -1; H.push(p.tiba + k.jalan.masuk, p.koper ? masukCI : (q) => H.push(now + k.jalan.keEskalator, eskTurun, q), p) }
  while (H.a.length) { const e = H.pop(); luasCI += nCI * (e.t - now); now = e.t; e.fn(e.x); nEv++ }
  return ringkas(k, P, { puncakCI, puncakK, tungguEsk, M, nEv, luasCI, akhir: now, muatMaks: muat.maks, mesinMaks: mesin.maks, periksaMaks: periksa.maks })
}

const q = (a, x) => a[Math.min(a.length - 1, Math.floor(a.length * x))]
export const urut = (a) => Float64Array.from(a).sort()
export const rata = (a) => { let s = 0; for (const x of a) s += x; return s / a.length }
export function ringkas(k, P, x) {
  const C = P.filter((p) => p.koper), wc = urut(C.map((p) => p.mulaiCI - p.antreCI)), wk = urut(P.filter((p) => !p.tolak).map((p) => p.mulaiK - p.antreK)), T = C.filter((p) => !p.tolak)
  // disalip: ada orang yang datang belakangan tetapi dilayani lebih dulu
  const S = [...C].sort((a, b) => a.antreCI - b.antreCI || a.id - b.id); let min = 1e18, salip = 0
  for (let i = S.length - 1; i >= 0; i--) { if (S[i].mulaiCI > min) salip++; min = Math.min(min, S[i].mulaiCI) }
  // terlambat: tiba di gerbang sesudah tutup, padahal tanpa antre ia sempat ("mepet" = tanpa antre pun terlambat)
  const j = k.jalan, bersih = (p) => p.tiba + j.masuk + (p.koper ? k.gantiOrang + p.ci : 0) + j.keEskalator + j.turun + 4 + k.tLepas * p.lepas + k.tBaki * p.nBaki * p.baki + k.tAmbil * p.ambil + 10 + j.naik + j.keGerbang
  const tutup = (p) => p.berangkat - k.tutupGerbang * 60
  // ditolak di loket juga terlambat, kecuali yang masuk antrean sesudah check-in tutup
  const batasCI = (p) => p.berangkat - k.tutupCheckin * 60
  const telat = P.filter((p) => p.tolak || p.gerbang > tutup(p)), mepet = telat.filter((p) => (p.tolak ? p.antreCI > batasCI(p) : bersih(p) > tutup(p))).length
  const ditolak = C.filter((p) => p.tolak && p.antreCI <= batasCI(p)).length
  const B = T.filter((p) => !p.koperTelat), jalanB = (k.banTurun + k.banSortir) / k.lajuBan
  return {
    n: P.length, nKoper: C.length, ciRata: rata(wc) / 60, ciMed: q(wc, 0.5) / 60, ciP95: q(wc, 0.95) / 60, ciMaks: wc.at(-1) / 60, ciLama20: (100 * wc.filter((w) => w > 1200).length) / wc.length,
    salip: (100 * salip) / C.length, kRata: rata(wk) / 60, kP95: q(wk, 0.95) / 60, kLama10: (100 * wk.filter((w) => w > 600).length) / wk.length, telat: telat.length - mepet, mepet, ditolak, jamTunggu: (rata(wc) * wc.length + rata(wk) * wk.length) / 3600, bagPerjalanan: rata(T.map((p) => p.tibaKereta - p.antreCI)) / 60, diterima: T.length, puncakCI: x.puncakCI, puncakK: x.puncakK, esk: x.tungguEsk,
    jamMeja: k.meja.reduce((a, b) => a + b, 0) / 2, sibukMeja: (100 * x.M.reduce((a, m) => a + m.kerja, 0)) / (1800 * k.meja.reduce((a, b) => a + b, 0)),
    bagTotal: rata(B.map((p) => p.kereta - p.selesaiCI)) / 60, bagKeKereta: rata(T.map((p) => p.tibaKereta - p.selesaiCI)) / 60, bagP95: q(urut(T.map((p) => p.tibaKereta - p.selesaiCI)), 0.95) / 60, bagJalan: jalanB / 60, bagTelat: T.length - B.length,
    muatMaks: x.muatMaks, mesinMaks: x.mesinMaks, periksaMaks: x.periksaMaks, nEv: x.nEv, luasCI: x.luasCI, akhir: x.akhir,
  }
}
export const banyakSeed = (ubah, n = 20) => { const R = []; for (let s = 1; s <= n; s++) R.push(jalankan({ ...ubah, seed: s })); const o = {}; for (const key of Object.keys(R[0])) { const v = urut(R.map((x) => x[key])); o[key] = { m: rata(v), lo: v[0], hi: v.at(-1) } } o.semua = R; return o }
