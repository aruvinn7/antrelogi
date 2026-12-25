/** Keadaan bersama antarmuka. WadahAdegan meneruskannya ke adegan 3D lewat PropsAdegan. */
import type { Musim } from './adegan/tipe'
import { create } from 'zustand'
import { buatNaskah, type BagianMetode, type Lantai, type PosId, type PosTur } from './konten/naskah'
import { samaKendali } from './konten/simulator'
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
  /** pos aktif; adegan mengarahkan kamera ke sini saat halaman = 'tur' */
  pos: PosId
  lantai: Lantai
  musim: Musim
  /** indeks pilihan pengunjung, atau 'lewati' */
  tebakan: Partial<Record<PosTur, number | 'lewati'>>
  /** id OpsiSakelar yang dipilih di tiap pos */
  sakelar: Partial<Record<PosTur, string>>

  kendali: Kendali
  riwayat: Kendali[]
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
  halaman: 'tur', bagian: null, pos: 'ringkasan', lantai: 'keduanya', musim: bacaMusim(), tebakan: {}, sakelar: {},
  kendali: KENDALI_AWAL, riwayat: [], sisi: 'awal', hasilAwal: null, hasil: null, hasilUntuk: null, statusHasil: 'siap',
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

/** Kondisi yang harus direkam untuk adegan sekarang. Rujukannya tetap selama kondisinya sama. */
export function kondisiAdegan(s: Keadaan): { kendali: Kendali; coba?: Coba } {
  if (s.halaman === 'simulator') return { kendali: s.sisi === 'awal' ? KENDALI_AWAL : s.kendali }
  const opsi = s.pos === 'ringkasan' ? undefined : naskah.pos[s.pos].sakelar
  return opsi?.find((o) => o.id === s.sakelar[s.pos as PosTur]) ?? opsi?.[0] ?? { kendali: KENDALI_AWAL }
}

export function bukaPos(pos: PosId) {
  const { halaman, pos: lama, gerakDikurangi: jeda } = baca()
  if (halaman === 'tur' && lama === pos) return
  if (pos === 'ringkasan') atur({ halaman: 'tur', pos, bagian: null, lantai: 'keduanya', bukti: null, jam: JAM_PEMBUKA, jeda })
  // Kembali dari metodologi ke pos yang sama memulihkan keadaannya
  else if (lama === pos && halaman === 'metodologi') atur({ halaman: 'tur', bagian: null })
  else atur({ halaman: 'tur', pos, bagian: null, lantai: naskah.pos[pos].lantai, bukti: pos, jeda })
}
export function bukaSimulator(kendali?: Kendali) {
  atur((s) => ({ halaman: 'simulator', bagian: null, lantai: s.halaman === 'simulator' ? s.lantai : 'keduanya', bukti: null, ...(kendali && !samaKendali(kendali, s.kendali) ? { kendali, riwayat: [], sisi: 'rancangan' as const } : {}) }))
}
export const bukaMetodologi = (bagian: BagianMetode | null) => atur({ halaman: 'metodologi', bagian })

/** Hanya pertanyaan bentuk antrean yang ditebak dulu; pos lain langsung menampilkan jawabannya. */
export const PERLU_TEBAK: PosTur = 'checkin'
export const tebak = (pos: PosTur, pilihan: number | 'lewati') => atur((s) => ({ tebakan: { ...s.tebakan, [pos]: pilihan } }))
/** Mengulang momen pos dari awal. */
export const putarBukti = (pos: PosTur) => atur({ bukti: pos })
/** Jamnya tetap, supaya kondisi yang berbeda dibandingkan pada saat yang sama. Koper diikuti lagi dari awal. */
export const aturSakelar = (pos: PosTur, id: string) => atur((s) => ({ sakelar: { ...s.sakelar, [pos]: id }, ...(pos === 'koper' ? { bukti: pos } : {}) }))
export const aturLantai = (lantai: Lantai) => atur({ lantai })
export function aturMusim(musim: Musim) {
  atur({ musim })
  try {
    localStorage.setItem(KUNCI_MUSIM, musim)
  } catch {
    /* penyimpanan diblokir: hanya berlaku selama halaman terbuka */
  }
}

export function ubahKendali(ubah: Partial<Kendali>) {
  const { kendali, riwayat } = baca()
  const baru = { ...kendali, ...ubah }
  if (samaKendali(baru, kendali)) return
  atur({ kendali: baru, riwayat: [...riwayat.slice(-49), kendali], sisi: samaKendali(baru, KENDALI_AWAL) ? 'awal' : 'rancangan' })
}
export function urungkan() {
  const { riwayat } = baca()
  const kendali = riwayat.at(-1)
  if (kendali) atur({ kendali, riwayat: riwayat.slice(0, -1), sisi: samaKendali(kendali, KENDALI_AWAL) ? 'awal' : 'rancangan' })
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
