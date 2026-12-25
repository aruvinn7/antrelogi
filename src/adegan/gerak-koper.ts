import type { Rekaman } from '../mesin/tipe'
import { BAWAAN } from '../mesin/data'
import { buatJalan, denah, type Benda, type Jalan, type Titik } from './denah'
import { KAPASITAS_KOPER, letakKoperTertinggal, type Letak } from './tempat-tertinggal'

/* Gerak koper, kereta, dan traktor sebagai fungsi murni waktu rekaman. Tanpa three.js, karena klip.ts juga dimuat antarmuka. */

export const tengahX = (b: Benda) => (b.x0 + b.x1) / 2
export const tengahZ = (b: Benda) => (b.z0 + b.z1) / 2
export const jepit = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const halus = (v: number) => { const k = jepit(v); return k * k * (3 - 2 * k) }


// ---------- ukuran dan lintasan, semuanya dari denah

/** Koper rebah: panjang searah ban, tinggi, lebar (m). */
export const UKURAN = { panjang: 0.7, tinggi: 0.28, lebar: 0.45 } as const
/** Jarak antarkoper di ban: cukup untuk melewati belokan 90 derajat tanpa bersinggungan. */
const JARAK = 1.18
const JARAK_ANTRE = 0.8
/** Laju ban maju bila koper butuh 80 dtk dari loket ke X-ray. */
const LAJU_MAJU = 0.9
const LAMA_MAJU = 80
/** Angkat koper dengan tangan, dtk. */
const ANGKAT = 2.5
const JEDA_MUAT = 3
export const LAJU_KERETA = 2.5
const GANTI_KERETA = 5

export const tabung = denah.benda('tabung-koper'), maju = denah.benda('ban-maju'), sortirB = denah.benda('ban-sortir')
export const mesin = denah.benda('xray-koper'), cPeriksa = denah.benda('cabang-periksa'), meja = denah.benda('meja-periksa'), pengumpul = denah.benda('ban-pengumpul')
export const CABANG = [1, 2, 3, 4, 5].map((n) => denah.benda(`cabang${n}`))
export const XT = tengahX(tabung), ZT = tengahZ(tabung), ZS = tengahZ(sortirB), XM = tengahX(mesin)
/** Koper tidak terlihat bila pusatnya sedekat ini dengan tengah X-ray. */
const DALAM = (mesin.x1 - mesin.x0) / 2 - 0.15
/** Panjang lereng spiral dari lantai 2 ke lantai 1. */
const SPIRAL = 8.2
export const jalan = (id: string, p: [number, number][]) => buatJalan(id, 'L1', 1, 0, p)

const jalurLoket = denah.loket.map((_, n) => {
  const b = denah.benda(`ban-loket${n + 1}`)
  return jalan(`koper-loket${n + 1}`, [[tengahX(b), b.z1 - 0.6], [tengahX(b), tengahZ(pengumpul)], [tabung.x0, tengahZ(pengumpul)], [XT, ZT]])
})
/** Dari kaki tabung maju ke depan, lalu berbelok ke timur sampai mulut X-ray. */
export const jalurMaju = jalan('koper-maju', [[XT, maju.z0], [XT, ZS], [mesin.x0, ZS]])

const jalurSortir = CABANG.map((c, n) => jalan(`koper-sortir${n + 1}`, [[XM, ZS], [tengahX(c), ZS], [tengahX(c), c.z1 - 0.4]]))
/** Cabang periksa dipakai dua arah: masuk di sisi barat, kembali di sisi timur. */
const X_MASUK = tengahX(cPeriksa) - 0.27, X_KEMBALI = tengahX(cPeriksa) + 0.27, Z_HENTI = meja.z0 - 0.4, Z_MEJA = tengahZ(meja), Z_TUNGGU = ZS + 0.9
const jalurPeriksa = jalan('koper-periksa', [[XM, ZS], [X_MASUK, ZS], [X_MASUK, Z_HENTI]])
const jalurMeja = jalan('koper-meja', [[X_MASUK, Z_HENTI], [X_MASUK, Z_MEJA], [X_KEMBALI, Z_MEJA]])
const jalurKembali = jalan('koper-kembali', [[X_KEMBALI, Z_MEJA], [X_KEMBALI, Z_TUNGGU]])
const jalurGabung = CABANG.map((c, n) => jalan(`koper-gabung${n + 1}`, [[X_KEMBALI, Z_TUNGGU], [X_KEMBALI, ZS], [tengahX(c), ZS], [tengahX(c), c.z1 - 0.4]]))
const LAJU_MEJA = 0.5
export const Y_BAN = sortirB.h + 0.01, Y_CABANG = CABANG[0]!.h + 0.01, Y_L2 = pengumpul.h + 0.01

