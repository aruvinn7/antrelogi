import type { BufferGeometry, Group, Material, OrthographicCamera, WebGLRenderer } from 'three'
import type { Rekaman } from '../mesin/tipe'

export type Tampilan = 'keduanya' | 'lantai1' | 'lantai2'
export type Musim = 'semi' | 'gugur'
export type Cahaya = 'terang' | 'fajar'
export type Pos = 'ringkasan' | 'datang' | 'checkin' | 'jadwal' | 'keamanan' | 'koper' | 'gate'
export type Mutu = 'rendah' | 'sedang' | 'tinggi'

/** Diisi ulang tiap frame oleh Panggung; jangan disimpan. */
export interface Bingkai {
  t: number                 // waktu simulasi, detik sejak 04.00
  laju: number              // detik simulasi per detik nyata; 0 = berhenti
  rekaman: Rekaman | null
  angkat: number            // selalu 0; lantai 2 tidak pernah terangkat
  /** tinggi muka lantai 2, selalu 7. Bagian 'L2' di daftar.ts sudah berada di sana; bagian 'T' yang isinya lintas lantai memakainya sendiri. */
  yLantai2: number
  pos: Pos
  tampilan: Tampilan
  lihatL1: number; lihatL2: number   // 0..1, untuk memudarkan lantai
  /** 0 = atap terbuka, 1 = atap terpasang (tampilan 'keduanya'); berjalan linear selama LAMA_ATAP, haluskan sendiri */
  atap: number
  /** 0 = musim semi, 1 = musim gugur; berjalan linear selama LAMA_MUSIM */
  musim: number
  /** 0 = terang, 1 = fajar (langit biru gelap, lampu menyala); berjalan linear selama LAMA_FAJAR */
  fajar: number
  /** detik nyata untuk gerak suasana (daun, awan, burung); berhenti saat jam dijeda atau gerak dikurangi */
  angin: number
  ppm: number               // piksel per meter, dari zoom TUJUAN
  lod: 0 | 1 | 2            // sudah memakai histeresis; dihitung Panggung
  kamera: OrthographicCamera
  kurangiGerak: boolean
}
export interface Bagian {
  akar: Group
  perbarui?(b: Bingkai): void
  /** saat rekaman diganti */
  rekaman?(r: Rekaman): void
  mutu?(m: Mutu): void
  buang(): void
}
/** hamparan: elemen HTML di atas kanvas untuk label. pilihPos: sama dengan PropsAdegan.onPilihPos. */
export interface Alat { hamparan: HTMLElement; pilihPos(pos: Pos): void; renderer: WebGLRenderer; bahan: Bahan; aset: Aset; mutu: Mutu; /** adegan baru tampil setelah janji ini selesai */ tunggu?(p: Promise<unknown>): void }
export type PembuatBagian = (alat: Alat) => Bagian

/** Pemilik: A3 dan A4. */
export interface Bahan { ambil(nama: NamaBahan): Material; buang(): void }
export type NamaBahan = 'lantai' | 'dinding' | 'trim' | 'kaca' | 'baja' | 'karet' | 'kain' | 'koper' | 'cat' | 'pesawat' | 'aspal' | 'apron' | 'tanah' | 'daun'
export interface Aset {     // nama mesh <benda>_LOD0..2; huruf besar kecil diabaikan
  /** LOD1 baru dikerjakan sesudah adegan tampil bila pembukanya jauh, kecuali `segera`: benda yang memakai LOD1 juga dari jauh. */
  geometri(berkas: string, benda: string, lod: 0 | 1 | 2 | 3, segera?: boolean): Promise<BufferGeometry | null>
  buang(): void
}

/** Yang dipakai antarmuka. */
export interface PropsAdegan {
  rekaman: Rekaman | null
  tampilan: Tampilan
  pos: Pos
  jam: { t: number; laju: number }   // objek tetap, diubah di tempat; bukan state React
  musim?: Musim             // bawaan 'semi'
  cahaya?: Cahaya           // bawaan 'terang'
  kurangiGerak: boolean
  onSiap(): void
  onGagal(alasan: 'webgl' | 'muat' | 'hilang'): void
  onPilihPos(pos: Pos): void
}
