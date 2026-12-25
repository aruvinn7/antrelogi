import type { Rekaman } from '../mesin/tipe'
import { buatAntrean, cacah, pembaca, type Antrean } from './baca'
import { denah, TAPAK, URUTAN_JALUR, type Lantai } from './denah'
import { letakTerlambat } from './tempat-tertinggal'

/**
 * Posisi semua orang sebagai fungsi murni dari waktu simulasi t.
 *
 * Sekali per rekaman, perjalanan tiap orang disusun menjadi ruas (jalan, antre, diam) yang ujungnya bersambung,
 * jadi tidak ada lompatan. Saat antre, jarak dari kepala antrean = maks(tempatnya di barisan, sisa jalannya). Kedua suku itu
 * selalu berjarak minimal satu tempat dari orang di depannya, sehingga dua orang di satu antrean tidak pernah bertumpuk.
 *
 * Semua orang berada di lantai 2 dan bergerak dari kiri (pintu) ke kanan (gate).
 * Waktu masuk dan keluar tahap tetap dari mesin. Jalan kaki boleh meminjam waktu tahap sesudahnya (desain-3d.md 7.3).
 */

type P = readonly [number, number]
export const MAKS_ORANG = 1000
export const KLIP = { jalan: 0, jalanKoper: 1, berdiri: 2, maju: 3, duduk: 4, baki: 5, gerbang: 6, ambil: 7, ketik: 8, xray: 9, angkat: 10, ponsel: 11 } as const

/** Laju jalan di gambar bila waktunya longgar, m per detik simulasi. Lebih pelan dari 1,3 supaya masih terlihat pada 120x. */
const LAJU_SANTAI = 0.9
/** Di lorong panjang antartahap waktunya sangat longgar. */
const LAJU_LORONG = 0.75
const LAJU_MAKS_ANTRE = 1.6
/** Bagian waktu dilayani yang boleh dipakai berjalan ke tempatnya. */
const PINJAM = 0.4
/** Maju satu tempat: lama langkah, tundaan per orang ke belakang, dan batas tundaan (detik simulasi). */
const LANGKAH = 36, RAMBAT = 6, RAMBAT_MAKS = 30, JENDELA = LANGKAH + RAMBAT_MAKS
const JARAK_RAPAT = 0.66
/** Jarak waktu dua orang yang masuk lorong antrean keamanan. */
const JEDA_LORONG = 1.1
/** Yang terlambat berdiri di depan gate yang sudah tutup selama ini, lalu ke meja bantuan dan tetap di sana sampai akhir pagi. */
const DI_GATE_TUTUP = 14
/** Paling singkat di dalam toko sebelum keluar lagi untuk naik pesawat. */
const DI_TOKO = 45
/** Ruang tunggu sengaja digambar lapang: selebihnya masuk `sisa` 'tunggu'. Perhitungannya tetap memakai semua orang. */
const MAKS_DUDUK = 78, MAKS_BERDIRI = 14

export interface PosisiOrang {
  jumlah: number
  /** y dihitung dari muka `lantai`-nya */
  x: Float32Array; y: Float32Array; z: Float32Array
  arah: Float32Array
  klip: Uint8Array
  /** 0..1 di dalam klip. Klip jalan: 1,40 m per putaran; klip maju: satu tempat per putaran; lainnya hanya pergeseran awal per orang */
  fase: Float32Array
  /** detik menunggu di antrean yang sedang diikuti */
  tunggu: Float32Array
  orang: Int16Array
  /** 2 = di dalam gedung, 3 = dek turun penumpang di depan pintu. Penumpang tidak pernah ke lantai 1 */
  lantai: Uint8Array
  /** laju, m per detik simulasi */
  cepat: Float32Array
  /** 0..1, muncul dan menghilang */
  larut: Float32Array
  /** 1 bila masih membawa koper bagasi */
  bawaKoper: Uint8Array
  /**
   * Orang yang ada di terminal tetapi tidak diisi ke larik, menurut tempatnya: garis antre penuh, ruang tunggu penuh, atau larik penuh.
   * `lain` = sedang di luar antrean dan ruang tunggu. jumlah + semua sisa = semua orang di terminal. Isinya selalu objek yang sama.
   */
  sisa: { antrean: string; orang: number }[]
}
export const NAMA_SISA = ['checkin', 'loket1', 'loket2', 'loket3', 'loket4', 'loket5', 'loket6', 'loket7', 'loket8', 'keamanan', 'tunggu', 'lain'] as const
const SISA_KEAMANAN = 9, SISA_TUNGGU = 10, SISA_LAIN = 11

export function buatPosisi(n = MAKS_ORANG): PosisiOrang {
  const f = () => new Float32Array(n)
  return { jumlah: 0, x: f(), y: f(), z: f(), arah: f(), klip: new Uint8Array(n), fase: f(), tunggu: f(), orang: new Int16Array(n), lantai: new Uint8Array(n), cepat: f(), larut: f(), bawaKoper: new Uint8Array(n), sisa: NAMA_SISA.map((antrean) => ({ antrean, orang: 0 })) }
}

/** Garis antre yang dipakai pada rekaman ini, ekor ke kepala. Pembatas dan label memakai garis yang sama. */
export interface GarisAntre { id: string; l: Lantai; titik: readonly P[]; panjang: number; jarak: number; kapasitas: number; rapat: boolean }

/** Dari urutan buka di Rekaman ke indeks jalur di denah (0-3). */
export const jalurDenah = (r: Rekaman, i: number): number => (r.jalur[i]! < 0 ? -1 : URUTAN_JALUR[r.jalur[i]!]! - 1)

const panjang = (p: readonly P[]) => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]); return d }
const undi = (i: number, k: number) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }

/** Tempat masuk ke barisan: s = jarak ke kepala, lewat = titik lorong sebelum gerbang. */
interface Gerbang { s: number; lewat: P[] }
interface Baris extends GarisAntre { a: Antrean; /** indeks di `sisa`; -1 = baris gerbang badan, dihitung sebagai `lain` */ sisa: number; gerbang: Gerbang[]; /** jalan dari lorong ke samping sebuah titik di dalam barisan */ sela(p: P): P[]; /** ruas antre tiap urutan */ ruas: Int32Array; pindai: boolean }

