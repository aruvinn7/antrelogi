// Menyalin denah dari sumber tunggalnya. Jalankan setiap kali docs/percobaan/render/denah.json berubah.
import { copyFileSync } from 'node:fs'
copyFileSync(new URL('../docs/percobaan/render/denah.json', import.meta.url), new URL('../src/adegan/denah.json', import.meta.url))
console.log('denah.json disalin')
