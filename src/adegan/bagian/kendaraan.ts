import { Color, DynamicDrawUsage, Group, InstancedMesh, type BufferGeometry, type InstancedBufferAttribute } from 'three'
import { acak } from '../../mesin/acak'
import { buatBahanBayangan } from '../bayangan'
import { buatJalan as buatGaris, denah, type Jalan, type Titik } from '../denah'
import { kendaraanCadangan, muatKendaraan, NAMA_KENDARAAN } from '../prosedural/armada'
import { rincikan, RINCI_KENDARAAN } from '../prosedural/bahan-luar'
import { bahanLarut, pasangLarut, tulisMatriks } from '../prosedural/bahan'
import { letakKendaraan, susunKendaraan, type Kendaraan, type Letak } from '../prosedural/jadwal-kendaraan'
import { DEPAN, PUTARAN, SEED } from '../prosedural/terrain'
import type { PembuatBagian } from '../tipe'
import { LAJUR_DEPAN, PETAK_PARKIR, TUNGGU_HALTE, Y_JALAN, Y_LAYANG } from './jalan'

/** 60% putih, 20% abu, 12% biru muda, 8% kuning. */
export const CAT = [...Array<string>(15).fill('#FFFFFF'), ...Array<string>(5).fill('#E5EAED'), ...Array<string>(3).fill('#8CC8ED'), ...Array<string>(2).fill('#FFCB52')].map((h) => new Color(h))
const TAKSI = new Color('#FFCB52'), BUS = new Color('#FFFFFF'), MAKS = 64
/** Jalan depan: masuk di tepi barat maket, putar balik di bundaran (lalu lintas kiri), keluar di tepi yang sama. */
export const LINTAS: Jalan = (() => {
  const { x, z } = PUTARAN, r = 5.7, a = (-115 * Math.PI) / 180, [masuk, keluar] = LAJUR_DEPAN as unknown as [{ z: number }, { z: number }], s = masuk.z - z
  const P = [r * Math.cos(a), r * Math.sin(a)] as const, kx = P[0] + (Math.sin(a) * (s - P[1])) / -Math.cos(a), awal = 2 * kx - P[0]
  const lengkung = Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return [u * u * awal + 2 * u * t * kx + t * t * P[0], (u * u + 2 * u * t) * s + t * t * P[1]] as const })
  const putar = Array.from({ length: 23 }, (_, i) => { const q = a + ((i + 1) / 24) * -2 * a; return [r * Math.cos(q), r * Math.sin(q)] as const })
  return buatGaris('lintas-depan', 'T', 3, 0, [[DEPAN.x0, masuk.z], ...[...lengkung, ...putar, ...[...lengkung].reverse().map(([u, v]) => [u, -v] as const)].map(([u, v]) => [x + u, z + v] as const), [DEPAN.x0, keluar.z]])
})()
/** Lalu lintas latar: laju layar tetap, tidak mengikuti laju simulasi. */
export interface Lalu { mula: number; jenis: number; warna: number }
export function buatLalu(seed = SEED): Lalu[] {
  // semua melaju sama cepat, jadi jarak antarkendaraan tidak pernah berubah
  const r = acak(seed + 11), n = 6
  return Array.from({ length: n }, (_, i) => ({ mula: ((i + r() * 0.35) * LINTAS.panjang) / n, jenis: i === 2 ? 4 : Math.floor(r() * 4), warna: Math.floor(r() * CAT.length) }))
}
const titik: Titik = { x: 0, z: 0, arah: 0 }
/** Titik di garis; arah diambil dari dua titik sejauh jarak sumbu roda supaya belokan mulus. */
function ikuti(j: Jalan, d: number, sumbu: number, putar: boolean, keluar: Letak): void {
  const di = (q: number) => j.titik(putar ? (q + j.panjang) % j.panjang : q, titik)
  di(d + sumbu); const x = titik.x, z = titik.z; di(d - sumbu)
  keluar.x = (x + titik.x) / 2; keluar.z = (z + titik.z) / 2; keluar.arah = Math.atan2(-(z - titik.z), x - titik.x)
}
export function letakLalu(l: Lalu, waktu: number, keluar: Letak): void {
  const bus = l.jenis === 4, d = (l.mula + waktu * 6.5) % LINTAS.panjang, tepi = Math.min(d, LINTAS.panjang - d) - (bus ? 5 : 2.5)
  ikuti(LINTAS, d, bus ? 2.8 : 1.4, false, keluar)
  keluar.larut = tepi < 0 ? 1 : Math.max(0, 1 - tepi / 4)
}
/** Kendaraan layanan berkeliling di apron selatan, di luar jalur pesawat dan kereta koper. */
export const KELILING: Jalan = (() => {
  const A = denah.benda('apron'), x0 = A.x0 + 1.45, x1 = A.x1 - 12, z0 = 34.5, z1 = 54, r = 5, p: [number, number][] = []
  for (const [cx, cz, m] of [[x1 - r, z0 + r, -1], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2]] as const) for (let i = 0; i <= 8; i++) { const a = ((m + i / 8) * Math.PI) / 2; p.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]) }
  return buatGaris('keliling-apron', 'T', 3, 0, [...p, p[0]!])
})()
const LAYANAN = [{ jenis: 1, warna: 0, mula: 0 }, { jenis: 2, warna: 20, mula: 0.55 }] as const
export function letakLayanan(i: number, waktu: number, keluar: Letak): void {
  ikuti(KELILING, (LAYANAN[i]!.mula * KELILING.panjang + waktu * 5) % KELILING.panjang, 1.4, true, keluar); keluar.larut = 0
}

