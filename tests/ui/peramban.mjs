/** Pemeriksaan di Edge; server harus sudah jalan. node tests/ui/peramban.mjs <desktop|hp|semua> [alamat] [folder gambar] [3d]
 * Tanpa "3d", berkas adegan diblokir: antarmuka harus tetap utuh dengan denah 2D (KP-02, KP-14). */
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'

const [, , mana = 'semua', alamat = 'http://localhost:5290/', folder = 'tests/ui/gambar', adegan] = process.argv
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const UKURAN = { desktop: { width: 1366, height: 768 }, hp: { width: 390, height: 844 }, kecil: { width: 360, height: 640 } }
const POS = ['datang', 'checkin', 'jadwal', 'keamanan', 'koper', 'gate']
mkdirSync(folder, { recursive: true })
const masalah = []
const browser = await chromium.launch({ channel: 'msedge' })

async function jalankan(nama) {
  const sentuh = nama !== 'desktop'
  const konteks = await browser.newContext({ viewport: UKURAN[nama], hasTouch: sentuh, isMobile: sentuh })
  if (adegan !== '3d') await konteks.route(/Panggung[^/]*\.(js|tsx)/, (r) => r.abort())
  const buka = async (hash, siapkan) => {
    const p = await konteks.newPage()
    const label = `${nama} ${hash || 'awal'}`
    p.on('console', (m) => m.type() === 'error' && !(adegan !== '3d' && /ERR_FAILED|Panggung/.test(m.text())) && masalah.push(`${label}: konsol ${m.text()}`))
    p.on('pageerror', (e) => masalah.push(`${label}: galat ${e.message}`))
    await p.goto(alamat + hash)
    await p.locator('h1:visible').first().waitFor()
    await siapkan?.(p)
    await p.waitForTimeout(500)
    const bocor = await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('.kartu-gulir,.metodologi,.gulir-tabel,.dialog[open]')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName))
    if (bocor.length) masalah.push(`${label}: gulir mendatar ${bocor}`)
    if (/NaN|\{\{|undefined|\[\[/.test(await p.evaluate(() => document.body.innerText))) masalah.push(`${label}: teks rusak`)
    await p.evaluate(axe)
    const { violations } = await p.evaluate(() => axe.run())
    for (const v of violations) if (['serious', 'critical'].includes(v.impact)) masalah.push(`${label}: axe ${v.id} ${v.nodes.map((n) => n.target).join(' | ')}`)
    return p
  }
  const foto = async (n, hash, siapkan) => {
    const p = await buka(hash, siapkan)
    await p.screenshot({ path: `${folder}/${nama}-${n}.png` })
    await p.close()
  }
  const layarPertama = () =>
    foto('ringkasan', '', async (p) => {
      await p.waitForTimeout(1500)
      // KP-01: semua terlihat tanpa menggulir
      for (const teks of ['Kenapa antrean bandara bisa lama?', 'Jam petugas check-in tetap sama', 'Mulai tur', 'Langsung coba simulator', 'Data simulasi.']) {
        const kotak = await p.getByText(teks).first().boundingBox()
        const batas = await p.locator('.kartu-gulir').evaluate((e) => e.getBoundingClientRect().bottom)
        if (!kotak || kotak.y < 0 || kotak.y + kotak.height > (/^(Jam|Kenapa)/.test(teks) ? batas : UKURAN[nama].height) + 1) masalah.push(`${nama}: "${teks}" perlu digulir`)
      }
    })
  const tugas =
    nama === 'kecil'
      ? [layarPertama]
      : [
          layarPertama,
          () => foto('checkin-tebak', '#checkin'),
          ...POS.map((s) => () =>
            foto(s, `#${s}`, async (p) => {
              if (s === 'checkin') await p.locator('.tebakan label').first().click()
              await p.waitForTimeout(4000)
            }),
          ),
          () => foto('simulator', '#simulator', (p) => p.waitForTimeout(3000)),
          () =>
            foto('simulator-perbaikan', '#simulator?penumpang=100&antrean=banyak&loket=6&jadwal=gelombang&jalur=2&baki=3', async (p) => {
              await p.locator('.hasil .baru').last().filter({ hasText: /\d/ }).waitFor({ timeout: 20000 })
              const t = await p.locator('.hasil tbody tr').last().innerText()
              if (!/28\s+4\s*$/.test(t)) masalah.push(`${nama}: Setelah perbaikan bukan 28 dan 4: ${t}`)
              await p.screenshot({ path: `${folder}/${nama}-simulator-hasil.png` })
              await p.locator('.hasil summary').click()
              await p.locator('.grafik').scrollIntoViewIfNeeded()
            }),
          () => foto('metodologi', '#metodologi'),
          () => foto('metodologi-rumus', '#metodologi/rumus'),
          () => foto('metodologi-masukan', '#metodologi/masukan'),
          () =>
            foto('istilah-kecil', '#checkin', async (p) => {
              await p.getByText('Lihat jawabannya').click()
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

/** Tur dengan keyboard saja, lalu keadaan gerak dikurangi. */
async function keyboard() {
  const konteks = await browser.newContext({ viewport: UKURAN.desktop, reducedMotion: 'reduce' })
  const p = await konteks.newPage()
  await p.goto(alamat)
  await p.locator('.waktu button:not(:disabled)').first().waitFor()
  const jam = () => p.locator('.waktu output').innerText()
  const a = await jam()
  await p.waitForTimeout(1200)
  if (a !== (await jam())) masalah.push('gerak dikurangi: jam berjalan sendiri')
  await p.keyboard.press('n')
  await p.keyboard.press('n')
  await p.locator('.tebakan').waitFor()
  await p.locator('.tebakan input').first().focus()
  await p.keyboard.press('ArrowDown')
  if (await p.locator('.balasan').count()) masalah.push('keyboard: panah langsung menjawab')
  await p.keyboard.press('Enter')
  await p.locator('.balasan').waitFor({ timeout: 3000 }).catch(() => masalah.push('keyboard: Enter tidak menjawab'))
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
  await p.goto(`${alamat}#simulator`)
  await p.getByRole('button', { name: 'Tambah loket buka' }).click()
  await p.getByRole('button', { name: 'Urungkan' }).click()
  if (!(await p.getByRole('button', { name: 'Urungkan' }).isDisabled())) masalah.push('urungkan tidak menghabiskan riwayat')
  await konteks.close()
}

await Promise.all([...(mana === 'semua' ? Object.keys(UKURAN) : [mana]).map(jalankan), keyboard().catch((e) => masalah.push(`keyboard: ${e.message.split('\n')[0]}`))])
await browser.close()
console.log(masalah.length ? [...new Set(masalah)].join('\n') : 'Lulus: tidak ada pelanggaran serius, gulir mendatar, atau galat konsol.')
process.exitCode = masalah.length ? 1 : 0
