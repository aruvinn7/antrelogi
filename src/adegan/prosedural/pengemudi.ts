import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three'
import { Penyusun } from './penyusun'

const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** Orang duduk memegang kemudi, menghadap +x; (x, y, z) = tempat pinggulnya di jok. Rompi kuning dan topi biru seperti petugas apron lain. `ringkas` = beberapa kotak saja, untuk dilihat dari jauh dan bayangannya. */
export function dudukkan(p: Penyusun, x: number, y: number, z: number, ringkas = false): void {
  const m = new Matrix4().makeTranslation(x, y, z), o = { m, kasar: 0.8 }, KULIT = '#C98F6B', CELANA = '#24405A', ROMPI = '#FFCB52'
  if (ringkas) {
    p.kotak(ROMPI, -0.13, 0.12, 0, 0.48, -0.2, 0.2, o).kotak(KULIT, -0.08, 0.11, 0.5, 0.72, -0.08, 0.08, o).kotak('#2F8FCB', -0.1, 0.16, 0.72, 0.82, -0.1, 0.1, o).kotak(CELANA, 0, 0.5, -0.02, 0.14, -0.19, 0.19, o)
    return
  }
  p.bulat(ROMPI, -0.13, 0.12, -0.02, 0.5, -0.2, 0.2, 0.1, 1, o); p.kotak('#F4F7F9', -0.134, 0.124, 0.16, 0.21, -0.204, 0.204, o)
  p.bulat(KULIT, -0.09, 0.12, 0.55, 0.79, -0.09, 0.09, 0.09, 1, o)
  p.tabung('#2F8FCB', 0.005, 0, 0.71, 0.82, 0.115, 0.085, 8, o); p.kotak('#2F8FCB', 0.1, 0.21, 0.72, 0.745, -0.08, 0.08, { ...o, bawah: true })
  for (const s of [-1, 1]) {
    p.batang(CELANA, v3(0, 0.05, s * 0.1), v3(0.43, 0.07, s * 0.12), 0.085, 0.07, 5, o); p.batang(CELANA, v3(0.42, 0.09, s * 0.12), v3(0.5, -0.36, s * 0.12), 0.07, 0.05, 5, o); p.kotak('#2B3940', 0.44, 0.66, -0.44, -0.35, s * 0.12 - 0.045, s * 0.12 + 0.045, o)
    p.batang('#F4F7F9', v3(0, 0.42, s * 0.22), v3(0.17, 0.22, s * 0.24), 0.055, 0.045, 5, o); p.batang(KULIT, v3(0.17, 0.22, s * 0.24), v3(0.42, 0.27, s * 0.13), 0.04, 0.035, 5, o)
  }
}
/** Pengemudi di jok traktor koper (traktor.glb). */
export function buatPengemudi(ringkas = false): BufferGeometry { const p = new Penyusun(); dudukkan(p, -0.44, 0.99, 0, ringkas); return p.jadi('pengemudi') }

/** Salinan geometri model dengan pengemudi di dalamnya, supaya tidak menambah panggilan gambar. Atribut yang tidak dikenal diisi nol. */
export function beriPengemudi(g: BufferGeometry): BufferGeometry {
  const p = buatPengemudi(!g.name.endsWith('LOD0')), h = new BufferGeometry(), n = g.attributes.position!.count, k = p.attributes.position!.count
  for (const [nama, lama] of Object.entries(g.attributes) as [string, BufferAttribute][]) {
    const u = lama.itemSize, baru = new (lama.array.constructor as Float32ArrayConstructor)((n + k) * u), a = new BufferAttribute(baru, u, lama.normalized), q = p.attributes[nama] as BufferAttribute | undefined
    for (let i = 0; i < n; i++) for (let j = 0; j < u; j++) a.setComponent(i, j, lama.getComponent(i, j))
    if (q) for (let i = 0; i < k; i++) for (let j = 0; j < Math.min(u, q.itemSize); j++) a.setComponent(n + i, j, q.getComponent(i, j))
    h.setAttribute(nama, a)
  }
  const I = g.index, J = p.index!, ni = I ? I.count : n, indeks = new Uint32Array(ni + J.count)
  for (let i = 0; i < ni; i++) indeks[i] = I ? I.getX(i) : i
  for (let i = 0; i < J.count; i++) indeks[ni + i] = n + J.getX(i)
  h.setIndex(new BufferAttribute(indeks, 1)); h.name = g.name; h.computeBoundingBox(); h.computeBoundingSphere(); p.dispose()
  return h
}
