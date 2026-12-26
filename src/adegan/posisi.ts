import type { Rekaman } from '../mesin/tipe'
import { buatAntrean, cacah, pembaca, type Antrean } from './baca'
import { denah, TAPAK, URUTAN_JALUR, type Lantai } from './denah'
import { faseJalan, halus, hipot, kuatLangkah, L as K, lamaTempuh, LAJU_PUTAR, letakBusur, letakPada, PERCEPATAN, Perencana, sisaSudut, type Jalan, type Pilihan, type Titik3 } from './gerak-lintasan'
import { letakDitolak, letakTerlambat } from './tempat-tertinggal'

/**
 * Posisi semua orang sebagai fungsi murni dari waktu simulasi t.
 *
 * Sekali per rekaman, perjalanan tiap orang disusun menjadi ruas yang ujungnya bersambung:
 *   JALAN  lintasan bersudut bulat dengan percepatan terbatas, direncanakan terhadap orang lain (gerak-lintasan.ts)
 *   ANTRE  berdiri di barisan; tiap kali orang di depannya melangkah, ia menyusul sesudah jeda reaksinya sendiri
 *   DIAM   berdiri atau duduk di satu tempat;  DUDUK  turun ke kursi atau bangkit darinya
 *
 * Semua orang berada di lantai 2 dan bergerak dari kiri (pintu) ke kanan (gate).
 * Waktu masuk dan keluar tahap tetap dari mesin. Jalan kaki boleh meminjam waktu tahap sesudahnya (desain-3d.md 7.3).
 */

type P = readonly [number, number]
export const MAKS_ORANG = 1000
export const KLIP = { jalan: 0, jalanKoper: 1, berdiri: 2, maju: 3, duduk: 4, baki: 5, gerbang: 6, ambil: 7, ketik: 8, xray: 9, angkat: 10, ponsel: 11, pindahTumpu: 12, toleh: 13, dudukPonsel: 14, dudukTurun: 15 } as const

/** Laju paling cepat bagi yang mengejar giliran, dan bagi yang hampir ketinggalan pesawat. */
const LAJU_KEJAR = 1.5, LAJU_TERLAMBAT = 1.7
const JARAK_RAPAT = 0.66
/** Lama satu langkah maju di barisan, dan jeda sesudahnya sebelum boleh melangkah lagi (detik). */
const LANGKAH_CEPAT = 1.72, LANGKAH_LAMA = 2.15, JEDA_LANGKAH = 0.2
/** Yang terlambat berdiri di depan gate yang sudah tutup selama ini, lalu ke meja bantuan dan tetap di sana sampai akhir pagi. */
const DI_GATE_TUTUP = 14
/** Paling singkat di dalam toko sebelum keluar lagi untuk naik pesawat. */
const DI_TOKO = 45
/** Muncul di balik dinding atau di pintu mobil: detik. Menghilang: 1,5 m terakhir. */
const LAMA_MUNCUL = 1.2
/** Duduk dan bangkit: lama, dan jauhnya badan mundur ke kursi. Disepakati dengan klip dudukTurun. */
const LAMA_TURUN = 1.8, LAMA_BANGKIT = 1.6, MUNDUR = 0.42
/** Ruang tunggu sengaja digambar lapang: selebihnya masuk `sisa` 'tunggu'. Perhitungannya tetap memakai semua orang. */
const MAKS_DUDUK = 78, MAKS_BERDIRI = 14

export interface PosisiOrang {
  jumlah: number
  /** y dihitung dari muka `lantai`-nya */
  x: Float32Array; y: Float32Array; z: Float32Array
  arah: Float32Array
  klip: Uint8Array
  /** 0..1 di dalam klip. Klip jalan: 1,40 m per putaran; klip maju: satu tempat per putaran; klip dudukTurun lengkap 0..1; lainnya hanya pergeseran awal per orang */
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
  /** 0..1, kuat langkah: 0 berdiri, 1 langkah penuh. Dipakai mencampur klip jalan dengan berdiri. 0,3 dengan cepat 0 = berputar di tempat */
  langkah: Float32Array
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
  return { jumlah: 0, x: f(), y: f(), z: f(), arah: f(), klip: new Uint8Array(n), fase: f(), tunggu: f(), orang: new Int16Array(n), lantai: new Uint8Array(n), cepat: f(), larut: f(), langkah: f(), bawaKoper: new Uint8Array(n), sisa: NAMA_SISA.map((antrean) => ({ antrean, orang: 0 })) }
}

/** Garis antre yang dipakai pada rekaman ini, ekor ke kepala. Pembatas dan label memakai garis yang sama. */
export interface GarisAntre { id: string; l: Lantai; titik: readonly P[]; panjang: number; jarak: number; kapasitas: number; rapat: boolean }

/** Dari urutan buka di Rekaman ke indeks jalur di denah (0-3). */
export const jalurDenah = (r: Rekaman, i: number): number => (r.jalur[i]! < 0 ? -1 : URUTAN_JALUR[r.jalur[i]!]! - 1)

const panjang = (p: readonly P[]) => { let d = 0; for (let i = 1; i < p.length; i++) d += hipot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]); return d }
const undi = (i: number, k: number) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }

/** Tempat masuk ke barisan: s = jarak ke kepala, lewat = titik lorong sebelum gerbang. */
interface Gerbang { s: number; lewat: Titik3[] }
interface Baris extends GarisAntre {
  /** garis yang sungguh dijalani: garis denah digeser untuk memberi tempat koper */ jalur: P[]
  a: Antrean; /** indeks di `sisa`; -1 = baris gerbang badan, dihitung sebagai `lain` */ sisa: number; gerbang: Gerbang[]
  /** jalan dari lorong ke samping sebuah titik di dalam barisan */ sela(p: P): P[]; pindai: boolean
}

const JALAN = 0, ANTRE = 1, DIAM = 2, DUDUK = 3
const MUNCUL = 1, HILANG = 2, KOPER = 4, BANGKIT = 8, EKOR = 16
/** Penanda klip diam yang dipilih menurut waktu dan orangnya. */
export const SANTAI = 100, SANTAI_DUDUK = 101, MENCARI = 102

/** mesin: orang yang harus > 2 m/dtk bila tiba persis pada waktu mesin. gambar: yang memang > 2 m/dtk di gambar. */
export interface Kecepatan { garis: string; orang: number; mesin: number; gambar: number; maks: number }
interface Jadwal {
  mulai: Float64Array; selesai: Float64Array; ruasAwal: Int32Array
  t0: Float64Array; jenis: Uint8Array; klip: Uint8Array; tanda: Uint8Array
  /** lintasan di px.. (indeks pertama dan terakhir), panjangnya, dan simpul laju atau langkah di kt.. atau lt.. */
  pAwal: Int32Array; pAkhir: Int32Array; len: Float32Array; kAwal: Int32Array; kAkhir: Int32Array
  /** arah badan saat ruas mulai, arah tujuannya bila diam, lama berputar sebelum berjalan, dan fase kaki saat mulai */
  masukArah: Float32Array; arah: Float32Array; tunda: Float32Array; lama: Float32Array; fase: Float32Array
  /** barisan (ANTRE): nomor, jarak ke kepala saat mulai, geseran samping, serong hadap */
  baris: Int8Array; dari: Float32Array; samping: Float32Array; serong: Float32Array
  px: Float32Array; pz: Float32Array; pd: Float32Array; pr: Float32Array
  kt: Float32Array; kd: Float32Array; kv: Float32Array; kf: Float32Array
  /** langkah di barisan: mulai, selesai, jarak ke kepala sebelum dan sesudahnya */
  lt: Float64Array; le: Float64Array; la: Float32Array; lb: Float32Array
  daftarBaris: Baris[]
  /** orang yang tidak kebagian tempat di ruang tunggu */
  penuhDari: Float64Array; penuhSampai: Float64Array
  kecepatan: Kecepatan[]; buruk: number
}

