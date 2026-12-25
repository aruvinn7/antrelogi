import { test } from 'vitest'
import { ujiMMc } from './antrean'

test('M/M/c (c, rho) = (8, 0.85) dan hukum Little', { timeout: 180_000 }, () => ujiMMc(8, 0.85))
