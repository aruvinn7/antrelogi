/** Keadaan bersama antarmuka. WadahAdegan meneruskannya ke adegan 3D lewat PropsAdegan. */
import type { Musim } from './adegan/tipe'
import { create } from 'zustand'
import { buatNaskah, type BagianMetode, type OpsiSakelar, type Lantai, type PosId, type PosTur } from './konten/naskah'
import { kendaliAwal, samaKendali } from './konten/simulator'
import { temuan } from './konten/temuan'
import { KENDALI_AWAL, type Coba, type Hasil, type Kendali, type Rekaman } from './mesin/tipe'

export type Halaman = 'tur' | 'simulator' | 'metodologi'
/** 'denah' = memakai denah 2D (pilihan pengunjung, atau adegan belum ada) */
export type Mode3d = 'memuat' | 'siap' | 'gagal' | 'denah'
export type StatusMesin = 'siap' | 'menghitung' | 'gagal'
export type SisiSimulator = 'awal' | 'rancangan'

export interface Keadaan {
  halaman: Halaman
  /** bagian metodologi yang diminta tautan */
  bagian: BagianMetode | null
  /** halaman terakhir yang memperlihatkan terminal; metodologi menutup kembali ke sini */
  terminal: Exclude<Halaman, 'metodologi'>
  /** pos aktif di tur maupun simulator; di simulator 'ringkasan' berarti ikhtisar */
  pos: PosId
  /** pos tur yang terakhir dibuka, tujuan tombol Tur dari ikhtisar simulator */
  posTur: PosId
  lantai: Lantai
  musim: Musim
  /** jawaban pengunjung atas pertanyaan bentuk antrean; null = belum menjawab */
  tebakan: number | 'lewati' | null
  /** id OpsiSakelar yang dipilih di tiap pos */
  sakelar: Partial<Record<PosTur, string>>

  /** rancangan pengunjung; bertahan saat berpindah mode, pos, dan halaman */
  kendali: Kendali
  riwayat: Kendali[]
  /** tantangan yang sedang dikerjakan */
  tantangan: string | null
  /** kondisi mana yang diputar adegan di simulator */
  sisi: SisiSimulator
  hasilAwal: Hasil | null
  hasil: Hasil | null
  /** kendali yang menghasilkan `hasil`; beda dengan `kendali` berarti hasil sudah usang */
  hasilUntuk: Kendali | null
  statusHasil: StatusMesin

  /** satu pagi contoh yang sedang diputar; null selama belum dihitung */
  rekaman: Rekaman | null
  statusRekaman: StatusMesin
  /** pagi yang sama pada kondisi awal, untuk garis pembanding dan "tadinya" */
  rekamanAwal: Rekaman | null
  /** detik sejak 04.00, diperbarui sekitar 10 kali per detik; adegan membaca `jamAdegan` yang tepat tiap bingkai */
  jam: number
  jeda: boolean
  /** pos yang jamnya menunggu dipindahkan ke momen pembukanya; diselesaikan src/ui/bukti.ts begitu rekamannya siap */
  bukti: PosTur | null
  gerakDikurangi: boolean

  mode3d: Mode3d
  /** pintasan huruf dan angka menyala */
  pintasan: boolean
  /** pemberitahuan singkat, juga dibacakan pembaca layar */
  pesan: string | null
}

const gerakDikurangi = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const JAM_PEMBUKA = 6600 // 05.50, saat paling ramai

const KUNCI_MUSIM = 'antrelogi-musim'
function bacaMusim(): Musim {
  try {
    return localStorage.getItem(KUNCI_MUSIM) === 'gugur' ? 'gugur' : 'semi'
  } catch {
    return 'semi'
  }
}

export const keadaanAwal: Keadaan = {
  halaman: 'tur', bagian: null, terminal: 'tur', pos: 'ringkasan', posTur: 'ringkasan', lantai: 'keduanya', musim: bacaMusim(), tebakan: null, sakelar: {},
  kendali: KENDALI_AWAL, riwayat: [], tantangan: null, sisi: 'awal', hasilAwal: null, hasil: null, hasilUntuk: null, statusHasil: 'siap',
  rekaman: null, statusRekaman: 'siap', rekamanAwal: null, jam: JAM_PEMBUKA, jeda: gerakDikurangi, bukti: null, gerakDikurangi,
  mode3d: 'memuat', pintasan: true, pesan: null,
}