export const buatKendaraan: PembuatBagian = (alat) => {
  const akar = new Group(); akar.name = 'kendaraan'
  const cat = rincikan(bahanLarut(alat, 'cat'), 'kendaraan-luar', RINCI_KENDARAAN), gelap = buatBahanBayangan({ kaki: '#7B8A95', ujung: '#93A2AC' })
  cat.envMapIntensity = 0.6
  const lalu = buatLalu(), r = acak(SEED + 5), parkir = PETAK_PARKIR.map((p, i) => ({ ...p, ada: ![3, 7, 11].includes(i), jenis: Math.floor(r() * 3), warna: Math.floor(r() * CAT.length), geser: (r() - 0.5) * 0.25 }))
  const milik = new Set<BufferGeometry>(), larut: InstancedBufferAttribute[] = []
  const model = NAMA_KENDARAAN.map((n) => { const g = kendaraanCadangan(n); milik.add(g); return [g, g, g] })
  const badan = model.map((m, j) => {
    larut.push(pasangLarut(m[0]!, MAKS))
    const x = new InstancedMesh(m[0]!, cat, MAKS); x.name = NAMA_KENDARAAN[j]!; x.setColorAt(0, BUS); x.instanceMatrix.setUsage(DynamicDrawUsage); x.frustumCulled = false; x.count = 0; akar.add(x); return x
  })
  const bayang = badan.map((b) => { const x = new InstancedMesh(b.geometry, gelap, MAKS); x.instanceMatrix = b.instanceMatrix; x.name = `bayangan-${b.name}`; x.frustumCulled = false; x.count = 0; x.renderOrder = 1; akar.add(x); return x })
  let jadwal: Kendaraan[] = [], lod = 2, mutu = alat.mutu, dibuang = false, fase = 0, tLalu = NaN
  const pilih = () => { const l = mutu === 'rendah' ? 2 : lod; badan.forEach((b, j) => { b.geometry = model[j]![l]!; bayang[j]!.geometry = model[j]![2]! }) }
  NAMA_KENDARAAN.forEach((n, j) => { for (const l of [0, 1, 2] as const) void muatKendaraan(alat.aset, n, l).then((g) => { if (!g) return; if (dibuang) { g.dispose(); return } g.setAttribute('larut', larut[j]!); milik.add(g); model[j]![l] = g; pilih() }) })

  const L: Letak = { x: 0, z: 0, arah: 0, larut: 0, diam: true }
  const taruh = (jenis: number, warna: number, y: number) => {
    const m = badan[jenis]!, i = m.count; if (i >= MAKS) return
    tulisMatriks(m, i, L.x, y, L.z, L.arah); m.setColorAt(i, jenis === 3 ? TAKSI : jenis === 4 ? BUS : CAT[warna]!); (larut[jenis]!.array as Float32Array)[i] = L.larut; m.count = i + 1
  }
  return {
    akar,
    rekaman(k) { jadwal = susunKendaraan(k.waktu.tiba) },
    mutu(m) { mutu = m; pilih() },
    perbarui(b) {
      if (b.lod !== lod) { lod = b.lod; pilih() }
      // waktu layar diturunkan dari t dan laju, jadi ikut berhenti saat dijeda dan tidak melompat saat jam digeser
      const dt = b.laju > 0 && !b.kurangiGerak ? (b.t - tLalu) / b.laju : 0
      if (dt > 0 && dt < 0.2) fase += dt * 0.7 // laju kota yang santai
      tLalu = b.t
      for (const m of badan) m.count = 0
      for (const p of parkir) if (p.ada) { L.x = p.x + (p.arah ? p.geser : p.geser * 2); L.z = p.z; L.arah = p.arah + p.geser * 0.12; L.larut = 0; taruh(p.jenis, p.warna, Y_JALAN) }
      for (const h of TUNGGU_HALTE) { L.x = h.x; L.z = h.z; L.arah = 0; L.larut = 0; taruh(h.jenis, 0, Y_JALAN) }
      // gerak dikurangi: fase tidak maju, jadi lalu lintas latar tampil diam
      for (let i = 0; i < lalu.length; i++) { if (mutu === 'rendah' && i % 2) continue; const l = lalu[i]!; letakLalu(l, fase, L); if (L.larut < 1) taruh(l.jenis, l.warna, Y_JALAN) }
      for (let i = 0; i < LAYANAN.length; i++) { letakLayanan(i, fase, L); taruh(LAYANAN[i]!.jenis, LAYANAN[i]!.warna, Y_JALAN) }
      for (const k of jadwal) if (letakKendaraan(k, b.t, L)) taruh(k.jenis, k.warna, Y_LAYANG)
      for (let j = 0; j < badan.length; j++) { const m = badan[j]!; bayang[j]!.count = m.count; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; larut[j]!.needsUpdate = true }
    },
    buang() { dibuang = true; for (const g of milik) g.dispose(); cat.dispose(); gelap.dispose(); for (const m of [...badan, ...bayang]) m.dispose(); akar.clear() },
  }
}
