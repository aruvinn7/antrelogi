import { readdirSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Worker adegan 3D dimulai sesudah teks pertama tampil, sebelum berkas halaman selesai dibaca. Panggung.tsx mengambil alih. */
const PANGGUNG_DINI = (berkas: string) => `if('transferControlToOffscreen'in HTMLCanvasElement.prototype){const pekerja=new Worker(${JSON.stringify(berkas)},{type:'module'}),antre=[];pekerja.onmessage=e=>antre.push(e.data);pekerja.onerror=()=>antre.push(null);globalThis.__panggungDini={pekerja,antre}}`
const muatAwal3d = (): Plugin => ({
  name: 'antrelogi-muat-awal-3d',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_html, ctx) {
      const pekerja = Object.keys(ctx.bundle ?? {}).find((f) => /pekerja-panggung[^/]*\.js$/.test(f))
      if (!pekerja) throw new Error('Worker adegan tidak ditemukan di hasil build')
      return [{ tag: 'script', attrs: { type: 'module' }, children: PANGGUNG_DINI(`./${pekerja}`), injectTo: 'body' as const }]
    },
  },
})

/** Aplikasi pesan butuh alamat lengkap untuk gambar pratinjau: SITUS=https://nama.contoh/ pnpm build */
const alamatSitus = (): Plugin => ({
  name: 'antrelogi-alamat-situs',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      if (!process.env.SITUS) return html
      const situs = new URL(process.env.SITUS.replace(/\/*$/, '/')).href
      return { html: html.replace(/(property="og:image" content=")[^"]*/, `$1${situs}pratinjau.jpg`), tags: [{ tag: 'link', attrs: { rel: 'canonical', href: situs }, injectTo: 'head' }, { tag: 'meta', attrs: { property: 'og:url', content: situs }, injectTo: 'head' }] }
    },
  },
})

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), muatAwal3d(), alamatSitus()],
  define: { __MODEL__: JSON.stringify(readdirSync(new URL('./public/model/', import.meta.url)).filter((n) => n.endsWith('.glb')).map((n) => n.slice(0, -4))) },
  optimizeDeps: { entries: ['index.html'] },
  server: { port: 5290, strictPort: true },
  preview: { port: 5291, strictPort: true },
  worker: { format: 'es' },
})
