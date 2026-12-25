import { readdirSync, readFileSync } from 'node:fs'
import { BoxGeometry, BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three'
import { afterEach, expect, test, vi } from 'vitest'
import { buatAset, gabung, uraikan } from '../../src/adegan/aset'

const dir = 'public/model/'
const baca = async (url: string) => { const b = readFileSync(url); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
afterEach(() => { vi.restoreAllMocks() })

const bahan = (name: string, color = '#ff0000', roughness = 0.4) => Object.assign(new MeshStandardMaterial({ color, roughness }), { name })

test('bahan menjadi warna dan data per verteks; kaca dipisah', () => {
  const g = new Group(); g.name = 'Mobil_LOD1'
  const ao = new BoxGeometry(); ao.setAttribute('color', new BufferAttribute(new Uint8Array(24 * 4).fill(128), 4, true))
  g.add(new Mesh(ao, bahan('biru')), new Mesh(new BoxGeometry(), bahan('warna-instance')), new Mesh(new BoxGeometry(), bahan('menyala')), new Mesh(new BoxGeometry(), bahan('kaca')))
  g.children[1]!.position.x = 5
  const isi = uraikan(g), m = isi.get('mobil')![1]!
  expect(isi.get('mobil-kaca')![1]!.getAttribute('position').count).toBe(24)
  expect(m.getAttribute('position').count).toBe(72)
  const d = m.getAttribute('aData') as BufferAttribute, c = m.getAttribute('color')
  expect([...d.array.slice(0, 4)]).toEqual([128, 0, 0, 102])
  expect([...d.array.slice(24 * 4, 24 * 4 + 4)]).toEqual([255, 255, 0, 102])
  expect([...d.array.slice(48 * 4, 48 * 4 + 4)]).toEqual([255, 0, 255, 102])
  expect([c.getX(0), c.getY(0)]).toEqual([1, 0])
  expect(c.getY(24)).toBe(1)
  expect(m.boundingBox!.max.x).toBeCloseTo(5.5)
})

test('AO nol tetap ditandai sebagai model', () => {
  const g = new BoxGeometry(); g.setAttribute('color', new BufferAttribute(new Uint8Array(24 * 4), 4, true))
  expect((gabung([new Mesh(g, bahan('putih'))]).getAttribute('aData') as BufferAttribute).array[0]).toBe(1)
})

test('satu berkas diunduh sekali; nama tidak peka huruf besar kecil', async () => {
  const ambil = vi.fn(baca), a = buatAset(ambil, dir)
  const [x, y, z] = await Promise.all([a.geometri('xray', 'XRAY', 0), a.geometri('xray', 'xray', 2), a.geometri('xray.glb', 'xray', 0)])
  expect(ambil).toHaveBeenCalledTimes(1)
  expect(x === z).toBe(true)
  expect(x!.index!.count).toBeGreaterThan(y!.index!.count)
  a.buang()
})

test('berkas hilang, bukan GLB, atau benda tak dikenal menghasilkan null', async () => {
  const awas = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(await buatAset(baca, dir).geometri('tidak-ada', 'x', 0)).toBeNull()
  expect(await buatAset(async () => new TextEncoder().encode('<!doctype html><html></html>').buffer as ArrayBuffer, dir).geometri('x', 'x', 0)).toBeNull()
  expect(awas).toHaveBeenCalledTimes(2)
  expect(await buatAset(baca, dir).geometri('xray', 'bukan', 0)).toBeNull()
})

test('semua model terbit terurai lengkap', async () => {
  const a = buatAset(baca, dir)
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.glb'))) {
    const nama = f.slice(0, -4)
    for (const lod of [0, 1, 2] as const) {
      const g = await a.geometri(nama, nama, lod)
      expect(g === null, f).toBe(false)
      for (const n of ['position', 'normal', 'color', 'aData']) expect(g!.getAttribute(n)?.count, `${f} ${n}`).toBe(g!.getAttribute('position').count)
      if (/^(orang|petugas)/.test(nama)) expect(g!.hasAttribute('aTulang'), f).toBe(true)
    }
  }
})

test('LOD yang tidak ada diganti yang terdekat, termasuk LOD3', async () => {
  const g = new Group()
  for (const [n, k] of [['kotak_LOD0', 3], ['kotak_LOD2', 1], ['orang_LOD3', 1]] as const) { const m = new Mesh(new BoxGeometry(1, 1, 1, k), bahan('putih')); m.name = n; g.add(m) }
  const isi = uraikan(g)
  expect(isi.get('kotak')!.map((x) => !!x)).toEqual([true, false, true, false])
  expect(isi.get('orang')![3]).not.toBeNull()
  const a = buatAset(baca, dir)
  // X-ray tidak punya LOD3
  expect(await a.geometri('xray', 'xray', 3)).toBe(await a.geometri('xray', 'xray', 2))
  a.buang()
})
