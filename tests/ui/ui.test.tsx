import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { adeganGagal, aturMode3d, aturSakelar, bukaPos, bukaSimulator, gunakanKeadaan, keadaanAwal, kondisiAdegan, naskah, ubahKendali, urungkan } from '../../src/keadaan'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Hasil, type Kendali, type KlienMesin } from '../../src/mesin/tipe'
import { buatRekaman } from '../../src/mesin/rekaman'
import { URUTAN } from '../../src/konten/naskah'
import { adaPembuat } from '../../src/konten/identitas'
import { denah } from '../../src/adegan/denah'
import { koperTertinggal } from '../../src/adegan/tertinggal'
import { seriAntrean } from '../../src/ui/antrean'
import { DaftarIstilah } from '../../src/ui/Dialog'
import { isiDenah, kelompokWarna } from '../../src/ui/denahData'
import { GrafikAntre } from '../../src/ui/GrafikAntre'
import { KartuPembuka, Temuan } from '../../src/ui/KartuTur'
import { Metodologi } from '../../src/ui/Metodologi'
import { TabelHasil } from '../../src/ui/PanelSimulator'
import { hitungUlang, sambungkanMesin } from '../../src/ui/pengendaliMesin'
import { bacaTautan, tulisKendali } from '../../src/ui/tautan'

const reset = () => gunakanKeadaan.setState(keadaanAwal, true)
afterEach(reset)

/** TIRUAN untuk uji saja; angkanya karangan dan tidak pernah masuk ke aplikasi. */
const hasilTiruan = (terlambat: number): Hasil => ({ jumlahVariasi: 40, penumpang: 100, tungguCheckin: 10, tungguCheckinP95: 20, disalipPersen: 0, tungguKeamanan: 3, terlambat, koperTertinggal: 0, masihMengantre: 0, jamPetugas: 36, grafik: [{ menit: 0, checkin: 1, keamanan: 2 }, { menit: 30, checkin: 8, keamanan: 4 }] })

describe('tautan', () => {
  it('memulihkan seluruh isian', () => {
    const k: Kendali = { penumpangPersen: 130, antrean: 'satu', loket: 8, jadwal: 'gelombang', jalur: 4, baki: 1 }
    expect(bacaTautan(tulisKendali(k))).toEqual({ halaman: 'simulator', kendali: k })
    expect(bacaTautan('#koper')).toEqual({ halaman: 'tur', pos: 'koper' })
    expect(bacaTautan('#metodologi/rumus')).toEqual({ halaman: 'metodologi', bagian: 'rumus' })
  })
  it('1.000 masukan rusak tidak pernah menimbulkan galat atau nilai di luar batas', () => {
    let s = 7
    const acak = (n: number) => (s = (s * 16807) % 2147483647) % n
    const utuh = tulisKendali(KENDALI_AWAL)
    for (let i = 0; i < 1000; i++) {
      const t = bacaTautan([...utuh].map((c) => (acak(12) ? c : String.fromCharCode(33 + acak(90)))).join(''))
      if (t.halaman === 'simulator' && t.kendali) {
        const k = t.kendali
        expect(k.penumpangPersen >= 70 && k.penumpangPersen <= 140 && k.penumpangPersen % 10 === 0 && k.loket >= 4 && k.loket <= 8 && k.jalur >= 1 && k.jalur <= 4 && k.baki >= 1 && k.baki <= 4).toBe(true)
      }
    }
    expect(bacaTautan('#simulator?loket=5').halaman).toBe('rusak')
    expect(bacaTautan('#%E0%A4%A').halaman).toBe('rusak')
  })
})