export const gunakanKeadaan = create<Keadaan>()(() => keadaanAwal)
export const naskah = buatNaskah(temuan)
/** Objek tetap yang diubah di tempat oleh pemutar (PropsAdegan.jam). laju 0 = berhenti. */
export const jamAdegan = { t: keadaanAwal.jam, laju: 0 }
gunakanKeadaan.subscribe((s, lama) => {
  if (s.jam !== lama.jam) jamAdegan.t = s.jam
})
const atur = gunakanKeadaan.setState
const baca = gunakanKeadaan.getState

/** Pilihan tur yang sedang diputar di sebuah pos. */
export const opsiTur = (s: Keadaan, pos: PosId = s.pos): OpsiSakelar | undefined => {
  if (pos === 'ringkasan') return undefined
  const { sakelar } = naskah.pos[pos].coba
  return sakelar.find((o) => o.id === s.sakelar[pos]) ?? sakelar[0]
}
/** Kondisi yang harus direkam untuk adegan sekarang. Rujukannya tetap selama kondisinya sama. */
export function kondisiAdegan(s: Keadaan): { kendali: Kendali; coba?: Coba } {
  if (s.terminal === 'simulator') return { kendali: s.sisi === 'awal' ? KENDALI_AWAL : s.kendali }
  return opsiTur(s) ?? { kendali: KENDALI_AWAL }
}
/** Tulisan "Memutar: ..." di bilah waktu. */
export const namaKondisi = (s: Keadaan) => (s.terminal === 'simulator' ? (s.sisi === 'awal' || kendaliAwal(s.kendali) ? 'kondisi awal' : 'rancanganmu') : (opsiTur(s)?.label ?? 'kondisi awal'))
/** Kondisi satu pilihan tur sebagai isian simulator. */
export const kendaliOpsi = (o: OpsiSakelar): Kendali => ({ ...o.kendali, ...o.coba })

const lantaiPos = (pos: PosId): Lantai => (pos === 'ringkasan' ? 'keduanya' : naskah.pos[pos].lantai)

/** Membuka satu pos TUR. */
export function bukaPos(pos: PosId) {
  const { halaman, terminal, pos: lama, gerakDikurangi: jeda } = baca()
  if (halaman === 'tur' && lama === pos) return
  const dasar = { halaman: 'tur', terminal: 'tur', pos, posTur: pos, bagian: null } as const
  // Kembali dari metodologi ke pos yang sama memulihkan keadaannya
  if (lama === pos && terminal === 'tur') atur(dasar)
  else if (pos === 'ringkasan') atur({ ...dasar, lantai: 'keduanya', bukti: null, jam: JAM_PEMBUKA, jeda })
  else atur({ ...dasar, lantai: lantaiPos(pos), bukti: pos, jeda })
}
/** Membuka ikhtisar atau satu pos SIMULATOR. Jamnya tetap, supaya akibat pengaturan dibandingkan pada saat yang sama. */
export function bukaSimulator(pos: PosId = 'ringkasan', kendali?: Kendali) {
  const s = baca()
  const ganti = kendali && !samaKendali(kendali, s.kendali)
  const k = ganti ? kendali : s.kendali
  atur({
    halaman: 'simulator', terminal: 'simulator', pos, bagian: null, bukti: null,
    ...(s.pos === pos ? {} : { lantai: lantaiPos(pos) }),
    ...(ganti || s.terminal !== 'simulator' ? { sisi: kendaliAwal(k) ? 'awal' : 'rancangan' } as const : {}),
    ...(ganti ? { kendali, riwayat: [...s.riwayat.slice(-49), s.kendali] } : {}),
  })
  if (ganti && !kendaliAwal(s.kendali)) beriPesan('Rancangan sebelumnya bisa dikembalikan dengan Urungkan.')
}
export const bukaMetodologi = (bagian: BagianMetode | null) => atur({ halaman: 'metodologi', bagian })

