import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Uint32BufferAttribute, Vector3 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { acak } from '../../mesin/acak'
import { rakit } from '../rakit'
import { simplex } from './kebisingan'
import { Penyusun } from './penyusun'

const DAUN = '#93BF9A', DAUN_TUA = '#7FAF8A', DAUN_MUDA = '#A6CDA8', BATANG = '#A58A72'
const bola = new Map<number, BufferGeometry>()
/** Bola segi tiga yang verteksnya sudah disatukan, sekali per tingkat rinci. */
function bolaDasar(d: number): BufferGeometry {
  let g = bola.get(d)
  if (!g) { const a = new IcosahedronGeometry(1, d); a.deleteAttribute('uv'); a.deleteAttribute('normal'); bola.set(d, (g = mergeVertices(a, 1e-4))); a.dispose() }
  return g.clone()
}
/** Gumpalan daun: bola yang digeser derau, normal tetap membulat supaya bayangannya lembut. */
function gumpal(p: Penyusun, x: number, y: number, z: number, r: number, gepeng: number, warna: string, d: number, seed: number) {
  const g = bolaDasar(d)
  const a = g.attributes.position!, n = simplex(seed), v = new Vector3()
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = r * (1 + 0.13 * n(v.x * 1.6 + v.y, v.z * 1.6 - v.y) + 0.05 * n(v.x * 4 + 9, v.z * 4 + v.y * 3)); a.setXYZ(i, v.x * k, v.y * k * gepeng, v.z * k) }
  g.computeVertexNormals(); g.applyMatrix4(new Matrix4().makeTranslation(x, y, z))
  p.tempel(g, warna, { tint: 1, ao: 0.74, aoTinggi: r * 1.3, kasar: 0.95 })
}

/** Pohon cadangan bila model Blender tidak ada: jari-jari tajuk 1,05 dan tinggi 3. */
export const buatPohon = rakit('sekitar.pohon', (lod: 0 | 1 | 2): BufferGeometry => {
  const p = new Penyusun(), r = acak(31), d = [3, 2, 1][lod]!, sisi = [10, 7, 5][lod]!, n = [8, 6, 4][lod]!
  p.batang(BATANG, new Vector3(0, -0.2, 0), new Vector3(0.03, 1.15, 0), 0.13, 0.08, sisi, { ao: 0.7 })
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.5, q = 0.46 + r() * 0.12, y = 1.75 + r() * 0.42, x = Math.cos(a) * q, z = Math.sin(a) * q
    if (lod < 2) p.batang(BATANG, new Vector3(0.03, 1, 0), new Vector3(x * 0.8, y - 0.1, z * 0.8), 0.055, 0.025, 5)
    gumpal(p, x, y, z, 0.47 + r() * 0.08, 0.86, i % 3 === 0 ? DAUN_TUA : DAUN, Math.max(1, d - 1), 40 + i)
  }
  gumpal(p, 0, 2.25, 0, 0.68, 0.92, DAUN_MUDA, d, 50)
  return p.jadi('pohon')
}, [[0], [1], [2], [1]])
export const buatSemak = rakit('sekitar.semak', (): BufferGeometry => {
  const p = new Penyusun()
  gumpal(p, 0, 0.42, 0, 0.62, 0.82, DAUN, 2, 81); gumpal(p, 0.5, 0.3, 0.2, 0.42, 0.85, DAUN_MUDA, 1, 82); gumpal(p, -0.38, 0.28, 0.36, 0.4, 0.8, DAUN_TUA, 1, 83)
  return p.jadi('semak')
})

/**
 * Menabur helai daun di permukaan tajuk supaya siluetnya berjumbai, bukan bola mulus. Helai kira-kira menempel pada permukaan, terangnya
 * berbeda-beda, dan bernormal permukaan supaya cahayanya tetap lembut. `besar` dalam satuan model.
 */
