// Potret berkas lokal: node gambar.mjs <masukan.svg|html> <keluaran.png> <lebar> <tinggi>
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const { chromium } = createRequire('D:/app/project/warehousing/package.json')('playwright-core')
const [, , a, b, w, h] = process.argv
const br = await chromium.launch({ channel: 'msedge', headless: true })
const p = await br.newPage({ viewport: { width: +w, height: +h } })
await p.goto(pathToFileURL(resolve(a)).href); await p.screenshot({ path: resolve(b) }); await br.close()
