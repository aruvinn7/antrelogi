import type { Rekaman } from '../mesin/tipe'
import { buatJalan, denah, type Jalan, type Titik } from './denah'
import { cabangKoper, halus, jadwalKoper, jepit, tengahX, tengahZ } from './gerak-koper'
import { faseJalan, kuatLangkah, LAJU_PUTAR, PERCEPATAN as PERCEPATAN_KAKI, sisaSudut } from './gerak-lintasan'
import { KLIP, klipDiam, MENCARI, SANTAI, SANTAI_DUDUK, type PosisiOrang } from './posisi'

/**
 * Bagasi datang di lantai 1: kereta dari apron, koper di ban tinggi dan karusel, dan pemiliknya. Hanya visual, tidak memengaruhi mesin.
 * Semuanya fungsi murni waktu yang berulang tiap PUTARAN detik. Koper ke-k selalu diambil orang ke-k. Tanpa three.js.
 */

type P = readonly [number, number]
/** 18 selang koper satu karusel: koper lama yang memutar kedua kali tetap jatuh di sela koper kereta berikutnya. */
export const PUTARAN = 129.6
/** Koper per kereta datang (dua gerbong), dan jeda antarkoper saat dibongkar. */
export const N = 32
const JEDA = 3.6
export const LAJU_BAN = 0.5
/** Nomor orang untuk orang.ts; tetap selama orangnya tampak. */
export const ORANG_TIBA = 20000, MAKS_ID_TIBA = 192, PETUGAS_TIBA = 30000
const acak = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
/** Skala tubuh dan bawaan; rumus yang sama dengan orang.ts. */
export const skalaOrang = (orang: number) => 0.92 + 0.15 * acak(orang, 1)
const WARNA = ['#2B5D8A', '#FFFFFF', '#8CC8ED', '#2F8FCB', '#A9CFB4', '#E4D3BC', '#FFFFFF', '#4F7FA8', '#BFD9EA'] as const
export const warnaKoperTiba = (orang: number): string => WARNA[Math.floor(acak(orang, 4) * WARNA.length)]!
const mod = (a: number, b: number) => ((a % b) + b) % b

/** Sudut siku diganti busur berjari-jari r. */
export function bulatkan(p: readonly P[], r: number): [number, number][] {
  const h: [number, number][] = [[...p[0]!]]
  for (let i = 1; i < p.length - 1; i++) {
    const [x, z] = p[i]!, a = p[i - 1]!, b = p[i + 1]!, la = Math.hypot(a[0] - x, a[1] - z), lb = Math.hypot(b[0] - x, b[1] - z), d = Math.min(r, la / 2, lb / 2)
    if (d < 0.02) { h.push([x, z]); continue }
    const s = [x + ((a[0] - x) / la) * d, z + ((a[1] - z) / la) * d] as const, e = [x + ((b[0] - x) / lb) * d, z + ((b[1] - z) / lb) * d] as const
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; h.push([u * u * s[0] + 2 * u * t * x + t * t * e[0], u * u * s[1] + 2 * u * t * z + t * t * e[1]]) }
  }
  h.push([...p[p.length - 1]!])
  return h
}

// ---------- tata letak

const banB = denah.benda('ban-tiba'), turunB = [denah.benda('ban-tiba-turun1'), denah.benda('ban-tiba-turun2')]
export const Z_BAN = tengahZ(banB), Y_TINGGI = banB.y0 + banB.h, Y_RENDAH = 0.8
/** Bagian mendatar tempat koper ditaruh, lalu lereng naik ke Y_TINGGI. */
export const X_LERENG = [27, 20] as const
/** Lereng turun ke karusel, sepanjang z. */
export const Z_LERENG = [-3, 4.7] as const
export const KARUSEL = [1, 2].map((n) => { const b = denah.benda(`karusel${n}`); return { x: tengahX(b), z: tengahZ(b), R: (b.z1 - b.z0) / 2, S: (b.x1 - b.x0 - (b.z1 - b.z0)) / 2, h: b.h } })
export const LEBAR_KARUSEL = 1
const R_ALUR = KARUSEL[0]!.R - LEBAR_KARUSEL / 2, S_ALUR = KARUSEL[0]!.S
export const KELILING_KARUSEL = 4 * S_ALUR + 2 * Math.PI * R_ALUR
/** Satu putaran = 6,5 kali selang koper di satu karusel, jadi yang memutar kedua kali jatuh di sela yang baru datang. */
export const LAJU_KARUSEL = KELILING_KARUSEL / (6.5 * 2 * JEDA)

/** Titik di alur lonjong pada jarak d dan geseran g ke luar. Mulai di tengah sisi utara, bergerak ke barat. */
export function alurKarusel(c: number, d: number, g: number, keluar: Titik): void {
  const k = KARUSEL[c]!, r = R_ALUR + g, busur = Math.PI * R_ALUR
  let u = mod(d, KELILING_KARUSEL)
  if (u < S_ALUR || u >= KELILING_KARUSEL - S_ALUR) { const q = u < S_ALUR ? u : u - KELILING_KARUSEL; keluar.x = k.x - q; keluar.z = k.z - r; keluar.arah = Math.PI; return }
  u -= S_ALUR
  if (u < busur) { const a = u / R_ALUR; keluar.x = k.x - S_ALUR - r * Math.sin(a); keluar.z = k.z - r * Math.cos(a); keluar.arah = Math.PI + a; return }
  u -= busur
  if (u < 2 * S_ALUR) { keluar.x = k.x - S_ALUR + u; keluar.z = k.z + r; keluar.arah = 0; return }
  u -= 2 * S_ALUR
  const a = u / R_ALUR
  keluar.x = k.x + S_ALUR + r * Math.sin(a); keluar.z = k.z + r * Math.cos(a); keluar.arah = a
}

// ---------- kereta datang

