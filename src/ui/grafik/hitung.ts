/**
 * Data pop-up grafik. Dihitung dari mesin yang sama dengan angka tur (src/mesin, hanya dibaca), di Worker.
 * Semua waktu keluaran dalam menit sejak 04.00, kecuali ditulis lain.
 */
import type { PosTur } from '../../konten/naskah'
import { BAWAAN, buatPenumpang, keParameter } from '../../mesin/data'
import { DETIK_BLOK, JUMLAH_BLOK, loketPerBlok } from '../../mesin/jadwal'
import { hitungHasil } from '../../mesin/nilai'
import { jalankan } from '../../mesin/simulasi'
import { JUMLAH_VARIASI, SEED_CONTOH, URUTAN_BUKA } from '../../mesin/tetapan'
import { KENDALI_AWAL, type Coba, type Kendali } from '../../mesin/tipe'

export const MENIT_BLOK = DETIK_BLOK / 60
export const AKHIR_MENIT = JUMLAH_BLOK * MENIT_BLOK
const GELOMBANG: Kendali = { ...KENDALI_AWAL, jadwal: 'gelombang' }
const SATU: Kendali = { ...KENDALI_AWAL, antrean: 'satu' }

export interface DataDatang {
  /** jam berangkat tiap penerbangan */
  terbang: number[]
  /** orang datang [penerbangan][blok 30 menit], rata-rata */
  perPesawat: number[][]
  jumlahPagi: number
}
export function dataDatang(jumlahPagi = JUMLAH_VARIASI): DataDatang {
  const perPesawat = BAWAAN.terbang.map(() => Array<number>(JUMLAH_BLOK).fill(0))
  for (let seed = 1; seed <= jumlahPagi; seed++)
    for (const o of buatPenumpang(keParameter(KENDALI_AWAL, seed))) {
      const blok = Math.floor(o.tiba / DETIK_BLOK)
      if (blok < JUMLAH_BLOK) perPesawat[o.penerbangan]![blok]! += 1 / jumlahPagi
    }
  return { terbang: [...BAWAAN.terbang], perPesawat, jumlahPagi }
}

export interface OrangAntre {
  masuk: number
  /** lama menunggu dan nomor loket yang melayani */
  banyak: number
  satu: number
  loketBanyak: number
  loketSatu: number
}
export interface DataCheckin {
  /** satu pagi contoh, urut menurut saat masuk antrean */
  orang: OrangAntre[]
  /** beda tunggu dua orang yang datang beruntun, rata-rata semua pagi */
  beda: { banyak: number; satu: number }
  jumlahPagi: number
}
const antreCheckin = (k: Kendali, seed: number) =>
  jalankan(keParameter(k, seed))
    .perjalanan.filter((o) => o.sifat.koper)
    .map((o) => ({ id: o.sifat.id, masuk: o.antreCheckin / 60, tunggu: (o.mulaiCheckin - o.antreCheckin) / 60, loket: URUTAN_BUKA[o.loket]! + 1 }))
    .sort((a, b) => a.masuk - b.masuk || a.id - b.id)

export function dataCheckin(jumlahPagi = JUMLAH_VARIASI): DataCheckin {
  const beruntun = (k: Kendali) => {
    let jumlah = 0
    let n = 0
    for (let seed = 1; seed <= jumlahPagi; seed++) {
      const o = antreCheckin(k, seed)
      for (let i = 1; i < o.length; i++, n++) jumlah += Math.abs(o[i]!.tunggu - o[i - 1]!.tunggu)
    }
    return jumlah / n
  }
  const satu = antreCheckin(SATU, SEED_CONTOH)
  return {
    orang: antreCheckin(KENDALI_AWAL, SEED_CONTOH).map((o, i) => ({ masuk: o.masuk, banyak: o.tunggu, satu: satu[i]!.tunggu, loketBanyak: o.loket, loketSatu: satu[i]!.loket })),
    beda: { banyak: beruntun(KENDALI_AWAL), satu: beruntun(SATU) },
    jumlahPagi,
  }
}