/** Tempat berdiri yang diturunkan dari denah. */
const tempat = (() => {
  const keLoket = denah.jalan('ke-loket').titikSudut, keAman = denah.jalan('ke-keamanan').titikSudut, tunggu = denah.jalan('ke-tunggu').titikSudut
  const jalur = denah.jalurKeamanan.map((_, j) => {
    const rol = denah.benda(`rol-baki${j + 1}`), amb = denah.benda(`rol-ambil${j + 1}`), alat = denah.benda(`xray${j + 1}`), z0 = denah.jalurTepiZ[j]!
    // Dari alat ke luar: orang di petak (1,45), baris gerbang di tengah gerbang badan (2,42), lajur masuk dan keluar (2,97)
    return { xRol: rol.x0, xGerbang: (alat.x0 + alat.x1) / 2, zPetak: z0 + 1.45, zBaris: z0 + 2.42, zLajur: z0 + 2.97, petakBaki: (n: number) => rol.x0 + ((rol.x1 - rol.x0) * (n + 0.5)) / 4, petakAmbil: (n: number) => amb.x0 + ((amb.x1 - amb.x0) * (n + 0.5)) / 4 }
  })
  const kursi: { x: number; z: number; arah: number; lorong: number }[] = []
  const kolom = [...new Set(denah.kursi.map((k) => k.x))].sort((a, b) => a - b), selang = kolom[1]! - kolom[0]!
  for (const k of denah.kursi) for (let j = 0; j < k.n; j++) for (const sisi of [-1, 1]) kursi.push({ x: k.x + sisi * 0.33, z: k.z + (j - (k.n - 1) / 2) * 0.55, arah: sisi > 0 ? 0 : Math.PI, lorong: k.x + (sisi * selang) / 2 })
  // Tempat berdiri: satu baris di tiap sisi lorong tengah, di antara dua kelompok kursi
  const zLorong = tunggu[2]![1], xGate = tunggu[2]![0], berdiri: { x: number; z: number }[] = []
  for (const z of [zLorong - 2.6, zLorong + 2.6]) for (let x = kolom[0]! - 1; x < xGate - 1; x += 0.95) if (!kolom.some((k) => Math.abs(Math.abs(x - k) - selang / 2) < 0.85)) berdiri.push({ x, z })
  const toko = denah.benda('toko')
  return {
    /** tempat dilayani di depan loket, lorong menuju loket, dan lorong keluar menuju keamanan */
    zLoket: keLoket[keLoket.length - 1]![1], zKeLoket: keLoket[1]![1], zKeluar: keAman[1]![1], xLorong: keAman[2]![0],
    /** lorong di muka antrean keamanan */
    zMuka: denah.jalan('antre-keamanan').titikSudut[0]![1] + 1.1,
    jalur, kursi, berdiri, zLorong, xGate, xKeluar: tunggu[0]![0], 
    /** ujung jalan naik pesawat: di dalam pangkal garbarata, jadi orang memudar di balik dindingnya */
    xDalam: TAPAK.x + 1.6,
    /**
     * Lorong di balik dinding barat toko: satu-satunya tempat muncul dan menghilang di ruang tunggu. Yang masuk memakai sisi dinding, yang keluar
     * sisi luarnya, dan larutnya selesai selagi masih tertutup dinding. Lajur di muka toko: masuk di z yang lebih dekat ke toko.
     */
    masukToko: [toko.x0 - 0.42, toko.z0 + 0.45] as P, balikToko: [[toko.x0 - 1.05, toko.z0 + 0.45], [toko.x0 - 1.05, toko.z0 + 1.3], [toko.x0 - 0.5, toko.z0 + 0.85]] as P[], zToko: toko.z1 + 0.9, zKeluarToko: toko.z1 + 1.75, xToko: (toko.x1 + kolom[0]!) / 2,
    /** dari gate ke zona-terlambat: di antara kursi dan meja gate, lalu di depan barisan pertamanya */
    xTurun: (kolom[kolom.length - 1]! + 0.65 + denah.benda('meja-gate1').x0) / 2, zZona: denah.benda('zona-terlambat').z0 - 0.75,
    /**
     * Tempat berhenti di depan pintu yang sudah tutup: di antara kedua gate dan satu di sisi luarnya, semuanya di luar jalur masuk pesawat.
     * Datang dan pergi lewat sela antarbaris (zLewat), jadi tidak ada yang melewati orang yang sedang berdiri.
     */
    depanGate: (() => {
      const [z1, z2] = ['gate1', 'gate2'].map((g) => denah.jalan(g).titikSudut[2]![1]) as [number, number], m = (z1 + z2) / 2, X = TAPAK.x - 0.9, B = 0.9
      const baris = (s: number) => [0, 0.7].map((dx) => ({ x: X - dx, z: m + s * B, zLewat: m + (s * B) / 2, dalam: true }))
      return [1, -1].map((s) => [...baris(s), { x: X, z: m, zLewat: m + (s * B) / 2, dalam: true }, { x: X - 0.2, z: (s > 0 ? z1 : z2) + s * 1.15, zLewat: (s > 0 ? z1 : z2) + s * 1.15, dalam: false }, { x: X - 0.7, z: m, zLewat: m + (s * B) / 2, dalam: true }, ...baris(-s), { x: X - 1.4, z: m, zLewat: m, dalam: false }])
    })(),
    lajurZ: ['gate1', 'gate2'].map((g) => denah.jalan(g).titikSudut[2]![1]), toko,
  }
})()

/** Dipanggil ke gerbang badan sekian detik sebelum mulai mengambil barang. */
const SEBELUM_GERBANG = 4.4
/**
 * Koper berdiri di kiri badan (pusatnya 0,44 m, tepinya 0,68 m), sedangkan sisi kanan hanya selebar bahu. Barisan digeser ke kanan
 * arah jalan sejauh ini supaya orang beserta kopernya berada di tengah lajur, tidak menyentuh pita dan tiang.
 */
const geserBaris = (q: { id: string; rapat: boolean; pindai: boolean }): number => (q.pindai ? 0 : q.id === 'keamanan' ? 0.13 : q.id === 'checkin' ? (q.rapat ? 0.205 : 0.16) : q.rapat ? 0.1 : 0.3)
/** Garis yang digeser g ke kanan arah jalan; semua beloknya siku. */
const sejajar = (p: P[], g: number): P[] => p.map((t, m) => {
  let x = t[0], z = t[1], ax = 0, az = 0
  for (const [a, b] of [[p[m - 1], t], [t, p[m + 1]]] as const) if (a && b) { const l = hipot(b[0] - a[0], b[1] - a[1]); if (l > 1e-6) { const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (Math.abs(nx - ax) + Math.abs(nz - az) > 1e-3) { x += nx * g; z += nz * g; ax = nx; az = nz } } }
  return [x, z]
})
function buatBaris(r: Rekaman): Baris[] {
  const p = pembaca(r), hasil: Baris[] = []
  const terpanjang = (a: Antrean) => { let m = 0; for (let k = 0; k < a.orang.length; k++) m = Math.max(m, k - cacah(a.layan, a.masuk[k]!)); return m }
  const pasang = (id: string, l: Lantai, a: Antrean, sisa: number, biasa: P[], padat: P[], maks: number, jedaDasar: number, gerbang: (t: P[], jalur: P[]) => Gerbang[], sela: (p: P, rapat: boolean) => P[]) => {
    // Sedikit kepenuhan: berdiri lebih rapat. Lebih dari itu: lajur dilipat atau baris dirapatkan (desain-3d.md 2.4).
    const rapat = maks * JARAK_RAPAT > panjang(biasa), titik = rapat ? padat : biasa, jalur = sejajar(titik, geserBaris({ id, rapat, pindai: sisa < 0 })), pj = panjang(jalur)
    const jarak = Math.min(jedaDasar, Math.max(JARAK_RAPAT, pj / Math.max(1, maks)))
    hasil.push({ id, l, titik, jalur, panjang: pj, jarak, kapasitas: Math.floor(pj / jarak + 1e-6) + 1, rapat, a, sisa, gerbang: gerbang(titik, jalur), sela: (q) => sela(q, rapat), pindai: sisa < 0 })
  }
  const zLorong = denah.jalan('masuk').titikSudut[2]![1], tunggal = denah.jalan('antre-tunggal')
  /** Pita dibuka di tiap belokan yang menghadap lorong: titik kedua belokan itu (sumbu 0 = x, 1 = z). */
  const belokan = (g: P[], jalur: P[], sumbu: 0 | 1, tepi: number, lewat: (p: P) => Titik3[]) => {
    const total = panjang(jalur), h: Gerbang[] = []
    for (let i = g.length - 1; i >= 0; i--) if (g[i]![sumbu] === tepi && (i === 0 || g[i - 1]![sumbu] === tepi)) h.push({ s: total - panjang(jalur.slice(0, i + 1)), lewat: lewat(jalur[i]!) })
    return h
  }
  if (r.kendali.antrean === 'satu') {
    const t = tunggal.titikSudut, kepala = t[t.length - 1]!, [x0, zA] = t[0]!, x1 = t[1]![0], zB = kepala[1], xL = x0 - 1.1
    // Baris ganjil banyaknya, supaya baris terakhir tetap mulai dari sisi lorong
    const BARIS = 13, padat: P[] = []
    for (let b = 0; b < BARIS; b++) { const z = zA + ((zB - zA) * b) / (BARIS - 1); padat.push([b % 2 ? x1 : x0, z], b === BARIS - 1 ? kepala : [b % 2 ? x0 : x1, z]) }
    pasang('checkin', 'L2', p.checkin, 0, [...t], padat, terpanjang(p.checkin), tunggal.jedaAntre, (g, j) => belokan(g, j, 0, x0, (q) => [[xL, zLorong, 0.3], [xL, q[1], 0.25]]),
      (q, rapat) => { const z = q[1] + (rapat ? 0.44 : 0.77); return [[xL, zLorong], [xL, z], [q[0], z]] })
  } else {
    for (let l = 0; l < 8; l++) {
      const t = denah.jalan(`antre-loket${l + 1}`).titikSudut, [x, z0] = t[0]!, z1 = t[1]![1], d = 0.8, zb = z1 + 0.75
      const padat: P[] = [[x - d, z0], [x - d, zb], [x, zb], [x, z0], [x + d, z0], [x + d, z1], [x, z1]]
      // Koper lajur kedua dan ketiga berhadapan; kepala antrean digeser supaya koper-koper itu berdiri berselang-seling, bukan berimpit
      const ramai = Math.max(1, terpanjang(p.perLoket[l]!)), kepala = (h: number): P => [x + d - h, z1]
      let h = d
      for (let u = 0; u < 4; u++) { const g = geserBaris({ id: '', rapat: true, pindai: false }), j = Math.min(tunggal.jedaAntre, Math.max(JARAK_RAPAT, panjang(sejajar([...padat.slice(0, -1), kepala(h)], g)) / ramai)), m = z1 - z0 - d / 2 - 4 * g - j / 4; h = m + Math.floor((d - m) / (j / 2)) * (j / 2) }
      padat[padat.length - 1] = kepala(h)
      pasang(`loket${l + 1}`, 'L2', p.perLoket[l]!, l + 1, [...t], padat, terpanjang(p.perLoket[l]!), tunggal.jedaAntre, (g, j) => belokan(g, j, 1, z0, (q) => [[q[0], zLorong + 0.25, 0.4]]),
        // Di sela dua antrean loket
        (q) => [[x + 1.35, zLorong], [x + 1.35, q[1]]])
    }
  }
  const aman = denah.jalan('antre-keamanan'), t = aman.titikSudut, x0 = t[0]![0], x1 = t[t.length - 1]![0], zA = t[0]![1], zB = t[1]![1], ujung = t[t.length - 1]!
  const BARIS = 9, padat: P[] = []
  for (let b = 0; b < BARIS; b++) { const x = x0 + ((x1 - x0) * b) / (BARIS - 1); padat.push([x, b % 2 ? zB : zA], b === BARIS - 1 ? ujung : [x, b % 2 ? zA : zB]) }
  pasang('keamanan', 'L2', p.keamanan, 9, [...t], padat, terpanjang(p.keamanan), aman.jedaAntre, (g, j) => belokan(g, j, 1, zA, (q) => [[q[0], tempat.zMuka, 0.35]]),
    (q, rapat) => { const x = q[0] + (rapat ? 0.45 : 0.75); return [[x, tempat.zMuka], [x, q[1]]] })
  // Menunggu giliran gerbang badan, satu per jalur; hanya dipakai di dalam berkas ini
  const w = r.waktu, isi: number[][] = [[], [], [], []]
  for (let i = 0; i < r.jumlah; i++) if (w.pindai[i]! >= 0 && w.ambil[i]! >= 0 && r.jalur[i]! >= 0) isi[jalurDenah(r, i)]!.push(i)
  isi.forEach((o, j) => {
    const x = tempat.jalur[j]!, garis: P[] = [[x.xRol - 0.6, x.zBaris], [x.xGerbang - 0.85, x.zBaris]]
    pasang(`gerbang${j + 1}`, 'L2', buatAntrean(o, (i) => w.pindai[i]!, (i) => w.ambil[i]! - SEBELUM_GERBANG), -1, garis, garis, 0, 0.78, () => [], () => [])
  })
  return hasil
}

