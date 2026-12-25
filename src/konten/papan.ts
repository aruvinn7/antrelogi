/** Papan pos dan kalimat "Kenapa begini". Semuanya dihitung dari Hasil dan Kendali yang sedang berlaku. */
import { DETIK_BLOK } from '../mesin/jadwal'
import { jamPetugasKendali, kebutuhanLoket } from '../mesin/turunan'
import type { Hasil, Kendali } from '../mesin/tipe'
import { angka, angkaMenit, hampirSamaJumlah, hampirSamaMenit, jam, orang, selisihBulat } from './format'
import type { PosTur } from './naskah'
import { jamPetugasAwal, LOKET_JAM } from './simulator'

export type Status = 'lancar' | 'padat' | 'macet'
export const NAMA_STATUS: Record<Status, string> = { lancar: 'Lancar', padat: 'Padat', macet: 'Macet' }

const tingkat = (n: number, padat: number, macet: number): Status => (n > macet ? 'macet' : n > padat ? 'padat' : 'lancar')
/** Indeks isian terbesar. */
export const puncak = (a: readonly number[]) => a.reduce((p, v, i) => (v > a[p]! ? i : p), 0)
export const jamBlok = (i: number) => jam(i * DETIK_BLOK)

/** Isian datang dihitung per setengah jam; semua yang tampil per jam. */
export const datangPerJam = (h: Hasil) => ({ semua: h.pos.datang.semua.map((n) => n * 2), berkoper: h.pos.datang.berkoper.map((n) => n * 2) })
/** Loket yang dibutuhkan tiap setengah jam supaya semua yang datang langsung dilayani. */
export const kebutuhan = (h: Hasil) => datangPerJam(h).berkoper.map(kebutuhanLoket)
/** Kekurangan loket paling besar sepanjang pagi. */
export function kurangLoket(h: Hasil) {
  const butuh = kebutuhan(h)
  const kurang = butuh.map((b, i) => b - h.pos.checkin.loket[i]!)
  const blok = puncak(kurang)
  return { blok, kurang: Math.max(0, kurang[blok]!), butuh: butuh[blok]!, buka: h.pos.checkin.loket[blok]! }
}
export const LANGKAH_AMAN = [
  { id: 'baki', nama: 'Menyiapkan baki' },
  { id: 'xray', nama: 'X-ray' },
  { id: 'ambil', nama: 'Mengambil barang' },
] as const
export const langkahTersempit = (h: Hasil) => LANGKAH_AMAN.reduce((a, l) => (h.pos.keamanan.sanggup[l.id] < h.pos.keamanan.sanggup[a.id] ? l : a))
const berkoper = (h: Hasil) => h.pos.datang.berkoper.reduce((a, b) => a + b, 0)

export type Satuan = 'menit' | 'orang' | 'persen'
export const tulis = (satuan: Satuan, n: number) => (satuan === 'menit' ? (n < 1 ? '<1' : angkaMenit(n)) : satuan === 'persen' ? `${orang(n)}%` : orang(n))
export interface Ukuran {
  nama: string
  satuan: Satuan
  ambil: (h: Hasil) => number
}
/** Dua atau tiga angka tiap pos; yang pertama tampil di papan. */
export const UKURAN: Record<PosTur, [Ukuran, ...Ukuran[]]> = {
  datang: [
    { nama: 'orang per jam, saat tersibuk', satuan: 'orang', ambil: (h) => Math.max(...datangPerJam(h).semua) },
    { nama: 'penumpang sepagi', satuan: 'orang', ambil: (h) => h.penumpang },
    { nama: 'berkoper, perlu ke loket', satuan: 'orang', ambil: berkoper },
  ],
  checkin: [
    { nama: 'menit menunggu', satuan: 'menit', ambil: (h) => h.tungguCheckin },
    { nama: 'menit, tunggu terlama', satuan: 'menit', ambil: (h) => h.pos.checkin.tungguMaks },
    { nama: 'dari 100 orang didahului', satuan: 'orang', ambil: (h) => h.disalipPersen },
  ],
  jadwal: [
    { nama: 'loket kurang, saat tersibuk', satuan: 'orang', ambil: (h) => kurangLoket(h).kurang },
    { nama: 'menit menunggu check-in', satuan: 'menit', ambil: (h) => h.tungguCheckin },
    { nama: 'waktu petugas terpakai', satuan: 'persen', ambil: (h) => h.pos.checkin.terpakai * 100 },
  ],
  keamanan: [
    { nama: 'menit menunggu', satuan: 'menit', ambil: (h) => h.tungguKeamanan },
    { nama: 'menit, 5 dari 100 lebih lama', satuan: 'menit', ambil: (h) => h.pos.keamanan.tungguP95 },
    // Jam tersibuk bisa sedikit melampaui rata-rata kesanggupannya karena keacakan; yang tampil dibatasi supaya tidak terbaca salah hitung
    { nama: 'orang lewat per jam, sekitar', satuan: 'orang', ambil: (h) => Math.min(h.pos.keamanan.lewat, h.pos.keamanan.sanggup[langkahTersempit(h).id]) },
  ],
  koper: [
    { nama: 'koper tertinggal', satuan: 'orang', ambil: (h) => h.koperTertinggal },
    { nama: 'koper sepagi', satuan: 'orang', ambil: (h) => h.pos.koper.jumlah },
  ],
  gate: [
    { nama: 'penumpang terlambat', satuan: 'orang', ambil: (h) => h.terlambat },
    { nama: 'penumpang sepagi', satuan: 'orang', ambil: (h) => h.penumpang },
  ],
}

