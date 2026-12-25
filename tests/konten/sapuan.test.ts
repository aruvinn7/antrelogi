import { expect, it } from 'vitest'
import { hitungHasil } from '../../src/mesin/nilai'
import { KENDALI_AWAL } from '../../src/mesin/tipe'
import { kendaliAcak, periksaKalimat } from './periksa-kalimat'

/** Versi pendek sapuan audit 6 (680 kendali, 40 pagi). */
it('60 rancangan acak: tidak ada kalimat papan yang bertentangan dengan angkanya', () => {
  const awal = hitungHasil(KENDALI_AWAL, 20)
  const salah = kendaliAcak(6, 60).flatMap((k) => periksaKalimat(awal, hitungHasil(k, 20), k).map((s) => `${s}: ${JSON.stringify(k)}`))
  expect(salah).toEqual([])
}, 60_000)
