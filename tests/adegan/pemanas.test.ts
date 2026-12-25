import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** Pudar biasa hanya memanaskan shader mesh biasa. InstancedMesh di dalamnya membuat kunjungan pertama ke pos koper membeku 430-525 ms. */
it('bagian yang berisi InstancedMesh memakai PudarInstans', () => {
  const folder = new URL('../../src/adegan/bagian/', import.meta.url)
  const salah = readdirSync(folder).filter((n) => {
    const isi = readFileSync(new URL(n, folder), 'utf8')
    return n !== 'keamanan.ts' && /new Pudar\(/.test(isi) && /new InstancedMesh\(|\binstans\(/.test(isi)
  })
  expect(salah).toEqual([])
})