const JALAN = 0, ANTRE = 1, DIAM = 2
const MUNCUL = 1, HILANG = 2, KOPER = 4

/** mesin: orang yang harus > 2 m/dtk bila tiba persis pada waktu mesin. gambar: yang memang > 2 m/dtk di gambar. */
export interface Kecepatan { garis: string; orang: number; mesin: number; gambar: number; maks: number }
interface Jadwal {
  mulai: Float64Array; selesai: Float64Array; ruasAwal: Int32Array
  t0: Float64Array; jenis: Uint8Array; klip: Uint8Array; tanda: Uint8Array
  pAwal: Int32Array; len: Float32Array; masukArah: Float32Array; arah: Float32Array; lama: Float32Array
  baris: Int8Array; urut: Int32Array; v: Float32Array; Z: Float64Array
  px: Float32Array; pz: Float32Array; pd: Float32Array
  daftarBaris: Baris[]
  /** orang yang tidak kebagian tempat di ruang tunggu */
  penuhDari: Float64Array; penuhSampai: Float64Array
  kecepatan: Kecepatan[]
}

// ---------- barisan
let vTempat = 0
/** Tempat di barisan (0 = kepala), halus terhadap t. Mengisi vTempat dengan lajunya. n0 = yang sudah lama pergi. */
function tempatHalus(a: Antrean, k: number, t: number, n0: number): number {
  let n = k - n0, v = 0
  if (n <= 0) { vTempat = 0; return 0 }
  for (let j = n0; j < k && a.layan[j]! < t; j++) {
    const x = (t - a.layan[j]! - Math.min((k - j - 1) * RAMBAT, RAMBAT_MAKS)) / LANGKAH
    if (x <= 0) continue
    if (x >= 1) n -= 1
    else { n -= x * x * (3 - 2 * x); v += (6 * x * (1 - x)) / LANGKAH }
  }
  vTempat = v
  return n < 1e-6 ? 0 : n
}

/** Tempat berdiri yang diturunkan dari denah. */
const tempat = (() => {
  const keLoket = denah.jalan('ke-loket').titikSudut, keAman = denah.jalan('ke-keamanan').titikSudut, tunggu = denah.jalan('ke-tunggu').titikSudut
  const jalur = denah.jalurKeamanan.map((_, j) => {
    const rol = denah.benda(`rol-baki${j + 1}`), amb = denah.benda(`rol-ambil${j + 1}`), alat = denah.benda(`xray${j + 1}`), z0 = denah.jalurTepiZ[j]!
    // Dari alat ke luar: orang di petak (1,45), baris gerbang (2,25), lajur masuk dan keluar (2,65)
    return { xRol: rol.x0, xGerbang: (alat.x0 + alat.x1) / 2, zPetak: z0 + 1.45, zBaris: z0 + 2.25, zLajur: z0 + 2.65, petakBaki: (n: number) => rol.x0 + ((rol.x1 - rol.x0) * (n + 0.5)) / 4, petakAmbil: (n: number) => amb.x0 + ((amb.x1 - amb.x0) * (n + 0.5)) / 4 }
  })
  const kursi: { x: number; z: number; arah: number; lorong: number }[] = []
  const kolom = [...new Set(denah.kursi.map((k) => k.x))].sort((a, b) => a - b), selang = kolom[1]! - kolom[0]!
  for (const k of denah.kursi) for (let j = 0; j < k.n; j++) for (const sisi of [-1, 1]) kursi.push({ x: k.x + sisi * 0.33, z: k.z + (j - (k.n - 1) / 2) * 0.55, arah: sisi > 0 ? 0 : Math.PI, lorong: k.x + (sisi * selang) / 2 })
  // Tempat berdiri: satu baris di tiap sisi lorong tengah, di antara dua kelompok kursi
  const zLorong = tunggu[2]![1], xGate = tunggu[2]![0], berdiri: { x: number; z: number }[] = []
  for (const z of [zLorong - 2.6, zLorong + 2.6]) for (let x = kolom[0]! - 1; x < xGate - 1; x += 1.15) berdiri.push({ x, z })
  const toko = denah.benda('toko')
  return {
    /** tempat dilayani di depan loket, lorong menuju loket, dan lorong keluar menuju keamanan */
    zLoket: keLoket[keLoket.length - 1]![1], zKeLoket: keLoket[1]![1], zKeluar: keAman[1]![1], xLorong: keAman[2]![0],
    /** lorong di muka antrean keamanan */
    zMuka: denah.jalan('antre-keamanan').titikSudut[0]![1] + 0.9,
    jalur, kursi, berdiri, zLorong, xGate, xKeluar: tunggu[0]![0], 
    /** ujung jalan naik pesawat: di dalam pangkal garbarata, jadi orang memudar di balik dindingnya */
    xDalam: TAPAK.x + 1.6,
    /** titik muncul dan keluar dari balik toko, lajur ke timur, lajur di antara toko dan kursi */
    balikToko: [toko.x0 - 0.8, toko.z0 + 1.2] as P, zToko: toko.z1 + 1.2, xToko: (toko.x1 + kolom[0]!) / 2,
    /** dari gate ke zona-terlambat: di antara kursi dan meja gate, lalu di depan barisan pertamanya */
    xTurun: (kolom[kolom.length - 1]! + 0.65 + denah.benda('meja-gate1').x0) / 2, zZona: denah.benda('zona-terlambat').z0 - 0.75,
    lajurZ: ['gate1', 'gate2'].map((g) => denah.jalan(g).titikSudut[2]![1]), toko,
  }
})()

