import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { angkaMenit, hampirSamaMenit, jam, menit, selisihMenit, selisihOrang } from '../../src/konten/format'
import { buatTeksGrafik } from '../../src/konten/grafik'
import { cariIstilah, glosarium, saringIstilah } from '../../src/konten/glosarium'
import { lajuDatang, nilaiAsumsi, tabelAsumsi, tinjauan } from '../../src/konten/asumsi'
import { ALUR, arahTetap, buatMetodologi, skenarioPeka } from '../../src/konten/metodologi'
import { buatNaskah, istilahDalam, polos, URUTAN, type PosTur } from '../../src/konten/naskah'
import { BATAS, daftarUbahan, halangan, kendaliAwal, kendaliTantangan, LOKET_JAM, loketTiapJam, PRESET, presetCocok, samaKendali, TANTANGAN, teksSimulator } from '../../src/konten/simulator'
import { jawabanCheckin, syarat } from '../../src/konten/syarat'
import { temuan, temuanSah, type Temuan } from '../../src/konten/temuan'
import { SAAT_DATANG } from '../../src/konten/momen'
import { antreanCheckin, ARTI_STATUS, catatanBiaya, datangPerJam, KENAPA, kebutuhan, kurangLoket, sebab, STATUS, teksJamPetugas, tersendat, titikUtama, UKURAN } from '../../src/konten/papan'
import { keParameter } from '../../src/mesin/data'
import { jalankan } from '../../src/mesin/simulasi'
import { hitungHasil, nilaiPagi } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { jamPetugasKendali } from '../../src/mesin/turunan'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Hasil, type Kendali } from '../../src/mesin/tipe'

const { pembuka, pos } = buatNaskah(temuan)
const tibaAman = nilaiAsumsi.tibaAmanMenit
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
    koper: ubah((t) => (t.T4.nilai.perjalananBan2xCepat.rata = 5)),
    gate: ubah((t) => (t.T5.nilai.hanyaTempatBaki.rata = 5)),
  }
  it.each(URUTAN)('temuan yang melanggar syarat %s ditolak', (p) => expect(syarat[p](pelanggar[p])).toBe(false))
})

describe('tebakan', () => {
  it('hanya bentuk antrean yang ditebak; jawabannya dihitung dari temuan', () => {
    expect(URUTAN.filter((p) => pos[p].pilihan)).toEqual(['checkin'])
    expect(pos.checkin.judul).toBe('Satu antrean panjang atau banyak antrean pendek, mana lebih cepat?')
    expect(pos.checkin.pilihan![jawabanCheckin(temuan)]).toBe('Hampir sama')
    expect(jawabanCheckin(ubah((t) => (t.T1.nilai.tungguRataSatu.rata = 9)))).toBe(0)
  })
})

