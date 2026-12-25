import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, RGBAFormat, SRGBColorSpace, Texture } from 'three'
import { lukisLuar, ukuranLuar, type LukisanLuar } from './lukis-luar'

export interface TeksturLuar { rinci: Texture; daun: Texture; makro: Texture; siap: Promise<void>; buang(): void }

function ubin(n: number, satu: boolean, anis: number, nama: string): DataTexture {
  const t = new DataTexture(null, n, n, satu ? RedFormat : RGBAFormat)
  t.name = nama; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anis; t.colorSpace = NoColorSpace
  return t
}

/** Teksturnya langsung bisa dipasang ke bahan; isinya menyusul saat `siap`. Tanpa Worker atau OffscreenCanvas, dilukis di utas utama. */
export function muatTeksturLuar(rendah: boolean): TeksturLuar {
  const u = ukuranLuar(rendah), anis = rendah ? 1 : 2, rinci = ubin(u.rinci, false, anis, 'rinci-luar'), daun = ubin(u.daun, true, 1, 'daun-luar'), makro = new Texture()
  makro.name = 'makro-luar'; makro.flipY = false; makro.colorSpace = SRGBColorSpace; makro.anisotropy = anis; makro.generateMipmaps = true; makro.minFilter = LinearMipmapLinearFilter
  let pekerja: Worker | undefined, dibuang = false
  const isi = (d: LukisanLuar) => {
    if (dibuang) { if (d.makro && 'close' in d.makro) d.makro.close(); return }
    rinci.image.data = d.rinci; rinci.needsUpdate = true
    daun.image.data = d.daun; daun.needsUpdate = true
    if (!d.makro) return
    const gambar = d.makro
    makro.image = gambar; makro.needsUpdate = true
    // Gambar 55 MB tidak perlu tinggal di memori sesudah terkirim ke GPU
    makro.onUpdate = () => { if ('close' in gambar) gambar.close(); else gambar.width = gambar.height = 1; makro.onUpdate = null }
  }
  const siap = new Promise<void>((selesai) => {
    const sendiri = () => { pekerja?.terminate(); pekerja = undefined; isi(lukisLuar(rendah)); selesai() }
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return sendiri()
    try {
      pekerja = new Worker(new URL('./pekerja-tekstur.ts', import.meta.url), { type: 'module' })
      pekerja.onmessage = (e: MessageEvent<LukisanLuar>) => { pekerja?.terminate(); pekerja = undefined; isi(e.data); selesai() }
      pekerja.onerror = (e) => { e.preventDefault(); if (!dibuang) sendiri() }
      pekerja.postMessage(rendah)
    } catch { sendiri() }
  })
  return { rinci, daun, makro, siap, buang() { dibuang = true; pekerja?.terminate(); for (const t of [rinci, daun, makro]) t.dispose() } }
}