export function rimbun(g: BufferGeometry, banyak: number, besar: number, seed: number): BufferGeometry {
  const P = g.attributes.position!, N = g.attributes.normal!, C = g.attributes.color!, D = g.attributes.aData!, I = g.index, r = acak(seed), nt = (I ? I.count : P.count) / 3
  const sudut = (t: number, k: number) => (I ? I.getX(t * 3 + k) : t * 3 + k), a = new Vector3(), b = new Vector3(), c = new Vector3(), jumlah: number[] = [], daun: number[] = []
  let luas = 0
  for (let t = 0; t < nt; t++) {
    const i = sudut(t, 0); if (C.getX(i) > C.getY(i)) continue // batang
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, sudut(t, 1)).sub(a); c.fromBufferAttribute(P, sudut(t, 2)).sub(a); luas += b.cross(c).length(); jumlah.push(luas); daun.push(t)
  }
  const pos: number[] = [], nor: number[] = [], col: number[] = [], dat: number[] = [], idx: number[] = [], n = new Vector3(), u = new Vector3(), v = new Vector3(), p = new Vector3()
  for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(C.getX(i), C.getY(i), C.getZ(i)); dat.push(D.getX(i), D.getY(i), D.getZ(i), D.getW(i)) }
  for (let t = 0; t < nt; t++) idx.push(sudut(t, 0), sudut(t, 1), sudut(t, 2))
  for (let q = 0; q < banyak && daun.length; q++) {
    const cari = r() * luas; let lo = 0, hi = jumlah.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (jumlah[m]! < cari) lo = m + 1; else hi = m }
    let s = r(), w = r(); if (s + w > 1) { s = 1 - s; w = 1 - w }
    const t = daun[lo]!, i = sudut(t, 0), j = sudut(t, 1), k = sudut(t, 2), z = 1 - s - w
    p.set(0, 0, 0).addScaledVector(a.fromBufferAttribute(P, i), z).addScaledVector(b.fromBufferAttribute(P, j), s).addScaledVector(c.fromBufferAttribute(P, k), w)
    n.set(0, 0, 0).addScaledVector(a.fromBufferAttribute(N, i), z).addScaledVector(b.fromBufferAttribute(N, j), s).addScaledVector(c.fromBufferAttribute(N, k), w).normalize()
    // helai miring acak terhadap permukaan, ujungnya terangkat keluar
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize().addScaledVector(n, 0.15 + r() * 0.65).normalize(); v.crossVectors(n, u).normalize()
    const L = besar * (0.7 + r() * 0.7), W = L * 0.36, o = pos.length / 3, terang = 0.8 + r() * 0.42, ao = D.getX(i) * z + D.getX(j) * s + D.getX(k) * w
    a.crossVectors(u, v).normalize(); if (a.dot(n) < 0) { v.negate(); a.negate() }
    a.lerp(n, 0.55).normalize(); p.addScaledVector(n, 0.004)
    for (const [x, y] of [[-0.25, 0], [0.35, -1], [1, 0], [0.35, 1]] as const) { pos.push(p.x + u.x * L * x + v.x * W * y, p.y + u.y * L * x + v.y * W * y, p.z + u.z * L * x + v.z * W * y); nor.push(a.x, a.y, a.z); col.push(C.getX(i) * terang, C.getY(i) * (terang + 0.03), C.getZ(i) * terang * 0.97); dat.push(Math.min(1, ao + 0.1), D.getY(i), 0, D.getW(i)) }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const h = new BufferGeometry(); h.name = g.name
  h.setAttribute('position', new Float32BufferAttribute(pos, 3)); h.setAttribute('normal', new Float32BufferAttribute(nor, 3)); h.setAttribute('color', new Float32BufferAttribute(col, 3)); h.setAttribute('aData', new Float32BufferAttribute(dat, 4)); h.setIndex(new Uint32BufferAttribute(idx, 1)); h.computeBoundingSphere()
  return h
}
/** Rumpun rumput: bilah lancip dua sisi, menyebar dari satu titik. Tinggi 1 satuan. */
export function buatRumpun(): BufferGeometry {
  const p = new Penyusun(), r = acak(97)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + r() * 0.6, c = Math.cos(a), s = Math.sin(a), q = 0.08 + r() * 0.16, t = 0.55 + r() * 0.45, k = 0.25 + r() * 0.35, w = 0.055, x = c * q, z = s * q, w1 = ['#93BE93', '#86B28A', '#A3C79D'][i % 3]!
    const kiri = [x - s * w, 0, z + c * w] as const, kanan = [x + s * w, 0, z - c * w] as const, ujung = [x + c * k, t, z + s * k] as const
    p.segi4(w1, kiri, kanan, ujung, ujung); p.segi4(w1, kanan, kiri, ujung, ujung)
  }
  const g = p.jadi('rumpun'), n = g.attributes.normal!
  for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.2, 0.96, n.getZ(i) * 0.2)
  return g
}
