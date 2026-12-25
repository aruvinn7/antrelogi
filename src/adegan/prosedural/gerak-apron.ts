import { BAWAAN } from '../../mesin/data'
import { denah } from '../denah'

/**
 * Gerak pesawat dan traktor pendorong di apron sebagai fungsi murni waktu. Tanpa three.js.
 * Pesawat didorong mundur lurus lalu berbelok sampai menghadap tepi maket, traktor lepas dan pulang, pesawat melaju keluar. Penggantinya masuk lewat
 * tepi yang sama dan merapat sendiri. Kedua gate bercermin: gate 1 lewat tepi selatan, gate 2 lewat tepi utara, jadi jalurnya tidak pernah bertemu.
 *
 * Bingkai gate: x sama dengan dunia, w = jauhnya dari sumbu gate ke arah tepi yang dituju (z = PZ + sisi * w).
 * arah = putaran sumbu y yang dipakai tulisMatriks; hidung pesawat di titik nol model dan ekornya ke +x.
 */
const PZ = denah.pesawat.z, HIDUNG = denah.pesawat.hidung
/** Arah tepi yang dituju tiap gate. */
export const SISI = [1, -1] as const
/** Jarak dari hidung ke roda utama (titik putar badan) dan ke roda hidung. */
const RODA = 17.4, RODA_HIDUNG = 4.9
/** Jarak dari titik tengah traktor pendorong sampai ujung batang dorongnya di roda hidung. */
export const BATANG = 4.2
const LANGKAH = 0.05
const halus = (k: number) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t) }

/** Titik tiap LANGKAH meter: x, w, putaran (0 = seperti saat parkir, naik saat berbelok). */
interface Lintasan { x: number[]; w: number[]; putar: number[] }
/**
 * Lintasan roda utama dari tempat parkir: lurus `lurus` m, berbelok 90 derajat sepanjang `belok` m, lalu lurus `sisa` m. tanda -1 = ekor menjauhi tepi
 * (berangkat), +1 = ekor ke arah tepi (datang; ditempuh terbalik).
 */
function lintasan(lurus: number, belok: number, sisa: number, tanda: number): Lintasan {
  const h: Lintasan = { x: [HIDUNG + RODA], w: [0], putar: [0] }, n = Math.round((lurus + belok + sisa) / LANGKAH)
  for (let i = 1; i <= n; i++) {
    const p = (Math.PI / 2) * halus((i * LANGKAH - lurus) / belok), m = (Math.PI / 2) * halus(((i - 0.5) * LANGKAH - lurus) / belok)
    h.x.push(h.x[i - 1]! + Math.cos(m) * LANGKAH); h.w.push(h.w[i - 1]! + tanda * Math.sin(m) * LANGKAH); h.putar.push(p)
  }
  return h
}
const LURUS = 7, DORONG = lintasan(LURUS, 11, 2, -1)
/** Garis tempat pesawat melaju sejajar terminal. */
export const X_MELAJU = DORONG.x.at(-1)!
/** Belokan masuk lebih lebar; bagian lurusnya dipilih supaya garis melajunya sama. */
const MASUK = (() => { const b = 14, uji = lintasan(0, b, 0, 1), lurus = X_MELAJU - uji.x.at(-1)!; return lintasan(lurus, b, 110, 1) })()

/** Laju berubah halus dari v0 ke v1 dalam `lama` detik. */
type Ruas = readonly [lama: number, v0: number, v1: number]
const tempuh = (r: readonly Ruas[], t: number) => {
  let s = 0
  for (const [lama, a, b] of r) { if (t <= 0) break; const u = Math.min(1, t / lama); s += lama * (a * u + (b - a) * u * u * u * (1 - u / 2)); t -= lama }
  return s
}
const total = (r: readonly Ruas[]) => r.reduce((s, q) => s + q[0], 0)
const S_DORONG = (DORONG.x.length - 1) * LANGKAH, V_DORONG = 0.8
const PROFIL_DORONG: readonly Ruas[] = [[4, 0, V_DORONG], [S_DORONG / V_DORONG - 4, V_DORONG, V_DORONG], [4, V_DORONG, 0]]

