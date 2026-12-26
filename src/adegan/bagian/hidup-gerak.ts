import { buatJalan, denah, Y_LANTAI2, type Titik } from '../denah'
import { halus, sisaSudut } from '../gerak-lintasan'
import { bulatkan } from '../gerak-tiba'
import { KOLAM, tepiKolam } from '../prosedural/rencana-utara'
import { tinggiTanah } from '../prosedural/terrain'
import { BANGKU } from './maket-orang'

/** Gerak makhluk kecil. Tanpa three.js; semuanya fungsi murni detik suasana (b.angin), jadi berhenti dan mundur bersama jamnya. */
type P = readonly [x: number, z: number]
const PI2 = Math.PI * 2, putar = (t: number, n: number) => ((t % n) + n) % n
export interface Letak { x: number; z: number; arah: number }

/* ------------------------------------------------------------------ robot pembersih */
export const LAJU_ROBOT = 0.5
/** Setengah panjang dan setengah lebar badan, termasuk sikat (m). */
export const UKURAN_ROBOT = { x: 0.52, z: 0.47 } as const
/** Lajur bolak-balik di depan pemeriksaan keamanan: satu-satunya lantai luas yang tidak pernah dilewati orang pada semua kendali (diuji). */
const SUDUT_ROBOT: readonly P[] = [[12, 8.35], [19.8, 8.35], [19.8, 9.6], [7.6, 9.6], [7.6, 10.85], [19.8, 10.85], [19.8, 12.1], [5.2, 12.1], [5.2, 8.35], [12, 8.35]]
export const LINTASAN_ROBOT = buatJalan('robot-pel', 'L2', 1, 0, bulatkan(SUDUT_ROBOT, 0.62))
const A: Titik = { x: 0, z: 0, arah: 0 }, B: Titik = { x: 0, z: 0, arah: 0 }
/** Jarak yang sudah ditempuh dalam putaran ini. */
export const jarakRobot = (t: number): number => putar(t * LAJU_ROBOT + 3, LINTASAN_ROBOT.panjang)
export function letakRobot(t: number, keluar: Letak): void {
  const J = LINTASAN_ROBOT, L = J.panjang, d = jarakRobot(t)
  J.titik(putar(d + 0.22, L), A); J.titik(putar(d - 0.22, L), B)
  keluar.x = (A.x + B.x) / 2; keluar.z = (A.z + B.z) / 2; keluar.arah = Math.atan2(-(A.z - B.z), A.x - B.x)
}

/* ------------------------------------------------------------------ koi */
/** Pusat, jari-jari, kecepatan sudut (tanda = arah putar), sudut awal, panjang badan, kedalaman 0..1. Yang pertama di kolam barat, dua terakhir di timur jembatan. */
export const KOI: readonly { x: number; z: number; rx: number; rz: number; w: number; a: number; panjang: number; dalam: number }[] = [
  { x: -4.6, z: -37, rx: 4, rz: 1.75, w: 0.105, a: 2.2, panjang: 0.98, dalam: 0.1 }, { x: -4.7, z: -36.9, rx: 3.7, rz: 1.5, w: 0.105, a: 1.8, panjang: 0.86, dalam: 0.3 },
  { x: -5.2, z: -37.2, rx: 2.4, rz: 1.35, w: -0.15, a: 0.6, panjang: 0.92, dalam: 0.2 }, { x: -3, z: -37.3, rx: 2.5, rz: 1.3, w: 0.14, a: 4.4, panjang: 0.8, dalam: 0.45 },
  { x: -5, z: -35.6, rx: 4.3, rz: 1.8, w: -0.09, a: 3.6, panjang: 1.02, dalam: 0.35 }, { x: -2.4, z: -36.2, rx: 1.9, rz: 1.9, w: -0.16, a: 1.4, panjang: 0.84, dalam: 0.15 },
  { x: 7.6, z: -36.1, rx: 2.1, rz: 1.2, w: 0.16, a: 1.1, panjang: 0.92, dalam: 0.2 }, { x: 7.4, z: -36, rx: 1.7, rz: 1.35, w: -0.17, a: 4.1, panjang: 0.82, dalam: 0.35 },
]
function titikKoi(i: number, t: number, q: [number, number]): void {
  const k = KOI[i]!, u = k.w * t + k.a + 0.35 * Math.sin(t * 0.13 + i * 2.1), r = 0.86 + 0.14 * Math.sin(t * 0.071 + i * 1.7)
  q[0] = k.x + k.rx * r * Math.cos(u) + 0.22 * Math.sin(t * 0.31 + i); q[1] = k.z + k.rz * r * Math.sin(u) + 0.16 * Math.sin(t * 0.27 + i * 3.3)
}
const qa: [number, number] = [0, 0], qb: [number, number] = [0, 0]
export function letakKoi(i: number, t: number, keluar: Letak): void {
  titikKoi(i, t + 0.4, qa); titikKoi(i, t - 0.4, qb); keluar.arah = Math.atan2(-(qa[1] - qb[1]), qa[0] - qb[0])
  titikKoi(i, t, qa); keluar.x = qa[0]; keluar.z = qa[1]
}
const TEPI = tepiKolam(72)
export function jarakTepiKolam(x: number, z: number): number {
  let d = Infinity
  for (let i = 1; i < TEPI.length; i++) { const a = TEPI[i - 1]!, b = TEPI[i]!, ux = b[0] - a[0], uz = b[1] - a[1], k = Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k)) }
  return d
}
/** Riak muncul di tempat seekor koi menyentuh muka air. Tiap lajur berulang tiap ULANG_RIAK detik, saling bergantian. */
export const BANYAK_RIAK = 4, ULANG_RIAK = 11, LAMA_RIAK = 4.2
export interface Riak { x: number; z: number; jari: number; /** 0..1, 1 = habis */ umur: number; ke: number }
export function letakRiak(n: number, t: number, o: Riak): void {
  const s = t + 2 + (n * ULANG_RIAK) / BANYAK_RIAK, ke = Math.floor(s / ULANG_RIAK)
  o.umur = Math.min(1, (s - ke * ULANG_RIAK) / LAMA_RIAK)
  if (o.ke === ke) return
  // sekali tiap putaran: letak dan jari-jari terbesar yang tidak keluar dari air
  o.ke = ke; const i = putar(ke * 3 + n * 5, KOI.length); titikKoi(i, t - (s - ke * ULANG_RIAK), qa); o.x = qa[0]; o.z = qa[1]; o.jari = Math.min(1.25, jarakTepiKolam(o.x, o.z) - 0.08)
}

