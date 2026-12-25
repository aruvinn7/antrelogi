import { existsSync, readFileSync } from 'node:fs'
import { DataUtils } from 'three'
import { describe, expect, it } from 'vitest'
import { baris, buatCampuran, LAMA_KLIP } from '../../src/adegan/bagian/orangCampur'
import { BINGKAI, DURASI, KLIP_BANYAK, teksturGerakPengganti, TULANG } from '../../src/adegan/bagian/orangPose'
import { KLIP } from '../../src/adegan/posisi'
import { bacaTubuh, ukurTembus } from './tembus-baju'

/** Mutu gerak tubuh, diukur dari tekstur yang benar-benar dipakai adegan (public/model/orang-gerak.bin). */
const LAMA = process.env.GERAK_LAMA // berkas lama 12 tulang untuk dibandingkan; hanya untuk mengukur
const berkas = LAMA && existsSync(LAMA) ? LAMA : 'public/model/orang-gerak.bin', tulang = LAMA ? 12 : TULANG
const mentah = readFileSync(berkas), data = Float32Array.from(new Uint16Array(mentah.buffer, mentah.byteOffset, mentah.byteLength / 2), (x) => DataUtils.fromHalfFloat(x))
const keterangan = JSON.parse(readFileSync('public/model/orang-gerak.json', 'utf8')) as { lebar: number; tinggi: number; klip: { nama: string; durasi: number }[]; jarakDudukTurun: number }
type T3 = [number, number, number]
type Campur = readonly (readonly [baris: number, bobot: number])[]
/** Matriks 3x4 sebuah tulang, dicampur seperti di shader. */
const matriks = (c: Campur, b: number): number[] => {
  const m = new Array<number>(12).fill(0)
  for (const [y, w] of c) { const k = Math.floor(y / BINGKAI) * BINGKAI, f = y - k, f0 = Math.floor(f), u = f - f0; for (const [f1, w1] of [[f0, 1 - u], [(f0 + 1) % BINGKAI, u]] as const) for (let i = 0; i < 12; i++) m[i]! += w * w1 * data[((k + f1) * tulang * 3 + b * 3) * 4 + i]! }
  return m
}
const kali = (m: number[], [x, y, z]: T3): T3 => [0, 4, 8].map((r) => m[r]! * x + m[r + 1]! * y + m[r + 2]! * z + m[r + 3]!) as T3
const halus = (x: number) => x * x * (3 - 2 * x)
const KAKI = LAMA ? [9, 10] : [12, 13]
const SOL: readonly number[] = [-0.0975, -0.05, 0, 0.05, 0.1, 0.1675]
/** Geseran terbesar titik sol selama menyentuh lantai, dan titik sol terendah. `saat(u)` = campuran dan letak akar pada u 0..1. */
function ukurKaki(saat: (u: number) => { c: Campur; x: number }, skala = 1, kuat = 1, n = 640) {
  let selip = 0, rendah = Infinity
  KAKI.forEach((b, s) => {
    const mulai: (T3 | null)[] = SOL.map(() => null)
    for (let q = 0; q <= n; q++) {
      const { c, x } = saat(q / n), m = matriks(c, b), titik = SOL.map((px) => kali(m, [px, 0, s ? -0.087 : 0.087]).map((v) => v * skala) as T3)
      const dasar = Math.min(...titik.map((p) => p[1]))
      rendah = Math.min(rendah, dasar)
      titik.forEach((p, i) => {
        p[0] += x
        if (p[1] > 0.003 * kuat || p[1] > dasar + 0.002) mulai[i] = null
        else if (!mulai[i]) mulai[i] = p
        else selip = Math.max(selip, Math.hypot(p[0] - mulai[i]![0], p[2] - mulai[i]![2]))
      })
    }
  })
  return { selip, rendah }
}
const satu = (klip: number, fase: number): Campur => [[baris(klip, fase), 1]]
const LANGKAH: readonly (readonly [string, (u: number) => { c: Campur; x: number }])[] = [
  ['jalan', (u) => ({ c: satu(KLIP.jalan, (u * 2) % 1), x: 2.8 * u })],
  ['jalan-koper', (u) => ({ c: satu(KLIP.jalanKoper, (u * 2) % 1), x: 2.8 * u })],
  ['maju', (u) => ({ c: satu(KLIP.maju, u), x: 0.8 * u })],
  ...(LAMA ? [] : [['duduk-turun', (u: number) => ({ c: satu(KLIP.dudukTurun, u), x: -0.42 * halus(u) })]] as const),
]

