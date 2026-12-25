import { acak } from '../../mesin/acak'

export type Derau2 = (x: number, z: number) => number
const ARAH = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]] as const
const F = (Math.sqrt(3) - 1) / 2, G = (3 - Math.sqrt(3)) / 6

/** Derau simplex 2D berseed, hasil kira-kira -1..1. */
export function simplex(seed: number): Derau2 {
  const r = acak(seed), p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), a = p[i]!; p[i] = p[j]!; p[j] = a }
  const h = (i: number, j: number) => ARAH[p[(p[j & 255]! + i) & 255]! & 7]!
  const sudut = (i: number, j: number, x: number, z: number) => { const t = 0.5 - x * x - z * z; if (t <= 0) return 0; const g = h(i, j); return t * t * t * t * (g[0] * x + g[1] * z) }
  return (x, z) => {
    const s = (x + z) * F, i = Math.floor(x + s), j = Math.floor(z + s), u = (i + j) * G
    const x0 = x - i + u, z0 = z - j + u, a = x0 > z0 ? 1 : 0, b = 1 - a
    return 99 * (sudut(i, j, x0, z0) + sudut(i + a, j + b, x0 - a + G, z0 - b + G) + sudut(i + 1, j + 1, x0 - 1 + 2 * G, z0 - 1 + 2 * G))
  }
}
export const mulus = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
