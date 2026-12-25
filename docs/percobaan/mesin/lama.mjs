// Lama hitung 40 variasi di Node dan di Edge dengan CPU diperlambat (CDP), bukan HP asli.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { banyakSeed } from './mesin.mjs'
let t = performance.now(); banyakSeed({}, 40); console.log('Node dingin', Math.round(performance.now() - t), 'ms'); for (let i = 0; i < 2; i++) { t = performance.now(); banyakSeed({}, 40); console.log('Node panas', Math.round(performance.now() - t), 'ms') }
const { chromium } = createRequire('D:/app/project/warehousing/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'msedge', headless: true }), kode = readFileSync(new URL('mesin.mjs', import.meta.url), 'utf8')
for (const pelan of [1, 4, 6]) { const p = await b.newPage(), c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: pelan })
  console.log('Edge CPU', pelan + 'x lebih lambat', await p.evaluate(async (kode) => { const m = await import(URL.createObjectURL(new Blob([kode], { type: 'text/javascript' }))), o = {}; for (const n of [8, 40, 40]) { const t = performance.now(); m.banyakSeed({}, n); (o[n] ??= []).push(Math.round(performance.now() - t)) } return JSON.stringify(o) }, kode)); await p.close() }
await b.close()