describe('kaki', () => {
  it.each(LANGKAH)('%s: yang menapak tidak bergeser dan tidak masuk lantai', (nama, saat) => {
    const { selip, rendah } = ukurKaki(saat)
    if (process.env.UKUR) console.log(nama, `selip ${(selip * 100).toFixed(2)} cm, sol terendah ${(rendah * 100).toFixed(2)} cm`)
    expect(selip).toBeLessThan(0.02); expect(rendah).toBeGreaterThan(-0.006)
  })
  it('selalu ada kaki yang menapak saat berjalan dan maju: tidak pernah melayang seperti berlari', () => {
    for (const k of [KLIP.jalan, KLIP.jalanKoper, KLIP.maju]) for (let q = 0; q < 200; q++) {
      const rendah = Math.min(...KAKI.flatMap((b, s) => SOL.map((x) => kali(matriks(satu(k, q / 200), b), [x, 0, s ? -0.087 : 0.087])[1])))
      expect(Math.abs(rendah), `klip ${k} fase ${q / 200}`).toBeLessThan(0.007)
    }
  })
  it('klip berdiri memakai tapak yang sama, jadi peralihannya tidak menggeser kaki', () => {
    const acuan = KAKI.map((b) => kali(matriks(satu(KLIP.berdiri, 0), b), [0, 0, 0]))
    for (const k of [KLIP.berdiri, KLIP.ponsel, KLIP.pindahTumpu, KLIP.toleh, KLIP.baki, KLIP.gerbang, KLIP.ambil, KLIP.ketik]) for (let f = 0; f < BINGKAI; f++) KAKI.forEach((b, s) => kali(matriks(satu(k, f / BINGKAI), b), [0, 0, 0]).forEach((v, i) => expect(Math.abs(v - acuan[s]![i]!), `klip ${k}`).toBeLessThan(0.002)))
  })
  it('langkah kecil dan tubuh kecil atau besar: tetap di bawah 2 cm', () => {
    for (const skala of [0.92, 1, 1.07]) for (const kuat of [0.3, 0.6, 1]) {
      const campuran = buatCampuran(1)
      const { selip } = ukurKaki((u) => { const h = campuran.hitung(0, KLIP.jalan, (u * 2) % 1, kuat, skala, 0.016, true); return { c: [[h.a, 1 - h.wb - h.wc], [h.b, h.wb], [h.c, h.wc]], x: 2.8 * kuat * u } }, skala, kuat)
      if (process.env.UKUR) console.log(`skala ${skala} langkah ${kuat} selip ${(selip * 100).toFixed(2)} cm`)
      expect(selip, `skala ${skala} langkah ${kuat}`).toBeLessThan(0.02)
    }
  })
})