function buatBaris(r: Rekaman): Baris[] {
  const p = pembaca(r), hasil: Baris[] = []
  const terpanjang = (a: Antrean) => { let m = 0; for (let k = 0; k < a.orang.length; k++) m = Math.max(m, k - cacah(a.layan, a.masuk[k]!)); return m }
  const pasang = (id: string, l: Lantai, a: Antrean, sisa: number, biasa: P[], padat: P[], maks: number, jedaDasar: number, gerbang: (t: P[]) => Gerbang[], sela: (p: P, rapat: boolean) => P[]) => {
    // Sedikit kepenuhan: berdiri lebih rapat. Lebih dari itu: lajur dilipat atau baris dirapatkan (desain-3d.md 2.4).
    const rapat = maks * JARAK_RAPAT > panjang(biasa), titik = rapat ? padat : biasa, pj = panjang(titik)
    const jarak = Math.min(jedaDasar, Math.max(JARAK_RAPAT, pj / Math.max(1, maks)))
    hasil.push({ id, l, titik, panjang: pj, jarak, kapasitas: Math.floor(pj / jarak + 1e-6) + 1, rapat, a, sisa, gerbang: gerbang(titik), sela: (q) => sela(q, rapat), ruas: new Int32Array(a.orang.length).fill(-1), pindai: sisa < 0 })
  }
  const zLorong = denah.jalan('masuk').titikSudut[2]![1], tunggal = denah.jalan('antre-tunggal')
  /** Pita dibuka di tiap belokan yang menghadap lorong: titik kedua belokan itu (sumbu 0 = x, 1 = z). */
  const belokan = (g: P[], sumbu: 0 | 1, tepi: number, lewat: (p: P) => P[]) => {
    const total = panjang(g), h: Gerbang[] = []
    for (let i = g.length - 1; i >= 0; i--) if (g[i]![sumbu] === tepi && (i === 0 || g[i - 1]![sumbu] === tepi)) h.push({ s: total - panjang(g.slice(0, i + 1)), lewat: lewat(g[i]!) })
    return h
  }
  if (r.kendali.antrean === 'satu') {
    const t = tunggal.titikSudut, kepala = t[t.length - 1]!, [x0, zA] = t[0]!, x1 = t[1]![0], zB = kepala[1], xL = x0 - 1.1
    // Baris ganjil banyaknya, supaya baris terakhir tetap mulai dari sisi lorong
    const BARIS = 15, padat: P[] = []
    for (let b = 0; b < BARIS; b++) { const z = zA + ((zB - zA) * b) / (BARIS - 1); padat.push([b % 2 ? x1 : x0, z], b === BARIS - 1 ? kepala : [b % 2 ? x0 : x1, z]) }
    pasang('checkin', 'L2', p.checkin, 0, [...t], padat, terpanjang(p.checkin), tunggal.jedaAntre, (g) => belokan(g, 0, x0, (q) => [[xL, zLorong], [xL, q[1]]]),
      (q, rapat) => { const z = q[1] + (rapat ? 0.44 : 0.77); return [[xL, zLorong], [xL, z], [q[0], z]] })
  } else {
    for (let l = 0; l < 8; l++) {
      const t = denah.jalan(`antre-loket${l + 1}`).titikSudut, [x, z0] = t[0]!, z1 = t[1]![1], d = 0.8, zb = z1 + 0.75
      const padat: P[] = [[x - d, z0], [x - d, zb], [x, zb], [x, z0], [x + d, z0], [x + d, z1], [x, z1]]
      pasang(`loket${l + 1}`, 'L2', p.perLoket[l]!, l + 1, [...t], padat, terpanjang(p.perLoket[l]!), tunggal.jedaAntre, (g) => belokan(g, 1, z0, (q) => [[q[0], zLorong]]),
        // Di sela dua antrean loket
        (q) => [[x + 1.25, zLorong], [x + 1.25, q[1]]])
    }
  }
  const aman = denah.jalan('antre-keamanan'), t = aman.titikSudut, x0 = t[0]![0], x1 = t[t.length - 1]![0], zA = t[0]![1], zB = t[1]![1], ujung = t[t.length - 1]!
  const BARIS = 11, padat: P[] = []
  for (let b = 0; b < BARIS; b++) { const x = x0 + ((x1 - x0) * b) / (BARIS - 1); padat.push([x, b % 2 ? zB : zA], b === BARIS - 1 ? ujung : [x, b % 2 ? zA : zB]) }
  pasang('keamanan', 'L2', p.keamanan, 9, [...t], padat, terpanjang(p.keamanan), aman.jedaAntre, (g) => belokan(g, 1, zA, (q) => [[q[0], tempat.zMuka]]),
    (q, rapat) => { const x = q[0] + (rapat ? 0.45 : 0.75); return [[x, tempat.zMuka], [x, q[1]]] })
  // Menunggu giliran gerbang badan, satu per jalur; hanya dipakai di dalam berkas ini
  const w = r.waktu, isi: number[][] = [[], [], [], []]
  for (let i = 0; i < r.jumlah; i++) if (w.pindai[i]! >= 0 && w.ambil[i]! >= 0 && r.jalur[i]! >= 0) isi[jalurDenah(r, i)]!.push(i)
  isi.forEach((o, j) => {
    const x = tempat.jalur[j]!, garis: P[] = [[x.xRol, x.zBaris], [x.xGerbang, x.zBaris]]
    pasang(`gerbang${j + 1}`, 'L2', buatAntrean(o, (i) => w.pindai[i]!, (i) => w.ambil[i]!), -1, garis, garis, 0, 0.8, () => [], () => [])
  })
  return hasil
}

const simpananBaris = new WeakMap<Rekaman, Baris[]>()
const barisUntuk = (r: Rekaman): Baris[] => { let b = simpananBaris.get(r); if (!b) simpananBaris.set(r, (b = buatBaris(r))); return b }
/** Garis antre check-in dan keamanan pada rekaman ini, sudah termasuk bentuk lipat bila antreannya panjang. */
export const garisAntre = (r: Rekaman): readonly GarisAntre[] => barisUntuk(r).filter((b) => !b.pindai)

