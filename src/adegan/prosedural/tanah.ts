import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute } from 'three'
import { rakit } from '../rakit'
import { ALAS, tinggiTanah } from './terrain'

/** Kisi tanah. Warnanya dari tekstur makro; warna verteks hanya sedikit menggelapkan lereng. `jenis` = MUKA.kebun di bahan-luar.ts. */
export const buatTanah = rakit('sekitar.tanah', (langkah: number, jenis: number = 3): BufferGeometry => {
  const bagi = (a: number, b: number) => { const n = Math.round((b - a) / langkah); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n) }
  const xs = bagi(ALAS.x0, ALAS.x1), zs = bagi(ALAS.z0, ALAS.z1), nx = xs.length, nz = zs.length
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx: number[] = []
  const data = new Float32Array(nx * nz * 4), e = 0.6
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i]!, z = zs[j]!, k = (j * nx + i) * 3
    pos[k] = x; pos[k + 1] = tinggiTanah(x, z); pos[k + 2] = z
    const a = tinggiTanah(x - e, z) - tinggiTanah(x + e, z), b = tinggiTanah(x, z - e) - tinggiTanah(x, z + e), l = Math.hypot(a, 2 * e, b)
    nor[k] = a / l; nor[k + 1] = (2 * e) / l; nor[k + 2] = b / l
    col[k] = col[k + 1] = col[k + 2] = 1; data.set([1, jenis, 0, 1], (j * nx + i) * 4)
    if (i && j) { const q = j * nx + i, r = q - 1, s = q - nx, t = s - 1; idx.push(t, r, q, t, q, s) }
  }
  const g = new BufferGeometry(); g.name = 'tanah'
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('aData', new Float32BufferAttribute(data, 4))
  g.setIndex(new Uint32BufferAttribute(idx, 1)); g.computeBoundingSphere()
  return g
}, [[2]])
