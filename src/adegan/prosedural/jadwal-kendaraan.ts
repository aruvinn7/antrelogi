import { acak } from '../../mesin/acak'
import { LAJUR_LAYANG, TEPI_MAKET } from '../bagian/jalan'

/** Jenis 0-3 mobil, 4 bus. Semua waktu detik simulasi. */
export interface Kendaraan { jenis: number; warna: number; orang: number; pertama: number; akhir: number; berhenti: number; pergi: number; z: number; petak: number }
export interface Letak { x: number; z: number; arah: number; larut: number; diam: boolean }

/** Laju di jalan layang (m per detik simulasi): lambat supaya pada 30x terlihat 24 m per detik layar. */
export const LAJU = 0.8
const BELOK = 7, JEDA_AWAL = 8, JEDA_AKHIR = 12, TINGGAL = 240, PANJANG = [4.66, 4.46, 4.82, 4.66, 9.8] as const, SELA = 2.2
/** 11 petak mobil lalu 1 petak bus; jarak 8,4 m cukup untuk masuk dan keluar tanpa menyentuh tetangga. */
export const PETAK_Z = [...Array.from({ length: 11 }, (_, i) => -51 + i * 8.4), 47] as const
const PETAK_BUS = 11
const halus = (k: number) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t) }

/** Letak kendaraan pada waktu t; false bila tidak tampak. */
export function letakKendaraan(k: Kendaraan, t: number, keluar: Letak): boolean {
  const { awal, akhir } = TEPI_MAKET, { turun, datang, pergi } = LAJUR_LAYANG, d = t < k.berhenti ? (k.berhenti - t) * LAJU : t > k.pergi ? (t - k.pergi) * LAJU : 0
  const setengah = PANJANG[k.jenis]! / 2
  keluar.diam = d === 0; keluar.arah = -Math.PI / 2
  if (t <= k.pergi) { keluar.z = k.z - d; keluar.x = turun + (datang - turun) * halus(d / BELOK) } else { keluar.z = k.z + d; keluar.x = turun + (datang - turun) * halus(d / BELOK) + (pergi - datang) * halus((d - BELOK) / 9) }
  if (keluar.z < awal + setengah || keluar.z > akhir - setengah) return false
  keluar.larut = Math.max(0, 1 - Math.min(keluar.z - awal - setengah, akhir - setengah - keluar.z) / 3)
  // moncong sedikit mengikuti gerak menyamping
  const u = d / BELOK, serong = u > 0 && u < 1 ? 6 * u * (1 - u) * 0.16 : 0
  keluar.arah += t < k.berhenti ? serong : -serong
  return true
}

interface Fase { fase: number; z: number; setengah: number }
/**
 * Kendaraan disusun DARI penumpang, jadi tidak mengubah angka: mobil 1-3 orang yang tiba dalam 40 detik, dan tiap 15 menit satu bus berisi
 * paling banyak 12 orang dalam 120 detik. Berhenti sedikitnya 8 detik sebelum orang pertama dan pergi paling cepat 12 detik sesudah yang terakhir.
 * Bila petak tidak dibutuhkan, kendaraan menunggu lebih lama supaya tidak berkedip pada 120x.
 * Semua kendaraan melaju sama cepat, jadi dua kendaraan di satu lajur tidak bertabrakan selama fase (t - z/laju) mereka cukup berjauhan.
 */
