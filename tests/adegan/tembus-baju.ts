import { readFileSync } from 'node:fs'

/** Mengukur celana yang menembus baju pada pose sebenarnya: bintik gelap di keliman. Dipakai gerak-tubuh.test.ts. */
type T3 = [number, number, number]
interface Sudut { p: T3; n: T3; t: [number, number]; w: number }
interface Contoh { v: Sudut[]; k: number[] }
interface Tubuh { celana: Contoh[]; baju: Sudut[][] }

/** Segitiga celana dan baju dekat keliman dari satu LOD berkas GLB buatan pustaka.py. */
export function bacaTubuh(berkas: string, lod: number): Tubuh {
  const b = readFileSync(berkas), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), nj = dv.getUint32(12, true)
  const g = JSON.parse(b.subarray(20, 20 + nj).toString()), dasar = 28 + nj
  const mesh = g.meshes.find((m: { name: string }) => m.name.endsWith(`_LOD${lod}`))
  const semua: { v: Sudut[]; bahan: string }[] = []
  for (const pr of mesh.primitives) {
    const baca = (a: number, k: number, besar: number, f: (o: number) => number) => { const x = g.accessors[a], v = g.bufferViews[x.bufferView], langkah = v.byteStride ?? k * besar; return Array.from({ length: x.count }, (_, i) => Array.from({ length: k }, (_, j) => f(dasar + (v.byteOffset ?? 0) + i * langkah + j * besar))) }
    const A = pr.attributes, p = baca(A.POSITION, 3, 4, (o) => dv.getFloat32(o, true)), n = baca(A.NORMAL, 3, 1, (o) => dv.getInt8(o) / 127), t = baca(A._TULANG, 2, 1, (o) => dv.getUint8(o)), w = baca(A._BOBOT, 1, 1, (o) => dv.getUint8(o) / 255), ix = baca(pr.indices, 1, 2, (o) => dv.getUint16(o, true)).flat()
    const sudut = p.map((q, i) => ({ p: q as T3, n: n[i] as T3, t: t[i] as [number, number], w: w[i]![0]! }))
    for (let i = 0; i < ix.length; i += 3) semua.push({ v: [sudut[ix[i]!]!, sudut[ix[i + 1]!]!, sudut[ix[i + 2]!]!], bahan: g.materials[pr.material].name })
  }
  // Rompi petugas sewarna celana; dibedakan dari tinggi bagian yang tersambung
  const induk = new Map<string, string>(), kunci = (s: Sudut) => s.p.map((x) => x.toFixed(4)).join(), akar = (k: string): string => { while (induk.get(k) !== k) k = induk.get(k)!; return k }
  for (const { v, bahan } of semua) { const k = v.map((s) => bahan + kunci(s)); for (const x of k) if (!induk.has(x)) induk.set(x, x); for (const x of k) induk.set(akar(x), akar(k[0]!)) }
  const puncak = new Map<string, number>()
  for (const { v, bahan } of semua) for (const s of v) { const a = akar(bahan + kunci(s)); puncak.set(a, Math.max(puncak.get(a) ?? 0, s.p[1])) }
  const celana: Contoh[] = [], baju: Sudut[][] = []
  for (const { v, bahan } of semua) {
    const tinggi = puncak.get(akar(bahan + kunci(v[0]!)))!
    if (bahan === 'biru-tua' && tinggi < 1.01) {
      // titik contoh di dalam tiap segitiga; sebobot dengan sudutnya
      const N = lod ? 5 : 2
      if (Math.max(...v.map((s) => s.p[1])) > 0.7) for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const k = [i / N, j / N, 1 - (i + j) / N]; celana.push({ v, k }) }
    } else if ((bahan === 'biru-tua' || bahan === 'warna-instance' || bahan === 'putih' || bahan === 'kuning') && v.every((s) => s.t[0] !== 3 && s.t[0] !== 4 && s.t[0] !== 5 && s.t[0] !== 6) && Math.min(...v.map((s) => s.p[1])) < 1.1 && Math.max(...v.map((s) => s.p[1])) - Math.min(...v.map((s) => s.p[1])) > 0.001) baju.push(v)
  }
  return { celana, baju }
}

/** Dalamnya tembusan terbesar (m) dan banyaknya titik contoh yang menembus. `M(b)` = matriks 3x4 tulang b. */
export function ukurTembus(t: Tubuh, M: (b: number) => number[], dari = 0.0005): { dalam: number; banyak: number; letak: T3 } {
  const m = Array.from({ length: 14 }, (_, b) => M(b)), simpan = new Map<Sudut, { p: T3; n: T3 }>()
  const kulit = (s: Sudut) => {
    let r = simpan.get(s)
    if (!r) { const a = m[s.t[0]]!, c = m[s.t[1]]!, w = s.w, f = (v: T3, d: number) => [0, 4, 8].map((o) => { const k = (q: number[]) => q[o]! * v[0] + q[o + 1]! * v[1] + q[o + 2]! * v[2] + q[o + 3]! * d; return k(a) * w + k(c) * (1 - w) }) as T3; r = { p: f(s.p, 1), n: f(s.n, 0) }; simpan.set(s, r) }
    return r
  }
  const seg = t.baju.map((v) => { const [a, b, c] = v.map((s) => kulit(s).p) as [T3, T3, T3], u = b.map((x, i) => x - a[i]!) as T3, w = c.map((x, i) => x - a[i]!) as T3; return { a, u, w } })
  let dalam = 0, banyak = 0, letak: T3 = [0, 0, 0]
  for (const { v, k } of t.celana) {
    const q = v.map(kulit), p = [0, 1, 2].map((i) => q[0]!.p[i]! * k[0]! + q[1]!.p[i]! * k[1]! + q[2]!.p[i]! * k[2]!) as T3, d = [0, 1, 2].map((i) => -(q[0]!.n[i]! * k[0]! + q[1]!.n[i]! * k[1]! + q[2]!.n[i]! * k[2]!)) as T3, l = Math.hypot(...d)
    if (l < 0.1) continue
    let h = Infinity
    for (const { a, u, w } of seg) {
      const px = d[1] * w[2] - d[2] * w[1], py = d[2] * w[0] - d[0] * w[2], pz = d[0] * w[1] - d[1] * w[0], det = u[0] * px + u[1] * py + u[2] * pz
      if (det < 1e-9) continue // hanya sisi luar baju
      const tx = p[0] - a[0], ty = p[1] - a[1], tz = p[2] - a[2], e = (tx * px + ty * py + tz * pz) / det
      if (e < 0 || e > 1) continue
      const qx = ty * u[2] - tz * u[1], qy = tz * u[0] - tx * u[2], qz = tx * u[1] - ty * u[0], f = (d[0] * qx + d[1] * qy + d[2] * qz) / det
      if (f < 0 || e + f > 1) continue
      const j = ((w[0] * qx + w[1] * qy + w[2] * qz) / det) * l
      if (j > 0 && j < h) h = j
    }
    if (h > dari && h < 0.06) { banyak++; if (h > dalam) { dalam = h; letak = v.reduce((x, y, i) => x.map((c, r) => c + y.p[r]! * k[i]!) as T3, [0, 0, 0] as T3) } }
  }
  return { dalam, banyak, letak }
}
