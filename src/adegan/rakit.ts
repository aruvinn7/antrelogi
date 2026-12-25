import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three'

/**
 * Geometri yang tidak bergantung pada layar dihitung di Worker, supaya utas utama bebas selama memuat.
 *   export const buatAspal = rakit('jalan.aspal', () => geometri)                 awalan nama = nama bagian di daftar.ts
 *   export const buatTanah = rakit('sekitar.tanah', (langkah: number) => ..., [[2]])   argumen yang disiapkan di muka
 * Fungsinya dipanggil seperti biasa. Bila hasil dari Worker ada, itu yang diberikan (sekali pakai, menjadi milik pemanggil); bila tidak, dihitung di tempat.
 * Syarat: tanpa DOM, WebGL, atau keadaan luar; hasilnya BufferGeometry, atau objek dan larik biasa berisi BufferGeometry dan nilai sederhana.
 */
export interface Pekerjaan { nama: string; arg: readonly unknown[]; kunci: string }
const daftar: (Pekerjaan & { kerja: (...a: never[]) => unknown })[] = []
/** Hasil dari Worker yang belum diambil; diisi mulai-rakit.ts. */
export const jadi = new Map<string, unknown[]>()
const kunciUntuk = (nama: string, arg: readonly unknown[]) => `${nama}${JSON.stringify(arg)}`

export function rakit<A extends unknown[], T>(nama: string, kerja: (...a: A) => T, siapkan: readonly NoInfer<A>[] = [[] as unknown as A]): (...a: A) => T {
  for (const arg of siapkan) daftar.push({ nama, arg, kunci: kunciUntuk(nama, arg), kerja: kerja as (...a: never[]) => unknown })
  return (...a) => {
    const ada = jadi.size ? jadi.get(kunciUntuk(nama, a)) : undefined
    return ada?.length ? ada.shift() as T : kerja(...a)
  }
}
/** Semua pekerjaan yang terdaftar, menurut urutan bagian. Dipakai Worker. */
export function pekerjaan(urutan: readonly string[]): typeof daftar {
  const ke = (n: string) => { const i = urutan.indexOf(n.split('.')[0]!); return i < 0 ? urutan.length : i }
  return [...daftar].sort((a, b) => ke(a.nama) - ke(b.nama))
}

/* ------------------------------------------------------------------ bungkus kirim */

interface Atribut { larik: ArrayLike<number> & { buffer: ArrayBufferLike }; n: number; norma: boolean }
class Geo { constructor(readonly nama: string, readonly atribut: Record<string, Atribut>, readonly indeks: Atribut | null, readonly bola: readonly number[] | null) {} }
const TANDA = '__geometri'
/** Mengubah hasil menjadi data yang bisa dipindah antarutas. Melempar bila isinya bukan geometri atau nilai biasa. */
export function kemas(x: unknown, pindah: Set<ArrayBufferLike>): unknown {
  if (x instanceof BufferGeometry) {
    const satu = (a: BufferAttribute): Atribut => { if (!a.isBufferAttribute) throw new Error('atribut berselang tidak didukung'); pindah.add(a.array.buffer); return { larik: a.array, n: a.itemSize, norma: a.normalized } }
    const s = x.boundingSphere
    return { [TANDA]: new Geo(x.name, Object.fromEntries(Object.entries(x.attributes).map(([n, a]) => [n, satu(a as BufferAttribute)])), x.index && satu(x.index), s && [s.center.x, s.center.y, s.center.z, s.radius]) }
  }
  if (Array.isArray(x)) return x.map((y) => kemas(y, pindah))
  if (typeof x === 'object' && x !== null) {
    if (Object.getPrototypeOf(x) !== Object.prototype) throw new Error(`${x.constructor?.name ?? 'objek'} tidak bisa dipindah antarutas`)
    return Object.fromEntries(Object.entries(x).map(([n, y]) => [n, kemas(y, pindah)]))
  }
  if (typeof x === 'function') throw new Error('fungsi tidak bisa dipindah antarutas')
  return x
}
export function buka(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(buka)
  if (typeof x !== 'object' || x === null) return x
  const g = (x as Record<string, unknown>)[TANDA] as Geo | undefined
  if (!g) return Object.fromEntries(Object.entries(x).map(([n, y]) => [n, buka(y)]))
  const h = new BufferGeometry(), satu = (a: Atribut) => new BufferAttribute(a.larik as Float32Array, a.n, a.norma)
  h.name = g.nama
  for (const [n, a] of Object.entries(g.atribut)) h.setAttribute(n, satu(a))
  if (g.indeks) h.setIndex(satu(g.indeks))
  if (g.bola) h.boundingSphere = new Sphere(new Vector3(g.bola[0], g.bola[1], g.bola[2]), g.bola[3])
  return h
}

/** `rencana` = banyak pekerjaan tiap bagian di Worker ini. `isi` kosong berarti gagal dan dihitung utas utama. */
export type Kabar = { jenis: 'rencana'; bagian: [nama: string, banyak: number][] } | { jenis: 'jadi'; bagian: string; kunci: string; isi?: unknown }
