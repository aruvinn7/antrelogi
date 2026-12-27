import { BufferAttribute, BufferGeometry, Color, Matrix3, Vector3, type InterleavedBufferAttribute, type Mesh, type Material, type MeshStandardMaterial, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { buatAntrean } from './cicil'
import { DASAR as SITUS } from './lingkungan'
import type { Aset } from './tipe'

/*
 * Tiap benda menjadi satu geometri tanpa kaca: position, normal, uv (bila ada), color, dan aData.
 *   aData (u8 × 4, dinormalkan) = AO, topeng warna instance, menyala, kekasaran. AO selalu > 0; itu tanda "berasal dari model" bagi bahan.ts.
 * Kaca dipisah dan diminta dengan nama `<benda>-kaca`. Orang juga membawa aTulang (u8 × 2) dan aBobot (dinormalkan).
 * Sesudah build, LOD0 tinggal di berkas terpisah `<berkas>-rinci.glb` (kompres-model.mjs memberi tanda `extras.rinci`) dan baru diunduh saat diminta.
 * Tiap berkas diurai, dan tiap permintaan dijawab, dalam tugasnya sendiri supaya layar tidak membeku.
 * LOD yang tidak ada diganti yang terdekat. Berkas hilang atau rusak menghasilkan null.
 */

type Atribut = BufferAttribute | InterleavedBufferAttribute
type Isi = Map<string, (BufferGeometry | null)[]>
/** Geometri yang belum pernah diminta belum dibuat (lihat uraikan), jadi tidak perlu dibuang. */
const buangLarik = (l: (BufferGeometry | null)[]) => { for (let i = 0; i < l.length; i++) (Object.getOwnPropertyDescriptor(l, i)?.value as BufferGeometry | null | undefined)?.dispose() }
/** LOD3 hanya ada pada orang dan petugas; benda lain mendapat LOD terdekat. */
export interface AsetLod3 extends Aset { geometri(berkas: string, benda: string, lod: 0 | 1 | 2 | 3): Promise<BufferGeometry | null> }
export type Pengambil = (url: string) => Promise<ArrayBuffer>

const awal = new Map<string, Promise<ArrayBuffer>>()
const DASAR = `${SITUS}model/`
/** Mulai mengunduh sebelum adegan dibangun; `buatAset` pertama memakai hasilnya. */
export function unduhAwal(nama: readonly string[]): void {
  for (const n of nama) { const url = `${DASAR}${n}.glb`, p = ambilJaringan(url); p.catch(() => {}); awal.set(url, p) }
}
const ambilJaringan: Pengambil = async (url) => {
  const ada = awal.get(url)
  if (ada) { awal.delete(url); return ada }
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.arrayBuffer()
}

const atribut = (g: BufferGeometry, ...nama: string[]): Atribut | undefined => { for (const n of nama) { const a = g.getAttribute(n); if (a) return a as Atribut } return undefined }
const iniMesh = (x: Object3D): x is Mesh => (x as Mesh).isMesh === true
const bita = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)))