describe('naskah', () => {
  it('pembuka: judul paling banyak 8 kata, isi 25', () => {
    expect(kata(pembuka.judul)).toBeLessThanOrEqual(8)
    expect(kata(pembuka.isi)).toBeLessThanOrEqual(25)
  })
  it.each(URUTAN)('%s: masalah, coba, dan pelajaran ada dan singkat', (p) => {
    const { judul, masalah, coba, pelajaran } = pos[p]
    if (p !== 'checkin') expect(kata(judul)).toBeLessThanOrEqual(8)
    expect(kata(masalah)).toBeLessThanOrEqual(20)
    expect(kata(coba.ajakan)).toBeLessThanOrEqual(4)
    expect(kata(pelajaran.judul)).toBeLessThanOrEqual(8)
    expect(kata(pelajaran.arti)).toBeGreaterThan(8)
    expect(kata(pelajaran.arti)).toBeLessThanOrEqual(20)
    expect(pelajaran.contoh.match(/[.!?](\s|$)/g)).toHaveLength(1)
  })
  it.each(URUTAN)('%s: dua atau tiga pilihan, dan tiap batang memutar kondisinya', (p) => {
    const { angka, sakelar } = pos[p].coba
    expect(sakelar.length === 2 || sakelar.length === 3).toBe(true)
    expect(angka.map((a) => a.id)).toEqual(sakelar.map((o) => o.id))
  })
  it('cerita bersambung: yang terlambat di tiap pilihan sama dengan hitungan mesin untuk kondisi itu', () => {
    const simpanan = new Map<string, number>()
    for (const p of URUTAN) for (const o of pos[p].coba.sakelar) {
      const k: Kendali = { ...o.kendali, ...o.coba }
      const kunci = JSON.stringify(k)
      if (!simpanan.has(kunci)) simpanan.set(kunci, Math.round(hitungHasil(k).terlambat))
      expect(simpanan.get(kunci), `${p} ${o.id}`).toBe(Math.round(o.terlambat))
    }
  }, 60_000)
  it('kedatangan: laju datang di kedua saat cocok dengan angkanya', () => {
    const { tiba } = buatRekaman(KENDALI_AWAL).waktu
    const laju = (t: number) => 2 * tiba.filter((x) => x >= t - 900 && x < t + 900).length
    const { rata, puncak } = lajuDatang(temuan)
    expect(Math.abs(laju(SAAT_DATANG.biasa) / rata - 1)).toBeLessThan(0.1)
    expect(Math.abs(laju(SAAT_DATANG.puncak) / puncak - 1)).toBeLessThan(0.1)
  })
  it('kedatangan tersibuk dan rata-ratanya satu angka di tur, simulator, dan metodologi', () => {
    const semua = datangPerJam(hitungHasil(KENDALI_AWAL)).semua
    const { puncak, rata } = lajuDatang(temuan)
    expect(Math.round(Math.max(...semua))).toBe(puncak)
    expect(semua.reduce((a, b) => a + b) / 12).toBeCloseTo(rata, 6)
    expect(pos.datang.coba.angka.map((a) => a.nilai)).toEqual(['370', '204'])
    expect(buatMetodologi(temuan).masukan).toMatch(/370 orang per jam; rata-rata sepagi 204/)
  })
  it('asal pilih baris: akibatnya ditulis di pos 2 dan metodologi, dan angkanya cocok dengan mesin', () => {
    let tunggu = 0, telat = 0
    for (let seed = 1; seed <= 40; seed++) {
      const p = { ...keParameter(KENDALI_AWAL, seed), antre: 'acak' as const }, n = nilaiPagi(p, jalankan(p))
      tunggu += n.tungguCheckin / 40
      telat += n.terlambat / 40
    }
    expect(tunggu).toBeCloseTo(temuan.T1.nilai.tungguRataAsalPilih.rata, 1)
    expect(Math.round(telat)).toBe(tinjauan.asalPilihTerlambat)
    expect(pos.checkin.syarat).toMatch(/asal pilih, tunggunya 16 menit dan yang terlambat 70, bukan 44/)
    expect(buatMetodologi(temuan).batasan.join(' ')).toMatch(/asal memilih baris.*13,2 menjadi 16 menit.*44 menjadi 70/)
  })
  it('kesibukan dan hukum Little: angka terminal ini di metodologi cocok dengan mesin', () => {
    const h = hitungHasil(KENDALI_AWAL), berkoper = datangPerJam(h).berkoper
    expect(Math.round(Math.max(...berkoper))).toBe(tinjauan.berkoperTersibuk)
    expect(Math.round(berkoper.reduce((a, b) => a + b) / 2)).toBe(tinjauan.berkoperSepagi)
    const isi = Object.fromEntries(buatMetodologi(temuan).rumus.map((r) => [r.nama, r.contoh]))
    expect(isi['Kesibukan loket']).toMatch(/203 ÷ 130 = 156%/)
    const antre = h.grafik.filter((g) => g.menit < 360).reduce((a, g) => a + g.checkin, 0) / 72
    const tertulis = +isi['Panjang antrean']!.match(/sekitar (\d+) orang/)![1]!
    expect(Math.abs(antre - tertulis)).toBeLessThan(1)
  })
  it('saran penumpang: batasnya aman, dan yang lebih mepet memang berisiko', () => {
    const { awal, jadwal } = temuan.T8.nilai
    for (const b of [...awal, ...jadwal]) if (b.dari >= tibaAman) expect(b.berkoper).toBeLessThan(2)
    expect(awal.find((b) => b.sampai === tibaAman)!.berkoper).toBeGreaterThan(20)
    expect(pos.gate.saran!.isi).toContain(`${tibaAman} menit`)
    expect(pos.gate.saran!.dasar).toMatch(/hasil simulasi/)
    expect(URUTAN.filter((p) => pos[p].saran)).toEqual(['gate'])
  })
  it('jadwal: waktu tunggu semua orang diakui tidak turun, dan baru turun di pos keamanan', () => {
    const { awal, hanyaJadwal, jadwalDanTempatBaki } = temuan.T5.nilai.jamMenunggu
    expect(Math.abs(hanyaJadwal.rata / awal.rata - 1)).toBeLessThan(0.1)
    expect(pos.jadwal.coba.catatan).toContain(`tetap sekitar ${Math.round(hanyaJadwal.rata)} jam`)
    expect(pos.keamanan.coba.angka.at(-1)!.besar).toBe(jadwalDanTempatBaki.rata)
  })
  it('kurva loket T7 cocok dengan mesin, dan jadwal baru setara 7 loket', () => {
    for (const x of temuan.T7.nilai.loketRata) {
      const h = hitungHasil({ ...KENDALI_AWAL, loket: x.loket })
      expect([Math.round(h.terlambat), Math.round(h.jamMenunggu), h.jamPetugas]).toEqual([x.terlambat.rata, x.jamMenunggu, x.jamPetugas])
    }
    expect(Math.abs(temuan.T7.nilai.loketRata.find((x) => x.loket === 7)!.terlambat.rata - temuan.T5.nilai.hanyaJadwal.rata)).toBeLessThanOrEqual(2)
  }, 60_000)
  it('arti status menyebut ambang yang dipakai', () => {
    const dasar = hitungHasil(KENDALI_AWAL, 5)
    expect([5, 5.1, 10.1].map((n) => STATUS.checkin({ ...dasar, tungguCheckin: n }))).toEqual(['lancar', 'padat', 'macet'])
    for (const p of ['checkin', 'keamanan', 'koper'] as const) expect(ARTI_STATUS[p]).toMatch(/5 menit.*10 menit/)
    for (const p of URUTAN) expect(ARTI_STATUS[p]).toMatch(/[Pp]adat.*macet/i)
  })
  it('noscript di index.html memakai angka temuan', () => {
    const { awal, hanyaJadwal } = temuan.T5.nilai
    expect(readFileSync('index.html', 'utf8')).toMatch(new RegExp(`${Math.round(awal.rata)} dari 1\\.224 penumpang terlambat.*tinggal ${Math.round(hanyaJadwal.rata)}\\.`))
  })
  it('sumber jujur: angka PolyU ditandai asumsi, lama check-in bukan asumsi', () => {
    const baris = tabelAsumsi.flatMap((b) => b.baris)
    expect(baris.filter((b) => b.sumber?.nama.startsWith('PolyU')).map((b) => b.dasar)).toEqual(['A', 'A'])
    expect(baris.find((b) => b.hal === 'Lama melayani')!.dasar).toBe('S')
    expect(JSON.stringify([buatMetodologi(temuan), buatTeksGrafik(temuan)])).not.toMatch(/Lama check-in dan waktu datang di sini asumsi|Lama layanan adalah asumsi/)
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
    expect(pos.checkin.masalah).toMatch(/di terminal ini/)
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
    expect(pembuka.catatan).toMatch(/Total jam kerja petugas tetap sama/)
    expect(JSON.stringify(pembuka)).not.toMatch(/tempat baki/i)
  })
  it('tiap angka yang memakai tempat baki menyebut syarat petugasnya: kartu pos 6, grafiknya, dan simulator', () => {
    const { jadwalDanTempatBaki, kepekaanPetugasBaki } = temuan.T5.nilai
    expect(pos.gate.coba.angka.map((a) => a.besar)).toContain(jadwalDanTempatBaki.rata)
    expect(pos.gate.coba.catatan).toMatch(/tempat baki.*tidak butuh petugas baru/i)
    expect(pos.gate.coba.catatan).toContain(String(Math.round(kepekaanPetugasBaki.satuPetugasUntukDuaJalur.rata)))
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
  const awal = hitungHasil(KENDALI_AWAL)
  const jadwal = hitungHasil({ ...KENDALI_AWAL, jadwal: 'gelombang' })
  const perbaikan = hitungHasil(KENDALI_PERBAIKAN)
  const mudik: Kendali = { ...KENDALI_AWAL, penumpangPersen: 130 }
  const semua: [string, Kendali, Hasil][] = [
    ['awal', KENDALI_AWAL, awal],
    ['jadwal', { ...KENDALI_AWAL, jadwal: 'gelombang' }, jadwal],
    ['perbaikan', KENDALI_PERBAIKAN, perbaikan],
    ['mudik', mudik, hitungHasil(mudik)],
    ['sepi', { ...KENDALI_AWAL, penumpangPersen: 70 }, hitungHasil({ ...KENDALI_AWAL, penumpangPersen: 70 })],
  ]
  it('isian kosong sama dengan bawaan, dan isian yang tidak berlaku diabaikan', () => {
    expect(kendaliAwal({ ...KENDALI_AWAL, xray: 1, ban: 1, datangAwal: 0, loketJam: [1, 1, 1, 1, 1, 1] })).toBe(true)
    for (const u of [{ xray: 2 }, { ban: 2 }, { datangAwal: 15 }] as const) expect(kendaliAwal({ ...KENDALI_AWAL, ...u })).toBe(false)
    const s: Kendali = { ...KENDALI_AWAL, jadwal: 'sendiri', loketJam: [6, 6, 6, 6, 6, 6] }
    expect(samaKendali(s, { ...s, loket: 8 })).toBe(true)
    expect(samaKendali(s, { ...s, loketJam: [6, 6, 6, 6, 6, 5] })).toBe(false)
  })
  it('daftar ubahan: tiap tuas bisa dikembalikan sendiri, dan semuanya kembali ke awal', () => {
    const k: Kendali = { penumpangPersen: 120, antrean: 'satu', loket: 7, jadwal: 'sendiri', loketJam: [5, 8, 5, 7, 8, 3], jalur: 3, baki: 3, xray: 2, ban: 2, datangAwal: 15 }
    expect(daftarUbahan(KENDALI_AWAL)).toEqual([])
    let kini = k
    for (let n = daftarUbahan(k).length; n; n--) {
      const u = daftarUbahan(kini)[0]!
      kini = { ...kini, ...u.balik }
      expect(daftarUbahan(kini)).toHaveLength(n - 1)
    }
    expect(kendaliAwal(kini)).toBe(true)
  })
  it('papan: status dan titik tersendat mengikuti keadaan', () => {
    expect(URUTAN.map((p) => STATUS[p](awal))).toEqual(['padat', 'macet', 'macet', 'lancar', 'macet', 'macet'])
    expect([tersendat(awal), tersendat(jadwal), STATUS.gate(perbaikan)]).toEqual(['checkin', 'checkin', 'padat'])
    expect(tersendat(semua[4]![2])).toBeNull()
  })
  it('datang per setengah jam dijadikan per jam sebelum dibandingkan dengan loket', () => {
    expect(kebutuhan(awal)).toHaveLength(12)
    expect(kurangLoket(awal)).toMatchObject({ blok: 2, butuh: 10, buka: 6, kurang: 4 })
    expect(KENAPA.datang(awal, KENDALI_AWAL)).toBe('Pukul 05.00 datang 203 orang berkoper per jam, loketnya hanya sanggup 130. Selisihnya menjadi antrean.')
  })
  it('kalimat sebab: yang membaik, yang pindah, dan yang tidak berubah', () => {
    expect(sebab(awal, awal, KENDALI_AWAL, false)).toBe('Yang terlambat mengantre rata-rata 24 menit di check-in.')
    expect(sebab(awal, jadwal, semua[1]![1], true)).toBe('30 orang tertolong: tunggu check-in dari 13 menjadi 6,8 menit. Sebagian antreannya pindah ke keamanan.')
    expect(sebab(awal, semua[3]![2], mudik, true)).toMatch(/^183 orang lagi terlambat: tunggu check-in dari 13 menjadi 24 menit/)
    const lebihAwal: Kendali = { ...KENDALI_AWAL, datangAwal: 15 }
    expect(sebab(awal, hitungHasil(lebihAwal), lebihAwal, true)).toMatch(/karena penumpang datang lebih awal/)
    expect(sebab(awal, { ...awal, terlambat: 0 }, KENDALI_AWAL, true)).toMatch(/^Tidak ada yang terlambat/)
  })
  it('sebab bila orangnya lebih sedikit, bila kadang masih ada yang terlambat, dan bila benar-benar nol', () => {
    const sembilan: Kendali = { ...KENDALI_AWAL, penumpangPersen: 90 }
    expect(sebab(awal, hitungHasil(sembilan), sembilan, true)).toMatch(/^26 orang lebih sedikit, dengan penumpang 90%: tunggu check-in/)
    expect(sebab(awal, { ...awal, terlambat: 0.1 }, KENDALI_AWAL, true)).toBe('Hampir tidak ada yang terlambat.')
    expect(KENAPA.gate({ ...awal, terlambat: 0.1 }, KENDALI_AWAL)).toMatch(/^Hampir tidak ada yang terlambat/)
    expect(JSON.stringify([sebab(awal, { ...awal, terlambat: 0 }, KENDALI_AWAL, true), KENAPA.gate({ ...awal, terlambat: 0 }, KENDALI_AWAL)])).not.toMatch(/antrean selesai/)
  })
  it('sebab, tanda, dan saran menunjuk titik yang sama saat loket dihemat', () => {
    const k: Kendali = { ...KENDALI_AWAL, jadwal: 'sendiri', loketJam: [3, 7, 5, 6, 8, 1] }, h = hitungHasil(k)
    expect([titikUtama(h), tersendat(h)]).toEqual(['checkin', 'checkin'])
    expect(sebab(awal, h, k, true)).toMatch(/lagi terlambat.*check-in/)
    expect(sebab(awal, h, k, true)).not.toMatch(/keamanan/)
    expect(KENAPA.gate(h, k)).toMatch(/Longgarkan check-in lebih dulu/)
  })
  it('check-in: antrean terpanjang ditulis saat loket mulai mengejar, bukan saat kedatangan melebihi kesanggupan', () => {
    expect(KENAPA.checkin(awal, KENDALI_AWAL)).toMatch(/^Antrean menumpuk sejak pukul 04\.30, saat yang datang melebihi kesanggupan loket\. Terpanjang \d+ orang, pukul 05\.50, lalu loketnya mulai mengejar\./)
    const longgar: Kendali = { ...KENDALI_AWAL, penumpangPersen: 70, loket: 8 }, h = hitungHasil(longgar)
    expect(antreanCheckin(h).sejak).toBeNull()
    expect(KENAPA.checkin(h, longgar)).not.toMatch(/menumpuk sejak/)
  })
  it('keamanan: X-ray disebut tidak menambah aliran hanya bila memang begitu', () => {
    const mudik3: Kendali = { ...mudik, jadwal: 'sendiri', loketJam: [6, 8, 8, 8, 8, 6], baki: 3 }
    expect(KENAPA.keamanan(hitungHasil(mudik3), mudik3)).toMatch(/X-ray kedua menaikkannya menjadi 352/)
    expect(KENAPA.keamanan(awal, KENDALI_AWAL)).toMatch(/tempat baki lagi menaikkannya menjadi 330, X-ray kedua hampir tidak menambahnya/)
  })
  it('koper: dari loket ke kereta sama dengan tur', () => {
    expect(awal.pos.koper.perjalanan).toBeCloseTo(temuan.T4.nilai.perjalananAwal.rata, 1)
    expect(Math.abs(awal.pos.koper.keKereta - temuan.T4.nilai.sampaiKeKereta.rata)).toBeLessThan(0.1)
    expect(KENAPA.koper(awal, KENDALI_AWAL)).toMatch(/^Dari loket ke kereta hanya sekitar 4 menit/)
  })
  it('jadwal ikut keramaian mengaku disusun untuk jam datang biasa', () => {
    const k: Kendali = { ...KENDALI_AWAL, jadwal: 'gelombang', datangAwal: -15 }
    expect(KENAPA.jadwal(jadwal, k)).toMatch(/disusun untuk jam datang biasa/)
    expect(KENAPA.jadwal(jadwal, { ...k, datangAwal: 0 })).not.toMatch(/jam datang biasa/)
  })
  it('biaya: alat keamanan tambahan dan lembur diakui', () => {
    expect(catatanBiaya(KENDALI_AWAL)).toBeNull()
    expect(catatanBiaya({ ...KENDALI_AWAL, jalur: 1, baki: 1 })).toBeNull()
    expect(catatanBiaya({ ...KENDALI_AWAL, baki: 3 })).toBe('Tempat baki tambahan dianggap tidak butuh petugas baru, jadi biayanya belum terhitung.')
    expect(catatanBiaya({ ...KENDALI_AWAL, jalur: 3, baki: 3, xray: 2 })).toMatch(/^Jalur, tempat baki, dan X-ray tambahan/)
    const empat: Kendali = { ...KENDALI_AWAL, loket: 4 }
    expect([teksJamPetugas(KENDALI_AWAL, awal), teksJamPetugas(empat, hitungHasil(empat)), teksJamPetugas(empat, null)]).toEqual(['36 jam petugas', '24 jam petugas', '24 jam petugas'])
  })
  it.each(semua)('%s: semua angka dan kalimat pos utuh dan pendek', (_, k, h) => {
    for (const p of URUTAN) {
      const teks = KENAPA[p](h, k)
      expect(teks, p).not.toMatch(/NaN|undefined|–/)
      expect(kata(teks), `${p}: ${teks}`).toBeLessThanOrEqual(36)
      for (const u of UKURAN[p]) expect(Number.isFinite(u.ambil(h)), `${p} ${u.nama}`).toBe(true)
    }
    // Yang lewat tidak pernah tampil melebihi kesanggupan
    expect(UKURAN.keamanan[2]!.ambil(h)).toBeLessThanOrEqual(Math.min(...Object.values(h.pos.keamanan.sanggup)))
  })
  it('tantangan: belum tercapai saat dimulai, tercapai dengan rancangan yang terukur, dan tidak bisa diakali', () => {
    const rancangan: Record<string, Partial<Kendali>> = {
      biasa: { jadwal: 'gelombang', baki: 3 },
      mudik: { jadwal: 'sendiri', loketJam: [6, 8, 8, 8, 8, 6], jalur: 3 },
      hemat: { jadwal: 'sendiri', loketJam: [4, 8, 4, 6, 8, 2] },
    }
    for (const t of TANTANGAN) {
      const mulai = kendaliTantangan(t)
      expect(halangan(t, mulai, hitungHasil(mulai)), t.id).not.toBeNull()
      const k = { ...mulai, ...rancangan[t.id] }
      expect(jamPetugasKendali(k)).toBeLessThanOrEqual(t.jam)
      expect(halangan(t, k, hitungHasil(k)), t.id).toBeNull()
      // Aturannya: jumlah penumpang, waktu datang, dan jam petugas
      const menang = { ...perbaikan, terlambat: 0 }
      expect(halangan(t, { ...k, datangAwal: 15 }, menang)).toMatch(/seperti biasa/)
      expect(halangan(t, { ...k, penumpangPersen: 70 }, menang)).toMatch(/penumpang/)
      expect(halangan(t, { ...mulai, loket: 8 }, menang)).toMatch(/jam petugas, batasnya/)
    }
    expect(teksSimulator.jamPetugas).toMatch(/hanya menghitung loket.*tidak butuh petugas baru/)
  }, 60_000)
  it('preset sah dan memakai kendali bersama', () => {
    expect(PRESET.map((p) => p.id)).toEqual(['biasa', 'jadwal', 'perbaikan', 'mudik', 'tambah'])
    expect(presetCocok({ ...KENDALI_PERBAIKAN })?.id).toBe('perbaikan')
    for (const { kendali } of PRESET) {
      for (const k of ['penumpangPersen', 'loket', 'jalur', 'baki'] as const) {
        expect(kendali[k]).toBeGreaterThanOrEqual(BATAS[k].min)
        expect(kendali[k]).toBeLessThanOrEqual(BATAS[k].maks)
      }
      expect(loketTiapJam(kendali)).toHaveLength(LOKET_JAM.jumlah)
    }
  })
})
