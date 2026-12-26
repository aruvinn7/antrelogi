/** Simulasi kejadian diskret satu pagi. Waktu dalam detik sejak 04.00. Berjalan sampai semua orang dan koper selesai. */
import { buatPenumpang, type Parameter, type Penumpang } from './data'
import { DETIK_BLOK } from './jadwal'

/** Catatan perjalanan seorang penumpang. NaN = tidak terjadi, -1 = tempat tidak dipakai. */
export interface Perjalanan {
  sifat: Penumpang
  antreCheckin: number
  mulaiCheckin: number
  /** saat mulai berjalan ke keamanan; bagi yang berkoper sama dengan meninggalkan loket, juga bila ditolak */
  turun: number
  antreKeamanan: number
  mulaiBaki: number
  /** saat meninggalkan tempat baki */
  lepasBaki: number
  mulaiAmbil: number
  selesaiAmbil: number
  gerbang: number
  /** baru dipanggil sesudah check-in penerbangannya tutup: tidak masuk ke keamanan dan kopernya tidak diterima */
  ditolak: boolean
  mulaiPindaiKoper: number
  mulaiSortir: number
  tibaKereta: number
  keretaBerangkat: number
  koperTertinggal: boolean
  /** menurut urutan buka, bukan nomor di denah */
  loket: number
  jalur: number
  tempatBaki: number
  tempatAmbil: number
}

export interface Pagi {
  /** detik kerja X-ray di jalur pertama, per petak JEDA_SIBUK */
  kerjaXray: number[]
  perjalanan: Perjalanan[]
  antreCheckinMaks: number
  antreKeamananMaks: number
  /** luas di bawah kurva jumlah pengantre check-in (orang x detik), dihitung terpisah dari waktu tunggu untuk uji hukum Little */
  luasAntreCheckin: number
  akhir: number
}

interface Kejadian {
  t: number
  urut: number
  aksi: () => void
}

/** Heap biner; kejadian pada waktu yang sama keluar menurut urutan dijadwalkan. */
class AntreanKejadian {
  private isi: Kejadian[] = []
  private urut = 0

  private static dulu = (a: Kejadian, b: Kejadian) => a.t < b.t || (a.t === b.t && a.urut < b.urut)

  tambah(t: number, aksi: () => void): void {
    const { isi } = this
    const baru = { t, urut: this.urut++, aksi }
    let i = isi.push(baru) - 1
    while (i > 0) {
      const induk = (i - 1) >> 1
      if (AntreanKejadian.dulu(isi[induk], baru)) break
      isi[i] = isi[induk]
      i = induk
    }
    isi[i] = baru
  }

  ambil(): Kejadian | undefined {
    const { isi } = this
    const pertama = isi[0]
    const terakhir = isi.pop()
    if (!terakhir || !isi.length) return pertama
    let i = 0
    for (;;) {
      let anak = 2 * i + 1
      if (anak >= isi.length) break
      if (anak + 1 < isi.length && AntreanKejadian.dulu(isi[anak + 1], isi[anak])) anak++
      if (AntreanKejadian.dulu(terakhir, isi[anak])) break
      isi[i] = isi[anak]
      i = anak
    }
    isi[i] = terakhir
    return pertama
  }
}

interface Loket {
  /** menurut urutan buka */
  nomor: number
  sibuk: boolean
  antre: Perjalanan[]
}

/** Seorang penumpang selama berada di jalur keamanan. */
interface DiJalur {
  orang: Perjalanan
  bakiTersisa: number
  sudahDipindai: boolean
}

interface Jalur {
  nomor: number
  /** true = terisi */
  tempatBaki: boolean[]
  tempatAmbil: boolean[]
  jumlahBaki: number
  jumlahAmbil: number
  /** selesai melepas barang, menunggu ruang di ban depan X-ray sambil tetap menempati tempat baki */
  menungguBan: DiJalur[]
  /** satu isi per baki */
  banDepan: DiJalur[]
  diXray: number
  banKeluar: number
  memindai: boolean
  antrePindai: DiJalur[]
  antreAmbil: DiJalur[]
}

/** Lebar petak untuk menghitung kesibukan, detik. */
export const JEDA_SIBUK = 600
/** Membagi lama kerja dari a sampai b ke petak-petak waktu. */
export function bagiPetak(petak: number[], a: number, b: number): void {
  for (let i = Math.floor(a / JEDA_SIBUK); i * JEDA_SIBUK < b; i++) petak[i] = (petak[i] ?? 0) + Math.min(b, (i + 1) * JEDA_SIBUK) - Math.max(a, i * JEDA_SIBUK)
}

