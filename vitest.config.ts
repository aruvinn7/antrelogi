import { defineConfig } from 'vitest/config'

export default defineConfig({ test: { testTimeout: 40_000, // laptop yang sedang sibuk; batas kinerja diuji tersendiri
    include: ['tests/**/*.test.{ts,tsx}'] } })
