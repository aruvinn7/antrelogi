import { denah, Y_LANTAI2, type Titik } from '../denah'
import { buatJalan } from '../denah'
import { halus, faseJalan, kuatLangkah, LAJU_PUTAR, PERCEPATAN, sisaSudut } from '../gerak-lintasan'
import { bulatkan } from '../gerak-tiba'
import { KLIP, klipDiam, SANTAI, SANTAI_DUDUK } from '../posisi'
import { PELATARAN } from '../prosedural/terrain'
import { SIKLUS, ZEBRA } from './maket-lintas'

/**
 * Orang di luar gedung: yang berjalan, menyeberang di zebra saat mobil berhenti, duduk di bangku, dan petugas apron. Tanpa three.js.
 * Perjalanannya disusun sekali menjadi tabel 10 contoh per detik yang berulang; sesudahnya posisi hanya fungsi murni waktu.
 */
type P = readonly [x: number, z: number]
export interface Bangku { x: number; z: number; /** menghadap -z (ke jalan) */ balik?: boolean }
export const LEBAR_BANGKU = 1.7
/** z = tepi belakang bangku; yang menghadap jalan bersandar di tepi selatan trotoar. */
export const BANGKU: readonly Bangku[] = [
  ...[0, 1, 2, 3, 4].map((k) => ({ x: -1.45 + k * 8.4, z: PELATARAN.depan.z1 - 1.35 })),
  ...[19.3, 15.5, -33.5, -24.5, -15.5].map((x) => ({ x, z: 35.1 })),
  ...[5.5, 13.5, -13, -23].map((x) => ({ x, z: 49.1, balik: true })),
]
/** Tempat duduk ke-k (0 atau 1) di bangku, titik berdiri di depannya, dan arah hadapnya. */
export function dudukan(b: Bangku, k: number) {
  const s = b.balik ? -1 : 1, x = b.x + 0.45 + k * 0.8
  return { x, z: b.z + s * 0.36, zBerdiri: b.z + s * 0.78, arah: (-s * Math.PI) / 2 }
}

export type Bawa = 'ransel' | 'koper' | null
export type Tubuh = 'orang-pendek' | 'orang-panjang' | 'orang-hijab' | 'orang-topi'
export interface OrangLuar { nama: string; tubuh: Tubuh; baju: string; bawa: Bawa; skala: number; /** muka tempatnya berdiri */ y: number; lama: number; tabel: Float32Array | null; tetap?: { x: number; z: number; arah: number; klip: number } }
export interface Keadaan { x: number; z: number; arah: number; klip: number; fase: number; langkah: number }

const HZ = 10, KOLOM = 6, LAMA_TURUN = 1.8, LAMA_BANGUN = 1.6, MUNDUR_DUDUK = 0.42
type Langkah = { ke: readonly P[]; laju?: number } | { diam: number; arah?: number; klip?: number } | { sampai: number; arah?: number; klip?: number } | { duduk: Bangku; kursi: number; sampai: number }