/** Ambang: tunggu 5 dan 10 menit; koper 1% dan 4%; terlambat 0,5% dan 1,25% dari semuanya. */
export const STATUS: Record<PosTur, (h: Hasil) => Status> = {
  // Dibanding bila semua loket dibuka
  datang: (h) => tingkat(Math.max(...kebutuhan(h)), LOKET_JAM.maks, LOKET_JAM.maks * 1.4),
  checkin: (h) => tingkat(h.tungguCheckin, 5, 10),
  jadwal: (h) => tingkat(kurangLoket(h).kurang, 0, 2),
  keamanan: (h) => tingkat(h.tungguKeamanan, 5, 10),
  koper: (h) => tingkat(h.koperTertinggal / h.pos.koper.jumlah, 0.01, 0.04),
  gate: (h) => tingkat(h.terlambat / h.penumpang, 0.005, 0.0125),
}

/** Tempat orang paling lama mengantre; null bila keduanya lancar. */
export function tersendat(h: Hasil): 'checkin' | 'keamanan' | null {
  const p = h.tungguKeamanan > h.tungguCheckin ? 'keamanan' : 'checkin'
  return STATUS[p](h) === 'lancar' ? null : p
}

const NAMA_TITIK = { checkin: 'check-in', keamanan: 'keamanan' } as const
const menitKe = (a: number, b: number) => `dari ${tulis('menit', a)} menjadi ${tulis('menit', b)} menit`

/** Kalimat di bawah angka utama: apa yang berubah, dan sebabnya. */
export function sebab(awal: Hasil, baru: Hasil, k: Kendali, berubah: boolean): string {
  const utama = baru.pos.sebabTerlambat.checkin >= baru.pos.sebabTerlambat.keamanan ? 'checkin' : 'keamanan'
  if (Math.round(baru.terlambat) === 0) return 'Tidak ada yang terlambat. Semua antrean selesai sebelum gate ditutup.'
  const tertahan = `Rata-rata mereka mengantre ${orang(baru.pos.sebabTerlambat[utama])} menit di ${NAMA_TITIK[utama]}.`
  if (!berubah) return tertahan
  if (hampirSamaJumlah(awal.terlambat, baru.terlambat)) return `Hampir sama dengan kondisi awal. ${tertahan}`
  const turun = baru.terlambat < awal.terlambat
  const n = orang(selisihBulat(awal.terlambat, baru.terlambat))
  const hasil = turun ? `${n} orang tertolong` : `${n} orang lagi terlambat`
  // Titik yang tunggunya paling banyak berubah searah dengan hasilnya
  const beda = (['checkin', 'keamanan'] as const)
    .map((p) => ({ p, a: p === 'checkin' ? awal.tungguCheckin : awal.tungguKeamanan, b: p === 'checkin' ? baru.tungguCheckin : baru.tungguKeamanan }))
    .filter((x) => x.b < x.a === turun && !hampirSamaMenit(x.a, x.b))
    .sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a))[0]
  if (!beda) return (k.datangAwal ?? 0) !== 0 ? `${hasil}, karena penumpang datang lebih ${turun ? 'awal' : 'mepet'}. Antreannya sendiri hampir sama.` : `${hasil}. ${tertahan}`
  const lain = beda.p === 'checkin' && turun && baru.tungguKeamanan > awal.tungguKeamanan && !hampirSamaMenit(awal.tungguKeamanan, baru.tungguKeamanan)
  return `${hasil}: tunggu ${NAMA_TITIK[beda.p]} ${menitKe(beda.a, beda.b)}.${lain ? ' Sebagian antreannya pindah ke keamanan.' : ''}`
}

