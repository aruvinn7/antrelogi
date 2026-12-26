/**
 * Rencana kawasan di utara terminal: stasiun kereta bandara, hotel kecil, kolam, kafe, dan jalan setapak. Tanpa three dan DOM.
 * Dibaca terrain.ts (tanah rata), taman.ts (pohon dan tanaman), dan bagian/utara-*.ts (bentuknya). Meter, sumbu sama dengan denah.
 */
export interface Kotak { x0: number; x1: number; z0: number; z1: number }
type P = readonly [x: number, z: number]

/** Muka lantai peron dan balai; sejajar lantai kereta. */
export const Y_PERON = 0.95
/** Rel tunggal berujung buntu: keluar dari terowongan di tepi barat maket, lewat di antara tiang jalan layang. */
export const REL = { z: -46.6, x0: -56, x1: 24.6, y: 0.24, setengah: 1.95 } as const
export const TEROWONGAN = { x0: -56, x1: -50.6, z0: -50, z1: -43.2, h: 5.3 } as const
export const PERON = { x0: -19, x1: 24, z0: -53.2, z1: -48.2 } as const
export const BALAI = { x0: -6, x1: 14, z0: -59.2, z1: -53.2, h: 8.2 } as const
export const HOTEL = { x0: -36, x1: -21.4, z0: -59, z1: -52.4, h: 10 } as const
export const KAFE = { x0: 18, x1: 25.4, z0: -39.6, z1: -35, h: 3.7 } as const
/** Lantai teras kafe, pelataran stasiun, dan halaman hotel; semuanya setinggi trotoar. */
export const LATAR: readonly Kotak[] = [
  { x0: 17, x1: 27.2, z0: -40.4, z1: -30.6 },
  { x0: 24.8, x1: 34.6, z0: -53.6, z1: -43.4 },
  { x0: -36.6, x1: -20.6, z0: -52.4, z1: -50.2 },
]
export const PLAZA = LATAR[1]!
/** Tapak tempat tanah harus rata dan tidak ditumbuhi apa pun. */
export const TAPAK_UTARA: readonly Kotak[] = [
  { x0: REL.x0, x1: REL.x1 + 0.6, z0: REL.z - REL.setengah, z1: REL.z + REL.setengah + 0.5 }, TEROWONGAN, PERON, BALAI, HOTEL, ...LATAR,
]

/** Kereta 3 gerbong saat berhenti di peron; hidungnya di timur. */
export const KERETA = { x0: -18.1, x1: 22.9, lebar: 2.84, gerbong: 3, sela: 0.5, y0: 0.42, y1: 3.98 } as const
/** Jarak mundur sampai seluruh kereta berada di dalam terowongan. */
export const JARAK_KERETA = 80
/** Titik x tempat badan kereta dijepit; di dalam terowongan, jadi tidak terlihat. */
export const X_LENYAP = -54.6
/** Detik dalam satu putaran. angin = 0 jatuh saat kereta berhenti dengan pintu terbuka. */
export const JADWAL = { ulang: 110, tutup: 35, pergi: 38, lama: 16, tiba: 78, buka: 96 } as const
const halus = (u: number) => { const k = u < 0 ? 0 : u > 1 ? 1 : u; return k * k * (3 - 2 * k) }
/** Seberapa jauh kereta dari tempat berhentinya (m, ke barat) dan bukaan pintunya 0..1. Fungsi murni waktu. */
export function letakKereta(angin: number): { mundur: number; pintu: number; bergerak: boolean } {
  const J = JADWAL, t = ((angin % J.ulang) + J.ulang) % J.ulang
  const u = t < J.pergi ? 0 : t < J.pergi + J.lama ? (t - J.pergi) / J.lama : t < J.tiba ? 1 : t < J.tiba + J.lama ? 1 - (t - J.tiba) / J.lama : 0
  const pintu = t < J.tutup ? 1 : t < J.tutup + 1.4 ? 1 - halus((t - J.tutup) / 1.4) : t < J.buka ? 0 : halus((t - J.buka) / 1.4)
  // percepatan tetap: berangkat pelan, dan mengerem sampai berhenti tepat
  return { mundur: JARAK_KERETA * u * u, pintu, bergerak: u > 0 && u < 1 }
}
/** Letak x pintu (tengahnya) di sisi peron saat kereta berhenti. */
export const PINTU_KERETA: readonly number[] = (() => {
  const L = (KERETA.x1 - KERETA.x0 - KERETA.sela * (KERETA.gerbong - 1)) / KERETA.gerbong, h: number[] = []
  for (let g = 0; g < KERETA.gerbong; g++) { const a = KERETA.x0 + g * (L + KERETA.sela); h.push(a + L * 0.31, a + L * 0.69) }
  return h
})()