/** Menyusun satu perjalanan yang kembali ke tempat dan arah semula pada detik `lama`. */
class Perjalanan {
  readonly isi: number[] = []
  private x: number; private z: number; private arah: number; private fase = 0; private n = 0
  constructor(readonly lama: number, awal: P, arah: number) { this.x = awal[0]; this.z = awal[1]; this.arah = arah }
  get t() { return this.n / HZ }
  private catat(klip: number, langkah: number, fase = this.fase) { if (this.n <= this.lama * HZ) this.isi.push(this.x, this.z, this.arah, fase, langkah, klip); this.n++ }
  private putar(tuju: number) {
    const b = sisaSudut(tuju - this.arah), a0 = this.arah, n = Math.ceil((Math.abs(b) / LAJU_PUTAR) * HZ)
    if (Math.abs(b) < 0.05) { this.arah = tuju - sisaSudut(tuju - a0) + b; return }
    for (let i = 1; i <= n; i++) { this.arah = a0 + b * halus(i / n); this.fase += 0.7 / HZ; this.catat(KLIP.jalan, 0.3) }
  }
  private diam(sampai: number, klip: number) { while (this.t < sampai - 1e-6) this.catat(klip, 0, 0) }
  private jalan(titik: readonly P[], laju: number) {
    const g = buatJalan('luar', 'T', 1, 0, bulatkan([[this.x, this.z], ...titik], 0.9)), q: Titik = { x: 0, z: 0, arah: 0 }, L = g.panjang
    g.titik(0.01, q); this.putar(q.arah)
    let d = 0, v = 0
    while (L - d > 1e-3) {
      const sisa = L - d, w = Math.min(laju, v + PERCEPATAN / HZ, Math.sqrt(2 * PERCEPATAN * sisa)), maju = Math.min(sisa, Math.max(((v + w) / 2) / HZ, 0.004))
      this.fase += faseJalan(v, w, 1 / HZ); v = w; d += maju
      g.titik(d, q); this.x = q.x; this.z = q.z
      // arah diambil dari titik di depan dan di belakang supaya belokannya mulus
      const e = { x: 0, z: 0, arah: 0 }; g.titik(Math.min(L, d + 0.25), e); g.titik(Math.max(0, d - 0.25), q)
      this.arah += sisaSudut(Math.atan2(-(e.z - q.z), e.x - q.x) - this.arah)
      this.catat(KLIP.jalan, kuatLangkah(v))
    }
  }
  susun(isi: readonly Langkah[], laju: number): Float32Array {
    this.catat(KLIP.berdiri, 0, 0)
    for (const l of isi) {
      if ('ke' in l) this.jalan(l.ke, l.laju ?? laju)
      else if ('duduk' in l) {
        const k = dudukan(l.duduk, l.kursi)
        this.jalan([[k.x, k.zBerdiri]], laju); this.putar(k.arah)
        const s = Math.sign(k.z - k.zBerdiri), nT = LAMA_TURUN * HZ, nB = LAMA_BANGUN * HZ
        for (let i = 1; i <= nT; i++) { const f = i / nT; this.z = k.zBerdiri + s * MUNDUR_DUDUK * halus(f); this.catat(KLIP.dudukTurun, 0, f) }
        this.diam(l.sampai - LAMA_BANGUN, KLIP.dudukPonsel)
        for (let i = 1; i <= nB; i++) { const f = 1 - i / nB; this.z = k.zBerdiri + s * MUNDUR_DUDUK * halus(f); this.catat(KLIP.dudukTurun, 0, f) }
      } else { if (l.arah !== undefined) this.putar(l.arah); this.diam('diam' in l ? this.t + l.diam : l.sampai, l.klip ?? KLIP.berdiri) }
    }
    if (this.t > this.lama + 1 / HZ + 1e-6) throw new Error(`perjalanan luar terlalu panjang: ${this.t.toFixed(1)} > ${this.lama}`)
    this.diam(this.lama + 1 / HZ, KLIP.berdiri)
    return Float32Array.from(this.isi)
  }
}
/** Berjalan terus mengelilingi jalur tertutup dalam `lama` detik. */
function keliling(p: readonly P[], lama: number, mula: number): Float32Array {
  // mulai dari tengah sisi pertama, jadi semua sudutnya ikut dibulatkan
  const a = p[0]!, b = p[1]!, m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g = buatJalan('luar', 'T', 1, 0, bulatkan([m, ...p.slice(1), a, m], 0.9)), L = g.panjang, n = lama * HZ, isi = new Float32Array((n + 1) * KOLOM)
  const q: Titik = { x: 0, z: 0, arah: 0 }, e: Titik = { x: 0, z: 0, arah: 0 }, putaran = Math.round(L / 1.4)
  let arah = 0
  for (let i = 0; i <= n; i++) {
    const s = i / n + mula, d = (s % 1) * L
    g.titik((d + 0.25) % L, e); g.titik((d - 0.25 + L) % L, q); arah += sisaSudut(Math.atan2(-(e.z - q.z), e.x - q.x) - arah); g.titik(d, q)
    isi.set([q.x, q.z, arah, s * putaran, kuatLangkah(L / lama), KLIP.jalan], i * KOLOM)
  }
  return isi
}