export interface SisiJadwal {
  /** loket buka tiap blok 30 menit */
  loket: number[]
  /** orang mengantre check-in, tiap 5 menit */
  antre: { menit: number; orang: number }[]
}
export interface DataJadwal {
  /** loket yang dibutuhkan supaya semua yang datang di blok itu langsung terlayani */
  butuh: number[]
  rata: SisiJadwal
  gelombang: SisiJadwal
  jumlahPagi: number
}
export function dataJadwal(jumlahPagi = JUMLAH_VARIASI): DataJadwal {
  const kerja = Array<number>(JUMLAH_BLOK).fill(0)
  for (let seed = 1; seed <= jumlahPagi; seed++) {
    const p = keParameter(KENDALI_AWAL, seed)
    for (const o of buatPenumpang(p)) {
      const blok = Math.floor((o.tiba + p.jalan.masuk) / DETIK_BLOK)
      if (o.koper && blok < JUMLAH_BLOK) kerja[blok]! += p.gantiOrang + o.lamaCheckin
    }
  }
  const sisi = (k: Kendali): SisiJadwal => ({
    loket: loketPerBlok(k),
    antre: hitungHasil(k, jumlahPagi).grafik.filter((g) => g.menit <= AKHIR_MENIT).map((g) => ({ menit: g.menit, orang: g.checkin })),
  })
  return { butuh: kerja.map((d) => d / DETIK_BLOK / jumlahPagi), rata: sisi(KENDALI_AWAL), gelombang: sisi(GELOMBANG), jumlahPagi }
}

/** Orang yang sanggup dilewatkan tiap langkah satu jalur dalam satu jam, dari rata-rata masukan. */
export interface Kapasitas {
  siap: number
  xray: number
  ambil: number
  /** gerbang pindai badan; selalu longgar, jadi tidak digambar */
  badan: number
}
export const BAKI_PER_ORANG = 2
export const kapasitasJalur = (baki: number, xray: number): Kapasitas => ({
  siap: (3600 * baki) / (BAWAAN.jalan.keBaki + BAWAAN.tLepas),
  xray: (3600 * xray) / (BAWAAN.tBaki * BAKI_PER_ORANG),
  ambil: (3600 * BAWAAN.ambil) / BAWAAN.tAmbil,
  badan: 3600 / (BAWAAN.tPindai + BAWAAN.porsiRaba * BAWAAN.tRaba),
})

/** Perjalanan satu koper rata-rata, sampai termuat di kereta. Menit. */
export interface PerjalananKoper {
  antre: number
  loket: number
  ban: number
  /** mesin periksa, periksa tangan, dan pemuatan, termasuk menunggu di depannya */
  periksa: number
}
export interface DataKoper {
  awal: PerjalananKoper
  ban: PerjalananKoper
  jadwal: PerjalananKoper
  jumlahPagi: number
}
export function dataKoper(jumlahPagi = JUMLAH_VARIASI): DataKoper {
  const rata = (k: Kendali, coba?: Coba): PerjalananKoper => {
    const j = { antre: 0, loket: 0, ban: 0, periksa: 0 }
    let n = 0
    for (let seed = 1; seed <= jumlahPagi; seed++) {
      const p = keParameter(k, seed, coba)
      const ban = (p.banTurun + p.banSortir) / p.lajuBan
      for (const o of jalankan(p).perjalanan) {
        if (!o.sifat.koper || o.ditolak) continue
        n++
        j.antre += o.mulaiCheckin - o.antreCheckin
        j.loket += o.turun - o.mulaiCheckin
        j.ban += ban
        j.periksa += o.tibaKereta - o.turun - ban
      }
    }
    return { antre: j.antre / n / 60, loket: j.loket / n / 60, ban: j.ban / n / 60, periksa: j.periksa / n / 60 }
  }
  return { awal: rata(KENDALI_AWAL), ban: rata(KENDALI_AWAL, { ban: 2 }), jadwal: rata(GELOMBANG), jumlahPagi }
}

/** Dua gabungan yang tidak ada di docs/temuan.json. Orang yang terlambat. */
export interface DataGate {
  satuJadwal: number
  satuBaki: number
  jumlahPagi: number
}
export const dataGate = (jumlahPagi = JUMLAH_VARIASI): DataGate => ({
  satuJadwal: hitungHasil({ ...SATU, jadwal: 'gelombang' }, jumlahPagi).terlambat,
  satuBaki: hitungHasil({ ...SATU, baki: KENDALI_AWAL.baki + 1 }, jumlahPagi).terlambat,
  jumlahPagi,
})

export interface DataGrafik {
  datang: DataDatang
  checkin: DataCheckin
  jadwal: DataJadwal
  /** kapasitasnya dihitung langsung dari masukan, tanpa simulasi */
  keamanan: null
  koper: DataKoper
  gate: DataGate
}
export const HITUNG: { [P in PosTur]: (jumlahPagi?: number) => DataGrafik[P] } = { datang: dataDatang, checkin: dataCheckin, jadwal: dataJadwal, keamanan: () => null, koper: dataKoper, gate: dataGate }
