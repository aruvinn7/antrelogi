import { readdirSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Worker geometri dimulai sesudah teks pertama tampil, sebelum berkas 3D selesai dibaca. mulai-rakit.ts mengambil alih. */
const RAKIT_DINI = (berkas: string) => `const n=(navigator.hardwareConcurrency??4)>2?2:1;globalThis.__rakitDini=Array.from({length:n},(_,i)=>{const pekerja=new Worker(${JSON.stringify(berkas)},{type:'module',name:i+'/'+n}),antre=[];pekerja.onmessage=e=>antre.push(e.data);pekerja.onerror=()=>antre.push(null);return{pekerja,antre}})`
/** Berkas 3D mulai diunduh begitu HTML terbaca, berprioritas rendah supaya teks pertama tidak menunggu. Dijalankan tetap belakangan. */
const muatAwal3d = (): Plugin => ({
  name: 'antrelogi-muat-awal-3d',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_html, ctx) {
      const bungkus = ctx.bundle ?? {}, panggung = Object.values(bungkus).find((b) => b.type === 'chunk' && b.facadeModuleId?.replace(/\\/g, '/').endsWith('src/adegan/Panggung.tsx'))
      if (panggung?.type !== 'chunk') return []
      const utama = new Set(Object.values(bungkus).flatMap((b) => (b.type === 'chunk' && b.isEntry ? [b.fileName, ...b.imports] : [])))
      // Panggung lalu berkas yang diimpornya belakangan (daftar bagian), beserta semua yang mereka butuhkan
      const semua = new Set<string>(), telusur = (f: string) => { const b = bungkus[f]; if (semua.has(f) || b?.type !== 'chunk') return; semua.add(f); b.imports.forEach(telusur) }
      telusur(panggung.fileName); panggung.dynamicImports.forEach(telusur)
      const rakit = Object.keys(bungkus).find((f) => /pekerja-rakit[^/]*\.js$/.test(f))
      return [...(rakit ? [{ tag: 'script', attrs: { type: 'module' }, children: RAKIT_DINI(`./${rakit}`), injectTo: 'body' as const }] : []), ...[...semua].filter((f) => !utama.has(f)).map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, fetchpriority: 'low', href: `./${f}` }, injectTo: 'head' as const }))]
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