/** Pusat traktor saat membongkar; gerbongnya di belakang (timur). */
const SAMBUNG = [0, 3.06, 5.86] as const
const Z_MASUK = -12.5, X_HENTI = 25.14, X_TUNGGU = 35, X_JALAN = 44.4
export const JALUR_KERETA: Jalan = buatJalan('kereta-tiba', 'L1', 1.6, 0, bulatkan([[X_JALAN, -59], [X_JALAN, Z_MASUK], [16.8, Z_MASUK], [16.8, -6], [31.5, -6], [35.5, -4.7], [40.6, -4.7], [X_JALAN, -6.4], [X_JALAN, -59]], 3.2))
const cariJarak = (x: number) => { const q: Titik = { x: 0, z: 0, arah: 0 }; let d = 46; for (JALUR_KERETA.titik(d, q); q.x > x; d += 0.01) JALUR_KERETA.titik(d, q); return d }
const D_TUNGGU = cariJarak(X_TUNGGU), D_HENTI = cariJarak(X_HENTI)
/** Saat kereta selesai dibongkar dan berangkat; saat kereta berikutnya boleh maju. */
const T_PERGI = (N - 1) * JEDA + 5, T_MAJU = T_PERGI + 2.4 - PUTARAN
const LAJU_KERETA = 2.2, PERCEPATAN = 0.8
/** Menempuh d meter dari diam ke diam; nilai balik jarak pada saat s. */
export function tempuh(d: number, s: number): number {
  const v = Math.min(LAJU_KERETA, Math.sqrt(d * PERCEPATAN)), naik = v / PERCEPATAN, rata = d / v - naik, T = 2 * naik + rata
  if (s <= 0) return 0
  if (s >= T) return d
  return s < naik ? (PERCEPATAN * s * s) / 2 : s < naik + rata ? (v * naik) / 2 + v * (s - naik) : d - (PERCEPATAN * (T - s) ** 2) / 2
}
const T_DATANG = -62, AKHIR_KERETA = T_PERGI + (JALUR_KERETA.panjang - D_HENTI) / LAJU_KERETA + 6
const jarakTraktor = (s: number) => (s < T_MAJU ? tempuh(D_TUNGGU, s - T_DATANG) : s < T_PERGI ? D_TUNGGU + tempuh(D_HENTI - D_TUNGGU, s - T_MAJU) : D_HENTI + tempuh(JALUR_KERETA.panjang + 8 - D_HENTI, s - T_PERGI))
const tA: Titik = { x: 0, z: 0, arah: 0 }, tB: Titik = { x: 0, z: 0, arah: 0 }
export interface LetakTiba extends Titik { /** 0 = utuh, 1 = hilang */ larut: number }
/** Kendaraan ke-j (0 traktor, 1-2 gerbong) dari kereta yang mulai dibongkar pada s = 0. false = tidak tampak. */
export function letakKeretaTiba(j: number, s: number, keluar: LetakTiba): boolean {
  if (s < T_DATANG || s > AKHIR_KERETA) return false
  const d = jarakTraktor(s) - SAMBUNG[j]!, L = JALUR_KERETA.panjang
  if (d < 0.9 || d > L - 0.9) return false
  JALUR_KERETA.titik(d + 0.8, tA); JALUR_KERETA.titik(d - 0.8, tB)
  keluar.x = (tA.x + tB.x) / 2; keluar.z = (tA.z + tB.z) / 2; keluar.arah = Math.atan2(tB.z - tA.z, tA.x - tB.x)
  keluar.larut = 1 - jepit(Math.min(d - 0.9, L - 0.9 - d) / 4)
  return keluar.larut < 1
}
/** Memanggil f untuk semua kendaraan yang tampak. */
export function tiapKereta(t: number, f: (j: number, l: LetakTiba) => void): void {
  for (let n = Math.floor((t - AKHIR_KERETA) / PUTARAN); n * PUTARAN + T_DATANG <= t; n++) for (let j = 0; j < 3; j++) if (letakKeretaTiba(j, t - n * PUTARAN, lk)) f(j, lk)
}
const lk: LetakTiba = { x: 0, z: 0, arah: 0, larut: 0 }

// ---------- forklift

/** Palet dipindah bolak-balik di lorong antara rak dan pintu timur, bergantian arah dengan kereta datang yang keluar lewat lorong yang sama. */
const Z_LORONG = -6.2, X_RAK = 9.1, X_BALIK = 34.9, ANTAR = { x: 32.9, z: -1.3 } as const
/** Pusat palet dari pusat forklift, ke depan. */
export const JULUR = 1.32
export const TEMPAT_PALET: readonly P[] = [[X_RAK - JULUR, Z_LORONG], [ANTAR.x, ANTAR.z + JULUR]]
const lurus = X_BALIK - X_RAK, busurF = buatJalan('forklift', 'L1', 1.2, 0, Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = 1 - t; return [u * u * X_BALIK + 2 * u * t * ANTAR.x + t * t * ANTAR.x, u * u * Z_LORONG + 2 * u * t * Z_LORONG + t * t * ANTAR.z] as const }))
const LAJU_FORKLIFT = 1.15, MULAI_FORKLIFT = 14
/** Jarak d dari rak: mundur (atau maju) sepanjang lorong menghadap barat, lalu melengkung ke tempat antar. */
function diForklift(d: number, o: Titik): void {
  if (d <= lurus) { o.x = X_RAK + d; o.z = Z_LORONG; o.arah = Math.PI; return }
  busurF.titik(d - lurus - 0.3, tA); busurF.titik(d - lurus + 0.3, tB)
  const a = Math.atan2(tA.z - tB.z, tB.x - tA.x), awal = halus((d - lurus) / 0.8)
  busurF.titik(d - lurus, tA); o.x = tA.x; o.z = tA.z; o.arah = campurSudut(Math.PI, a, awal)
}
const tempuhF = (d: number, s: number) => { const v = LAJU_FORKLIFT, a = 0.6, naik = v / a, T = d / v + naik; if (s <= 0) return 0; if (s >= T) return d; return s < naik ? (a * s * s) / 2 : s < T - naik ? (v * naik) / 2 + v * (s - naik) : d - (a * (T - s) ** 2) / 2 }
const lamaF = (d: number) => d / LAJU_FORKLIFT + LAJU_FORKLIFT / 0.6
export interface LetakForklift extends Titik { /** tinggi garpu */ garpu: number; palet: Titik & { y: number } }
/** Satu perjalanan pulang-pergi tiap PUTARAN: genap membawa palet ke timur, ganjil membawanya kembali. */
export function letakForklift(t: number, o: LetakForklift): void {
  const ke = mod(Math.floor(t / PUTARAN), 2), s = mod(t, PUTARAN) - MULAI_FORKLIFT, A = lamaF(lurus), B = lamaF(busurF.panjang), ANGKAT = 2.4, JEDA_BELOK = 0.8
  // ambil atau tidak, mundur di lorong, berbelok, taruh atau ambil, lalu pulang lewat jalan yang sama
  const t1 = ANGKAT, t2 = t1 + A, t3 = t2 + JEDA_BELOK, t4 = t3 + B, t5 = t4 + 0.6, t6 = t5 + ANGKAT, t7 = t6 + 0.6, t8 = t7 + B, t9 = t8 + JEDA_BELOK, t10 = t9 + A, t11 = t10 + 0.6
  const d = s < t2 ? tempuhF(lurus, s - t1) : s < t7 ? lurus + tempuhF(busurF.panjang, s - t3) : s < t9 ? lurus + busurF.panjang - tempuhF(busurF.panjang, s - t7) : lurus - tempuhF(lurus, s - t9)
  diForklift(d, o)
  const angkat = (a: number) => halus((s - a) / ANGKAT), tinggi = 0.22
  // genap: angkat di rak, turunkan di timur; ganjil: angkat di timur, turunkan di rak
  o.garpu = 0.04 + tinggi * (ke ? angkat(t5) * (1 - angkat(t11)) : angkat(0) * (1 - angkat(t5)))
  const dibawa = ke ? s >= t5 && s < t11 + ANGKAT : s >= 0 && s < t6
  if (dibawa) { o.palet.x = o.x + JULUR * Math.cos(o.arah); o.palet.z = o.z - JULUR * Math.sin(o.arah); o.palet.arah = o.arah; o.palet.y = o.garpu - 0.04 } else {
    const diTimur = ke ? s < t5 : s >= t6, q = TEMPAT_PALET[diTimur ? 1 : 0]!
    o.palet.x = q[0]; o.palet.z = q[1]; o.palet.arah = diTimur ? -Math.PI / 2 : Math.PI; o.palet.y = 0
  }
}

