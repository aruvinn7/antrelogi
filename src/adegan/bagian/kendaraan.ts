import { AdditiveBlending, Color, DynamicDrawUsage, Group, InstancedMesh, PlaneGeometry, ShaderMaterial, type BufferGeometry, type InstancedBufferAttribute } from 'three'
import { acak } from '../../mesin/acak'
import { buatBahanBayangan } from '../bayangan'
import { buatJalan as buatGaris, denah, type Jalan, type Titik } from '../denah'
import { kendaraanCadangan, muatKendaraan, NAMA_KENDARAAN } from '../prosedural/armada'
import { Penyusun } from '../prosedural/penyusun'
import { rincikan, RINCI_KENDARAAN } from '../prosedural/bahan-luar'
import { bahanLarut, pasangLarut, tulisMatriks } from '../prosedural/bahan'
import { letakKendaraan, susunKendaraan, type Kendaraan, type Letak } from '../prosedural/jadwal-kendaraan'
import { uFajar } from '../suasana'
import { SEED } from '../prosedural/terrain'
import type { PembuatBagian } from '../tipe'
import { PETAK_PARKIR, TUNGGU_HALTE, Y_JALAN, Y_LAYANG } from './jalan'
import { buatLalu, jarakLalu, LINTAS, type Lalu } from './maket-lintas'

export { buatLalu, LINTAS, type Lalu }

/** 60% putih, 20% abu, 12% biru muda, 8% kuning. */
export const CAT = [...Array<string>(15).fill('#FFFFFF'), ...Array<string>(5).fill('#E5EAED'), ...Array<string>(3).fill('#8CC8ED'), ...Array<string>(2).fill('#FFCB52')].map((h) => new Color(h))
const TAKSI = new Color('#FFCB52'), BUS = new Color('#FFFFFF'), MAKS = 64
const titik: Titik = { x: 0, z: 0, arah: 0 }
/** Titik di garis; arah diambil dari dua titik sejauh jarak sumbu roda supaya belokan mulus. */
function ikuti(j: Jalan, d: number, sumbu: number, putar: boolean, keluar: Letak): void {
  const di = (q: number) => j.titik(putar ? (q + j.panjang) % j.panjang : q, titik)
  di(d + sumbu); const x = titik.x, z = titik.z; di(d - sumbu)
  keluar.x = (x + titik.x) / 2; keluar.z = (z + titik.z) / 2; keluar.arah = Math.atan2(-(z - titik.z), x - titik.x)
}
/** Lalu lintas latar menurut detik suasana: menjaga jarak dan berhenti memberi jalan di zebra (maket-lintas.ts). */
export function letakLalu(l: Lalu, waktu: number, keluar: Letak): void {
  const bus = l.jenis === 4, d = jarakLalu(l, waktu), tepi = Math.min(d, LINTAS.panjang - d) - (bus ? 5 : 2.5)
  keluar.larut = d < 0 || tepi < 0 ? 1 : Math.max(0, 1 - tepi / 4)
  if (keluar.larut < 1) ikuti(LINTAS, d, bus ? 2.8 : 1.4, false, keluar)
}
/** Kendaraan layanan berkeliling di apron selatan, di luar jalur pesawat dan kereta koper. */
export const KELILING: Jalan = (() => {
  const A = denah.benda('apron'), x0 = A.x0 + 1.45, x1 = A.x0 + 16, z0 = 34.5, z1 = 54, r = 5, p: [number, number][] = []
  for (const [cx, cz, m] of [[x1 - r, z0 + r, -1], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2]] as const) for (let i = 0; i <= 8; i++) { const a = ((m + i / 8) * Math.PI) / 2; p.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]) }
  return buatGaris('keliling-apron', 'T', 3, 0, [...p, p[0]!])
})()
const LAYANAN = [{ jenis: 1, warna: 0, mula: 0 }, { jenis: 2, warna: 20, mula: 0.55 }] as const
export function letakLayanan(i: number, waktu: number, keluar: Letak): void {
  ikuti(KELILING, (LAYANAN[i]!.mula * KELILING.panjang + waktu * 3.5) % KELILING.panjang, 1.4, true, keluar); keluar.larut = 0
}

/** Sorot lampu depan di aspal dan pendar merah di belakang, hanya saat fajar. Satu persegi per kendaraan; depan = +x. */
const bahanSorot = () => new ShaderMaterial({
  name: 'sorot', transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uFajar },
  vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position.x, .07, position.z, 1. ); }',
  fragmentShader: `uniform float uFajar; varying vec2 vP;
void main() {
  float d = vP.x - 2.1, sela = min( abs( vP.y - .6 ), abs( vP.y + .6 ) ), lebar = .22 + d * .2;
  float depan = step( 0., d ) * exp( - d * .34 ) * ( 1. - smoothstep( lebar * .3, lebar * 1.6, sela ) ) * smoothstep( 9.4, 6., d ), jauh = length( vec2( vP.x + 2.7, vP.y * .7 ) );
  gl_FragColor = vec4( vec3( 1., .84, .58 ) * depan * .62 + vec3( .8, .06, .03 ) * .42 * max( 0., 1. - jauh / 1.7 ), uFajar );
}`,
})