const simpananBaris = new WeakMap<Rekaman, Baris[]>()
const barisUntuk = (r: Rekaman): Baris[] => { let b = simpananBaris.get(r); if (!b) simpananBaris.set(r, (b = buatBaris(r))); return b }
/** Garis antre check-in dan keamanan pada rekaman ini, sudah termasuk bentuk lipat bila antreannya panjang. */
export const garisAntre = (r: Rekaman): readonly GarisAntre[] => barisUntuk(r).filter((b) => !b.pindai)

// ---------- sifat orang
/** Laju jalan kesukaan orang itu, m/dtk; sedikit lebih pelan bila menarik koper. */
const lajuOrang = (i: number, koper = false) => (0.98 + 0.47 * undi(i, 21)) * (koper ? 0.94 : 1)
/** Lajur kesukaan di lorong, + = kanan. */
const lajur = (i: number) => -0.2 + 0.75 * undi(i, 22)
const pemegangPonsel = (i: number) => undi(i, 3) < 0.3
/** Jeda sejak orang di depan mulai melangkah sampai ia menyusul. */
const reaksi = (i: number) => (pemegangPonsel(i) ? 0.9 + 1.4 * undi(i, 23) : 0.45 + 0.65 * undi(i, 23))

/** Klip orang yang sedang diam. Berganti tiap 8-18 detik, berbeda untuk tiap orang; fungsi murni dari waktu. */
export function klipDiam(i: number, t: number, jenis: number): number {
  const n = Math.floor(t / (8 + 10 * undi(i, 31)) + undi(i, 32)), u = undi(i * 61 + n, 33)
  if (jenis === SANTAI_DUDUK) return u < (undi(i, 34) < 0.5 ? 0.72 : 0.2) ? KLIP.dudukPonsel : KLIP.duduk
  if (jenis === MENCARI) return u < 0.65 ? KLIP.toleh : KLIP.berdiri
  if (pemegangPonsel(i)) return u < 0.72 ? KLIP.ponsel : u < 0.86 ? KLIP.pindahTumpu : KLIP.toleh
  return u < 0.4 ? KLIP.berdiri : u < 0.72 ? KLIP.pindahTumpu : u < 0.9 ? KLIP.toleh : KLIP.ponsel
}

