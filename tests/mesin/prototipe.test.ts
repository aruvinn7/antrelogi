/** Tiap angka dan tiap waktu per orang harus sama persis (tanpa toleransi) dengan prototipe tervalidasi, seed 1-40. */
import { expect, test, vi } from 'vitest'
import { BAWAAN, buatPenumpang, JARAK_ANTREAN_TUNGGAL, keParameter, type Parameter } from '../../src/mesin/data'
import { nilaiPagi } from '../../src/mesin/nilai'
import { jalankan } from '../../src/mesin/simulasi'
import { KENDALI_AWAL, KENDALI_PERBAIKAN } from '../../src/mesin/tipe'
import { GELOMBANG, per30, SEED_UJI } from './bantu'

vi.setConfig({ testTimeout: 60_000 })

const alamat = new URL('../../docs/percobaan/mesin/mesin.mjs', import.meta.url).href
const lama = await import(/* @vite-ignore */ alamat)

const kasus: Record<string, Partial<Parameter>> = {
  awal: {},
  'satu, semua loket 5 detik': { antre: 'satu', gantiOrang: 5 },
  acak: { antre: 'acak' },
  'satu, jarak denah': { antre: 'satu', jarakLoket: JARAK_ANTREAN_TUNGGAL },
  'ketiganya, jarak denah': { antre: 'satu', jarakLoket: JARAK_ANTREAN_TUNGGAL, meja: GELOMBANG, baki: 3 },
  gelombang: { meja: GELOMBANG },
  paket: { meja: GELOMBANG, baki: 3 },
  prioritas: { meja: GELOMBANG, prioritas: true },
  xray: { meja: GELOMBANG, xray: 2 },
  ban: { lajuBan: 1 },
  'satu jalur satu baki': { jalur: 1, baki: 1 },
  'empat loket ramai': { kursi: 180 * 1.4, meja: per30([3, 8, 5, 2, 3, 3]), jalur: 4, baki: 4 },
}

test.each(Object.entries(kasus))('%s', (_, ubah) => {
  for (const seed of SEED_UJI) {
    const p = { ...BAWAAN, ...ubah, seed }
    const pagi = jalankan(p, buatPenumpang(p))
    const n = nilaiPagi(p, pagi)
    const orang = lama.penumpang({ ...lama.BAWAAN, ...ubah, seed })
    const h = lama.jalankan({ ...ubah, seed, orang })
    expect([n.penumpang, n.tungguCheckin, n.tungguCheckinP95, n.tungguCheckinMaks, n.disalipPersen, n.tungguKeamanan, n.tungguKeamananP95, n.terlambat, n.koperTertinggal, n.koperKeKereta, n.antreCheckinMaks, n.antreKeamananMaks]).toEqual(
      [h.n, h.ciRata, h.ciP95, h.ciMaks, h.salip, h.kRata, h.kP95, h.telat, h.bagTelat, h.bagKeKereta, h.puncakCI, h.puncakK],
    )
    expect([pagi.akhir, pagi.luasAntreCheckin]).toEqual([h.akhir, h.luasCI])
    const beda = pagi.perjalanan.filter((o, i) => {
      const a = orang[i]
      const sama = (x: number, y: number | undefined) => Object.is(x, y ?? NaN)
      return !(
        sama(o.sifat.tiba, a.tiba) && sama(o.antreCheckin, a.antreCI) && sama(o.mulaiCheckin, a.mulaiCI) && sama(o.antreKeamanan, a.antreK) && sama(o.mulaiBaki, a.mulaiK) &&
        sama(o.selesaiAmbil, a.selesaiK) && sama(o.gerbang, a.gerbang) && sama(o.tibaKereta, a.tibaKereta) && sama(o.keretaBerangkat, a.kereta)
      )
    })
    expect(beda).toHaveLength(0)
  }
})

test('Kendali 100% menghasilkan parameter yang sama dengan rancangan prototipe', () => {
  expect(keParameter(KENDALI_AWAL, 1)).toEqual(BAWAAN)
  expect(keParameter({ ...KENDALI_AWAL, antrean: 'satu' }, 1)).toEqual({ ...BAWAAN, ...kasus['satu, jarak denah'] })
  expect(keParameter(KENDALI_AWAL, 1, { xray: 2, ban: 2 })).toEqual({ ...BAWAAN, xray: 2, lajuBan: 1 })
  expect(keParameter(KENDALI_PERBAIKAN, 7)).toEqual({ ...BAWAAN, ...kasus.paket, seed: 7 })
})
