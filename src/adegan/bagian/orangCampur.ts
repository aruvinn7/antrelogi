import { KLIP } from '../posisi'
import { BINGKAI } from './orangPose'

/** Peralihan antarklip dan campuran klip langkah (jalan, jalan-koper, maju) dengan berdiri, sampai tiga baris tekstur gerak per orang. */

export const LAMA_KLIP = 0.3
/** a, b, c = baris tekstur; bobot b dan c, sisanya bobot a. */
export interface Hasil { a: number; b: number; c: number; wb: number; wc: number }

const melangkah = (k: number) => k === KLIP.jalan || k === KLIP.jalanKoper || k === KLIP.maju
/** Kaki berada di tempat yang sama pada klip-klip ini, jadi aman menjadi alas klip langkah. */
const tegak = (k: number) => k === KLIP.berdiri || k === KLIP.ponsel || k === KLIP.pindahTumpu || k === KLIP.toleh
const halus = (x: number) => x * x * (3 - 2 * x)
/** Klip satu kali berhenti di bingkai terakhirnya; yang lain menyambung ke bingkai pertama. */
export const baris = (klip: number, fase: number) => klip * BINGKAI + (klip === KLIP.dudukTurun ? Math.max(0, Math.min(1, fase)) * (BINGKAI - 1) : Math.min(fase, 0.99999) * BINGKAI)

export function buatCampuran(n = 0) {
  /** klip yang sedang dimainkan di lapis langkah dan lapis diam; baris terakhir keduanya; baris yang sedang ditinggalkan */
  let langkah = new Uint8Array(n), diam = new Uint8Array(n), barisLangkah = new Float32Array(n), barisDiam = new Float32Array(n), lama = new Float32Array(n), lamaLangkah = new Uint8Array(n), campur = new Float32Array(n), kuat = new Float32Array(n)
  let pindah = false
  const h: Hasil = { a: 0, b: 0, c: 0, wb: 0, wc: 0 }
  return {
    siapkan(n: number) {
      langkah = new Uint8Array(n); diam = new Uint8Array(n); barisLangkah = new Float32Array(n); barisDiam = new Float32Array(n); lama = new Float32Array(n); lamaLangkah = new Uint8Array(n); campur = new Float32Array(n); kuat = new Float32Array(n)
    },
    /** benar bila sejak panggilan sebelumnya ada peralihan yang belum selesai */
    berpindah() { const p = pindah; pindah = false; return p },
    satu(klip: number, fase: number): Hasil { h.a = baris(klip, fase); h.b = h.c = h.wb = h.wc = 0; return h },
    /** kuatnya = PosisiOrang.langkah. Hasilnya dipakai ulang pada panggilan berikutnya. */
    hitung(i: number, klip: number, fase: number, kuatnya: number, skala: number, dt: number, langsung: boolean): Hasil {
      const jalan = melangkah(klip), sasaran = jalan ? kuatnya : 0
      if (langsung) {
        campur[i] = 0; kuat[i] = sasaran; langkah[i] = jalan ? klip : KLIP.jalan; diam[i] = jalan ? KLIP.berdiri : klip
        barisLangkah[i] = baris(langkah[i]!, jalan ? fase : 0); barisDiam[i] = baris(diam[i]!, jalan ? 0 : fase)
      } else {
        campur[i] = Math.max(0, campur[i]! - dt / LAMA_KLIP)
        const k = kuat[i]!, d = dt / LAMA_KLIP
        kuat[i] = k + Math.max(-d, Math.min(d, sasaran - k))
        // Peralihan berikutnya menunggu yang sedang berjalan selesai, supaya tidak ada pose yang terpotong
        const bebas = campur[i] === 0
        if (jalan) {
          if (langkah[i] !== klip && (bebas || k < 0.01)) { if (k >= 0.01) { lama[i] = barisLangkah[i]!; lamaLangkah[i] = 1; campur[i] = 1 } langkah[i] = klip }
          barisLangkah[i] = baris(langkah[i]!, fase)
          if (bebas && campur[i] === 0 && !tegak(diam[i]!)) { lama[i] = barisDiam[i]!; lamaLangkah[i] = 0; campur[i] = 1; diam[i] = KLIP.berdiri; barisDiam[i] = baris(KLIP.berdiri, 0) }
        } else {
          if (diam[i] !== klip && bebas) { lama[i] = barisDiam[i]!; lamaLangkah[i] = 0; campur[i] = 1; diam[i] = klip }
          if (diam[i] === klip) barisDiam[i] = baris(klip, fase)
        }
        if (campur[i]! > 0 || Math.abs(kuat[i]! - sasaran) > 1e-3) pindah = true
      }
      // Orang bertubuh kecil melangkah sedikit lebih lebar daripada klipnya, yang besar lebih sempit: telapaknya tetap diam di lantai
      const w = Math.min(1.1, kuat[i]! / skala), c = halus(campur[i]!), wl = lamaLangkah[i] ? w * c : (1 - w) * c
      h.a = barisDiam[i]!; h.b = barisLangkah[i]!; h.c = lama[i]!
      h.wb = lamaLangkah[i] ? w * (1 - c) : w; h.wc = wl
      return h
    },
  }
}