describe('keadaan', () => {
  it('urungkan mengembalikan kendali sebelumnya', () => {
    ubahKendali({ loket: 7 })
    ubahKendali({ loket: 7 })
    ubahKendali({ baki: 3 })
    urungkan()
    expect(gunakanKeadaan.getState().kendali).toEqual({ ...KENDALI_AWAL, loket: 7 })
    urungkan()
    expect(gunakanKeadaan.getState()).toMatchObject({ kendali: KENDALI_AWAL, riwayat: [], sisi: 'awal' })
  })
  it('pos mengatur lantai dan membuka momennya; hanya koper yang diulang saat kondisinya diganti', () => {
    bukaPos('keamanan')
    expect(gunakanKeadaan.getState().lantai).toBe('l2')
    expect(gunakanKeadaan.getState().bukti).toBe('keamanan')
    gunakanKeadaan.setState({ bukti: null })
    aturSakelar('keamanan', 'baki')
    expect(gunakanKeadaan.getState()).toMatchObject({ sakelar: { keamanan: 'baki' }, bukti: null })
    aturSakelar('koper', 'ban')
    expect(gunakanKeadaan.getState().bukti).toBe('koper')
  })
  it('sakelar menentukan kondisi adegan, termasuk percobaan X-ray', () => {
    bukaPos('keamanan')
    gunakanKeadaan.setState({ sakelar: { keamanan: 'xray' } })
    expect(kondisiAdegan(gunakanKeadaan.getState())).toMatchObject({ kendali: { jadwal: 'gelombang', baki: 2 }, coba: { xray: 2 } })
    bukaSimulator(KENDALI_PERBAIKAN)
    expect(kondisiAdegan(gunakanKeadaan.getState()).kendali).toEqual(KENDALI_PERBAIKAN)
  })
})

describe('adegan 3D gagal', () => {
  it('konteks hilang: kembali memuat tanpa pesan; hilang lagi (webgl) atau gagal memuat: denah 2D', () => {
    const s = gunakanKeadaan.getState
    aturMode3d('siap')
    adeganGagal('hilang')
    expect(s()).toMatchObject({ mode3d: 'memuat', pesan: null })
    for (const alasan of ['webgl', 'muat'] as const) {
      reset()
      adeganGagal(alasan)
      expect(s().mode3d).toBe('gagal')
      expect(s().pesan).toMatch(/Denah 2D/)
    }
  })
})

describe('pengendali mesin', () => {
  const klien = (hasil: KlienMesin['hasil']): KlienMesin => ({ hasil, rekaman: () => new Promise(() => undefined), tutup: () => undefined })
  it('menghitung kedua sisi, membuang yang usang, dan menahan hasil lama saat gagal', async () => {
    let rusak = false
    const lepas = sambungkanMesin(() => klien(async (k) => { if (rusak) throw new Error('rusak'); return hasilTiruan(k.loket) }))
    const s = gunakanKeadaan.getState
    bukaSimulator()
    ubahKendali({ loket: 7 })
    ubahKendali({ loket: 8 })
    await vi.waitFor(() => expect(s().hasil?.terlambat).toBe(8))
    expect(s().hasilAwal?.terlambat).toBe(6)
    rusak = true
    ubahKendali({ loket: 5 })
    await vi.waitFor(() => expect(s().statusHasil).toBe('gagal'))
    expect(s().hasil?.terlambat).toBe(8)
    rusak = false
    hitungUlang()
    await vi.waitFor(() => expect(s().hasil?.terlambat).toBe(5))
    lepas()
  })
})

