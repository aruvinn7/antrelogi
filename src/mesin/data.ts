import { acak, miring, normal } from './acak'
import { loketPerBlok } from './jadwal'
import type { Coba, Kendali } from './tipe'

/** Semua masukan simulasi. Waktu dalam detik, kecuali yang ditulis menit. Dasar tiap angka: docs/mesin-dan-data.md bagian 3. */
export interface Parameter {
  seed: number
  /** menit sejak 04.00 */
  terbang: readonly number[]
  kursi: number
  isi: number
  /** menit sebelum terbang */
  datangRata: number
  datangSd: number
  porsiKoper: number
  checkin: { rata: number; sd: number; miring: number; min: number; maks: number }
  /** jalan dari kepala antrean ke loket */
  gantiOrang: number
  /** pengganti gantiOrang untuk tiap loket menurut urutan buka; null = semua loket sama jauh */
  jarakLoket: readonly number[] | null
  /** `acak` = memilih antrean tanpa melihat panjangnya; hanya untuk uji kepekaan */
  antre: Kendali['antrean'] | 'acak'
  /** loket buka tiap 30 menit; isi terakhir berlaku terus */
  meja: readonly number[]
  jalur: number
  /** per jalur: tempat menyiapkan baki, mesin X-ray, tempat mengambil barang */
  baki: number
  xray: number
  ambil: number
  tLepas: number
  tBaki: number
  tPindai: number
  porsiRaba: number
  tRaba: number
  tAmbil: number
  /** baki yang muat sebelum dan sesudah X-ray */
  penyangga: number
  keluaran: number
  /** dahulukan di keamanan yang berangkat kurang dari ambangMepet menit lagi */
  prioritas: boolean
  ambangMepet: number
  jalan: { masuk: number; keEskalator: number; turun: number; keNaik: number; naik: number; keGerbang: number; keBaki: number }
  eskalatorJeda: number
  /** menit sebelum terbang */
  tutupGerbang: number
  /** menit sebelum terbang; yang baru dipanggil ke loket sesudahnya ditolak. 0 = check-in tidak pernah tutup */
  tutupCheckin: number
  /** detik di loket untuk memberi tahu yang ditolak */
  tTolak: number
  /** m/dtk, m, m */
  lajuBan: number
  banTurun: number
  banSortir: number
  mesinKoper: number
  tMesin: number
  porsiPeriksa: number
  tPeriksa: number
  pemeriksa: number
  pemuat: number
  tMuat: number
  isiKereta: number
  /** menit sebelum terbang */
  keretaTerakhir: number
}

export const BAWAAN: Parameter = {
  seed: 1,
  terbang: [135, 150, 180, 195, 300, 315, 345, 360],
  kursi: 180,
  isi: 0.85,
  datangRata: 90,
  datangSd: 30,
  porsiKoper: 0.55,
  checkin: { rata: 161, sd: 51.5, miring: 0.4, min: 58, maks: 275 },
  gantiOrang: 5,
  jarakLoket: null,
  antre: 'banyak',
  meja: Array<number>(12).fill(6),
  jalur: 2,
  baki: 2,
  xray: 1,
  ambil: 4,
  tLepas: 50,
  tBaki: 7,
  tPindai: 9,
  porsiRaba: 0.1,
  tRaba: 25,
  tAmbil: 60,
  penyangga: 4,
  keluaran: 8,
  prioritas: false,
  ambangMepet: 45,
  jalan: { masuk: 25, keEskalator: 40, turun: 45, keNaik: 10, naik: 60, keGerbang: 40, keBaki: 4 },
  eskalatorJeda: 0.6,
  tutupGerbang: 10,
  tutupCheckin: 30,
  tTolak: 20,
  lajuBan: 0.5,
  banTurun: 40,
  banSortir: 60,
  mesinKoper: 1,
  tMesin: 9,
  porsiPeriksa: 0.08,
  tPeriksa: 120,
  pemeriksa: 1,
  pemuat: 2,
  tMuat: 15,
  isiKereta: 35,
  keretaTerakhir: 20,
}

/** Jalan dari ujung antrean tunggal ke tiap loket, menurut urutan buka (4, 5, 3, 6, 2, 7, 1, 8). Dihitung dari denah.json; tests/mesin/jarak-denah.test.ts gagal bila denahnya berubah. */
export const JARAK_ANTREAN_TUNGGAL: readonly number[] = [7.2, 5.2, 9.1, 6.4, 11, 8.3, 12.9, 10.2]

/** Orang per jam yang lewat satu jalur keamanan yang antreannya tidak pernah habis: [X-ray 1 atau 2][tempat baki 1 sampai 4]. Diukur scripts/aliran-jenuh.mjs; tests/mesin/aliran.test.ts mencocokkannya. */
export const ALIRAN_JENUH: readonly (readonly number[])[] = [
  [66, 131, 165, 169],
  [66, 132, 176, 184],
]

