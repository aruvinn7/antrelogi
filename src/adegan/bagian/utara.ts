import { BufferAttribute, BufferGeometry, Color, DataTexture, FloatType, Group, Matrix4, Mesh, NearestFilter, RGBAFormat, ShaderMaterial, Vector3, type Material, type MeshStandardMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { pasangSuasana, uniformSuasana } from '../suasana'
import type { AsetLod3 } from '../aset'
import { tandai } from '../bahan'
import { buatBahanBayangan } from '../bayangan'
import { KLIP } from '../posisi'
import { pinjamBahanLuar } from '../prosedural/bahan-luar'
import { KOLAM, letakKereta, tepiKolam } from '../prosedural/rencana-utara'
import { rakit } from '../rakit'
import type { Alat, Bingkai, PembuatBagian } from '../tipe'
import type { Keadaan } from './maket-orang'
import { KEPALA_ORANG, LETAK_ORANG, sisipkanOrang } from './orang'
import { buatCampuran } from './orangCampur'
import { DURASI, muatTeksturGerak, teksturGerakPengganti } from './orangPose'
import { bahanBayangUtara, buatBayangUtara } from './utara-bayang'
import { bahanUtara, buatBendaUtara, buatMukaUtara, type UniformUtara } from './utara-benda'
import { letakOrangUtara, orangUtara } from './utara-orang'

/** Kawasan utara: stasiun kereta bandara, hotel kecil, taman kolam, kafe, dan orangnya. Semua geraknya fungsi murni b.angin. Letaknya di rencana-utara.ts. */

/** Muka air: cincin bertingkat, aTepi 0 di tengah dan 1 di bibir. */
export const buatAir = rakit('utara.air', (): BufferGeometry => {
  const luar = tepiKolam(72, 0.05), n = luar.length - 1, skala = [0, 0.55, 0.86, 1], pos: number[] = [], tepi: number[] = [], idx: number[] = []
  for (const s of skala) for (let i = 0; i < n; i++) { pos.push(KOLAM.x + (luar[i]![0] - KOLAM.x) * s, 0.06, KOLAM.z + (luar[i]![1] - KOLAM.z) * s); tepi.push(s) }
  for (let r = 0; r + 1 < skala.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, d, c); if (r) idx.push(a, b, d) }
  const g = new BufferGeometry(); g.name = 'utara-air'; g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aTepi', new BufferAttribute(new Float32Array(tepi), 1)); g.setIndex(new BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere()
  return g
})
function bahanAir(uAngin: { value: number }, uMusim: { value: number }, uRinci: { value: number }): ShaderMaterial {
  return new ShaderMaterial({
    name: 'utara-air', uniforms: { uAngin, uMusim, uRinci, ...uniformSuasana },
    vertexShader: 'attribute float aTepi; varying float vT; varying vec2 vP; void main() { vT = aTepi; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: pasangSuasana(/* glsl */ `
uniform float uAngin; uniform float uMusim; uniform float uRinci; varying float vT; varying vec2 vP;
void main() {
  float t = uAngin; vec2 p = vP;
  // tiga gelombang panjang saling melipat; riak halus hanya dari dekat
  float a = sin( p.x * .8 + p.y * 1.9 + t * .7 + 1.3 * sin( p.x * .37 - t * .3 ) ), b = sin( p.x * -1.1 + p.y * 2.7 - t * .9 + 1.1 * sin( p.y * .6 + t * .23 ) ), c = sin( p.x * 3.1 + p.y * 5.3 + t * 1.6 + 2. * a );
  float h = .5 * a + .35 * b + .3 * uRinci * c, dalam = 1. - smoothstep( .35, 1., vT + .05 * a );
  vec3 dangkal = mix( vec3( .50, .80, .84 ), vec3( .56, .74, .72 ), uMusim ), biru = mix( vec3( .10, .42, .62 ), vec3( .13, .38, .52 ), uMusim );
  vec3 w = mix( dangkal, biru, dalam * .85 );
  w = mix( w, vec3( .72, .90, 1. ), .2 + .2 * h * ( .5 + .5 * dalam ) );
  w = mix( w, vec3( 1. ), .75 * smoothstep( .8, .97, h ) + .4 * smoothstep( .955, .99, vT + .012 * b ) );
  gl_FragColor = vec4( w, 1. );
  #include <colorspace_fragment>
}`, 'vec3( vP.x, 0., vP.y )'),
  })
}

/* ------------------------------------------------------------------ orang: satu geometri, keadaannya dari tekstur kecil (pola yang sama dengan maket.ts) */
const ATRIBUT = 'attribute vec4 aAkar; attribute vec4 aGerak; attribute vec4 aWarna; attribute vec3 aCampur;'
const KEPALA_LUAR = 'attribute float aNomor; uniform highp sampler2D uIsi; vec4 aAkar; vec4 aGerak; vec4 aWarna; vec3 aCampur;\nvoid bacaIsi() { int i = int( aNomor + .5 ); aAkar = texelFetch( uIsi, ivec2( 0, i ), 0 ); aGerak = texelFetch( uIsi, ivec2( 1, i ), 0 ); aWarna = texelFetch( uIsi, ivec2( 2, i ), 0 ); aCampur = texelFetch( uIsi, ivec2( 3, i ), 0 ).xyz; }'
const WARNA_TAS = ['#2F8FCB', '#FFCB52', '#2B5D8A', '#D8E2E9'].map((c) => new Color(c)), PAKAI = ['position', 'normal', 'color', 'aData', 'aBahan', 'aTulang', 'aBobot', 'aNomor']
type Lod = 1 | 2 | 3
function buatOrangUtara(alat: Alat, akar: Group) {
  const daftar = orangUtara(), n = daftar.length, milik: BufferGeometry[] = [], isi = new Float32Array(n * 16), tIsi = new DataTexture(isi, 4, n, RGBAFormat, FloatType); tIsi.minFilter = tIsi.magFilter = NearestFilter
  let hidup = true, terakhir = 0, pertama = true
  const pengganti = teksturGerakPengganti(), uGerak = { value: pengganti as DataTexture }, uIsi = { value: tIsi }, campuran = buatCampuran(n), K: Keadaan[] = daftar.map(() => ({ x: 0, z: 0, arah: 0, klip: 0, fase: 0, langkah: 0 }))
  const mOrang = alat.bahan.ambil('koper').clone() as MeshStandardMaterial; sisipkanOrang(mOrang, { uGerak, uLarut: { value: 1 } })
  { const dasar = mOrang.onBeforeCompile, kunci = mOrang.customProgramCacheKey(); mOrang.customProgramCacheKey = () => `${kunci}-luar`; mOrang.onBeforeCompile = (sh, r) => { dasar.call(mOrang, sh, r); sh.uniforms.uIsi = uIsi; sh.vertexShader = sh.vertexShader.replace(ATRIBUT, `${KEPALA_LUAR}\n`).replace('void main() {', 'void main() {\nbacaIsi();') } }
  const mBayang = buatBahanBayangan({ kaki: '#7F8F9A', ujung: '#A9B7C0', sisipan: { kunci: 'orang-luar', kepala: KEPALA_ORANG.replace(ATRIBUT, KEPALA_LUAR), badan: `bacaIsi(); mat3x4 giM = giPose(); vec3 transformed = ${LETAK_ORANG};`, lantai: 'aAkar.y', uniform: { uGerak, uIsi } } })
  const kosong = new BufferGeometry(); kosong.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); milik.push(kosong)
  const orang = new Mesh(kosong, mOrang), bayang = new Mesh(kosong, mBayang); orang.name = 'orang-utara'; bayang.name = 'bayangan-orang-utara'; bayang.renderOrder = 1
  for (const m of [orang, bayang]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; akar.add(m) }
  const geo: Partial<Record<Lod, { g: BufferGeometry; awal: number[] }>> = {}, aset = alat.aset as AsetLod3, kabari = () => alat.hamparan.dispatchEvent(new Event('gambar'))
  const susun = async (l: Lod) => {
    const ambil = new Map<string, BufferGeometry | null>()
    await Promise.all([...new Set([...daftar.map((o) => o.tubuh), 'koper-kabin', 'koper-gagang', 'ransel'])].map(async (t) => { ambil.set(t, await aset.geometri(t === 'koper-gagang' ? 'koper-kabin' : t, t, l)) }))
    if (!hidup) return
    const potong: BufferGeometry[] = [], awal: number[] = []; let jumlah = 0
    const tambah = (g: BufferGeometry, i: number) => { const c = g.attributes.position!.count; g.setAttribute('aNomor', new BufferAttribute(new Float32Array(c).fill(i), 1)); for (const a of Object.keys(g.attributes)) if (!PAKAI.includes(a)) g.deleteAttribute(a); potong.push(g); jumlah += g.index!.count }
    const tas = (nama: string, i: number, tulang: number, geser: readonly [number, number, number], putar = 0) => {
      const a = ambil.get(nama); if (!a) return
      const h = tandai(a.clone(), nama === 'ransel' ? 'ransel' : 'koper'), c = h.attributes.position!.count, w = WARNA_TAS[i % WARNA_TAS.length]!, col = h.attributes.color!, d = h.attributes.aData!
      if (putar) h.rotateY(putar); h.translate(...geser)
      h.setAttribute('aTulang', new BufferAttribute(new Uint8Array(c * 2).fill(tulang), 2)); h.setAttribute('aBobot', new BufferAttribute(new Uint8Array(c * 2).map((_, q) => (q % 2 ? 0 : 255)), 2, true))
      for (let q = 0; q < c; q++) if (d.getY(q) > 0.5) { col.setXYZ(q, col.getX(q) * w.r, col.getY(q) * w.g, col.getZ(q) * w.b); d.setY(q, 0) }
      tambah(h, i)
    }
    daftar.forEach((o, i) => {
      awal.push(jumlah); const g = ambil.get(o.tubuh); if (g) tambah(tandai(g.clone(), 'orang', o.tubuh), i)
      if (o.bawa === 'ransel') tas('ransel', i, 17, [-0.215, 0.98, 0]); else if (o.bawa === 'koper') { tas('koper-kabin', i, 11, [0, 0, 0]); tas('koper-gagang', i, 16, [0, 0, 0], Math.PI) }
    }); awal.push(jumlah)
    const g = potong.length ? mergeGeometries(potong) : null; for (const x of potong) x.dispose()
    if (!g) return
    g.name = `orang-utara_LOD${l}`; milik.push(g); geo[l] = { g, awal }; kabari()
  }
  void susun(3).then(() => susun(2)).then(() => susun(1)).catch((e: unknown) => console.error('orang utara', e))
  void muatTeksturGerak(`${import.meta.env?.BASE_URL ?? './'}model/orang-gerak.bin`).then((t) => { if (!t) return; if (!hidup) { t.dispose(); return } uGerak.value = t; kabari() })
  const warna = daftar.map((o) => new Color(o.baju)), pv = new Matrix4()
  return {
    perbarui(b: Bingkai, tampil: boolean) {
      if (!tampil) { orang.visible = bayang.visible = false; return }
      const kini = performance.now(), dt = Math.min(0.05, (kini - terakhir) / 1000), langsung = pertama || kini - terakhir > 500 || b.kurangiGerak; terakhir = kini; pertama = false
      const e = pv.multiplyMatrices(b.kamera.projectionMatrix, b.kamera.matrixWorldInverse).elements, mx = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[0]!), my = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[5]!)
      let a = n, z = -1
      for (let i = 0; i < n; i++) {
        const o = daftar[i]!, k = K[i]!, ada = letakOrangUtara(o, i, b.angin, k, DURASI), koper = o.bawa === 'koper', q = i * 16, w = warna[i]!
        const h = campuran.hitung(i, koper && k.klip === KLIP.jalan ? KLIP.jalanKoper : k.klip, k.fase, k.langkah, o.skala, dt, langsung || !ada)
        if (ada && Math.abs(e[0]! * k.x + e[4]! * o.y + e[8]! * k.z + e[12]!) < mx && Math.abs(e[1]! * k.x + e[5]! * o.y + e[9]! * k.z + e[13]!) < my) { a = Math.min(a, i); z = i }
        isi[q] = k.x; isi[q + 1] = o.y; isi[q + 2] = k.z; isi[q + 3] = k.arah; isi[q + 4] = h.a; isi[q + 5] = h.b; isi[q + 6] = h.c; isi[q + 7] = ada ? o.skala : 0; isi[q + 8] = w.r; isi[q + 9] = w.g; isi[q + 10] = w.b; isi[q + 11] = 1; isi[q + 12] = h.wb; isi[q + 13] = h.wc; isi[q + 14] = koper ? 1 : 0
      }
      tIsi.needsUpdate = true
      const badan = geo[b.lod === 2 ? 2 : 1] ?? geo[2] ?? geo[3], gelap = geo[b.lod === 0 ? 2 : 3] ?? geo[3]
      for (const [m, s] of [[orang, badan], [bayang, gelap]] as const) { m.visible = !!s && z >= 0; if (s && z >= 0) { m.geometry = s.g; s.g.setDrawRange(s.awal[a]!, s.awal[z + 1]! - s.awal[a]!) } }
      if (campuran.berpindah()) kabari()
    },
    buang() { hidup = false; for (const g of milik) g.dispose(); mOrang.dispose(); mBayang.dispose(); tIsi.dispose(); if (uGerak.value !== pengganti) uGerak.value.dispose(); pengganti.dispose() },
  }
}

export const buatUtara: PembuatBagian = (alat) => {
  const akar = new Group(); akar.name = 'utara'
  const luar = pinjamBahanLuar(alat), rendah = alat.mutu === 'rendah', bahan: Material[] = [], geometri: BufferGeometry[] = []
  const u: UniformUtara = { uAngin: { value: 0 }, uKereta: { value: new Vector3() } }, uMusim = { value: 0 }, uRinci = { value: 0 }
  const pasang = (g: BufferGeometry, m: Material, urut = 0) => { const x = new Mesh(g, m); x.name = g.name; x.matrixAutoUpdate = false; x.renderOrder = urut; akar.add(x); geometri.push(g); return x }
  const mBenda = bahanUtara(luar.benda, u), mAir = bahanAir(u.uAngin, uMusim, uRinci), { bentuk, piksel } = buatBayangUtara(), teduh = bahanBayangUtara(piksel, u.uKereta, uMusim); bahan.push(mBenda, mAir, teduh.bahan)
  pasang(buatBendaUtara(!rendah), mBenda); pasang(buatMukaUtara(), luar.muka, 4); pasang(buatAir(), mAir, 4)
  pasang(bentuk, teduh.bahan, -1) // benda tembus pandang digambar sesudah semua yang buram; yang ini paling dulu
  const orang = rendah ? null : buatOrangUtara(alat, akar)
  let mutu = alat.mutu
  return {
    akar,
    mutu(m) { mutu = m },
    perbarui(b) {
      const k = letakKereta(b.angin)
      u.uAngin.value = b.angin; u.uKereta.value.set(k.mundur, k.pintu, k.bergerak ? 1 : 0); uMusim.value = b.musim * b.musim * (3 - 2 * b.musim); uRinci.value = Math.min(1, Math.max(0, (b.ppm - 12) / 14))
      orang?.perbarui(b, mutu !== 'rendah')
    },
    buang() { orang?.buang(); for (const g of geometri) g.dispose(); piksel.dispose(); teduh.tekstur.dispose(); for (const m of bahan) m.dispose(); luar.lepas(); akar.clear() },
  }
}
