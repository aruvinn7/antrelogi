/** Papan pos dan kalimat "Kenapa begini". Semuanya dihitung dari Hasil dan Kendali yang sedang berlaku. */
import { DETIK_BLOK } from '../mesin/jadwal'
import { aliranKeamanan, jamPetugasKendali, kebutuhanLoket } from '../mesin/turunan'
import { KENDALI_AWAL, type Hasil, type Kendali } from '../mesin/tipe'
import { angka, angkaMenit, hampirSamaJumlah, hampirSamaMenit, jam, orang, selisihBulat } from './format'
import type { PosTur } from './naskah'
import { BATAS, jamPetugasAwal, LOKET_JAM } from './simulator'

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
    // Jam tersibuk bisa sedikit melampaui aliran terbesarnya karena keacakan; yang tampil dibatasi supaya tidak terbaca salah hitung
    { nama: 'orang lewat per jam, sekitar', satuan: 'orang', ambil: (h) => Math.min(h.pos.keamanan.lewat, h.pos.keamanan.aliran) },
  ],
  koper: [
    { nama: 'menit sampai koper dimuat', satuan: 'menit', ambil: (h) => h.pos.koper.perjalanan },
    { nama: 'menit di antaranya menunggu', satuan: 'menit', ambil: (h) => h.pos.koper.menunggu },
    { nama: 'koper sepagi', satuan: 'orang', ambil: (h) => h.pos.koper.jumlah },
  ],
  gate: [
    { nama: 'penumpang terlambat', satuan: 'orang', ambil: (h) => h.terlambat },
    { nama: 'ditolak, check-in sudah tutup', satuan: 'orang', ambil: (h) => h.ditolak },
    { nama: 'jam menunggu, semua orang', satuan: 'orang', ambil: (h) => h.jamMenunggu },
  ],
}

/** Ambang: tunggu 5 dan 10 menit (untuk koper: menunggu bersama pemiliknya); terlambat 0,5% dan 1,25% dari semuanya. */
export const STATUS: Record<PosTur, (h: Hasil) => Status> = {
  // Dibanding bila semua loket dibuka
  datang: (h) => tingkat(Math.max(...kebutuhan(h)), LOKET_JAM.maks, LOKET_JAM.maks * 1.4),
  checkin: (h) => tingkat(h.tungguCheckin, 5, 10),
  jadwal: (h) => tingkat(kurangLoket(h).kurang, 0, 2),
  keamanan: (h) => tingkat(h.tungguKeamanan, 5, 10),
  koper: (h) => tingkat(h.pos.koper.menunggu, 5, 10),
  gate: (h) => tingkat(h.terlambat / h.penumpang, 0.005, 0.0125),
}

/** Arti Lancar, Padat, dan Macet tiap pos, sama dengan ambang di atas. */
export const ARTI_STATUS: Record<PosTur, string> = {
  datang: `Padat bila yang datang butuh lebih dari ${LOKET_JAM.maks} loket, yaitu semua yang ada. Macet bila butuh lebih dari ${angka(LOKET_JAM.maks * 1.4)}.`,
  checkin: 'Padat bila tunggu rata-rata lebih dari 5 menit, macet bila lebih dari 10 menit.',
  jadwal: 'Padat bila pada suatu saat loketnya kurang, macet bila kurang lebih dari 2.',
  keamanan: 'Padat bila tunggu rata-rata lebih dari 5 menit, macet bila lebih dari 10 menit. Batas ini sama dengan acuan asosiasi maskapai dunia (IATA).',
  koper: 'Padat bila koper rata-rata menunggu lebih dari 5 menit di antrean, macet bila lebih dari 10 menit.',
  gate: 'Padat bila lebih dari 5 dari 1.000 orang terlambat, macet bila lebih dari 12 dari 1.000.',
}

type Titik = 'checkin' | 'keamanan'
/**
 * Titik yang paling menahan. Satu-satunya penentu untuk kalimat sebab, tanda "Paling tersendat", dan saran Ruang tunggu, supaya ketiganya tidak bertentangan.
 * Dilihat dari antrean orang yang terlambat; bila tidak ada yang terlambat atau keduanya sama lama, dari tunggu semua orang.
 */
export function titikUtama(h: Hasil): Titik {
  const s = h.pos.sebabTerlambat
  const dariTerlambat = Math.round(h.terlambat) > 0 && !hampirSamaMenit(s.checkin, s.keamanan)
  const [c, k] = dariTerlambat ? [s.checkin, s.keamanan] : [h.tungguCheckin, h.tungguKeamanan]
  return k > c ? 'keamanan' : 'checkin'
}
/** Titik yang ditandai di papan; null bila antreannya lancar. */
export function tersendat(h: Hasil): Titik | null {
  const p = titikUtama(h)
  return STATUS[p](h) === 'lancar' ? null : p
}

