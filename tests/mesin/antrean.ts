import { expect } from 'vitest'
import { acak, type Acak } from '../../src/mesin/acak'
import { BAWAAN, type Penumpang } from '../../src/mesin/data'
import { jalankan } from '../../src/mesin/simulasi'
import { RATA } from './bantu'

const LAYANAN = 150
/** Tahap sesudah check-in dibuat seketika: tidak memengaruhi antrean check-in, dan ujinya jauh lebih cepat. */
const KEAMANAN_KOSONG = { jalur: 1, tLepas: 0, tBaki: 0, tPindai: 0, tAmbil: 0 }
export const eksponensial: (r: Acak) => number = (r) => -Math.log(1 - r()) * LAYANAN
export const tetap = () => LAYANAN

/** Rata-rata tunggu (dtk) di check-in bila kedatangan Poisson, satu antrean, dan `c` loket. Sekaligus memeriksa hukum Little. */
export function tungguAntrean(c: number, rho: number, seed: number, layanan: (r: Acak) => number, jumlah = 150_000): number {
  const r = acak(seed)
  const laju = (rho * c) / LAYANAN
  let t = 0
  const orang = Array.from({ length: jumlah }, (_, id): Penumpang => {
    t += -Math.log(1 - r()) / laju
    return { id, penerbangan: 0, berangkat: 1e12, tiba: t, koper: true, lamaCheckin: layanan(r), lepas: 1, jumlahBaki: 1, baki: 1, diraba: false, ambil: 1, u: r(), koperDiperiksa: false }
  })
  const pagi = jalankan({ ...BAWAAN, meja: RATA(c), antre: 'satu', gantiOrang: 0, ...KEAMANAN_KOSONG }, orang)
  const tunggu = pagi.perjalanan.reduce((a, o) => a + (o.mulaiCheckin - o.antreCheckin), 0) / jumlah
  // L (luas kurva antrean) = lambda x W (waktu tiap orang)
  const isi = pagi.luasAntreCheckin / pagi.akhir
  expect(Math.abs(isi / ((jumlah / pagi.akhir) * tunggu) - 1)).toBeLessThan(1e-6)
  return tunggu
}

function erlangC(c: number, beban: number): number {
  let jumlah = 0
  let suku = 1
  for (let n = 0; n < c; n++) {
    jumlah += suku
    suku *= beban / (n + 1)
  }
  const x = (suku * c) / (c - beban)
  return x / (jumlah + x)
}

/** 8 ulangan: lolos bila teori ada dalam 3 galat baku dan bedanya paling banyak 3%. */
export function ujiMMc(c: number, rho: number): void {
  const w = Array.from({ length: 8 }, (_, i) => tungguAntrean(c, rho, 1000 * c + 17 * i + 1, eksponensial))
  const m = w.reduce((a, b) => a + b) / 8
  const galatBaku = Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / 7 / 8)
  const teori = (erlangC(c, rho * c) * LAYANAN) / (c - rho * c)
  expect(Math.abs(m - teori)).toBeLessThanOrEqual(3 * galatBaku)
  expect(Math.abs(m / teori - 1)).toBeLessThanOrEqual(0.03)
}
