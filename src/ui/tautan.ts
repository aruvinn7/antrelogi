import { bukaMetodologi, bukaPos, bukaSimulator, beriPesan, gunakanKeadaan, naskah, type Halaman, type Keadaan, type Langkah } from '../keadaan'
import { adaPembuat } from '../konten/identitas'
import { DAFTAR_BAGIAN } from '../konten/metodologi'
import { POS_ID, URUTAN, type BagianMetode, type PosId } from '../konten/naskah'
import { BATAS, kendaliAwal, LOKET_JAM, TANTANGAN } from '../konten/simulator'
import { KENDALI_AWAL, type Kendali } from '../mesin/tipe'

export type Tujuan =
  | { halaman: 'tur'; pos: PosId }
  | { halaman: 'simulator'; pos: PosId; kendali?: Kendali }
  | { halaman: 'metodologi'; bagian: BagianMetode | null }
  | { halaman: 'rusak' }

const KUNCI = { penumpang: 'penumpangPersen', loket: 'loket', jalur: 'jalur', baki: 'baki', datang: 'datangAwal' } as const
const cari = (isi: string): PosId | undefined => POS_ID.find((p) => p === isi)

/** Pos simulator tanpa isian: memakai rancangan yang sudah ada. */
export const alamatPos = (pos: PosId) => (pos === 'ringkasan' ? '#simulator' : `#simulator/${pos}`)
/** Pos simulator beserta seluruh rancangannya. Isian baru hanya ditulis bila bukan bawaan, jadi tautan lama tetap sama. */
export function tulisTautan(pos: PosId, k: Kendali): string {
  const p = new URLSearchParams({ penumpang: String(k.penumpangPersen), antrean: k.antrean, loket: String(k.loket), jadwal: k.jadwal, jalur: String(k.jalur), baki: String(k.baki) })
  if (k.jadwal === 'sendiri') p.set('petugas', k.loketJam!.join(''))
  if (k.xray === 2) p.set('xray', '2')
  if (k.ban === 2) p.set('ban', '2')
  if (k.datangAwal) p.set('datang', String(k.datangAwal))
  return `${alamatPos(pos)}?${p}`
}

function bacaKendali(isi: string): Kendali | null {
  const p = new URLSearchParams(isi)
  const antrean = p.get('antrean')
  const jadwal = p.get('jadwal')
  if ((antrean !== 'banyak' && antrean !== 'satu') || (jadwal !== 'rata' && jadwal !== 'gelombang' && jadwal !== 'sendiri')) return null
  const k: Kendali = { ...KENDALI_AWAL, antrean, jadwal }
  for (const [nama, bidang] of Object.entries(KUNCI) as [keyof typeof KUNCI, (typeof KUNCI)[keyof typeof KUNCI]][]) {
    const teks = p.get(nama)
    if (nama === 'datang' && teks === null) continue
    const n = Number(teks)
    const b = BATAS[bidang]
    if (!/^-?\d{1,3}$/.test(teks ?? '') || n < b.min || n > b.maks || (n - b.min) % b.langkah) return null
    k[bidang] = n
  }
  for (const nama of ['xray', 'ban'] as const) {
    const teks = p.get(nama)
    if (teks === '2') k[nama] = 2
    else if (teks !== null && teks !== '1') return null
  }
  if (jadwal === 'sendiri') {
    const petugas = p.get('petugas') ?? ''
    if (!new RegExp(`^[${LOKET_JAM.min}-${LOKET_JAM.maks}]{${LOKET_JAM.jumlah}}$`).test(petugas)) return null
    k.loketJam = [...petugas].map(Number)
  }
  return k
}