const NAMA_TITIK = { checkin: 'check-in', keamanan: 'keamanan' } as const
const menitKe = (a: number, b: number) => `dari ${tulis('menit', a)} menjadi ${tulis('menit', b)} menit`
const menitAntre = (n: number) => (n < 1 ? '<1' : orang(n))
const nihil = (h: Hasil) => (h.terlambat === 0 ? 'Tidak ada yang terlambat di semua pagi simulasi.' : 'Hampir tidak ada yang terlambat.')

/** Kalimat di bawah angka utama: apa yang berubah, dan sebabnya. */
export function sebab(awal: Hasil, baru: Hasil, k: Kendali, berubah: boolean): string {
  if (Math.round(baru.terlambat) === 0) return nihil(baru)
  const utama = titikUtama(baru)
  const tertahan = `Yang terlambat mengantre rata-rata ${menitAntre(baru.pos.sebabTerlambat[utama])} menit di ${NAMA_TITIK[utama]}.`
  if (!berubah) return tertahan
  if (hampirSamaJumlah(awal.terlambat, baru.terlambat)) return `Hampir sama dengan kondisi awal. ${tertahan}`
  const turun = baru.terlambat < awal.terlambat
  const n = orang(selisihBulat(awal.terlambat, baru.terlambat))
  // "Tertolong" hanya bila orangnya sama banyak
  const beban = turun && k.penumpangPersen !== 100
  const hasil = !turun ? `${n} orang lagi terlambat` : beban ? `${n} orang lebih sedikit, dengan penumpang ${k.penumpangPersen}%` : `${n} orang tertolong`
  const geser = k.datangAwal ?? 0
  const datang = geser !== 0 && geser > 0 === turun ? `datang lebih ${turun ? 'awal' : 'mepet'}` : null
  const beda = (['checkin', 'keamanan'] as const).map((p) => (p === 'checkin' ? { p, a: awal.tungguCheckin, b: baru.tungguCheckin } : { p, a: awal.tungguKeamanan, b: baru.tungguKeamanan }))
  // Bila membaik: antrean yang paling banyak berkurang. Bila memburuk: antrean yang menahan orang terlambat
  const penyebab = beda
    .filter((x) => x.b < x.a === turun && !hampirSamaMenit(x.a, x.b) && (turun || x.p === utama))
    .sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a))[0]
  if (!penyebab) {
    if (!datang) return `${hasil}. ${tertahan}`
    const tetap = beda.every((x) => hampirSamaMenit(x.a, x.b))
    return `${hasil}${beban ? ' dan' : ', karena penumpang'} ${datang}.${tetap ? ' Antreannya sendiri hampir sama.' : ''}`
  }
  const pindah = turun && penyebab.p === 'checkin' && baru.tungguKeamanan > awal.tungguKeamanan && !hampirSamaMenit(awal.tungguKeamanan, baru.tungguKeamanan)
  const sisa = pindah ? ' Sebagian antreannya pindah ke keamanan.' : penyebab.p !== utama ? ` Sisanya tertahan di ${NAMA_TITIK[utama]}.` : ''
  return `${hasil}: tunggu ${NAMA_TITIK[penyebab.p]} ${menitKe(penyebab.a, penyebab.b)}${datang ? `, dan penumpang ${datang}` : ''}.${sisa}`
}

const daftar = (a: string[]) => (a.length < 3 ? a.join(' dan ') : `${a.slice(0, -1).join(', ')}, dan ${a.at(-1)}`)
/** Alat keamanan tambahan tampak gratis; kalimat ini mengakuinya. null bila tidak ada yang ditambah. */
export function catatanBiaya(k: Kendali): string | null {
  const tambah = [k.jalur > KENDALI_AWAL.jalur && 'jalur', k.baki > KENDALI_AWAL.baki && 'tempat baki', (k.xray ?? 1) > 1 && 'X-ray'].filter((x) => x !== false)
  if (!tambah.length) return null
  const isi = daftar(tambah)
  return `${isi[0]!.toUpperCase()}${isi.slice(1)} tambahan dianggap tidak butuh petugas baru, jadi biayanya belum terhitung.`
}
/** "36 jam petugas", ditambah lemburnya bila ada. `hasil` null selama masih dihitung. */
export function teksJamPetugas(k: Kendali, hasil: Hasil | null): string {
  const jam = `${angka(jamPetugasKendali(k))} jam petugas`
  return hasil?.jamLembur ? `${jam} + ${angka(hasil.jamLembur, 1)} jam lembur` : jam
}

