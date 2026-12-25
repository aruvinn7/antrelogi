/**
 * Tangkapan layar adegan.
 *   node scripts/potret.mjs --pos checkin --t 05.30 --keluaran C:/tmp/a.png
 *   node scripts/potret.mjs                      semua pos, 1920x1080 dan 390x844, ke folder sementara
 * Pilihan: --tampilan --musim semi|gugur --lebar --tinggi --dpr --port --url (server yang sudah jalan) --gpu amd|rtx
 *          --bagian orang,lantai2  --rangka  --mutu  --antrean satu  --jadwal gelombang  --jalur 1..4  --baki 1..4  --folder
 */
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { argumen, bukaAdegan, bukaEdge, bukaServer, POS } from './_adegan.mjs'

const a = argumen()
if (a.pos && !POS.includes(a.pos)) throw new Error(`--pos harus salah satu dari ${POS.join(', ')}`)
const folder = resolve(a.folder ?? join(tmpdir(), 'giliran-potret'))
const ukuran = a.lebar || a.tinggi || a.pos ? [[Number(a.lebar ?? 1920), Number(a.tinggi ?? 1080)]] : [[1920, 1080], [390, 844]]
const mulai = performance.now(), catat = (n) => a.waktu && console.log(n, Math.round(performance.now() - mulai))
const server = await bukaServer(a.url, a.port)
let edge
try {
  catat('server')
  edge = await bukaEdge(a.gpu)
  catat('edge')
  for (const [lebar, tinggi] of ukuran) for (const pos of a.pos ? [a.pos] : POS) {
    const h = await edge.newPage({ viewport: { width: lebar, height: tinggi }, deviceScaleFactor: Number(a.dpr ?? 1) })
    h.on('pageerror', (e) => { console.error('GALAT', e.message); process.exitCode = 1 })
    h.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { console.error(m.type(), m.text().slice(0, 600)); if (m.type() === 'error') process.exitCode = 1 } })
    const galat = await bukaAdegan(h, server.url, { pos, tampilan: a.tampilan, musim: a.musim, t: a.t, bagian: a.bagian, rangka: a.rangka, mutu: a.mutu, antrean: a.antrean, jadwal: a.jadwal, jalur: a.jalur, baki: a.baki, seed: a.seed })
    if (galat.length) { console.error('Bagian yang gagal dimuat:', galat.join('; ')); process.exitCode = 1 }
    catat('siap')
    await h.waitForLoadState('networkidle')
    await h.waitForTimeout(900) // larut dan ekor gelung selesai
    const info = await h.evaluate(() => { const x = window.uji.alat; x.gambar(); return { ...x.renderer.info.render, lod: x.bingkai.lod, ppm: +x.bingkai.ppm.toFixed(1) } })
    const keluaran = resolve(a.keluaran ?? join(folder, `${pos}-${lebar}x${tinggi}.png`))
    mkdirSync(dirname(keluaran), { recursive: true })
    await h.screenshot({ path: keluaran, ...(/\.jpe?g$/.test(keluaran) ? { type: 'jpeg', quality: 88 } : {}) })
    console.log(`${keluaran}  panggilan ${info.calls}, segitiga ${info.triangles}, ppm ${info.ppm}, LOD ${info.lod}`)
    await h.close()
  }
} finally { await edge?.close(); await server.tutup() }