// ---------- koper

/** rebah: 1 = berbaring di ban, 0 = berdiri. y = alas koper. */
export interface KoperTiba extends Titik { y: number; rebah: number; skala: number; larut: number }
/** Koper genap dari gerbong depan ke karusel 1, ganjil dari gerbong belakang ke karusel 2. */
const X_TARUH = [X_HENTI + SAMBUNG[1], X_HENTI + SAMBUNG[2]] as const
export const Z_PEMBONGKAR = -11.1
const AMBIL = 1.5, PUTAR = 1.45, TARUH = 1.1, LAMA_BONGKAR = AMBIL + PUTAR + TARUH
const Z_AKHIR_BAN = Z_LERENG[1], MASUK_KARUSEL = 1.6
const jarakBan = (k: number) => X_TARUH[k % 2]! - tengahX(turunB[k % 2]!) + (Z_AKHIR_BAN - Z_BAN)
/** Saat koper ke-k mulai memutar di karuselnya, dihitung dari awal pembongkaran keretanya. */
const mulaiPutar = (k: number) => k * JEDA + LAMA_BONGKAR + jarakBan(k) / LAJU_BAN + MASUK_KARUSEL
/** Tempat koper masuk di alur karusel (jarak dari tengah sisi utara, ke barat). */
const dMasuk = [0, 1].map((c) => KARUSEL[c]!.x - tengahX(turunB[c]!) - 0.35)

const SKALA_GERBONG = 0.8, Y_GERBONG = 0.43
/** Tempat di gerbong: 4 x 2 per lapis, dua lapis; yang atas dibongkar lebih dulu. Koordinat setempat, x searah gerbong. */
function tempatGerbong(k: number, keluar: { u: number; y: number; w: number }): void {
  const m = N / 2 - 1 - (k >> 1)
  keluar.u = ((m % 4) - 1.5) * 0.5; keluar.w = m % 8 < 4 ? -0.32 : 0.32; keluar.y = Y_GERBONG + (m >> 3) * 0.24
}
const slot = { u: 0, y: 0, w: 0 }, akarBan: Titik = { x: 0, z: 0, arah: 0 }
/** Tinggi muka ban tinggi di x, dan ban turun di z. */
export const yBan = (x: number) => Y_RENDAH + (Y_TINGGI - Y_RENDAH) * jepit((X_LERENG[0] - x) / (X_LERENG[0] - X_LERENG[1]))
export const yTurun = (z: number) => Y_TINGGI - (Y_TINGGI - Y_RENDAH) * jepit((z - Z_LERENG[0]) / (Z_LERENG[1] - Z_LERENG[0]))
const campurSudut = (a: number, b: number, f: number) => a + (mod(b - a + Math.PI, 2 * Math.PI) - Math.PI) * f

/** Koper ke-k dari kereta yang mulai dibongkar pada s = 0. id = nomor pemiliknya. */
export function letakKoperTiba(k: number, id: number, s: number, o: KoperTiba): boolean {
  const c = k % 2, mulai = k * JEDA, ukuran = skalaOrang(id), u = s - mulai
  o.larut = 0; o.rebah = 1; o.skala = ukuran
  if (u < AMBIL) { // di gerbong, lalu diangkat
    if (!letakKeretaTiba(c + 1, s, lk)) return false
    tempatGerbong(k, slot)
    const cos = Math.cos(lk.arah), sin = Math.sin(lk.arah)
    o.x = lk.x + slot.u * cos + slot.w * sin; o.z = lk.z - slot.u * sin + slot.w * cos; o.y = slot.y; o.arah = lk.arah + Math.PI / 2; o.skala = SKALA_GERBONG; o.larut = lk.larut
    if (u > 0.4) {
      const f = halus((u - 0.4) / (AMBIL - 0.4))
      o.x += (X_TARUH[c]! - o.x) * f; o.z += (Z_PEMBONGKAR - 0.5 - o.z) * f; o.y += (0.95 - o.y) * f + 0.25 * Math.sin(Math.PI * f); o.arah = campurSudut(o.arah, Math.PI / 2, f); o.skala += (ukuran - o.skala) * f
    }
    return true
  }
  if (u < LAMA_BONGKAR) { // di tangan pembongkar yang berputar, lalu ditaruh di ban
    const f = halus((u - AMBIL) / PUTAR), a = Math.PI / 2 - Math.PI * f, g = halus((u - AMBIL - PUTAR) / TARUH), jauh = 0.5 + (Z_BAN - Z_PEMBONGKAR - 0.5) * g
    o.x = X_TARUH[c]! + Math.cos(a) * jauh; o.z = Z_PEMBONGKAR - Math.sin(a) * jauh; o.y = 0.95 + (Y_RENDAH + 0.01 - 0.95) * g + 0.1 * Math.sin(Math.PI * g); o.arah = a - (Math.PI / 2) * g
    return true
  }
  const xt = tengahX(turunB[c]!), L = jarakBan(k), d = (u - LAMA_BONGKAR) * LAJU_BAN, datar = X_TARUH[c]! - xt
  if (d < L) {
    o.x = Math.max(xt, X_TARUH[c]! - d); o.z = Z_BAN + Math.max(0, d - datar); o.y = (d < datar ? yBan(o.x) : yTurun(o.z)) + 0.015
    // belokan diredam setengah meter di kedua sisinya
    o.arah = Math.PI + halus((d - datar + 0.5) / 1) * (Math.PI / 2)
    return true
  }
  const r = rencana()[k]!, sejak = s - mulaiPutar(k), dk = dMasuk[c]! + sejak * LAJU_KARUSEL
  if (sejak < 0) { // meluncur dari ujung ban ke karusel
    const f = 1 + sejak / MASUK_KARUSEL
    alurKarusel(c, dMasuk[c]!, 0, akarBan)
    o.x = xt + (akarBan.x - xt) * halus(f); o.z = Z_AKHIR_BAN + (akarBan.z - Z_AKHIR_BAN) * f; o.y = Y_RENDAH + 0.015 + (KARUSEL[c]!.h + 0.025 - Y_RENDAH - 0.015) * halus(f * 1.2); o.arah = 1.5 * Math.PI - (Math.PI / 2) * halus(f)
    return true
  }
  alurKarusel(c, Math.min(dk, r.dAmbil), 0, akarBan)
  o.x = akarBan.x; o.z = akarBan.z; o.y = KARUSEL[c]!.h + 0.025; o.arah = akarBan.arah
  if (s < r.ambil) return true
  const f = halus((s - r.ambil) / LAMA_AMBIL)
  if (s >= r.ambil + LAMA_AMBIL) return false // sekarang di tangan pemiliknya, digambar orang.ts
  const px = r.x + (-0.02 * Math.cos(r.arah) - 0.42 * Math.sin(r.arah)) * ukuran, pz = r.z + (0.02 * Math.sin(r.arah) - 0.42 * Math.cos(r.arah)) * ukuran
  o.x += (px - o.x) * f; o.z += (pz - o.z) * f; o.y = o.y * (1 - f) + 0.35 * Math.sin(Math.PI * f); o.arah = campurSudut(o.arah, r.arah, f); o.rebah = 1 - f
  return true
}
const LAMA_AMBIL = 1.5
const lKoper: KoperTiba = { x: 0, y: 0, z: 0, arah: 0, rebah: 0, skala: 1, larut: 0 }
const idOrang = (n: number, k: number) => ORANG_TIBA + mod(n, 4) * N + k
/** Memanggil f untuk semua koper datang yang tampak. */
export function tiapKoperTiba(t: number, f: (id: number, o: KoperTiba) => void): void {
  for (let n = Math.floor((t - 330) / PUTARAN); n * PUTARAN + T_DATANG <= t; n++) for (let k = 0; k < N; k++) { const id = idOrang(n, k); if (letakKoperTiba(k, id, t - n * PUTARAN, lKoper)) f(id, lKoper) }
}

