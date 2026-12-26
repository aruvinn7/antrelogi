import { describe, expect, it } from 'vitest'
import { larutLod } from '../../src/adegan/bagian/orang'
import { TUNGGU_HALTE } from '../../src/adegan/bagian/jalan'
import { denah, TAPAK } from '../../src/adegan/denah'
import { isiOrangTiba, KOLONG, PINTU_BUS, PUTARAN, X_DATANG } from '../../src/adegan/gerak-tiba'
import { garisAntre, buatPosisi, isiPosisi } from '../../src/adegan/posisi'
import { BAK } from '../../src/adegan/prosedural/taman'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'

/** Orang hanya boleh muncul dan menghilang (larut < 1) di tempat yang tertutup. */
describe('ganti LOD orang', () => {
  /** Sama dengan pembuangan piksel di sisipkan(). */
  const digambar = (derau: number, u: number) => (u >= 0 ? derau < u : derau >= 1 + u)
  it('tiap piksel terisi tepat satu tingkat sepanjang peralihan', () => {
    for (let maju = 0; maju < 1; maju += 0.05) for (let derau = 0.0037; derau < 1; derau += 0.01) {
      expect(Number(digambar(derau, larutLod(1, 1, maju))) + Number(digambar(derau, larutLod(2, 1, maju))), `maju ${maju} derau ${derau}`).toBe(1)
    }
    expect(larutLod(1, 1, 1)).toBe(1)
  })
})

const toko = denah.benda('toko'), dek = denah.benda('dek-turun')
const tempat: Record<string, (x: number, z: number) => boolean> = {
  'pintu mobil di dek turun': (x, z) => x < -TAPAK.x && z > dek.z0 && z < dek.z1,
  'balik dinding barat toko': (x, z) => x > 12.2 && x < toko.x0 && z < toko.z1 - 1.6 - 0.5,
  garbarata: (x) => x > TAPAK.x - 0.05,
}
describe.each([['awal', KENDALI_AWAL], ['perbaikan', KENDALI_PERBAIKAN], ['140%', { ...KENDALI_AWAL, penumpangPersen: 140 }]] as const)('penumpang tidak larut di tempat terbuka: %s', (nama, kendali) => {
  it('sepagi penuh', () => {
    const r = buatRekaman(kendali, 16), o = buatPosisi(), salah = new Map<number, string>(), ekor = garisAntre(r).map((g) => g.titik[0]!), w = r.waktu
    let ujung = 0
    for (let t = 1800; t < 21600; t += 0.5) {
      isiPosisi(r, t, o)
      for (let k = 0; k < o.jumlah; k++) {
        if (o.larut[k]! >= 0.95) continue
        const x = o.x[k]!, z = o.z[k]!, i = o.orang[k]!
        if (Object.values(tempat).some((f) => f(x, z))) continue
        // Garis antre yang penuh: orang di luar garis tidak digambar (contoh: 140%), dan yang di ujungnya setengah tampak
        if ((w.baki[i]! < 0 || t < w.baki[i]!) && ekor.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3)) { ujung++; continue }
        salah.set(i, `orang ${i} t ${t} (${x.toFixed(1)}, ${z.toFixed(1)}) ${o.larut[k]!.toFixed(2)}`)
      }
    }
    console.log(nama, 'di ujung garis penuh', ujung)
    expect([...salah.values()].slice(0, 8)).toEqual([]); expect(salah.size).toBe(0)
  }, 90_000)
  it('tidak berdiri di jalur gate, dan hampir tidak ada yang bertumpuk', () => {
    const r = buatRekaman(kendali, 16), o = buatPosisi(), pasangan = new Set<string>(), jalur = ['gate1', 'gate2'].map((g) => denah.jalan(g).titikSudut[2]![1])
    let berdiri = ''
    for (let t = 1800; t < 21600; t += 2) {
      isiPosisi(r, t, o)
      for (let a = 0; a < o.jumlah; a++) {
        const x = o.x[a]!, z = o.z[a]!
        if (x > 33.4 && x < 36 && o.cepat[a] === 0 && o.langkah[a] === 0 && jalur.some((q) => Math.abs(q - z) < 0.75)) berdiri ||= `orang ${o.orang[a]} t ${t} (${x.toFixed(1)}, ${z.toFixed(1)})`
        for (let b = a + 1; b < o.jumlah; b++) { const dx = x - o.x[b]!; if (dx < 0.3 && dx > -0.3 && Math.hypot(dx, z - o.z[b]!) < 0.3 && o.larut[a]! > 0.5 && o.larut[b]! > 0.5) pasangan.add(`${o.orang[a]}-${o.orang[b]} t ${t} (${x.toFixed(1)}, ${z.toFixed(1)})`.replace(/ t .*/, '')) }
      }
    }
    expect(berdiri).toBe('')
    // Sepagi, dari 1.224 orang; sisanya papasan sebentar di trotoar, toko, dan lorong. Pada 140% ratusan yang ditolak menyeberangi arus masuk
    expect(pasangan.size, [...pasangan].join(' ')).toBeLessThan(nama === '140%' ? 8 : 6)
  }, 90_000)
})