const Z = ZEBRA.x, U = 36.3, B = 35.6, S = 47.85, TURUN = 10.9, NAIK = 11.6
/** U = lajur ke timur, B = lajur ke barat; menyeberang ke selatan di sisi barat zebra, ke utara di sisi timur. */
const S1 = Z - 0.6, S2 = Z - 1.15, N1 = Z + 0.7, N2 = Z + 1.2
const HADAP_S = -Math.PI / 2, HADAP_U = Math.PI / 2
const A = denah.benda('apron').x0, [PZ1, PZ2] = denah.pesawat.z as [number, number], HIDUNG = denah.pesawat.hidung

export function susun(mulaTaman = 0.21): OrangLuar[] {
  const h: OrangLuar[] = [], b = BANGKU
  const orang = (nama: string, tubuh: Tubuh, baju: string, bawa: Bawa, lama: number, tabel: Float32Array | null, tetap?: OrangLuar['tetap'], y = 0.05) => h.push({ nama, tubuh, baju, bawa, skala: 0.94 + ((h.length * 7) % 11) * 0.011, y, lama, tabel, ...(tetap && { tetap }) })
  const pergi = (lama: number, awal: P, arah: number, laju: number, isi: readonly Langkah[]) => new Perjalanan(lama, awal, arah).susun(isi, laju)

  // Pasangan: menyeberang ke bangku di seberang, menunggu, lalu kembali ke pelataran dan melihat-lihat bagasi
  for (const k of [0, 1]) orang(`pasangan-${k}`, k ? 'orang-hijab' : 'orang-pendek', k ? '#CFE8F8' : '#4F7FA8', k ? null : 'koper', 240, pergi(240, [k ? S2 : S1, U + k * 0.15], HADAP_S, k ? 1.27 : 1.3, [
    { diam: k ? 1.1 : 0.3 }, { ke: [[k ? S2 : S1, S - k * 0.1]] }, { duduk: b[10]!, kursi: k ? 0 : 1, sampai: k ? 153 : 149.5 }, { ke: [[k ? 5.4 : 6.5, S], [k ? N2 : N1, S - 0.05]] }, { sampai: 160.3 + k * 1.1, arah: HADAP_U },
    { ke: [[k ? N2 : N1, U], [NAIK, U], [NAIK, 16.3], [k ? 16.8 : 17.6, 16.3]], laju: 1.42 }, { sampai: k ? 206 : 207.4, arah: HADAP_U, klip: KLIP.toleh }, { ke: [[TURUN, 16.6], [TURUN, B], [k ? S2 : S1, B], [k ? S2 : S1, U + k * 0.15]], laju: 1.42 }, { sampai: 239, arah: HADAP_S },
  ]))
  // Pelancong beransel: dari bangku seberang ke pelataran, duduk di sana, lalu kembali
  orang('ransel', 'orang-panjang', '#FFFFFF', 'ransel', 240, pergi(240, [9.6, S], Math.PI, 1.3, [
    { sampai: 26 }, { ke: [[N1, S]] }, { sampai: 40.5, arah: HADAP_U }, { ke: [[N1, U], [NAIK, U], [NAIK, 19.4], [8.2, 19.4]] }, { duduk: b[1]!, kursi: 1, sampai: 168 },
    { ke: [[8.4, 19.3], [TURUN, 19.3], [TURUN, B], [S1, B], [S1, U]] }, { sampai: 200.6, arah: HADAP_S }, { ke: [[S1, S]] }, { diam: 1, klip: KLIP.toleh }, { ke: [[9.6, S]] }, { arah: 0, sampai: 236, klip: KLIP.ponsel }, { arah: Math.PI, sampai: 239 },
  ]))
  // Berjalan sebentar ke seberang, menelepon, lalu pulang
  orang('pejalan-seberang', 'orang-topi', '#D8E2E9', null, 120, pergi(120, [-2.2, 36.4], HADAP_S, 1.28, [
    { sampai: 39.4, klip: KLIP.pindahTumpu }, { ke: [[S1, 37.4], [S1, S], [-8.6, S]] }, { arah: HADAP_U, sampai: 69, klip: KLIP.ponsel }, { ke: [[N1, S]] }, { sampai: 82, arah: HADAP_U }, { ke: [[N1, U]] }, { ke: [[7.6, U]] }, { diam: 5, arah: HADAP_S, klip: KLIP.toleh }, { ke: [[7.6, B], [-0.9, B], [-2.2, 36.4]] }, { arah: HADAP_S, sampai: 119 },
  ]))
  // Mengitari taman lewat tempat parkir, zebra kecil, dan trotoar
  const taman: readonly P[] = [[NAIK, 33], [NAIK, 15.8], [-8.05, 15.8], [-8.05, 26.3], [-7.6, 28.5], [-7.6, 35.4], [1.2, 35.45], [4.2, U], [NAIK, U]]
  orang('taman-1', 'orang-pendek', '#6EC6F0', null, 60, keliling(taman, 60, mulaTaman)); orang('taman-2', 'orang-hijab', '#FAFCFE', null, 60, keliling(taman, 60, mulaTaman + 0.5))
  const muka: readonly P[] = [[20, 15.3], [36, 15.3], [36, 17.1], [20, 17.1]]
  orang('muka-1', 'orang-panjang', '#AEBDC6', 'koper', 30, keliling(muka, 30, 0.1))
  // Trotoar barat: duduk, berjalan ke ujung, melihat pesawat, kembali
  orang('barat', 'orang-topi', '#E0F1FB', null, 120, pergi(120, [-24, 36.2], 0, 1.15, [{ ke: [[-11.2, 36.2]] }, { diam: 9, arah: -0.5, klip: KLIP.ponsel }, { ke: [[-22, 36.2]] }, { duduk: b[8]!, kursi: 0, sampai: 110 }, { ke: [[-24, 36.2]] }, { arah: 0, sampai: 119 }]))

  const duduk = (k: number, kursi: number, tubuh: Tubuh, baju: string, bawa: Bawa = null) => { const d = dudukan(b[k]!, kursi); orang(`duduk-${k}-${kursi}`, tubuh, baju, bawa, 1, null, { x: d.x, z: d.z, arah: d.arah, klip: SANTAI_DUDUK }) }
  duduk(0, 0, 'orang-panjang', '#2B5D8A'); duduk(2, 0, 'orang-hijab', '#6EC6F0'); duduk(2, 1, 'orang-pendek', '#FFFFFF'); duduk(4, 1, 'orang-topi', '#CFE8F8')
  duduk(6, 0, 'orang-pendek', '#D8E2E9'); duduk(9, 0, 'orang-panjang', '#FFFFFF'); duduk(9, 1, 'orang-hijab', '#4F7FA8'); duduk(11, 0, 'orang-topi', '#FAFCFE'); duduk(13, 1, 'orang-pendek', '#AEBDC6')

  const diri = (nama: string, tubuh: Tubuh, baju: string, x: number, z: number, arah: number, klip: number = SANTAI, bawa: Bawa = null, y = 0.05) => orang(nama, tubuh, baju, bawa, 1, null, { x, z, arah, klip }, y)
  // Tempat parkir: memasukkan barang ke bagasi, ditunggui temannya
  diri('parkir-muat', 'orang-pendek', '#FFFFFF', -12.7, 25.15, HADAP_U, KLIP.baki); diri('parkir-tunggu', 'orang-hijab', '#8CC8ED', -13.7, 25.5, 0.6, SANTAI, 'koper')
  // Dek turun: berpamitan di tepi jalan layang
  const Y = Y_LANTAI2 + 0.12
  diri('antar-1', 'orang-topi', '#4F7FA8', -36.85, -3.9, HADAP_S, SANTAI, 'ransel', Y); diri('antar-2', 'orang-hijab', '#FFFFFF', -36.85, -3.1, HADAP_U, SANTAI, null, Y)

  // Apron: rompi kuning. Pemuat koper di kaki ban, pengisi bahan bakar, pemandu di ujung sayap, dan yang memeriksa
  const R = '#FFCB52', T: Tubuh = 'orang-topi', perut = HIDUNG + 8.6
  diri('muat-1', T, R, perut + 1.75, PZ1 + 11.2, 2.6, KLIP.baki); diri('muat-2', T, R, perut + 1.75, PZ2 + 11.2, 2.6, KLIP.baki)
  diri('bahan-bakar', T, R, A + 19.4, 28.9, Math.PI, KLIP.ketik); diri('kargo', T, R, 59.3, 45.2, Math.PI, KLIP.ketik); diri('pemandu', T, R, HIDUNG + 11.4, PZ1 + 19.6, HADAP_U, SANTAI)
  orang('periksa-peti', T, R, null, 40, keliling([[A + 9.55, 31.1], [A + 15.7, 31.1], [A + 15.7, 25.2], [A + 9.55, 25.2]], 30, 0.2)); h.at(-1)!.lama = 30
  orang('periksa-pesawat', T, R, null, 40, keliling([[HIDUNG + 2, -9.6], [HIDUNG + 9, -9.6], [HIDUNG + 9, -4.2], [HIDUNG + 2, -4.2]], 30, 0.6)); h.at(-1)!.lama = 30
  return h
}
let simpanan: OrangLuar[] | null = null
export const orangLuar = (): readonly OrangLuar[] => (simpanan ??= susun())
/** Semua perjalanan berulang bersama tiap ini. */
export const ULANG_ORANG = 6 * SIKLUS