// ---------- penyusunan perjalanan
function susun(r: Rekaman): Jadwal {
  const n = r.jumlah, w = r.waktu, baris = barisUntuk(r), satu = r.kendali.antrean === 'satu', baca = pembaca(r), R = new Perencana()
  const t0: number[] = [], jenis: number[] = [], klip: number[] = [], tanda: number[] = [], pA: number[] = [], pB: number[] = [], len: number[] = [], kA: number[] = [], kB: number[] = [], masukArah: number[] = [], arah: number[] = [], tunda: number[] = [], lama: number[] = [], fase: number[] = [], brs: number[] = [], dari: number[] = [], samping: number[] = [], serong: number[] = []
  const lt: number[] = [], le: number[] = [], la: number[] = [], lb: number[] = []
  const milik: number[][] = Array.from({ length: n }, () => []), selesai = new Float64Array(n).fill(-1), arahKini = new Float32Array(n), faseKini = new Float32Array(n), xk = new Float64Array(n), zk = new Float64Array(n)
  const kec = new Map<string, Kecepatan>()
  const catat = (garis: string, jarak: number, waktuMesin: number, v: number) => {
    let k = kec.get(garis)
    if (!k) kec.set(garis, (k = { garis, orang: 0, mesin: 0, gambar: 0, maks: 0 }))
    k.orang++
    if (jarak > 2.0001 * waktuMesin) k.mesin++
    if (v > 2.0001) k.gambar++
    k.maks = Math.max(k.maks, v)
  }
  const panjangT = (p: readonly Titik3[]) => { let d = 0; for (let i = 1; i < p.length; i++) d += hipot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]); return d }

  const ruas = (i: number, t: number, j: number, k: number, b: number, d: number): number => {
    const s = t0.length
    t0.push(t); jenis.push(j); klip.push(k); tanda.push(b); pA.push(0); pB.push(0); len.push(0); kA.push(0); kB.push(0); lama.push(d); brs.push(-1); dari.push(0); samping.push(0); serong.push(0); arah.push(arahKini[i]!); tunda.push(0); fase.push(faseKini[i]!); masukArah.push(arahKini[i]!)
    milik[i]!.push(s)
    return s
  }
  const sini = (i: number): P => [xk[i]!, zk[i]!]
  /** Berjalan lewat titik-titik; `ruasnya` mulai pada t dan orangnya diam di tempat sampai jalannya bebas. Mengembalikan saat tiba; R.mulai = saat bergerak. */
  const jalan = (i: number, t: number, titik: readonly Titik3[], v: number, b = 0, k: number = KLIP.jalan, o: Pilihan = {}, geser = lajur(i)): number => {
    const j: Jalan = R.jalan(i, t, arahKini[i]!, titik, v, geser, o), s = ruas(i, R.mulai - R.tunda, JALAN, k, b, j.lama + R.tunda), e = j.pAkhir
    if (R.mulai - R.tunda > t + 0.01 && milik[i]!.length === 1) { // belum ada ruas sebelumnya: menunggu di tempat muncul
      t0[s] = t; tunda[s] = R.mulai - t; lama[s] = j.lama + tunda[s]!
    } else tunda[s] = R.tunda
    pA[s] = j.pAwal; pB[s] = e; kA[s] = j.kAwal; kB[s] = j.kAkhir; len[s] = j.panjang
    if (!R.tunda) { const m = Math.atan2(-(R.pz[j.pAwal + 1]! - R.pz[j.pAwal]!), R.px[j.pAwal + 1]! - R.px[j.pAwal]!); arah[s] = m }
    if (R.mulai > t + 0.3) R.diam(i, xk[i]!, zk[i]!, t, R.mulai)
    arahKini[i] = Math.atan2(-(R.pz[e]! - R.pz[e - 1]!), R.px[e]! - R.px[e - 1]!)
    faseKini[i] = (faseKini[i]! + R.kf[j.kAkhir]! + (R.tunda ? R.tunda * 0.7 : 0)) % 1
    xk[i] = R.px[e]!; zk[i] = R.pz[e]!
    return R.tiba
  }
  /** Diam di tempat sekarang, berputar ke arah a. `sampai` hanya untuk memesan tempatnya. */
  const diam = (i: number, t: number, a: number, k: number, b = 0, sampai = t) => { const s = ruas(i, t, DIAM, k, b, 0); arah[s] = a; pA[s] = pB[s] = R.px.length; R.px.push(xk[i]!); R.pz.push(zk[i]!); R.pd.push(0); R.pr.push(0); arahKini[i] = a; R.diam(i, xk[i]!, zk[i]!, t, sampai) }

  // ---------- barisan
  /** Langkah tiap orang di barisannya: mulai, selesai, banyaknya tempat. Langkah terakhir selalu saat ia sendiri pergi. */
  interface Rantai { a: Int32Array; b: Int32Array; s: number[]; e: number[]; n: number[]; perlu: Float64Array; tiba: number }
  const rantai = (q: Baris, mulai: (i: number) => number): Rantai => {
    const m = q.a.orang.length, perlu = new Float64Array(m)
    let u = Infinity
    for (let k = m - 1; k >= 0; k--) perlu[k] = u = Math.min(u, mulai(q.a.orang[k]!))
    return { a: new Int32Array(m), b: new Int32Array(m), s: [], e: [], n: [], perlu, tiba: -Infinity }
  }
  const tS: number[] = [], tE: number[] = [], tN: number[] = [], tP: number[] = []
  let lepas = 0, sisaTempat = 0
  /** Meneruskan langkah orang di depan (dari langkah ke-ptr) kepada orang ke-k yang bebas melangkah sejak `siap`. */
  const turunkan = (q: Baris, c: Rantai, k: number, ptr: number, siap: number) => {
    const i = q.a.orang[k]!, akhir = k ? c.b[k - 1]! : 0, re = reaksi(i), layan = q.a.layan[k]! + 0.15 + 0.35 * undi(i, 24), T1 = LANGKAH_CEPAT + (LANGKAH_LAMA - LANGKAH_CEPAT) * undi(i, 25)
    const panggil = k ? Math.max(layan, c.s[akhir - 1]! + re) : layan
    while (ptr < akhir) {
      const s = Math.max(c.s[ptr]! + re, siap)
      if (s > panggil - 1.3) break // sebentar lagi dipanggil: langsung berjalan dari tempatnya
      let m = c.n[ptr]!, e = c.e[ptr]!
      for (ptr++; ptr < akhir && c.s[ptr]! + re * 0.6 <= s + 0.3; ptr++) { m += c.n[ptr]!; e = Math.max(e, c.e[ptr]!) }
      const T = m === 1 ? T1 : Math.max(T1, lamaTempuh(m * q.jarak, 1.1) * 1.05), selesai = Math.max(s + T, e + 0.1)
      tS.push(s); tE.push(selesai); tN.push(m); tP.push(ptr)
      siap = selesai + JEDA_LANGKAH
    }
    lepas = Math.max(panggil, siap)
    sisaTempat = 0
    for (; ptr < akhir; ptr++) sisaTempat += c.n[ptr]!
  }
  /** Garis antre antara dua jarak dari kepala (a jauh, b dekat), termasuk kedua ujungnya. */
  const irisan = (q: Baris, a: number, b: number): P[] => {
    const h: P[] = [], d0 = Math.max(0, q.panjang - a), d1 = Math.max(0, q.panjang - b)
    let c = 0
    for (let m = 1; m < q.jalur.length; m++) {
      const x = q.jalur[m - 1]!, y = q.jalur[m]!, u = hipot(y[0] - x[0], y[1] - x[1]), pada = (d: number): P => [x[0] + ((y[0] - x[0]) * (d - c)) / u, x[1] + ((y[1] - x[1]) * (d - c)) / u]
      if (!h.length && d0 <= c + u + 1e-6) h.push(pada(d0))
      if (h.length && d1 <= c + u + 1e-6) { h.push(pada(d1)); return h }
      if (h.length) h.push(y)
      c += u
    }
    return h.length ? h : [q.jalur[q.jalur.length - 1]!]
  }
  /** Garis tiap barisan disimpan sekali; sudutnya dibulatkan sedikit supaya tidak menyentuh pita. */
  const garisDi = baris.map((q) => {
    const p = R.px.length
    q.jalur.forEach((t, m) => {
      const l = m ? hipot(t[0] - q.jalur[m - 1]![0], t[1] - q.jalur[m - 1]![1]) : 0, l2 = m && m < q.jalur.length - 1 ? hipot(q.jalur[m + 1]![0] - t[0], q.jalur[m + 1]![1] - t[1]) : 0
      R.px.push(t[0]); R.pz.push(t[1]); R.pd.push(m ? R.pd[p + m - 1]! + l : 0); R.pr.push(Math.min(q.rapat ? 0.26 : 0.42, l / 2, l2 / 2))
    })
    return [p, R.px.length - 1] as const
  })
  const sampingBaris = (i: number, q: Baris) => (undi(i, 26) - 0.5) * (q.rapat ? 0.01 : q.pindai ? 0.08 : 0.1)
  /** Tempat berdiri orang i pada jarak d dari kepala. */
  const tempatBaris = (nq: number, i: number, d: number): P => {
    const q = baris[nq]!, [p, e] = garisDi[nq]!
    letakPada(R.px, R.pz, R.pd, R.pr, p, e, Math.max(0, q.panjang - d))
    const l = hipot(K.gx, K.gz), g = sampingBaris(i, q)
    return [K.x - (K.gz / l) * g, K.z + (K.gx / l) * g]
  }
  /** Sela kecil di belakang tempat sebenarnya, supaya jarak antarorang tidak seragam. */
  const mundur = (i: number, q: Baris) => undi(i, 27) * (q.rapat ? 0.03 : 0.12)

  interface Masuk { awalan: readonly Titik3[]; b: number; kl: number; nama: string; v: number; waktuMesin: number; /** boleh menyela lewat samping bila yang di belakangnya sudah datang lebih dulu */ sela?: boolean; /** menahan orang di suatu tempat bila datang terlalu cepat; mengembalikan saat dan awalan baru */ tahan?: (sela: number, sampai: number, sisa: number) => { t: number; awalan: readonly Titik3[] } | null }
  /**
   * Orang ke-k masuk barisan nq sejak t, menunggu, lalu pergi lewat `keluar`. Mengembalikan saat tiba di ujung jalan keluarnya.
   * `bebas` = paling cepat boleh pergi (tempat tujuannya kosong).
   */
  const lewatBaris = (nq: number, c: Rantai, k: number, t: number, o: Masuk, keluar: readonly Titik3[], b2: number, bebas: number, nama2: string): number => {
    const q = baris[nq]!, i = q.a.orang[k]!, awalK = k ? c.a[k - 1]! : 0, akhirK = k ? c.b[k - 1]! : 0, re = reaksi(i)
    let ptr = awalK
    while (ptr < akhirK && c.s[ptr]! + re <= c.perlu[k]!) ptr++
    tS.length = tE.length = tN.length = tP.length = 0
    const ptr0 = ptr
    turunkan(q, c, k, ptr, c.perlu[k]!)
    lepas = Math.max(lepas, bebas)
    let total = sisaTempat
    for (const m of tN) total += m
    const disusul = o.sela === true && k + 1 < q.a.orang.length && c.perlu[k + 1]! < t - 2, urutTiba = disusul ? -Infinity : c.tiba + 1.1
    let mulai = t, awalan = o.awalan, b = o.b
    const pj = panjangT(awalan)
    // Perkiraan saat tiba, lalu tempat yang kosong saat itu
    const menuju = (ta: number) => { let u = 0, m = total; while (u < tS.length && tS[u]! <= ta) m -= tN[u++]!; return { u, m, d: Math.min(m * q.jarak + mundur(i, q), q.panjang) } }
    const lintasan = (d: number, a: readonly Titik3[]): Titik3[] => {
      const p = tempatBaris(nq, i, d)
      if (q.pindai) { const x = a[0]![0] + 0.35; return x < p[0] - 0.3 ? [...a, [x, p[1]], p] : [...a, p] }
      if (disusul) return [...a, ...q.sela(p), p]
      const g = q.gerbang.find((x) => x.s >= d - 0.05) ?? q.gerbang[q.gerbang.length - 1]!, dalam = irisan(q, g.s, d)
      dalam[dalam.length - 1] = p
      return [...a, ...g.lewat, ...dalam]
    }
    let ta = t + pj / o.v + 6, h = menuju(ta), pt = lintasan(h.d, awalan)
    for (let u = 0; u < 3; u++) { ta = Math.max(urutTiba, mulai + panjangT(pt) / o.v + 1.6); h = menuju(ta); pt = lintasan(h.d, awalan) }
    let sela = urutTiba - (mulai + panjangT(pt) / o.v + 1.6), v = o.v
    if (o.tahan) {
      const wajar = mulai + panjangT(pt) / v + 1.6, sampai = Math.max(urutTiba, Math.min(lepas - 6, wajar + 14)), baru = sampai - wajar > 8 ? o.tahan(sampai - wajar, sampai, panjangT(pt) - pj) : null
      if (baru) { mulai = baru.t; awalan = baru.awalan; b &= ~MUNCUL /* sudah tampak sejak dari pintu */; pt = lintasan(h.d, awalan); sela = urutTiba - (mulai + panjangT(pt) / v + 1.6) }
    }
    if (sela > 0) { const T = panjangT(pt) / v, pelan = Math.max(0.76, T / (T + sela)); v *= pelan; mulai += Math.max(0, sela - (T / pelan - T)) }
    let akhir: number
    const pergi = (dariJarak: number): Titik3[] => [...(dariJarak > 0.55 ? irisan(q, dariJarak, 0).slice(1) : []), ...keluar]
    ta = mulai + panjangT(pt) / v + 1.2
    if (ta >= lepas - 0.8) {
      // Tidak ada yang ditunggu: berjalan terus melewati barisan sampai ke tempat dilayani
      const jauh = [...lintasan(0, awalan).slice(0, -1), ...(q.pindai ? [] : [q.jalur[q.jalur.length - 1]!]), ...keluar], T = panjangT(jauh) / v
      akhir = jalan(i, mulai, jauh, Math.min(LAJU_KEJAR, v), b, o.kl, { tibaPada: lepas + panjangT(keluar) / v + 0.8 })
      const lewat = R.mulai + (T - panjangT(keluar) / v) - 1
      c.tiba = Math.max(c.tiba, lewat); lepas = Math.max(lepas, lewat)
      if (o.nama) catat(o.nama, panjangT(jauh), o.waktuMesin, v)
      c.a[k] = c.s.length
      for (let u = 0; u < tS.length; u++) { c.s.push(tS[u]!); c.e.push(tE[u]!); c.n.push(tN[u]!) }
    } else {
      h = menuju(ta); pt = lintasan(h.d, awalan)
      // Tidak boleh sampai sebelum orang di depannya selesai melangkah dari tempat itu
      const tiba = jalan(i, mulai, pt, v, b | (h.m * q.jarak > q.panjang + 1e-3 ? EKOR : 0), o.kl, { tibaPada: Math.max(urutTiba, h.u ? tE[h.u - 1]! : 0) })
      if (o.nama) catat(o.nama, panjangT(pt), o.waktuMesin, v)
      c.tiba = Math.max(c.tiba, tiba)
      // Langkah yang sudah lewat sebelum ia tiba tetap dicatat untuk orang di belakangnya; sisanya disusun dari saat ia tiba
      const u0 = h.u, p1 = u0 ? tP[u0 - 1]! : ptr0
      tS.length = tE.length = tN.length = tP.length = u0
      turunkan(q, c, k, p1, tiba + 0.3)
      lepas = Math.max(lepas, bebas)
      const s = ruas(i, tiba, ANTRE, SANTAI, o.b & KOPER, 0), g = garisDi[nq]!
      brs[s] = nq; pA[s] = g[0]; pB[s] = g[1]; len[s] = q.panjang; samping[s] = sampingBaris(i, q); serong[s] = (undi(i, 28) - 0.5) * (q.rapat ? 0.1 : 0.42)
      let d = h.m * q.jarak + mundur(i, q)
      dari[s] = d; kA[s] = lt.length
      for (let u = u0; u < tS.length; u++) { lt.push(tS[u]!); le.push(tE[u]!); la.push(d); d -= tN[u]! * q.jarak; lb.push(d) }
      kB[s] = lt.length
      if (q.pindai) { let x = h.m * q.jarak + mundur(i, q), sejak = tiba; for (let u = u0; u <= tS.length; u++) { const p = tempatBaris(nq, i, x), habis = u < tS.length ? tS[u]! : lepas; R.diam(i, p[0], p[1], sejak, habis + 0.5); if (u < tS.length) { x -= tN[u]! * q.jarak; sejak = tE[u]! - 0.5 } } }
      d = Math.min(d, q.panjang)
      const p = tempatBaris(nq, i, d)
      xk[i] = p[0]; zk[i] = p[1]
      letakPada(R.px, R.pz, R.pd, R.pr, g[0], g[1], q.panjang - d)
      arahKini[i] = Math.atan2(-K.gz, K.gx) + serong[s]!
      const jalur = [p, ...pergi(d)]
      akhir = jalan(i, lepas, jalur, lajuOrang(i, (b2 & KOPER) > 0), b2, b2 & KOPER ? KLIP.jalanKoper : KLIP.jalan, { tunda: 11 })
      lepas = Math.max(lepas, R.mulai)
      c.a[k] = c.s.length
      for (let u = 0; u < tS.length; u++) { c.s.push(tS[u]!); c.e.push(tE[u]!); c.n.push(tN[u]!) }
    }
    c.s.push(lepas); c.e.push(lepas + 1.5); c.n.push(sisaTempat + 1); c.b[k] = c.s.length
    if (nama2) catat(nama2, panjangT(keluar), Math.max(1, akhir - q.a.layan[k]!), lajuOrang(i))
    return akhir
  }

  const penuhDari = new Float64Array(n).fill(Infinity), penuhSampai = new Float64Array(n).fill(-Infinity)
  // 1. Pintu sampai check-in selesai, menurut urutan tiba
  const masuk = denah.jalan('masuk').titikSudut, dekX = denah.benda('dek-turun').x0 + 0.4, zPintu = masuk[0]![1]
  const mulai = Float64Array.from(w.tiba), siap = new Float64Array(n)
  const urutTiba = Array.from({ length: n }, (_, i) => i).sort((a, b) => mulai[a]! - mulai[b]! || a - b)
  const depan: Titik3[][] = new Array(n)
  const mulaiDi = (i: number) => mulai[i]!
  const rC = (satu ? [baris[0]!] : baris.slice(0, 8)).map((q) => rantai(q, mulaiDi)), berikut = new Int32Array(rC.length), kosongLoket = new Float64Array(8)
  const checkin = (nq: number, k: number) => {
    const i = baris[nq]!.a.orang[k]!, l = r.loket[i]!, xl = denah.jalan(`antre-loket${l + 1}`).titikSudut[0]![0], v = lajuOrang(i, true), habis = w.turun[i]!
    const keluar: Titik3[] = satu ? [[baris[0]!.jalur.at(-1)![0], tempat.zKeLoket], [xl, tempat.zKeLoket], [xl, tempat.zLoket]] : [[xl, tempat.zLoket]]
    const awalan: Titik3[] = [...depan[i]!, [masuk[3]![0] - (satu ? 3 : 1.2), masuk[3]![1] + 0.3, 0.35]]
    const tiba = lewatBaris(nq, rC[nq]!, k, mulai[i]!, { awalan, b: KOPER | MUNCUL, kl: KLIP.jalanKoper, nama: 'pintu ke antrean check-in', v, waktuMesin: w['antre-checkin'][i]! - mulai[i]!, sela: true }, keluar, KOPER, kosongLoket[l]! + 1, 'kepala antrean ke loket')
    // Menghadap petugas (-z); pergi sesudah kopernya diserahkan
    siap[i] = kosongLoket[l] = Math.max(habis, tiba + 6)
    diam(i, tiba, Math.PI / 2, SANTAI, KOPER, siap[i]!)
    if (r.ditolak[i]) kosongLoket[l] = Math.max(kosongLoket[l]!, keDitolak(i, siap[i]!, v))
  }
  /** Check-in penerbangannya sudah tutup: menarik kopernya kembali ke selatan antrean dan menunggu di zona-ditolak. Mengembalikan saat ia meninggalkan loket. */
  const letakTolak = { x: 0, z: 0, arah: 0 }, nomorTolak = new Map(urutTiba.filter((i) => r.ditolak[i] && r.terlambat[i]).sort((a, b) => w.turun[a]! - w.turun[b]! || a - b).map((i, k) => [i, k]))
  const keDitolak = (i: number, t: number, v: number): number => {
    // Sebaran kecil per orang, supaya dua orang yang ditolak beruntun tidak berjalan bertumpuk; tetap di selatan arus yang masuk
    const geser = undi(i, 31) - 0.5, zJalan = denah.benda('zona-ditolak').z0 - 0.35 + geser * 0.4, xTurun = tempat.xLorong + 0.35 + geser * 0.6, nR = milik[i]!.length, dari: Titik3[] = [sini(i), [xk[i]! + 0.75, tempat.zKeluar, 0.35], [xTurun, tempat.zKeluar, 0.3], [xTurun, zJalan, 0.3]]
    if (nomorTolak.has(i) && letakDitolak(nomorTolak.get(i)!, letakTolak)) {
      const { x, z, arah } = letakTolak, tiba = jalan(i, t, [...dari, [x, zJalan, 0.3], [x, z]], v, KOPER, KLIP.jalanKoper)
      diam(i, tiba, arah, SANTAI, KOPER, r.akhir + 3600)
      selesai[i] = Infinity
    } else {
      // Tempatnya penuh, atau memang datang sesudah check-in tutup: pulang lewat pintu masuk
      selesai[i] = penuhDari[i] = jalan(i, t, [...dari, [-32.9, zJalan, 0.4], [-33.3, zPintu + 1.1, 0.3], [masuk[0]![0] - 0.7, zPintu + 1.1, 0.3], [masuk[0]![0] - 0.7, zPintu + 3.9, 0.3], [dekX, zPintu + 3.9]], v, KOPER | HILANG, KLIP.jalanKoper, { v1: v })
      penuhSampai[i] = Infinity
    }
    const s = milik[i]![nR]!
    return t0[s]! + tunda[s]!
  }
  let nomorTiba = 0
  for (const i of urutTiba) {
    const off = (undi(i, 1) - 0.5) * 0.6, muncul: P = [dekX, zPintu + (((nomorTiba++ * 0.618034) % 1) - 0.5) * 7 + (undi(i, 2) - 0.5) * 0.2]
    xk[i] = muncul[0]; zk[i] = muncul[1]; faseKini[i] = undi(i, 9)
    arahKini[i] = Math.atan2(-(zPintu - muncul[1]), 1.4)
    depan[i] = [muncul, [masuk[0]![0] - 0.7, zPintu + off, 0.35], [masuk[0]![0] + 0.7, zPintu + off, 0.35]]
  }
  /** Menyusun tahap 1 sampai orang i selesai. Dipanggil saat gilirannya di tahap 3, supaya loket baru dianggap kosong ketika orang sebelumnya sungguh pergi. */
  const sampaiCheckin = (i: number) => { const k = baca.urutCheckin[i]!, nq = satu ? 0 : r.loket[i]!; if (k >= 0) while (berikut[nq]! <= k) checkin(nq, berikut[nq]!++) }
  /** Saat orang i sungguh melangkah pergi pada ruas ke-nR miliknya. */
  const saatPergi = (i: number, nR: number) => { const s = milik[i]![nR]!; return t0[s]! + tunda[s]! }

  // 2-3. Lorong, antrean keamanan, dan tempat baki, menurut urutan antrenya
  const nK = satu ? 1 : 8, qK = baris[nK]!, rK = rantai(qK, (i) => (baca.urutCheckin[i]! < 0 ? mulai[i]! : w.turun[i]!))
  const bagi = denah.jalan('bagi-jalur').titikSudut, kosongBaki = new Map<number, number>(), lorongX = satu ? tempat.xLorong + 0.15 : tempat.xLorong - 0.4, lorongW = satu ? 0.25 : 0.75
  // 4. Gerbang badan, lalu ambil barang. Disusun berselingan dengan tahap 3: tempat baki baru kosong saat orangnya sungguh melangkah pergi.
  const sudahBaki = new Uint8Array(n)
  const jalurGerbang = baris.slice(nK + 1).map((q) => ({ q, k: 0, c: rantai(q, (i) => siap[i]!), kosongAmbil: new Float64Array(8), kosongGerbang: -Infinity }))
  const lanjutGerbang = (m: number) => {
    const g = jalurGerbang[m]!, j = tempat.jalur[m]!, nq = nK + 1 + m, orang = g.q.a.orang
    for (; g.k < orang.length && sudahBaki[orang[g.k]!]; g.k++) {
      const i = orang[g.k]!, n = r.tempatAmbil[i]!, x = j.petakAmbil(n), v = lajuOrang(i), nR = milik[i]!.length
      const diGerbang = lewatBaris(nq, g.c, g.k, siap[i]!, { awalan: [sini(i)], b: 0, kl: KLIP.jalan, nama: '', v, waktuMesin: 0 }, [[j.xGerbang, j.zBaris]], 0, g.kosongGerbang - 0.6, '')
      const petak = m * 8 + r.tempatBaki[i]!
      kosongBaki.set(petak, Math.max(kosongBaki.get(petak) ?? -1e9, saatPergi(i, nR)))
      const lolos = Math.max(diGerbang + 2.3, w.ambil[i]!, g.kosongAmbil[n]! + 1 - (x - j.xGerbang) / v)
      diam(i, diGerbang, 0, KLIP.gerbang, 0, lolos)
      const pt: Titik3[] = [sini(i), [x - 0.3, j.zBaris], [x, j.zPetak]], tiba = jalan(i, lolos, pt, v)
      catat('gerbang ke tempat ambil', panjangT(pt), Math.max(1, w.naik[i]! - w.ambil[i]!), v)
      g.kosongGerbang = R.mulai + 0.8
      siap[i] = g.kosongAmbil[n] = Math.max(w.naik[i]!, tiba + 6)
      diam(i, tiba, Math.PI / 2, KLIP.ambil, 0, siap[i]!)
    }
  }
  /** Tempat menepi di ruang terbuka selatan antrean: membuka ponsel, menyiapkan paspor. */
  const tepi: P[] = []
  for (const z of [11.1, 12.2]) for (let x = -12.8; x < 1.5; x += 1.15) tepi.push([x + (z > 11.5 ? 0.5 : 0), z])
  for (let k = 0; k < qK.a.orang.length; k++) {
    const i = qK.a.orang[k]!
    sampaiCheckin(i)
    const nR = milik[i]!.length, tanpa = baca.urutCheckin[i]! < 0, t = tanpa ? mulai[i]! : siap[i]!, v = lajuOrang(i), j = tempat.jalur[jalurDenah(r, i)]
    const zMuka = tempat.zMuka
    const awalan: Titik3[] = tanpa ? [...depan[i]!, [-33.2, 9.9, 0.4], [-11, 9.9, 0.45]] : [sini(i), [xk[i]! + 0.75, tempat.zKeluar, 0.35], [lorongX, tempat.zKeluar, lorongW], [lorongX, zMuka, 0.3]]
    /** `sela` = lamanya datang terlalu awal, `sampai` = saat yang pas untuk tiba di barisan, `sisa` = jalan dari ujung awalan ke barisan. */
    const tahan = (sela: number, sampai: number, sisa: number) => {
      const b = tanpa ? MUNCUL : 0
      // Yang datang jauh terlalu awal melihat papan jadwal dulu
      if (tanpa && sela > 21) {
        const sana = t + 14
        for (let u = 0; u < 4; u++) {
          const z = -2.4 + 3.2 * ((undi(i, 41) + u * 0.31) % 1), x = -33.9 + 0.8 * undi(i, 42 + u * 7)
          if (!R.kosong(i, x, z, sana - 4, sana + sela, 0.75) || R.dilewati(i, x, z, sana - 4, sana + sela, 0.5)) continue
          const tiba = jalan(i, t, [...depan[i]!, [-32.4, 7.5, 0.3], [-32.4, z, 0.3], [x, z]], v, b), balik: Titik3[] = [[x, z], [-32.2, z + 0.4, 0.3], [-32.2, 9, 0.3], [-31, 9.9, 0.4], [-11, 9.9, 0.45]], pergi = Math.max(tiba + 4, sampai - (panjangT(balik) + sisa) / v - 3)
          diam(i, tiba, Math.PI, MENCARI, 0, pergi)
          return { t: pergi, awalan: balik }
        }
      }
      const mulaiTepi = undi(i, 43) * tepi.length | 0
      for (let u = 0; u < tepi.length; u++) {
        const [x, z] = tepi[(mulaiTepi + u * 7) % tepi.length]!, ke: Titik3[] = [...awalan.slice(0, -1), ...(tanpa ? [] : [[lorongX, 8.7, 0.3] as Titik3]), [x, 9.9, 0.3], [x, z]], balik: Titik3[] = [[x, z], [x, 9.7, 0.3]], sana = t + panjangT(ke) / v
        // Menepi hanya bila memutarnya tidak membuatnya terlambat
        if (sela < (panjangT(ke) + panjangT(balik) + hipot(x - awalan.at(-1)![0], 0) - panjangT(awalan)) / v + 5) continue
        if (!R.kosong(i, x, z, sana - 3, Math.max(sana + 5, sampai + 6), 0.8) || R.dilewati(i, x, z, sana - 3, sampai + 6, 0.5)) continue
        const tiba = jalan(i, t, ke, v, b), pergi = Math.max(tiba + 4, sampai - (panjangT(balik) + sisa + Math.abs(x - awalan.at(-1)![0])) / v - 3)
        diam(i, tiba, Math.PI / 2 + (undi(i, 44) - 0.5) * 2.4, SANTAI, 0, pergi)
        return { t: pergi, awalan: balik }
      }
      return null
    }
    const x = j ? j.petakBaki(r.tempatBaki[i]!) : 0, petak = jalurDenah(r, i) * 8 + r.tempatBaki[i]!
    const keluar: Titik3[] = j ? [[bagi[1]![0] - 0.4, bagi[1]![1], 0.2], [bagi[1]![0], j.zLajur, 0], [x, j.zLajur], [x, j.zPetak]] : [bagi[1]!]
    const L = panjangT(keluar), tiba = lewatBaris(nK, rK, k, t, { awalan, b: tanpa ? MUNCUL : 0, kl: KLIP.jalan, nama: tanpa ? 'pintu ke antrean keamanan' : 'loket ke antrean keamanan', v, waktuMesin: w['antre-keamanan'][i]! - t, tahan }, keluar, 0, (kosongBaki.get(petak) ?? -1e9) + 2.8 - L / v, 'kepala antrean ke tempat baki')
    if (!tanpa) kosongLoket[r.loket[i]!] = Math.max(kosongLoket[r.loket[i]!]!, saatPergi(i, nR))
    siap[i] = Math.max(w.pindai[i]!, tiba + 6)
    kosongBaki.set(petak, siap[i]!)
    diam(i, tiba, Math.PI / 2, KLIP.baki, 0, siap[i]!)
    sudahBaki[i] = 1
    if (j) lanjutGerbang(jalurDenah(r, i))
  }

  for (const i of urutTiba) sampaiCheckin(i)

  // 5. Ruang tunggu, gate
  const urutNaik = urutTiba.filter((i) => w.tunggu[i]! >= 0 && w.naik[i]! >= 0 && milik[i]!.length && tempat.jalur[jalurDenah(r, i)]).sort((a, b) => w.tunggu[a]! - w.tunggu[b]! || a - b)
  const naikPesawat = w['naik-pesawat'], diPintu = new Float64Array(n).fill(NaN), pintuKosong = [-Infinity, -Infinity]
  for (const i of urutNaik.filter((i) => naikPesawat[i]! >= 0).sort((a, b) => naikPesawat[a]! - naikPesawat[b]! || a - b)) {
    const g = r.penerbangan[i]! % 2
    diPintu[i] = pintuKosong[g] = Math.max(naikPesawat[i]!, pintuKosong[g]! + 1.5)
  }
  const kosongKursi = new Float64Array(tempat.kursi.length).fill(-1), kosongBerdiri = new Float64Array(tempat.berdiri.length).fill(-1)
  /** Yang tidak kebagian tempat di gambar: masuk ke balik toko, dihitung sebagai sisa, dan muncul lagi dari sana pada gilirannya naik. */
  const keToko = (i: number, dari: Titik3[]): Titik3[] => { const [x, z] = tempat.masukToko, e = dari[dari.length - 1]!; return [...dari, [e[0], tempat.zToko, 0.2], [x, tempat.zToko], [x, z + 0.5 * undi(i, 10)]] }
  const letakZona = { x: 0, z: 0, arah: 0 }
  let nomorTerlambat = 0, nomorToko = 0
  for (const i of urutNaik) {
    const j = tempat.jalur[jalurDenah(r, i)]!, t = siap[i]!, off = (undi(i, 5) - 0.5) * 0.6, a = sini(i), zl = tempat.zLorong, xg = tempat.xGate, v = lajuOrang(i)
    const d = diPintu[i]!, zg = tempat.lajurZ[r.penerbangan[i]! % 2]!, pintu: Titik3 = [tempat.xDalam, zg + off * 0.3]
    const keluarJalur: Titik3[] = [a, [a[0] + 0.5, j.zLajur], [tempat.xKeluar, j.zLajur, 0.25]], pangkal: Titik3[] = [...keluarJalur, [tempat.xKeluar + 0.3, zl, 0.9]]
    /** Tempat mengambil barang segera dipakai orang berikutnya: berangkatnya hanya boleh tertunda sebentar. */
    const SEGERA = 3
    const keGate: Titik3[] = [[xg - 0.6, zl, 0.9], [xg + 0.6, zg, 0.45], pintu]
    if (Number.isNaN(d)) {
      // Terlambat: bergegas ke gate, berdiri dan menoleh di depan pintu yang sudah tutup, lalu ke meja bantuan
      // Penuh: tidak ikut berhenti, langsung ke meja bantuan
      const vt = Math.max(1.5, LAJU_TERLAMBAT - 0.15 * undi(i, 13)), kira = t + (panjangT(pangkal) + 14) / vt, g = r.penerbangan[i]! % 2, dari: Titik3[] = []
      const bebas = tempat.depanGate[g]!.filter((s) => R.kosong(i, s.x, s.z, kira - 2, kira + 26, 0.6)), s = bebas.find((s) => !R.dilewati(i, s.x, s.z, kira - 2, kira + 20, 0.45)) ?? bebas[0]
      let pergi = t
      if (s) {
        const q: Titik3[] = [...pangkal, [xg - 0.6, zl, 0.9], [xg + 0.3, s.zLewat], ...(s.dalam ? [[s.x - 0.55, s.zLewat] as Titik3] : []), [s.x, s.z]], sampai = jalan(i, t, q, vt, 0, KLIP.jalan, { tunda: SEGERA })
        catat('tempat ambil ke gate yang tutup', panjangT(q), w.tunggu[i]! - t, vt)
        pergi = Math.max(sampai, w.tunggu[i]!) + DI_GATE_TUTUP + 6 * undi(i, 14)
        diam(i, sampai, 0, MENCARI, 0, pergi)
        dari.push([s.x, s.z], [s.x - 0.55, s.zLewat], [tempat.xTurun, s.zLewat, 0.25])
      } else dari.push(...pangkal, [tempat.xTurun, zl, 0.6])
      if (r.terlambat[i] && letakTerlambat(nomorTerlambat++, letakZona)) {
        const h: Titik3[] = [...dari, [tempat.xTurun, tempat.zZona, 0.25], [letakZona.x, tempat.zZona, 0.25], [letakZona.x, letakZona.z]], tiba = jalan(i, pergi, h, s ? Math.min(1.1, v) : vt, 0, KLIP.jalan, { tunda: 15 })
        diam(i, tiba, letakZona.arah, SANTAI, 0, r.akhir + 3600)
        selesai[i] = Infinity
      } else {
        const h = keToko(i, [...dari, [tempat.xTurun, zl, 0.5], [tempat.xToko, zl, 0.5]])
        selesai[i] = penuhDari[i] = jalan(i, pergi, h, v, HILANG, KLIP.jalan, { v1: v })
        penuhSampai[i] = Infinity
      }
      continue
    }
    const q0 = [...pangkal, ...keGate], T0 = panjangT(q0) / v + 2, longgar = d - t - T0
    if (longgar < 14) { // tidak ada waktu duduk; yang hampir terlambat bergegas
      const vc = Math.min(LAJU_TERLAMBAT, Math.max(v, panjangT(q0) / Math.max(1, d - t - 2)))
      selesai[i] = jalan(i, t, q0, vc, HILANG, KLIP.jalan, { v1: vc, tibaPada: d })
      catat('tempat ambil langsung ke pintu gate', panjangT(q0), d - t, vc)
      continue
    }
    let duduk = 0, tegak = 0
    for (const s of kosongKursi) if (s > t) duduk++
    for (const s of kosongBerdiri) if (s > t) tegak++
    let pilih = -1, nilai = Infinity
    for (let s = 0; longgar > 60 && duduk < MAKS_DUDUK && s < tempat.kursi.length; s++) {
      if (kosongKursi[s]! > t) continue
      const m = tempat.kursi[s]!, sebelah = (s > 1 && s % 6 > 1 && kosongKursi[s - 2]! > t ? 9 : 0) + (s % 6 < 4 && kosongKursi[s + 2]! > t ? 9 : 0)
      const u = Math.abs(m.z - zg) * 0.5 + Math.abs(m.x - tempat.xGate) * 0.4 + sebelah + undi(i * 331 + s, 6) * 7
      if (u < nilai) { nilai = u; pilih = s }
    }
    if (pilih >= 0) {
      const m = tempat.kursi[pilih]!, sisi = m.arah ? -1 : 1, muka: P = [m.x + sisi * MUNDUR, m.z], q: Titik3[] = [...pangkal, [m.lorong - 0.1, zl, 0.5], [m.lorong - 0.1, m.z, 0.35], muka]
      const keluar: Titik3[] = [muka, [m.lorong - 0.1, m.z, 0.35], [m.lorong - 0.1, zl, 0.5], ...keGate], sampai = jalan(i, t, q, v, 0, KLIP.jalan, { tunda: SEGERA }), putar = Math.abs(sisaSudut(m.arah - arahKini[i]!)) / LAJU_PUTAR + 0.15
      catat('tempat ambil ke ruang tunggu', panjangT(q), w.tunggu[i]! - t, v)
      const bangun = Math.max(sampai + putar + LAMA_TURUN + 12, d - (panjangT(keluar) / v + 3.2 + LAMA_BANGKIT))
      // berbalik membelakangi kursi, turun, duduk, bangkit
      diam(i, sampai, m.arah, KLIP.berdiri)
      const s1 = ruas(i, sampai + putar, DUDUK, KLIP.dudukTurun, 0, LAMA_TURUN); arah[s1] = m.arah
      xk[i] = m.x
      diam(i, sampai + putar + LAMA_TURUN, m.arah, SANTAI_DUDUK)
      const s2 = ruas(i, bangun, DUDUK, KLIP.dudukTurun, BANGKIT, LAMA_BANGKIT); arah[s2] = m.arah
      for (const s of [s1, s2]) { pA[s] = R.px.length; R.px.push(m.x); R.pz.push(m.z); R.pd.push(0); R.pr.push(0) }
      xk[i] = muka[0]
      const tegakLagi = bangun + LAMA_BANGKIT
      diam(i, tegakLagi, m.arah, KLIP.berdiri)
      selesai[i] = jalan(i, tegakLagi + 0.3, keluar, v, HILANG, KLIP.jalan, { v1: v, tibaPada: d, tunda: 11 })
      kosongKursi[pilih] = R.mulai + 4
      catat('ruang tunggu ke pintu gate', panjangT(keluar), selesai[i]! - R.mulai, v)
      continue
    }
    if (tegak < MAKS_BERDIRI) {
      // Tempat yang tidak dilewati siapa pun selama ia di sana
      const boleh = tempat.berdiri.map((_, s) => s).filter((s) => kosongBerdiri[s]! <= t).sort((a, b) => undi(i * 577 + a, 7) - undi(i * 577 + b, 7))
      pilih = boleh.find((s) => !R.dilewati(i, tempat.berdiri[s]!.x, tempat.berdiri[s]!.z, t + 8, d, 0.5)) ?? boleh.find((s) => !R.dilewati(i, tempat.berdiri[s]!.x, tempat.berdiri[s]!.z, t + 8, d, 0.35)) ?? boleh[0] ?? -1
    }
    if (pilih < 0) {
      // Ruang tunggu di gambar sudah penuh
      const q = keToko(i, keluarJalur), dariToko = (b: P): Titik3[] => [b, [b[0], tempat.zKeluarToko], [tempat.xToko, tempat.zKeluarToko, 0.25], [tempat.xToko, zl, 0.5], ...keGate]
      const M = tempat.balikToko, kira = d - panjangT(dariToko(M[0]!)) / v - 1
      // Tempat muncul yang sedang tidak dipakai orang lain
      const u = [0, 1, 2].find((u) => !R.dilewati(i, ...M[(nomorToko + u) % 3]!, kira - 2, kira + 2, 0.5)) ?? 0, h = dariToko(M[(nomorToko + u) % 3]!), muncul = d - panjangT(h) / v - 1
      if (muncul < t + panjangT(q) / v + DI_TOKO) { // hampir gilirannya: langsung ke gate, berangkat belakangan
        selesai[i] = jalan(i, t, q0, v, HILANG, KLIP.jalan, { v1: v, tibaPada: d })
        continue
      }
      nomorToko++ // bergantian tempat, supaya yang berurutan tidak bertumpuk
      const masuk = jalan(i, t, q, v, HILANG, KLIP.jalan, { v1: v, tunda: SEGERA })
      penuhDari[i] = masuk
      xk[i] = h[0]![0]; zk[i] = h[0]![1]; arahKini[i] = -Math.PI / 2
      selesai[i] = jalan(i, muncul - 10, h, v, MUNCUL | HILANG, KLIP.jalan, { v1: v, tibaPada: d })
      penuhSampai[i] = R.mulai
      catat('toko ke pintu gate', panjangT(h), selesai[i]! - R.mulai, v)
      continue
    }
    const m = tempat.berdiri[pilih]!, q: Titik3[] = [...pangkal, [m.x, zl, 0.9], [m.x, m.z]], keluar: Titik3[] = [[m.x, m.z], [m.x + 0.5, zl, 0.9], ...keGate], sampai = jalan(i, t, q, v, 0, KLIP.jalan, { tunda: SEGERA })
    catat('tempat ambil ke ruang tunggu', panjangT(q), w.tunggu[i]! - t, v)
    const pergi = Math.max(sampai + 4, d - panjangT(keluar) / v - 3)
    diam(i, sampai, (m.z < zl ? -Math.PI / 2 : Math.PI / 2) + off, SANTAI, 0, pergi)
    selesai[i] = jalan(i, sampai + 3, keluar, v, HILANG, KLIP.jalan, { v1: v, tibaPada: d, tunda: 11 })
    kosongBerdiri[pilih] = R.mulai + 3
    catat('ruang tunggu ke pintu gate', panjangT(keluar), selesai[i]! - R.mulai, v)
  }

  // Rapikan: ruas tiap orang berurutan
  const ruasAwal = new Int32Array(n + 1), susunan: number[] = []
  for (let i = 0; i < n; i++) {
    ruasAwal[i] = susunan.length
    const m = milik[i]!
    for (const s of m) susunan.push(s)
    if (selesai[i]! < 0 && m.length) selesai[i] = r.akhir
  }
  ruasAwal[n] = susunan.length
  const m = susunan.length
  const salin = <T extends Float32Array | Float64Array | Uint8Array | Int32Array>(h: T, a: number[]): T => { for (let k = 0; k < m; k++) h[k] = a[susunan[k]!]!; return h }
  const f32 = (a: number[]) => salin(new Float32Array(m), a), u8 = (a: number[]) => salin(new Uint8Array(m), a), i32 = (a: number[]) => salin(new Int32Array(m), a), F = (a: number[]) => Float32Array.from(a)
  return {
    mulai, selesai, ruasAwal, t0: salin(new Float64Array(m), t0), jenis: u8(jenis), klip: u8(klip), tanda: u8(tanda), pAwal: i32(pA), pAkhir: i32(pB), len: f32(len), kAwal: i32(kA), kAkhir: i32(kB),
    masukArah: f32(masukArah), arah: f32(arah), tunda: f32(tunda), lama: f32(lama), fase: f32(fase), baris: Int8Array.from(susunan, (s) => brs[s]!), dari: f32(dari), samping: f32(samping), serong: f32(serong),
    px: F(R.px), pz: F(R.pz), pd: F(R.pd), pr: F(R.pr), kt: F(R.kt), kd: F(R.kd), kv: F(R.kv), kf: F(R.kf), lt: Float64Array.from(lt), le: Float64Array.from(le), la: F(la), lb: F(lb),
    daftarBaris: baris, penuhDari, penuhSampai, kecepatan: [...kec.values()], buruk: R.buruk,
  }
}

