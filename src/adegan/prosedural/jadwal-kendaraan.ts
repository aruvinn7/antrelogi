import { acak } from '../../mesin/acak'
import { LAJUR_LAYANG, TEPI_MAKET } from '../bagian/jalan'

/** Jenis 0-3 mobil, 4 bus. Semua waktu detik simulasi. */
export interface Kendaraan { jenis: number; warna: number; orang: number; pertama: number; akhir: number; berhenti: number; pergi: number; z: number; petak: number }
export interface Letak { x: number; z: number; arah: number; larut: number; diam: boolean }

/** Laju di jalan layang (m/dtk), sama dengan lalu lintas jalan bawah. */
export const LAJU = 5
/** Lama mengerem sampai berhenti dan lama menambah laju sampai penuh (dtk). */
const REM = 4.4, GAS = 5
const BELOK = 6.5, JEDA_AWAL = 8, JEDA_AKHIR = 12, PANJANG = [4.66, 4.46, 4.82, 4.66, 9.8] as const, SELA = 6.5
/** Setengah jarak sumbu roda. */
const SUMBU = [1.4, 1.35, 1.4, 1.4, 2.8] as const
/** Setelah penumpang terakhir turun, mobil masih menurunkan barang dan berpamitan selama ini (dtk); petak yang dibutuhkan dikosongkan lebih cepat. */
const TINGGAL_MIN = 130, TINGGAL_MAKS = 290
/** 11 petak mobil lalu 1 petak bus; jarak 8,4 m cukup untuk masuk dan keluar tanpa menyentuh tetangga. */
export const PETAK_Z = [...Array.from({ length: 11 }, (_, i) => -51 + i * 8.4), 47] as const
const PETAK_BUS = 11
const halus = (k: number) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t) }
/** Jarak dari tempat berhenti pada `t` detik sebelum berhenti atau sesudah berangkat; lajunya naik halus dari 0 ke LAJU selama `lama`. */
const jarak = (t: number, lama: number) => { if (t >= lama) return LAJU * (t - lama / 2); const u = t / lama; return LAJU * lama * u * u * u * (1 - u / 2) }
/** Lama menempuh 14 m terakhir atau pertama: sepanjang itu mobil masih menyeberangi lajur di samping petaknya. */
const LAMA_MASUK = REM / 2 + 14 / LAJU, LAMA_KELUAR = GAS / 2 + 14 / LAJU

/** Letak kendaraan pada waktu t; false bila tidak tampak. */
export function letakKendaraan(k: Kendaraan, t: number, keluar: Letak): boolean {
  const { awal, akhir } = TEPI_MAKET, { turun, datang, pergi } = LAJUR_LAYANG, tiba = t < k.berhenti, d = tiba ? jarak(k.berhenti - t, REM) : t > k.pergi ? jarak(t - k.pergi, GAS) : 0
  const setengah = PANJANG[k.jenis]! / 2, s = SUMBU[k.jenis]!, z = tiba ? k.z - d : k.z + d
  keluar.diam = d === 0; keluar.larut = 0
  if (z < awal + setengah || z > akhir - setengah) return false
  // kedua sumbu roda mengikuti garis yang sama; badan mobil terletak di antara keduanya, jadi moncongnya searah belokan
  const x = (q: number) => turun + (datang - turun) * halus((q - s) / BELOK) + (tiba ? 0 : (pergi - datang) * halus((q - s - BELOK - 1) / 14)), a = x(d + s), b = x(d - s), depan = tiba ? b : a, belakang = tiba ? a : b
  keluar.x = (a + b) / 2; keluar.z = z; keluar.arah = Math.atan2(-2 * s, depan - belakang)
  keluar.larut = Math.max(0, 1 - Math.min(z - awal - setengah, akhir - setengah - z) / 3)
  return true
}

