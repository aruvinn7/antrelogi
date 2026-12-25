/** Worker sekali pakai: melukis tekstur luar di luar utas utama. */
import { lukisLuar } from './lukis-luar'

self.onmessage = (e: MessageEvent<boolean>) => {
  const { rinci, daun, makro } = lukisLuar(e.data), gambar = (makro as OffscreenCanvas).transferToImageBitmap()
  self.postMessage({ rinci, daun, makro: gambar }, { transfer: [rinci.buffer, daun.buffer, gambar] })
}
