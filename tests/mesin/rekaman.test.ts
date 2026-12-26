import { expect, test, vi } from 'vitest'
import temuan from '../../docs/temuan.json'
import { BAWAAN } from '../../src/mesin/data'
import { buatRekaman } from '../../src/mesin/rekaman'
import { URUTAN_BUKA } from '../../src/mesin/tetapan'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Kendali, type Rekaman, type TahapKoper, type TahapPenumpang } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

const TAHAP: TahapPenumpang[] = ['tiba', 'antre-checkin', 'checkin', 'turun', 'antre-keamanan', 'baki', 'pindai', 'ambil', 'naik', 'tunggu', 'naik-pesawat']
const TAHAP_KOPER: TahapKoper[] = ['serah', 'turun-konveyor', 'pindai-koper', 'sortir', 'kereta']
const kasus: Record<string, Kendali> = {
  awal: KENDALI_AWAL,
  perbaikan: KENDALI_PERBAIKAN,
  'antrean tunggal': { ...KENDALI_AWAL, antrean: 'satu' },
  'gelombang saja': { ...KENDALI_AWAL, jadwal: 'gelombang' },
  '1 jalur 1 baki': { ...KENDALI_AWAL, jalur: 1, baki: 1 },
  '140% empat loket': { ...KENDALI_AWAL, penumpangPersen: 140, loket: 4, jadwal: 'gelombang' },
  '140% semua terbuka': { ...KENDALI_PERBAIKAN, penumpangPersen: 140, loket: 8, jalur: 4, baki: 4 },
  '70%': { ...KENDALI_AWAL, penumpangPersen: 70 },
}

function hitungMundur(r: Rekaman): number {
  let mundur = 0
  for (const [tahap, waktu] of [[TAHAP, r.waktu], [TAHAP_KOPER, r.waktuKoper]] as [string[], Record<string, Float32Array>][])
    for (let i = 0; i < r.jumlah; i++) {
      let sebelum = -Infinity
      for (const x of tahap) {
        const t = waktu[x][i]
        if (Number.isNaN(t)) continue
        if (t < sebelum) mundur++
        sebelum = t
      }
    }
  return mundur
}

/** Banyaknya pasangan yang menempati tempat sama pada saat sama. */
function hitungBentrok(r: Rekaman, tempat: (i: number) => number, masuk: Float32Array, keluar: Float32Array): number {
  const perTempat = new Map<number, number[]>()
  for (let i = 0; i < r.jumlah; i++) if (tempat(i) >= 0) perTempat.set(tempat(i), [...(perTempat.get(tempat(i)) ?? []), i])
  let bentrok = 0
  for (const orang of perTempat.values()) {
    orang.sort((a, b) => masuk[a] - masuk[b])
    for (let k = 1; k < orang.length; k++) if (masuk[orang[k]] < keluar[orang[k - 1]]) bentrok++
  }
  return bentrok
}

const semuaDalam = (a: Int8Array, min: number, maks: number) => a.every((x) => x >= min && x <= maks)