export const tebak = (tebakan: number | 'lewati') => atur({ tebakan })
/** Mengulang momen pos dari awal. */
export const putarBukti = (pos: PosTur) => atur({ bukti: pos })
/** Jamnya tetap, supaya kondisi yang berbeda dibandingkan pada saat yang sama. Koper diikuti lagi dari awal; pilihan saat memindahkan jamnya. */
export function aturSakelar(pos: PosTur, id: string) {
  const saat = naskah.pos[pos].coba.sakelar.find((o) => o.id === id)?.jam
  atur((s) => ({ sakelar: { ...s.sakelar, [pos]: id }, ...(saat === undefined ? {} : { jam: saat, bukti: null }), ...(pos === 'koper' ? { bukti: pos } : {}) }))
}
export const aturLantai = (lantai: Lantai) => atur({ lantai })
export function aturMusim(musim: Musim) {
  atur({ musim })
  try {
    localStorage.setItem(KUNCI_MUSIM, musim)
  } catch {
    /* penyimpanan diblokir: hanya berlaku selama halaman terbuka */
  }
}

const sisiUntuk = (k: Kendali): SisiSimulator => (kendaliAwal(k) ? 'awal' : 'rancangan')
let gerakan = { nama: '', saat: 0 }
/** Perubahan beruntun dengan `gerak` yang sama (satu tarikan) menjadi satu langkah Urungkan. */
export function ubahKendali(ubah: Partial<Kendali>, gerak = '') {
  const { kendali, riwayat } = baca()
  const baru = { ...kendali, ...ubah }
  if (samaKendali(baru, kendali)) return
  const kini = performance.now()
  const lanjut = gerak !== '' && gerakan.nama === gerak && kini - gerakan.saat < 1200 && riwayat.length > 0
  gerakan = { nama: gerak, saat: kini }
  atur({ kendali: baru, riwayat: lanjut ? riwayat : [...riwayat.slice(-49), kendali], sisi: sisiUntuk(baru) })
}
export function urungkan() {
  const { riwayat } = baca()
  const kendali = riwayat.at(-1)
  gerakan.nama = ''
  if (kendali) atur({ kendali, riwayat: riwayat.slice(0, -1), sisi: sisiUntuk(kendali) })
}
/** Mengganti seluruh rancangan. Yang lama masuk riwayat Urungkan. */
export function mulaiDari(kendali: Kendali, tantangan: string | null = null) {
  atur({ tantangan })
  ubahKendali({ xray: 1, ban: 1, datangAwal: 0, ...kendali })
}
export const aturSisi = (sisi: SisiSimulator) => atur({ sisi })

/** aktif selama penunjuk jam dipegang: adegan ikut langsung, tanpa memudar di tiap langkah */
export const seret = { aktif: false }
/** Pindah ke jam lain. */
export const geserJam = (jam: number) => atur({ jam, bukti: null })
export function jedaAtauPutar() {
  const { jeda, jam, rekaman } = baca()
  atur(jeda && jam >= akhirJam(rekaman) ? { jeda: false, jam: 0 } : { jeda: !jeda })
}
/** Pukul 10.00, atau lebih bila antreannya belum habis. */
export const akhirJam = (r: Rekaman | null) => Math.max(21600, Math.ceil((r?.akhir ?? 0) / 60) * 60)

export const aturMode3d = (mode3d: Mode3d) => atur({ mode3d })
/** Pesan yang masih tampil tidak ditimpa, melainkan disambung. */
export const beriPesan = (pesan: string) => atur((s) => ({ pesan: s.pesan && !s.pesan.includes(pesan) ? `${s.pesan} ${pesan}` : pesan }))
/** 'hilang' = konteks WebGL putus: Panggung tetap terpasang dan memulihkan diri, kerangka tampil lagi. Alasan lain final: denah 2D. */
export function adeganGagal(alasan: 'webgl' | 'muat' | 'hilang') {
  if (alasan === 'hilang') return aturMode3d('memuat')
  aturMode3d('gagal')
  beriPesan('Browser ini tidak bisa menampilkan 3D. Denah 2D memakai angka yang sama.')
}
