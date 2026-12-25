/** Mengukur tabel ALIRAN_JENUH lalu menulisnya ke src/mesin/data.ts: node scripts/aliran-jenuh.mjs. Jalankan ulang bila masukan keamanan berubah. */
import { readFileSync, writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const { module: m } = await runnerImport('./tests/mesin/bantu.ts', { configFile: false })
const tabel = [1, 2].map((xray) => [1, 2, 3, 4].map((baki) => Math.round(m.ukurAliran(baki, xray))))
const berkas = 'src/mesin/data.ts'
const lama = readFileSync(berkas, 'utf8')
const baru = lama.replace(/(ALIRAN_JENUH[^=]*= \[)[^=]*?\n\]/, (_, kepala) => `${kepala}\n${tabel.map((b) => `  [${b.join(', ')}],`).join('\n')}\n]`)
if (!/ALIRAN_JENUH/.test(lama)) throw new Error('ALIRAN_JENUH tidak ditemukan di data.ts')
if (baru !== lama) writeFileSync(berkas, baru)
console.log(tabel.map((b, i) => `${i + 1} X-ray: ${b.join(' ')}`).join('\n'))
