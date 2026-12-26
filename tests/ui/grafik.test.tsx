import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import { lajuDatang } from '../../src/konten/asumsi'
import { orang } from '../../src/konten/format'
import { URUTAN } from '../../src/konten/naskah'
import { temuan } from '../../src/konten/temuan'
import { BAWAAN, buatPenumpang, keParameter } from '../../src/mesin/data'
import { KENDALI_AWAL } from '../../src/mesin/tipe'
import { pasangan } from '../../src/ui/grafik/Checkin'
import { terlambatDengan } from '../../src/ui/grafik/Gate'
import { BAKI_PER_ORANG, HITUNG, kapasitasJalur, type DataGrafik } from '../../src/ui/grafik/hitung'
import { Gambar } from '../../src/ui/grafik/PanelGrafik'

/** Grafik harus menceritakan angka yang sama dengan kartu: semuanya dicocokkan dengan docs/temuan.json. */
const { T0, T1, T2, T3, T4 } = temuan
const jumlah = (a: number[]) => a.reduce((x, y) => x + y, 0)
let d: DataGrafik
beforeAll(() => { d = Object.fromEntries(URUTAN.map((p) => [p, HITUNG[p]()])) as unknown as DataGrafik }, 90_000)

describe('data grafik', () => {
  it('kedatangan: semua penumpang, dua puncak, dan rata-rata yang sama', () => {
    const blok = d.datang.perPesawat[0]!.map((_, b) => jumlah(d.datang.perPesawat.map((p) => p[b]!)))
    expect(jumlah(blok)).toBeCloseTo(temuan.T5.nilai.total, 6)
    expect(blok.filter((v, b) => b > 0 && v > blok[b - 1]! && v >= (blok[b + 1] ?? 0))).toHaveLength(T0.nilai.jumlahPuncak)
    expect(Math.abs(jumlah(blok.slice(0, 11)) / 5.5 - T0.nilai.rata)).toBeLessThan(1)
    // Puncak tiap pagi tidak selalu di setengah jam yang sama, jadi puncak rata-ratanya sedikit lebih rendah
    expect(Math.max(...blok) * 2).toBeLessThanOrEqual(T0.nilai.puncak.rata + 1)
    expect(Math.max(...blok) * 2).toBeGreaterThan(T0.nilai.puncak.rata * 0.95)
  })
  it('check-in: orang yang sama, dan yang datang beruntun lebih seragam di satu antrean', () => {
    const o = d.checkin.orang
    const rata = (k: 'banyak' | 'satu') => jumlah(o.map((p) => p[k])) / o.length
    expect(rata('banyak')).toBeCloseTo(temuan._info.hariContoh.awal.ciRata, 1)
    expect(Math.abs(rata('satu') - rata('banyak'))).toBeLessThan(2)
    expect(d.checkin.beda.satu).toBeLessThan(d.checkin.beda.banyak / 3)
    expect(o.every((p) => p.banyak >= 0 && p.satu >= 0 && p.loketBanyak >= 1 && p.loketSatu <= 8)).toBe(true)
    const [a, b] = pasangan(o)
    expect(b - a).toBe(1)
    expect(o[a]!.banyak).toBeGreaterThan(o[b]!.banyak)
  })
  it('jadwal: jam petugas sama, dan antreannya cocok dengan tunggu rata-rata (hukum Little)', () => {
    const n = jumlah(d.jadwal.butuh)
    expect(n).toBeGreaterThan(0)
    expect(Math.max(...d.jadwal.butuh)).toBeGreaterThan(KENDALI_AWAL.loket)
    for (const [sisi, tunggu] of [[d.jadwal.rata, T2.nilai.tungguRataJadwalRata.rata], [d.jadwal.gelombang, T2.nilai.tungguRataIkutGelombang.rata]] as const) {
      expect(jumlah(sisi.loket) / 2).toBe(T2.nilai.jamPetugas)
      const berkoper = BAWAAN.porsiKoper * temuan.T5.nilai.total
      expect(Math.abs((jumlah(sisi.antre.map((a) => a.orang)) * 5) / berkoper / tunggu - 1)).toBeLessThan(0.05)
    }
  })
  it('keamanan: tempat baki yang tersempit di semua keadaan, dan aliran tidak melebihinya', () => {
    const b = KENDALI_AWAL.baki
    for (const [k, lewat] of [[kapasitasJalur(b, 1), T3.nilai.dasar.rata], [kapasitasJalur(b, 2), T3.nilai.tambahXray.rata], [kapasitasJalur(b + 1, 1), T3.nilai.tambah1TempatBaki.rata]] as const) {
      expect(Math.min(k.siap, k.xray, k.ambil, k.badan)).toBe(k.siap)
      expect(lewat).toBeLessThanOrEqual(k.siap)
    }
    const orang = Array.from({ length: 10 }, (_, i) => buatPenumpang(keParameter(KENDALI_AWAL, i + 1))).flat()
    expect(jumlah(orang.map((o) => o.jumlahBaki)) / orang.length).toBeCloseTo(BAKI_PER_ORANG, 1)
  })
  it('koper: sama dengan temuan T2 dan T4', () => {
    const { awal, ban, jadwal } = d.koper
    // Koper yang diterima saja; yang ditolak menunggu lebih lama, jadi rata-ratanya sedikit di bawah tunggu semua orang
    expect(awal.antre + awal.loket + awal.ban + awal.periksa).toBeCloseTo(T4.nilai.perjalananAwal.rata, 1)
    expect(awal.antre).toBeLessThan(T1.nilai.tungguRataBanyak.rata)
    expect(awal.ban + awal.periksa).toBeCloseTo(T4.nilai.sampaiKeKereta.rata, 0)
    expect(ban.ban + ban.periksa).toBeCloseTo(T4.nilai.sampaiKeKeretaBan2xCepat.rata, 1)
    expect(ban.antre).toBe(awal.antre)
    expect(Math.abs(jadwal.antre + jadwal.loket + jadwal.ban + jadwal.periksa - T4.nilai.perjalananIkutGelombang.rata)).toBeLessThan(0.1)
  })
  it('gate: tempat baki sendirian menolong lebih sedikit daripada sesudah jadwal', () => {
    const t = (...p: ('jadwal' | 'baki' | 'satu')[]) => terlambatDengan(p, d.gate)
    expect(t() - t('baki')).toBeLessThan(t('jadwal') - t('jadwal', 'baki'))
    expect(t('baki', 'jadwal')).toBe(t('jadwal', 'baki'))
    expect([t('satu', 'jadwal'), t('satu', 'baki')]).toEqual([d.gate.satuJadwal, d.gate.satuBaki])
  })
})