/** Kolam: sumbu panjang searah x, menyempit di jembatan. */
export const KOLAM = { x: 0, z: -35.9, rx: 12.4, rz: 4.3, jembatan: 3.2 } as const
const setengahKolam = (x: number) => { const u = (x - KOLAM.x) / KOLAM.rx, k = Math.max(0, 1 - u * u); return KOLAM.rz * Math.sqrt(k) * (1 - 0.3 * Math.exp(-(((x - KOLAM.jembatan) / 2.8) ** 2)) - 0.12 * u) }
/** Garis tepi air, berlawanan jarum jam dilihat dari atas, tertutup (titik terakhir = pertama). `lebih` melebarkan keluar. */
export function tepiKolam(n = 72, lebih = 0): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((i % n) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = KOLAM.x + KOLAM.rx * c, h = Math.abs(s) < 1e-6 ? 0 : setengahKolam(x)
    const goyang = 0.35 * Math.sin(x * 0.55 + (s > 0 ? 0 : 1.7)) * Math.abs(s)
    return [x + c * lebih, KOLAM.z + Math.sign(s) * h + goyang + s * lebih] as const
  })
}
const TEPI = tepiKolam(48)

function mulusi(p: readonly P[], tertutup = false, bagi = 5): P[] {
  const h: P[] = [], n = p.length, di = (i: number) => (tertutup ? p[(i + n) % n]! : p[Math.max(0, Math.min(n - 1, i))]!)
  for (let i = 0; i < (tertutup ? n : n - 1); i++) for (let k = 0; k < bagi; k++) {
    const [a, b, c, d] = [di(i - 1), di(i), di(i + 1), di(i + 2)], t = k / bagi, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)
    h.push([f(0), f(1)])
  }
  h.push(tertutup ? h[0]! : p[n - 1]!)
  return h
}
/** Sumbu putaran tepi kolam; dipakai juga oleh orang yang berjalan. */
export const PUTARAN_KOLAM: readonly P[] = mulusi([[-15.2, -36], [-12.4, -40.4], [-5, -42.2], [3.2, -42.3], [10.5, -41.7], [14.6, -38.4], [14.4, -33.6], [9.6, -30.4], [3.2, -29.8], [-5, -29.9], [-12, -31.4]], true)
export interface Setapak { p: readonly P[]; lebar: number }
export const SETAPAK: readonly Setapak[] = [
  { p: PUTARAN_KOLAM, lebar: 1.8 },
  // jalan utama: dari pelataran stasiun ke belakang terminal
  { p: mulusi([[30, -43.6], [30.8, -38.5], [29.6, -33], [30.2, -27], [31, -22.5], [30.6, -18.2]]), lebar: 2.4 },
  { p: mulusi([[14.2, -39.6], [18.5, -42.2], [24.9, -44.8]]), lebar: 1.8 },
  { p: mulusi([[14.8, -36], [16.2, -34.6], [17.2, -34.2]]), lebar: 1.6 },
  { p: mulusi([[27, -33.4], [28.4, -33.2], [29.7, -33.2]]), lebar: 1.8 },
  { p: mulusi([[3.2, -29.8], [1.2, -26], [2.4, -21.6], [2, -18.2]]), lebar: 1.8 },
  { p: mulusi([[-15, -35], [-20.5, -30.8], [-25, -25.4], [-26, -18.2]]), lebar: 1.8 },
  // ke hotel, lewat perlintasan rel
  { p: mulusi([[-22.4, -29], [-27, -34], [-28.6, -40], [-28.7, -44], [-28.7, -50.3]]), lebar: 1.8 },
]
export const PERLINTASAN_X = -28.7
/** Jembatan kecil di pinggang kolam, dari jalan utara ke jalan selatan. */
export const JEMBATAN = { x: KOLAM.jembatan, z0: -41.5, z1: -30.5, lebar: 1.7, naik: 1 } as const

