/** Worker: menyusun perjalanan orang di luar utas utama (posisi.ts). Tetap hidup karena rekaman berganti tiap kali kendali diubah. */
import type { Rekaman } from '../mesin/tipe'
import { kemasJadwal, type JadwalKemas } from './posisi'

export interface PermintaanJadwal { id: number; rekaman: Rekaman }
export interface JawabanJadwal { id: number; jadwal: JadwalKemas | null }

self.onmessage = ({ data }: MessageEvent<PermintaanJadwal>) => {
  let jadwal: JadwalKemas | null = null
  try { jadwal = kemasJadwal(data.rekaman) } catch (e) { console.error('jadwal orang', e) }
  const pindah = jadwal ? Object.values(jadwal).filter((x) => ArrayBuffer.isView(x)).map((x) => (x as Float32Array).buffer as ArrayBuffer) : []
  self.postMessage({ id: data.id, jadwal } satisfies JawabanJadwal, { transfer: pindah })
}