// ---------- orang datang

/** Penghalang di aula: kotak [x0, x1, z0, z1]. Dipakai menyusun jalan orang, menggambar isinya, dan ujinya. */
export interface Kotak { x0: number; x1: number; z0: number; z1: number }
const di = (x: number, z: number, rx: number, rz = rx): Kotak => ({ x0: x - rx, x1: x + rx, z0: z - rz, z1: z + rz })
export const X_DATANG = -24, PINTU_DEPAN = [-24, -16] as const, SETENGAH_PINTU = 1.35
export const KOLOM_AULA: readonly P[] = [-35.7, -28, -20, -12].flatMap((x) => [-8, 2, 14.15].map((z) => [x, z] as const))
/** Kaki ban tinggi: [x, z]; tiap titik berkaki dua. */
export const KAKI_TIBA: readonly P[] = [[-17, -9.9], [-15.2, -10], [-6, -10], [-1, -10], [4, -10], [9, -10], [14, -10], [19, -10], [23, -10], [-26.5, -9.9], [-17, -3], [-26.5, -3], [-17, 1.2], [-26.5, 1.2], [-17, 4.2], [-26.5, 4.2]]
export const MEJA_LAYANAN = { x0: -13.4, x1: -12.4, z0: -7.2, z1: -3.6 } as const
/** Bangku tunggu (tiga kursi): x, z, arah. */
export const BANGKU: readonly (readonly [number, number, number])[] = [[-33.6, -8.6, 0], [-33.6, -6.4, 0], [-33.6, -4.2, 0], [-19.6, 12.6, Math.PI / 2], [-30.2, 12.6, Math.PI / 2], [-32.4, 12.6, Math.PI / 2], [-30.6, -8.4, 0], [-30.6, -6.3, 0]]
/** Deret troli: x awal, z, jumlah. */
export const TROLI: readonly (readonly [number, number, number])[] = [[-20.9, -12.6, 7], [-20.9, -11.7, 5], [-31, -12.6, 8], [-31, -11.7, 6]]
export const TANAMAN: readonly P[] = [[-34.9, 12.9], [-12.1, 12.7], [-34.9, -12.9], [-12.1, -12.9], [-21.6, 12.9], [-27.4, 12.9], [-34.9, -10.9], [-14.4, 1.2]]
/** Mesin minuman di dinding barat dan papan penerbangan datang di tengah aula. */
export const MESIN_MINUM: readonly Kotak[] = [-2, -0.95, 0.1].map((z) => ({ x0: -35.95, x1: -35.1, z0: z, z1: z + 0.95 }))
export const PAPAN_DATANG: Kotak = di(-21.4, -4.8, 1.4, 0.2)
/** Yang menunggu, duduk, atau dilayani: x, z, arah, klip. Diam di tempat. */
export const PENUNGGU: readonly (readonly [number, number, number, number])[] = [
  ...([[0, -1], [0, 1], [1, 0], [2, 1], [3, -1], [3, 0], [4, 1], [5, 0], [6, 1], [6, -1], [7, 0]] as const).map(([b, k]) => { const [x, z, a] = BANGKU[b]!, u = k * 0.54; return [x + 0.02 * Math.cos(a) + u * Math.sin(a), z - 0.02 * Math.sin(a) + u * Math.cos(a), a, KLIP.duduk] as const }),
  [-13.95, -6.3, 0, KLIP.berdiri], [-13.95, -4.5, 0, KLIP.berdiri], [-15, -4.5, 0, KLIP.ponsel],
  [-22, -3.3, Math.PI / 2, KLIP.berdiri], [-20.9, -3, Math.PI / 2 + 0.2, KLIP.berdiri], [-34.45, -1.5, Math.PI, KLIP.berdiri], [-34.4, 0.6, Math.PI, KLIP.ponsel],
  [-22.2, 12.3, 1.3, KLIP.ponsel], [-18.2, 12.6, 1.6, KLIP.berdiri], [-13.7, 12.4, 1.8, KLIP.ponsel],
  [-34.9, 18.5, -Math.PI / 2, KLIP.berdiri], [-33.9, 18.6, -Math.PI / 2 + 0.3, KLIP.ponsel], [-32.9, 18.5, -Math.PI / 2, KLIP.berdiri],
]
export const HALANG: readonly Kotak[] = [
  ...KOLOM_AULA.map(([x, z]) => di(x, z, 0.22)), ...KAKI_TIBA.filter(([x]) => x < -11).map(([x, z]) => di(x, z, 0.5, 0.12)), MEJA_LAYANAN, ...PENUNGGU.filter((p) => p[3] !== KLIP.duduk).map(([x, z]) => di(x, z, 0.24)), ...MESIN_MINUM, PAPAN_DATANG,
  ...BANGKU.map(([x, z, a]) => (a ? di(x, z, 0.85, 0.32) : di(x, z, 0.32, 0.85))), ...TROLI.map(([x, z, n]) => ({ x0: x - 0.55, x1: x + 0.55 + (n - 1) * 0.28, z0: z - 0.32, z1: z + 0.32 })), ...TANAMAN.map(([x, z]) => di(x, z, 0.45)),
  // pelataran depan: peneduh bus, dua rambu, bak bunga
  { x0: -35.4, x1: -31.9, z0: 16.9, z1: 18.2 }, di(-31.2, 18.9, 0.05), di(-21.4, 18.9, 0.05), { x0: -19.4, x1: -15.2, z0: 17.65, z1: 18.7 },
  // ban turun yang terlalu rendah untuk dilewati di bawahnya
  ...turunB.map((b) => ({ x0: b.x0, x1: b.x1, z0: Z_LERENG[0] + 1.6, z1: 5.2 })),
]
/** Jarak titik ke penghalang terdekat, termasuk kedua karusel. */
export function jarakHalang(x: number, z: number): number {
  let d = Infinity
  for (const b of HALANG) d = Math.min(d, Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)))
  for (const k of KARUSEL) d = Math.min(d, Math.hypot(Math.max(Math.abs(x - k.x) - k.S, 0), z - k.z) - k.R)
  return d
}

