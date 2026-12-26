/** Angka kinerja: satu pagi, lalu rata-rata banyak pagi. */
import { keParameter, type Parameter } from './data'
import { DETIK_BLOK, jamPetugas, JUMLAH_BLOK } from './jadwal'
import { batasCheckin, jalankan, type Pagi, type Perjalanan } from './simulasi'
import { JUMLAH_VARIASI } from './tetapan'
import { aliranKeamanan } from './turunan'
import type { Hasil, HasilPos, Kendali } from './tipe'

const LANGKAH_GRAFIK = 5
const MENIT_TUTUP = 360
const DETIK_TUTUP = JUMLAH_BLOK * DETIK_BLOK

/** Satu pagi. Waktu dalam menit. */
export interface NilaiPagi {
  penumpang: number
  tungguCheckin: number
  tungguCheckinP95: number
  tungguCheckinMaks: number
  /** persen yang dilayani setelah orang yang datang belakangan */
  disalipPersen: number
  tungguKeamanan: number
  tungguKeamananP95: number
  /** ketinggalan pesawat karena mengantre: ditolak di loket, atau tiba di gate sesudah tutup */
  terlambat: number
  /** bagian dari `terlambat` yang ditolak di loket */
  ditolak: number
  /** jam yang dihabiskan semua orang untuk mengantre di check-in dan keamanan */
  jamMenunggu: number
  koperTertinggal: number
  /** rata-rata dari pemiliknya masuk antrean sampai koper tiba di kereta */
  koperPerjalanan: number
  /** rata-rata dari selesai check-in sampai koper tiba di kereta */
  koperKeKereta: number
  antreCheckinMaks: number
  antreKeamananMaks: number
  masihMengantre: number
}

const rata = (a: ArrayLike<number>): number => {
  let jumlah = 0
  for (let i = 0; i < a.length; i++) jumlah += a[i]
  return a.length ? jumlah / a.length : 0
}
const persentil = (terurut: Float64Array, x: number): number => (terurut.length ? terurut[Math.min(terurut.length - 1, Math.floor(terurut.length * x))] : 0)

const saatTutup = (p: Parameter, o: Perjalanan) => o.sifat.berangkat - p.tutupGerbang * 60

/** Tidak ikut terbang, apa pun sebabnya: ditolak di loket atau tiba di gate sesudah pintu tutup. */
export const lewatTutup = (p: Parameter, o: Perjalanan): boolean => o.ditolak || o.gerbang > saatTutup(p, o)

/** Terlambat karena mengantre: tanpa antrean pun terlambat tidak dihitung. */
export function terlambat(p: Parameter, o: Perjalanan): boolean {
  if (!lewatTutup(p, o)) return false
  if (o.ditolak) return o.antreCheckin <= batasCheckin(p, o.sifat)
  const { sifat: s } = o
  const { jalan: j } = p
  const checkin = s.koper ? p.gantiOrang + s.lamaCheckin : 0
  const keamanan = j.keBaki + p.tLepas * s.lepas + p.tBaki * s.jumlahBaki * s.baki + p.tAmbil * s.ambil
  const tanpaAntre = s.tiba + j.masuk + checkin + j.keEskalator + j.turun + keamanan + j.keNaik + j.naik + j.keGerbang
  return tanpaAntre <= saatTutup(p, o)
}

function hitungDisalip(berkoper: Perjalanan[]): number {
  const urutDatang = [...berkoper].sort((a, b) => a.antreCheckin - b.antreCheckin || a.sifat.id - b.sifat.id)
  let palingDulu = Infinity
  let disalip = 0
  for (let i = urutDatang.length - 1; i >= 0; i--) {
    const { mulaiCheckin } = urutDatang[i]
    if (mulaiCheckin > palingDulu) disalip++
    palingDulu = Math.min(palingDulu, mulaiCheckin)
  }
  return disalip
}

export function nilaiPagi(p: Parameter, pagi: Pagi): NilaiPagi {
  const semua = pagi.perjalanan
  const berkoper = semua.filter((o) => o.sifat.koper)
  const checkin = Float64Array.from(berkoper, (o) => o.mulaiCheckin - o.antreCheckin).sort()
  const diterima = berkoper.filter((o) => !o.ditolak)
  const keamanan = Float64Array.from(semua.filter((o) => !o.ditolak), (o) => o.mulaiBaki - o.antreKeamanan).sort()
  return {
    penumpang: semua.length,
    tungguCheckin: rata(checkin) / 60,
    tungguCheckinP95: persentil(checkin, 0.95) / 60,
    tungguCheckinMaks: persentil(checkin, 1) / 60,
    disalipPersen: berkoper.length ? (100 * hitungDisalip(berkoper)) / berkoper.length : 0,
    tungguKeamanan: rata(keamanan) / 60,
    tungguKeamananP95: persentil(keamanan, 0.95) / 60,
    terlambat: semua.filter((o) => terlambat(p, o)).length,
    ditolak: berkoper.filter((o) => o.ditolak && terlambat(p, o)).length,
    jamMenunggu: (rata(checkin) * checkin.length + rata(keamanan) * keamanan.length) / 3600,
    koperTertinggal: berkoper.filter((o) => o.koperTertinggal).length,
    koperPerjalanan: rata(diterima.map((o) => o.tibaKereta - o.antreCheckin)) / 60,
    koperKeKereta: rata(diterima.map((o) => o.tibaKereta - o.turun)) / 60,
    antreCheckinMaks: pagi.antreCheckinMaks,
    antreKeamananMaks: pagi.antreKeamananMaks,
    masihMengantre: semua.filter((o) => Number.isNaN(o.gerbang) && !o.ditolak).length,
  }
}