/** Saat check-in penerbangan orang ini tutup, detik. */
export const batasCheckin = (p: Parameter, s: Penumpang): number => s.berangkat - p.tutupCheckin * 60

const buatPerjalanan = (sifat: Penumpang): Perjalanan => ({
  sifat,
  antreCheckin: NaN,
  mulaiCheckin: NaN,
  turun: NaN,
  antreKeamanan: NaN,
  mulaiBaki: NaN,
  lepasBaki: NaN,
  mulaiAmbil: NaN,
  selesaiAmbil: NaN,
  gerbang: NaN,
  ditolak: false,
  mulaiPindaiKoper: NaN,
  mulaiSortir: NaN,
  tibaKereta: NaN,
  keretaBerangkat: NaN,
  koperTertinggal: false,
  loket: -1,
  jalur: -1,
  tempatBaki: -1,
  tempatAmbil: -1,
})

function tempati(tempat: boolean[]): number {
  const i = tempat.indexOf(false)
  tempat[i] = true
  return i
}

export function jalankan(p: Parameter, orang: Penumpang[] = buatPenumpang(p)): Pagi {
  const kejadian = new AntreanKejadian()
  const jadwalkan = (t: number, aksi: () => void) => kejadian.tambah(t, aksi)
  let kini = 0

  // ---------- check-in
  const semuaLoket = Array.from({ length: Math.max(...p.meja) }, (_, nomor): Loket => ({ nomor, sibuk: false, antre: [] }))
  const antreBersama: Perjalanan[] = []
  let mengantreCheckin = 0
  let antreCheckinMaks = 0
  let luasAntreCheckin = 0

  const buka = (l: Loket) => l.nomor < p.meja[Math.min(p.meja.length - 1, Math.floor(kini / DETIK_BLOK))]

  const panggilBerikut = (l: Loket) => {
    if (l.sibuk || !buka(l)) return
    const o = (p.antre === 'satu' ? antreBersama : l.antre).shift()
    if (!o) return
    mengantreCheckin--
    l.sibuk = true
    o.mulaiCheckin = kini
    o.loket = l.nomor
    o.ditolak = p.tutupCheckin > 0 && kini > batasCheckin(p, o.sifat)
    jadwalkan(kini + ((p.jarakLoket?.[l.nomor] ?? p.gantiOrang) + (o.ditolak ? p.tTolak : o.sifat.lamaCheckin)), () => selesaiCheckin(l, o))
  }

  const pilihLoket = (o: Perjalanan): Loket => {
    const terbuka = semuaLoket.filter(buka)
    if (p.antre === 'acak') return terbuka[Math.floor(o.sifat.u * terbuka.length)]
    let terbaik = terbuka[0]
    let paling = Infinity
    for (const l of terbuka) {
      const n = l.antre.length + (l.sibuk ? 1 : 0)
      if (n < paling) {
        paling = n
        terbaik = l
      }
    }
    return terbaik
  }

  const masukCheckin = (o: Perjalanan) => {
    if (Number.isNaN(o.antreCheckin)) o.antreCheckin = kini
    mengantreCheckin++
    if (p.antre === 'satu') {
      antreBersama.push(o)
      semuaLoket.forEach(panggilBerikut)
    } else {
      const l = pilihLoket(o)
      l.antre.push(o)
      panggilBerikut(l)
    }
    antreCheckinMaks = Math.max(antreCheckinMaks, mengantreCheckin)
  }

  const selesaiCheckin = (l: Loket, o: Perjalanan) => {
    l.sibuk = false
    if (o.ditolak) o.turun = kini
    else {
      turunKeKeamanan(o)
      jadwalkan(kini + p.banTurun / p.lajuBan, () => mesinKoper(o))
    }
    panggilBerikut(l)
  }

  /** Loket yang tutup menyelesaikan orang yang sedang dilayani; antreannya pindah ke loket lain. */
  const gantiJadwal = () => {
    for (const l of semuaLoket) {
      if (buka(l) || !l.antre.length) continue
      const pindah = l.antre.splice(0)
      mengantreCheckin -= pindah.length
      pindah.forEach(masukCheckin)
    }
    semuaLoket.forEach(panggilBerikut)
  }

  // ---------- eskalator: jeda minimum antar-orang
  const buatEskalator = (lama: number, tiba: (o: Perjalanan) => void) => {
    let kosongPada = 0
    return (o: Perjalanan) => {
      const naik = Math.max(kini, kosongPada)
      kosongPada = naik + p.eskalatorJeda
      jadwalkan(naik + lama, () => tiba(o))
    }
  }
  const eskalatorTurun = buatEskalator(p.jalan.turun, (o) => masukKeamanan(o))
  const eskalatorNaik = buatEskalator(p.jalan.naik + p.jalan.keGerbang, (o) => (o.gerbang = kini))

  const turunKeKeamanan = (o: Perjalanan) => {
    o.turun = kini
    jadwalkan(kini + p.jalan.keEskalator, () => eskalatorTurun(o))
  }

  // ---------- keamanan: tempat baki -> X-ray dan pindai badan -> ambil barang, dengan macet balik
  const semuaJalur = Array.from({ length: p.jalur }, (_, nomor): Jalur => ({
    nomor,
    tempatBaki: Array<boolean>(p.baki).fill(false),
    tempatAmbil: Array<boolean>(p.ambil).fill(false),
    jumlahBaki: 0,
    jumlahAmbil: 0,
    menungguBan: [],
    banDepan: [],
    diXray: 0,
    banKeluar: 0,
    memindai: false,
    antrePindai: [],
    antreAmbil: [],
  }))
  const antreKeamanan: Perjalanan[] = []
  /** banyaknya orang yang didahulukan di depan antrean */
  let didahulukan = 0
  let antreKeamananMaks = 0

  const masukKeamanan = (o: Perjalanan) => {
    o.antreKeamanan = kini
    if (p.prioritas && o.sifat.berangkat - kini < p.ambangMepet * 60) antreKeamanan.splice(didahulukan++, 0, o)
    else antreKeamanan.push(o)
    isiTempatBaki()
    antreKeamananMaks = Math.max(antreKeamananMaks, antreKeamanan.length)
  }

  const isiTempatBaki = () => {
    while (antreKeamanan.length) {
      let j: Jalur | undefined
      for (const x of semuaJalur) if (x.jumlahBaki < p.baki && (!j || x.jumlahBaki + x.banDepan.length < j.jumlahBaki + j.banDepan.length)) j = x
      if (!j) return
      const o = antreKeamanan.shift()!
      if (didahulukan) didahulukan--
      const jalur = j
      jalur.jumlahBaki++
      o.mulaiBaki = kini
      o.jalur = jalur.nomor
      o.tempatBaki = tempati(jalur.tempatBaki)
      jadwalkan(kini + p.jalan.keBaki + p.tLepas * o.sifat.lepas, () => {
        jalur.menungguBan.push({ orang: o, bakiTersisa: o.sifat.jumlahBaki, sudahDipindai: false })
        majukan(jalur)
      })
    }
  }

  const majukan = (j: Jalur) => {
    while (j.menungguBan.length) {
      const n = j.menungguBan[0].bakiTersisa
      if (j.banDepan.length + n > Math.max(p.penyangga, n)) break
      const d = j.menungguBan.shift()!
      j.jumlahBaki--
      j.tempatBaki[d.orang.tempatBaki] = false
      d.orang.lepasBaki = kini
      for (let i = 0; i < n; i++) j.banDepan.push(d)
      j.antrePindai.push(d)
    }
    jalankanXray(j)
    pindaiBadan(j)
    isiTempatBaki()
  }

  /** detik kerja X-ray di jalur pertama, per petak JEDA_SIBUK */
  const kerjaXray: number[] = []

  const jalankanXray = (j: Jalur) => {
    while (j.diXray < p.xray && j.banDepan.length && j.banKeluar + j.diXray < p.keluaran) {
      const d = j.banDepan.shift()!
      j.diXray++
      if (j.nomor === 0) bagiPetak(kerjaXray, kini, kini + p.tBaki * d.orang.sifat.baki)
      jadwalkan(kini + p.tBaki * d.orang.sifat.baki, () => {
        j.diXray--
        j.banKeluar++
        d.bakiTersisa--
        siapAmbil(j, d)
        majukan(j)
      })
    }
  }

  const pindaiBadan = (j: Jalur) => {
    if (j.memindai) return
    const d = j.antrePindai.shift()
    if (!d) return
    j.memindai = true
    jadwalkan(kini + p.tPindai + (d.orang.sifat.diraba ? p.tRaba : 0), () => {
      j.memindai = false
      d.sudahDipindai = true
      siapAmbil(j, d)
      pindaiBadan(j)
    })
  }

  /** Barang bisa diambil bila orang dan semua bakinya sudah lewat. */
  const siapAmbil = (j: Jalur, d: DiJalur) => {
    if (!d.sudahDipindai || d.bakiTersisa > 0) return
    j.antreAmbil.push(d)
    mulaiAmbil(j)
  }

  const mulaiAmbil = (j: Jalur) => {
    while (j.jumlahAmbil < p.ambil && j.antreAmbil.length) {
      const o = j.antreAmbil.shift()!.orang
      j.jumlahAmbil++
      o.mulaiAmbil = kini
      o.tempatAmbil = tempati(j.tempatAmbil)
      jadwalkan(kini + p.tAmbil * o.sifat.ambil, () => {
        j.jumlahAmbil--
        j.tempatAmbil[o.tempatAmbil] = false
        j.banKeluar -= o.sifat.jumlahBaki
        o.selesaiAmbil = kini
        jadwalkan(kini + p.jalan.keNaik, () => eskalatorNaik(o))
        mulaiAmbil(j)
        majukan(j)
      })
    }
  }

  // ---------- koper
  /** Beberapa pelayan yang sama dengan satu antrean. */
  const buatPelayan = (jumlah: number, lama: number, mulai: (o: Perjalanan) => void, selesai: (o: Perjalanan) => void) => {
    const antre: Perjalanan[] = []
    let sibuk = 0
    const layani = () => {
      while (sibuk < jumlah && antre.length) {
        const o = antre.shift()!
        sibuk++
        mulai(o)
        jadwalkan(kini + lama, () => {
          sibuk--
          selesai(o)
          layani()
        })
      }
    }
    return (o: Perjalanan) => {
      antre.push(o)
      layani()
    }
  }
  const tanpaCatatan = () => {}

  const kereta = p.terbang.map((): Perjalanan[] => [])
  const berangkatkanKereta = (penerbangan: number) => {
    for (const o of kereta[penerbangan]) o.keretaBerangkat = kini
    kereta[penerbangan].length = 0
  }
  const pemuat = buatPelayan(p.pemuat, p.tMuat, tanpaCatatan, (o) => {
    o.tibaKereta = kini
    const { berangkat, penerbangan } = o.sifat
    if (kini > berangkat - p.keretaTerakhir * 60) {
      o.koperTertinggal = true
      return
    }
    kereta[penerbangan].push(o)
    if (kereta[penerbangan].length >= p.isiKereta) berangkatkanKereta(penerbangan)
  })
  const sortir = (o: Perjalanan) => {
    o.mulaiSortir = kini
    jadwalkan(kini + p.banSortir / p.lajuBan, () => pemuat(o))
  }
  const periksaTangan = buatPelayan(p.pemeriksa, p.tPeriksa, tanpaCatatan, sortir)
  const mesinKoper = buatPelayan(
    p.mesinKoper,
    p.tMesin,
    (o) => (o.mulaiPindaiKoper = kini),
    (o) => (o.sifat.koperDiperiksa ? periksaTangan(o) : sortir(o)),
  )

  // ---------- jalan
  for (let blok = 1; blok < p.meja.length; blok++) jadwalkan(blok * DETIK_BLOK, gantiJadwal)
  // 0,001 dtk sesudah batas supaya koper yang selesai dimuat tepat pada batas masih ikut
  p.terbang.forEach((menit, i) => jadwalkan((menit - p.keretaTerakhir) * 60 + 0.001, () => berangkatkanKereta(i)))
  const perjalanan = orang.map(buatPerjalanan)
  for (const o of perjalanan) jadwalkan(o.sifat.tiba + p.jalan.masuk, () => (o.sifat.koper ? masukCheckin(o) : turunKeKeamanan(o)))

  for (let e = kejadian.ambil(); e; e = kejadian.ambil()) {
    luasAntreCheckin += mengantreCheckin * (e.t - kini)
    kini = e.t
    e.aksi()
  }
  return { perjalanan, antreCheckinMaks, antreKeamananMaks, luasAntreCheckin, kerjaXray, akhir: kini }
}
