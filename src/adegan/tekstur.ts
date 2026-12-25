import { DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'

import { isiTekstur, JUMLAH_LAPIS, type IsiTekstur, type UkuranTekstur } from './tekstur-data'

export * from './tekstur-data'

/**
 * Ketajaman pilihan mip: 1 = bawaan GPU, lebih kecil = lebih tajam. Kamera ortografik dan tepinya bersampel empat, jadi 0,7 belum berkelip.
 * Gambar diam dirata-ratakan dari beberapa geseran (gambar.ts), jadi boleh jauh lebih tajam.
 */
export const TAJAM = { jalan: 0.7, diam: 0.42 } as const
/** Dipakai bersama semua bahan: `uTajam` pengali turunan UV, `uBias` padanannya dalam tingkat mip. */
export const uTajam = { value: TAJAM.jalan as number }, uBias = { value: Math.log2(TAJAM.jalan) }
export function aturTajam(k: number): void { uTajam.value = k; uBias.value = Math.log2(k) }

function jadikan(d: Uint8Array<ArrayBuffer> | null, w: number, h: number, warna: boolean, anisotropi: number): DataTexture {
  const t = new DataTexture(d, w, h, RGBAFormat, UnsignedByteType)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = anisotropi
  t.colorSpace = warna ? SRGBColorSpace : NoColorSpace
  t.needsUpdate = d !== null
  return t
}

/** Alur karet: satu ulangan = 1 m searah u dengan 5 alur. Geser lewat `map.offset.x` (meter). */
export function teksturAlur(anisotropi: number): DataTexture {
  const w = 256, h = 4, d = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const f = ((x / w) * 5) % 1, tepi = Math.min(f, 1 - f)
    // alur gelap selebar 2,4 cm, diapit bibir sedikit lebih terang
    const v = tepi < 0.06 ? 196 : tepi < 0.12 ? 255 : 244
    d.set([v, v, v, 255], (y * w + x) * 4)
  }
  const t = jadikan(d, w, h, true, anisotropi)
  t.name = 'alur'
  return t
}

export interface TeksturBahan { derau: DataTexture; relief: DataArrayTexture; teraso: DataTexture; siap: Promise<void>; buang(): void }
/** Teksturnya langsung bisa dipasang ke bahan; isinya dihitung Worker dan menyusul saat `siap`. Tanpa Worker, dihitung di utas utama. */
export function muatTeksturBahan(u: UkuranTekstur, anisotropi: number): TeksturBahan {
  const derau = jadikan(null, u.derau, u.derau, false, anisotropi), teraso = jadikan(null, u.teraso, u.teraso, true, anisotropi)
  derau.name = 'derau'; teraso.name = 'teraso'
  const relief = new DataArrayTexture(null, u.relief, u.relief, JUMLAH_LAPIS)
  relief.name = 'relief'; relief.format = RGBAFormat; relief.type = UnsignedByteType; relief.wrapS = relief.wrapT = RepeatWrapping
  relief.magFilter = LinearFilter; relief.minFilter = LinearMipmapLinearFilter; relief.generateMipmaps = true; relief.anisotropy = anisotropi; relief.colorSpace = NoColorSpace
  let pekerja: Worker | undefined, dibuang = false
  const isi = (d: IsiTekstur) => {
    if (dibuang) return
    for (const [t, x] of [[derau, d.derau], [relief, d.relief], [teraso, d.teraso]] as const) { (t.image as { data: unknown }).data = x; t.needsUpdate = true }
  }
  const siap = new Promise<void>((selesai) => {
    const sendiri = () => { pekerja?.terminate(); pekerja = undefined; isi(isiTekstur(u)); selesai() }
    if (typeof Worker === 'undefined') return sendiri()
    try {
      pekerja = new Worker(new URL('./pekerja-bahan.ts', import.meta.url), { type: 'module' })
      pekerja.onmessage = (e: MessageEvent<IsiTekstur>) => { pekerja?.terminate(); pekerja = undefined; isi(e.data); selesai() }
      pekerja.onerror = (e) => { e.preventDefault(); if (!dibuang) sendiri() }
      pekerja.postMessage(u)
    } catch { sendiri() }
  })
  return { derau, relief, teraso, siap, buang() { dibuang = true; pekerja?.terminate(); for (const t of [derau, relief, teraso]) t.dispose() } }
}