/** Penerbangan ke cabang: empat cabang pertama bergantian, yang kelima cadangan. */
export const cabangKoper = (penerbangan: number) => penerbangan % 4

const LAPIS = UKURAN.tinggi + 0.01
/** Bak kereta.glb: alas y 0,425, atap 1,36, lebar dalam 2,19 x 1,36. Koper dimuat sedikit lebih kecil supaya 40 muat di bawah atap. */
const Y_KERETA = 0.43
export const SKALA_MUAT = 0.8
/** Tempat ke-n di kereta: 5 x 2 per lapis, 4 lapis. */
function tempatKereta(n: number, k: Benda, keluar: PosisiKoper): void {
  keluar.x = tengahX(k) + ((n % 5) - 2) * 0.42
  keluar.z = tengahZ(k) + (Math.floor(n / 5) % 2 ? 0.31 : -0.31)
  keluar.y = Y_KERETA + Math.floor(n / 10) * (UKURAN.tinggi * SKALA_MUAT + 0.004)
  keluar.arah = -Math.PI / 2
  keluar.skala = SKALA_MUAT
}
/** Lantai di sebelah timur cabang: dua baris untuk koper yang baru tertinggal (sebentar), satu baris untuk yang menunggu kereta berikutnya. */
function tempatLantai(n: number, titip: boolean, c: Benda, keluar: PosisiKoper): void {
  const kolom = n % 6, baris = titip ? 2 : Math.floor(n / 6) % 2
  keluar.x = c.x1 + 0.45 + kolom * 0.5
  keluar.z = ZS + 1.05 + baris * 0.78
  keluar.y = 0.01 + Math.floor(n / (titip ? 6 : 12)) * LAPIS
  keluar.arah = Math.PI / 2
}

/** Koper tertinggal tetap di samping cabang selama ini (dtk), lalu mengecil dan muncul di zona-koper-tertinggal. */
const TAHAN_TERTINGGAL = 7
const LARUT_PINDAH = 0.8
const zona: Letak = { x: 0, z: 0, arah: 0 }
/** Tempat ke-n di zona; bila zona penuh, ditumpuk di lapis berikutnya. */
function tempatZona(n: number, keluar: PosisiKoper): void {
  letakKoperTertinggal(n % KAPASITAS_KOPER, zona)
  keluar.x = zona.x; keluar.z = zona.z; keluar.arah = zona.arah
  keluar.y = 0.01 + Math.floor(n / KAPASITAS_KOPER) * LAPIS
}

// ---------- jadwal, sekali per rekaman

export interface Keberangkatan { cabang: number; sejak: number; berangkat: number }
/** Kereta yang diteruskan bagian/apron.ts dari pintu timur ke pesawat. keluar = traktor di awal `rute`; lanjut = maju dari titik tunggu; tiba = berhenti di pesawat. */
export interface KeretaLuar { gate: number; keluar: number; lanjut: number; tiba: number; pulang: number; rute: Jalan }
/** Titik tunggu di apron: sejauh ini sebelum tempat bongkar (m). */
export const JARAK_TUNGGU = 7
/** Jarak traktor dari pintu timur sampai berhenti di pesawat. */
export function jarakPergi(k: { keluar: number; lanjut: number }, panjang: number, t: number): number {
  const henti = panjang - JARAK_TUNGGU, d = LAJU_KERETA * (t - k.keluar)
  return d < henti ? d : Math.min(panjang, henti + Math.max(0, LAJU_KERETA * (t - k.lanjut)))
}
export interface JadwalKoper {
  /** Diisi Panggung, karena jadwal apron memakai three.js. Tanpa ini, muatan larut di pintu timur. */
  luar?: readonly KeretaLuar[]
  r: Rekaman
  laju: number
  lajuSortir: number
  /** koper menurut urutan masuk X-ray */
  urut: Int32Array
  /** nomor urut tiap penumpang, -1 bila tanpa koper */
  nomor: Int32Array
  /** semua di bawah ini menurut nomor urut */
  mulaiPindai: Float64Array
  /** sampai di mulut X-ray bila tidak ada antrean */
  sampaiMulut: Float64Array
  keluarXray: Float64Array
  /** NaN = tidak diperiksa ulang */
  masukMeja: Float64Array
  bebasMeja: Float64Array
  gabung: Float64Array
  /** koper yang diperiksa sebelum yang ini, -1 bila tidak ada */
  periksaSebelum: Int32Array
  tibaUjung: Float64Array
  titipan: Int32Array
  naikKereta: Float64Array
  tempat: Int32Array
  berangkat: Float64Array
  kereta: Keberangkatan[]
  /** nomor tempat di zona koper tertinggal, menurut nomor urut koper; -1 = naik kereta */
  nomorTertinggal: Int32Array
  /** saat koper tertinggal, urut naik, sejajar dengan nomor tempatnya */
  tertinggalSejak: Float64Array
}
export interface PosisiKoper extends Titik { y: number; skala: number }
export const TIADA = 0, TAMPAK = 1, DI_MESIN = 2, PERGI = 3
export type KeadaanKoper = typeof TIADA | typeof TAMPAK | typeof DI_MESIN | typeof PERGI