/* ------------------------------------------------------------------ kupu-kupu */
/** Bunga tempat hinggap (x, z, tinggi bunga di atas tanah), jari-jari kembara, warna. Yang bernomor kecil paling dulu pergi di musim gugur. */
const bak = 0.86
export const KUPU: readonly { x: number; y: number; z: number; r: number; warna: number }[] = ([
  [-16, -41.4, 0.55, 1.5, 0], [-16, -39.7, 0.5, 1.3, 1], [-15.4, -41.8, 0.42, 1.4, 2], [-3, -40.75, 0.62, 1.2, 3],
  [-4.75, 18.1, bak, 1.4, 1], [3.6, 18.2, bak, 1.3, 0], [20.4, 18.1, bak, 1.5, 2], [21.5, 28.7, 0.42, 1.8, 0], [23.3, 30.4, 0.42, 1.6, 3], [21.4, 30.8, 0.42, 1.5, 1], [18.1, 33.5, 0.42, 1.2, 2], [24.3, 25.1, 0.42, 1.8, 4],
] as const).map(([x, z, h, r, warna]) => ({ x, z, y: Math.max(0, tinggiTanah(x, z)) + h, r, warna }))
export interface LetakKupu extends Letak { y: number; /** sudut sayap (rad), 0 = mendatar */ sayap: number; hinggap: number }
export function letakKupu(i: number, t: number, o: LetakKupu): void {
  const k = KUPU[i]!, a = i * 2.39, f = 1 + 0.13 * (i % 4), u = t * 0.27 * f + a
  const p1 = u, p2 = u * 1.83 + a, p3 = u * 0.91 + 1.7 * a, p4 = u * 2.17 + 0.6
  const x = k.r * (0.68 * Math.sin(p1) + 0.32 * Math.sin(p2)), z = k.r * (0.68 * Math.cos(p3) + 0.32 * Math.sin(p4))
  const vx = 0.68 * Math.cos(p1) + 0.32 * 1.83 * Math.cos(p2), vz = -0.68 * 0.91 * Math.sin(p3) + 0.32 * 2.17 * Math.cos(p4)
  // sesekali hinggap di bunganya, sayap membuka-menutup pelan, lalu terbang lagi
  const s = halus((Math.sin(t * 0.17 + a * 1.7) - 0.45) / 0.4), g = 1 - s, kepak = Math.sin(t * PI2 * (4.2 + 0.3 * (i % 3)) + a), santai = 0.5 + 0.5 * Math.sin(t * 0.8 + a)
  o.hinggap = s; o.x = k.x + g * x; o.z = k.z + g * z
  o.y = k.y + g * (0.55 + 0.3 * Math.sin(u * 1.4 + a) + 0.045 * kepak * (0.4 + 0.6 * santai)) + s * 0.03
  o.arah = Math.atan2(-(g * vz + s * 0.45 * Math.sin(a)), g * vx + s * 0.45 * Math.cos(a))
  o.sayap = g * (0.3 + 0.85 * kepak * (0.45 + 0.55 * santai)) + s * (0.95 + 0.38 * Math.sin(t * 1.9 + a))
}