const simpananJadwal = new WeakMap<Rekaman, Jadwal>()
const jadwalUntuk = (r: Rekaman): Jadwal => { let j = simpananJadwal.get(r); if (!j) simpananJadwal.set(r, (j = susun(r))); return j }
/** Menyusun lebih awal, supaya frame pertama sesudah rekaman diganti tidak tersendat. */
/** Jadwal tanpa garis barisannya (berisi fungsi, dan murah disusun ulang), supaya bisa dikirim dari Worker. */
export type JadwalKemas = Omit<Jadwal, 'daftarBaris'>
export const kemasJadwal = (r: Rekaman): JadwalKemas => { const { daftarBaris: _, ...isi } = susun(r); return isi }
export const terimaJadwal = (r: Rekaman, j: JadwalKemas): void => { if (!simpananJadwal.has(r)) simpananJadwal.set(r, { ...j, daftarBaris: barisUntuk(r) }) }
export const siapkanPosisi = (r: Rekaman): void => { jadwalUntuk(r) }
/** Banyaknya perjalanan yang tidak bisa menghindar sepenuhnya; untuk alat ukur. */
export const laporanTabrakan = (r: Rekaman): number => jadwalUntuk(r).buruk
export const laporanKecepatan = (r: Rekaman): readonly Kecepatan[] => jadwalUntuk(r).kecepatan

