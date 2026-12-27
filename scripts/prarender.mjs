/**
 * Sesudah vite build: menaruh layar pertama dan gayanya langsung di index.html. Teks tampil dari HTML saja; main.tsx lalu menggantinya dengan halaman yang hidup.
 *   node scripts/prarender.mjs [folder hasil build]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'

const folder = process.argv[2] ?? 'dist', berkas = join(folder, 'index.html')
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
let isi
try { isi = (await server.ssrLoadModule('/src/prarender.tsx')).isiAwal() } finally { await server.close() }
if (!isi.includes('Kenapa antrean bandara bisa lama?')) throw new Error('prarender: kartu pembuka tidak ada')

let html = readFileSync(berkas, 'utf8')
const ganti = (cari, baru) => { if (!cari.test(html)) throw new Error(`prarender: ${cari} tidak ditemukan`); html = html.replace(cari, () => baru) }
const tautan = /<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/, [, css] = html.match(tautan) ?? []
if (!css) throw new Error('prarender: berkas CSS tidak ditemukan')
// Alamat di dalam CSS relatif terhadap assets/; di HTML relatif terhadap halamannya
const gaya = readFileSync(join(folder, css), 'utf8').replace(/url\((["']?)\.\//g, 'url($1./assets/')
const huruf = readdirSync(join(folder, 'assets')).find((n) => /^overpass-latin-wght-normal.*\.woff2$/.test(n))
ganti(tautan, `<link rel="preload" as="font" type="font/woff2" href="./assets/${huruf}" crossorigin><style>${gaya}</style>`)
// Alamat yang membuka pos atau simulator: layar pertamanya berbeda, jadi yang ini disembunyikan sampai halamannya siap
ganti(/<\/head>/, `<script>location.hash.length>1&&document.documentElement.classList.add('bukan-awal')</script></head>`)
ganti(/<div id="akar"><\/div>/, `<div id="akar" data-prarender>${isi}</div>`)
writeFileSync(berkas, html)
console.log(`prarender: index.html ${(html.length / 1024).toFixed(0)} KB`)
