import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buatAntreanJadwal, type PekerjaJadwal } from '../../src/adegan/mulai-posisi'
import type { Rekaman } from '../../src/mesin/tipe'
import type { JadwalKemas } from '../../src/adegan/posisi'

class Tiruan implements PekerjaJadwal {
  onmessage: PekerjaJadwal['onmessage'] = null
  onerror: PekerjaJadwal['onerror'] = null
  mati = false
  pesan: { id: number; rekaman: Rekaman }[] = []
  postMessage(p: unknown) { this.pesan.push(p as { id: number; rekaman: Rekaman }) }
  terminate() { this.mati = true }
  jawab(ke = this.pesan.length - 1) { this.onmessage!.call(this as unknown as Worker, { data: { id: this.pesan[ke]!.id, jadwal: {} as JadwalKemas } } as MessageEvent) }
  rusak() { this.onerror!.call(this as unknown as Worker, { preventDefault() {}, message: 'uji' } as unknown as ErrorEvent) }
}
const rek = (n: number) => ({ n }) as unknown as Rekaman
const siapkan = (ada = true) => {
  const semua: Tiruan[] = [], terima: Rekaman[] = []
  const a = buatAntreanJadwal(() => { if (!ada) return null; const t = new Tiruan(); semua.push(t); return t }, (r) => { terima.push(r) }, 1000)
  return { a, semua, terima, selesai: async (p: Promise<void>) => { let ya = false; void p.then(() => { ya = true }); await vi.advanceTimersByTimeAsync(0); return ya } }
}

describe('antrean jadwal orang', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'error').mockImplementation(() => {}) })
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

  it('seretan panjang: hanya yang pertama dan yang terakhir dihitung', async () => {
    const { a, semua, terima, selesai } = siapkan(), r = Array.from({ length: 40 }, (_, i) => rek(i)), janji = r.map((x) => a.minta(x))
    expect(semua[0]!.pesan.map((p) => p.rekaman)).toEqual([r[0]])
    // yang tergeser dilepas tanpa dianggap siap
    expect(await selesai(janji[20]!)).toBe(true); expect(a.siap(r[20]!)).toBe(false); expect(await selesai(janji[39]!)).toBe(false)
    semua[0]!.jawab(); semua[0]!.jawab()
    expect(semua[0]!.pesan.map((p) => p.rekaman)).toEqual([r[0], r[39]])
    expect(terima).toEqual([r[0], r[39]]); expect(a.siap(r[39]!)).toBe(true); expect(await selesai(janji[39]!)).toBe(true)
  })
  it('meminta hal yang sama berkali-kali tidak menambah pekerjaan, dan kembali ke yang sedang dihitung membuang yang menunggu', () => {
    const { a, semua } = siapkan(), x = rek(1), y = rek(2)
    a.minta(x); a.minta(x); a.minta(y); expect(a.minta(y)).toBe(a.minta(y)); a.minta(x)
    semua[0]!.jawab()
    expect(semua[0]!.pesan).toHaveLength(1)
    a.minta(y); expect(semua[0]!.pesan.at(-1)!.rekaman).toBe(y)
  })
  it('Worker macet dihentikan dan diganti; permintaan terbaru tetap selesai', async () => {
    const { a, semua, terima } = siapkan(), x = rek(1), y = rek(2)
    a.minta(x); a.minta(y)
    await vi.advanceTimersByTimeAsync(1001)
    expect(semua[0]!.mati).toBe(true); expect(semua).toHaveLength(2); expect(semua[1]!.pesan[0]!.rekaman).toBe(y)
    semua[0]!.jawab() // jawaban telat dari yang sudah dihentikan
    expect(terima).toEqual([])
    semua[1]!.jawab(); expect(terima).toEqual([y])
    await vi.advanceTimersByTimeAsync(5000); expect(semua[1]!.mati).toBe(false)
  })
  it('gagal dua kali: rekaman itu diserahkan ke utas utama, dan yang berikutnya mencoba Worker lagi', async () => {
    const { a, semua, terima, selesai } = siapkan(), x = rek(1), y = rek(2), p = a.minta(x)
    semua[0]!.rusak(); expect(semua[1]!.pesan[0]!.rekaman).toBe(x)
    await vi.advanceTimersByTimeAsync(1500); expect(a.siap(x)).toBe(false)
    await vi.advanceTimersByTimeAsync(600)
    expect(a.siap(x)).toBe(true); expect(terima).toEqual([]); expect(await selesai(p)).toBe(true)
    a.minta(y); expect(semua).toHaveLength(3); semua[2]!.jawab(); expect(terima).toEqual([y])
  })
  it('tanpa Worker langsung dianggap siap', async () => {
    const { a, selesai } = siapkan(false), x = rek(1)
    expect(await selesai(a.minta(x))).toBe(true); expect(a.siap(x)).toBe(true)
  })
})
