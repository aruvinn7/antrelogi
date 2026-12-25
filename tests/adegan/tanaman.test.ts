import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { buatAset } from '../../src/adegan/aset'
import { denah } from '../../src/adegan/denah'
import { BARIS, KOLOM, lukisGugus, SEL } from '../../src/adegan/prosedural/lukis-daun'
import { BAK, bedengan, JENIS, lukisSerakan, padang, POHON } from '../../src/adegan/prosedural/taman'
import { ALAS, jarakBangunan } from '../../src/adegan/prosedural/terrain'
import { buatJatuh, buatPohon, buatRumpun, buatSemak } from '../../src/adegan/prosedural/tumbuhan'

const aset = buatAset(async (url) => { const b = readFileSync(`public/model/${url.split('/').pop()}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer })

it('atlas gugus: tetap untuk seed sama, dan luas daun yang lolos uji alfa bertahan sampai jauh', () => {
  const t = lukisGugus(64)
  expect(lukisGugus(64)).toEqual(t)
  expect(t.map((x) => x.width)).toEqual([256, 128, 64, 32, 16, 8, 4]); expect(t[0]!.height).toBe(64 * BARIS)
  const lolos = (l: number, sel: number) => { const { data, width } = t[l]!, n = width / KOLOM, x = (sel % KOLOM) * n, y = Math.floor(sel / KOLOM) * n; let q = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (data[((y + j) * width + x + i) * 4 + 3]! >= 127) q++; return q / (n * n) }
  for (const sel of Object.values(SEL)) { const awal = lolos(0, sel); expect(awal, `sel ${sel}`).toBeGreaterThan(0.08); expect(awal).toBeLessThan(0.85); for (const l of [1, 2, 3]) expect(Math.abs(lolos(l, sel) - awal), `sel ${sel} mip ${l}`).toBeLessThan(0.09) }
})
it('rencana taman: pohon di letak denah, semua jenis dipakai, putaran kecil karena cahayanya dipanggang', () => {
  expect(POHON.map((p) => [p.x, p.z])).toEqual(denah.pohon.map((p) => [p.x, p.z]))
  for (let j = 0; j < JENIS.length; j++) expect(POHON.filter((p) => p.jenis === j).length, JENIS[j]).toBeGreaterThan(5)
  for (const p of POHON) { expect(Math.abs(p.putar)).toBeLessThanOrEqual(0.7); expect(p.palet).toBeGreaterThanOrEqual(0); expect(p.palet).toBeLessThanOrEqual(1); expect(p.k).toBeGreaterThan(0.6); expect(p.k).toBeLessThan(1.9) }
  const hijau = POHON.filter((p) => p.palet === 0).length; expect(hijau).toBeGreaterThan(3); expect(hijau).toBeLessThan(POHON.length * 0.35)
})
it('tanaman kecil berada di dalam bak dan tidak tumbuh di jalan atau gedung', () => {
  const b = bedengan(); expect(b.semak.length + b.bunga.length).toBeLessThan(150) // termasuk 16 semak bak dek, pengganti semak bola di jalan.ts
  for (const p of b.bunga) expect(BAK.some((k) => p.x > k.x0 && p.x < k.x1 && p.z > k.z0 && p.z < k.z1)).toBe(true)
  const r = padang(300, 200); expect(r.length).toBe(500); for (const p of r) expect(jarakBangunan(p.x, p.z)).toBeGreaterThanOrEqual(0.3)
})
it('topeng serakan: tebal di bawah pohon yang meranggas, kosong di bawah cemara yang menyendiri', () => {
  const { data, w, h } = lukisSerakan(2), di = (x: number, z: number, q: number) => data[(Math.floor((z - ALAS.z0) * 2) * w + Math.floor((x - ALAS.x0) * 2)) * 4 + q]!
  expect(data.length).toBe(w * h * 4)
  for (const p of POHON) if (p.palet > 0) expect(di(p.x + 0.3, p.z + 0.2, 0), `${p.x} ${p.z}`).toBeGreaterThan(70)
  const cemara = POHON.filter((p) => !p.palet); expect(cemara.some((p) => di(p.x, p.z, 0) < 50)).toBe(true)
})
it('geometri pengganti dan daun jatuh: atribut lengkap dan angkanya wajar', () => {
  for (const g of [buatPohon(), buatSemak(), buatRumpun()]) {
    for (const a of ['normal', 'uv', 'color', 'aData']) expect(g.getAttribute(a).count).toBe(g.getAttribute('position').count)
    for (const a of ['position', 'normal', 'uv', 'color']) expect(Array.from(g.getAttribute(a).array).every(Number.isFinite), a).toBe(true)
  }
  const j = buatJatuh(20, 10); expect(j.index!.count).toBe(180); expect(Array.from(j.getAttribute('aAsal').array).every(Number.isFinite)).toBe(true)
})
it('model: kartu tetap di dalam satu sel atlas, makin jauh makin ringan, dan hemat', async () => {
  for (const nama of [...JENIS, 'semak']) {
    const jumlah: number[] = []
    for (const l of [0, 1, 2] as const) {
      const g = (await aset.geometri(nama, nama, l))!, u = g.getAttribute('uv'), d = g.getAttribute('aData'), i = g.index!; jumlah.push(i.count / 3)
      for (let t = 0; t < i.count; t += 3) { if (d.getY(i.getX(t)) > 0.5) continue; const s = [0, 1, 2].map((q) => { const v = i.getX(t + q); return Math.floor(u.getX(v) * KOLOM) + Math.floor(u.getY(v) * BARIS) * KOLOM }); if (s[0] !== s[1] || s[0] !== s[2]) throw new Error(`${nama} LOD${l} segitiga ${t / 3}`) }
    }
    expect(jumlah[0]!).toBeGreaterThan(jumlah[1]!); expect(jumlah[1]!).toBeGreaterThan(jumlah[2]!); expect(jumlah[2]!, nama).toBeLessThan(400)
  }
})
