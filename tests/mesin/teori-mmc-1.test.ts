import { test } from 'vitest'
import { ujiMMc } from './antrean'

test('M/M/c (c, rho) = (1, 0.7) dan hukum Little', { timeout: 180_000 }, () => ujiMMc(1, 0.7))