// ---------- traktor pendorong: tabel x, w, arah hadap (radian dari +x ke arah w), dan waktunya
interface Jejak { t: number[]; x: number[]; w: number[]; hadap: number[]; laju: number[] }
const rodaHidung = (s: number) => { const i = Math.min(DORONG.x.length - 1, Math.max(0, s / LANGKAH)), a = Math.floor(i), b = Math.min(DORONG.x.length - 1, a + 1), k = i - a, m = (q: number[]) => q[a]! + (q[b]! - q[a]!) * k, p = m(DORONG.putar), d = RODA - RODA_HIDUNG; return { x: m(DORONG.x) - Math.cos(p) * d, w: m(DORONG.w) + Math.sin(p) * d } }
const DT = 0.05
/** Diam di ujung sebentar untuk melepas batang, lalu mundur menyamping, menyeberang di depan hidung, dan pulang ke depan tempat parkir. */
const JEJAK: Jejak = (() => {
  const h: Jejak = { t: [], x: [], w: [], hadap: [], laju: [] }, catat = (x: number, w: number, a: number, v: number) => { h.t.push(h.t.length * DT); h.x.push(x); h.w.push(w); h.hadap.push(a); h.laju.push(v) }
  // mendorong: traktor seperti gandengan yang ditarik ujung batangnya, jadi selalu bergerak searah hadapnya
  let a = 0, x = 0, w = 0, lama = rodaHidung(0)
  x = lama.x - BATANG
  for (let t = 0; t <= total(PROFIL_DORONG) + 1e-6; t += DT) {
    const n = rodaHidung(tempuh(PROFIL_DORONG, t)), dx = n.x - lama.x, dw = n.w - lama.w
    const lawan = -Math.sin(a) * dx + Math.cos(a) * dw; const maju = Math.cos(a) * dx + Math.sin(a) * dw
    a += Math.atan2(lawan, BATANG + maju); x = n.x - Math.cos(a) * BATANG; w = n.w - Math.sin(a) * BATANG; catat(x, w, a, maju / DT); lama = n
  }
  const diam = (n: number) => { for (let i = 0; i < n / DT; i++) catat(x, w, a, 0) }
  /** Menempuh `s` meter sambil berputar ke `ke`; tanda -1 = mundur. */
  const jalan = (s: number, ke: number, laju: number, tanda = 1, ujung: readonly [number, number] = [1, 1]) => {
    const mula = a, r: Ruas[] = [[ujung[0] ? 1.5 : 1e-9, ujung[0] ? 0 : laju, laju], [0, laju, laju], [ujung[1] ? 1.5 : 1e-9, laju, ujung[1] ? 0 : laju]]
    r[1] = [Math.max(1e-9, (s - ((ujung[0] + ujung[1]) * 1.5 * laju) / 2) / laju), laju, laju]
    const T = total(r); let d = 0
    for (let n = 1; n <= Math.ceil(T / DT); n++) {
      const t = Math.min(T, n * DT)
      const e = Math.min(s, tempuh(r, t)), g = (e - d) * tanda, m = mula + (ke - mula) * halus((e + d) / 2 / s)
      x += Math.cos(m) * g; w += Math.sin(m) * g; a = mula + (ke - mula) * halus(e / s); catat(x, w, a, g / DT); d = e
    }
  }
  diam(3)
  jalan(9, -Math.PI, 1.8, -1); diam(0.8) // ekor traktor ke +x: kini menghadap terminal
  const X_UTARA = 62.6, P90 = Math.PI / 2
  /** belokan 90 derajat sepanjang 9 m memakan lebar yang sama di kedua arah */
  const lebar = (() => { let u = 0; for (let i = 0; i < 1000; i++) u += Math.cos(P90 * halus((i + 0.5) / 1000)) * 9 / 1000; return u })()
  jalan(x - X_UTARA - lebar, a, 3.2, 1, [1, 0]); jalan(9, a + P90, 3.2, 1, [0, 0]) // kini menuju sumbu tempat parkir
  jalan(w - lebar, a, 3.2, 1, [0, 0]); jalan(9, a + P90, 3.2, 1, [0, 1]); diam(1)
  jalan(x - (HIDUNG + RODA_HIDUNG - BATANG), a, 1.8, -1)
  return h
})()

