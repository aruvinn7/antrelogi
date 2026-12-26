import { readFileSync } from 'node:fs'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { expect, it } from 'vitest'
import { Pudar } from '../../src/adegan/bagian/gedung'
import { KEPALA_ORANG } from '../../src/adegan/bagian/orang'

/** Bahan larut disusun di latar oleh siapkanLarut() di Panggung, jadi Pudar tidak boleh menambah mesh pemanas yang ikut mengantre sebelum adegan tampil. */
it('Pudar hanya berisi mesh yang ditambahkan, dan bahan larutnya baru dipakai saat memudar', () => {
  const akar = new Group(), p = new Pudar(akar), bahan = new MeshStandardMaterial(), m = p.tambah(new Mesh(new BoxGeometry(), bahan))
  expect(akar.children).toEqual([m])
  p.atur(1); expect(m.material).toBe(bahan)
  p.atur(0.5); expect(m.material).not.toBe(bahan); expect(m.visible).toBe(true)
  p.atur(0); expect(m.visible).toBe(false)
})

it('bahan larut disiapkan sesudah adegan tampil', () => {
  const s = readFileSync(new URL('../../src/adegan/Panggung.tsx', import.meta.url), 'utf8')
  expect(s.indexOf('props.current.onSiap()')).toBeGreaterThan(0)
  expect(s.indexOf('await siapkanLarut(')).toBeGreaterThan(s.indexOf('props.current.onSiap()'))
})

/** Tiap texelFetch yang tersalin menambah waktu susun shader; delapan program orang pernah butuh 0,7 sampai 1,2 detik masing-masing. */
it('gerak orang dibaca dalam satu putaran', () => {
  expect(KEPALA_ORANG.match(/texelFetch/g)).toHaveLength(6)
})