describe('penumpang yang tiba', () => {
  it('muncul di pintu kedatangan dan menghilang di dalam bus atau di kolong jalan layang', () => {
    const o = buatPosisi(), layang = denah.benda('jalan-layang'), bus = TUNGGU_HALTE.find((q) => q.jenis === 4)!, tuju = { bus: 0, kolong: 0 }
    expect(PINTU_BUS.x).toEqual([bus.x + 0.1, bus.x + 4]); expect(PINTU_BUS.zKulit).toBeCloseTo(bus.z - 1.225, 1); expect(PINTU_BUS.z).toBeLessThan(bus.z + 0.5)
    expect(KOLONG.x).toBeGreaterThan(layang.x0 + 2)
    const lalu = new Set<number>()
    for (let t = 5000; t < 5000 + 2 * PUTARAN; t += 0.1) {
      const n = isiOrangTiba(t, o, 0)
      for (let k = 0; k < n; k++) {
        if (o.larut[k]! >= 0.95) { lalu.delete(o.orang[k]!); continue }
        const x = o.x[k]!, z = o.z[k]!, datang = z < -13.45 && Math.abs(x - X_DATANG) < 0.8, bis = z > PINTU_BUS.zKulit && PINTU_BUS.x.some((q) => Math.abs(q - x) < 0.5), kolong = x < layang.x1 - 4 && x > layang.x0 + 2
        expect(datang || bis || kolong, `t ${t} (${x}, ${z}) ${o.larut[k]}`).toBe(true)
        if (!datang && !lalu.has(o.orang[k]!)) { lalu.add(o.orang[k]!); tuju[bis ? 'bus' : 'kolong']++ }
      }
    }
    console.log(tuju)
    expect(tuju.bus).toBeGreaterThan(20); expect(tuju.kolong).toBeGreaterThan(10)
  })
  it('tidak menembus bak bunga, peneduh, atau rambu di pelataran', () => {
    const o = buatPosisi(), kotak = [...BAK, { x0: -35.4, x1: -31.9, z0: 16.9, z1: 18.2 }, ...[-31.2, -21.4].map((x) => ({ x0: x - 0.05, x1: x + 0.05, z0: 18.85, z1: 18.95 }))]
    for (let t = 5000; t < 5000 + PUTARAN; t += 0.2) { const n = isiOrangTiba(t, o, 0); for (let k = 0; k < n; k++) for (const b of kotak) expect(Math.hypot(Math.max(b.x0 - o.x[k]!, 0, o.x[k]! - b.x1), Math.max(b.z0 - o.z[k]!, 0, o.z[k]! - b.z1)), `t ${t} ${o.x[k]} ${o.z[k]}`).toBeGreaterThan(0.24) }
  })
})