/** "Kenapa begini": satu atau dua kalimat dari keadaan yang sedang berlaku. */
export const KENAPA: Record<PosTur, (h: Hasil, k: Kendali) => string> = {
  datang(h) {
    const { berkoper: datang } = datangPerJam(h)
    const { sanggup } = h.pos.checkin
    const i = puncak(datang.map((d, b) => d - sanggup[b]!))
    if (datang[i]! > sanggup[i]!) return `Pukul ${jamBlok(i)} datang ${orang(datang[i]!)} orang berkoper per jam, loketnya hanya sanggup ${orang(sanggup[i]!)}. Selisihnya menjadi antrean.`
    const p = puncak(datang)
    return `Saat tersibuk pun, pukul ${jamBlok(p)}, datang ${orang(datang[p]!)} orang berkoper per jam dan loketnya sanggup ${orang(sanggup[p]!)}. Antreannya tidak sempat menumpuk.`
  },
  checkin(h, k) {
    const g = h.grafik.reduce((a, b) => (b.checkin > a.checkin ? b : a))
    const isi = `Antrean terpanjang ${orang(g.checkin)} orang, pukul ${jam(g.menit * 60)}, saat yang datang melebihi kesanggupan loket.`
    return k.antrean === 'satu' ? `${isi} Satu antrean tidak menambah kesanggupan, tetapi tidak ada yang didahului.` : `${isi} ${orang(h.disalipPersen)} dari 100 orang didahului yang datang belakangan.`
  },
  jadwal(h, k) {
    const { blok, kurang, butuh, buka } = kurangLoket(h)
    const beda = jamPetugasKendali(k) - jamPetugasAwal
    const biaya = beda ? ` Jam petugasnya ${angka(Math.abs(beda))} jam lebih ${beda > 0 ? 'banyak' : 'sedikit'} daripada awal.` : ''
    if (!kurang) return `Setiap saat loketnya cukup untuk yang datang.${biaya}`
    return `Pukul ${jamBlok(blok)} butuh ${orang(butuh)} loket, yang buka ${orang(buka)}. ${buka >= LOKET_JAM.maks ? 'Semua loket sudah buka, jadi sebagian orang tetap mengantre.' : 'Pindahkan petugas dari jam yang loketnya berlebih.'}${biaya}`
  },
  keamanan(h) {
    const s = langkahTersempit(h)
    const { sanggup } = h.pos.keamanan
    const ramai = Math.max(...datangPerJam(h).semua)
    const lain = LANGKAH_AMAN.filter((l) => l.id !== s.id).reduce((a, l) => (sanggup[l.id] > sanggup[a.id] ? l : a))
    const awalan = `Langkah paling lambat: ${kecil(s.nama)}, ${orang(sanggup[s.id])} orang per jam.`
    return sanggup[s.id] >= ramai
      ? `${awalan} Itu masih di atas kedatangan tersibuk, ${orang(ramai)} per jam, jadi antreannya pendek.`
      : `${awalan} Menambah ${lain.id === 'xray' ? 'X-ray' : lain.id === 'baki' ? 'tempat baki' : 'tempat ambil barang'} tidak menolong, karena sudah sanggup ${orang(sanggup[lain.id])}.`
  },
  koper(h) {
    const { menunggu, dikerjakan } = h.pos.koper
    const isi = `Satu koper menunggu ${tulis('menit', menunggu)} menit bersama pemiliknya, lalu dikerjakan ${tulis('menit', dikerjakan)} menit.`
    return menunggu > dikerjakan ? `${isi} Ban yang lebih cepat hanya memotong bagian yang pendek.` : `${isi} Antrean check-in sudah bukan bagian terlamanya.`
  },
  gate(h) {
    const { checkin, keamanan } = h.pos.sebabTerlambat
    if (Math.round(h.terlambat) === 0) return 'Tidak ada yang terlambat. Semua antrean selesai sebelum gate ditutup.'
    const [a, b] = checkin >= keamanan ? (['checkin', 'keamanan'] as const) : (['keamanan', 'checkin'] as const)
    const n = { checkin, keamanan }
    return hampirSamaMenit(checkin, keamanan)
      ? `Yang terlambat tertahan sama lamanya di check-in dan keamanan, sekitar ${orang(checkin)} menit. Keduanya perlu dilonggarkan.`
      : `Yang terlambat mengantre rata-rata ${orang(n[a])} menit di ${NAMA_TITIK[a]} dan ${orang(n[b])} menit di ${NAMA_TITIK[b]}. Longgarkan ${NAMA_TITIK[a]} lebih dulu.`
  },
}
const kecil = (s: string) => (s === 'X-ray' ? s : s.toLowerCase())
