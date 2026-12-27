/** Pemeriksaan di Edge; server harus sudah jalan. node tests/ui/peramban.mjs <desktop|hp|kecil|alur|pulih|semua> [alamat] [folder gambar] [3d]
 * Tanpa "3d", berkas adegan diblokir: antarmuka harus tetap utuh dengan kerangka terminal (KP-02, KP-14). alur dan pulih selalu memakai 3D. */
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'

const [, , mana = 'semua', alamat = 'http://localhost:5290/', folder = 'tests/ui/gambar', adegan] = process.argv
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const UKURAN = { desktop: { width: 1366, height: 768 }, hp: { width: 390, height: 844 }, kecil: { width: 360, height: 640 } }
const POS = ['datang', 'checkin', 'jadwal', 'keamanan', 'koper', 'gate']
mkdirSync(folder, { recursive: true })
const PERBAIKAN = '?penumpang=100&antrean=banyak&loket=6&jadwal=gelombang&jalur=2&baki=3'
const SENDIRI = '?penumpang=100&antrean=banyak&loket=6&jadwal=sendiri&jalur=2&baki=3&petugas=585783&xray=2&ban=2'
const masalah = []
const cek = (benar, pesan) => benar || masalah.push(pesan)
/** Hasil sudah dihitung untuk rancangan yang tampil. */
const hasil = (p) => p.locator('.kartu-gulir .awal-kini b').first().filter({ hasText: /\d/ }).waitFor({ timeout: 30000 })
const browser = await chromium.launch({ channel: 'msedge' })
/** Layar pertama sudah ada di HTML sebelum halamannya hidup, jadi menunggu teks saja tidak cukup. */
const buka = async (p, url) => { await p.goto(url); await p.locator('#akar:not([data-prarender]) .aplikasi').waitFor({ state: 'attached' }) }
/** Adegan digambar di Worker: kode ini dijalankan di sana sebelum isinya. */
const diPekerja = (k, kode) => k.route(/pekerja-panggung[^/]*\.js/, async (r) => { const j = await r.fetch(); await r.fulfill({ response: j, body: `${kode};${await j.text()}` }) })

async function jalankan(nama) {
  const sentuh = nama !== 'desktop'
  const konteks = await browser.newContext({ viewport: UKURAN[nama], hasTouch: sentuh, isMobile: sentuh })
  if (adegan !== '3d') await konteks.route(/Panggung[^/]*\.(js|tsx)/, (r) => r.abort())
  const bukaHash = async (hash, siapkan) => {
    const p = await konteks.newPage()
    const label = `${nama} ${hash || 'awal'}`
    p.on('console', (m) => m.type() === 'error' && !(adegan !== '3d' && /ERR_FAILED|Panggung/.test(m.text())) && masalah.push(`${label}: konsol ${m.text()}`))
    p.on('pageerror', (e) => masalah.push(`${label}: galat ${e.message}`))
    await buka(p, alamat + hash)
    await p.locator('h1:visible').first().waitFor()
    await siapkan?.(p)
    await p.waitForTimeout(500)
    const bocor = await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('.kartu-gulir,.metodologi,.gulir-tabel,.dialog[open]')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName))
    if (bocor.length) masalah.push(`${label}: gulir mendatar ${bocor}`)
    if (/NaN|\{\{|undefined|\[\[/.test(await p.evaluate(() => document.body.innerText))) masalah.push(`${label}: teks rusak`)
    // Angka yang sedang memudar masuk terbaca sebagai kontras rendah
    await p.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((x) => x.effect?.getComputedTiming().endTime < 5000).map((x) => x.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 2000))]))
    await p.evaluate(axe)
    const { violations } = await p.evaluate(() => axe.run())
    for (const v of violations) if (['serious', 'critical'].includes(v.impact)) masalah.push(`${label}: axe ${v.id} ${v.nodes.map((n) => n.target).join(' | ')}`)
    return p
  }
  const foto = async (n, hash, siapkan) => {
    const p = await bukaHash(hash, siapkan)
    await p.screenshot({ path: `${folder}/${nama}-${n}.png` })
    await p.close()
  }
  const layarPertama = () =>
    foto('ringkasan', '', async (p) => {
      await p.waitForTimeout(1500)
      // KP-01: semua terlihat tanpa menggulir
      for (const teks of ['Kenapa antrean bandara bisa lama?', 'Total jam kerja petugas tetap sama', 'Mulai tur', 'Langsung coba simulator', 'Data simulasi.']) {
        const kotak = await p.getByText(teks).first().boundingBox()
        const batas = await p.locator('.kartu-gulir').evaluate((e) => e.getBoundingClientRect().bottom)
        if (!kotak || kotak.y < 0 || kotak.y + kotak.height > (/^(Total|Kenapa)/.test(teks) ? batas : UKURAN[nama].height) + 1) masalah.push(`${nama}: "${teks}" perlu digulir`)
      }
    })
  const tugas =
    nama === 'kecil'
      ? [layarPertama, ...['', '/jadwal', '/keamanan'].map((s) => () => foto(`simulator${s.replace('/', '-')}`, `#simulator${s}`, hasil)), () => foto('checkin', '#checkin')]
      : [
          layarPertama,
          ...POS.map((s) => () =>
            foto(s, `#${s}`, async (p) => {
              await p.waitForTimeout(4000)
            }),
          ),
          () => foto('simulator', '#simulator', hasil),
          ...POS.map((s) => () => foto(`simulator-${s}`, `#simulator/${s}${SENDIRI}`, hasil)),
          () =>
            foto('simulator-perbaikan', '#simulator?penumpang=100&antrean=banyak&loket=6&jadwal=gelombang&jalur=2&baki=3', async (p) => {
              await hasil(p)
              await p.waitForFunction(() => /44\D+10\s*$/.test(document.querySelector('.angka-besar')?.innerText ?? ''), null, { timeout: 30_000 }).catch(() => {}) // perangkat lambat menampilkan 16 pagi dulu, lalu 40
              const t = await p.locator('.angka-besar').innerText()
              cek(/44\D+10\s*$/.test(t), `${nama}: Setelah perbaikan bukan 44 dan 10: ${t}`)
            }),
          () => foto('metodologi', '#metodologi'),
          () => foto('metodologi-rumus', '#metodologi/rumus'),
          () => foto('metodologi-masukan', '#metodologi/masukan'),
          () =>
            foto('istilah-kecil', '#checkin', async (p) => {
              await p.locator('.istilah').first().click()
            }),
          () =>
            foto('tautan-rusak', '#simulator?loket=99', async (p) => {
              if (!(await p.getByText('Tautan ini tidak lengkap').count())) masalah.push(`${nama}: tautan rusak tanpa pesan`)
            }),
          () =>
            foto('istilah', '', async (p) => {
              if (sentuh) await p.getByRole('button', { name: 'Menu' }).click()
              await p.getByRole('button', { name: 'Istilah', exact: true }).click()
            }),
        ]
  await Promise.all(Array.from({ length: 4 }, async () => { for (let t; (t = tugas.shift()); ) await t().catch((e) => masalah.push(`${nama}: ${e.message.split('\n').slice(0, 3).join(' ')}`)) }))
  await konteks.close()
}

