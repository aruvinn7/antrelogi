// Potret uji putih di atas putih, keterbacaan orang, dan tone mapping. Pakai: node putih.mjs amd|rtx
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const { chromium } = createRequire('D:/app/project/warehousing/package.json')('playwright-core')
const here = dirname(fileURLToPath(import.meta.url)), three = 'D:/app/project/warehousing/node_modules/three'
const gpu = process.argv[2]
const srv = createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/three/') ? join(three, u.slice(7)) : join(here, u); if (!existsSync(f)) return a.writeHead(404).end(); a.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png' }[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f)) }).listen(0)
const jaga = setTimeout(() => { console.error('lewat 100 detik'); process.exit(1) }, 100_000)
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', gpu === 'amd' ? '--force_low_power_gpu' : '--force_high_performance_gpu'] })
const p = await br.newPage({ viewport: { width: 1920, height: 1080 } })
p.on('pageerror', (e) => { console.error('GALAT', e.message); process.exitCode = 1 }); let galat = 0; p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/404/.test(m.text()) && galat++ < 3 && (process.exitCode = 1, console.error(m.type(), m.text().slice(0, 900))))
await p.goto(`http://localhost:${srv.address().port}/uji.html`); await p.waitForFunction(() => window.siap)
const nama = await p.evaluate(() => window.gpu); if (!(gpu === 'amd' ? /AMD|Radeon/ : /NVIDIA/).test(nama)) throw new Error('GPU salah: ' + nama)
console.log(nama)
const CAHAYA = { langit: 1.948, bawah: '#d3dde2', surya: 1.449 } // atas = 1,0 tepat: (1,948 + 1,449 × 0,8237) / π
const titik = { 'lantai 2 terbuka': [-22.8, 24.02, 10], 'atap gedung': [-67, 13.4, 24], 'sisi +z': [-15, 8, -47.5], 'sisi +x': [-6, 8, -53] }
const dasar = { bahan: 'lambert', statis: 0, kaca: 1, orang: 500, tri: 1000, bayangan: 'planar', triBay: 300, cahaya: CAHAYA, panggang: true, gelap: true, titik }
const out = 'D:/Temp/claude/s/783589427319/scratchpad'
const foto = async (n, o) => { console.log(n, JSON.stringify(await p.evaluate((x) => window.potret(x), { ...dasar, ...o }))); await p.screenshot({ path: join(out, n + '.png') }) }
await foto('luas', {}); await foto('luas-rim', { rim: true })
await foto('dekat', { setengahTinggi: 11, pusat: [-12, 24, 0], rim: true }); await foto('dekat-polos', { setengahTinggi: 11, pusat: [-12, 24, 0], gelap: false })
await foto('keamanan', { setengahTinggi: 13, pusat: [2, 0, -4], rim: true, tri: 3000 })
for (const [n, v] of [['ACES', 4], ['AgX', 6], ['Neutral', 7]]) await foto('nada-' + n, { nada: v, orang: 0 })
await br.close(); srv.close(); clearTimeout(jaga)
