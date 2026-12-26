// Angka acuan untuk menguji mesin TypeScript: harus sama persis (toleransi 1e-9).
import { writeFileSync } from 'node:fs'
import { jalankan, penumpang, BAWAAN, acak } from './mesin.mjs'
const IKUT = [5, 5, 8, 8, 5, 5, 7, 7, 8, 8, 3, 3], K = { awal: {}, satu: { antre: 'satu' }, jadwal: { meja: IKUT }, paket: { meja: IKUT, baki: 3 }, ketiganya: { meja: IKUT, baki: 3, antre: 'satu' }, ramai: { kursi: 180 * 1.3 } }, out = { acak1: Array.from({ length: 3 }, ((r) => () => r())(acak(1))), kasus: [] }
for (const [nama, ubah] of Object.entries(K)) for (const seed of [1, 2, 16]) { const orang = penumpang({ ...BAWAAN, ...ubah, seed }), h = jalankan({ ...ubah, seed, orang }); out.kasus.push({ nama, seed, ubah, orangKe100: { tiba: orang[100].tiba, gerbang: orang[100].gerbang, selesaiCI: orang[100].selesaiCI ?? null }, jumlahGerbang: orang.reduce((a, p) => a + p.gerbang, 0), hasil: h }) }
writeFileSync(new URL('acuan.json', import.meta.url), JSON.stringify(out, null, 1)); console.log(out.acak1, out.kasus.length)
