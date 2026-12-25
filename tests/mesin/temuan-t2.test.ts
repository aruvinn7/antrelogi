import { expect, test, vi } from 'vitest'
import temuan from '../../docs/temuan.json'
import { jamPetugas, loketPerBlok } from '../../src/mesin/jadwal'
import { GELOMBANG, pagiUji, RATA, rentang } from './bantu'

vi.setConfig({ testTimeout: 60_000 })

test('T2: jadwal rata vs gelombang sama dengan temuan.json', () => {
  const n = temuan.T2.nilai
  const meja = loketPerBlok({ loket: 6, jadwal: 'gelombang' })
  expect(meja).toEqual(GELOMBANG)
  expect(meja.filter((_, i) => i % 2 === 0)).toEqual(temuan._info.jadwalIkutGelombang)
  expect(jamPetugas(meja)).toBe(n.jamPetugas)
  const awal = pagiUji({})
  const gelombang = pagiUji({ meja })
  expect(rentang(awal, 'tungguCheckin', 1)).toEqual(n.tungguRataJadwalRata)
  expect(rentang(gelombang, 'tungguCheckin', 1)).toEqual(n.tungguRataIkutGelombang)
  expect(rentang(awal, 'tungguCheckinP95', 1)).toEqual(n.p95JadwalRata)
  expect(rentang(gelombang, 'tungguCheckinP95', 1)).toEqual(n.p95IkutGelombang)
  expect(rentang(pagiUji({ meja: RATA(7) }), 'tungguCheckin', 1)).toEqual(n.tungguRataTambah1MejaSepanjangPagi)
  expect(rentang(awal, 'tungguKeamanan', 1)).toEqual(n.antreKeamananSebelum)
  expect(rentang(gelombang, 'tungguKeamanan', 1)).toEqual(n.antreKeamananSesudah)
  expect(gelombang.filter((x, i) => x.tungguCheckin < awal[i].tungguCheckin)).toHaveLength(temuan.T2.arahSama)
})
