/** Worker sekali pakai: menghitung isi tekstur bahan di luar utas utama. */
import { isiTekstur, type UkuranTekstur } from './tekstur-data'

self.onmessage = (e: MessageEvent<UkuranTekstur>) => {
  const d = isiTekstur(e.data)
  self.postMessage(d, { transfer: [d.derau.buffer, d.relief.buffer, d.teraso.buffer] })
}
