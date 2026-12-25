import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, RGFormat, SRGBColorSpace, Texture } from 'three'
import { lukisMuka, lukisTanaman, ukuranLuar, type LukisanMuka, type LukisanTanaman } from './lukis-luar'

export interface TeksturLuar { rinci: Texture; daun: Texture; gugus: Texture; serakan: Texture; makro: Texture; siap: Promise<void>; buang(): void }

function ubin(n: number, dua: boolean, anis: number, nama: string): DataTexture {
  const t = new DataTexture(null, n, n, dua ? RGFormat : RGBAFormat)
  t.name = nama; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anis; t.colorSpace = NoColorSpace
  return t
}

/** Teksturnya langsung bisa dipasang ke bahan; isinya menyusul saat `siap`. Tanpa Worker atau OffscreenCanvas, dilukis di utas utama. */
export function muatTeksturLuar(rendah: boolean): TeksturLuar {
  const u = ukuranLuar(rendah), anis = rendah ? 1 : 2, rinci = ubin(u.rinci, false, anis, 'rinci-luar'), daun = ubin(u.daun, true, 1, 'daun-luar'), makro = new Texture(), gugus = new DataTexture(null, 1, 1), serakan = new DataTexture(null, 1, 1)
  gugus.name = 'gugus-daun'; gugus.magFilter = LinearFilter; gugus.minFilter = LinearMipmapLinearFilter; gugus.colorSpace = NoColorSpace; serakan.name = 'serakan'; serakan.magFilter = serakan.minFilter = LinearFilter
  makro.name = 'makro-luar'; makro.flipY = false; makro.colorSpace = SRGBColorSpace; makro.anisotropy = anis; makro.generateMipmaps = true; makro.minFilter = LinearMipmapLinearFilter
  const pekerja = new Set<Worker>()
  let dibuang = false
  const isiTanaman = (d: LukisanTanaman) => {
    if (dibuang) return
    gugus.image = d.gugus[0]!; gugus.mipmaps = d.gugus; gugus.needsUpdate = true
    serakan.image = { data: d.serakan.data, width: d.serakan.w, height: d.serakan.h }; serakan.needsUpdate = true
  }
  const isiMuka = (d: LukisanMuka) => {
    if (dibuang) { if (d.makro && 'close' in d.makro) d.makro.close(); return }
    rinci.image.data = d.rinci; rinci.needsUpdate = true
    daun.image.data = d.daun; daun.needsUpdate = true
    if (!d.makro) return
    const gambar = d.makro
    makro.image = gambar; makro.needsUpdate = true
    // Gambar 55 MB tidak perlu tinggal di memori sesudah terkirim ke GPU
    makro.onUpdate = () => { if ('close' in gambar) gambar.close(); else gambar.width = gambar.height = 1; makro.onUpdate = null }
  }
  const lukis = <T,>(tanaman: boolean, isi: (d: T) => void, langsung: () => T) => new Promise<void>((selesai) => {
    const sendiri = () => { if (!dibuang) isi(langsung()); selesai() }
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return sendiri()
    try {
      const p = new Worker(new URL('./pekerja-tekstur.ts', import.meta.url), { type: 'module' }), tutup = () => { p.terminate(); pekerja.delete(p) }
      pekerja.add(p)
      p.onmessage = (e: MessageEvent<T>) => { tutup(); isi(e.data); selesai() }
      p.onerror = (e) => { e.preventDefault(); tutup(); sendiri() }
      p.postMessage({ rendah, tanaman })
    } catch { sendiri() }
  })
  const siap = Promise.all([lukis(false, isiMuka, () => lukisMuka(rendah)), lukis(true, isiTanaman, () => lukisTanaman(rendah))]).then(() => {})
  return { rinci, daun, gugus, serakan, makro, siap, buang() { dibuang = true; for (const p of pekerja) p.terminate(); for (const t of [rinci, daun, gugus, serakan, makro]) t.dispose() } }
}
