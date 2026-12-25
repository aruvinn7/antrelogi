import { createHash } from 'node:crypto'
import { BoxGeometry, type BufferGeometry } from 'three'
import { describe, expect, it } from 'vitest'
import { DAFTAR } from '../../src/adegan/daftar'
import { mulaiRakit } from '../../src/adegan/mulai-rakit'
import { buka, kemas, pekerjaan, rakit } from '../../src/adegan/rakit'

/** Sama dengan yang dialami data saat dikirim Worker. */
const pindahkan = (x: unknown) => { const p = new Set<ArrayBufferLike>(), k = kemas(x, p); return buka(structuredClone(k, { transfer: [...p] as ArrayBuffer[] })) }
/** Jenis larik dan sidik seluruh bitanya. */
const bita = (a: ArrayBufferView) => `${a.constructor.name} ${a.byteLength} ${createHash('sha1').update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)).digest('hex')}`
/** Bentuk yang bisa dibandingkan persis. */
const isi = (x: unknown): unknown => {
  const g = x as BufferGeometry
  if (g?.isBufferGeometry) return { nama: g.name, atribut: Object.fromEntries(Object.entries(g.attributes).map(([n, a]) => [n, [bita(a.array), a.itemSize, a.normalized]])), indeks: g.index && bita(g.index.array), jari: g.boundingSphere?.radius }
  if (Array.isArray(x)) return x.map(isi)
  return typeof x === 'object' && x !== null ? Object.fromEntries(Object.entries(x).map(([n, y]) => [n, isi(y)])) : x
}

describe('rakit', () => {
  it('memanggil fungsinya langsung bila tidak ada hasil Worker', () => {
    let n = 0
    const f = rakit('uji.angka', (a: number) => { n++; return a * 2 }, [[3]])
    expect(f(3)).toBe(6); expect(f(4)).toBe(8); expect(n).toBe(2)
  })
  it('nilai biasa di samping geometri ikut utuh', () => expect(isi(pindahkan({ g: new BoxGeometry(1, 2, 3), daftar: [1, 'dua', null] }))).toEqual(isi({ g: new BoxGeometry(1, 2, 3), daftar: [1, 'dua', null] })))
  it('menolak yang tidak bisa dipindah', () => {
    expect(() => kemas({ f: () => 1 }, new Set())).toThrow(); expect(() => kemas(new Map(), new Set())).toThrow()
  })
  it('hasil lewat Worker sama persis dengan hasil langsung, untuk semua yang terdaftar', () => {
    const urutan = DAFTAR.map((d) => d.nama), semua = pekerjaan(urutan).filter((p) => !p.nama.startsWith('uji.'))
    expect(semua.length).toBeGreaterThan(3)
    for (const p of semua) { expect(urutan).toContain(p.nama.split('.')[0]); expect(isi(pindahkan(p.kerja(...p.arg as never[]))), p.kunci).toEqual(isi(p.kerja(...p.arg as never[]))) }
  })
  it('tanpa Worker, menunggu bagian langsung selesai', async () => { const r = mulaiRakit(); await r.siap('sekitar'); r.buang() })
})
