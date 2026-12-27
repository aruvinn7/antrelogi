/**
 * Yang diketahui adegan tentang halamannya. Adegan biasanya berjalan di Worker, yang tidak punya document, matchMedia, atau rasio layar;
 * halamannya mengirimkan nilainya sebelum adegan dipasang. Di utas utama nilainya dibaca langsung.
 */
import hurufLatin from '@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2?url'

export const diPekerja = typeof document === 'undefined' && typeof self !== 'undefined' && 'importScripts' in self
export interface Lingkungan { hp: boolean; rasioLayar: number }
export const bacaLingkungan = (): Lingkungan => ({
  hp: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 820,
  rasioLayar: globalThis.devicePixelRatio ?? 1,
})
let kini: Lingkungan | null = null
export const aturLingkungan = (l: Lingkungan) => { kini = l }
export const lingkungan = (): Lingkungan => kini ?? bacaLingkungan()

/** Folder situs. Alamat relatif di Worker dihitung dari berkas Worker-nya (assets/), bukan dari halamannya. */
export const DASAR: string = !diPekerja || import.meta.env?.DEV ? (import.meta.env?.BASE_URL ?? './') : new URL('../', self.location.href).href

/** Kanvas untuk melukis tekstur; null di Node. */
export function kanvasBaru(w: number, h: number): OffscreenCanvas | HTMLCanvasElement | null {
  if (typeof document !== 'undefined') return Object.assign(document.createElement('canvas'), { width: w, height: h })
  return typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(w, h)
}
type Konteks = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export const konteks2d = (k: OffscreenCanvas | HTMLCanvasElement) => k.getContext('2d') as Konteks | null

let huruf: Promise<unknown> | null = null
/** Huruf untuk rambu yang dilukis ke kanvas; dimuat saat pertama diminta. Tidak pernah ditolak. */
export const hurufRambu = (): Promise<unknown> => (huruf ??= (async () => {
  if (typeof document !== 'undefined') return document.fonts?.load('800 40px "Overpass Variable"')
  if (!diPekerja || typeof FontFace === 'undefined') return
  const f = await new FontFace('Overpass Variable', `url(${hurufLatin})`, { weight: '100 900' }).load()
  ;(self as unknown as { fonts: FontFaceSet }).fonts.add(f)
})().catch(() => {}))