const SEBELUM = 0.8
/** Laju pilihan orang ke-k; menarik koper sedikit lebih pelan. */
const lajuTiba = (k: number, koper: boolean) => (0.95 + 0.4 * acak(k, 41)) * (koper ? 0.92 : 1)
/** Setengah waktu mempercepat: tambahan lama tiap kali mulai dari diam atau berhenti. */
const tambahan = (v: number) => v / (2 * PERCEPATAN_KAKI)
/** Hasil jejakKaki: jarak, laju, fase klip jalan. */
const kaki = { d: 0, v: 0, fase: 0 }
/** Perjalanan sepanjang p dengan laju v, sejak s detik; mempercepat bila mulai dari diam dan melambat bila berakhir diam. */
function jejakKaki(p: number, v: number, s: number, dariDiam: boolean, keDiam: boolean): void {
  const a = PERCEPATAN_KAKI, ta = dariDiam ? v / a : 0, tb = keDiam ? v / a : 0, da = (v * ta) / 2, db = (v * tb) / 2, tr = (p - da - db) / v
  if (s < ta) { const w = Math.max(0, s); kaki.v = a * w; kaki.d = (a * w * w) / 2; kaki.fase = faseJalan(0, kaki.v, w) }
  else if (s < ta + tr || !tb) { kaki.v = v; kaki.d = Math.min(p, da + v * (s - ta)); kaki.fase = faseJalan(0, v, ta) + faseJalan(v, v, s - ta) }
  else { const w = Math.min(tb, s - ta - tr); kaki.v = v - a * w; kaki.d = p - (a * (tb - w) ** 2) / 2; kaki.fase = faseJalan(0, v, ta) + faseJalan(v, v, tr) + faseJalan(v, kaki.v, w) }
}
/** Detik per putaran klip diam (sama dengan DURASI di bagian/orangPose.ts). */
const LAMA_DIAM: Record<number, number> = { [KLIP.berdiri]: 5, [KLIP.duduk]: 7, [KLIP.ponsel]: 6, [KLIP.pindahTumpu]: 9, [KLIP.toleh]: 8, [KLIP.dudukPonsel]: 6 }
const faseDiam = (klip: number, awal: number, t: number) => pecahan(awal + t / (LAMA_DIAM[klip] ?? 5))
const G_DIRI = 1.12 // dari garis tengah alur ke orang yang menunggu
/** Dua pintu bus yang menunggu di halte (sisi -z): x tengah pintu, dan z di dalam badan bus. Letak bus: TUNGGU_HALTE di bagian/jalan.ts. */
export const PINTU_BUS = { x: [-30.9, -27], zKulit: 19.93, z: 21 } as const
/** Ujung jalan ke barat, di kolong jalan layang: tertutup pelat jalannya. */
export const KOLONG = { x: -46, z: 15.5 } as const
/** Jauhnya larut sebelum ujung jalan pulang: baru mulai di dalam bus, atau di tengah kolong. */
export const LARUT_PULANG = 0.9
/** Dari pintu keluar ke tujuannya: pintu tengah bus, pintu depan bus, atau lewat kolong jalan layang. g = lajur kecil. */
function keTujuan(v: number, g: number): P[] {
  const tuju = v % 4
  if (tuju === 2) return [[-27, KOLONG.z + g], [KOLONG.x, KOLONG.z + g]]
  const x = tuju === 0 ? PINTU_BUS.x[0] + 0.15 : PINTU_BUS.x[1] + g * 0.5
  return [[x + 0.9, 16.4 + g], [x, 18], [x, PINTU_BUS.z]]
}
export interface Rencana {
  x: number; z: number; arah: number
  /** semua waktu dihitung dari awal pembongkaran keretanya */
  muncul: number; sampai: number; ambil: number; pergi: number; hilang: number
  dAmbil: number; datang: Jalan; pulang: Jalan
  /** laju datang dan pulang */ lajuD: number; lajuP: number
}
export interface OrangTiba extends Titik { klip: number; fase: number; cepat: number; langkah: number; larut: number; bawa: boolean }
/** Berputar di tempat selama LAJU_PUTAR: kaki menapak kecil. */
function berputar(o: OrangTiba, a: number, b: number, sejak: number, koper: boolean): void {
  const T = Math.abs(sisaSudut(b - a)) / LAJU_PUTAR
  if (sejak >= T) { o.arah = b; return }
  o.arah = campurSudut(a, b, halus(sejak / T))
  if (T > 0.25) { o.klip = koper ? KLIP.jalanKoper : KLIP.jalan; o.langkah = 0.3; o.fase = pecahan(sejak * 0.7) }
}
const oA: Titik = { x: 0, z: 0, arah: 0 }, oB: Titik = { x: 0, z: 0, arah: 0 }
function diJalan(j: Jalan, d: number, o: OrangTiba): void {
  j.titik(d - 0.35, oA); j.titik(d + 0.35, oB)
  const a = Math.abs(oA.x - oB.x) + Math.abs(oA.z - oB.z) > 1e-4 ? Math.atan2(oA.z - oB.z, oB.x - oA.x) : 0
  j.titik(d, oA); o.x = oA.x; o.z = oA.z; o.arah = a
}
const pecahan = (v: number) => v - Math.floor(v)
/** Orang ke-k pada saat s sejak keretanya mulai dibongkar. */
export function letakOrangTiba(r: Rencana, k: number, s: number, o: OrangTiba): boolean {
  if (s < r.muncul || s >= r.hilang) return false
  o.larut = 1; o.cepat = 0; o.langkah = 0; o.bawa = s >= r.ambil + LAMA_AMBIL; o.fase = 0
  if (s < r.sampai) {
    jejakKaki(r.datang.panjang, r.lajuD, s - r.muncul, false, r.sampai < Infinity)
    diJalan(r.datang, kaki.d, o)
    o.larut = jepit(kaki.d / 0.8, 0.02); o.klip = KLIP.jalan; o.cepat = kaki.v; o.langkah = kuatLangkah(kaki.v); o.fase = pecahan(acak(k, 9) + kaki.fase)
    return true
  }
  if (s < r.pergi) {
    if (s >= r.ambil - SEBELUM && s < r.ambil + LAMA_AMBIL + 0.7) { o.klip = KLIP.ambil; o.fase = (s - r.ambil + SEBELUM) / 3 }
    // menunggu dengan santai; menjelang kopernya datang, matanya di karusel
    else { o.klip = s < r.ambil - 6 ? klipDiam(k + 700, s, SANTAI) : KLIP.berdiri; o.fase = faseDiam(o.klip, acak(k, 9), s) }
    // berbalik di tempat: sesudah sampai, dan sebelum pulang
    if (s < r.sampai + 1.6) { diJalan(r.datang, r.datang.panjang, o); berputar(o, o.arah, r.arah, s - r.sampai, false) }
    else {
      diJalan(r.pulang, 0.05, o)
      const a = o.arah, T = Math.abs(sisaSudut(a - r.arah)) / LAJU_PUTAR
      if (s > r.pergi - T) berputar(o, r.arah, a, s - r.pergi + T, true); else o.arah = r.arah
    }
    o.x = r.x; o.z = r.z
    return true
  }
  jejakKaki(r.pulang.panjang, r.lajuP, s - r.pergi, true, false)
  diJalan(r.pulang, kaki.d, o)
  o.larut = jepit((r.pulang.panjang - kaki.d) / LARUT_PULANG); o.klip = KLIP.jalanKoper; o.cepat = kaki.v; o.langkah = kuatLangkah(kaki.v); o.fase = pecahan(acak(k, 9) + kaki.fase)
  return true
}