const LANTAI_L2 = jalurLoket.map((j) => j.panjang)

export function susunKoper(r: Rekaman): JadwalKoper {
  const k = r.waktuKoper, serah = k.serah, pindai = k['pindai-koper']
  const daftar: number[] = []
  for (let i = 0; i < r.jumlah; i++) if (serah[i]! >= 0 && pindai[i]! >= 0) daftar.push(i)
  daftar.sort((a, b) => pindai[a]! - pindai[b]! || a - b)
  const n = daftar.length, urut = Int32Array.from(daftar), nomor = new Int32Array(r.jumlah).fill(-1)
  const larik = () => new Float64Array(n).fill(NaN)
  const mulaiPindai = larik(), sampaiMulut = larik(), keluarXray = larik(), masukMeja = larik(), bebasMeja = larik(), gabungT = larik(), tibaUjung = larik(), naikKereta = larik(), berangkat = larik()
  const periksaSebelum = new Int32Array(n).fill(-1), titipan = new Int32Array(n).fill(-1), tempat = new Int32Array(n).fill(-1)

  // Kelajuan ban dan lama X-ray dibaca dari rekaman, jadi "Ban 2x" terlihat dua kali lebih cepat
  let lamaMaju = Infinity, lamaPindai = Infinity
  for (const i of daftar) { lamaMaju = Math.min(lamaMaju, pindai[i]! - serah[i]!); lamaPindai = Math.min(lamaPindai, k.sortir[i]! - pindai[i]!) }
  if (!n) lamaMaju = LAMA_MAJU
  const laju = LAJU_MAJU * (LAMA_MAJU / lamaMaju)
  // Ban sortir di mesin 1,5 kali lebih panjang; yang terjauh tiba tepat waktu
  const terjauh = Math.max(...jalurSortir.slice(0, 4).map((j) => j.panjang)), lajuSortir = terjauh / (lamaMaju * 1.5)

  let sebelum = -Infinity
  daftar.forEach((i, q) => {
    nomor[i] = q
    const g = Math.max(serah[i]! + LANTAI_L2[r.loket[i]!]! / laju, sebelum + JARAK / laju)
    sebelum = g
    mulaiPindai[q] = pindai[i]!
    sampaiMulut[q] = g + (SPIRAL + jalurMaju.panjang) / laju
    keluarXray[q] = pindai[i]! + lamaPindai
  })

  // Pemeriksaan ulang: satu meja, bergantian; kembali ke ban sortir di sela koper lain
  const lewat: number[] = [], jeda = JARAK / lajuSortir
  const diperiksa = (q: number) => k.sortir[urut[q]!]! - mulaiPindai[q]! > lamaPindai + 1
  for (let q = 0; q < n; q++) lewat.push(keluarXray[q]! + ((diperiksa(q) ? X_MASUK : X_KEMBALI) - XM) / lajuSortir)
  let akhirPeriksa = -1
  for (let q = 0; q < n; q++) {
    const selesai = k.sortir[urut[q]!]!, c = cabangKoper(r.penerbangan[urut[q]!]!)
    if (!diperiksa(q)) { tibaUjung[q] = keluarXray[q]! + jalurSortir[c]!.panjang / lajuSortir; continue }
    periksaSebelum[q] = akhirPeriksa
    masukMeja[q] = Math.max(keluarXray[q]! + jalurPeriksa.panjang / lajuSortir, akhirPeriksa < 0 ? 0 : bebasMeja[akhirPeriksa]!)
    bebasMeja[q] = selesai
    akhirPeriksa = q
    const maju = (Z_TUNGGU - ZS) / lajuSortir
    let g = selesai + jalurKembali.panjang / LAJU_MEJA + maju
    for (let ulang = true; ulang;) { ulang = false; for (const l of lewat) if (Math.abs(l - g) < jeda) { g = l + jeda + 1e-6; ulang = true } }
    lewat.push(g)
    gabungT[q] = g - maju
    tibaUjung[q] = gabungT[q]! + jalurGabung[c]!.panjang / lajuSortir
  }

  // Tertinggal: sampai di ujung cabang, tetapi kereta terakhir penerbangannya sudah berangkat
  const saatTertinggal = (q: number) => Math.max(tibaUjung[q]!, (BAWAAN.terbang[r.penerbangan[urut[q]!]!]! - BAWAAN.keretaTerakhir) * 60)

  // Kereta: satu keberangkatan = koper dengan waktu berangkat yang sama di cabang yang sama
  const kereta: Keberangkatan[] = [], tampil = jadwalJalan(CABANG.map((_, c) => berangkatCabang(r, daftar.filter((i) => cabangKoper(r.penerbangan[i]!) === c))))
  for (let c = 0; c < CABANG.length; c++) {
    const isi: number[] = []
    for (let q = 0; q < n; q++) if (cabangKoper(r.penerbangan[urut[q]!]!) === c) isi.push(q)
    const waktu = berangkatCabang(r, isi.map((q) => urut[q]!))
    let sejak = -Infinity
    /** saat tiap tempat di lantai kosong lagi */
    const lantai: number[] = []
    for (const d of waktu) {
      const muat = isi.filter((q) => k.kereta[urut[q]!]! === d).sort((a, b) => tibaUjung[a]! - tibaUjung[b]!)
      let akhir = -Infinity
      muat.forEach((q, slot) => {
        const tiba = tibaUjung[q]!
        let naik = Math.max(tiba, sejak, akhir + JEDA_MUAT)
        if (naik > tiba + 0.01) {
          naik = Math.max(naik, tiba + ANGKAT)
          let s = lantai.findIndex((kosong) => kosong <= tiba)
          if (s < 0) s = lantai.length
          lantai[s] = naik + ANGKAT
          titipan[q] = s
        }
        akhir = naikKereta[q] = naik
        tempat[q] = slot
        berangkat[q] = tampil[c]!.get(d)!
      })
      kereta.push({ cabang: c, sejak, berangkat: tampil[c]!.get(d)! })
      sejak = tampil[c]!.get(d)! + GANTI_KERETA
    }
    kereta.push({ cabang: c, sejak, berangkat: Infinity })
    // Tempat singgah di samping cabang, dipakai bergantian
    const singgah: number[] = []
    for (const q of isi.filter((x) => !(k.kereta[urut[x]!]! >= 0)).sort((a, b) => tibaUjung[a]! - tibaUjung[b]!)) {
      let s = singgah.findIndex((kosong) => kosong <= tibaUjung[q]!)
      if (s < 0) s = singgah.length
      singgah[s] = saatTertinggal(q) + TAHAN_TERTINGGAL + LARUT_PINDAH
      tempat[q] = s
    }
  }
  const tinggal = Array.from({ length: n }, (_, q) => q).filter((q) => !(k.kereta[urut[q]!]! >= 0)).sort((a, b) => saatTertinggal(a) - saatTertinggal(b) || a - b), nomorTertinggal = new Int32Array(n).fill(-1)
  tinggal.forEach((q, m) => { nomorTertinggal[q] = m })
  return { nomorTertinggal, tertinggalSejak: Float64Array.from(tinggal, saatTertinggal), r, laju, lajuSortir, urut, nomor, mulaiPindai, sampaiMulut, keluarXray, masukMeja, bebasMeja, gabung: gabungT, periksaSebelum, tibaUjung, titipan, naikKereta, tempat, berangkat, kereta }
}

