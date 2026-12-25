// Ukur bagian render di Edge headless 1920×1080. Pakai: node ukur.mjs <amd|rtx> <bagian> [--potret]
// Jalankan satu per satu. Hasil ditambahkan ke hasil-ukur.json.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const { chromium } = createRequire('D:/app/project/warehousing/package.json')('playwright-core')
const here = dirname(fileURLToPath(import.meta.url)), three = 'D:/app/project/warehousing/node_modules/three'
const [, , gpu, bagian, potret] = process.argv
const DASAR = { bahan: 'standar-tekstur', statis: 250000, kaca: 4, orang: 400, tri: 300, bayangan: 'planar' }
const UJI = {
  // adegan mendekati akhir: lantai panggang, tepi gelap, bayangan planar, 1.000 orang
  gabungan: [{ orang: 560, tri: 300 }, { orang: 1000, tri: 300 }, { orang: 1000, tri: 1000 }, { orang: 560, tri: 1000, setengahTinggi: 22, pusat: [-12, 24, 0] }, { orang: 560, tri: 3000, setengahTinggi: 10, pusat: [2, 0, -5] }, { orang: 1000, tri: 300, dpr: 1.5 }].map((x) => ({ ...DASAR, statis: 400000, panggang: true, gelap: true, rim: true, ...x })),
  orang: [400, 1000].flatMap((orang) => [300, 1000, 3000].map((tri) => ({ ...DASAR, bayangan: 'tidak', orang, tri }))),
  teknik: ['tulang', 'verteks'].flatMap((teknik) => [[400, 300], [1000, 300], [1000, 1000]].map(([orang, tri]) => ({ ...DASAR, bayangan: 'tidak', teknik, orang, tri }))),
  bayangan: [{ bayangan: 'tidak' }, { bayangan: 'bercak' }, { bayangan: 'planar', triBay: 150 }, { bayangan: 'peta-orang', ukuranPeta: 2048 }, { bayangan: 'peta-semua', ukuranPeta: 2048 }, { bayangan: 'peta-semua', ukuranPeta: 4096 }, { bayangan: 'peta-semua', ukuranPeta: 4096, bekukan: true }].map((x) => ({ ...DASAR, ...x })),
  statis: [100000, 250000, 400000, 700000, 1000000].map((statis) => ({ ...DASAR, statis })),
  bahan: ['lambert', 'standar', 'standar-tekstur'].map((bahan) => ({ ...DASAR, bahan })),
  piksel: [{ dpr: 1, msaa: false }, { dpr: 1 }, { dpr: 1.25 }, { dpr: 1.5 }, { dpr: 2 }, { kaca: 0 }, { kaca: 12 }].map((x) => ({ ...DASAR, ...x })),
  larut: [{}, { larut: 1000 }, { tri: 1000 }].map((x) => ({ ...DASAR, bayangan: 'tidak', orang: 1000, ...x })),
  dekat: [{ setengahTinggi: 12, pusat: [-14, 24, 0] }, { setengahTinggi: 12, pusat: [-14, 24, 0], tri: 3000 }, { setengahTinggi: 12, pusat: [-14, 24, 0], tri: 3000, orang: 1000 }].map((x) => ({ ...DASAR, ...x })),
}
const srv = createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/three/') ? join(three, u.slice(7)) : join(here, u); if (!existsSync(f)) return a.writeHead(404).end(); a.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png' }[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f)) }).listen(0)
const jaga = setTimeout(() => { console.error('lewat 100 detik'); process.exit(1) }, 100_000)
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', gpu === 'amd' ? '--force_low_power_gpu' : '--force_high_performance_gpu'] })
const p = await br.newPage({ viewport: { width: 1920, height: 1080 } })
p.on('pageerror', (e) => { console.error('GALAT', e.message); process.exitCode = 1 }); let galat = 0; p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/404/.test(m.text()) && galat++ < 3 && (process.exitCode = 1, console.error(m.type(), m.text().slice(0, 900))))
await p.goto(`http://localhost:${srv.address().port}/uji.html`); await p.waitForFunction(() => window.siap)
const nama = await p.evaluate(() => window.gpu); if (!(gpu === 'amd' ? /AMD|Radeon/ : /NVIDIA/).test(nama)) throw new Error('GPU salah: ' + nama)
console.log(nama)
const kini = UJI[bagian], RONDE = potret ? 1 : 3, kumpul = kini.map(() => [])
// Ronde berselang-seling supaya gangguan sesaat dan naik-turun clock tidak menimpa satu baris saja
for (let r = 0; r < RONDE; r++) for (const [i, o] of kini.entries()) {
  kumpul[i].push(await p.evaluate((x) => window.uji(x), { ...o, ms: 1500, simpan: !!potret }))
  if (potret) { await p.screenshot({ path: join('D:/Temp/claude/s/783589427319/scratchpad', `${bagian}-${i + 1}.png`) }); await p.evaluate(() => document.body.replaceChildren()) }
}
const tengah = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]
const out = kini.map((o, i) => { const k = kumpul[i], h = { ...k[0], median: tengah(k.map((x) => x.median)), p95: tengah(k.map((x) => x.p95)), cpu: tengah(k.map((x) => x.cpu)), ronde: k.map((x) => x.median) }; console.log(JSON.stringify(Object.fromEntries(Object.entries(o).filter(([q, v]) => kini.some((z) => z[q] !== v)))), JSON.stringify(h)); return { gpu, bagian, ...o, hasil: h } })
const f = join(here, 'hasil-ukur.json'), lama = existsSync(f) ? JSON.parse(readFileSync(f)) : []
if (!potret) writeFileSync(f, JSON.stringify([...lama.filter((x) => !(x.gpu === gpu && x.bagian === bagian)), ...out.map((x) => ({ ...x, renderer: nama }))], null, 0).replaceAll('},{', '},\n{'))
await br.close(); srv.close(); clearTimeout(jaga)
