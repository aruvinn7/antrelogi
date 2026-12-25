import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { angkaMenit, hampirSamaMenit, jam, menit, selisihMenit, selisihOrang } from '../../src/konten/format'
import { buatTeksGrafik } from '../../src/konten/grafik'
import { cariIstilah, glosarium, saringIstilah } from '../../src/konten/glosarium'
import { tabelAsumsi } from '../../src/konten/asumsi'
import { ALUR, arahTetap, buatMetodologi, skenarioPeka } from '../../src/konten/metodologi'
import { buatNaskah, istilahDalam, polos, URUTAN, type PosTur } from '../../src/konten/naskah'
import { BATAS, kesimpulan, PRESET, presetCocok, teksSimulator } from '../../src/konten/simulator'
import { jawaban, syarat } from '../../src/konten/syarat'
import { temuan, temuanSah, type Temuan } from '../../src/konten/temuan'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Hasil } from '../../src/mesin/tipe'

const { pembuka, pos } = buatNaskah(temuan)
const kata = (s: string) => polos(s).split(/\s+/).filter(Boolean).length
const ubah = (f: (t: Temuan) => void) => {
  const t = structuredClone(temuan)
  f(t)
  return t
}

describe('syarat arah hasil (PRD 4.3)', () => {
  it.each(URUTAN)('naskah %s cocok dengan temuan', (p) => expect(syarat[p](temuan)).toBe(true))

  const pelanggar: Record<PosTur, Temuan> = {
    datang: ubah((t) => (t.T0.nilai.jumlahPuncak = 1)),
    checkin: ubah((t) => (t.T1.nilai.tungguRataSatu.rata = 9)),
    jadwal: ubah((t) => (t.T2.nilai.tungguRataIkutGelombang.rata = 15)),
    keamanan: ubah((t) => (t.T3.nilai.tambahXray.rata = 200)),
    koper: ubah((t) => (t.T4.nilai.koperTertinggalBan2xCepat.rata = 5)),
    gate: ubah((t) => (t.T5.nilai.hanyaTempatBaki.rata = 5)),
  }
  it.each(URUTAN)('temuan yang melanggar syarat %s ditolak', (p) => expect(syarat[p](pelanggar[p])).toBe(false))
})

describe('tebakan', () => {
  it('jawaban dihitung dari temuan', () => {
    expect(URUTAN.map((p) => pos[p].pilihan[jawaban[p](temuan)])).toEqual(['Dua gelombang', 'Hampir sama', 'Mengikuti gelombang', 'Tempat menyiapkan baki', 'Jadwal petugas check-in', 'Jadwal petugas'])
  })
  it('jawaban ikut berubah bila temuannya berubah', () => {
    expect(jawaban.checkin(ubah((t) => (t.T1.nilai.tungguRataSatu.rata = 9)))).toBe(0)
    expect(jawaban.keamanan(ubah((t) => (t.T3.nilai.tambahXray.rata = 200)))).toBe(0)
    expect(jawaban.gate(ubah((t) => (t.T5.nilai.hanyaTempatBaki.rata = 5)))).toBe(2)
  })
})