// ---------- posisi

const kA: Titik = { x: 0, z: 0, arah: 0 }, kB: Titik = { x: 0, z: 0, arah: 0 }
/** Titik pada lintasan; arah dihaluskan di belokan. */
export function letak(j: Jalan, jarak: number, keluar: PosisiKoper): void {
  const d = jepit(jarak, 0, j.panjang)
  j.titik(d - 0.3, kA)
  j.titik(d + 0.3, kB)
  const arah = Math.atan2(kA.z - kB.z, kB.x - kA.x)
  j.titik(d, keluar)
  keluar.arah = arah
}
/** Bagian lintasan tabung: masuk ke pinggir (0..MASUK), spiral, lalu keluar ke ban maju (KELUAR..1). */
export const MASUK = 0.08
const KELUAR = 0.9, JARI_SPIRAL = 0.42
/** Turun per putaran (m). */
export const TURUN_PER_PUTARAN = 2.2
export function spiral(f: number, yL2: number, keluar: PosisiKoper): void {
  const tinggi = yL2 + Y_L2 - Y_BAN, putar = (2 * Math.PI * tinggi) / TURUN_PER_PUTARAN
  // Selalu berakhir di sudut 0, menghadap ban maju (+z)
  const a = -putar * (1 - jepit((f - MASUK) / (KELUAR - MASUK))), r = JARI_SPIRAL * halus(f / MASUK)
  keluar.y = Y_BAN + tinggi * (1 - jepit(f / KELUAR))
  keluar.x = XT + r * Math.cos(a)
  keluar.z = ZT + r * Math.sin(a)
  keluar.arah = -a - Math.PI / 2
  if (f > KELUAR) {
    const u = jepit((f - KELUAR) / (1 - KELUAR))
    keluar.x = XT + JARI_SPIRAL * (1 - halus(u))
    keluar.z = ZT + (maju.z0 - ZT) * u
  }
}
/** Dipakai untuk membandingkan urutan sampai jauh di belakang; antrean di depan mesin tidak pernah sepanjang ini. */
const LIHAT = 12