/** Tempat berdiri di sekeliling karusel c: titik alur, posisi, arah, dan sisi mana. */
interface Diri { c: number; d: number; x: number; z: number; arah: number; sisi: 'u' | 's' | 'b' | 't' }
function tempatBerdiri(): Diri[] {
  const h: Diri[] = [], n = 17
  for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) {
    const d = (i * KELILING_KARUSEL) / n, q: Titik = { x: 0, z: 0, arah: 0 }
    alurKarusel(c, d, G_DIRI, q)
    const k = KARUSEL[c]!, ujung = Math.abs(q.x - k.x) - k.S, xt = tengahX(turunB[c]!)
    if (q.z < k.z && Math.abs(q.x - xt) < 1.05) continue // di kaki ban turun
    // celah di antara kedua karusel dipakai untuk lewat
    if (ujung > 0.9 && (c === 0) === q.x > k.x) continue
    h.push({ c, d, x: q.x, z: q.z, arah: q.arah - Math.PI / 2, sisi: ujung > 1.2 ? (c ? 't' : 'b') : q.z < k.z ? 'u' : 's' })
  }
  return h
}
/** Mulai di tebal dinding, di balik panel pintu kedatangan; daun kacanya terbuka 1,4 m di tengah. */
const Z_KEDATANGAN = -14.25
function jalanDatang(p: Diri, v: number): P[] {
  const xd = X_DATANG + [-0.45, 0.45, 0, -0.25, 0.25][v % 5]!, awal: P[] = [[xd, Z_KEDATANGAN], [xd, -10.9]]
  if (p.sisi === 'u') return [...awal, [p.x + 0.4 * ((v % 3) - 1), -3.6], [p.x, 2.7], [p.x, p.z]]
  if (p.sisi === 'b') return [...awal, [-31, -3.4], [Math.min(p.x, -33.4), p.z - 2.2], [p.x, p.z]]
  if (p.sisi === 't') return [...awal, [-15, -5], [Math.max(p.x, -12.9), p.z - 2.2], [p.x, p.z]]
  return [...awal, [-23.7, 0.5], [-23.7, 9.6], [p.x + (p.x < -23.7 ? 0.7 : -0.7), 10.7], [p.x, p.z]]
}
function jalanPulang(p: Diri, v: number): P[] {
  const xt = tengahX(turunB[p.c]!), timur = p.c === 1 && p.x > xt && p.sisi !== 's'
  const pintu = timur || (p.c === 1 && (p.sisi === 's' ? p.x > -19 || v % 2 === 0 : false)) ? 1 : 0, xp = PINTU_DEPAN[pintu]! + [0, -0.55, 0.55][v % 3]!
  const akhir: P[] = [[xp, 12.6], [xp, 15], ...keTujuan(v, ((v % 7) - 3) * 0.12)]
  if (p.sisi === 's') return [[p.x, p.z], [p.x + 0.3 * Math.sign(xp - p.x), 10.8], ...akhir]
  if (p.sisi === 'b') return [[p.x, p.z], [-34.3, Math.max(p.z, 7)], [-33, 10.9], [-29, 11.6], ...akhir]
  if (timur) return [[p.x, p.z], [Math.min(-12.7, p.x + 1.2), Math.max(3.2, p.z - 0.5)], [-12.6, 8], ...akhir]
  // dari sisi utara lewat celah di antara kedua karusel; yang di balik ban turun memutar di utaranya
  if (p.c === 0 && p.x < xt) return [[p.x, p.z], [p.x - 0.5, 3.4], [-33.6, 4.2], [-34.3, 7.5], [-33, 10.9], [-29, 11.6], ...akhir]
  return [[p.x, p.z], [p.x + (p.c ? -0.6 : 0.6), 3.3], [-22.85, 4.3], [-22.85, 9.8], ...akhir]
}
const bersih = (j: Jalan) => { for (let d = 0; d <= j.panjang; d += 0.12) { j.titik(d, oA); const x = oA.x, z = oA.z; if (jarakHalang(x, z) < 0.26) return false } return true }

/** Rencana orang ke-k yang berdiri di tempat i dengan ragam v; null bila tidak cocok waktunya atau jalannya terhalang. */
function susunRencana(k: number, i: number, v: number, p: Diri, jalan: (kunci: string, f: () => P[]) => Jalan | null): Rencana | null {
  const c = k % 2, putaran = v < 30 ? Math.floor(acak(k, 22 + v) * 1.8) : v % 2, jauh = mod(p.d - dMasuk[c]!, KELILING_KARUSEL) + putaran * KELILING_KARUSEL, ambil = mulaiPutar(k) + jauh / LAJU_KARUSEL
  // terlalu cepat atau melebihi dua putaran: cari tempat lain
  if (jauh < 1.5 || jauh > 1.75 * KELILING_KARUSEL) return null
  const vp = (v * 7 + k) % 84, datang = jalan(`d${i}-${v % 15}`, () => jalanDatang(p, v)), pulang = jalan(`p${i}-${vp}`, () => jalanPulang(p, vp))
  if (!datang || !pulang) return null
  const sampai = ambil - 9 - 30 * acak(k, 60 + v), pergi = ambil + LAMA_AMBIL + 2.4 + 1.6 * acak(k, 100 + v), lajuD = lajuTiba(k, false), lajuP = lajuTiba(k, true)
  return { x: p.x, z: p.z, arah: p.arah, muncul: sampai - datang.panjang / lajuD - tambahan(lajuD), sampai, ambil, pergi, hilang: pergi + pulang.panjang / lajuP + tambahan(lajuP), dAmbil: dMasuk[c]! + jauh, datang, pulang, lajuD, lajuP }
}
const jalanOrang = (kunci: string, f: () => P[]) => buatJalan(kunci, 'L1', 1, 0, bulatkan(f(), 0.9))