/** Keluhan pemilik: 3D yang gagal sekali berubah menjadi denah 2D selamanya. Kini kerangkanya tetap tampil dan 3D pulih sendiri. */
async function pulih() {
  const mode = (p) => p.locator('.wadah-adegan').getAttribute('data-mode')
  const siap = (p) => p.locator('.wadah-adegan[data-mode=siap]').waitFor({ timeout: 60000 })
  const kerangka = async (p, label) => { cek((await p.locator('.kerangka svg').count()) === 1, `pulih ${label}: kerangka tidak tampil`); cek((await p.getByText(/2D/).count()) === 0, `pulih ${label}: masih menyebut 2D`) }
  const kasus = async (label, isi) => {
    const konteks = await browser.newContext({ viewport: UKURAN.desktop }), p = await konteks.newPage()
    try { await isi(p, konteks) } catch (e) { masalah.push(`pulih ${label}: ${e.message.split('\n')[0]}`) }
    await konteks.close()
  }
  await Promise.all([
    kasus('berkas terputus', async (p, k) => {
      let putus = true
      await k.route(/Panggung[^/]*\.(js|tsx)/, (r) => (putus ? r.abort() : r.continue()))
      await buka(p, alamat)
      await p.getByRole('button', { name: 'Coba lagi' }).waitFor({ timeout: 30000 })
      await kerangka(p, 'berkas terputus')
      await p.screenshot({ path: `${folder}/pulih-berkas.png` })
      putus = false
      await siap(p)
    }),
    kasus('tanpa WebGL', async (p, k) => {
      await diPekerja(k, 'OffscreenCanvas.prototype.getContext = () => null')
      await p.addInitScript(() => { const asli = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (j, ...a) { return /webgl/.test(j) ? null : asli.call(this, j, ...a) } })
      await buka(p, alamat)
      await p.getByText(/akselerasi grafis/).waitFor({ timeout: 40000 })
      await p.waitForTimeout(9000)
      await kerangka(p, 'tanpa WebGL')
      cek((await mode(p)) === 'gagal', 'pulih tanpa WebGL: masih mencoba terus')
      await p.screenshot({ path: `${folder}/pulih-webgl.png` })
    }),
  ])
  await kasus('konteks hilang dua kali', async (p, k) => {
    await diPekerja(k, 'const asli = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (j, ...a) { const g = asli.call(this, j, ...a); if (/webgl/.test(j)) self.__gl = g; return g }')
    await buka(p, alamat)
    for (let i = 0; i < 2; i++) {
      await siap(p)
      await p.workers().filter((w) => /pekerja-panggung/.test(w.url())).at(-1).evaluate(() => self.__gl.getExtension('WEBGL_lose_context').loseContext())
      await p.locator('.wadah-adegan[data-mode=memuat]').waitFor({ timeout: 5000 })
      await kerangka(p, 'konteks hilang')
    }
    await siap(p)
  })
}