/** Orang per jam yang sanggup dilayani loket bila `buka` loket terus terisi. Loket dibuka menurut urutan, jadi jarak jalannya rata-rata loket yang buka. */
export function sanggupLoket(p: Parameter, buka: number): number {
  const ganti = p.jarakLoket ? rata(p.jarakLoket.slice(0, buka)) : p.gantiOrang
  return (3600 * buka) / (p.checkin.rata + ganti)
}

/** Baki rata-rata per orang, dari undian di buatPenumpang: 1 + 0,65 + 0,35. */
export const BAKI_PER_ORANG = 2

/**
 * Orang per jam yang sanggup dilewatkan tiap langkah, semua jalur, dari rata-rata masukan.
 * Pemeriksaan badan (313 per jalur) berjalan bersamaan dengan X-ray dan selalu lebih longgar daripada
 * mengambil barang (240 per jalur), jadi tidak pernah menjadi langkah tersempit dan tidak dilaporkan.
 */
export const sanggupKeamanan = (p: Parameter): HasilPos['keamanan']['sanggup'] => ({
  baki: (3600 * p.jalur * p.baki) / (p.jalan.keBaki + p.tLepas),
  xray: (3600 * p.jalur * p.xray) / (p.tBaki * BAKI_PER_ORANG),
  ambil: (3600 * p.jalur * p.ambil) / p.tAmbil,
})

/** Menjumlahkan bahan HasilPos dari pagi ke pagi. */
class PengumpulPos {
  private pagi = 0
  private semua = Array<number>(JUMLAH_BLOK).fill(0)
  private berkoper = Array<number>(JUMLAH_BLOK).fill(0)
  /** detik loket bekerja selama jam bukanya */
  private kerjaLoket = 0
  private lewat = 0
  private tibaKeamanan = Array<number>(JUMLAH_BLOK).fill(0)
  /** detik loket bekerja sesudah pukul 10.00 */
  private lembur = 0
  private dikerjakan = 0
  private koper = 0
  private penumpang: number[]
  private terlambat: number[]
  private antreTerlambat = { checkin: 0, keamanan: 0 }

  constructor(private readonly p: Parameter) {
    this.penumpang = p.terbang.map(() => 0)
    this.terlambat = p.terbang.map(() => 0)
  }

  tambah({ perjalanan }: Pagi): void {
    const { p } = this
    const lewat = Array<number>(JUMLAH_BLOK).fill(0)
    let koper = 0
    let dikerjakan = 0
    this.pagi++
    for (const o of perjalanan) {
      const s = o.sifat
      const blok = Math.min(JUMLAH_BLOK - 1, Math.floor(s.tiba / DETIK_BLOK))
      this.semua[blok]++
      const blokLewat = Math.floor(o.selesaiAmbil / DETIK_BLOK)
      if (blokLewat < JUMLAH_BLOK) lewat[blokLewat]++
      const blokTiba = Math.floor(o.antreKeamanan / DETIK_BLOK)
      if (blokTiba < JUMLAH_BLOK) this.tibaKeamanan[blokTiba]++
      if (s.koper) {
        this.berkoper[blok]++
        this.lembur += Math.max(0, o.turun - Math.max(DETIK_TUTUP, o.mulaiCheckin))
        if (!o.ditolak) {
          koper++
          dikerjakan += o.tibaKereta - o.mulaiCheckin
        }
        for (let b = Math.floor(o.mulaiCheckin / DETIK_BLOK); b < JUMLAH_BLOK && b * DETIK_BLOK < o.turun; b++)
          if (o.loket < p.meja[b]) this.kerjaLoket += Math.min(o.turun, (b + 1) * DETIK_BLOK) - Math.max(o.mulaiCheckin, b * DETIK_BLOK)
      }
      this.penumpang[s.penerbangan]++
      if (terlambat(p, o)) {
        this.terlambat[s.penerbangan]++
        if (s.koper) this.antreTerlambat.checkin += o.mulaiCheckin - o.antreCheckin
        if (!o.ditolak) this.antreTerlambat.keamanan += o.mulaiBaki - o.antreKeamanan
      }
    }
    let ramai = 0
    for (let b = 1; b < JUMLAH_BLOK; b++) ramai = Math.max(ramai, lewat[b - 1] + lewat[b])
    this.lewat += ramai
    this.koper += koper
    this.dikerjakan += koper ? dikerjakan / koper : 0
  }