describe('tampilan grafik', () => {
  it('kedatangan memakai satuan dan angka yang sama dengan tur: orang per jam', () => {
    const { puncak, rata } = lajuDatang(temuan)
    const h = renderToStaticMarkup(<Gambar pos="datang" data={d.datang} />)
    expect(h).toContain(`<strong>${orang(puncak)} orang per jam</strong>, padahal rata-ratanya ${orang(rata)}.`)
    const blok = d.datang.perPesawat[0]!.map((_, b) => 2 * jumlah(d.datang.perPesawat.map((p) => p[b]!)))
    expect(orang(Math.max(...blok))).toBe(orang(puncak))
    expect(orang(jumlah(blok) / 12)).toBe(orang(rata))
  })
  it('terbuka pada pilihan yang sedang dipilih di kartu', () => {
    const buka = (pos: (typeof URUTAN)[number], pilih: string) => renderToStaticMarkup(<Gambar {...({ pos, data: d[pos], pilih } as Parameters<typeof Gambar>[0])} />)
    const ditekan = (h: string) => [...h.matchAll(/aria-pressed="true"[^>]*>(.*?)<\/button>/g)].map((m) => m[1]!.replace(/<svg.*?<\/svg>|<[^>]+>|^\d/g, '').replace(/^\d/, ''))
    expect(ditekan(buka('checkin', 'satu'))).toEqual(['Satu antrean'])
    expect(ditekan(buka('jadwal', 'gelombang'))).toEqual(['Mengikuti keramaian'])
    expect(ditekan(buka('keamanan', 'baki'))).toEqual(['Tambah tempat baki'])
    expect(ditekan(buka('koper', 'jadwal'))).toEqual(['Loket mengikuti keramaian'])
    expect(ditekan(buka('gate', 'jadwal'))).toEqual(['Jadwal petugas'])
    expect(ditekan(buka('gate', 'awal'))).toEqual([])
  })
  it.each(URUTAN)('%s punya tabel angka tanpa isi rusak', (pos) => {
    const h = renderToStaticMarkup(<Gambar {...({ pos, data: d[pos] } as Parameters<typeof Gambar>[0])} />)
    expect(h).toContain('Lihat angkanya')
    expect(h).not.toMatch(/NaN|undefined|\bsalah\b/)
  })
})
