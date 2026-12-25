import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, expect, test } from 'vitest'
import { buatAset } from '../../src/adegan/aset'

const folder = mkdtempSync(join(tmpdir(), 'giliran-kompres-'))
afterAll(() => rmSync(folder, { recursive: true, force: true }))
const BERKAS = [['orang-hijab.glb', 'orang-hijab'], ['pesawat.glb', 'pesawat'], ['kereta.glb', 'kereta']] as const
const baca = (akar: string) => buatAset(async (url: string) => { const b = readFileSync(join(akar, url.split('/').pop()!)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer })

test('model terkompres dibaca pemuat dan bentuknya sama', async () => {
  for (const [b] of BERKAS) copyFileSync(join('public/model', b), join(folder, b))
  execFileSync(process.execPath, ['scripts/kompres-model.mjs', folder])
  const asli = baca('public/model'), kecil = baca(folder)
  for (const [b, benda] of BERKAS) for (const lod of [0, 1, 2] as const) {
    const x = (await asli.geometri(b, benda, lod))!, y = (await kecil.geometri(b, benda, lod))!
    expect(y.index!.count).toBe(x.index!.count)
    const p = x.boundingBox!, q = y.boundingBox!
    for (const s of ['x', 'y', 'z'] as const) { expect(Math.abs(p.min[s] - q.min[s])).toBeLessThan(0.005); expect(Math.abs(p.max[s] - q.max[s])).toBeLessThan(0.005) }
    const tx = x.getAttribute('aTulang'), ty = y.getAttribute('aTulang')
    expect(!!ty).toBe(!!tx)
    if (tx) expect([...new Set(Array.from(ty!.array))].sort()).toEqual([...new Set(Array.from(tx.array))].sort())
  }
})
