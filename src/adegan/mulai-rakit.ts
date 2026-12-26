/** Menjalankan Worker geometri dari utas utama. Terpisah dari rakit.ts: berkas itu juga diimpor Worker lain, dan Vite tidak menerima Worker yang saling mengimpor. */
import { buka, jadi, type Kabar } from './rakit'

export interface Rakitan { /** selesai saat semua pekerjaan sebuah bagian sudah diterima, atau Worker tidak bisa dipakai */ siap(bagian: string): Promise<void>; buang(): void }
/** Batas diam semua Worker. Lewat dari ini utas utama menghitung sendiri. */
const BATAS = 15_000

/** Worker yang dimulai skrip kecil di HTML hasil build (vite.config.ts), sebelum berkas 3D dibaca. `antre` = kabar yang sudah datang. */
interface Dini { pekerja: Worker; antre: (Kabar | null)[] }
declare global { var __rakitDini: Dini[] | undefined }

/** Dua Worker berbagi pekerjaan bila intinya cukup. */
const banyakWorker = () => ((globalThis.navigator?.hardwareConcurrency ?? 4) > 2 ? 2 : 1)
function buatPekerja(): Dini[] {
  const dini = globalThis.__rakitDini
  if (dini) { globalThis.__rakitDini = undefined; return dini }
  if (typeof Worker === 'undefined') return []
  const n = banyakWorker()
  return Array.from({ length: n }, (_, i) => ({ pekerja: new Worker(new URL('./pekerja-rakit.ts', import.meta.url), { type: 'module', name: `${i}/${n}` }), antre: [] }))
}

export function mulaiRakit(): Rakitan {
  const sisa = new Map<string, number>(), tunggu = new Map<string, (() => void)[]>()
  let semua: Dini[] = [], rencana = 0, mati = false, jam: ReturnType<typeof setTimeout> | undefined
  const beres = (n: string) => mati || (rencana === semua.length && !sisa.get(n))
  const periksa = () => { for (const [n, f] of [...tunggu]) if (beres(n)) { tunggu.delete(n); for (const x of f) x() } }
  const tutup = () => { mati = true; clearTimeout(jam); for (const p of semua) p.pekerja.terminate(); periksa() }
  const gagal = (sebab: string) => { if (mati) return; console.error(`Worker geometri ${sebab}; dihitung di utas utama.`); tutup() }
  const denyut = () => { clearTimeout(jam); if (tunggu.size) jam = setTimeout(() => gagal('terlalu lama'), BATAS) }
  const terima = (k: Kabar | null) => {
    if (mati) return
    if (!k) return gagal('gagal dimuat')
    if (k.jenis === 'rencana') { rencana++; for (const [n, x] of k.bagian) sisa.set(n, (sisa.get(n) ?? 0) + x) } else {
      sisa.set(k.bagian, sisa.get(k.bagian)! - 1)
      if (k.isi !== undefined) { const l = jadi.get(k.kunci), x = buka(k.isi); if (l) l.push(x); else jadi.set(k.kunci, [x]) }
    }
    periksa(); denyut()
    if (rencana === semua.length && [...sisa.values()].every((n) => !n)) tutup()
  }
  try { semua = buatPekerja() } catch { /* tanpa Worker */ }
  if (!semua.length) mati = true
  for (const { pekerja, antre } of semua) {
    pekerja.onmessage = (e: MessageEvent<Kabar>) => terima(e.data)
    pekerja.onerror = (e) => { e.preventDefault(); gagal(`gagal (${e.message ?? 'berkas tidak termuat'})`) }
    antre.forEach(terima)
  }
  return {
    // Jamnya baru berjalan saat ditunggu: sebelum itu berkasnya mungkin masih diunduh
    siap: (n) => (beres(n) ? Promise.resolve() : new Promise((f) => { const l = tunggu.get(n); if (l) l.push(f); else tunggu.set(n, [f]); denyut() })),
    /** Hasil yang tidak terpakai ikut dibuang. */
    buang() { tutup(); jadi.clear() },
  }
}