// ---------- penyusunan perjalanan
function susun(r: Rekaman): Jadwal {
  const n = r.jumlah, w = r.waktu, baris = barisUntuk(r), satu = r.kendali.antrean === 'satu', baca = pembaca(r)
  const t0: number[] = [], jenis: number[] = [], klip: number[] = [], tanda: number[] = [], pAwal: number[] = [], pBanyak: number[] = [], len: number[] = [], masukArah: number[] = [], arah: number[] = [], lama: number[] = [], brs: number[] = [], urut: number[] = [], V: number[] = [], Z: number[] = [], sG: number[] = []
  const px: number[] = [], pz: number[] = [], pd: number[] = []
  const milik: number[][] = Array.from({ length: n }, () => []), selesai = new Float64Array(n).fill(-1), arahKini = new Float32Array(n), xk = new Float32Array(n), zk = new Float32Array(n)
  const kec = new Map<string, Kecepatan>()
  const catat = (garis: string, jarak: number, waktuMesin: number, v: number) => {
    let k = kec.get(garis)
    if (!k) kec.set(garis, (k = { garis, orang: 0, mesin: 0, gambar: 0, maks: 0 }))
    k.orang++
    if (jarak > 2.0001 * waktuMesin) k.mesin++
    if (v > 2.0001) k.gambar++
    k.maks = Math.max(k.maks, v)
  }

  const ruas = (i: number, t: number, j: number, k: number, b: number, titik: readonly P[], d: number): number => {
    const s = t0.length
    t0.push(t); jenis.push(j); klip.push(k); tanda.push(b); pAwal.push(px.length); pBanyak.push(titik.length); lama.push(d); brs.push(-1); urut.push(-1); V.push(0); Z.push(0); sG.push(0); arah.push(0); masukArah.push(arahKini[i]!)
    let c = 0
    titik.forEach((q, m) => { if (m) c += Math.hypot(q[0] - titik[m - 1]![0], q[1] - titik[m - 1]![1]); px.push(q[0]); pz.push(q[1]); pd.push(c) })
    len.push(c); milik[i]!.push(s)
    return s
  }
  const taruh = (i: number, p: P) => { xk[i] = p[0]; zk[i] = p[1] }
  const sini = (i: number): P => [xk[i]!, zk[i]!]
  const jalan = (i: number, t: number, t1: number, titik: P[], b = 0, k: number = KLIP.jalan) => {
    ruas(i, t, JALAN, k, b, titik, Math.max(0.05, t1 - t))
    const e = titik.length - 1
    for (let m = e; m > 0; m--) { const dx = titik[m]![0] - titik[m - 1]![0], dz = titik[m]![1] - titik[m - 1]![1]; if (Math.hypot(dx, dz) > 0.02) { arahKini[i] = Math.atan2(-dz, dx); break } }
    taruh(i, titik[e]!)
  }
  const diam = (i: number, t: number, a: number, k: number, b = 0) => { arah[ruas(i, t, DIAM, k, b, [sini(i)], 0)] = a; arahKini[i] = a }
  const berdiri = (i: number, k: number) => (undi(i, k) < 0.3 ? KLIP.ponsel : KLIP.berdiri)

  const tempatPada = (q: Baris, k: number, t: number) => tempatHalus(q.a, k, t, cacah(q.a.layan, t - JENDELA)) * q.jarak
  const sPada = (s: number, t: number): number => Math.min(len[s]!, Math.max(tempatPada(baris[brs[s]!]!, urut[s]!, t), V[s]! * (Z[s]! - t)))
  /** Sisa lintasan ruas s mulai dari jarak `dari` ke kepala. */
  const ekor = (s: number, dari: number): P[] => {
    const d = len[s]! - dari, a = pAwal[s]!, b = a + pBanyak[s]!
    let m = a + 1
    while (m < b - 1 && pd[m]! <= d) m++
    const u = (d - pd[m - 1]!) / Math.max(1e-6, pd[m]! - pd[m - 1]!), h: P[] = [[px[m - 1]! + (px[m]! - px[m - 1]!) * u, pz[m - 1]! + (pz[m]! - pz[m - 1]!) * u]]
    for (; m < b; m++) h.push([px[m]!, pz[m]!])
    return h
  }
  /** Garis antre dari jarak s sampai kepala. */
  const potong = (q: Baris, s: number): P[] => {
    const d = Math.max(0, q.panjang - s), h: P[] = []
    let c = 0
    for (let m = 1; m < q.titik.length; m++) {
      const a = q.titik[m - 1]!, e = q.titik[m]!, u = Math.hypot(e[0] - a[0], e[1] - a[1])
      if (c + u > d + 1e-6) { if (!h.length) { const f = (d - c) / u; h.push([a[0] + (e[0] - a[0]) * f, a[1] + (e[1] - a[1]) * f]) } h.push(e) }
      c += u
    }
    return h.length ? h : [q.titik[q.titik.length - 1]!]
  }

  /** Masuk barisan pada urutan k. `awalan` = titik dari tempat sekarang sampai lorong. Mengembalikan lintasan sisa pada saat dilayani. */
  const antre = (i: number, nq: number, k: number, t: number, awalan: P[], b: number, kl: number, nama: string, waktuMesin: number): P[] => {
    const q = baris[nq]!, layan = q.a.layan[k]!, ujung = q.titik[q.titik.length - 1]!
    let dulu = -1, disusul = false
    for (let m = k - 1; m >= 0; m--) if (q.ruas[m]! >= 0) { dulu = q.ruas[m]!; break }
    for (let m = k + 1; m < q.ruas.length && m < k + 80; m++) if (q.ruas[m]! >= 0) { disusul = true; break }
    const sDulu = dulu >= 0 && q.a.layan[urut[dulu]!]! > t ? sPada(dulu, t) : -1
    const dalamJalan = sDulu >= 0 && sDulu > tempatPada(q, urut[dulu]!, t) + 0.01
    let titik: P[], sg: number
    if (q.pindai) {
      // Dari petak baki ke belakang orang terakhir, lalu maju
      sg = Math.max(tempatPada(q, k, t), sDulu >= 0 ? sDulu + q.jarak : 0, ujung[0] - awalan[0]![0] - 0.35)
      titik = [awalan[0]!, [ujung[0] - sg, ujung[1]], ujung]
    } else if (disusul) {
      // Dilayani lebih dulu tetapi datang belakangan: tempatnya sudah kosong, ia masuk dari samping
      sg = Math.min(q.panjang, tempatPada(q, k, t))
      for (let u = 0; u < 3; u++) sg = Math.min(q.panjang, tempatPada(q, k, t + (panjang([...awalan, ...q.sela(potong(q, sg)[0]!)]) + sg) / LAJU_SANTAI))
      const p = potong(q, sg)
      titik = [...awalan, ...q.sela(p[0]!), ...p]
    } else {
      const perlu = Math.max(tempatPada(q, k, t), dalamJalan ? sG[dulu]! : 0)
      const g = q.gerbang.find((x) => x.s >= perlu - 1e-3) ?? q.gerbang[q.gerbang.length - 1]!
      sg = g.s
      titik = [...awalan, ...g.lewat, ...potong(q, sg)]
    }
    const s = ruas(i, t, ANTRE, kl, b, titik, 0), S = len[s]!
    const v = Math.min(LAJU_MAKS_ANTRE, Math.max(LAJU_SANTAI, S / Math.max(1, layan - t)))
    let z = t + S / v
    if (dulu >= 0) {
      const sb = Math.min(sg, sG[dulu]!), vd = V[dulu]!
      z = Math.max(z, Z[dulu]! + q.jarak / vd, Z[dulu]! - (sb - q.jarak) / vd + sb / v)
    }
    brs[s] = nq; urut[s] = k; V[s] = v; Z[s] = z; sG[s] = sg; q.ruas[k] = s
    if (nama) catat(nama, S - Math.min(S, tempatPada(q, k, t + waktuMesin)), waktuMesin, v)
    const sisa = ekor(s, sPada(s, layan))
    if (sisa.length > 1) arahKini[i] = Math.atan2(-(sisa[1]![1] - sisa[0]![1]), sisa[1]![0] - sisa[0]![0])
    taruh(i, sisa[0]!)
    return sisa
  }
  /** Berjalan ke tempat dilayani, meminjam sebagian waktu layanan. Mengembalikan saat tiba. */
  const keTempat = (i: number, t: number, sampai: number, titik: P[], b: number, k: number, nama: string, waktuMesin: number): number => {
    const L = panjang(titik), v = Math.max(LAJU_SANTAI, L / Math.max(0.5, PINJAM * (sampai - t))), tiba = t + L / v
    if (L > 0.01) jalan(i, t, tiba, titik, b, k)
    catat(nama, L, waktuMesin, v)
    return tiba
  }

  // 1. Pintu sampai check-in selesai, menurut urutan tiba
  const masuk = denah.jalan('masuk').titikSudut, langsung = denah.jalan('langsung').titikSudut, dekX = denah.benda('dek-turun').x0 + 0.4
  const mulai = Float64Array.from(w.tiba)
  const urutTiba = Array.from({ length: n }, (_, i) => i).sort((a, b) => mulai[a]! - mulai[b]! || a - b)
  const awalJalan: P[][] = new Array(n)
  for (const i of urutTiba) {
    const berkoper = baca.urutCheckin[i]! >= 0, pintu = berkoper ? masuk : langsung, off = (undi(i, 1) - 0.5) * 0.6
    const depan: P[] = [[dekX, pintu[0]![1] + (undi(i, 2) - 0.5) * 7], [pintu[0]![0] - 0.9, pintu[0]![1] + off * 2.4], [pintu[0]![0] + 0.5, pintu[0]![1] + off]]
    taruh(i, depan[0]!)
    if (!berkoper) { awalJalan[i] = [...depan, ...langsung.slice(1, 4).map((q): P => [q[0] + off, q[1] + off]), [tempat.xLorong + off, tempat.zMuka]]; continue }
    const xl = denah.jalan(`antre-loket${r.loket[i]! + 1}`).titikSudut[0]![0]
    const sisa = antre(i, satu ? 0 : r.loket[i]!, baca.urutCheckin[i]!, mulai[i]!, [...depan, ...masuk.slice(1, 3).map((q): P => [q[0] + off, q[1] + off])], KOPER | MUNCUL, KLIP.jalanKoper, 'pintu ke antrean check-in', w['antre-checkin'][i]! - mulai[i]!)
    const c = w.checkin[i]!, habis = w.turun[i]!, zk = tempat.zKeLoket + off * 0.5, depanLoket: P = [xl, tempat.zLoket]
    const titik: P[] = satu ? [...sisa, [sisa[sisa.length - 1]![0], zk], [xl, zk], depanLoket] : [...sisa, depanLoket]
    const tiba = keTempat(i, c, habis, titik, KOPER, KLIP.jalanKoper, 'kepala antrean ke loket', satu ? panjang(titik) / 1.3 : 5)
    // Menghadap petugas (-z)
    if (tiba < habis) diam(i, tiba, Math.PI / 2, berdiri(i, 3), KOPER)
    awalJalan[i] = [sini(i), [xl + 0.6, tempat.zKeluar + off * 0.5], [tempat.xLorong + off, tempat.zKeluar + off * 0.5], [tempat.xLorong + off, tempat.zMuka]]
  }

  // 2. Lorong ke antrean keamanan, menurut urutan antrenya
  const nK = satu ? 1 : 8, qK = baris[nK]!
  const keBaki: P[][] = new Array(n)
  let lorongKosong = -Infinity
  for (let k = 0; k < qK.a.orang.length; k++) {
    const i = qK.a.orang[k]!, tanpa = baca.urutCheckin[i]! < 0, dari = tanpa ? mulai[i]! : w.turun[i]!, p = awalJalan[i]!
    const L = panjang(p), layan = qK.a.layan[k]!, mesin = w['antre-keamanan'][i]!
    // Bila tidak ada antrean, 18 m dari mulut lorong ke kepala antrean ikut diperhitungkan supaya ia sampai tepat waktu
    const v = Math.min(LAJU_MAKS_ANTRE, Math.max(LAJU_LORONG, (L + 18) / Math.max(1, layan - dari)))
    const e = Math.max(lorongKosong + JEDA_LORONG, Math.min(dari + L / v, mesin))
    lorongKosong = e
    jalan(i, dari, e, p, tanpa ? MUNCUL : 0)
    catat(tanpa ? 'pintu ke lorong keamanan' : 'loket ke lorong keamanan', L, mesin - dari, L / (e - dari))
    keBaki[i] = antre(i, nK, k, e, [sini(i)], 0, KLIP.jalan, 'lorong ke antrean keamanan', Math.max(1, mesin - e))
  }

  // 3. Tempat baki
  const bagi = denah.jalan('bagi-jalur').titikSudut
  for (let k = 0; k < qK.a.orang.length; k++) {
    const i = qK.a.orang[k]!, j = tempat.jalur[jalurDenah(r, i)]
    if (!j) continue
    const x = j.petakBaki(r.tempatBaki[i]!), habis = w.pindai[i]!
    const tiba = keTempat(i, w.baki[i]!, habis, [...keBaki[i]!, bagi[1]!, [bagi[1]![0], j.zLajur], [x, j.zLajur], [x, j.zPetak]], 0, KLIP.jalan, 'kepala antrean ke tempat baki', 4)
    if (tiba < habis) diam(i, tiba, Math.PI / 2, KLIP.baki)
  }
  // 4. Gerbang badan, lalu ambil barang
  for (let nq = nK + 1; nq < baris.length; nq++) {
    const q = baris[nq]!, j = tempat.jalur[nq - nK - 1]!
    for (let k = 0; k < q.a.orang.length; k++) {
      const i = q.a.orang[k]!, sisa = antre(i, nq, k, w.pindai[i]!, [sini(i)], 0, KLIP.jalan, '', 0)
      const x = j.petakAmbil(r.tempatAmbil[i]!), c = w.ambil[i]!, habis = w.naik[i]!
      const tiba = keTempat(i, c, habis, [...sisa, [x, j.zBaris], [x, j.zPetak]], 0, KLIP.jalan, 'gerbang ke tempat ambil', PINJAM * (habis - c))
      if (tiba < habis) diam(i, tiba, Math.PI / 2, KLIP.ambil)
    }
  }

  // 5. Ruang tunggu, gate
  const urutNaik = urutTiba.filter((i) => w.tunggu[i]! >= 0 && w.naik[i]! >= 0 && milik[i]!.length && tempat.jalur[jalurDenah(r, i)]).sort((a, b) => w.tunggu[a]! - w.tunggu[b]! || a - b)
  const naikPesawat = w['naik-pesawat'], diPintu = new Float64Array(n).fill(NaN), pintuKosong = [-Infinity, -Infinity]
  for (const i of urutNaik.filter((i) => naikPesawat[i]! >= 0).sort((a, b) => naikPesawat[a]! - naikPesawat[b]! || a - b)) {
    const g = r.penerbangan[i]! % 2
    diPintu[i] = pintuKosong[g] = Math.max(naikPesawat[i]!, pintuKosong[g]! + 1.5)
  }
  const kosongKursi = new Float64Array(tempat.kursi.length).fill(-1), kosongBerdiri = new Float64Array(tempat.berdiri.length).fill(-1)
  const penuhDari = new Float64Array(n).fill(Infinity), penuhSampai = new Float64Array(n).fill(-Infinity)
  /** Yang tidak kebagian tempat di gambar: menunggu di toko, dihitung sebagai sisa, dan muncul lagi dari balik toko pada gilirannya naik. */
  const keToko = (off: number, i: number, dari: P[]): P[] => { const k = tempat.toko, x = k.x0 + 1 + undi(i, 10) * (k.x1 - k.x0 - 2), zt = tempat.zToko - 0.35 + off * 0.5, e = dari[dari.length - 1]!; return [...dari, [e[0], zt], [x, zt], [x, k.z1 + 0.05]] }
  const letakZona = { x: 0, z: 0, arah: 0 }
  let nomorTerlambat = 0
  for (const i of urutNaik) {
    const j = tempat.jalur[jalurDenah(r, i)]!, t = w.naik[i]!, off = (undi(i, 5) - 0.5) * 0.6, a = sini(i), zl = tempat.zLorong + off, xg = tempat.xGate + off * 0.5
    const d = diPintu[i]!, zg = tempat.lajurZ[r.penerbangan[i]! % 2]!, pintu: P = [tempat.xDalam, zg]
    const keluarJalur: P[] = [a, [a[0] + 0.3, j.zLajur], [tempat.xKeluar + off, j.zLajur]], pangkal: P[] = [...keluarJalur, [tempat.xKeluar + off, zl]]
    if (Number.isNaN(d)) {
      // Terlambat: berjalan cepat ke gate, berdiri sebentar di depan pintu yang sudah tutup, lalu ke meja bantuan
      const q: P[] = [...pangkal, [xg, zl], [xg, zg + off], [TAPAK.x - 1.2 - undi(i, 12) * 0.8, zg + off]], L = panjang(q)
      const v = Math.min(1.5, Math.max(1, L / Math.max(1, w.tunggu[i]! - t))), sampai = t + L / v
      jalan(i, t, sampai, q)
      catat('tempat ambil ke gate yang tutup', L, w.tunggu[i]! - t, v)
      diam(i, sampai, 0, KLIP.berdiri)
      const pergi = Math.max(sampai, w.tunggu[i]!) + DI_GATE_TUTUP, dari: P[] = [sini(i), [tempat.xTurun + off * 0.6, zg + off]]
      if (r.terlambat[i] && letakTerlambat(nomorTerlambat++, letakZona)) {
        const zz = tempat.zZona + off * 0.5, h: P[] = [...dari, [tempat.xTurun + off * 0.6, zz], [letakZona.x, zz], [letakZona.x, letakZona.z]], tiba = pergi + panjang(h) / LAJU_LORONG
        jalan(i, pergi, tiba, h)
        diam(i, tiba, letakZona.arah, berdiri(i, 13))
        selesai[i] = Infinity
      } else {
        const h = keToko(off, i, [...dari, [tempat.xTurun + off * 0.6, zl], [tempat.xToko + off, zl]])
        selesai[i] = penuhDari[i] = pergi + panjang(h) / LAJU_SANTAI
        jalan(i, pergi, selesai[i]!, h, HILANG)
        penuhSampai[i] = Infinity
      }
      continue
    }
    const q0: P[] = [...pangkal, [xg, zl], [xg, zg + off * 0.4], pintu], Lq0 = panjang(q0)
    if (d - t < Lq0 / 0.5) { // tidak ada waktu duduk
      const akhir = Math.max(d, t + Lq0 / LAJU_MAKS_ANTRE)
      jalan(i, t, akhir, q0, HILANG)
      catat('tempat ambil langsung ke pintu gate', Lq0, d - t, Lq0 / (akhir - t))
      selesai[i] = akhir
      continue
    }
    let duduk = 0, tegak = 0
    for (const s of kosongKursi) if (s > t) duduk++
    for (const s of kosongBerdiri) if (s > t) tegak++
    let pilih = -1, nilai = Infinity, q: P[], keluar: P[], hadap: number, kl: number, kosong: Float64Array
    for (let s = 0; duduk < MAKS_DUDUK && s < tempat.kursi.length; s++) {
      if (kosongKursi[s]! > t) continue
      const m = tempat.kursi[s]!, sebelah = (s > 1 && kosongKursi[s - 2]! > t ? 9 : 0) + (s + 2 < kosongKursi.length && kosongKursi[s + 2]! > t ? 9 : 0)
      const u = Math.abs(m.z - zg) * 0.5 + Math.abs(m.x - tempat.xGate) * 0.4 + sebelah + undi(i * 331 + s, 6) * 7
      if (u < nilai) { nilai = u; pilih = s }
    }
    if (pilih >= 0) {
      const m = tempat.kursi[pilih]!, lx = m.lorong + off * 0.6
      q = [...pangkal, [lx, zl], [lx, m.z], [m.x, m.z]]
      keluar = [[m.x, m.z], [lx, m.z], [lx, zl], [xg, zl], [xg, zg + off * 0.4], pintu]
      hadap = m.arah; kl = KLIP.duduk; kosong = kosongKursi
    } else {
      for (let s = 0; tegak < MAKS_BERDIRI && s < tempat.berdiri.length; s++) { if (kosongBerdiri[s]! > t) continue; const u = undi(i * 577 + s, 7); if (u < nilai) { nilai = u; pilih = s } }
      if (pilih < 0) {
        // Ruang tunggu di gambar sudah penuh
        const q = keToko(off, i, keluarJalur), masuk = t + panjang(q) / LAJU_SANTAI, b = tempat.balikToko
        const h: P[] = [[b[0] + off * 0.3, b[1]], [b[0] + off * 0.3, tempat.zToko + off * 0.5], [tempat.xToko + off, tempat.zToko + off * 0.5], [tempat.xToko + off, zl], [xg, zl], [xg, zg + off * 0.4], pintu], muncul = d - panjang(h) / LAJU_SANTAI
        if (muncul < masuk + DI_TOKO) { // hampir gilirannya: langsung ke gate dengan lebih pelan
          jalan(i, t, d, q0, HILANG); selesai[i] = d
          continue
        }
        jalan(i, t, masuk, q, HILANG)
        penuhDari[i] = masuk; penuhSampai[i] = muncul
        jalan(i, muncul, d, h, MUNCUL | HILANG)
        catat('toko ke pintu gate', panjang(h), d - muncul, LAJU_SANTAI)
        selesai[i] = d
        continue
      }
      const m = tempat.berdiri[pilih]!
      q = [...pangkal, [m.x, zl], [m.x, m.z]]
      keluar = [[m.x, m.z], [m.x, zl], [xg, zl], [xg, zg + off * 0.4], pintu]
      hadap = m.z < zl ? -Math.PI / 2 : Math.PI / 2; kl = berdiri(i, 8); kosong = kosongBerdiri
    }
    const Lq = panjang(q), v = Math.max(LAJU_LORONG, Math.min(1.3, Lq / Math.max(1, w.tunggu[i]! - t))), sampai = t + Lq / v, Lk = panjang(keluar)
    jalan(i, t, sampai, q)
    catat('tempat ambil ke ruang tunggu', Lq, w.tunggu[i]! - t, v)
    const pergi = Math.max(sampai + 5, d - Lk / LAJU_SANTAI)
    diam(i, sampai, hadap, kl)
    kosong[pilih] = pergi + 5
    const habis = Math.max(d, pergi + Lk / LAJU_MAKS_ANTRE)
    jalan(i, pergi, habis, keluar, HILANG)
    catat('ruang tunggu ke pintu gate', Lk, habis - pergi, Lk / (habis - pergi))
    selesai[i] = habis
  }

  // Rapikan: ruas tiap orang berurutan
  const ruasAwal = new Int32Array(n + 1), susunan: number[] = []
  for (let i = 0; i < n; i++) {
    ruasAwal[i] = susunan.length
    const m = milik[i]!
    for (const s of m) susunan.push(s)
    if (selesai[i]! < 0 && m.length) selesai[i] = r.akhir
    const s = m[m.length - 1]
    if (s !== undefined && !lama[s]) lama[s] = selesai[i]! - t0[s]!
  }
  ruasAwal[n] = susunan.length
  const m = susunan.length
  const salin = <T extends Float32Array | Float64Array | Uint8Array | Int32Array>(h: T, a: number[]): T => { for (let k = 0; k < m; k++) h[k] = a[susunan[k]!]!; return h }
  const f32 = (a: number[]) => salin(new Float32Array(m), a), f64 = (a: number[]) => salin(new Float64Array(m), a), u8 = (a: number[]) => salin(new Uint8Array(m), a), i32 = (a: number[]) => salin(new Int32Array(m), a)
  return {
    mulai, selesai, ruasAwal, t0: f64(t0), jenis: u8(jenis), klip: u8(klip), tanda: u8(tanda), pAwal: i32(pAwal), len: f32(len), masukArah: f32(masukArah), arah: f32(arah), lama: f32(lama),
    baris: Int8Array.from(susunan, (s) => brs[s]!), urut: i32(urut), v: f32(V), Z: f64(Z), px: Float32Array.from(px), pz: Float32Array.from(pz), pd: Float32Array.from(pd),
    daftarBaris: baris, penuhDari, penuhSampai, kecepatan: [...kec.values()],
  }
}

