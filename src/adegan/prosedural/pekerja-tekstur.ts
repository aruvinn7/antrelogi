/** Worker sekali pakai: melukis tekstur luar di luar utas utama. */
import { lukisMuka, lukisTanaman } from './lukis-luar'

self.onmessage = (e: MessageEvent<{ rendah: boolean; tanaman: boolean }>) => {
  if (e.data.tanaman) { const h = lukisTanaman(e.data.rendah); self.postMessage(h, { transfer: [h.serakan.data.buffer, ...h.gugus.map((g) => g.data.buffer)] }); return }
  const { rinci, daun, makro } = lukisMuka(e.data.rendah), gambar = (makro as OffscreenCanvas).transferToImageBitmap()
  self.postMessage({ rinci, daun, makro: gambar }, { transfer: [rinci.buffer, daun.buffer, gambar] })
}
