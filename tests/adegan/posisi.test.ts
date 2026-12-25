import { describe, expect, test } from 'vitest'
import { denah } from '../../src/adegan/denah'
import { buatPosisi, garisAntre, isiPosisi, KLIP, laporanKecepatan, MAKS_ORANG, siapkanPosisi, type PosisiOrang } from '../../src/adegan/posisi'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali, type Rekaman } from '../../src/mesin/tipe'

let s = 11
const acak = () => (s = (s * 16807) % 2147483647) / 2147483647
const kasus: [string, Kendali][] = [
  ['banyak', KENDALI_AWAL], ['satu', { ...KENDALI_AWAL, antrean: 'satu' }], ['perbaikan', KENDALI_PERBAIKAN],
  ['gelombang', { ...KENDALI_AWAL, jadwal: 'gelombang' }], ['4 jalur 4 baki', { ...KENDALI_PERBAIKAN, jalur: 4, baki: 4 }],
]
const berat: [string, Kendali][] = [
  ['1 jalur', { ...KENDALI_AWAL, jalur: 1 }], ['140% 4 loket', { ...KENDALI_AWAL, penumpangPersen: 140, loket: 4 }], ['140% 4 loket satu', { ...KENDALI_AWAL, penumpangPersen: 140, loket: 4, antrean: 'satu' }],
]
const antre = (r: Rekaman, i: number, t: number) => {
  const w = r.waktu
  if (w['antre-checkin'][i]! <= t && t < w.checkin[i]!) return r.kendali.antrean === 'satu' ? 1 : 10 + r.loket[i]!
  if (w['antre-keamanan'][i]! <= t && t < w.baki[i]!) return 2
  if (w.pindai[i]! <= t && t < w.ambil[i]!) return 30 + r.jalur[i]!
  return 0
}
/** Jarak terdekat dua orang yang tampak dan mengantre di antrean yang sama. */
function terdekat(r: Rekaman, t: number, o: PosisiOrang) {
  let d = Infinity
  for (let a = 0; a < o.jumlah; a++) {
    const q = o.larut[a]! > 0.5 ? antre(r, o.orang[a]!, t) : 0
    if (q) for (let b = a + 1; b < o.jumlah; b++) if (o.larut[b]! > 0.5 && o.lantai[a] === o.lantai[b] && Math.abs(o.x[a]! - o.x[b]!) < 1 && antre(r, o.orang[b]!, t) === q) d = Math.min(d, Math.hypot(o.x[a]! - o.x[b]!, o.z[a]! - o.z[b]!))
  }
  return d
}
const PADAT = denah.semuaBenda.filter((b) => b.l !== 'T' && b.h > 0 && b.m !== 'cadangan' && b.m !== 'eskalator' && !b.id.startsWith('kursi'))

describe.each([...kasus, ...berat])('%s', (nama, kendali) => {
  test.each(nama.includes('%') || nama === '1 jalur' ? [16] : [1, 2, 16])('seed %i', (seed) => {
    const r = buatRekaman(kendali, seed), o = buatPosisi(), o2 = buatPosisi()
    let dekat = Infinity, tembus = '', beda = 0, penuh = 0
    const pada = Array.from({ length: 500 }, () => acak() * Math.min(r.akhir, 22000))
    const jejak: number[] = []
    for (const t of pada) {
      isiPosisi(r, t, o)
      penuh = Math.max(penuh, o.jumlah)
      dekat = Math.min(dekat, terdekat(r, t, o))
      let h = o.jumlah
      for (let k = 0; k < o.jumlah; k++) {
        h += o.x[k]! * 3 + o.z[k]! * 7 + o.arah[k]! + o.y[k]!
        if (!Number.isFinite(h)) throw new Error(`bukan angka, orang ${o.orang[k]} t ${t}`)
        for (const b of PADAT) if ((b.l === 'L1') === (o.lantai[k] === 1) && o.lantai[k] !== 3 && o.y[k] === 0 && o.x[k]! > b.x0 + 0.02 && o.x[k]! < b.x1 - 0.02 && o.z[k]! > b.z0 + 0.02 && o.z[k]! < b.z1 - 0.02) tembus ||= `${b.id} orang ${o.orang[k]} t ${t} x ${o.x[k]} z ${o.z[k]}`
      }
      jejak.push(h)
    }
    // Mundur: urutan terbalik memberi posisi yang sama persis
    for (let k = pada.length - 1; k >= 0; k--) {
      isiPosisi(r, pada[k]!, o2)
      let h = o2.jumlah
      for (let m = 0; m < o2.jumlah; m++) h += o2.x[m]! * 3 + o2.z[m]! * 7 + o2.arah[m]! + o2.y[m]!
      if (h !== jejak[k]) beda++
    }
    expect(tembus).toBe('')
    expect(beda).toBe(0)
    expect(dekat).toBeGreaterThan(0.35)
    if (!nama.includes('%')) expect(penuh).toBeLessThan(MAKS_ORANG)
  })
})