test.each(Object.entries(kasus))('%s: urut, lengkap, tempat tidak dipakai ganda', (_, kendali) => {
  for (const seed of [16, 1, 2, 3, 4, 5]) {
    const r = buatRekaman(kendali, seed)
    const w = r.waktu
    expect(r.jumlah).toBe(8 * Math.round(1.53 * kendali.penumpangPersen))
    expect(hitungMundur(r)).toBe(0)

    // Tidak ada yang hilang: semua sampai gate, kecuali yang ditolak di loket; tahap yang dilewati hanya check-in (tanpa koper)
    for (const t of TAHAP) if (!['antre-checkin', 'checkin', 'naik-pesawat'].includes(t)) expect(w[t].every((x, i) => (r.ditolak[i] && !['tiba', 'turun'].includes(t) ? Number.isNaN(x) : x >= 0)), t).toBe(true)
    for (let i = 0; i < r.jumlah; i++) {
      const berkoper = r.loket[i] >= 0
      if (!(berkoper === w.checkin[i] >= 0 && berkoper === w['antre-checkin'][i] >= 0 && (berkoper && !r.ditolak[i]) === r.waktuKoper.sortir[i] >= 0)) throw new Error(`koper orang ${i} tidak konsisten`)
      if (r.terlambat[i] && !Number.isNaN(w['naik-pesawat'][i])) throw new Error(`orang ${i} terlambat tetapi naik pesawat`)
      if (berkoper && URUTAN_BUKA.indexOf(r.loket[i]) >= r.loketBuka[Math.min(11, Math.floor(w.checkin[i] / 1800))]) throw new Error(`orang ${i} dilayani di loket tutup`)
    }

    const lewat = (a: Int8Array) => a.filter((_, i) => !r.ditolak[i])
    expect(semuaDalam(lewat(r.jalur), 0, kendali.jalur - 1)).toBe(true)
    expect(semuaDalam(lewat(r.tempatBaki), 0, kendali.baki - 1)).toBe(true)
    expect(semuaDalam(lewat(r.tempatAmbil), 0, 3)).toBe(true)
    expect(hitungBentrok(r, (i) => r.loket[i], w.checkin, w.turun)).toBe(0)
    expect(hitungBentrok(r, (i) => (r.ditolak[i] ? -1 : r.jalur[i] * 10 + r.tempatBaki[i]), w.baki, w.pindai)).toBe(0)
    expect(hitungBentrok(r, (i) => (r.ditolak[i] ? -1 : r.jalur[i] * 10 + r.tempatAmbil[i]), w.ambil, w.naik)).toBe(0)
  }
})

test('seed contoh cocok dengan hariContoh di temuan.json', () => {
  const contoh = temuan._info.hariContoh
  const jumlahTerlambat = (k: Kendali) => buatRekaman(k).terlambat.reduce((a, b) => a + b, 0)
  expect(buatRekaman(KENDALI_AWAL).seed).toBe(contoh.seed)
  expect(jumlahTerlambat(KENDALI_AWAL)).toBe(contoh.awal.telat)
  expect(jumlahTerlambat({ ...KENDALI_AWAL, jadwal: 'gelombang' })).toBe(contoh.jadwal.telat)
  expect(jumlahTerlambat(KENDALI_PERBAIKAN)).toBe(contoh.semua.telat)
})

test('check-in tutup 30 menit sebelum terbang: ditolak bila baru dipanggil sesudahnya, tidak pernah sebelumnya, dan kopernya tidak masuk', () => {
  let ditolak = 0
  for (const seed of [1, 2, 3]) {
    const r = buatRekaman(KENDALI_AWAL, seed), w = r.waktu
    for (let i = 0; i < r.jumlah; i++) {
      if (r.loket[i] < 0) { expect(r.ditolak[i]).toBe(0); continue }
      const batas = (BAWAAN.terbang[r.penerbangan[i]] - BAWAAN.tutupCheckin) * 60
      // Rekaman memakai bilangan 32 bit, jadi yang tepat di batas dilewati
      if (Math.abs(w.checkin[i] - batas) > 0.01) expect(!!r.ditolak[i], `seed ${seed} orang ${i}`).toBe(w.checkin[i] > batas)
      if (!r.ditolak[i]) continue
      ditolak++
      expect(w.turun[i] - w.checkin[i]).toBeCloseTo(BAWAAN.gantiOrang + BAWAAN.tTolak, 1)
      expect(w['naik-pesawat'][i]).toBeNaN(); expect(r.waktuKoper.serah[i]).toBeNaN()
    }
  }
  expect(ditolak).toBeGreaterThan(50)
})

test('Coba: X-ray kedua dan ban dua kali lebih cepat mengubah rekaman dengan orang yang sama', () => {
  const kendali: Kendali = { ...KENDALI_AWAL, jadwal: 'gelombang' }
  const dasar = buatRekaman(kendali)
  const coba = buatRekaman(kendali, undefined, { xray: 2, ban: 2 })
  expect(coba.waktu.tiba).toEqual(dasar.waktu.tiba)
  expect(coba.waktu.pindai).not.toEqual(dasar.waktu.pindai)
  expect(hitungMundur(coba)).toBe(0)
  // Koper yang tidak perlu menunggu mesin periksa
  const lama = (r: Rekaman) => Math.min(...[...r.waktuKoper['pindai-koper']].map((x, i) => x - r.waktuKoper['turun-konveyor'][i]).filter((x) => x >= 0))
  expect(lama(dasar)).toBeCloseTo(80, 2)
  expect(lama(coba)).toBeCloseTo(40, 2)
})