  /** Lembur di bawah setengah jam dianggap tidak ada. */
  jamLembur(): number {
    const jam = this.lembur / this.pagi / 3600
    return jam < 0.5 ? 0 : jam
  }

  hasil(r: (kunci: keyof NilaiPagi) => number): HasilPos {
    const { p, pagi } = this
    const perPagi = (a: number[]) => a.map((x) => x / pagi)
    const jumlahTerlambat = this.terlambat.reduce((a, b) => a + b, 0)
    const perOrang = (detik: number) => (jumlahTerlambat ? detik / jumlahTerlambat / 60 : 0)
    return {
      datang: { semua: perPagi(this.semua), berkoper: perPagi(this.berkoper) },
      checkin: {
        sanggup: p.meja.map((n) => sanggupLoket(p, n)),
        loket: [...p.meja],
        terpakai: this.kerjaLoket / pagi / (jamPetugas(p.meja) * 3600),
        tungguMaks: r('tungguCheckinMaks'),
      },
      keamanan: { sanggup: sanggupKeamanan(p), aliran: aliranKeamanan(p), lewat: this.lewat / pagi, tiba: perPagi(this.tibaKeamanan), tungguP95: r('tungguKeamananP95') },
      koper: { menunggu: r('koperPerjalanan') - this.dikerjakan / pagi / 60, dikerjakan: this.dikerjakan / pagi / 60, perjalanan: r('koperPerjalanan'), keKereta: r('koperKeKereta'), jumlah: this.koper / pagi },
      gate: p.terbang.map((terbang, i) => ({ terbang, penumpang: this.penumpang[i] / pagi, terlambat: this.terlambat[i] / pagi })),
      sebabTerlambat: { checkin: perOrang(this.antreTerlambat.checkin), keamanan: perOrang(this.antreTerlambat.keamanan) },
    }
  }
}

/** Mengumpulkan pagi demi pagi, supaya Worker bisa berhenti di tengah bila ada permintaan baru. */
export class PengumpulHasil {
  private pagi: NilaiPagi[] = []
  private checkin: number[] = []
  private keamanan: number[] = []
  private readonly parameter: Parameter
  private readonly pos: PengumpulPos

  constructor(kendali: Kendali) {
    this.parameter = keParameter(kendali, 1)
    this.pos = new PengumpulPos(this.parameter)
  }

  tambah(seed: number): void {
    const p = { ...this.parameter, seed }
    const pagi = jalankan(p)
    this.pos.tambah(pagi)
    this.pagi.push(nilaiPagi(p, pagi))
    for (const o of pagi.perjalanan) {
      if (o.sifat.koper) catatAntre(this.checkin, o.antreCheckin, o.mulaiCheckin)
      if (!o.ditolak) catatAntre(this.keamanan, o.antreKeamanan, o.mulaiBaki)
    }
  }

  hasil(): Hasil {
    const { pagi } = this
    if (!pagi.length) throw new RangeError('variasi harus sedikitnya 1')
    const r = (kunci: keyof NilaiPagi) => rata(pagi.map((x) => x[kunci]))
    // Sampai 10.00, atau lebih bila antreannya belum habis
    const titik = Math.max(MENIT_TUTUP / LANGKAH_GRAFIK + 1, this.checkin.length + 1, this.keamanan.length + 1)
    return {
      jumlahVariasi: pagi.length,
      penumpang: r('penumpang'),
      tungguCheckin: r('tungguCheckin'),
      tungguCheckinP95: r('tungguCheckinP95'),
      disalipPersen: r('disalipPersen'),
      tungguKeamanan: r('tungguKeamanan'),
      terlambat: r('terlambat'),
      ditolak: r('ditolak'),
      jamMenunggu: r('jamMenunggu'),
      koperTertinggal: r('koperTertinggal'),
      masihMengantre: r('masihMengantre'),
      jamPetugas: jamPetugas(this.parameter.meja),
      jamLembur: this.pos.jamLembur(),
      grafik: Array.from({ length: titik }, (_, i) => ({
        menit: i * LANGKAH_GRAFIK,
        checkin: (this.checkin[i] ?? 0) / pagi.length,
        keamanan: (this.keamanan[i] ?? 0) / pagi.length,
      })),
      pos: this.pos.hasil(r),
    }
  }
}

/** Menambah satu orang pada tiap titik grafik di antara `masuk` (termasuk) dan `keluar` (tidak termasuk). */
function catatAntre(titik: number[], masuk: number, keluar: number): void {
  const langkah = LANGKAH_GRAFIK * 60
  for (let i = Math.ceil(masuk / langkah); i * langkah < keluar; i++) {
    while (titik.length <= i) titik.push(0)
    titik[i]++
  }
}

/** Rata-rata dari seed 1 sampai `variasi`. */
export function hitungHasil(kendali: Kendali, variasi = JUMLAH_VARIASI): Hasil {
  const kumpulan = new PengumpulHasil(kendali)
  for (let seed = 1; seed <= variasi; seed++) kumpulan.tambah(seed)
  return kumpulan.hasil()
}
