import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Uint8BufferAttribute, Vector3 } from 'three'
import { acak } from '../../mesin/acak'
import { rakit } from '../rakit'
import { BARIS, KOLOM, SEL } from './lukis-daun'
import { JENIS, POHON } from './taman'
import { SEED, tinggiTanah } from './terrain'

/** Kumpulan kartu tanaman. Atribut dan artinya sama dengan model dari pohon.py; bacaannya ada di DAUN_V (bahan-luar.ts). */
class Kartu {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private d: number[] = []; private i: number[] = []
  private titik(p: Vector3, n: Vector3, u: number, v: number, terang: number, acak: number, kayu: number, lentur: number, musim: number) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(terang, terang, acak); this.d.push(255, kayu * 255, Math.round(lentur * 255), Math.round(musim * 255))
  }
  private segi(balik = false) { const o = this.p.length / 3 - 4; if (balik) this.i.push(o, o + 2, o + 1, o, o + 3, o + 2); else this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  daun(sel: number, pusat: Vector3, atas: Vector3, x: Vector3, lebar: number, tinggi: number, normal: (q: Vector3) => Vector3, acak: number, terang: (j: number) => number, lentur: (j: number) => number, musim = 1) {
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const q = pusat.clone().addScaledVector(x, (i - 0.5) * lebar).addScaledVector(atas, j * tinggi)
      this.titik(q, normal(q).normalize(), ((sel % KOLOM) + (i ? 0.985 : 0.015)) / KOLOM, (Math.floor(sel / KOLOM) + (j ? 0.985 : 0.015)) / BARIS, terang(j), acak, 0, lentur(j), musim)
    }
    this.segi()
  }
  batang(a: Vector3, b: Vector3, r0: number, r1: number, sisi: number) {
    for (let k = 0; k < sisi; k++) {
      for (const [q, w] of [[k, 0], [k + 1, 0], [k + 1, 1], [k, 1]] as const) { const t = (q / sisi) * 6.283, n = new Vector3(Math.cos(t), 0, Math.sin(t)); this.titik((w ? b : a).clone().addScaledVector(n, w ? r1 : r0), n, q / sisi, w, w ? 0.35 : 0.8, 0.1, 1, w * 0.1, 1) }
      this.segi(true)
    }
  }
  jadi(nama: string): BufferGeometry {
    const g = new BufferGeometry(); g.name = nama
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3)); g.setAttribute('aData', new Uint8BufferAttribute(this.d, 4, true))
    g.setIndex(new Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere()
    return g
  }
}
/** Kubah kartu daun di sekitar `c`. */
function kubah(k: Kartu, c: Vector3, j: Vector3, banyak: number, besar: number, sel: number, seed: number) {
  const r = acak(seed)
  for (let i = 0; i < banyak; i++) {
    const y = 1 - 1.6 * ((i + 0.5) / banyak), t = i * 2.39996, q = Math.sqrt(1 - y * y), a = new Vector3(Math.cos(t) * q, y, Math.sin(t) * q), p = a.clone().multiply(j).multiplyScalar(0.8).add(c)
    const atas = a.clone().add(new Vector3(r() - 0.5, 0.4, r() - 0.5)).normalize(), x = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(atas).normalize()
    k.daun(sel, p.addScaledVector(atas, -besar / 2), atas, x, besar, besar, (v) => v.clone().sub(c).add(new Vector3(0, 0.2, 0)), r(), (w) => 0.45 + 0.3 * y + 0.2 * w, (w) => 0.2 + 0.2 * w)
  }
}
/** Pengganti sederhana bila model Blender tidak ada: jari-jari tajuk 1,7 m. */
export const buatPohon = rakit('sekitar.pohon', (): BufferGeometry => {
  const k = new Kartu(), c = new Vector3(0, 3.2, 0)
  k.batang(new Vector3(0, -0.15, 0), new Vector3(0.05, 3, 0), 0.16, 0.05, 6); kubah(k, c, new Vector3(1.6, 1.4, 1.6), 110, 1, SEL.lebar, 31)
  return k.jadi('pohon')
})
export const buatSemak = rakit('sekitar.semak', (): BufferGeometry => { const k = new Kartu(); kubah(k, new Vector3(0, 0.3, 0), new Vector3(0.7, 0.5, 0.65), 28, 0.55, SEL.semak, 81); return k.jadi('semak') })
/** Rumpun rumput: tiga kartu bersilangan setinggi 1 satuan; menjadi bunga liar lewat data instance. */
export const buatRumpun = rakit('sekitar.rumpun', (): BufferGeometry => {
  const k = new Kartu()
  // tiap kartu rebah keluar, supaya tetap rimbun dilihat dari atas
  for (let i = 0; i < 3; i++) { const t = (i / 3) * 6.283 + 0.35, luar = new Vector3(Math.cos(t), 0, Math.sin(t)), x = new Vector3(-luar.z, 0, luar.x); k.daun(SEL.rumput, luar.clone().multiplyScalar(0.05), luar.clone().multiplyScalar([0.2, 0.75, 0.5][i]!).add(new Vector3(0, 0.8, 0)), x, 0.95, 1, () => new Vector3(0, 1, 0), (i + 0.5) / 3, (j) => 0.6 + 0.4 * j, (j) => 0.55 * j) }
  return k.jadi('rumpun')
})
/** Daun gugur (tiap pohon yang meranggas) dan kelopak (pohon berbunga); geraknya di JATUH_V. */
export const buatJatuh = rakit('sekitar.jatuh', (daun: number, kelopak: number): BufferGeometry => {
  const r = acak(SEED + 80), pos: number[] = [], asal: number[] = [], ac: number[] = [], idx: number[] = [], rontok = POHON.filter((p) => p.palet > 0), bunga = POHON.filter((p) => p.mekar > 0)
  for (let q = 0; q < daun + kelopak; q++) {
    const d = q < daun, isi = d ? rontok : bunga, p = isi[Math.floor(r() * isi.length)]!, t = r() * 6.283, l = Math.sqrt(r()) * p.r * 1.15, a = [r(), r(), r(), r()]
    const x = p.x + Math.cos(t) * l, z = p.z + Math.sin(t) * l, o = pos.length / 3
    for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) { pos.push(u, v, 0); asal.push(x, tinggiTanah(x, z) + p.ky * (JENIS[p.jenis] === 'pohon-sakura' ? 2.3 : 2.6) + r() * 0.01, z, d ? 1 : 0); ac.push(...a) }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const g = new BufferGeometry(); g.name = 'jatuh'
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('aAsal', new Float32BufferAttribute(asal, 4)); g.setAttribute('aAcak', new Float32BufferAttribute(ac, 4)); g.setIndex(new Uint16BufferAttribute(idx, 1))
  return g
}, [[540, 130]])
