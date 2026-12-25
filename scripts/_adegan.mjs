/** Dipakai potret.mjs dan ukur.mjs: server Vite sendiri dan Edge tanpa jendela. */
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

export const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..')
export const POS = ['ringkasan', 'datang', 'checkin', 'jadwal', 'keamanan', 'koper', 'gate']

/** --nama nilai, --nama=nilai, atau --nama saja (= '1') */
export function argumen(argv = process.argv.slice(2)) {
  const h = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw new Error(`Argumen tidak dikenal: ${argv[i]}`)
    const [n, v] = argv[i].slice(2).split('=')
    h[n] = v ?? (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : '1')
  }
  return h
}

/** Server sendiri tanpa HMR, supaya halaman tidak dimuat ulang saat agen lain menyimpan berkas. */
export async function bukaServer(url, port = 0) {
  if (url) return { url: url.replace(/\/$/, ''), tutup: async () => {} }
  const p = Number(port) || 5300 + Math.floor(Math.random() * 600)
  const cacheDir = join(tmpdir(), 'giliran-vite', String(process.pid))
  const s = await createServer({ root: AKAR, logLevel: 'error', cacheDir, server: { port: p, strictPort: false, hmr: false, watch: null }, optimizeDeps: { entries: ['uji-adegan.html'], include: ['three', 'react', 'react-dom/client', 'react/jsx-dev-runtime'] } })
  await s.listen()
  return { url: s.resolvedUrls.local[0].replace(/\/$/, ''), tutup: async () => { await s.close(); try { rmSync(cacheDir, { recursive: true, force: true }) } catch { /* dibersihkan sistem */ } } }
}

export async function bukaEdge(gpu, tambahan = []) {
  return chromium.launch({ channel: 'msedge', headless: true, args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', gpu === 'rtx' ? '--force_high_performance_gpu' : '--force_low_power_gpu', ...tambahan] })
}

export async function bukaAdegan(halaman, dasar, param) {
  const q = new URLSearchParams(Object.entries(param).filter(([, v]) => v !== undefined))
  await halaman.goto(`${dasar}/uji-adegan.html?${q}`)
  await halaman.waitForFunction(() => window.uji && (window.uji.siap || window.uji.gagal), null, { timeout: 60_000 })
  const { gagal, galat } = await halaman.evaluate(() => ({ gagal: window.uji.gagal, galat: window.uji.galat }))
  if (gagal) throw new Error(`Adegan gagal: ${gagal}`)
  return galat
}