const simpananJadwal = new WeakMap<Rekaman, Jadwal>()
const jadwalUntuk = (r: Rekaman): Jadwal => { let j = simpananJadwal.get(r); if (!j) simpananJadwal.set(r, (j = susun(r))); return j }
/** Menyusun lebih awal, supaya frame pertama sesudah rekaman diganti tidak tersendat. */
export const siapkanPosisi = (r: Rekaman): void => { jadwalUntuk(r) }
export const laporanKecepatan = (r: Rekaman): readonly Kecepatan[] => jadwalUntuk(r).kecepatan

// ---------- tiap frame, tanpa alokasi
let ax = 0, az = 0
function titikDi(j: Jadwal, p: number, d: number): void {
  const { pd, px, pz } = j
  let m = p + 1
  // Titik semua ruas bersambung dalam satu larik; jarak yang kembali ke 0 menandai lintasan berikutnya
  while (pd[m]! < d && pd[m + 1]! >= pd[m]! && pd[m + 1]! > 0) m++
  const a = pd[m - 1]!, l = pd[m]! - a
  let u = l > 1e-6 ? (d - a) / l : 0
  if (u < 0) u = 0; else if (u > 1) u = 1
  ax = px[m - 1]! + (px[m]! - px[m - 1]!) * u
  az = pz[m - 1]! + (pz[m]! - pz[m - 1]!) * u
}
const PUTAR = 2 * Math.PI
const jepit = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const awalCacah = new Int32Array(16)