export const buatKendaraan: PembuatBagian = (alat) => {
  const akar = new Group(); akar.name = 'kendaraan'
  const cat = rincikan(bahanLarut(alat, 'cat'), 'kendaraan-luar', RINCI_KENDARAAN), gelap = buatBahanBayangan({ kaki: '#7B8A95', ujung: '#93A2AC' })
  cat.envMapIntensity = 0.6
  const lalu = buatLalu(), r = acak(SEED + 5), parkir = PETAK_PARKIR.map((p, i) => ({ ...p, ada: ![3, 7, 11].includes(i), jenis: Math.floor(r() * 3), warna: Math.floor(r() * CAT.length), geser: (r() - 0.5) * 0.25 }))
  const milik = new Set<BufferGeometry>(), larut: InstancedBufferAttribute[] = []
  // Kotak sampai modelnya termuat; bentuk cadangan yang lengkap hanya dibuat bila modelnya memang tidak ada
  const model = NAMA_KENDARAAN.map((n) => { const g = new Penyusun().kotak('#FFFFFF', -2, 2, 0.3, 1.4, -0.8, 0.8, { tint: 1 }).jadi(n); milik.add(g); return [g, g, g] })
  const badan = model.map((m, j) => {
    larut.push(pasangLarut(m[0]!, MAKS))
    const x = new InstancedMesh(m[0]!, cat, MAKS); x.name = NAMA_KENDARAAN[j]!; x.setColorAt(0, BUS); x.instanceMatrix.setUsage(DynamicDrawUsage); x.frustumCulled = false; x.count = 0; akar.add(x); return x
  })
  const bayang = badan.map((b) => { const x = new InstancedMesh(b.geometry, gelap, MAKS); x.instanceMatrix = b.instanceMatrix; x.name = `bayangan-${b.name}`; x.frustumCulled = false; x.count = 0; x.renderOrder = 1; akar.add(x); return x })
  const gSorot = new PlaneGeometry(16.4, 5.4).rotateX(-Math.PI / 2).translate(3.6, 0, 0), sorot = new InstancedMesh(gSorot, bahanSorot(), MAKS); sorot.name = 'sorot'; sorot.frustumCulled = false; sorot.renderOrder = 2; sorot.count = 0; sorot.instanceMatrix.setUsage(DynamicDrawUsage); akar.add(sorot)
  let menyala = false
  let jadwal: Kendaraan[] = [], lod = 2, mutu = alat.mutu, dibuang = false
  const pilih = () => { const l = mutu === 'rendah' ? 2 : lod; badan.forEach((b, j) => { b.geometry = model[j]![l]!; bayang[j]!.geometry = model[j]![2]! }) }
  NAMA_KENDARAAN.forEach((n, j) => { for (const l of [0, 1, 2] as const) void muatKendaraan(alat.aset, n, l).then((asli) => { const g = asli ?? (l === 2 ? kendaraanCadangan(n) : null); if (!g) return; if (dibuang) { g.dispose(); return } g.setAttribute('larut', larut[j]!); milik.add(g); if (asli) model[j]![l] = g; else model[j]!.fill(g); pilih() }) })

  const L: Letak = { x: 0, z: 0, arah: 0, larut: 0, diam: true }
  const taruh = (jenis: number, warna: number, y: number, jalan = false) => {
    if (jalan && menyala && sorot.count < MAKS) tulisMatriks(sorot, sorot.count++, L.x + (jenis === 4 ? 2.6 : 0) * Math.cos(L.arah), y, L.z - (jenis === 4 ? 2.6 : 0) * Math.sin(L.arah), L.arah, 1 - L.larut, 1, 1 - L.larut)
    const m = badan[jenis]!, i = m.count; if (i >= MAKS) return
    tulisMatriks(m, i, L.x, y, L.z, L.arah); m.setColorAt(i, jenis === 3 ? TAKSI : jenis === 4 ? BUS : CAT[warna]!); (larut[jenis]!.array as Float32Array)[i] = L.larut; m.count = i + 1
  }
  return {
    akar,
    rekaman(k) { jadwal = susunKendaraan(k.waktu.tiba) },
    mutu(m) { mutu = m; pilih() },
    perbarui(b) {
      if (b.lod !== lod) { lod = b.lod; pilih() }
      const kini = b.angin
      menyala = b.fajar > 0.002; sorot.count = 0
      for (const m of badan) m.count = 0
      for (const p of parkir) if (p.ada) { L.x = p.x + (p.arah ? p.geser : p.geser * 2); L.z = p.z; L.arah = p.arah + p.geser * 0.12; L.larut = 0; taruh(p.jenis, p.warna, Y_JALAN) }
      for (const h of TUNGGU_HALTE) { L.x = h.x; L.z = h.z; L.arah = 0; L.larut = 0; taruh(h.jenis, 0, Y_JALAN) }
      // b.angin berhenti saat dijeda dan saat gerak dikurangi, jadi lalu lintas ikut diam
      for (let i = 0; i < lalu.length; i++) { if (mutu === 'rendah' && i % 2) continue; const l = lalu[i]!; letakLalu(l, kini, L); if (L.larut < 1) taruh(l.jenis, l.warna, Y_JALAN, true) }
      for (let i = 0; i < LAYANAN.length; i++) { letakLayanan(i, kini, L); taruh(LAYANAN[i]!.jenis, LAYANAN[i]!.warna, Y_JALAN, true) }
      for (const k of jadwal) if (letakKendaraan(k, b.t, L)) taruh(k.jenis, k.warna, Y_LAYANG, true)
      for (let j = 0; j < badan.length; j++) { const m = badan[j]!; bayang[j]!.count = m.count; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; larut[j]!.needsUpdate = true }
      sorot.visible = sorot.count > 0; sorot.instanceMatrix.needsUpdate = true
    },
    buang() { dibuang = true; for (const g of milik) g.dispose(); cat.dispose(); gelap.dispose(); gSorot.dispose(); sorot.material.dispose(); sorot.dispose(); for (const m of [...badan, ...bayang]) m.dispose(); akar.clear() },
  }
}