const INDUK_SENDI = [[7, 9], [8, 10]] as const, SIKU = [[3, 5], [4, 6]] as const
/** Sudut tekuk ruas bawah terhadap ruas atas pada bidang maju-mundur ruas atas. */
const tekuk = (c: Campur, a: number, b: number) => { const p = matriks(c, a), q = matriks(c, b), d = (i: number, j: number) => p[i]! * q[j]! + p[4 + i]! * q[4 + j]! + p[8 + i]! * q[8 + j]!; return Math.atan2(d(1, 0), d(0, 0)) }
describe('sendi dan kehalusan', () => {
  it('lutut hanya menekuk ke belakang, siku ke depan', () => {
    for (let k = 0; k < KLIP_BANYAK; k++) for (let f = 0; f < BINGKAI; f++) {
      const c = [[k * BINGKAI + f, 1]] as const
      for (const [a, b] of INDUK_SENDI) { const s = tekuk(c, a, b); expect(s, `lutut klip ${k} bingkai ${f}`).toBeLessThan(0.02); expect(s).toBeGreaterThan(-2.2) }
      if (k !== KLIP.gerbang) for (const [a, b] of SIKU) { const s = tekuk(c, a, b); expect(s, `siku klip ${k} bingkai ${f}`).toBeGreaterThan(-0.05); expect(s).toBeLessThan(2.3) }
    }
  })
  it('tidak ada loncatan antarbingkai, termasuk dari akhir ke awal', () => {
    // tangan, kepala, lutut, ujung kaki
    const TITIK: readonly (readonly [number, T3])[] = [[5, [0.05, 0.8, 0.227]], [6, [0.05, 0.8, -0.227]], [2, [0, 1.7, 0]], [7, [0, 0.5, 0.09]], [8, [0, 0.5, -0.09]], [KAKI[0]!, [0.16, 0, 0.087]], [KAKI[1]!, [0.16, 0, -0.087]]]
    for (let k = 0; k < KLIP_BANYAK; k++) for (const [b, p] of TITIK) {
      const l = Array.from({ length: BINGKAI }, (_, f) => kali(matriks([[k * BINGKAI + f, 1]], b), p)), akhir = k === KLIP.dudukTurun ? BINGKAI - 2 : BINGKAI
      for (let f = k === KLIP.dudukTurun ? 1 : 0; f < akhir; f++) {
        const [x, y, z] = [l[(f + BINGKAI - 1) % BINGKAI]!, l[f]!, l[(f + 1) % BINGKAI]!]
        // jarak satu bingkai, dan perubahan kecepatannya
        expect(Math.hypot(...y.map((v, i) => z[i]! - v)), `klip ${k} tulang ${b} bingkai ${f}`).toBeLessThan(0.16)
        expect(Math.hypot(...y.map((v, i) => z[i]! - 2 * v + x[i]!)), `klip ${k} tulang ${b} bingkai ${f}`).toBeLessThan(0.06)
      }
    }
  })
  it('duduk-turun mulai dari berdiri dan berakhir tepat pada duduk', () => {
    for (let b = 0; b < tulang; b++) {
      const dekat = (a: Campur, c: Campur) => matriks(a, b).forEach((v, i) => expect(Math.abs(v - matriks(c, b)[i]!), `tulang ${b}`).toBeLessThan(0.06))
      dekat(satu(KLIP.dudukTurun, 0), satu(KLIP.berdiri, 0)); dekat(satu(KLIP.dudukTurun, 1), satu(KLIP.duduk, 0))
    }
  })
})

describe('tekstur', () => {
  it('berkas, keterangannya, dan pengganti berukuran sama', () => {
    const t = teksturGerakPengganti().image as { width: number; height: number; data: Uint16Array }
    expect([t.width, t.height]).toEqual([54, 512]); expect(t.data.byteLength).toBe(mentah.byteLength)
    expect([keterangan.lebar, keterangan.tinggi]).toEqual([54, 512]); expect(keterangan.klip.map((k) => k.durasi)).toEqual(DURASI)
    expect(KLIP_BANYAK).toBe(Object.keys(KLIP).length)
    for (const v of t.data) expect(Number.isFinite(DataUtils.fromHalfFloat(v))).toBe(true)
  })
})

