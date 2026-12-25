import { bukaMetodologi, bukaPos, bukaSimulator, beriPesan, gunakanKeadaan } from '../keadaan'
import { adaPembuat } from '../konten/identitas'
import { DAFTAR_BAGIAN } from '../konten/metodologi'
import { URUTAN, type BagianMetode, type PosId } from '../konten/naskah'
import { BATAS, samaKendali } from '../konten/simulator'
import { KENDALI_AWAL, type Kendali } from '../mesin/tipe'

export type Tujuan =
  | { halaman: 'tur'; pos: PosId }
  | { halaman: 'simulator'; kendali?: Kendali }
  | { halaman: 'metodologi'; bagian: BagianMetode | null }
  | { halaman: 'rusak' }

const KUNCI = { penumpang: 'penumpangPersen', loket: 'loket', jalur: 'jalur', baki: 'baki' } as const

export function tulisKendali(k: Kendali): string {
  return `#simulator?${new URLSearchParams({ penumpang: String(k.penumpangPersen), antrean: k.antrean, loket: String(k.loket), jadwal: k.jadwal, jalur: String(k.jalur), baki: String(k.baki) })}`
}

function bacaKendali(isi: string): Kendali | null {
  const p = new URLSearchParams(isi)
  const antrean = p.get('antrean')
  const jadwal = p.get('jadwal')
  if ((antrean !== 'banyak' && antrean !== 'satu') || (jadwal !== 'rata' && jadwal !== 'gelombang')) return null
  const k: Kendali = { ...KENDALI_AWAL, antrean, jadwal }
  for (const [nama, bidang] of Object.entries(KUNCI) as [keyof typeof KUNCI, (typeof KUNCI)[keyof typeof KUNCI]][]) {
    const teks = p.get(nama) ?? ''
    const n = Number(teks)
    const b = BATAS[bidang]
    if (!/^\d{1,3}$/.test(teks) || n < b.min || n > b.maks || (n - b.min) % b.langkah) return null
    k[bidang] = n
  }
  return k
}

/** Tidak pernah melempar galat; isian yang tidak lengkap atau di luar batas menjadi 'rusak'. */
export function bacaTautan(hash: string): Tujuan {
  const isi = hash.replace(/^#\/?/, '')
  if (isi === '' || isi === 'ringkasan') return { halaman: 'tur', pos: 'ringkasan' }
  const pos = URUTAN.find((p) => p === isi)
  if (pos) return { halaman: 'tur', pos }
  if (isi === 'simulator') return { halaman: 'simulator' }
  if (isi.startsWith('simulator?')) {
    const kendali = bacaKendali(isi.slice(10))
    return kendali ? { halaman: 'simulator', kendali } : { halaman: 'rusak' }
  }
  // Tautan lama ke bagian yang belum diisi pemilik tetap membuka halamannya
  if (isi === 'metodologi' || (isi === 'metodologi/pembuat' && !adaPembuat)) return { halaman: 'metodologi', bagian: null }
  const bagian = DAFTAR_BAGIAN.find((b) => isi === `metodologi/${b.id}`)
  return bagian ? { halaman: 'metodologi', bagian: bagian.id } : { halaman: 'rusak' }
}

function terapkan() {
  const t = bacaTautan(location.hash)
  if (t.halaman === 'tur') bukaPos(t.pos)
  else if (t.halaman === 'simulator') bukaSimulator(t.kendali)
  else if (t.halaman === 'metodologi') bukaMetodologi(t.bagian)
  else {
    history.replaceState(null, '', '#ringkasan')
    bukaPos('ringkasan')
    beriPesan('Tautan ini tidak lengkap, jadi kondisi awal yang dibuka.')
  }
}

/** Alamat menentukan halaman; isian simulator ditulis balik ke alamat supaya tombol kembali dan bagikan bekerja. */
export function mulaiTautan() {
  terapkan()
  addEventListener('hashchange', terapkan)
  const lepas = gunakanKeadaan.subscribe((s, lama) => {
    if (s.halaman === 'simulator' && (s.kendali !== lama.kendali || lama.halaman !== 'simulator')) {
      const h = samaKendali(s.kendali, KENDALI_AWAL) ? '#simulator' : tulisKendali(s.kendali)
      if (location.hash !== h) history.replaceState(null, '', h)
    }
  })
  return () => {
    removeEventListener('hashchange', terapkan)
    lepas()
  }
}

/** Langsung diterapkan, supaya tekanan tombol beruntun tidak menunggu peristiwa hashchange. */
export const menuju = (hash: string) => {
  location.hash = hash
  terapkan()
}

export async function bagikan() {
  const { kendali, halaman, pos } = gunakanKeadaan.getState()
  const url = location.href.split('#')[0] + (halaman === 'simulator' ? tulisKendali(kendali) : halaman === 'tur' ? `#${pos}` : location.hash)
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
