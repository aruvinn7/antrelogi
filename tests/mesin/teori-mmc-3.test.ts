import { test } from 'vitest'
import { ujiMMc } from './antrean'

test('M/M/c (c, rho) = (6, 0.9) dan hukum Little', { timeout: 180_000 }, () => ujiMMc(6, 0.9))