/** Mengisi `keluar` dengan semua orang yang tampak pada t; mengembalikan jumlahnya. */
export function isiPosisi(r: Rekaman, t: number, keluar: PosisiOrang): number {
  const j = jadwalUntuk(r), o = keluar, maks = o.x.length, w = r.waktu, mc = w['antre-checkin'], lc = w.checkin, mk = w['antre-keamanan'], lk = w.baki
  for (let q = 0; q < j.daftarBaris.length; q++) awalCacah[q] = cacah(j.daftarBaris[q]!.a.layan, t - JENDELA)
  for (let s = 0; s < o.sisa.length; s++) o.sisa[s]!.orang = 0
  let n = 0
  for (let i = 0; i < r.jumlah; i++) {
    if (t >= j.penuhDari[i]! && t < j.penuhSampai[i]!) { o.sisa[SISA_TUNGGU]!.orang++; continue }
    if (t < j.mulai[i]! || t >= j.selesai[i]!) continue
    let s = j.ruasAwal[i]!
    const akhir = j.ruasAwal[i + 1]!
    if (s === akhir) continue
    while (s + 1 < akhir && j.t0[s + 1]! <= t) s++
    const jenis = j.jenis[s]!, tanda = j.tanda[s]!, L = j.len[s]!, dt = t - j.t0[s]!, p = j.pAwal[s]!
    let lantai = 2, klip = j.klip[s]!, fase = undi(i, 9), cepat = 0, larut = 1, arah: number
    if (jenis === DIAM) {
      ax = j.px[p]!; az = j.pz[p]!; arah = j.arah[s]!
    } else {
      let d: number
      if (jenis === ANTRE) {
        const nq = j.baris[s]!, q = j.daftarBaris[nq]!, sela = tempatHalus(q.a, j.urut[s]!, t, awalCacah[nq]!) * q.jarak, vS = vTempat * q.jarak, datang = j.v[s]! * (j.Z[s]! - t)
        const Q = q.panjang + 1e-3
        let sisa = sela
        if (sela > Q) {
          // Tidak muat di garis: berjalan sampai ekor, lalu larut dan dihitung sebagai sisa
          sisa = Math.min(sela, Q + q.jarak)
          larut = Math.max(jepit((Q + q.jarak - sela) / q.jarak), jepit((datang - Q) / 2))
        }
        if (datang > sisa) { sisa = datang; if (datang < L) cepat = j.v[s]!; else klip = KLIP.berdiri }
        else if (vS > 0.004) { klip = KLIP.maju; cepat = vS; fase = 1 - ((sela / q.jarak) % 1) }
        else klip = q.pindai && sela < 0.05 ? KLIP.gerbang : undi(i, 3) < 0.3 ? KLIP.ponsel : KLIP.berdiri
        d = sisa > L ? 0 : L - sisa
        if (larut <= 0) { o.sisa[q.sisa < 0 ? SISA_LAIN : q.sisa]!.orang++; continue }
      } else {
        const u = jepit(dt / j.lama[s]!)
        d = u * L
        cepat = L / j.lama[s]!
        if (tanda & HILANG) larut = jepit((L - d) / 1.5)
      }
      if (tanda & MUNCUL) larut = Math.min(larut, jepit(0.05 + dt / 4))
      // Arah dari dua titik di sekitarnya, jadi belokan membulat dengan sendirinya
      titikDi(j, p, d < 0.3 ? 0 : d - 0.3)
      const bx = ax, bz = az
      titikDi(j, p, d + 0.3 > L ? L : d + 0.3)
      arah = Math.abs(ax - bx) + Math.abs(az - bz) > 1e-4 ? Math.atan2(bz - az, ax - bx) : j.masukArah[s]!
      titikDi(j, p, d)
      if (klip === KLIP.jalan || klip === KLIP.jalanKoper) { fase += d / 1.4; fase -= Math.floor(fase) }
      if (ax < -TAPAK.x) lantai = 3
    }
    if (dt < 4 && s > j.ruasAwal[i]!) {
      const a = j.masukArah[s]!, u = dt / 4
      let b = (arah - a) % PUTAR
      if (b > Math.PI) b -= PUTAR; else if (b < -Math.PI) b += PUTAR
      arah = a + b * u * u * (3 - 2 * u)
    }
    if (n >= maks) {
      const diLoket = t >= mc[i]! && t < lc[i]!, diAman = t >= mk[i]! && t < lk[i]!
      o.sisa[diLoket ? (r.kendali.antrean === 'satu' ? 0 : r.loket[i]! + 1) : diAman ? SISA_KEAMANAN : t >= w.tunggu[i]! ? SISA_TUNGGU : SISA_LAIN]!.orang++
      continue
    }
    o.x[n] = ax; o.y[n] = 0; o.z[n] = az; o.arah[n] = arah; o.klip[n] = klip; o.fase[n] = fase; o.lantai[n] = lantai; o.cepat[n] = cepat; o.larut[n] = larut; o.orang[n] = i
    o.bawaKoper[n] = tanda & KOPER ? 1 : 0
    o.tunggu[n] = t >= mc[i]! && t < lc[i]! ? t - mc[i]! : t >= mk[i]! && t < lk[i]! ? t - mk[i]! : 0
    n++
  }
  o.jumlah = n
  return n
}