/** Keluhan pemilik: setelah mengubah simulator, klik pos malah kembali ke tur dan rancangannya hilang. */
async function alur() {
  const konteks = await browser.newContext({ viewport: UKURAN.desktop })
  const p = await konteks.newPage()
  p.on('pageerror', (e) => masalah.push(`alur: galat ${e.message}`))
  const angka = async () => { await p.waitForTimeout(150); await p.waitForFunction(() => !document.querySelector('.kartu [data-redup]'), null, { timeout: 30000 }); return (await p.locator('.kartu-gulir .awal-kini').first().innerText()).replace(/\s+/g, ' ') }
  const di = (pos, isi = '') => cek(p.url().includes(`#simulator${pos}`) && p.url().includes(isi), `alur: seharusnya di simulator${pos} ${isi}, ternyata ${p.url()}`)
  await buka(p, `${alamat}#simulator`)
  await hasil(p)
  // Titik pos di terminal
  await p.locator('.wadah-adegan').getByRole('button', { name: /Keamanan/ }).or(p.locator('.wadah-adegan').getByRole('link', { name: /Keamanan/ })).first().click()
  const sebelum = await angka()
  di('/keamanan')
  await p.getByRole('button', { name: 'Tambah jalur buka' }).click()
  const sesudah = await angka()
  cek(sebelum !== sesudah, `alur: angka keamanan tidak berubah: ${sesudah}`)
  di('/keamanan', 'jalur=3')
  cek(/rancanganmu/i.test(await p.locator('.memutar').innerText()), 'alur: tanda Memutar bukan rancanganmu')
  await p.locator('h1').click()
  await p.keyboard.press('b')
  await p.locator('.editor-bidang, .segmen').first().waitFor()
  di('/jadwal', 'jalur=3')
  await p.getByRole('button', { name: 'Susun sendiri' }).click()
  const slider = p.getByRole('slider').nth(1)
  await slider.focus()
  await p.keyboard.press('ArrowUp')
  cek((await slider.getAttribute('aria-valuenow')) === '7', 'alur: panah atas tidak menambah loket')
  const kotak = await p.locator('.editor-kolom').nth(5).boundingBox()
  await p.mouse.move(kotak.x + kotak.width / 2, kotak.y + kotak.height * 0.4)
  await p.mouse.down()
  await p.mouse.move(kotak.x + kotak.width / 2, kotak.y + kotak.height - 12, { steps: 6 })
  await p.mouse.up()
  cek((await p.getByRole('slider').nth(5).getAttribute('aria-valuenow')) === '1', 'alur: tarikan tidak mengurangi loket')
  di('/jadwal', 'petugas=676661')
  // Kembali mengganti pos, bukan rancangan
  await p.goBack()
  await p.waitForTimeout(200)
  di('/keamanan', 'petugas=676661')
  await p.goForward()
  await p.waitForTimeout(200)
  di('/jadwal', 'petugas=676661')
  // Tur tetap memutar kondisinya sendiri, rancangan tersimpan
  await p.getByRole('link', { name: 'Tur', exact: true }).click()
  await p.getByText('Rancanganmu tersimpan.').waitFor({ timeout: 5000 })
  cek(p.url().endsWith('#jadwal'), `alur: Tur tidak membuka pos yang sama: ${p.url()}`)
  await p.getByRole('link', { name: 'Buka lagi' }).click()
  await p.waitForTimeout(200)
  di('/jadwal', 'petugas=676661')
  // A1: koper dan ruang tunggu dibuka pada momennya, tuas tidak menggeser jamnya, pos lain kembali ke jam semula
  const jam = () => p.locator('.waktu output').innerText()
  const menit = async () => { const [a, b] = (await jam()).split('.').map(Number); return a * 60 + b }
  await p.getByRole('button', { name: 'Jeda', exact: true }).click()
  const semula = await jam()
  for (const [pos, nama] of [['/koper', 'Koper'], ['/gate', 'Ruang tunggu']]) {
    await p.getByRole('navigation', { name: 'Pos simulator' }).getByRole('link', { name: nama }).click()
    await p.waitForFunction(() => Number(document.querySelector('.waktu output').textContent.slice(0, 2)) >= 9, null, { timeout: 30000 }).catch(() => masalah.push(`alur: ${pos} tidak dibuka pada momennya`))
    await p.waitForTimeout(200)
    di(pos, 'petugas=676661')
    const saat = await menit()
    if (pos === '/koper') { await p.getByRole('button', { name: 'Dua kali lebih cepat' }).click(); await angka() }
    cek((await menit()) === saat, `alur: tuas di ${pos} menggeser jam`)
  }
  await p.getByRole('navigation', { name: 'Pos simulator' }).getByRole('link', { name: 'Check-in' }).click()
  await p.waitForTimeout(300)
  cek((await jam()) === semula, `alur: jam check-in ${await jam()}, seharusnya kembali ke ${semula}`)
  // A4: akhir tur dan "Ubah sendiri" tidak menimpa rancangan; Urungkan bertahan setelah muat ulang
  await buka(p, `${alamat}#gate`)
  await p.locator('.navigasi-pos').getByRole('link', { name: /Simulator/ }).click()
  await p.waitForTimeout(200)
  di('', 'petugas=676661')
  await buka(p, `${alamat}#jadwal`)
  await p.getByRole('link', { name: 'Ubah sendiri' }).click()
  await p.getByRole('link', { name: 'Lanjutkan rancanganku' }).click()
  await p.waitForTimeout(200)
  di('/jadwal', 'petugas=676661')
  await buka(p, `${alamat}#jadwal`)
  await p.getByRole('link', { name: 'Ubah sendiri' }).click()
  await p.getByRole('link', { name: 'Pakai contoh ini' }).click()
  await p.waitForTimeout(200)
  cek(!p.url().includes('petugas='), 'alur: contoh tidak terpasang')
  await p.reload()
  await hasil(p)
  await p.getByRole('button', { name: 'Urungkan' }).click()
  await p.waitForTimeout(200)
  di('/jadwal', 'petugas=676661')
  await konteks.close()
}