describe.each([...kasus, ...berat])('tanpa lompatan: %s', { timeout: 60_000 }, (_, kendali) => {
  test('selang 0,5 detik', () => {
    const r = buatRekaman(kendali, 16), a = buatPosisi(), b = buatPosisi(), ke = new Int32Array(r.jumlah)
    let lompat = 0, contoh = '', hilang = ''
    for (let t0 = 600; t0 < 20000; t0 += 1900) {
      isiPosisi(r, t0, a)
      let lama = a, baru = b
      for (let t = t0 + 0.5; t < t0 + 200; t += 0.5) {
        isiPosisi(r, t, baru)
        ke.fill(-1)
        for (let k = 0; k < baru.jumlah; k++) ke[baru.orang[k]!] = k
        for (let k = 0; k < lama.jumlah; k++) {
          const m = ke[lama.orang[k]!]!
          if (m < 0) { if (lama.larut[k]! > 0.7) hilang ||= `orang ${lama.orang[k]} t ${t}`; continue }
          const ya = lama.y[k]! + (lama.lantai[k] === 1 ? 0 : 7), yb = baru.y[m]! + (baru.lantai[m] === 1 ? 0 : 7)
          const d = Math.hypot(lama.x[k]! - baru.x[m]!, lama.z[k]! - baru.z[m]!, ya - yb)
          if (d > lompat) { lompat = d; contoh = `orang ${lama.orang[k]} t ${t} dari ${lama.x[k]},${lama.z[k]} ke ${baru.x[m]},${baru.z[m]}` }
        }
        ;[lama, baru] = [baru, lama]
      }
    }
    expect(hilang).toBe('')
    expect(lompat, contoh).toBeLessThan(1.1)
  })
})

test('garis antre, duduk, dan kecepatan', () => {
  const r = buatRekaman(KENDALI_AWAL, 16), o = buatPosisi()
  expect(garisAntre(r).map((g) => g.id)).toContain('keamanan')
  isiPosisi(r, 7000, o)
  const kursi = new Set<string>()
  let duduk = 0
  for (let k = 0; k < o.jumlah; k++) if (o.klip[k] === KLIP.duduk || o.klip[k] === KLIP.dudukPonsel) { duduk++; kursi.add(`${o.x[k]!.toFixed(2)},${o.z[k]!.toFixed(2)}`) }
  expect(duduk).toBeGreaterThan(50)
  expect(kursi.size).toBe(duduk)
  for (const k of laporanKecepatan(r)) expect(k.gambar / k.orang, k.garis).toBeLessThan(0.1)
})