/* ------------------------------------------------------------------ kucing dan anjing */
export const SKALA_KUCING = 1.32, SKALA_ANJING = 1.5
/** Anjing duduk di ujung kiri bangku taman yang selalu ada orangnya, menghadap ke arah yang sama dengan sedikit serong. */
export const ANJING: Letak & { y: number } = { x: BANGKU[6]!.x - 0.5, z: BANGKU[6]!.z + 0.5, arah: -Math.PI / 2 + 0.3, y: 0.057 }
/** Dua tempat duduk kucing di rumput bibir kolam; ia menonton koi. */
export const TEMPAT_KUCING = [{ x: -8.15, z: -40.38, arah: -1.35 }, { x: -10.35, z: -39.72, arah: -0.95 }] as const
/** Tanah di bibir kolam (Y_TANAH) dengan sedikit rumput di atasnya. */
const Y_KUCING = -0.042
/** Satu putaran: duduk, berdiri, berputar, jalan, berputar, duduk; lalu kembali. */
const DUDUK_K = 21, BANGUN = 1.5, BELOK = 1.5, JALAN = 6.2, SEPARUH = DUDUK_K + 2 * BANGUN + 2 * BELOK + JALAN
export const ULANG_KUCING = 2 * SEPARUH
export interface Pose extends Letak { y: number; /** 1 = duduk */ duduk: number; /** putaran langkah, dan kuatnya 0..1 */ fase: number; langkah: number; toleh: number; angguk: number; /** kibasan ekor */ ekor: number; napas: number }
export const poseKosong = (): Pose => ({ x: 0, y: 0, z: 0, arah: 0, duduk: 1, fase: 0, langkah: 0, toleh: 0, angguk: 0, ekor: 0, napas: 0 })
/** Panjang satu putaran langkah kucing (m). */
export const LANGKAH_KUCING = 0.22 * SKALA_KUCING
/** Melirik: berhenti di satu arah, lalu pindah; tidak pernah berayun terus. */
const lirik = (t: number, a: number) => { const u = t / 3.7 + a, n = Math.floor(u), h = (k: number) => { const s = Math.sin(k * 127.1 + a * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1 }; return h(n) + (h(n + 1) - h(n)) * halus((u - n - 0.72) / 0.28) }
export function letakKucing(t: number, o: Pose): void {
  const s = putar(t, ULANG_KUCING), ke = s < SEPARUH ? 0 : 1, u = s - ke * SEPARUH, a = TEMPAT_KUCING[ke]!, b = TEMPAT_KUCING[1 - ke]!
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), maju = Math.atan2(-dz, dx), t1 = DUDUK_K + BANGUN, t2 = t1 + BELOK, t3 = t2 + JALAN, t4 = t3 + BELOK
  const p = halus((u - t2) / JALAN), putar1 = sisaSudut(maju - a.arah), putar2 = sisaSudut(b.arah - maju), h1 = halus((u - t1) / BELOK), h2 = halus((u - t3) / BELOK)
  o.x = a.x + dx * p; o.z = a.z + dz * p; o.y = Y_KUCING; o.arah = a.arah + putar1 * h1 + putar2 * h2
  o.duduk = Math.max(1 - halus((u - DUDUK_K) / BANGUN), halus((u - t4) / BANGUN))
  // memutar badan juga melangkah kecil; ujung jalan dan ujung putaran sama-sama berhenti
  o.fase = (L * p + 0.2 * (Math.abs(putar1) * h1 + Math.abs(putar2) * h2)) / LANGKAH_KUCING
  const naik = (x: number) => Math.min(1, Math.max(0, x)), gerak = (m: number, l: number) => Math.min(halus(naik((u - m) / 0.35)), halus(naik((m + l - u) / 0.35)))
  o.langkah = Math.max(0.55 * gerak(t1, BELOK), gerak(t2, JALAN), 0.55 * gerak(t3, BELOK))
  const diam = o.duduk; o.toleh = 0.62 * lirik(t, 0.3) * diam; o.angguk = 0.1 * lirik(t * 0.8, 0.7) * diam
  o.ekor = Math.sin(t * 1.15) + 0.35 * Math.sin(t * 2.9 + 0.7); o.napas = Math.sin(t * 1.9)
}
export function letakAnjing(t: number, o: Pose): void {
  o.x = ANJING.x; o.y = ANJING.y; o.z = ANJING.z; o.arah = ANJING.arah; o.duduk = 1; o.fase = 0; o.langkah = 0
  o.toleh = 0.55 * lirik(t * 0.9, 0.55) + 0.12; o.angguk = 0.04 + 0.1 * lirik(t * 0.7, 0.21)
  // ekor mengibas riang beberapa detik, lalu tenang
  o.ekor = Math.sin(t * 9.5) * halus((Math.sin(t * 0.42) + 0.15) / 0.5); o.napas = Math.sin(t * 2.6)
}

/* ------------------------------------------------------------------ kopi */
const toko = denah.benda('toko')
/** Mulut dua cangkir di meja bundar depan kios (lihat toko() di lantai2.ts). */
export const CANGKIR = [1.1, 2.9].map((d) => ({ x: toko.x0 + d + 0.1, y: Y_LANTAI2 + 0.855, z: toko.z1 - 0.5 }))
export const PUSAT_KOLAM = KOLAM