describe('baju dan bawaan', () => {
  it.each(['orang-pendek', 'orang-panjang', 'orang-hijab', 'orang-topi', 'petugas'])('%s: celana tidak menembus baju, semua LOD dan klip', (nama) => {
    for (const lod of [0, 1, 2, 3]) {
      const tubuh = bacaTubuh(`public/model/${nama}.glb`, lod)
      expect(tubuh.celana.length).toBeGreaterThan(50); expect(tubuh.baju.length).toBeGreaterThan(5)
      for (let k = 0; k < KLIP_BANYAK; k++) {
        // Paha terangkat: di garis lipatan pangkuan celana boleh menyembul beberapa milimeter
        const batas = k === KLIP.angkat || k === KLIP.dudukTurun ? 0.018 : k === KLIP.duduk || k === KLIP.xray || k === KLIP.dudukPonsel ? 0.011 : 0.005
        for (let f = 0; f < BINGKAI; f += 4) { const r = ukurTembus(tubuh, (b) => matriks([[k * BINGKAI + f, 1]], b)); expect(r.dalam, `LOD${lod} klip ${k} bingkai ${f} di ${r.letak.join()}`).toBeLessThan(batas) }
      }
    }
  }, 60_000)
  it('tangan tetap di gagang koper: berdiri, maju, berjalan, dan di tengah peralihannya; lengannya tidak berayun', () => {
    const GENGGAM: T3 = [0.045, 0.81, -0.227], PEGANGAN: T3 = [0.06, 0.985, 0], jauh = (c: Campur) => { const a = kali(matriks(c, 15), GENGGAM), b = kali(matriks(c, 16), PEGANGAN); return Math.hypot(...a.map((v, i) => v - b[i]!)) }
    for (const k of [KLIP.jalanKoper, KLIP.berdiri, KLIP.maju, KLIP.ponsel, KLIP.pindahTumpu, KLIP.toleh]) for (let f = 0; f < BINGKAI; f++) {
      expect(jauh([[k * BINGKAI + f, 1]]), `klip ${k} bingkai ${f}`).toBeLessThan(0.02)
      expect(jauh([[k * BINGKAI + f, 0.4], [KLIP.jalanKoper * BINGKAI + f, 0.6]])).toBeLessThan(0.02)
    }
    const x = Array.from({ length: BINGKAI }, (_, f) => kali(matriks([[KLIP.jalanKoper * BINGKAI + f, 1]], 15), GENGGAM)[0])
    expect(Math.max(...x) - Math.min(...x)).toBeLessThan(0.03)
  })
  it('ransel di punggung saat berdiri, di lantai saat duduk', () => {
    const alas = (k: number) => kali(matriks([[k * BINGKAI, 1]], 17), [-0.215, 0.98, 0])
    expect(alas(KLIP.berdiri)[1]).toBeGreaterThan(0.9)
    for (const k of [KLIP.duduk, KLIP.dudukPonsel]) { expect(Math.abs(alas(k)[1])).toBeLessThan(0.005); expect(alas(k)[0]).toBeGreaterThan(0.2) }
  })
})

describe('campuran klip', () => {
  /** Titik tangan, kepala, dan kaki dari hasil campuran. */
  const titik = (h: ReturnType<ReturnType<typeof buatCampuran>['hitung']>) => { const c: Campur = [[h.a, 1 - h.wb - h.wc], [h.b, h.wb], [h.c, h.wc]]; return ([[5, [0.05, 0.8, 0.227]], [6, [0.05, 0.8, -0.227]], [2, [0, 1.7, 0]], [KAKI[0]!, [0, 0, 0.09]], [KAKI[1]!, [0, 0, -0.09]], [11, [0, 0.5, 0]]] as [number, T3][]).map(([b, p]) => kali(matriks(c, b), p)) }
  it('langkah 0 atau 1 yang mendadak, ganti klip beruntun, dan duduk: tidak ada loncatan, dan selesai dalam 0,35 detik', () => {
    const g = buatCampuran(1), dt = 1 / 60
    // [detik, klip, langkah]
    const URUT = [[1, KLIP.ponsel, 0], [1, KLIP.jalan, 1], [0.5, KLIP.berdiri, 0], [0.1, KLIP.toleh, 0], [1, KLIP.pindahTumpu, 0], [1, KLIP.maju, 1], [0.7, KLIP.jalanKoper, 1], [1, KLIP.jalan, 1], [1, KLIP.baki, 0], [1, KLIP.jalan, 0.4], [1, KLIP.berdiri, 0]] as const
    let t = 0, lalu: T3[] | null = null, terjauh = 0
    for (const [lama, klip, langkah] of URUT) for (let q = 0; q < lama / dt; q++) {
      t += dt
      const kini = titik(g.hitung(0, klip, (t / DURASI[klip]!) % 1, langkah, 1, dt, lalu === null))
      if (lalu) kini.forEach((p, i) => { terjauh = Math.max(terjauh, Math.hypot(...p.map((v, j) => v - lalu![i]![j]!))) })
      lalu = kini
    }
    if (process.env.UKUR) console.log('gerak terjauh per 1/60 dtk', terjauh.toFixed(3))
    expect(terjauh).toBeLessThan(0.11); expect(LAMA_KLIP).toBeGreaterThanOrEqual(0.25); expect(LAMA_KLIP).toBeLessThanOrEqual(0.35)
    expect(g.berpindah()).toBe(true); g.hitung(0, KLIP.berdiri, 0, 0, 1, dt, false); expect(g.berpindah()).toBe(false)
  })
})