/** Menggabungkan beberapa mesh menjadi satu geometri dengan warna dan data per verteks. */
export function gabung(mesh: readonly Mesh[]): BufferGeometry {
  let n = 0, ni = 0
  for (const m of mesh) { const p = m.geometry.getAttribute('position'); n += p.count; ni += m.geometry.index?.count ?? p.count }
  const adaUv = mesh.every((m) => m.geometry.getAttribute('uv')), adaTulang = mesh.some((m) => atribut(m.geometry, '_tulang', '_TULANG'))
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), warna = new Float32Array(n * 3), data = new Uint8Array(n * 4)
  const uv = adaUv ? new Float32Array(n * 2) : null, tulang = adaTulang ? new Uint8Array(n * 2) : null, bobot = adaTulang ? new Uint8Array(n * 2) : null
  const indeks = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new Vector3(), m3 = new Matrix3(), putih = new Color(1, 1, 1)
  let o = 0, oi = 0
  for (const m of mesh) {
    const g = m.geometry, p = g.getAttribute('position') as Atribut, q = g.getAttribute('normal') as Atribut | undefined, c = atribut(g, 'color'), d = atribut(g, '_data', '_DATA'), t = g.getAttribute('uv') as Atribut | undefined
    const at = atribut(g, '_tulang', '_TULANG'), ab = atribut(g, '_bobot', '_BOBOT')
    const b = (Array.isArray(m.material) ? m.material[0] : m.material) as MeshStandardMaterial, nama = b.name.toLowerCase()
    const instance = nama === 'warna-instance' || nama.endsWith('*'), nyala = nama === 'menyala' || nama.endsWith('!')
    const dasar = instance ? putih : b.color ?? putih, kasar = b.roughness ?? 0.6
    m3.getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < p.count; i++) {
      const k = o + i
      v.fromBufferAttribute(p as BufferAttribute, i).applyMatrix4(m.matrixWorld).toArray(pos, k * 3)
      if (q) v.fromBufferAttribute(q as BufferAttribute, i).applyMatrix3(m3).normalize().toArray(nor, k * 3)
      // Ada _DATA: color = warna. Tanpa _DATA: warna dari bahan, color.R = AO panggang.
      if (d) {
        if (c) { warna[k * 3] = c.getX(i); warna[k * 3 + 1] = c.getY(i); warna[k * 3 + 2] = c.getZ(i) } else dasar.toArray(warna, k * 3)
        data[k * 4] = Math.max(1, bita(d.getX(i))); data[k * 4 + 1] = bita(d.getY(i)); data[k * 4 + 2] = bita(d.getZ(i)); data[k * 4 + 3] = bita(d.getW(i))
      } else {
        dasar.toArray(warna, k * 3)
        data[k * 4] = Math.max(1, bita(c ? c.getX(i) : 1)); data[k * 4 + 1] = instance ? 255 : 0; data[k * 4 + 2] = nyala ? 255 : 0; data[k * 4 + 3] = bita(kasar)
      }
      if (uv && t) { uv[k * 2] = t.getX(i); uv[k * 2 + 1] = t.getY(i) }
      if (tulang && bobot) {
        tulang[k * 2] = at ? at.getX(i) : 0; tulang[k * 2 + 1] = at ? at.getY(i) : 0
        bobot[k * 2] = ab ? bita(ab.getX(i)) : 255; bobot[k * 2 + 1] = ab ? bita(ab.getY(i)) : 0
      }
    }
    const ix = g.index, jumlah = ix?.count ?? p.count, balik = m.matrixWorld.determinant() < 0
    for (let i = 0; i < jumlah; i++) { const j = balik ? i - (i % 3) + [0, 2, 1][i % 3]! : i; indeks[oi + i] = o + (ix ? ix.getX(j) : j) }
    o += p.count; oi += jumlah
  }
  const h = new BufferGeometry()
  h.setAttribute('position', new BufferAttribute(pos, 3))
  h.setAttribute('normal', new BufferAttribute(nor, 3))
  h.setAttribute('color', new BufferAttribute(warna, 3))
  h.setAttribute('aData', new BufferAttribute(data, 4, true))
  if (uv) h.setAttribute('uv', new BufferAttribute(uv, 2))
  if (tulang && bobot) { h.setAttribute('aTulang', new BufferAttribute(tulang, 2)); h.setAttribute('aBobot', new BufferAttribute(bobot, 2, true)) }
  h.setIndex(new BufferAttribute(indeks, 1))
  h.computeBoundingBox()
  h.computeBoundingSphere()
  return h
}

const POLA = /^(.+?)_LOD([0-3])(?:_\d+)?$/i

