/** Gambar pratinjau tautan 1200x630 (public/pratinjau.jpg) dari adegan aslinya. node scripts/buat-pratinjau.mjs [alamat server] */
import { readFileSync } from 'node:fs'
import { bukaEdge, bukaServer } from './_adegan.mjs'
const s = await bukaServer(process.argv[2]), e = await bukaEdge()
const logo = readFileSync(new URL('../aset/logo/jadi/mendatar-warna.svg', import.meta.url), 'utf8')
try {
  const p = await (await e.newContext({ viewport: { width: 1200, height: 630 } })).newPage()
  await p.goto(s.url + '/#ringkasan'); await p.locator('.wadah-adegan[data-mode=siap]').waitFor({ timeout: 60000 })
  await p.addStyleTag({ content: `.bilah-atas,.kartu,.bilah-bawah,.pemilih-lantai,.kamera,.panduan,.adegan .titik,.adegan .keadaan{display:none!important}
    #pratinjau{position:fixed;left:48px;top:48px;width:430px;padding:32px 36px;background:#fff;border-radius:24px;box-shadow:0 8px 40px #1c4f7c2e;font-family:inherit;color:#16242e;z-index:99}
    #pratinjau svg{display:block;height:58px;width:auto;margin:0 0 18px -2px}#pratinjau strong{display:block;font-size:46px;line-height:1.08;font-weight:750}#pratinjau span{display:block;margin-top:18px;font-size:23px;line-height:1.4}` })
  await p.evaluate((logo) => { const d = document.createElement('div'); d.id = 'pratinjau'; d.innerHTML = logo + '<strong>Kenapa antrean bandara bisa lama?</strong><span>Ikuti penumpangnya, lalu atur loketnya sendiri.</span>'; document.body.append(d); dispatchEvent(new Event('resize')) }, logo)
  await p.waitForTimeout(3000); await p.screenshot({ path: 'public/pratinjau.jpg', type: 'jpeg', quality: 84 })
} finally { await e.close(); await s.tutup() }