test('isiPosisi ≤ 1 ms', () => {
  for (const k of [KENDALI_AWAL, { ...KENDALI_AWAL, antrean: 'satu' as const }]) {
    const r = buatRekaman(k, 16), o = buatPosisi(), lama: number[] = []
    const a = performance.now()
    siapkanPosisi(r)
    const susun = performance.now() - a
    for (let n = 0; n < 1000; n++) { const m = performance.now(); isiPosisi(r, 3000 + n * 10, o); lama.push(performance.now() - m) }
    lama.sort((x, y) => x - y)
    console.log(`susun ${susun.toFixed(1)} ms, isiPosisi median ${lama[500]!.toFixed(3)} p95 ${lama[950]!.toFixed(3)} ms`)
    console.table(laporanKecepatan(r))
    expect(lama[500]!).toBeLessThan(1)
  }
})

/*
 * Tidak ada yang hilang diam-diam: jumlah + sisa = yang ada di terminal menurut rekaman (tiba sampai naik-pesawat).
 * Pengecualian yang disengaja:
 *  1. Terlambat (naik-pesawat NaN): di rekaman tidak pernah pergi; di gambar tetap di zona-terlambat, atau dihitung sebagai sisa bila tempatnya habis.
 *  2. Baru lewat naik-pesawat atau batas nomor 1: boleh masih tampak sebentar, karena lewat pintu gate satu per satu.
 */
describe.each([...kasus, ...berat])('jumlah + sisa: %s', { timeout: 60_000 }, (nama, kendali) => {
  test.each([MAKS_ORANG, 150])('larik %i orang', (maks) => {
    const r = buatRekaman(kendali, 16), o = buatPosisi(maks), w = r.waktu, tampak = new Set<number>()
    let penuh = 0, telatPergi = 0
    for (let n = 0; n < 400; n++) {
      const t = acak() * Math.min(r.akhir, 30000)
      isiPosisi(r, t, o)
      tampak.clear()
      for (let k = 0; k < o.jumlah; k++) tampak.add(o.orang[k]!)
      expect(tampak.size).toBe(o.jumlah)
      const sisa = o.sisa.reduce((a, s) => a + s.orang, 0)
      let ada = 0, masih = 0, tersembunyi = 0
      for (let i = 0; i < r.jumlah; i++) {
        const pergi = Number.isNaN(w['naik-pesawat'][i]!) ? Infinity : w['naik-pesawat'][i]!
        if (w.tiba[i]! <= t && t < pergi) { ada++; if (!tampak.has(i)) tersembunyi++ }
        else if (tampak.has(i)) { masih++; expect(t).toBeGreaterThanOrEqual(pergi); telatPergi = Math.max(telatPergi, t - pergi) }
      }
      // Yang tersembunyi tepat sama dengan sisa; bila larik penuh, sisa boleh memuat yang baru lewat waktu pergi
      if (o.jumlah < maks) expect(sisa, `t ${t}`).toBe(tersembunyi)
      else { penuh++; expect(sisa).toBeGreaterThanOrEqual(tersembunyi); expect(sisa - tersembunyi).toBeLessThan(40) }
      expect(o.jumlah + sisa - masih).toBeGreaterThanOrEqual(ada)
    }
    if (maks === 150) expect(penuh).toBeGreaterThan(0)
    expect(telatPergi, nama).toBeLessThan(180)
  })
})

test('140%: orang di atas batas 1.000 masuk sisa', () => {
  const r = buatRekaman({ ...KENDALI_AWAL, penumpangPersen: 140, loket: 4, jalur: 1 }, 16), o = buatPosisi(), semua = buatPosisi(2000)
  let terbanyak = 0
  for (let t = 0; t < 30000; t += 100) {
    const a = isiPosisi(r, t, o) + o.sisa.reduce((x, s) => x + s.orang, 0), b = isiPosisi(r, t, semua) + semua.sisa.reduce((x, s) => x + s.orang, 0)
    expect(a).toBe(b)
    terbanyak = Math.max(terbanyak, semua.jumlah)
  }
  console.log('140%, 4 loket, 1 jalur: paling banyak tampak', terbanyak)
})
