import { expect, test } from 'vitest'
import { BAWAAN } from '../../src/mesin/data'
import { hitungHasil } from '../../src/mesin/nilai'
import { DETIK_PER_ORANG } from '../../src/mesin/tetapan'
import { KENDALI_AWAL, type Kendali } from '../../src/mesin/tipe'
import { jamPetugasKendali, kebutuhanLoket, loketTiapBlok } from '../../src/mesin/turunan'

test('jam petugas dan loket tiap blok sama dengan Hasil', () => {
  for (const ubah of [{}, { jadwal: 'gelombang', loket: 5 }, { jadwal: 'sendiri', loketJam: [1, 2, 3, 4, 5, 6] }] as Partial<Kendali>[]) {
    const k = { ...KENDALI_AWAL, ...ubah }, h = hitungHasil(k, 1)
    expect(jamPetugasKendali(k)).toBe(h.jamPetugas)
    expect(loketTiapBlok(k)).toEqual(h.pos.checkin.loket)
  }
  expect(() => jamPetugasKendali({ ...KENDALI_AWAL, jadwal: 'sendiri', loketJam: [6] })).toThrow(RangeError)
})

test('kebutuhan loket: cukup, tidak berlebih, dan tetapannya sama dengan masukan mesin', () => {
  expect(DETIK_PER_ORANG).toBe(BAWAAN.checkin.rata + BAWAAN.gantiOrang)
  expect(kebutuhanLoket(0)).toBe(0)
  expect(kebutuhanLoket(1)).toBe(1)
  for (let n = 10; n <= 300; n += 10) {
    const loket = kebutuhanLoket(n), per = 3600 / DETIK_PER_ORANG
    expect(loket * per).toBeGreaterThanOrEqual(n)
    expect((loket - 1) * per).toBeLessThan(n)
  }
})