export function susunKendaraan(tiba: ArrayLike<number>, seed = 7): Kendaraan[] {
  const urut = Array.from(tiba).filter((v) => !Number.isNaN(v)).sort((a, b) => a - b), r = acak(seed), hasil: Kendaraan[] = []
  const datang: Fase[] = [], pergi: Fase[] = [], isi: (Kendaraan | null)[] = PETAK_Z.map(() => null), kosong: number[] = PETAK_Z.map(() => -Infinity)
  const cukup = (a: Fase, b: Fase) => Math.abs(a.fase - b.fase) * LAJU >= a.setengah + b.setengah + SELA
  const ekor = (l: Fase[], fase: number, f: (q: Fase) => boolean) => { for (let i = l.length - 1; i >= 0 && l[i]!.fase > fase - 900; i--) if (!f(l[i]!)) return false; return true }
  /** Kunci saat pergi untuk penghuni petak, paling lambat `batas`. */
  const lepas = (p: number, batas: number): boolean => {
    const k = isi[p]; if (!k) return true
    const awal = k.akhir + JEDA_AKHIR, s = PANJANG[k.jenis]! / 2
    for (let t = Math.min(batas, awal + TINGGAL); t >= awal; t -= 2) {
      const f: Fase = { fase: t - k.z / LAJU, z: k.z, setengah: s }
      // berjarak dari semua yang pergi, dan dari yang datang menuju petak yang sama atau lebih jauh karena lajurnya diseberangi
      if (ekor(pergi, f.fase, (q) => cukup(q, f)) && ekor(datang, f.fase, (q) => q.z < k.z || cukup(q, f))) { k.pergi = t; pergi.push(f); pergi.sort((a, b) => a.fase - b.fase); isi[p] = null; kosong[p] = t + (BELOK + 3) / LAJU; return true }
    }
    return false
  }
  let i = 0, busBerikut = urut[0] ?? 0
  while (i < urut.length) {
    const pertama = urut[i]!, bus = pertama >= busBerikut, maks = bus ? 12 : 1 + Math.floor(r() * 3), rentang = bus ? 120 : 40
    let j = i + 1; while (j < urut.length && j - i < maks && urut[j]! - pertama <= rentang) j++
    const orang = j - i, jenis = bus ? 4 : ((q) => (q < 0.3 ? 0 : q < 0.55 ? 1 : q < 0.85 ? 2 : 3))(r()), akhir = urut[j - 1]!, s = PANJANG[jenis]! / 2
    if (bus) busBerikut = pertama + 900
    // yang sudah lama menunggu dilepas supaya petaknya siap
    for (let p = 0; p < isi.length; p++) if (isi[p] && isi[p]!.akhir + JEDA_AKHIR + TINGGAL < pertama - 260) lepas(p, Infinity)
    const calon = bus ? [PETAK_BUS] : PETAK_Z.map((_, p) => p).filter((p) => p !== PETAK_BUS)
    // utamakan petak kosong terdekat ke pintu, lalu penghuni yang paling lama selesai
    const nilai = calon.map((p) => ({ p, n: (isi[p] ? 1e6 + isi[p]!.akhir * 50 : 0) + Math.abs(PETAK_Z[p]! - 6) + r() * 14 })).sort((a, b) => a.n - b.n)
    let jadi: Kendaraan | null = null
    cari: for (let lebih = 0; lebih <= 90; lebih += 3) for (const { p } of nilai) {
      const berhenti = pertama - JEDA_AWAL - lebih, z = PETAK_Z[p]!, f: Fase = { fase: berhenti - z / LAJU, z, setengah: s }, masuk = berhenti - (BELOK + 3) / LAJU
      const huni = isi[p]
      if (huni ? huni.akhir + JEDA_AKHIR + (BELOK + 3) / LAJU > masuk : kosong[p]! > masuk) continue
      if (!ekor(datang, f.fase, (q) => cukup(q, f)) || !ekor(pergi, f.fase, (q) => q.z > z || cukup(q, f))) continue
      if (huni && !lepas(p, masuk - (BELOK + 3) / LAJU)) continue
      if (!ekor(pergi, f.fase, (q) => q.z > z || cukup(q, f))) continue
      jadi = { jenis, warna: Math.floor(r() * 25), orang, pertama, akhir, berhenti, pergi: Infinity, z, petak: p }
      isi[p] = jadi; datang.push(f); datang.sort((a, b) => a.fase - b.fase); hasil.push(jadi); break cari
    }
    // jalan penuh: ikut kendaraan yang sedang berhenti
    if (!jadi) { const t = isi.filter((k): k is Kendaraan => !!k && k.berhenti <= pertama - JEDA_AWAL).sort((a, b) => a.orang - b.orang)[0] ?? hasil[hasil.length - 1]!; t.orang += orang; t.akhir = Math.max(t.akhir, akhir) }
    i = j
  }
  for (let p = 0; p < isi.length; p++) for (let b = 0; isi[p] && b < 20; b++) if (!lepas(p, Infinity)) isi[p]!.akhir += 30
  return hasil
}