/** Sifat seorang penumpang, diundi sekali di awal sehingga dua rancangan selalu dibandingkan dengan orang yang sama. */
export interface Penumpang {
  /** urutan tiba */
  id: number
  penerbangan: number
  berangkat: number
  tiba: number
  koper: boolean
  lamaCheckin: number
  /** pengali terhadap tLepas, tBaki, tAmbil */
  lepas: number
  baki: number
  ambil: number
  jumlahBaki: number
  diraba: boolean
  /** bilangan acak untuk antre 'acak' */
  u: number
  koperDiperiksa: boolean
}

const periksaBulat = (nama: string, nilai: number, min: number, maks: number) => {
  if (!Number.isInteger(nilai) || nilai < min || nilai > maks) throw new RangeError(`${nama} harus bilangan bulat ${min} sampai ${maks}, bukan ${nilai}`)
}

const periksaPilihan = (nama: string, nilai: number, pilihan: readonly number[]) => {
  if (!pilihan.includes(nilai)) throw new RangeError(`${nama} harus salah satu dari ${pilihan.join(', ')}, bukan ${nilai}`)
}

/** Pilihan Kendali.datangAwal, menit. */
export const PILIHAN_DATANG_AWAL: readonly number[] = [-15, 0, 15, 30]

/** `coba` (sakelar tur) menang atas isian yang sama di `kendali`. */
export function keParameter(kendali: Kendali, seed: number, coba: Coba = {}): Parameter {
  const { penumpangPersen, antrean, jalur, baki, datangAwal = 0 } = kendali
  const xray = coba.xray ?? kendali.xray ?? 1
  const ban = coba.ban ?? kendali.ban ?? 1
  if (!(penumpangPersen >= 70 && penumpangPersen <= 140)) throw new RangeError(`penumpangPersen harus 70 sampai 140, bukan ${penumpangPersen}`)
  periksaBulat('jalur', jalur, 1, 4)
  periksaBulat('baki', baki, 1, 4)
  periksaBulat('xray', xray, 1, 2)
  periksaBulat('ban', ban, 1, 2)
  periksaPilihan('datangAwal', datangAwal, PILIHAN_DATANG_AWAL)
  return {
    ...BAWAAN,
    seed,
    kursi: (BAWAAN.kursi * penumpangPersen) / 100,
    antre: antrean,
    jarakLoket: antrean === 'satu' ? JARAK_ANTREAN_TUNGGAL : null,
    meja: loketPerBlok(kendali),
    jalur,
    baki,
    datangRata: BAWAAN.datangRata + datangAwal,
    xray,
    lajuBan: BAWAAN.lajuBan * ban,
  }
}

/** Urutan undian di sini menentukan hasil tiap seed: jangan diubah. */
export function buatPenumpang(p: Parameter): Penumpang[] {
  const r = acak(p.seed)
  const semua: Penumpang[] = []
  // Skew-normal alfa 3 dengan rata-rata dan simpangan yang diminta
  const delta = 3 / Math.sqrt(10)
  const skala = p.datangSd / Math.sqrt(1 - (2 * delta * delta) / 3.141592653589793)
  const pusat = p.datangRata - skala * delta * 0.7978845608
  const perPesawat = Math.round(p.kursi * p.isi)

  p.terbang.forEach((menitTerbang, penerbangan) => {
    for (let i = 0; i < perPesawat; i++) {
      const a = normal(r)
      const b = normal(r)
      const lebihAwal = Math.max(20, Math.min(230, pusat + skala * (delta * Math.abs(a) + Math.sqrt(1 - delta * delta) * b)))
      semua.push({
        id: 0,
        penerbangan,
        berangkat: menitTerbang * 60,
        tiba: Math.max(0, (menitTerbang - lebihAwal) * 60),
        koper: r() < p.porsiKoper,
        lamaCheckin: miring(r, p.checkin.rata, p.checkin.sd, p.checkin.miring, p.checkin.min, p.checkin.maks),
        lepas: miring(r, 1, 0.4, 0.8, 0.3, 2.8),
        jumlahBaki: 1 + (r() < 0.65 ? 1 : 0) + (r() < 0.35 ? 1 : 0),
        baki: miring(r, 1, 0.35, 0.8, 0.4, 2.5),
        diraba: r() < p.porsiRaba,
        ambil: miring(r, 1, 0.4, 0.8, 0.3, 2.8),
        u: r(),
        koperDiperiksa: r() < p.porsiPeriksa,
      })
    }
  })
  semua.sort((a, b) => a.tiba - b.tiba || a.penerbangan - b.penerbangan)
  semua.forEach((o, i) => (o.id = i))
  return semua
}