/** Kapan antrean check-in terpanjang, dan sejak blok mana ia menumpuk karena yang datang melebihi kesanggupan; null bila tidak pernah melebihi. */
export function antreanCheckin(h: Hasil) {
  const tertinggi = h.grafik.reduce((a, b) => (b.checkin > a.checkin ? b : a))
  // Antrean yang sekarang dimulai sesudah terakhir kali hampir habis
  const kosong = h.grafik.filter((g) => g.menit < tertinggi.menit && g.checkin <= tertinggi.checkin * 0.1).at(-1)?.menit ?? 0
  const { berkoper } = datangPerJam(h)
  const sampai = Math.floor(tertinggi.menit / 30)
  let sejak: number | null = null
  for (let b = Math.floor(kosong / 30); b <= sampai && b < berkoper.length && sejak === null; b++) if (berkoper[b]! > h.pos.checkin.sanggup[b]!) sejak = b
  // Kelompok kecil bisa lebih dulu mengantre; saat itu kelebihannya bukan awal antreannya
  const saatSejak = sejak === null ? undefined : h.grafik.find((g) => g.menit === sejak! * 30)
  return { sejak, sudahPanjang: !!saatSejak && saatSejak.checkin >= tertinggi.checkin / 2, terpanjang: tertinggi.checkin, puncak: tertinggi.menit * 60 }
}

/** Alat yang ditambah satu lagi: berapa naiknya menurut tabel ALIRAN_JENUH. Di bawah 3% disebut hampir tidak menambah. */
export function saranKeamanan(k: Kendali): string {
  const xray = k.xray ?? 1
  const kini = aliranKeamanan({ ...k, xray })
  const alat = [
    ...(k.baki < BATAS.baki.maks ? [{ nama: 'satu tempat baki lagi', isi: aliranKeamanan({ ...k, xray, baki: k.baki + 1 }), sebab: ' karena bannya sering penuh' }] : []),
    ...(xray < 2 ? [{ nama: 'X-ray kedua', isi: aliranKeamanan({ ...k, xray: 2 }), sebab: '' }] : []),
  ]
  const kalimat = [
    ...alat.filter((a) => a.isi / kini >= 1.03).map((a) => `${a.nama} menaikkannya menjadi ${orang(a.isi)}`),
    ...alat.filter((a) => a.isi / kini < 1.03).map((a) => `${a.nama} hampir tidak menambahnya${a.sebab}`),
  ]
  if (!kalimat.length) kalimat.push(k.jalur < BATAS.jalur.maks ? 'yang masih bisa ditambah hanya jalurnya' : 'semua alatnya sudah terpasang')
  const isi = kalimat.join(', ')
  return `${isi[0]!.toUpperCase()}${isi.slice(1)}.`
}