const keKotak = (b: Kotak, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))
function keRuas(p: readonly P[], x: number, z: number): number {
  let d = Infinity
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, ux = b[0] - a[0], uz = b[1] - a[1], l = ux * ux + uz * uz, k = l ? Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / l)) : 0, dx = x - a[0] - ux * k, dz = z - a[1] - uz * k
    d = Math.min(d, dx * dx + dz * dz)
  }
  return Math.sqrt(d)
}
export function diKolam(x: number, z: number): boolean {
  let dalam = false
  for (let i = 1; i < TEPI.length; i++) { const a = TEPI[i - 1]!, b = TEPI[i]!; if (a[1] > z !== b[1] > z && x < a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) dalam = !dalam }
  return dalam
}
const kotakDari = (p: readonly P[], m: number): Kotak => ({ x0: Math.min(...p.map((q) => q[0])) - m, x1: Math.max(...p.map((q) => q[0])) + m, z0: Math.min(...p.map((q) => q[1])) - m, z1: Math.max(...p.map((q) => q[1])) + m })
const BATAS_SETAPAK = SETAPAK.map((s) => kotakDari(s.p, s.lebar / 2)), BATAS_KOLAM = kotakDari(TEPI, 0.5)
/** Jarak ke benda terdekat di utara; `maks` = jarak yang sudah cukup jauh, supaya yang tidak perlu tidak dihitung. */
export function jarakUtara(x: number, z: number, maks = Infinity): number {
  let d = maks
  for (const b of TAPAK_UTARA) d = Math.min(d, keKotak(b, x, z))
  if (d <= 0) return 0
  if (keKotak(BATAS_KOLAM, x, z) < d) d = Math.min(d, diKolam(x, z) ? 0 : Math.max(0, keRuas(TEPI, x, z) - 0.5))
  SETAPAK.forEach((s, i) => { if (keKotak(BATAS_SETAPAK[i]!, x, z) < d) d = Math.min(d, Math.max(0, keRuas(s.p, x, z) - s.lebar / 2)) })
  return d
}

/** Pohon di utara (z < -14), berumpun: [x, z, jari-jari tajuk, jenis menurut JENIS di taman.ts]. Letaknya sama dengan denah.json (diuji). */
export const POHON_UTARA: readonly (readonly [x: number, z: number, r: number, jenis: number])[] = [
  // barat jalan layang
  [-52.92, -56.24, 1.83, 4], [-53.3, -52.7, 1.5, 0], [-53.11, -39.6, 1.52, 1], [-52.85, -32.3, 1.55, 0], [-52.85, -23.77, 1.56, 3], [-52.99, -15.91, 1.97, 1],
  // di antara hotel dan balai, di belakang peron
  [-18.6, -57.9, 1.7, 4], [-15.4, -58.3, 1.5, 4], [-16.6, -55.4, 1.4, 3], [-12.2, -57.6, 1.65, 4], [-9, -56.2, 1.55, 1],
  // timur balai
  [17.2, -57.6, 1.7, 4], [19.6, -55.4, 1.35, 3], [21.4, -58.3, 1.5, 4], [24.4, -57.4, 1.75, 1], [28, -58.4, 1.6, 4], [31.2, -57, 1.5, 3], [34.6, -58.2, 1.7, 0], [37.4, -55.8, 1.6, 2], [38.6, -58.4, 1.45, 4],
  // rumpun barat laut
  [-34.6, -40.6, 1.7, 1], [-32, -37.8, 1.75, 4], [-35.4, -36.2, 1.55, 4], [-33, -33.4, 1.8, 1], [-35.6, -29.6, 1.5, 3], [-31.2, -30.4, 1.4, 0],
  [-23.6, -40.2, 1.4, 3], [-20.6, -37.6, 1.75, 1], [-23.4, -35.8, 1.5, 0], [-18.6, -40.6, 1.3, 3],
  // halaman antara kolam dan terminal
  [-19.6, -24.4, 1.85, 1], [-16.4, -26.4, 1.5, 0], [-16.2, -22.6, 1.45, 3], [-32.6, -24.2, 1.65, 3], [-30.6, -21.6, 1.5, 0],
  [-5.6, -26, 1.75, 1], [-8.6, -24, 1.5, 3], [-4.6, -22.6, 1.4, 0], [9.6, -26.6, 1.6, 3], [12.6, -25, 1.8, 1], [11, -22.4, 1.45, 0], [21, -26.8, 1.7, 4], [23.8, -24.8, 1.55, 4], [21, -23.4, 1.5, 1],
  // timur, di sisi menara
  [35.8, -28.4, 1.75, 0], [38.2, -31.6, 1.6, 1], [35.2, -33.6, 1.5, 3], [38.4, -37.6, 1.7, 2], [35.4, -40, 1.45, 3], [36.4, -23, 1.6, 1],
  // sakura di ujung-ujung kolam
  [-16.6, -31.6, 1.5, 3], [15.9, -31, 1.4, 3],
]