/** Jarak pusat dua orang paling dekat. */
export const JARAK_ORANG = 0.6
/** Yang tiba tanpa koper bagasi: berjalan dari pintu kedatangan langsung ke pintu keluar. */
export const LANGSUNG = 14
function susunLangsung(e: number, v: number, jalan: (kunci: string, f: () => P[]) => Jalan | null): Rencana | null {
  const rute = v % 3, xd = X_DATANG + [-0.45, 0.45, 0, -0.25, 0.25][v % 5]!, pintu = rute === 1 ? 1 : rute === 2 ? 0 : (v >> 2) % 2, xp = PINTU_DEPAN[pintu]! + [0, -0.55, 0.55][v % 4 % 3]!, g = (v % 6) * 0.14
  const tengah: P[] = rute === 1 ? [[-15.3, -7], [-12.6, -1.5], [-12.4 - g, 8]] : rute === 2 ? [[-29, -3], [-34.2 + g, 3.4], [-34.2 + g, 8], [-33, 10.9], [-29, 11.5]] : [[-24.6 + g, -3], [-23.6 + g, 4], [-23.6 + g, 9.8]]
  const j = jalan(`l${v}`, () => [[xd, Z_KEDATANGAN], [xd, -10.9], ...tengah, [xp, 12.6], [xp, 15], ...keTujuan(v >> 1, ((v % 7) - 3) * 0.12)])
  if (!j) return null
  const muncul = (e * PUTARAN) / LANGSUNG + (v % 23) * 0.8 - 40, laju = lajuTiba(N + e, false)
  return { x: 0, z: 0, arah: 0, muncul, sampai: Infinity, ambil: Infinity, pergi: Infinity, hilang: muncul + j.panjang / laju, dAmbil: 0, datang: j, pulang: j, lajuD: laju, lajuP: laju }
}

/** Mencari tempat dan ragam tiap orang supaya tidak ada yang bersinggungan. Berat (150 ms), jadi hasilnya disalin ke TEMPAT; dijaga ujinya. */
export function cariRencana(): number[] {
  const tempat = tempatBerdiri(), hasil: number[] = [], DT = 0.2 /* habis dibagi PUTARAN */, petak = Math.round(PUTARAN / DT)
  const isi: number[][] = Array.from({ length: petak }, () => []), o: OrangTiba = { x: 0, z: 0, arah: 0, klip: 0, fase: 0, cepat: 0, langkah: 0, larut: 1, bawa: false }
  const jalanSimpan = new Map<string, Jalan | null>()
  const jalan = (kunci: string, f: () => P[]) => { let j = jalanSimpan.get(kunci); if (j === undefined) { j = jalanOrang(kunci, f); if (!bersih(j)) j = null; jalanSimpan.set(kunci, j) } return j }
  const jejak = (r: Rencana, k: number, f: (petak: number, x: number, z: number) => boolean) => { for (let q = Math.ceil(r.muncul / DT); q * DT < r.hilang; q++) if (letakOrangTiba(r, k, q * DT, o)) { if (!f(mod(q, petak), o.x, o.z)) return false; if (o.bawa && !f(mod(q, petak), o.x - 0.55 * Math.cos(o.arah), o.z + 0.55 * Math.sin(o.arah))) return false } return true }
  const bebas = (q: number, x: number, z: number) => { const p = isi[q]!; for (let i = 0; i < p.length; i += 2) if ((p[i]! - x) ** 2 + (p[i + 1]! - z) ** 2 < JARAK_ORANG ** 2) return false; return true }
  for (let k = 0; k < N; k++) {
    const daftar = tempat.map((p, i) => ({ p, i, u: acak(k * 40 + i, 21) })).filter((q) => q.p.c === k % 2).sort((a, b) => a.u - b.u)
    let jadi: Rencana | null = null
    for (let v = 0; v < 240 && !jadi; v++) for (const { p, i } of daftar) {
      const r = susunRencana(k, i, v, p, jalan)
      if (!r || r.hilang - r.muncul > PUTARAN || !jejak(r, k, bebas)) continue
      jadi = r; hasil.push(i, v); break
    }
    if (!jadi) throw new Error(`orang datang ${k} tidak mendapat tempat`)
    jejak(jadi, k, (q, x, z) => { isi[q]!.push(x, z); return true })
  }
  for (let e = 0; e < LANGSUNG; e++) {
    let v = e, r: Rencana | null = null
    for (; v < 1400; v++) { r = susunLangsung(e, v, jalan); if (r && jejak(r, N + e, bebas)) break; r = null }
    if (!r) throw new Error(`orang langsung ${e} tidak mendapat jalan`)
    hasil.push(v); jejak(r, N + e, (q, x, z) => { isi[q]!.push(x, z); return true })
  }
  return hasil
}
/** Hasil cariRencana(): nomor tempat dan ragam tiap orang. Perbarui bila tata letak aula berubah. */
export const TEMPAT: readonly number[] = [3, 0, 17, 0, 6, 0, 17, 0, 9, 0, 16, 1, 1, 0, 15, 0, 7, 0, 14, 1, 10, 0, 15, 0, 0, 0, 16, 1, 6, 0, 14, 2, 4, 0, 16, 0, 7, 0, 13, 1, 2, 0, 17, 0, 1, 0, 15, 0, 6, 0, 11, 11, 8, 0, 21, 5, 2, 1, 11, 11, 5, 1, 17, 4, 0, 2, 6, 14, 8, 8, 6, 23, 18, 14, 15, 12, 24, 26]
let simpanan: Rencana[] | null = null
/** Rencana tiap pemilik koper: tempat berdiri, saat datang, dan jalan pulang. */
export function rencana(): readonly Rencana[] {
  if (simpanan) return simpanan
  const tempat = tempatBerdiri()
  return (simpanan = Array.from({ length: N }, (_, k) => susunRencana(k, TEMPAT[k * 2]!, TEMPAT[k * 2 + 1]!, tempat[TEMPAT[k * 2]!]!, jalanOrang)!))
}
let simpananLangsung: Rencana[] | null = null
const rencanaLangsung = () => (simpananLangsung ??= Array.from({ length: LANGSUNG }, (_, e) => susunLangsung(e, TEMPAT[N * 2 + e]!, jalanOrang)!))

