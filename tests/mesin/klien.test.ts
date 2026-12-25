import { expect, test, vi } from 'vitest'
import { buatKlienMesin, PermintaanUsang } from '../../src/mesin/klien'
import { hitungHasil } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Jawaban } from '../../src/mesin/tipe'

vi.setConfig({ testTimeout: 60_000 })

/** Menjalankan pekerja.ts yang asli di utas uji; pesan disalin seperti pada Worker sungguhan. */
async function siapkan() {
  vi.resetModules()
  const jawaban: Jawaban[] = []
  const worker = { onmessage: null, onerror: null, terminate: vi.fn(), postMessage: (m: unknown) => queueMicrotask(() => lingkup.onmessage?.({ data: structuredClone(m) })) } as unknown as Worker
  const lingkup: { onmessage: ((e: { data: unknown }) => void) | null; postMessage: (m: Jawaban, o: StructuredSerializeOptions) => void } = {
    onmessage: null,
    postMessage: (m, o) => {
      jawaban.push(m)
      const data = structuredClone(m, o)
      queueMicrotask(() => worker.onmessage?.({ data } as MessageEvent))
    },
  }
  vi.stubGlobal('self', lingkup)
  await import('../../src/mesin/pekerja')
  const buat = vi.fn(() => worker)
  return { klien: buatKlienMesin(buat), buat, worker, jawaban }
}

test('pekerja.ts bisa diimpor di Node tanpa self', async () => {
  vi.resetModules()
  expect(typeof self).toBe('undefined')
  await import('../../src/mesin/pekerja')
})

test('hasil dan rekaman dari Worker sama dengan hitungan langsung; Worker dipakai ulang', async () => {
  const { klien, buat } = await siapkan()
  const [hasil, rekaman] = await Promise.all([klien.hasil(KENDALI_AWAL, 10), klien.rekaman(KENDALI_AWAL)])
  expect(hasil).toEqual(hitungHasil(KENDALI_AWAL, 10))
  expect(rekaman).toEqual(buatRekaman(KENDALI_AWAL, 16))
  expect(await klien.rekaman(KENDALI_AWAL, 3, { xray: 2 })).toEqual(buatRekaman(KENDALI_AWAL, 3, { xray: 2 }))
  await klien.hasil(KENDALI_PERBAIKAN, 1)
  expect(buat).toHaveBeenCalledTimes(1)
})

test('permintaan lama ditolak sebagai usang dan tidak diselesaikan Worker', async () => {
  const { klien, jawaban } = await siapkan()
  const lama = expect(klien.hasil(KENDALI_AWAL)).rejects.toBeInstanceOf(PermintaanUsang)
  await new Promise((lanjut) => setTimeout(lanjut, 20))
  const baru = await klien.hasil(KENDALI_PERBAIKAN, 8)
  await lama
  expect(baru).toEqual(hitungHasil(KENDALI_PERBAIKAN, 8))
  expect(jawaban).toHaveLength(1)
})

test('galat dari Worker sampai ke pemanggil dan klien tetap bisa dipakai', async () => {
  const { klien } = await siapkan()
  await expect(klien.hasil({ ...KENDALI_AWAL, loket: 99 })).rejects.toThrow('loket harus')
  expect((await klien.hasil(KENDALI_AWAL, 1)).penumpang).toBe(1224)
})

test('Worker rusak dibuat ulang; tutup menolak yang menunggu', async () => {
  const { klien, buat, worker } = await siapkan()
  const rusak = klien.hasil(KENDALI_AWAL)
  worker.onerror?.({ message: 'rusak' } as ErrorEvent)
  await expect(rusak).rejects.toThrow('rusak')
  const menunggu = klien.rekaman(KENDALI_AWAL)
  expect(buat).toHaveBeenCalledTimes(2)
  klien.tutup()
  await expect(menunggu).rejects.toBeInstanceOf(PermintaanUsang)
  expect(worker.terminate).toHaveBeenCalledTimes(2)
  await expect(klien.hasil(KENDALI_AWAL)).rejects.toBeInstanceOf(PermintaanUsang)
})