/** Jarak koper ke-q ke mulut X-ray; negatif = sudah masuk. Tidak pernah bertambah menurut t. */
function sisaMaju(j: JadwalKoper, q: number, t: number): number {
  let d = -Infinity
  for (let k = q; k >= 0 && k > q - LIHAT; k--) {
    const p = j.mulaiPindai[k]!, a = j.laju * (j.sampaiMulut[k]! - t), b = t < p ? 0 : -j.laju * (t - p)
    const c = (a > b ? a : b) + JARAK * (q - k)
    if (c > d) d = c
  }
  return d
}
function sisaPeriksa(j: JadwalKoper, q: number, t: number): number {
  let d = -Infinity, k = q
  for (let n = 0; k >= 0 && n < LIHAT; n++, k = j.periksaSebelum[k]!) {
    const p = j.masukMeja[k]!, a = j.lajuSortir * (j.keluarXray[k]! - t) + jalurPeriksa.panjang, b = t < p ? 0 : -LAJU_MEJA * (t - p)
    const c = (a > b ? a : b) + JARAK_ANTRE * n
    if (c > d) d = c
  }
  return d
}
const asal: PosisiKoper = { x: 0, y: 0, z: 0, arah: 0, skala: 1 }
/** Dari `asal` ke `keluar`, melengkung ke atas. */
function angkatDari(f: number, keluar: PosisiKoper): void {
  if (f >= 1) return
  const h = halus(f)
  keluar.x = asal.x + (keluar.x - asal.x) * h
  keluar.z = asal.z + (keluar.z - asal.z) * h
  keluar.y = asal.y + (keluar.y - asal.y) * h + 1.1 * Math.sin(Math.PI * h)
  keluar.arah = asal.arah + (keluar.arah - asal.arah) * h
  keluar.skala = 1 + (keluar.skala - 1) * h
}
// Di luar pintu timur, 1,5 m pertama digambar juga oleh bagian/apron.ts (larut masuk di tempat yang sama), jadi perjalanannya tidak terputus.
// Keberangkatan: traktor datang dari barat dan berhenti di depan; kereta bergeser ke jalur traktor, lalu keduanya ke timur.
export const traktor = denah.jalan('traktor').titikSudut
const Z_TRAKTOR = traktor[0]![1], X_AWAL = traktor[0]![0] + 1.5, X_AKHIR = traktor[1]![0] + 1.5
/** Jarak pusat kereta ke pusat traktor saat tersambung. */
const SAMBUNG = 3.06
/** Mengisi geseran kereta; nilai balik skala muatan (0 = sudah diteruskan ke luar pintu timur). */
function geserKereta(k: Benda, sesudah: number, keluar: { x: number; z: number }): number {
  const d = LAJU_KERETA * sesudah, turun = Z_TRAKTOR - tengahZ(k), jauh = X_AKHIR - tengahX(k)
  keluar.z = Math.min(d, turun)
  keluar.x = jepit(d - turun, 0, jauh)
  return jepit(turun + jauh - d)
}
const geser = { x: 0, z: 0 }