describe('naskah', () => {
  it.each([['ringkasan', pembuka] as const, ...URUTAN.map((p) => [p, pos[p]] as const)])('%s: judul paling banyak 8 kata, isi 25', (_, n) => {
    expect(kata(n.judul)).toBeLessThanOrEqual(8)
    expect(kata(n.isi ?? '')).toBeLessThanOrEqual(25)
  })
  it.each(URUTAN)('%s: konsep dan contohnya ada dan singkat', (p) => {
    const { konsep, contoh } = pos[p]
    expect(kata(konsep.nama)).toBeLessThanOrEqual(5)
    expect(kata(konsep.arti)).toBeGreaterThan(8)
    expect(kata(konsep.arti)).toBeLessThanOrEqual(25)
    expect(contoh.match(/[.!?](\s|$)/g)).toHaveLength(1)
  })
  it('denah: hanya koper di lantai 1, dan tidak ada lagi eskalator', () => {
    expect(URUTAN.filter((p) => pos[p].lantai === 'l1')).toEqual(['koper'])
    expect(JSON.stringify([pembuka, pos, buatMetodologi(temuan), ALUR, tabelAsumsi, glosarium, buatTeksGrafik(temuan)])).not.toMatch(/eskalator|naik ke lantai|turun ke lantai 1\b(?!.*koper)/i)
  })
  it('aula bagasi datang diakui hanya visual', () => expect(buatMetodologi(temuan).visual).toMatch(/Aula bagasi datang.*hanya hiasan/))
  it('kepekaan: semua keadaan T6 ada, dan arahnya diklaim hanya bila memang tetap', () => {
    expect(skenarioPeka(temuan)).toHaveLength(5)
    expect(skenarioPeka(temuan)[0]!.baris.awal.rata).toBeCloseTo(temuan.T5.nilai.awal.rata, 5)
    expect(arahTetap(temuan)).toBe(true)
    expect(buatMetodologi(temuan).peka.simpulan).toMatch(/Arahnya tetap, besarnya berubah/)
    const terbalik = ubah((t) => (t.T6.nilai.datang[0]!.jadwal.rata = 900))
    expect(arahTetap(terbalik)).toBe(false)
    expect(buatMetodologi(terbalik).peka.simpulan).not.toMatch(/Arahnya tetap/)
  })
  it('metodologi mengaku tidak semua orang digambar', () => expect(buatMetodologi(temuan).batasan.join(' ')).toMatch(/Tidak semua orang di antrean dan ruang tunggu digambar.*semua penumpang/))
  it('satu antrean hampir sama lamanya hanya diklaim untuk terminal ini', () => {
    expect(pos.checkin.isi).toMatch(/di terminal ini/)
    expect(buatTeksGrafik(temuan).checkin.baca.join(' ')).toMatch(/Bandara lain bisa berbeda/)
  })
  it.each(URUTAN)('teks grafik %s: judul ringkas, dua atau tiga cara baca, dasarnya jelas', (p) => {
    const g = buatTeksGrafik(temuan)[p]
    expect(kata(g.judul)).toBeLessThanOrEqual(8)
    expect(g.baca.length).toBeGreaterThanOrEqual(2)
    expect(g.baca.length).toBeLessThanOrEqual(3)
    expect(g.dasar).toMatch(/pagi|ulangan/)
    expect(JSON.stringify(g)).not.toMatch(/NaN|undefined|–\s|\bsalah\b/)
  })
  it('istilah yang ditandai ada di glosarium, paling banyak dua per kartu', () => {
    for (const p of URUTAN) {
      const id = istilahDalam(JSON.stringify(pos[p]))
      expect(id.length, p).toBeLessThanOrEqual(2)
      for (const i of id) expect(cariIstilah(i), i).toBeDefined()
    }
  })
  it('klaim utama hanya jadwal petugas: jam petugas sama, tanpa tempat baki', () => {
    expect(pembuka.angka.map((a) => a.besar)).toEqual([temuan.T5.nilai.awal.rata, temuan.T5.nilai.hanyaJadwal.rata])
    expect(pembuka.catatan).toMatch(/Jam petugas check-in tetap sama/)
    expect(JSON.stringify(pembuka)).not.toMatch(/tempat baki/i)
  })
  it('tiap angka yang memakai tempat baki menyebut syarat petugasnya: kartu pos 6, grafiknya, dan simulator', () => {
    const { jadwalDanTempatBaki, kepekaanPetugasBaki } = temuan.T5.nilai
    expect(pos.gate.angka.map((a) => a.besar)).toContain(jadwalDanTempatBaki.rata)
    expect(pos.gate.catatan).toMatch(/tempat baki.*tidak butuh petugas baru/i)
    expect(pos.gate.catatan).toContain(String(Math.round(kepekaanPetugasBaki.satuPetugasUntukDuaJalur.rata)))
    expect(buatTeksGrafik(temuan).gate.baca.join(' ')).toMatch(/tempat baki.*tidak butuh petugas baru/i)
    expect(teksSimulator.bakiTambahan).toMatch(/tempat baki.*tidak butuh petugas baru/i)
    expect(pos.gate.syarat).toMatch(/tidak butuh petugas baru/)
  })
  it('tidak ada angka hasil yang diketik di naskah.ts', () => {
    const sumber = readFileSync('src/konten/naskah.ts', 'utf8').split('export function buatNaskah')[1]!.split('/** Teks tanpa')[0]!
    const teks = [...sumber.matchAll(/'([^'\n]*)'|`([^`]*)`/g)].map((m) => (m[1] ?? m[2]!).replace(/\$\{[^}]*\}/g, ''))
    expect(teks.filter((s) => /\d/.test(s.replace('100 orang', '').replace('lantai 1', '').replace(/antai [12]/g, '')) && !['l1', 'l2', 'Ban 2×'].includes(s))).toEqual([])
  })
  it('tidak ada penanda kosong atau NaN', () => {
    expect(JSON.stringify([pembuka, pos, buatMetodologi(temuan)])).not.toMatch(/\{\{|NaN|undefined/)
  })
  it('temuan yang kurang terdeteksi', () => {
    expect(temuanSah(temuan)).toBe(true)
    expect(temuanSah({ ...temuan, T5: undefined } as unknown as Temuan)).toBe(false)
  })
})

describe('format', () => {
  it('menit', () => {
    expect([0.4, 4.52, 14.4, 60, 80, 120].map(menit)).toEqual(['kurang dari 1 menit', '4,5 menit', '14 menit', '60 menit', '1 jam 20 menit', '2 jam'])
    expect(menit(NaN)).toBe('–')
    expect(angkaMenit(15.1)).toBe('15')
  })
  it('jam', () => expect([0, 9000, 21600].map(jam)).toEqual(['04.00', '06.30', '10.00']))
  it('selisih', () => {
    expect(selisihMenit(15.1, 5.8)).toBe('9,3 menit lebih singkat')
    expect(selisihMenit(15.1, 16)).toBe('hampir sama')
    expect(selisihOrang(28, 404)).toBe('376 orang lebih banyak')
    expect(hampirSamaMenit(2.7, 6.8)).toBe(false)
  })
})

describe('glosarium', () => {
  it('urut, tanpa id ganda, dan mengenali kata Inggris', () => {
    expect(new Set(glosarium.map((g) => g.id)).size).toBe(glosarium.length)
    expect(saringIstilah('THROUGHPUT').map((g) => g.id)).toEqual(['aliran'])
    expect(saringIstilah('zzz')).toEqual([])
  })
})

describe('simulator', () => {
  /** TIRUAN untuk uji saja; angkanya karangan. */
  const tiruan = (h: Partial<Hasil>): Hasil => ({ jumlahVariasi: 1, penumpang: 100, tungguCheckin: 10, tungguCheckinP95: 20, disalipPersen: 0, tungguKeamanan: 3, terlambat: 20, koperTertinggal: 0, masihMengantre: 0, jamPetugas: 36, grafik: [], ...h })
  it('kalimat kesimpulan', () => {
    const a = tiruan({})
    expect(kesimpulan(a, tiruan({ terlambat: 5 }))).toBe('15 penumpang lebih sedikit yang terlambat.')
    expect(kesimpulan(a, tiruan({ terlambat: 50 }))).toBe('30 penumpang lebih banyak yang terlambat.')
    expect(kesimpulan(a, tiruan({ terlambat: 20.4 }))).toBe('Jumlah yang terlambat hampir sama dengan kondisi awal.')
    expect(kesimpulan(tiruan({ terlambat: 28.4 }), tiruan({ terlambat: 3.6 }))).toBe('24 penumpang lebih sedikit yang terlambat.')
    expect(kesimpulan(a, tiruan({ terlambat: 0 }))).toBe('Tidak ada penumpang yang terlambat.')
    expect(kesimpulan(a, tiruan({ terlambat: 5, tungguCheckin: 4, tungguKeamanan: 8 }))).toContain('pindah ke keamanan')
  })
  it('preset sah dan "Setelah perbaikan" memakai kendali bersama', () => {
    expect(PRESET.map((p) => p.id)).toEqual(['biasa', 'jadwal', 'perbaikan', 'mudik', 'tambah'])
    expect(presetCocok({ ...KENDALI_PERBAIKAN })?.id).toBe('perbaikan')
    expect(PRESET[0]!.kendali).toEqual(KENDALI_AWAL)
    expect(PRESET[1]!.kendali).toEqual({ ...KENDALI_AWAL, jadwal: 'gelombang' })
    for (const { kendali } of PRESET) for (const k of Object.keys(BATAS) as (keyof typeof BATAS)[]) {
      expect(kendali[k]).toBeGreaterThanOrEqual(BATAS[k].min)
      expect(kendali[k]).toBeLessThanOrEqual(BATAS[k].maks)
    }
  })
})
