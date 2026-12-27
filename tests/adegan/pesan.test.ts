import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { langkahJam, perluAcuan } from '../../src/adegan/pesan'

const acuan = { t: 100, laju: 20, saat: 1000 }

it('jam di Worker mengikuti halaman dan tidak pernah mundur', () => {
  let t = 100
  for (let i = 1; i <= 600; i++) { const baru = langkahJam(t, acuan, 1000 + (i * 1000) / 60, 1 / 60); expect(baru).toBeGreaterThanOrEqual(t); t = baru }
  expect(t).toBeCloseTo(300, 0)
})
it('jeda dan geseran jam langsung diikuti', () => {
  expect(langkahJam(100, { t: 140, laju: 0, saat: 0 }, 5000, 0.016)).toBe(140)
  expect(langkahJam(100, { t: 9000, laju: 20, saat: 0 }, 0, 0.016)).toBe(9000)
})
it('acuan baru dikirim hanya bila perlu', () => {
  expect(perluAcuan(acuan, 110, 20, 1500)).toBe(false)
  expect(perluAcuan(acuan, 110, 0, 1500)).toBe(true)
  expect(perluAcuan(acuan, 500, 20, 1500)).toBe(true)
  expect(perluAcuan(acuan, 150, 20, 3500)).toBe(true)
})
it('inti adegan tidak menyentuh halaman, karena berjalan di Worker', () => {
  const s = readFileSync(new URL('../../src/adegan/inti.ts', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
  expect(s).not.toMatch(/\b(document|window)\./)
})