interface Fase { fase: number; z: number; setengah: number }
/**
 * Kendaraan disusun DARI penumpang, jadi tidak mengubah angka: mobil 1-3 orang yang tiba dalam 40 detik, dan tiap 15 menit satu bus berisi
 * paling banyak 12 orang dalam 120 detik. Berhenti sedikitnya 8 detik sebelum orang pertama dan pergi paling cepat 12 detik sesudah yang terakhir.
 * Di jalan semua kendaraan melaju sama cepat, jadi dua kendaraan di satu lajur tidak bertabrakan selama fase (t - z/laju) mereka cukup berjauhan.
 * Fase dihitung dari bagian yang lajunya tetap; SELA sudah memuat selisih saat mengerem dan menambah laju.
 */
export function susunKendaraan(tiba: ArrayLike<number>, seed = 7): Kendaraan[] {
  const urut = Array.from(tiba).filter((v) => !Number.isNaN(v)).sort((a, b) => a - b), r = acak(seed), hasil: Kendaraan[] = []
  const datang: Fase[] = [], pergi: Fase[] = [], isi: (Kendaraan | null)[] = PETAK_Z.map(() => null), kosong: number[] = PETAK_Z.map(() => -Infinity)
  const cukup = (a: Fase, b: Fase) => Math.abs(a.fase - b.fase) * LAJU >= a.setengah + b.setengah + SELA
  const ekor = (l: Fase[], fase: number, f: (q: Fase) => boolean) => { for (let i = l.length - 1; i >= 0 && l[i]!.fase > fase - 300; i--) if (!f(l[i]!)) return false; return true }
  const tinggal = (k: Kendaraan) => TINGGAL_MIN + (TINGGAL_MAKS - TINGGAL_MIN) * ((k.warna + 1) / 25)
  /** Kunci saat pergi untuk penghuni petak, paling lambat `batas`. */
  const lepas = (p: number, batas: number): boolean => {
    const k = isi[p]; if (!k) return true
    const awal = k.akhir + JEDA_AKHIR, s = PANJANG[k.jenis]! / 2
    for (let t = Math.min(batas, awal + tinggal(k)); t >= awal; t -= 1) {
      const f: Fase = { fase: t + GAS / 2 - k.z / LAJU, z: k.z, setengah: s }
      // berjarak dari semua yang pergi, dan dari yang datang menuju petak yang sama atau lebih jauh karena lajurnya diseberangi
      if (ekor(pergi, f.fase, (q) => cukup(q, f)) && ekor(datang, f.fase, (q) => q.z < k.z || cukup(q, f))) { k.pergi = t; pergi.push(f); pergi.sort((a, b) => a.fase - b.fase); isi[p] = null; kosong[p] = t + LAMA_KELUAR; return true }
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
    for (let p = 0; p < isi.length; p++) if (isi[p] && isi[p]!.akhir + JEDA_AKHIR + tinggal(isi[p]!) < pertama - 120) lepas(p, Infinity)
    const calon = bus ? [PETAK_BUS] : PETAK_Z.map((_, p) => p).filter((p) => p !== PETAK_BUS)
    // utamakan petak kosong terdekat ke pintu, lalu penghuni yang paling lama selesai
    const nilai = calon.map((p) => ({ p, n: (isi[p] ? 1e6 + isi[p]!.akhir * 50 : 0) + Math.abs(PETAK_Z[p]! - 6) + r() * 14 })).sort((a, b) => a.n - b.n)
    let jadi: Kendaraan | null = null
    cari: for (let lebih = 0; lebih <= 90; lebih += 3) for (const { p } of nilai) {
      const berhenti = pertama - JEDA_AWAL - lebih, z = PETAK_Z[p]!, f: Fase = { fase: berhenti - REM / 2 - z / LAJU, z, setengah: s }, masuk = berhenti - LAMA_MASUK
      const huni = isi[p]
      if (huni ? huni.akhir + JEDA_AKHIR + LAMA_KELUAR > masuk : kosong[p]! > masuk) continue
      if (!ekor(datang, f.fase, (q) => cukup(q, f)) || !ekor(pergi, f.fase, (q) => q.z > z || cukup(q, f))) continue
      if (huni && !lepas(p, masuk - LAMA_KELUAR)) continue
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