/** Kereta ke-n: menunggu di cabangnya, pergi, atau baru datang. false = tidak tampak. */
function letakKereta(c: number, sejak: number, berangkat: number, t: number, keluar: PosisiKoper): boolean {
  const b = denah.kereta[c]!, mulai = sejak - GANTI_KERETA + 1.5
  if (t < mulai) return false
  keluar.x = tengahX(b); keluar.z = tengahZ(b); keluar.y = 0; keluar.arah = 0; keluar.skala = 1
  if (t < sejak) {
    const masuk = Z_TRAKTOR - tengahZ(b), sisa = (masuk + 2.6) * (1 - (t - mulai) / (sejak - mulai))
    keluar.z += Math.min(sisa, masuk)
    keluar.x -= Math.max(0, sisa - masuk)
    keluar.skala = jepit((t - mulai) / 0.8, 0.02)
  } else if (t >= berangkat) {
    const s = geserKereta(b, t - berangkat, geser)
    if (s <= 0) return false
    keluar.x += geser.x; keluar.z += geser.z
  }
  return true
}
/** Traktor untuk satu keberangkatan: menunggu di jalur tepat saat kereta mulai bergeser. */
function letakTraktor(c: number, berangkat: number, t: number, keluar: PosisiKoper): boolean {
  if (!Number.isFinite(berangkat)) return false
  const henti = tengahX(denah.kereta[c]!) + SAMBUNG, lama = (henti - X_AWAL) / LAJU_KERETA, turun = (Z_TRAKTOR - tengahZ(denah.kereta[c]!)) / LAJU_KERETA
  if (t < berangkat - lama) return false
  const x = t < berangkat ? henti - LAJU_KERETA * (berangkat - t) : henti + LAJU_KERETA * Math.max(0, t - berangkat - turun)
  if (x > X_AKHIR) return false
  keluar.x = x; keluar.z = Z_TRAKTOR; keluar.y = 0; keluar.arah = 0
  keluar.skala = jepit(x - X_AWAL, 0.02)
  return true
}
export const posisiKereta = (j: JadwalKoper, n: number, t: number, keluar: PosisiKoper) => letakKereta(j.kereta[n]!.cabang, j.kereta[n]!.sejak, j.kereta[n]!.berangkat, t, keluar)
export const posisiTraktor = (j: JadwalKoper, n: number, t: number, keluar: PosisiKoper) => letakTraktor(j.kereta[n]!.cabang, j.kereta[n]!.berangkat, t, keluar)

/** Waktu berangkat yang berbeda di satu cabang, urut naik. */
const berangkatCabang = (r: Rekaman, orang: number[]) => [...new Set(orang.map((i) => r.waktuKoper.kereta[i]!).filter((d) => d >= 0))].sort((a, b) => a - b)
/** Setengah ukuran kendaraan ditambah jarak aman. */
const SETENGAH = { x: 1.62, z: 0.8 }
/**
 * Waktu berangkat yang ditampilkan: sama dengan rekaman, atau mundur beberapa detik bila kereta, traktor, atau kereta penggantinya
 * akan bersinggungan dengan milik cabang lain di jalur traktor.
 */