describe('denah 2D dari rekaman mesin asli', () => {
  const r = buatRekaman(KENDALI_AWAL, 16)
  it('jumlah orang di antrean sama dengan hitungan langsung', () => {
    for (const t of [3600, 5400, 7200, 14400]) {
      const isi = isiDenah(r, t)
      let n = 0
      for (let i = 0; i < r.jumlah; i++) if ((r.waktu['antre-checkin'][i]! <= t && t < r.waktu.checkin[i]!) || (r.waktu['antre-keamanan'][i]! <= t && t < r.waktu.baki[i]!)) n++
      expect(isi.l2.filter((p) => p.w >= 0).length + (isi.antreCheckin?.lebih ?? 0) + (isi.antreKeamanan?.lebih ?? 0)).toBe(n)
      for (const p of [...isi.l2, ...isi.koper]) expect(Math.abs(p.x) <= 36 && Math.abs(p.z) <= 14, `${t} ${p.x} ${p.z}`).toBe(true)
    }
  })
  it('yang tertinggal di akhir sama dengan rekaman, dan semuanya digambar di zonanya', () => {
    const isi = isiDenah(r, 1e9)
    const di = (id: string, t: { x: number; z: number }[]) => { const b = denah.benda(id); return t.filter((p) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1).length }
    expect(isi.terlambat).toBe(r.terlambat.reduce((a, b) => a + b, 0))
    expect(di('zona-terlambat', isi.l2)).toBe(isi.terlambat)
    expect(isi.koperTertinggal).toBe(koperTertinggal(r).length)
    expect(di('zona-koper-tertinggal', isi.koper)).toBe(isi.koperTertinggal)
  })
  it('grafik antrean sepanjang pagi sama dengan hitungan langsung', () => {
    const s = seriAntrean(r)
    for (const m of [60, 90, 120, 240]) {
      const n = (a: 'antre-checkin' | 'antre-keamanan', b: 'checkin' | 'baki') => Array.from({ length: r.jumlah }, (_, i) => i).filter((i) => r.waktu[a][i]! >= 0 && r.waktu[a][i]! <= m * 60 && m * 60 < r.waktu[b][i]!).length
      expect([s.checkin[m], s.keamanan[m]]).toEqual([n('antre-checkin', 'checkin'), n('antre-keamanan', 'baki')])
    }
  })
  it('koral hanya mulai 20 menit', () => expect([0, 600, 1199, 1200].map(kelompokWarna)).toEqual([0, 2, 3, 4]))
})

describe('tampilan', () => {
  const html = renderToStaticMarkup
  it('layar pertama memuat catatan tepat setelah angka', () => {
    const h = html(<KartuPembuka />)
    expect(h.indexOf(naskah.pembuka.catatan)).toBeGreaterThan(h.indexOf(naskah.pembuka.satuan))
    expect(h).toContain('Mulai tur')
  })
  it('tebakan yang berbeda dibalas tanpa kata salah', () => {
    const h = html(<Temuan pos="keamanan" n={naskah.pos.keamanan} tebakan={0} />)
    expect(h).toContain('Tebakanmu: Mesin X-ray. Hasil simulasi: Tempat menyiapkan baki.')
    expect(h).not.toMatch(/\bsalah\b/i)
    expect(html(<Temuan pos="keamanan" n={naskah.pos.keamanan} tebakan={1} />)).toContain('Tebakanmu tepat.')
  })
  it('kartu berurutan: angka, konsep, tombol grafik, contoh', () => {
    for (const pos of URUTAN) {
      const h = html(<Temuan pos={pos} n={naskah.pos[pos]} tebakan="lewati" />)
      const letak = [naskah.pos[pos].satuan, naskah.pos[pos].konsep.nama, 'Lihat grafiknya', 'Penjelasan lengkap', 'Contoh lain'].map((t) => h.indexOf(t))
      expect(letak.every((l, i) => l >= 0 && (!i || l > letak[i - 1]!)), `${pos} ${letak}`).toBe(true)
    }
  })
  it('hasil: kosong, sebelum dan sesudah, gagal', () => {
    const dasar = { usang: false, menghitung: false, gagal: false, sisi: 'awal' as const }
    expect(html(<TabelHasil {...dasar} awal={null} baru={null} berubah={false} />)).toContain('belum ada data')
    expect(html(<TabelHasil {...dasar} awal={hasilTiruan(28)} baru={hasilTiruan(4)} berubah />)).toContain('24 penumpang lebih sedikit')
    expect(html(<TabelHasil {...dasar} gagal awal={hasilTiruan(28)} baru={null} berubah />)).toContain('Hasil terakhir masih ditampilkan')
  })
  it('grafik punya ringkasan teks', () => expect(html(<GrafikAntre awal={hasilTiruan(1)} baru={hasilTiruan(2)} />)).toContain('Awal: paling banyak 12 orang, pukul 04.30'))
  it('metodologi dan istilah utuh', () => {
    const h = html(<Metodologi />)
    expect(h).not.toMatch(/NaN|\{\{|undefined/)
    // Bagian pembuat hanya ada setelah identitas.ts diisi pemilik
    expect(h.includes('Tentang pembuat')).toBe(adaPembuat)
    expect(h).toContain('Seberapa peka hasilnya')
    expect(html(<DaftarIstilah awal="zzz" />)).toContain('Tidak ada istilah itu.')
  })
})