/** Meja teras kafe (pusatnya); payungnya biru-putih. */
export const MEJA_KAFE = [[19, -32.6], [22, -31.9], [25, -32.7]] as const
/** Penghalang matahari dan langit: kotak bertinggi, untuk bayangan. Lihat utara-bayang.ts. */
export interface Peneduh extends Kotak { y0: number; y1: number }
export const PENEDUH: readonly Peneduh[] = [
  { ...HOTEL, y0: 0, y1: HOTEL.h }, { x0: BALAI.x0, x1: BALAI.x1, z0: BALAI.z0, z1: BALAI.z1, y0: 0, y1: 6.6 }, { x0: BALAI.x0 - 0.5, x1: BALAI.x1 + 0.5, z0: -58.2, z1: -52.2, y0: 6.4, y1: 7.6 },
  { ...PERON, y0: 0, y1: Y_PERON }, { x0: PERON.x0 + 0.6, x1: PERON.x1 - 0.4, z0: -53, z1: -49, y0: 4.6, y1: 5 },
  { ...TEROWONGAN, y0: 0, y1: TEROWONGAN.h }, { ...KAFE, y0: 0, y1: KAFE.h - 0.4 }, { x0: KAFE.x0 - 0.8, x1: KAFE.x1 + 0.8, z0: KAFE.z0 - 0.5, z1: KAFE.z1 + 1.5, y0: KAFE.h - 0.4, y1: KAFE.h },
  ...MEJA_KAFE.map(([x, z]) => ({ x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2, y0: 2.35, y1: 2.65 })), { x0: 27.9, x1: 31.3, z0: -50.1, z1: -46.7, y0: 0, y1: 0.5 }, { x0: 29.1, x1: 30.1, z0: -48.9, z1: -47.9, y0: 4.2, y1: 5.3 }, // payung, bak bundar, jam
  { x0: JEMBATAN.x - 0.85, x1: JEMBATAN.x + 0.85, z0: -39.4, z1: -32.6, y0: 0.6, y1: 1.1 }, { x0: -17, x1: -7.4, z0: -49.85, z1: -49.55, y0: 5.75, y1: 8.35 },
]

/** Lampu taman di sepanjang jalan setapak. */
export const LAMPU_UTARA: readonly (readonly [number, number])[] = [[-9.4, -43.2], [1.6, -43.6], [12.4, -42.8], [-16.3, -33.2], [12.6, -28.9], [-1, -28.4], [31.9, -40.6], [28.1, -29.4], [32.2, -24], [-27, -23], [-30, -36.6], [25.4, -52.6], [34, -44.2], [-35.8, -50.8]]
