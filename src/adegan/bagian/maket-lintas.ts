import { acak } from '../../mesin/acak'
import { buatJalan, denah, type Jalan, type Titik } from '../denah'
import { LAJUR_DEPAN } from '../prosedural/rencana-jalan'
import { DEPAN, PUTARAN, SEED } from '../prosedural/terrain'

/**
 * Lalu lintas jalan depan dan waktunya berbagi jalan dengan orang yang menyeberang. Tanpa three.js.
 * Semua kehidupan di luar gedung berulang tiap PUTARAN_LUAR detik suasana (Bingkai.angin), jadi letaknya fungsi murni waktu dan bisa diperiksa seluruhnya.
 */
export const SIKLUS = 40, PUTARAN_LUAR = 3 * SIKLUS
/** Zebra jalan depan (jalan.ts). */
export const ZEBRA = { x: denah.benda('akses-parkir').x1 + 3.2, lebar: 3 } as const
/** Orang boleh menyeberang pada [0, LAMA_SEBERANG) tiap siklus; mobil sudah diminta berhenti AWAL_MERAH detik sebelumnya. */
export const LAMA_SEBERANG = 12
const AWAL_MERAH = 3.2
const merah = (t: number) => (t + AWAL_MERAH) % SIKLUS < LAMA_SEBERANG + AWAL_MERAH

/** Jalan depan: masuk di tepi barat maket, putar balik di bundaran (lalu lintas kiri), keluar di tepi yang sama. */
export const LINTAS: Jalan = (() => {
  const { x, z } = PUTARAN, r = 5.7, a = (-115 * Math.PI) / 180, [masuk, keluar] = LAJUR_DEPAN as unknown as [{ z: number }, { z: number }], s = masuk.z - z
  const P = [r * Math.cos(a), r * Math.sin(a)] as const, kx = P[0] + (Math.sin(a) * (s - P[1])) / -Math.cos(a), awal = 2 * kx - P[0]
  const lengkung = Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return [u * u * awal + 2 * u * t * kx + t * t * P[0], (u * u + 2 * u * t) * s + t * t * P[1]] as const })
  const putar = Array.from({ length: 23 }, (_, i) => { const q = a + ((i + 1) / 24) * -2 * a; return [r * Math.cos(q), r * Math.sin(q)] as const })
  return buatJalan('lintas-depan', 'T', 3, 0, [[DEPAN.x0, masuk.z], ...[...lengkung, ...putar, ...[...lengkung].reverse().map(([u, v]) => [u, -v] as const)].map(([u, v]) => [x + u, z + v] as const), [DEPAN.x0, keluar.z]])
})()

/** Yang berangkat tiap siklus: detiknya, dan apakah itu bus. */
const BERANGKAT = [{ mula: 3, bus: false }, { mula: 12, bus: false }, { mula: 22, bus: true }, { mula: 31, bus: false }] as const
const HALUS = 5, DT = 1 / HALUS
export const PANJANG_MOBIL = 4.8, PANJANG_BUS = 9.8
const LAJU = 5.2, LAJU_PUTAR = 3.3, CEPAT = 1.1, REM = 1.4, JARAK = 2.4, SELANG = 1.1
/** Jarak tempuh tiap 0,2 detik sejak masuk, untuk keempat keberangkatan. Pengemudi menjaga jarak dan memberi jalan di zebra. */
const jejak: readonly Float32Array[] = (() => {
  const L = LINTAS.panjang, q: Titik = { x: 0, z: 0, arah: 0 }, garis: number[] = [], belok = [L, 0]
  for (let d = 0; d < L; d += 0.1) {
    LINTAS.titik(d, q)
    if (Math.abs(q.x - ZEBRA.x) < 0.06 && garis.length < 2 && (!garis.length || d - garis[0]! > 5)) garis.push(d)
    if (Math.abs(Math.sin(q.arah)) > 0.12) { belok[0] = Math.min(belok[0]!, d); belok[1] = Math.max(belok[1]!, d) }
  }
  const ada: { k: number; mula: number; d: number; v: number; p: number; isi: number[] }[] = [], hasil: Float32Array[] = []
  const SIKLUS_UJI = 5 // sesudah beberapa siklus keadaannya berulang
  for (let n = 0; n < (SIKLUS_UJI + 3) * SIKLUS * HALUS; n++) {
    const t = n / HALUS
    BERANGKAT.forEach((b, k) => { if (n % (SIKLUS * HALUS) === b.mula * HALUS) ada.push({ k, mula: n, d: 0, v: LAJU, p: b.bus ? PANJANG_BUS : PANJANG_MOBIL, isi: [] }) })
    ada.forEach((m, i) => {
      m.isi.push(m.d)
      const bebas = m.d > belok[1]! ? LAJU : m.d > belok[0]! ? LAJU_PUTAR : Math.min(LAJU, Math.sqrt(LAJU_PUTAR ** 2 + 2 * 0.8 * (belok[0]! - m.d)))
      let sela = Infinity, beda = 0
      const depan = ada[i - 1]
      if (depan) { sela = depan.d - m.d - (depan.p + m.p) / 2; beda = m.v - depan.v }
      if (merah(t)) for (const g of garis) { const s = g - ZEBRA.lebar / 2 - 0.4 - m.p / 2 - m.d; if (s > -0.6 && (m.v * m.v) / (2 * 2.4) <= s + 0.6 && s < sela) { sela = s + JARAK - 0.5; beda = m.v } }
      const ingin = JARAK + Math.max(0, m.v * SELANG + (m.v * beda) / (2 * Math.sqrt(CEPAT * REM))), a = CEPAT * (1 - (m.v / bebas) ** 4 - (sela < 1e3 ? (ingin / Math.max(sela, 0.3)) ** 2 : 0))
      const v = Math.max(0, m.v + Math.max(-3.2, a) * DT); m.d += ((m.v + v) / 2) * DT; m.v = v
    })
    while (ada.length && ada[0]!.d > L) { const m = ada.shift()!; if (Math.floor(m.mula / (SIKLUS * HALUS)) === SIKLUS_UJI) hasil[m.k] = Float32Array.from([...m.isi, L]) }
  }
  return hasil
})()

/** Satu kendaraan yang lewat sekali tiap PUTARAN_LUAR. */
export interface Lalu { mula: number; jenis: number; warna: number }
export function buatLalu(seed = SEED, banyakWarna = 25): Lalu[] {
  const r = acak(seed + 11), h: Lalu[] = []
  for (let s = 0; s < PUTARAN_LUAR / SIKLUS; s++) for (const b of BERANGKAT) h.push({ mula: s * SIKLUS + b.mula, jenis: b.bus ? 4 : Math.floor(r() * 4), warna: Math.floor(r() * banyakWarna) })
  return h
}
/** Jarak di LINTAS pada `waktu`, atau -1 bila tidak sedang lewat. */
export function jarakLalu(l: Lalu, waktu: number): number {
  const s = (((waktu - l.mula) % PUTARAN_LUAR) + PUTARAN_LUAR) % PUTARAN_LUAR, J = jejak[BERANGKAT.findIndex((b) => b.mula === l.mula % SIKLUS)]!, i = Math.floor(s * HALUS)
  return i + 1 >= J.length ? -1 : J[i]! + (J[i + 1]! - J[i]!) * (s * HALUS - i)
}