const lo: OrangTiba = { x: 0, z: 0, arah: 0, klip: 0, fase: 0, cepat: 0, langkah: 0, larut: 1, bawa: false }
function tulis(o: PosisiOrang, n: number, orang: number, x: number, z: number, arah: number, klip: number, fase: number, cepat = 0, larut = 1, bawa = 0, langkah = 0): number {
  if (n >= o.x.length) return n
  o.x[n] = x; o.y[n] = 0; o.z[n] = z; o.arah[n] = arah; o.klip[n] = klip; o.fase[n] = fase; o.tunggu[n] = 0; o.orang[n] = orang; o.lantai[n] = 1; o.cepat[n] = cepat; o.langkah[n] = langkah; o.larut[n] = larut; o.bawaKoper[n] = bawa
  return n + 1
}
/** Mengisi penumpang yang tiba mulai indeks `mulai`; mengembalikan jumlah baru. Semuanya di lantai 1, termasuk yang di pelataran depan. */
export function isiOrangTiba(t: number, keluar: PosisiOrang, mulai: number): number {
  const R = rencana()
  let n = mulai
  for (let k = 0; k < N; k++) {
    const r = R[k]!, m = Math.floor((t - r.muncul) / PUTARAN)
    if (letakOrangTiba(r, k, t - m * PUTARAN, lo)) n = tulis(keluar, n, idOrang(m, k), lo.x, lo.z, lo.arah, lo.klip, lo.fase, lo.cepat, lo.larut, lo.bawa ? 1 : 0, lo.langkah)
  }
  const E = rencanaLangsung()
  for (let e = 0; e < LANGSUNG; e++) {
    const r = E[e]!, m = Math.floor((t - r.muncul) / PUTARAN), s = t - m * PUTARAN
    if (!letakOrangTiba(r, N + e, s, lo)) continue
    lo.larut = Math.min(lo.larut, jepit(((r.hilang - s) * r.lajuD) / LARUT_PULANG))
    n = tulis(keluar, n, ORANG_TIBA + 128 + mod(m, 2) * LANGSUNG + e, lo.x, lo.z, lo.arah, lo.klip, lo.fase, lo.cepat, lo.larut, 0, lo.langkah)
  }
  for (let i = 0; i < PENUNGGU.length; i++) {
    const [x, z, a, k] = PENUNGGU[i]!, klip = klipDiam(i + 900, t, k === KLIP.duduk ? SANTAI_DUDUK : z < 0 && x > -23 && x < -20 ? MENCARI : SANTAI)
    n = tulis(keluar, n, ORANG_TIBA + 128 + 2 * LANGSUNG + i, x, z, a, klip, faseDiam(klip, acak(i, 9), t))
  }
  keluar.jumlah = n
  return n
}

// ---------- petugas lantai 1

const kendali = denah.benda('ruang-kendali')
/** Kursi operator menghadap layar di dinding belakang ruang kendali. */
export const OPERATOR: readonly P[] = [-2.6, 1.1].map((x) => [x, kendali.z0 + 1.75] as const)
/** Pemeriksa berjalan bolak-balik di depan kereta kosong. */
const RONDA = buatJalan('ronda', 'L1', 1, 0, [[3, -9], [15.2, -9]]), LAJU_RONDA = 0.8
interface Kerja { mulai: Float64Array }
const kerjaSimpan = new WeakMap<Rekaman, Kerja[]>()
/** Saat tiap koper diangkat di tiap cabang, urut naik. */
function kerjaCabang(r: Rekaman): Kerja[] {
  let h = kerjaSimpan.get(r)
  if (!h) {
    const j = jadwalKoper(r), isi: number[][] = denah.kereta.map(() => [])
    for (let q = 0; q < j.urut.length; q++) { const d = isi[cabangKoper(r.penerbangan[j.urut[q]!]!)]!; d.push(j.tibaUjung[q]!); if (j.naikKereta[q]! > j.tibaUjung[q]! + 0.5) d.push(j.naikKereta[q]!) }
    kerjaSimpan.set(r, (h = isi.map((d) => ({ mulai: Float64Array.from(d).sort() }))))
  }
  return h
}
/** Mengisi petugas lantai 1. orang = PETUGAS_TIBA + nomor tetap. `r` memberi irama kerja di tiap cabang. */
export function isiPetugasTiba(t: number, keluar: PosisiOrang, mulai: number, r: Rekaman | null = null): number {
  let n = mulai, id = PETUGAS_TIBA
  // dua pembongkar: ambil, berputar, taruh, berputar kembali
  for (let c = 0; c < 2; c++) {
    const s = mod(t, PUTARAN) - c * JEDA, u = mod(s, 2 * JEDA), kerja = s >= 0 && s < (N / 2) * 2 * JEDA
    let arah = Math.PI / 2, fase = pecahan(t / 4), klip: number = KLIP.berdiri
    if (kerja && u < LAMA_BONGKAR + PUTAR) {
      klip = KLIP.angkat; arah = u < LAMA_BONGKAR ? Math.PI / 2 - Math.PI * halus((u - AMBIL) / PUTAR) : -Math.PI / 2 + Math.PI * halus((u - LAMA_BONGKAR) / PUTAR)
      fase = u < AMBIL ? 0.62 * jepit(u / AMBIL) : u < AMBIL + PUTAR ? 0.62 : Math.min(0.99, 0.62 + (0.37 * (u - AMBIL - PUTAR)) / TARUH)
    }
    n = tulis(keluar, n, id++, X_TARUH[c]!, Z_PEMBONGKAR, arah, klip, fase)
  }
  for (const [x, z] of OPERATOR) n = tulis(keluar, n, id++, x, z, Math.PI / 2, KLIP.xray, pecahan(t / 4 + x))
  for (const z of [-6.3, -4.5]) n = tulis(keluar, n, id++, MEJA_LAYANAN.x1 + 0.45, z, Math.PI, KLIP.ketik, pecahan(t / 3 + z))
  // petugas tiap cabang: mengangkat saat ada koper, selebihnya berdiri menghadap ujung ban
  const kerja = r ? kerjaCabang(r) : null
  for (let c = 0; c < 5; c++) {
    const b = denah.kereta[c]!, m = kerja?.[c]!.mulai
    let sejak = Infinity
    if (m) for (let i = m.length - 1; i >= 0; i--) if (m[i]! <= t) { sejak = t - m[i]!; break }
    const angkat = sejak < 3
    n = tulis(keluar, n, id++, tengahX(b) + 0.95, 9.72, angkat ? Math.PI * (0.75 - 1 * halus((sejak - 0.8) / 1.45)) : Math.PI * 0.75, angkat ? KLIP.angkat : KLIP.berdiri, angkat ? Math.min(0.99, sejak / 3) : pecahan(t / 4 + c * 0.37))
  }
  // teknisi di traktor yang mengisi daya, dan petugas gudang yang mencocokkan palet
  for (const [x, z, a, k] of [[9.9, -10.9, Math.PI / 2, KLIP.ketik], [8.2, -2.4, Math.PI, KLIP.ponsel], [33.35, 5.2, 0, KLIP.ponsel]] as const) n = tulis(keluar, n, id++, x, z, a, k, pecahan(t / 4 + x))
  { // ronda: berjalan, berhenti memeriksa di kedua ujung
    const L = RONDA.panjang, T = L / LAJU_RONDA + 2 * tambahan(LAJU_RONDA), H = 9, B = Math.PI / LAJU_PUTAR, u = mod(t + 20, 2 * (T + H)), balik = u >= T + H, q = balik ? u - T - H : u, jalan = q < T, putar = q - T - H + B
    jejakKaki(L, LAJU_RONDA, q, true, true)
    const d = kaki.d, x = 3 + (balik ? L - d : d), a0 = balik ? Math.PI : 0
    n = tulis(keluar, n, id++, x, -9, a0 + Math.PI * halus(putar / B), jalan || putar > 0 ? KLIP.jalan : klipDiam(950, t, MENCARI), jalan ? pecahan(kaki.fase) : putar > 0 ? pecahan(putar * 0.7) : pecahan(t / 8), jalan ? kaki.v : 0, 1, 0, jalan ? kuatLangkah(kaki.v) : putar > 0 ? 0.3 : 0)
  }
  keluar.jumlah = n
  return n
}