// ---------- jadwal
/** Detik sesudah jam terbang: mulai didorong, dan mulai melaju sendiri begitu traktor sudah menyingkir dari depan hidung. */
export const MULAI_DORONG = 4
const MENYINGKIR = (() => { let i = Math.ceil(total(PROFIL_DORONG) / DT) + 80; while (JEJAK.x[i]! > X_MELAJU - 5) i++; return JEJAK.t[i]! })()
export const MULAI_MELAJU = MULAI_DORONG + MENYINGKIR
const PROFIL_MELAJU: readonly Ruas[] = [[13, 0, 7], [60, 7, 7]]
/** Jarak melaju dan masuk sampai seluruh badan di luar tepi maket, dihitung dari ujung ekor. */
const TEPI = 60, LUAR = 4, EKOR = denah.pesawat.panjang - RODA
const JAUH_KELUAR = SISI.map((s, g) => TEPI - s * PZ[g]! + LUAR + EKOR - DORONG.w.at(-1)!)
export const LAMA_PULANG_TRAKTOR = MULAI_DORONG + JEJAK.t.at(-1)!
/** Pengganti sudah merapat sekian detik sesudah jam terbang. */
export const SIAP_LAGI = 600
/** Dihitung mundur dari saat berhenti di gate. */
const PROFIL_MASUK: readonly Ruas[] = [[6, 0, 1.4], [13, 1.4, 1.4], [13, 1.4, 7], [60, 7, 7]]
const W_LUAR = SISI.map((s, g) => TEPI - s * PZ[g]! + LUAR + RODA)
const cariWaktu = (f: (t: number) => boolean) => { let t = 0; while (!f(t) && t < 300) t += 0.25; return t }
export const LAMA_BERANGKAT = JAUH_KELUAR.map((d) => MULAI_MELAJU + cariWaktu((t) => tempuh(PROFIL_MELAJU, t) >= d))
export const LAMA_DATANG = W_LUAR.map((w) => cariWaktu((t) => ambil(MASUK, tempuh(PROFIL_MASUK, t)).w >= w))
/** Jam terbang (detik) tiap gate; dua gate dipakai bergantian. */
export const JADWAL_GATE: readonly (readonly number[])[] = [0, 1].map((g) => BAWAAN.terbang.filter((_, i) => i % 2 === g).map((m) => m * 60))

function ambil(l: Lintasan, s: number): { x: number; w: number; p: number } {
  const i = Math.min(l.x.length - 1, Math.max(0, s / LANGKAH)), a = Math.floor(i), b = Math.min(l.x.length - 1, a + 1), k = i - a
  return { x: l.x[a]! + (l.x[b]! - l.x[a]!) * k, w: l.w[a]! + (l.w[b]! - l.w[a]!) * k, p: l.putar[a]! + (l.putar[b]! - l.putar[a]!) * k }
}

/** x, z = titik nol model (hidung); parkir = berdiri diam di gate; ada = tampak. */
export interface LetakPesawat { x: number; z: number; arah: number; parkir: boolean; ada: boolean }
export function letakPesawat(gate: number, t: number, keluar: LetakPesawat): void {
  const d = JADWAL_GATE[gate]!, s = SISI[gate]!, z0 = PZ[gate]!
  keluar.x = HIDUNG; keluar.z = z0; keluar.arah = 0; keluar.parkir = false; keluar.ada = false
  for (let i = 0; i < d.length; i++) {
    const pergi = d[i]!, siap = i ? d[i - 1]! + SIAP_LAGI : -Infinity
    if (t < siap - LAMA_DATANG[gate]! || t >= pergi + LAMA_BERANGKAT[gate]!) continue
    keluar.ada = true
    let q: { x: number; w: number; p: number }, arah: number
    if (t < siap) { q = ambil(MASUK, tempuh(PROFIL_MASUK, siap - t)); arah = -s * q.p }
    else if (t <= pergi + MULAI_DORONG) { keluar.parkir = true; return }
    else { q = ambil(DORONG, tempuh(PROFIL_DORONG, t - pergi - MULAI_DORONG)); q.w += tempuh(PROFIL_MELAJU, t - pergi - MULAI_MELAJU); arah = s * q.p }
    keluar.x = q.x - Math.cos(arah) * RODA; keluar.z = z0 + s * q.w + Math.sin(arah) * RODA; keluar.arah = arah
    return
  }
}

/** laju bertanda: negatif saat traktor mundur. */
export interface LetakTraktor { x: number; z: number; arah: number; laju: number }
/** Traktor pendorong menunggu di depan hidung dengan batang terpasang; hanya bergerak saat mendorong dan pulang. */
export function letakPendorong(gate: number, t: number, keluar: LetakTraktor): void {
  const s = SISI[gate]!, d = JADWAL_GATE[gate]!.find((j) => t > j + MULAI_DORONG && t < j + LAMA_PULANG_TRAKTOR), i = d === undefined ? 0 : (t - d - MULAI_DORONG) / DT, a = Math.min(JEJAK.x.length - 2, Math.floor(i)), k = Math.min(1, i - a), J = JEJAK
  keluar.x = J.x[a]! + (J.x[a + 1]! - J.x[a]!) * k; keluar.z = PZ[gate]! + s * (J.w[a]! + (J.w[a + 1]! - J.w[a]!) * k)
  keluar.arah = -s * (J.hadap[a]! + (J.hadap[a + 1]! - J.hadap[a]!) * k); keluar.laju = d === undefined ? 0 : J.laju[a]!
}
