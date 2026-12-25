import { expect, test } from 'vitest'
import { tetap, tungguAntrean } from './antrean'

test('M/D/1 rho 0,8: rumus Pollaczek-Khinchine', { timeout: 180_000 }, () => {
  const teori = (0.8 * 150) / (2 * (1 - 0.8))
  expect(Math.abs(tungguAntrean(1, 0.8, 3, tetap) / teori - 1)).toBeLessThanOrEqual(0.05)
})
