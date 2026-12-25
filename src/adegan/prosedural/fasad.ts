import { Vector3 } from 'three'
import type { Benda } from '../denah'
import { BENDA } from './bahan-luar'
import type { Penyusun } from './penyusun'

const ATAP = '#F7F8F8'

/** Menara pengawas: batang berusuk, kabin kaca miring keluar, atap dan antena. */
export function menara(p: Penyusun, b: Benda, rinci = true): void {
  const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, r = (b.x1 - b.x0) / 2, h = b.h, n = rinci ? 32 : 14, q = h - 6.4, m = rinci ? 14 : 7
  p.tabung('#F2F6F8', x, z, -0.1, 0.5, r, r, n)
  p.tabung('#FBFCFC', x, z, 0.5, q, r * 0.62, r * 0.46, n, { tint: BENDA.beton })
  if (rinci) for (let i = 1; i < 6; i++) { const u = i / 6, y = 0.5 + (q - 0.5) * u, R = r * (0.62 - 0.16 * u) + 0.006; p.tabung('#C3CDD2', x, z, y, y + 0.04, R, R, n) }
  if (rinci) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); p.batang('#EEF2F4', new Vector3(x + c * r * 0.63, 0.5, z + s * r * 0.63), new Vector3(x + c * r * 0.47, q, z + s * r * 0.47), 0.07, 0.05, 5) }
  p.tabung('#FFFFFF', x, z, q, q + 1.5, r * 0.46, r * 0.92, n)
  p.tabung('#ACD1E8', x, z, q + 1.5, q + 1.95, r * 0.98, r * 0.98, n)
  p.tabung('#85B0CA', x, z, q + 1.95, q + 4.1, r * 0.8, r * 0.95, n, { kasar: 0.12, tint: BENDA.kaca })
  for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); p.batang('#FFFFFF', new Vector3(x + c * r * 0.81, q + 1.95, z + s * r * 0.81), new Vector3(x + c * r * 0.96, q + 4.1, z + s * r * 0.96), 0.045, 0.045, 5) }
  p.tabung('#FFFFFF', x, z, q + 4.1, q + 4.5, r, r * 0.94, n); p.tabung(ATAP, x, z, q + 4.5, q + 4.75, r * 0.5, r * 0.42, n)
  p.tabung('#EBF0F4', x, z, q + 4.75, h, 0.06, 0.03, 6); p.tabung('#EBF0F4', x + 0.7, z + 0.3, q + 4.5, q + 5.6, 0.04, 0.03, 5)
  if (rinci) for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, e = ((i + 1) * Math.PI) / 12, R = r * 0.97; p.batang('#FFFFFF', new Vector3(x + Math.cos(a) * R, q + 2.55, z + Math.sin(a) * R), new Vector3(x + Math.cos(e) * R, q + 2.55, z + Math.sin(e) * R), 0.025, 0.025, 4) }
}