/** Tur dengan keyboard saja, lalu keadaan gerak dikurangi. */
async function keyboard() {
  const konteks = await browser.newContext({ viewport: UKURAN.desktop, reducedMotion: 'reduce' })
  const p = await konteks.newPage()
  await buka(p, alamat)
  await p.locator('.waktu button:not(:disabled)').first().waitFor()
  const jam = () => p.locator('.waktu output').innerText()
  const a = await jam()
  await p.waitForTimeout(1200)
  if (a !== (await jam())) masalah.push('gerak dikurangi: jam berjalan sendiri')
  await p.keyboard.press('n')
  await p.keyboard.press('n')
  await p.waitForTimeout(200)
  if (!p.url().endsWith('#checkin')) masalah.push(`keyboard: N menuju ${p.url()}`)
  if ((await p.evaluate(() => document.activeElement?.tagName)) !== 'H1') masalah.push('keyboard: fokus tidak pindah ke judul')
  for (let i = 0; i < 4; i++) await p.keyboard.press('n')
  await p.waitForTimeout(200)
  if (!p.url().endsWith('#gate')) masalah.push(`keyboard: N berhenti di ${p.url()}`)
  await p.keyboard.press('3')
  if ((await p.locator('.pemilih-lantai .segmen:not(.pemilih-musim) [aria-pressed=true]').innerText()) !== 'Lantai 1') masalah.push('keyboard: 3 bukan Lantai 1')
  await p.keyboard.press('?')
  await p.locator('dialog[open]').waitFor({ timeout: 3000 }).catch(() => masalah.push('keyboard: ? tidak membuka daftar'))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(100)
  if (await p.locator('dialog[open]').count()) masalah.push('keyboard: Esc tidak menutup')
  await buka(p, `${alamat}#simulator`)
  await buka(p, `${alamat}#simulator/checkin`)
  await p.getByRole('button', { name: 'Tambah loket buka' }).click()
  await p.getByRole('button', { name: 'Urungkan' }).click()
  if (!(await p.getByRole('button', { name: 'Urungkan' }).isDisabled())) masalah.push('urungkan tidak menghabiskan riwayat')
  await konteks.close()
}

const galatAlur = (nama) => (e) => masalah.push(`${nama}: ${e.message.split('\n').slice(0, 4).join(' ')}`)
await Promise.all([...(mana === 'semua' ? Object.keys(UKURAN) : ['alur', 'pulih'].includes(mana) ? [] : [mana]).map(jalankan), ...(['semua', 'alur'].includes(mana) ? [alur().catch(galatAlur('alur')), keyboard().catch(galatAlur('keyboard'))] : [])])
if (['semua', 'pulih'].includes(mana)) await pulih()
await browser.close()
console.log(masalah.length ? [...new Set(masalah)].join('\n') : 'Lulus: tidak ada pelanggaran serius, gulir mendatar, atau galat konsol.')
process.exitCode = masalah.length ? 1 : 0