// ---------- tiap frame, tanpa alokasi
const jepit = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

/** Mengisi `keluar` dengan semua orang yang tampak pada t; mengembalikan jumlahnya. */
export function isiPosisi(r: Rekaman, t: number, keluar: PosisiOrang): number {
  const j = jadwalUntuk(r), o = keluar, maks = o.x.length, w = r.waktu, mc = w['antre-checkin'], lc = w.checkin, mk = w['antre-keamanan'], lk = w.baki, { px, pz, pd, pr, kt, kd, kv, kf, lt, le } = j
  for (let s = 0; s < o.sisa.length; s++) o.sisa[s]!.orang = 0
  let n = 0
  for (let i = 0; i < r.jumlah; i++) {
    if (t >= j.penuhDari[i]! && t < j.penuhSampai[i]!) { o.sisa[SISA_TUNGGU]!.orang++; continue }
    if (t < j.mulai[i]! || t >= j.selesai[i]!) continue
    let s = j.ruasAwal[i]!
    const akhir = j.ruasAwal[i + 1]!
    if (s === akhir) continue
    while (s + 1 < akhir && j.t0[s + 1]! <= t) s++
    const jenis = j.jenis[s]!, tanda = j.tanda[s]!, dt = t - j.t0[s]!, p = j.pAwal[s]!, a0 = j.masukArah[s]!
    let klip = j.klip[s]!, fase = undi(i, 9), cepat = 0, langkah = 0, larut = jepit(0.05 + (t - j.mulai[i]!) / LAMA_MUNCUL), arah = j.arah[s]!, x: number, z: number
    if (jenis === JALAN) {
      const tn = j.tunda[s]!, L = j.len[s]!, u = dt - tn, k1 = j.kAkhir[s]!
      let k = j.kAwal[s]!, d = 0
      if (u > 0) {
        while (k < k1 - 1 && kt[k + 1]! < u) k++
        const T = kt[k + 1]! - kt[k]!, q = Math.min(u - kt[k]!, T), v0 = kv[k]!, a = T > 0 ? (kv[k + 1]! - v0) / T : 0
        d = Math.min(L, kd[k]! + v0 * q + 0.5 * a * q * q)
        cepat = u >= kt[k1]! ? 0 : v0 + a * q
        fase = kf[k]! + faseJalan(v0, cepat || v0 + a * q, q)
        langkah = cepat > 0.01 ? kuatLangkah(cepat) : 0
      } else fase = 0
      letakBusur(px, pz, pd, pr, p, j.pAkhir[s]!, d)
      x = K.x; z = K.z; arah = Math.atan2(-K.gz, K.gx)
      const b = sisaSudut(arah - a0), T = Math.abs(b) / LAJU_PUTAR
      if (tn > 0 && T > 0.2) {
        // Berputar di tempat dulu; bila disuruh menunggu, putarannya di akhir masa tunggu
        const f = 1 - (tn - dt) / T
        if (u < 0) { arah = a0 + b * halus(f); if (f > 0) { langkah = 0.3; fase = dt * 0.7 } else klip = klipDiam(i, t, SANTAI) }
      } else if (u < 0) { klip = klipDiam(i, t, SANTAI); arah = a0 + b * halus(1 + u / 0.4) } else if (dt < 0.5 && tn === 0) arah = a0 + b * halus(dt / 0.5)
      if (u >= 0) fase += tn * 0.7 // tapak kecil saat berputar tadi
      if (klip <= KLIP.jalanKoper) { fase += j.fase[s]!; fase -= Math.floor(fase) } else fase = undi(i, 9)
      if (tanda & HILANG) larut = Math.min(larut, jepit((L - d) / 1.5))
      if (tanda & MUNCUL) larut = Math.min(larut, jepit(0.05 + dt / LAMA_MUNCUL))
      if (tanda & EKOR) larut = Math.min(larut, jepit((L - d) / 2))
    } else if (jenis === ANTRE) {
      // Langkah terakhir yang sudah dimulai
      const q = j.daftarBaris[j.baris[s]!]!, k0 = j.kAwal[s]!
      let lo = k0, hi = j.kAkhir[s]!
      while (lo < hi) { const m = (lo + hi) >> 1; if (lt[m]! <= t) lo = m + 1; else hi = m }
      let d = j.dari[s]!, gerak = 0
      if (lo > k0) {
        const m = lo - 1, a = j.la[m]!, D = a - j.lb[m]!, T = le[m]! - lt[m]!, u = t - lt[m]!
        if (u >= T) d = j.lb[m]!
        else {
          // Laju trapesium dengan percepatan yang cukup untuk selesai tepat waktu
          const ac = Math.max(PERCEPATAN, (4 * D) / (T * T)), v = (ac * T - Math.sqrt(Math.max(0, ac * ac * T * T - 4 * ac * D))) / 2, ta = v / ac
          const maju = u < ta ? (ac * u * u) / 2 : u < T - ta ? (v * ta) / 2 + v * (u - ta) : D - (ac * (T - u) ** 2) / 2
          cepat = u < ta ? ac * u : u < T - ta ? v : ac * (T - u); d = a - maju; gerak = halus(u / 0.4) * halus((T - u) / 0.4)
          if (D < q.jarak * 1.5) { klip = KLIP.maju; fase = maju / D; langkah = q.jarak / 0.8 }
          else { klip = tanda & KOPER ? KLIP.jalanKoper : KLIP.jalan; langkah = kuatLangkah(cepat); fase = (u < ta ? faseJalan(0, cepat, u) : u < T - ta ? faseJalan(0, v, ta) + faseJalan(v, v, u - ta) : faseJalan(0, v, ta) + faseJalan(v, v, T - 2 * ta) + faseJalan(v, cepat, u - T + ta)) % 1 }
        }
      }
      const Q = q.panjang + 1e-3
      // Tidak muat di garis: tidak digambar dan dihitung sebagai sisa
      if (d > Q) { larut = Math.min(larut, jepit((Q + q.jarak - d) / q.jarak)); if (larut <= 0) { o.sisa[q.sisa < 0 ? SISA_LAIN : q.sisa]!.orang++; continue } }
      letakPada(px, pz, pd, pr, p, j.pAkhir[s]!, Math.max(0, q.panjang - d))
      // Yang setengah muat berdiri sedikit di belakang ujung garis, bukan menempel pada orang di depannya
      const l = hipot(K.gx, K.gz), g = j.samping[s]!, luar = Math.max(0, d - q.panjang)
      x = K.x - (K.gz * g + K.gx * luar) / l; z = K.z + (K.gx * g - K.gz * luar) / l
      arah = Math.atan2(-K.gz, K.gx) + j.serong[s]! * (1 - 0.7 * gerak)
      { const b = sisaSudut(arah - a0), T = Math.max(0.5, Math.abs(b) / LAJU_PUTAR); if (dt < T) arah = a0 + b * halus(dt / T) }
      if (klip === SANTAI) klip = klipDiam(i, t, SANTAI)
    } else if (jenis === DUDUK) {
      const u = jepit(dt / j.lama[s]!), f = tanda & BANGKIT ? 1 - u : u
      fase = Math.min(0.9999, f); x = px[p]! + Math.cos(arah) * MUNDUR * (1 - halus(f)); z = pz[p]!
    } else {
      x = px[p]!; z = pz[p]!
      const b = sisaSudut(arah - a0), T = Math.abs(b) / LAJU_PUTAR
      if (dt < T) {
        arah = a0 + b * halus(dt / T)
        if (Math.abs(b) > 0.5) { klip = tanda & KOPER ? KLIP.jalanKoper : KLIP.jalan; langkah = 0.3; fase = (j.fase[s]! + dt * 0.7) % 1 }
      }
    }
    if (klip >= SANTAI) klip = klipDiam(i, t, klip)
    if (n >= maks) {
      const diLoket = t >= mc[i]! && t < lc[i]!, diAman = t >= mk[i]! && t < lk[i]!
      o.sisa[diLoket ? (r.kendali.antrean === 'satu' ? 0 : r.loket[i]! + 1) : diAman ? SISA_KEAMANAN : t >= w.tunggu[i]! ? SISA_TUNGGU : SISA_LAIN]!.orang++
      continue
    }
    o.x[n] = x; o.y[n] = 0; o.z[n] = z; o.arah[n] = arah; o.klip[n] = klip; o.fase[n] = fase; o.lantai[n] = x < -TAPAK.x ? 3 : 2; o.cepat[n] = cepat; o.larut[n] = larut; o.langkah[n] = langkah; o.orang[n] = i
    o.bawaKoper[n] = tanda & KOPER ? 1 : 0
    o.tunggu[n] = t >= mc[i]! && t < lc[i]! ? t - mc[i]! : t >= mk[i]! && t < lk[i]! ? t - mk[i]! : 0
    n++
  }
  o.jumlah = n
  return n
}
