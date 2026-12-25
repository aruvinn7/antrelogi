import { expect, test, vi } from 'vitest'
import temuan from '../../docs/temuan.json'
import { JARAK_ANTREAN_TUNGGAL } from '../../src/mesin/data'
import { pagiUji, rentang } from './bantu'

vi.setConfig({ testTimeout: 60_000 })

test('T1: satu antrean vs banyak antrean sama dengan temuan.json', () => {
  const n = temuan.T1.nilai
  const banyak = pagiUji({})
  const satu = pagiUji({ antre: 'satu', jarakLoket: JARAK_ANTREAN_TUNGGAL })
  expect(rentang(banyak, 'tungguCheckin', 1)).toEqual(n.tungguRataBanyak)
  expect(rentang(satu, 'tungguCheckin', 1)).toEqual(n.tungguRataSatu)
  expect(rentang(banyak, 'tungguCheckinP95', 1)).toEqual(n.p95Banyak)
  expect(rentang(satu, 'tungguCheckinP95', 1)).toEqual(n.p95Satu)
  expect(rentang(banyak, 'tungguCheckinMaks', 1)).toEqual(n.palingLamaBanyak)
  expect(rentang(satu, 'tungguCheckinMaks', 1)).toEqual(n.palingLamaSatu)
  expect(rentang(banyak, 'disalipPersen', 0)).toEqual(n.persenDisalipBanyak)
  expect(rentang(satu, 'disalipPersen', 0)).toEqual(n.persenDisalipSatu)
  expect(rentang(pagiUji({ antre: 'acak' }), 'tungguCheckin', 1)).toEqual(n.tungguRataAsalPilih)
  expect(rentang(pagiUji({ antre: 'satu', gantiOrang: 15 }), 'tungguCheckin', 1)).toEqual(n.tungguRataSatuBilaJarak15Detik)
  expect(satu.filter((x, i) => x.tungguCheckin > banyak[i].tungguCheckin)).toHaveLength(temuan.T1.arahSama)
})
