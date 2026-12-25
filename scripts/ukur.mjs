/**
 * Mengukur waktu frame adegan dan membandingkannya dengan anggaran desain-3d.md 8.1.
 *   node scripts/ukur.mjs --gpu amd|rtx [--pos checkin] [--t 05.30] [--dpr 1.25] [--ronde 3] [--url http://localhost:5290] [--tetap]
 * Hanya satu pengukuran GPU pada satu waktu (dijaga berkas kunci). Bila laptop sedang ramai, hasilnya dicetak
 * sebagai "tidak sah" dan skrip keluar dengan kode 3, bukan lolos atau gagal. --tetap: ukur walau ramai, tetap ditandai.
 * Waktu = gambar satu frame + readPixels, jadi mencakup CPU dan GPU berurutan.
 * Kode keluar: 0 lolos, 1 melewati anggaran atau galat, 2 GPU salah atau ada pengukuran lain, 3 tidak sah.
 */
import { closeSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { argumen, bukaAdegan, bukaEdge, bukaServer, POS } from './_adegan.mjs'

const ANGGARAN = { amd: { median: 11, p95: 14, panggilan: 140, segitiga: 1_800_000 }, rtx: { median: 6, p95: 9, panggilan: 140, segitiga: 2_500_000 } }
const CPU_RAMAI = 25 // persen, sebelum Edge dibuka

const a = argumen(), gpu = a.gpu ?? 'amd', batas = ANGGARAN[gpu]
if (!batas) throw new Error('--gpu harus amd atau rtx')

const kunci = join(tmpdir(), 'giliran-ukur.kunci')
function ambilKunci() {
  for (let i = 0; i < 2; i++) {
    try { const f = openSync(kunci, 'wx'); writeSync(f, String(process.pid)); closeSync(f); return true } catch (e) { if (e.code !== 'EEXIST') throw e }
    const pid = Number(readFileSync(kunci, 'utf8'))
    try { process.kill(pid, 0); return false } catch { rmSync(kunci, { force: true }) } // pemiliknya sudah mati
  }
  return false
}
const bacaCpu = () => cpus().reduce((h, c) => { const t = c.times; h.diam += t.idle; h.semua += t.user + t.nice + t.sys + t.idle + t.irq; return h }, { diam: 0, semua: 0 })
async function bebanCpu(ms = 3000) { const x = bacaCpu(); await new Promise((r) => setTimeout(r, ms)); const y = bacaCpu(); return 100 * (1 - (y.diam - x.diam) / (y.semua - x.semua)) }
const persentil = (d, p) => [...d].sort((x, y) => x - y)[Math.min(d.length - 1, Math.floor(d.length * p))]

if (!ambilKunci()) { console.error('Ada pengukuran GPU lain yang berjalan. Tunggu sampai selesai.'); process.exit(2) }
let server, edge, kode = 0
try {
  const beban = await bebanCpu(), ramai = beban > CPU_RAMAI
  console.log(`Kondisi: CPU ${beban.toFixed(0)}% sebelum pengukuran${ramai ? ' (RAMAI, angka tidak sah)' : ''}, ${new Date().toLocaleString('id-ID')}`)
  if (ramai && !a.tetap) { console.error('Laptop sedang ramai. Tutup program lain, atau pakai --tetap untuk angka kasar.'); kode = 3 } else {
    server = await bukaServer(a.url, a.port)
    edge = await bukaEdge(gpu, ['--disable-gpu-vsync', '--disable-frame-rate-limit'])
    const daftar = (a.pos ? [a.pos] : POS).flatMap((pos) => (a.t ? [a.t] : ['05.30', '08.30']).map((t) => ({ pos, t, median: [], p95: [], info: null })))
    // Ronde berselang-seling supaya gangguan sesaat tidak menimpa satu baris saja
    for (let r = 0; r < Number(a.ronde ?? 3); r++) for (const d of daftar) {
      const h = await edge.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: Number(a.dpr ?? 1.25) })
      h.on('pageerror', (e) => { console.error('GALAT', e.message); kode = 1 })
      const galat = await bukaAdegan(h, server.url, { pos: d.pos, t: d.t, mutu: 'tinggi', bagian: a.bagian })
      if (galat.length) { console.error('Bagian yang gagal dimuat:', galat.join('; ')); kode = 1 }
      const u = await h.evaluate(() => {
        const x = window.uji.alat, gl = x.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info')
        x.gelung.tahan(true)
        for (let i = 0; i < 40; i++) x.gambar()
        const waktu = [], akhir = performance.now() + 1500
        while (performance.now() < akhir || waktu.length < 60) { window.uji.jam.t += 0.5; x.bingkai.t = window.uji.jam.t; waktu.push(x.gambar()) }
        const { calls, triangles } = x.renderer.info.render, { geometries, textures } = x.renderer.info.memory
        return { nama: gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER), waktu, calls, triangles, geometries, textures, lod: x.bingkai.lod }
      })
      if (!(gpu === 'amd' ? /AMD|Radeon/ : /NVIDIA/).test(u.nama)) { console.error(`GPU salah: ${u.nama}`); process.exitCode = 2; throw new Error('GPU tidak sesuai --gpu') }
      if (r === 0 && d === daftar[0]) console.log(u.nama)
      d.median.push(persentil(u.waktu, 0.5)); d.p95.push(persentil(u.waktu, 0.95)); d.info = u
      await h.close()
    }
    for (const d of daftar) {
      const m = persentil(d.median, 0.5), p = persentil(d.p95, 0.5), lewat = []
      if (m > batas.median) lewat.push('median'); if (p > batas.p95) lewat.push('p95')
      if (d.info.calls > batas.panggilan) lewat.push('panggilan'); if (d.info.triangles > batas.segitiga) lewat.push('segitiga')
      // Jumlah panggilan dan segitiga tetap sah walau laptop ramai
      if (lewat.some((x) => !ramai || x === 'panggilan' || x === 'segitiga')) kode = 1
      console.log(`${d.pos.padEnd(10)} ${d.t}  median ${m.toFixed(1)} ms  p95 ${p.toFixed(1)} ms  panggilan ${d.info.calls}  segitiga ${(d.info.triangles / 1e6).toFixed(2)} jt  LOD ${d.info.lod}  tekstur ${d.info.textures}${lewat.length ? `  LEWAT: ${lewat.join(', ')}` : ''}`)
    }
    const akhir = await edge.close().then(() => { edge = undefined; return bebanCpu(2000) })
    console.log(`CPU ${akhir.toFixed(0)}% sesudah pengukuran.`)
    if ((ramai || akhir > CPU_RAMAI) && !kode) { console.log('Tidak sah sebagai bukti anggaran: laptop ramai.'); kode = 3 }
  }
} catch (e) { console.error(e.message); kode = process.exitCode || 1 } finally { await edge?.close(); await server?.tutup(); rmSync(kunci, { force: true }) }
process.exitCode = kode
