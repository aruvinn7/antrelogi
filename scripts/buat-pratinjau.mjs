/** Gambar pratinjau tautan 1200x630 (public/pratinjau.png) dari adegan aslinya. node scripts/buat-pratinjau.mjs [alamat server] */
import { bukaEdge, bukaServer } from './_adegan.mjs'
const s = await bukaServer(process.argv[2]), e = await bukaEdge()
try {
  const p = await (await e.newContext({ viewport: { width: 1200, height: 630 } })).newPage()
  await p.goto(s.url + '/#ringkasan'); await p.locator('.wadah-adegan[data-mode=siap]').waitFor({ timeout: 60000 })
  await p.addStyleTag({ content: `.bilah-atas,.kartu,.bilah-bawah,.pemilih-lantai,.kamera,.panduan,.adegan .titik,.adegan .keadaan{display:none!important}
    #pratinjau{position:fixed;left:48px;top:48px;width:430px;padding:32px 36px;background:#fff;border-radius:24px;box-shadow:0 8px 40px #1c4f7c2e;font-family:inherit;color:#16242e;z-index:99}
    #pratinjau b{display:block;font-size:26px;margin-bottom:16px}#pratinjau i{color:#6ec6f0;font-style:normal}#pratinjau strong{display:block;font-size:46px;line-height:1.08;font-weight:750}#pratinjau span{display:block;margin-top:18px;font-size:23px;line-height:1.4}` })
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'pratinjau'; d.innerHTML = '<b>giliran<i>.</i></b><strong>Kenapa antrean bandara bisa lama?</strong><span>Ikuti penumpangnya, lalu atur loketnya sendiri.</span>'; document.body.append(d); dispatchEvent(new Event('resize')) })
  await p.waitForTimeout(3000); await p.screenshot({ path: 'public/pratinjau.png' })
} finally { await e.close(); await s.tutup() }