export function uraikan(akar: Object3D): Isi {
  const isi: Isi = new Map()
  akar.updateMatrixWorld(true)
  const taruh = (benda: string, lod: number, mesh: Mesh[]) => {
    if (!mesh.length) return
    const larik = isi.get(benda) ?? [null, null, null, null]
    // Digabung saat pertama kali diminta: di HP tingkat yang tidak dipakai tidak pernah dihitung
    Object.defineProperty(larik, lod, { configurable: true, enumerable: true, get() {
      const g = gabung(mesh); g.name = `${benda}_LOD${lod}`
      for (const m of mesh) m.geometry.dispose()
      Object.defineProperty(larik, lod, { configurable: true, enumerable: true, writable: true, value: g })
      return g
    } })
    isi.set(benda, larik)
  }
  const telusur = (x: Object3D) => {
    const c = POLA.exec(x.name)
    if (!c) { x.children.forEach(telusur); return }
    const padat: Mesh[] = [], kaca: Mesh[] = []
    const kumpul = (y: Object3D) => {
      if (y !== x && y.parent !== x && POLA.test(y.name)) { telusur(y); return }
      if (iniMesh(y)) (((Array.isArray(y.material) ? y.material[0] : y.material) as Material).name.toLowerCase() === 'kaca' ? kaca : padat).push(y)
      y.children.forEach(kumpul)
    }
    kumpul(x)
    const benda = c[1]!.toLowerCase(), lod = Number(c[2])
    taruh(benda, lod, padat)
    taruh(`${benda}-kaca`, lod, kaca)
  }
  telusur(akar)
  return isi
}

async function urai(b: ArrayBuffer): Promise<{ isi: Isi; rinci: boolean }> {
  // Server pengembangan menjawab berkas hilang dengan halaman HTML berstatus 200
  if (b.byteLength < 20 || new DataView(b).getUint32(0, true) !== 0x46546c67) throw new Error('bukan GLB')
  const pemuat = new GLTFLoader(), kepala = new TextDecoder().decode(new Uint8Array(b, 20, new DataView(b).getUint32(12, true)))
  if (kepala.includes('meshopt_compression')) pemuat.setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await pemuat.parseAsync(b, ''), isi = uraikan(scene)
  scene.traverse((x) => { if (iniMesh(x)) { for (const m of [x.material].flat() as Material[]) m.dispose() } })
  return { isi, rinci: !!scene.userData.rinci }
}

export function buatAset(ambil: Pengambil = ambilJaringan, dasar = DASAR): AsetLod3 {
  type Muatan = { isi: Isi; rinci: boolean } | null
  const berkasan = new Map<string, Promise<Muatan>>(), antre = buatAntrean()
  let mati = false
  const muat = (nama: string): Promise<Muatan> => {
    const ada = berkasan.get(nama)
    if (ada) return ada
    const p = ambil(`${dasar}${nama}.glb`).then((b) => (mati ? null : antre(() => urai(b)))).then((m) => {
      if (!mati) return m
      if (m) for (const l of m.isi.values()) buangLarik(l)
      return null
    }).catch((e: unknown) => { if (!mati) console.warn(`Model ${nama}.glb tidak dipakai: ${e instanceof Error ? e.message : String(e)}`); return null })
    berkasan.set(nama, p)
    return p
  }
  return {
    async geometri(berkas, benda, lod) {
      const nama = berkas.replace(/\.glb$/i, ''), kunci = benda.toLowerCase(), dasarnya = await muat(nama)
      const l = (lod === 0 && dasarnya?.rinci ? (await muat(`${nama}-rinci`))?.isi.get(kunci) : null) ?? dasarnya?.isi.get(kunci)
      return antre(() => {
        if (!l || mati) return null
        for (let d = 0; d < 4; d++) { const g = l[lod + d] ?? l[lod - d]; if (g) return g }
        return null
      })
    },
    buang() {
      mati = true
      for (const p of berkasan.values()) void p.then((m) => { if (m) for (const l of m.isi.values()) buangLarik(l) })
      berkasan.clear()
    },
  }
}