/** Lama klip diam (orangPose.ts), supaya berkas ini tetap tanpa three.js. */
export function letakOrang(o: OrangLuar, i: number, t: number, keluar: Keadaan, durasi: readonly number[]): Keadaan {
  if (o.tetap) { keluar.x = o.tetap.x; keluar.z = o.tetap.z; keluar.arah = o.tetap.arah; keluar.klip = o.tetap.klip >= SANTAI ? klipDiam(9000 + i, t, o.tetap.klip) : o.tetap.klip; keluar.langkah = 0; keluar.fase = (t / durasi[keluar.klip]! + i * 0.37) % 1; return keluar }
  const T = o.tabel!, s = (((t % o.lama) + o.lama) % o.lama) * HZ, k = Math.min(Math.floor(s), T.length / KOLOM - 2), u = s - k, a = k * KOLOM, c = a + KOLOM, di = (j: number) => T[a + j]! + (T[c + j]! - T[a + j]!) * u
  keluar.x = di(0); keluar.z = di(1); keluar.arah = di(2); keluar.klip = T[c + 5]!; keluar.langkah = di(4)
  if (keluar.klip === KLIP.jalan) keluar.fase = (T[a + 5] === KLIP.jalan ? di(3) : T[c + 3]!) % 1
  else if (keluar.klip === KLIP.dudukTurun) keluar.fase = T[a + 5] === KLIP.dudukTurun ? di(3) : T[c + 3]!
  else { if (keluar.klip === KLIP.dudukPonsel) keluar.klip = klipDiam(9000 + i, t, SANTAI_DUDUK); keluar.fase = (t / durasi[keluar.klip]! + i * 0.37) % 1; keluar.langkah = 0 }
  return keluar
}