function jadwalJalan(perCabang: number[][]): Map<number, number>[] {
  const hasil = perCabang.map(() => new Map<number, number>()), sudah: { c: number; d: number }[] = []
  const semua = perCabang.flatMap((w, c) => w.map((d) => ({ c, d }))).sort((a, b) => a.d - b.d || b.c - a.c)
  const a: PosisiKoper = { x: 0, y: 0, z: 0, arah: 0, skala: 1 }, b = { ...a }
  const letakSatu = (jenis: number, c: number, d: number, t: number, p: PosisiKoper) =>
    jenis === 0 ? letakTraktor(c, d, t, p) : jenis === 1 ? t >= d && letakKereta(c, -Infinity, d, t, p) : t < d + GANTI_KERETA && letakKereta(c, d + GANTI_KERETA, Infinity, t, p)
  const bentrok = (c: number, d: number, l: { c: number; d: number }) => {
    for (let t = Math.min(d, l.d) - 12; t < Math.max(d, l.d) + 14; t += 0.2) {
      for (let m = 0; m < 3; m++) if (letakSatu(m, c, d, t, a)) for (let n = 0; n < 3; n++) if (letakSatu(n, l.c, l.d, t, b) && Math.abs(a.x - b.x) < 2 * SETENGAH.x && Math.abs(a.z - b.z) < 2 * SETENGAH.z) return true
    }
    return false
  }
  for (const s of semua) {
    let d = s.d
    while (sudah.some((l) => l.c !== s.c && Math.abs(l.d - d) < 30 && bentrok(s.c, d, l))) d += 0.5
    sudah.push({ c: s.c, d })
    hasil[s.c]!.set(s.d, d)
  }
  return hasil
}

/** Bongkar di samping pesawat: mulai, jeda antarkoper, dan lama tiap koper masuk (dtk). */
const MULAI_BONGKAR = 4, JEDA_BONGKAR = 1.2, LAMA_BONGKAR = 0.8
const titikLuar: Titik = { x: 0, z: 0, arah: 0 }
/** Memindahkan koper yang sudah terletak di keretanya ke kereta di luar gedung. false = keretanya belum di luar atau tidak diteruskan. */
function muatanLuar(luar: readonly KeretaLuar[], c: number, berangkat: number, tempat: number, t: number, keluar: PosisiKoper): boolean {
  const b = denah.kereta[c]!, sampai = berangkat + (Z_TRAKTOR - tengahZ(b) + traktor[1]![0] - tengahX(b) - SAMBUNG) / LAJU_KERETA
  if (t < sampai) return false
  for (const k of luar) {
    if (k.gate !== c % 2 || Math.abs(k.keluar - sampai) > 0.01) continue
    const s = jarakPergi(k, k.rute.panjang, t) - SAMBUNG
    if (s < 0) return false
    k.rute.titik(s, titikLuar)
    const dx = keluar.x - tengahX(b), dz = keluar.z - tengahZ(b), cos = Math.cos(titikLuar.arah), sin = Math.sin(titikLuar.arah)
    keluar.x = titikLuar.x + dx * cos + dz * sin
    keluar.z = titikLuar.z - dx * sin + dz * cos
    keluar.arah += titikLuar.arah
    // Yang teratas dibongkar lebih dulu
    keluar.skala *= 1 - jepit((t - k.tiba - MULAI_BONGKAR - (39 - tempat) * JEDA_BONGKAR) / LAMA_BONGKAR)
    return true
  }
  return false
}