/** Tidak pernah melempar galat; isian yang tidak lengkap atau di luar batas menjadi 'rusak'. */
export function bacaTautan(hash: string): Tujuan {
  const isi = hash.replace(/^#\/?/, '')
  if (isi === '') return { halaman: 'tur', pos: 'ringkasan' }
  const pos = cari(isi)
  if (pos) return { halaman: 'tur', pos }
  const sim = /^simulator(?:\/([^?]*))?(?:\?(.*))?$/s.exec(isi)
  if (sim) {
    const tujuan = cari(sim[1] || 'ringkasan')
    const kendali = sim[2] === undefined ? undefined : bacaKendali(sim[2])
    if (!tujuan || kendali === null) return { halaman: 'rusak' }
    return { halaman: 'simulator', pos: tujuan, ...(kendali && { kendali }) }
  }
  // Tautan lama ke bagian yang belum diisi pemilik tetap membuka halamannya
  if (isi === 'metodologi' || (isi === 'metodologi/pembuat' && !adaPembuat)) return { halaman: 'metodologi', bagian: null }
  const bagian = DAFTAR_BAGIAN.find((b) => isi === `metodologi/${b.id}`)
  return bagian ? { halaman: 'metodologi', bagian: bagian.id } : { halaman: 'rusak' }
}

/** Entri riwayat peramban yang ditulis situs ini: posnya dipakai, isiannya tidak, karena rancangan sekarang mungkin lebih baru. */
const TANDA = 'rancangan'
const milikSendiri = () => (history.state as { tanda?: string } | null)?.tanda === TANDA

function terapkan(pertama = false) {
  const t = bacaTautan(location.hash)
  if (t.halaman === 'tur') bukaPos(t.pos)
  else if (t.halaman === 'simulator') bukaSimulator(t.pos, milikSendiri() && !pertama ? undefined : t.kendali)
  else if (t.halaman === 'metodologi') bukaMetodologi(t.bagian)
  else {
    history.replaceState(null, '', '#ringkasan')
    bukaPos('ringkasan')
    beriPesan('Tautan ini tidak lengkap, jadi kondisi awal yang dibuka.')
  }
  tulisAlamat(gunakanKeadaan.getState())
}
function tulisAlamat(s: Keadaan) {
  if (s.halaman !== 'simulator') return
  const h = kendaliAwal(s.kendali) ? alamatPos(s.pos) : tulisTautan(s.pos, s.kendali)
  if (location.hash !== h || !milikSendiri()) history.replaceState({ tanda: TANDA }, '', h)
}

const SIMPANAN = 'antrelogi-kunjungan'
type Isi = Partial<Record<string, unknown>>
const bacaIsi = (isi: unknown): Kendali | null => {
  const t = typeof isi === 'string' ? bacaTautan(isi) : null
  return t?.halaman === 'simulator' ? (t.kendali ?? null) : null
}
const bacaTantangan = (id: unknown) => TANTANGAN.find((t) => t.id === id)?.id ?? null
/** Rancangan, riwayat Urungkan, tantangan, dan pilihan tur bertahan selama tab terbuka. Simpanan yang rusak diabaikan sebagian demi sebagian. */
function pulihkan() {
  try {
    const isi = JSON.parse(sessionStorage.getItem(SIMPANAN) ?? '{}') as Isi
    const kendali = bacaIsi(isi.kendali)
    const riwayat = (Array.isArray(isi.riwayat) ? (isi.riwayat as unknown[]) : []).flatMap((r): Langkah[] => {
      const [k, id] = Array.isArray(r) ? (r as unknown[]) : []
      const lama = bacaIsi(k)
      return lama ? [{ kendali: lama, tantangan: bacaTantangan(id) }] : []
    })
    const pilihan = (isi.sakelar ?? {}) as Isi
    const sakelar = Object.fromEntries(URUTAN.flatMap((p) => (naskah.pos[p].coba.sakelar.some((o) => o.id === pilihan[p]) ? [[p, pilihan[p]]] : [])))
    const tebakan = isi.tebakan === 'lewati' || isi.tebakan === 0 || isi.tebakan === 1 || isi.tebakan === 2 ? isi.tebakan : null
    gunakanKeadaan.setState({ ...(kendali && { kendali, tantangan: bacaTantangan(isi.tantangan), riwayat: riwayat.slice(-50) }), sakelar, tebakan })
  } catch {
    /* penyimpanan diblokir atau rusak: rancangan tetap ada di alamat simulator */
  }
}
function simpan(s: Keadaan) {
  try {
    const tulis = (k: Kendali) => tulisTautan('ringkasan', k)
    sessionStorage.setItem(SIMPANAN, JSON.stringify({ kendali: tulis(s.kendali), riwayat: s.riwayat.map((r) => [tulis(r.kendali), r.tantangan]), tantangan: s.tantangan, sakelar: s.sakelar, tebakan: s.tebakan }))
  } catch {
    /* idem */
  }
}

/** Alamat menentukan halaman dan pos; rancangan ditulis balik ke alamat supaya bisa dibagikan. */
export function mulaiTautan() {
  pulihkan()
  terapkan(true)
  const berubah = () => terapkan()
  addEventListener('hashchange', berubah)
  const lepas = gunakanKeadaan.subscribe((s, lama) => {
    if (s.kendali !== lama.kendali || s.riwayat !== lama.riwayat || s.tantangan !== lama.tantangan || s.sakelar !== lama.sakelar || s.tebakan !== lama.tebakan) simpan(s)
    if (s.kendali !== lama.kendali) tulisAlamat(s)
  })
  return () => {
    removeEventListener('hashchange', berubah)
    lepas()
  }
}

/** Titik pos, nomor pos, dan tombol N/B: tetap di mode yang sedang dibuka. */
export const alamatMode = (pos: PosId) => (gunakanKeadaan.getState().terminal === 'simulator' ? alamatPos(pos) : `#${pos}`)
/** Dari ikhtisar simulator, tur dibuka lagi di pos terakhirnya. */
export const alamatTur = (s: Keadaan) => `#${s.terminal === 'simulator' && s.pos !== 'ringkasan' ? s.pos : s.posTur}`

/** Tujuan tiap menu, sama di navbar dan di menu HP: Tur dan Simulator membuka kembali pos terakhirnya. */
export const alamatNavigasi = (halaman: Halaman) => (s: Keadaan) => (halaman === 'tur' ? alamatTur(s) : halaman === 'simulator' ? alamatPos(s.terminal === 'simulator' ? s.pos : 'ringkasan') : '#metodologi')

/** Langsung diterapkan, supaya tekanan tombol beruntun tidak menunggu peristiwa hashchange. */
export const menuju = (hash: string) => {
  location.hash = hash
  terapkan()
}

export async function bagikan() {
  const { kendali, halaman, pos } = gunakanKeadaan.getState()
  const url = location.href.split('#')[0] + (halaman === 'simulator' ? tulisTautan(pos, kendali) : halaman === 'tur' ? `#${pos}` : location.hash)
  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ title: document.title, url }).catch(() => undefined)
    return
  }
  try {
    await navigator.clipboard.writeText(url)
    beriPesan('Tautan disalin.')
  } catch {
    beriPesan('Tautan tidak bisa disalin. Salin dari bilah alamat.')
  }
}
