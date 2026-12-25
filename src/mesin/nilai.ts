/** Angka kinerja: satu pagi, lalu rata-rata banyak pagi. */
import { keParameter, type Parameter } from './data'
import { jamPetugas } from './jadwal'
import { jalankan, type Pagi, type Perjalanan } from './simulasi'
import { JUMLAH_VARIASI } from './tetapan'
import type { Hasil, Kendali } from './tipe'

const LANGKAH_GRAFIK = 5
const MENIT_TUTUP = 360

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
  terlambat: number
  koperTertinggal: number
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

/** Tiba di gate sesudah pintu tutup, apa pun sebabnya. */
export const lewatTutup = (p: Parameter, o: Perjalanan): boolean => o.gerbang > saatTutup(p, o)

/** Terlambat karena mengantre: tanpa antrean pun terlambat tidak dihitung. */
export function terlambat(p: Parameter, o: Perjalanan): boolean {
  if (!lewatTutup(p, o)) return false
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
  const keamanan = Float64Array.from(semua, (o) => o.mulaiBaki - o.antreKeamanan).sort()
  return {
    penumpang: semua.length,
    tungguCheckin: rata(checkin) / 60,
    tungguCheckinP95: persentil(checkin, 0.95) / 60,
    tungguCheckinMaks: persentil(checkin, 1) / 60,
    disalipPersen: berkoper.length ? (100 * hitungDisalip(berkoper)) / berkoper.length : 0,
    tungguKeamanan: rata(keamanan) / 60,
    tungguKeamananP95: persentil(keamanan, 0.95) / 60,
    terlambat: semua.filter((o) => terlambat(p, o)).length,
    koperTertinggal: berkoper.filter((o) => o.koperTertinggal).length,
    koperKeKereta: rata(berkoper.map((o) => o.tibaKereta - o.turun)) / 60,
    antreCheckinMaks: pagi.antreCheckinMaks,
    antreKeamananMaks: pagi.antreKeamananMaks,
    masihMengantre: semua.filter((o) => Number.isNaN(o.gerbang)).length,
  }
}

/** Mengumpulkan pagi demi pagi, supaya Worker bisa berhenti di tengah bila ada permintaan baru. */
export class PengumpulHasil {
  private pagi: NilaiPagi[] = []
  private checkin: number[] = []
  private keamanan: number[] = []

  constructor(private readonly kendali: Kendali) {}

  tambah(seed: number): void {
    const p = keParameter(this.kendali, seed)
    const pagi = jalankan(p)
    this.pagi.push(nilaiPagi(p, pagi))
    for (const o of pagi.perjalanan) {
      if (o.sifat.koper) catatAntre(this.checkin, o.antreCheckin, o.mulaiCheckin)
      catatAntre(this.keamanan, o.antreKeamanan, o.mulaiBaki)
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
      koperTertinggal: r('koperTertinggal'),
      masihMengantre: r('masihMengantre'),
      jamPetugas: jamPetugas(keParameter(this.kendali, 1).meja),
      grafik: Array.from({ length: titik }, (_, i) => ({
        menit: i * LANGKAH_GRAFIK,
        checkin: (this.checkin[i] ?? 0) / pagi.length,
        keamanan: (this.keamanan[i] ?? 0) / pagi.length,
      })),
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