/** Fungsi murni dari t untuk koper milik penumpang i. */
export function posisiKoper(j: JadwalKoper, i: number, t: number, yL2: number, keluar: PosisiKoper): KeadaanKoper {
  const q = j.nomor[i]!, { r } = j
  if (q < 0 || !(t >= r.waktuKoper.serah[i]!)) return TIADA
  keluar.skala = 1
  if (t < j.keluarXray[q]!) {
    const d = sisaMaju(j, q, t)
    if (d <= 0) {
      const x = mesin.x0 - d
      keluar.x = Math.min(x, XM); keluar.z = ZS; keluar.y = Y_BAN; keluar.arah = 0
      if (x > XM - DALAM) return DI_MESIN
    } else if (d <= jalurMaju.panjang) { letak(jalurMaju, jalurMaju.panjang - d, keluar); keluar.y = Y_BAN }
    else if (d <= jalurMaju.panjang + SPIRAL) spiral(1 - (d - jalurMaju.panjang) / SPIRAL, yL2, keluar)
    else {
      const l = jalurLoket[r.loket[i]!]!
      letak(l, l.panjang - (d - jalurMaju.panjang - SPIRAL), keluar)
      keluar.y = yL2 + Y_L2
      keluar.skala = jepit((t - r.waktuKoper.serah[i]!) / 0.8, 0.02)
    }
    return TAMPAK
  }
  const c = cabangKoper(r.penerbangan[i]!)
  if (t < j.tibaUjung[q]!) {
    if (!(j.masukMeja[q]! >= 0)) letak(jalurSortir[c]!, j.lajuSortir * (t - j.keluarXray[q]!), keluar)
    else if (t >= j.gabung[q]!) letak(jalurGabung[c]!, j.lajuSortir * (t - j.gabung[q]!), keluar)
    else if (t >= j.bebasMeja[q]!) letak(jalurKembali, LAJU_MEJA * (t - j.bebasMeja[q]!), keluar)
    else {
      const d = sisaPeriksa(j, q, t)
      if (d > 0) letak(jalurPeriksa, jalurPeriksa.panjang - d, keluar)
      else letak(jalurMeja, -d, keluar)
    }
    if (keluar.x < XM + DALAM && Math.abs(keluar.z - ZS) < 0.01) return DI_MESIN
    // Ban sortir sedikit lebih tinggi daripada cabang, meja lebih tinggi lagi
    const z = keluar.z - ZS
    keluar.y = Y_BAN + (Y_CABANG - Y_BAN) * jepit(z / 1.2)
    if (keluar.z > cPeriksa.z1) keluar.y += (meja.h + 0.01 - Y_CABANG) * jepit((keluar.z - cPeriksa.z1) / 0.6)
    return TAMPAK
  }
  const ujung = CABANG[c]!, kereta = denah.kereta[c]!, sejak = t - j.tibaUjung[q]!
  const dariUjung = () => { asal.x = tengahX(ujung); asal.z = ujung.z1 - 0.4; asal.y = Y_CABANG; asal.arah = -Math.PI / 2 }
  if (!(j.berangkat[q]! >= 0)) {
    const n = j.nomorTertinggal[q]!, pindah = t - j.tertinggalSejak[n]! - TAHAN_TERTINGGAL
    if (pindah >= LARUT_PINDAH) {
      tempatZona(n, keluar)
      keluar.skala = jepit(pindah / LARUT_PINDAH - 1, 0.02)
      return TAMPAK
    }
    tempatLantai(j.tempat[q]!, false, ujung, keluar)
    keluar.arah = -Math.PI / 2
    dariUjung(); angkatDari(sejak / ANGKAT, keluar)
    if (pindah > 0) keluar.skala = jepit(1 - pindah / LARUT_PINDAH, 0.02)
    return TAMPAK
  }
  if (t < j.naikKereta[q]!) {
    tempatLantai(j.titipan[q]!, true, ujung, keluar)
    keluar.arah = -Math.PI / 2
    dariUjung(); angkatDari(sejak / ANGKAT, keluar)
    return TAMPAK
  }
  tempatKereta(j.tempat[q]!, kereta, keluar)
  const naik = (t - j.naikKereta[q]!) / ANGKAT
  if (naik < 1) {
    if (j.titipan[q]! >= 0) { tempatLantai(j.titipan[q]!, true, ujung, asal); asal.arah = -Math.PI / 2 } else dariUjung()
    angkatDari(naik, keluar)
  }
  if (t < r.waktuKoper.kereta[i]!) return TAMPAK
  if (t < j.berangkat[q]!) return PERGI
  if (j.luar && muatanLuar(j.luar, c, j.berangkat[q]!, j.tempat[q]!, t, keluar)) return keluar.skala > 0 ? PERGI : TIADA
  const s = geserKereta(kereta, t - j.berangkat[q]!, geser)
  if (s <= 0) return TIADA
  keluar.x += geser.x; keluar.z += geser.z; keluar.skala *= s
  return PERGI
}

const simpanan = new WeakMap<Rekaman, JadwalKoper>()
/** Jadwal yang disusun sekali per rekaman, dipakai bersama oleh adegan dan kamera. */
export function jadwalKoper(r: Rekaman): JadwalKoper {
  let j = simpanan.get(r)
  if (!j) simpanan.set(r, (j = susunKoper(r)))
  return j
}