/** "Kenapa begini": satu atau dua kalimat dari keadaan yang sedang berlaku. */
export const KENAPA: Record<PosTur, (h: Hasil, k: Kendali) => string> = {
  datang(h) {
    const { berkoper: datang } = datangPerJam(h)
    const { sanggup } = h.pos.checkin
    const i = puncak(datang.map((d, b) => d - sanggup[b]!))
    if (datang[i]! > sanggup[i]!) return `Pukul ${jamBlok(i)} datang ${orang(datang[i]!)} orang berkoper per jam, loketnya hanya sanggup ${orang(sanggup[i]!)}. Selisihnya menjadi antrean.`
    const p = puncak(datang)
    return `Saat tersibuk pun, pukul ${jamBlok(p)}, datang ${orang(datang[p]!)} orang berkoper per jam dan loketnya sanggup ${orang(sanggup[p]!)}. Antreannya tidak terus menumpuk.`
  },
  checkin(h, k) {
    const { sejak, sudahPanjang, terpanjang, puncak: detik } = antreanCheckin(h)
    const adil = k.antrean === 'satu' ? 'Satu antrean tidak menambah kesanggupan, tetapi tidak ada yang didahului.' : `${orang(h.disalipPersen)} dari 100 orang didahului yang datang belakangan.`
    if (Math.round(terpanjang) === 0) return `Hampir tidak ada antrean, karena loketnya selalu cukup. ${adil}`
    const isi = sudahPanjang
      ? `Antrean terpanjang ${orang(terpanjang)} orang, pukul ${jam(detik)}, lalu loketnya mulai mengejar.`
      : sejak === null
      ? `Antrean terpanjang ${orang(terpanjang)} orang, pukul ${jam(detik)}. Saat itu yang datang tidak melebihi kesanggupan loket, jadi antreannya tidak terus menumpuk.`
      : `Antrean menumpuk sejak pukul ${jamBlok(sejak)}, saat yang datang melebihi kesanggupan loket. Terpanjang ${orang(terpanjang)} orang, pukul ${jam(detik)}, lalu loketnya mulai mengejar.`
    return `${isi} ${adil}`
  },
  jadwal(h, k) {
    const { blok, kurang, butuh, buka } = kurangLoket(h)
    const beda = jamPetugasKendali(k) - jamPetugasAwal
    const biaya = beda ? ` Jam petugasnya ${angka(Math.abs(beda))} jam lebih ${beda > 0 ? 'banyak' : 'sedikit'} daripada awal.` : ''
    const asal = k.jadwal === 'gelombang' && (k.datangAwal ?? 0) !== 0 ? ' Jadwal ini disusun untuk jam datang biasa.' : ''
    if (!kurang) return `Setiap saat loketnya cukup untuk yang datang.${biaya}${asal}`
    // Tuasnya per jam, jadi kedua setengah jamnya harus berlebih
    const butuhSemua = kebutuhan(h)
    const berlebih = h.pos.checkin.loket.some((n, b) => b % 2 === 0 && n > 1 && n > Math.max(butuhSemua[b]!, butuhSemua[b + 1]!))
    return `Pukul ${jamBlok(blok)} butuh ${orang(butuh)} loket, yang buka ${orang(buka)}. ${buka >= LOKET_JAM.maks ? 'Semua loket sudah buka, jadi sebagian orang tetap mengantre.' : berlebih ? 'Pindahkan petugas dari jam yang loketnya berlebih.' : 'Tidak ada jam yang loketnya berlebih, jadi petugasnya perlu ditambah.'}${biaya}${asal}`
  },
  keamanan(h, k) {
    const { aliran, tiba } = h.pos.keamanan
    const ramai = 2 * Math.max(...tiba)
    const lancar = STATUS.keamanan(h) === 'lancar'
    const awalan = `Paling banyak ${orang(aliran)} orang per jam bisa lewat`
    if (lancar && ramai <= aliran) return `${awalan}, sedangkan saat tersibuk tiba ${orang(ramai)}. Karena itu antreannya pendek.`
    return `${awalan}, ${ramai > aliran ? 'padahal' : 'dan'} saat tersibuk tiba ${orang(ramai)}.${lancar ? ' Kelebihannya sebentar, jadi antreannya masih pendek.' : ''} ${saranKeamanan(k)}`
  },
  koper(h, k) {
    const { menunggu, keKereta } = h.pos.koper
    const isi = `Dari loket ke kereta hanya sekitar ${orang(keKereta)} menit. Sebelum itu koper menunggu bersama pemiliknya di antrean, rata-rata ${tulis('menit', menunggu)} menit.`
    if (menunggu <= Math.max(5, keKereta)) return `${isi} Antreannya sudah singkat.`
    return `${isi} ${k.ban === 2 ? 'Yang memendekkannya adalah loket, bukan ban.' : 'Ban yang lebih cepat hanya sedikit menolong.'}`
  },
  gate(h, k) {
    const s = h.pos.sebabTerlambat
    if (Math.round(h.terlambat) === 0) return `${nihil(h)} Tunggu rata-rata ${tulis('menit', h.tungguCheckin)} menit di check-in dan ${tulis('menit', h.tungguKeamanan)} menit di keamanan.`
    if (hampirSamaMenit(s.checkin, s.keamanan)) return `Yang terlambat tertahan hampir sama lamanya di check-in dan keamanan, sekitar ${menitAntre(s[titikUtama(h)])} menit. Keduanya perlu dilonggarkan.`
    const a = titikUtama(h), b = a === 'checkin' ? 'keamanan' : 'checkin'
    const penuh = a === 'checkin' ? h.pos.checkin.loket.every((n) => n >= LOKET_JAM.maks) : k.jalur >= BATAS.jalur.maks && k.baki >= BATAS.baki.maks && k.xray === 2
    const saran = !penuh ? `Longgarkan ${NAMA_TITIK[a]} lebih dulu.` : a === 'checkin' ? 'Semua loket sudah buka sepanjang pagi.' : 'Semua alat keamanan sudah terpasang.'
    return `Yang terlambat mengantre rata-rata ${menitAntre(s[a])} menit di ${NAMA_TITIK[a]} dan ${menitAntre(s[b])} menit di ${NAMA_TITIK[b]}. ${saran}`
  },
}
