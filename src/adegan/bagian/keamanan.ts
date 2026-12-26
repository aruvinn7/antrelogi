import { cerminkan } from '../pantulan'
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three'
import type { Material } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Rekaman } from '../../mesin/tipe'
import { tandai } from '../bahan'
import { denah, TAPAK, URUTAN_JALUR, type Benda } from '../denah'
import { halus, jepit, tengahX, tengahZ } from '../gerak-koper'
import { jalurDenah } from '../posisi'
import type { Alat, Bingkai, PembuatBagian } from '../tipe'
import { Bentuk, pagarKaca, Pudar } from './gedung'

// ---------- alat bersama (dipakai koper.ts juga)

export const WARNA = { putih: '#FFFFFF', sisi: '#FCFEFF', biru: '#6EC6F0', laut: '#2F8FCB', tua: '#2B5D8A', kuning: '#FFCB52', koral: '#DB4A36', karet: '#73899A', baja: '#EBF0F4', garis: '#F3F6F7', tutup: '#F9FCFD' } as const

/** Atribut yang sama dengan keluaran aset.ts: warna, dan aData = AO, topeng warna instance, menyala, kekasaran (lihat bahan.ts). */
export function warnai(g: BufferGeometry, warna: string, topeng = false): BufferGeometry {
  const h = g.index ? g.toNonIndexed() : g
  if (h !== g) g.dispose()
  const n = h.getAttribute('position').count, w = new Color(warna), c = new Float32Array(n * 3), d = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    c.set([w.r, w.g, w.b], i * 3)
    d.set([255, topeng ? 255 : 0, 0, 140], i * 4)
  }
  h.setAttribute('color', new BufferAttribute(c, 3))
  h.setAttribute('aData', new BufferAttribute(d, 4, true))
  h.clearGroups()
  return tandai(h)
}

/** Kotak ber-bevel; y0 = alas. */
export function kotak(warna: string, x: number, y0: number, z: number, px: number, h: number, pz: number, r = 0.02, topeng = false): BufferGeometry {
  const g = new RoundedBoxGeometry(px, h, pz, 1, Math.min(r, px / 2.01, h / 2.01, pz / 2.01))
  g.translate(x, y0 + h / 2, z)
  return warnai(g, warna, topeng)
}
export const kotakBenda = (b: Benda, warna: string, y0 = b.y0, h = b.h, r = 0.03) => kotak(warna, tengahX(b), y0, tengahZ(b), b.x1 - b.x0, h, b.z1 - b.z0, r)

export function gabung(daftar: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(daftar)
  if (!g) throw new Error('geometri tidak seragam')
  for (const d of daftar) d.dispose()
  return g
}

/** Matriks: putar sumbu y, skala seragam, geser. Tanpa objek baru. */
export function tulisMatriks(a: { [n: number]: number }, i: number, x: number, y: number, z: number, arah: number, s: number): void {
  const o = i * 16, c = Math.cos(arah) * s, n = Math.sin(arah) * s
  a[o] = c; a[o + 1] = 0; a[o + 2] = -n; a[o + 3] = 0
  a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0
  a[o + 8] = n; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0
  a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1
}

export function instans(nama: string, g: BufferGeometry, b: Material, banyak: number): InstancedMesh {
  const m = new InstancedMesh(g, b, banyak)
  m.name = nama
  m.frustumCulled = false
  m.count = 0
  m.instanceMatrix.setUsage(DynamicDrawUsage)
  return m
}

/** Bentuk pengganti dahulu, lalu model per LOD begitu selesai diunduh. `olah` harus mengembalikan salinan. */
export class ModelLod {
  private lod: (BufferGeometry | null)[] = [null, null, null]
  private kini = -1
  private mati = false
  private mesh: Mesh
  private pengganti: BufferGeometry
  private olah: ((g: BufferGeometry) => BufferGeometry) | undefined
  constructor(mesh: Mesh, alat: Alat, berkas: string, olah?: (g: BufferGeometry) => BufferGeometry) {
    this.mesh = mesh
    this.pengganti = mesh.geometry
    this.olah = olah
    for (const l of [0, 1, 2] as const) {
      alat.aset.geometri(berkas, berkas, l).then((g) => {
        if (!g || this.mati) return
        this.lod[l] = tandai(olah ? olah(g) : g, berkas === 'koper-bagasi' ? 'koper' : 'benda')
        this.kini = -1
        alat.hamparan?.dispatchEvent(new Event('gambar'))
      }).catch(() => {})
    }
  }
  pilih(l: 0 | 1 | 2): void {
    if (this.kini === l) return
    this.kini = l
    this.mesh.geometry = this.lod[l] ?? this.lod[1] ?? this.lod[2] ?? this.lod[0] ?? this.pengganti
  }
  /** Geometri asli milik Aset; hanya pengganti dan salinan yang dibuang di sini. */
  buang(): void {
    this.mati = true
    this.pengganti.dispose()
    if (this.olah) for (const g of this.lod) g?.dispose()
  }
}

/**
 * Pudar milik gedung.ts ditambah pemanas untuk InstancedMesh: program shader instance, dengan dan tanpa warna, utuh dan larut,
 * ikut dikompilasi saat memuat sehingga lantai yang memudar tidak tersendat.
 */
export class PudarInstans {
  private pudar: Pudar
  private pemanas = new Group()
  private kosong = new BufferGeometry()
  private ada = new Set<string>()
  private hangat = 0
  constructor(akar: Group) {
    this.pudar = new Pudar(akar)
    this.pemanas.name = 'pemanas-instans'
    akar.add(this.pemanas)
    for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) this.kosong.setAttribute(n, new BufferAttribute(new Float32Array(s * 3), s))
  }
  tambah<T extends Mesh>(mesh: T): T {
    this.pudar.tambah(mesh)
    if (!(mesh instanceof InstancedMesh)) return mesh
    const asli = mesh.material as Material
    this.pudar.atur(0.5)
    for (const b of [asli, mesh.material as Material]) for (const warna of [false, true]) {
      const kunci = `${b.uuid}${warna}`
      if (this.ada.has(kunci)) continue
      this.ada.add(kunci)
      const p = new InstancedMesh(this.kosong, b, 1)
      if (warna) p.setColorAt(0, new Color())
      p.frustumCulled = false
      this.pemanas.add(p)
    }
    return mesh
  }
  atur(lihat: number): void {
    if (this.hangat < 3 && ++this.hangat === 3) this.pemanas.visible = false
    this.pudar.atur(lihat)
  }
  buang(): void {
    for (const p of this.pemanas.children) (p as InstancedMesh).dispose()
    this.kosong.dispose()
    this.pudar.buang()
  }
}

// ---------- gerak baki

export const JUMLAH_PETAK = 4
/** Laju rol (m/dtk) dan jarak antarbaki (m). */
const V = 1
const JARAK = 0.75
/** Jarak maju selama pindah lajur; baki 0,60 x 0,42 m. */
const GESER = 0.7
const LAJUR = 0.225
const MUNCUL = 0.8
const X = { rol: denah.benda('rol-baki1'), xray: denah.benda('xray1'), ambil: denah.benda('rol-ambil1') }
const X_MASUK = X.xray.x0
const X_TENGAH = tengahX(X.xray)
/** Setengah panjang selubung X-ray; di dalamnya baki tidak terlihat. */
const SELUBUNG = 0.9
const ROL = [1, 2, 3, 4].map((n) => denah.benda(`rol-baki${n}`))

/** Jalur denah (0-3) menurut urutan buka. */
const BUKA = URUTAN_JALUR.map((n) => n - 1)
/** Petak 0 di pangkal rol, sama dengan tempat berdiri orang di posisi.ts. */
export const xPetakBaki = (petak: number) => X.rol.x0 + ((X.rol.x1 - X.rol.x0) / JUMLAH_PETAK) * (petak + 0.5)
export const xPetakAmbil = (petak: number) => X.ambil.x0 + ((X.ambil.x1 - X.ambil.x0) / JUMLAH_PETAK) * (petak + 0.5)

export interface JadwalBaki { r: Rekaman; muncul: Float64Array; berangkat: Float64Array; keluar: Float64Array; xrayKedua: boolean }
export interface PosisiBaki { x: number; y: number; z: number; skala: number; jalur: number; terisi: number }

/** Sekali per rekaman. Semua baki melaju sama cepat, jadi jeda JARAK / V menjamin tidak ada yang bertumpuk. */
export function susunBaki(r: Rekaman): JadwalBaki {
  const muncul = new Float64Array(r.jumlah).fill(NaN), berangkat = muncul.slice(), keluar = muncul.slice()
  const { baki, pindai, ambil } = r.waktu
  for (let j = 0; j < 4; j++) {
    const urut: number[] = []
    for (let i = 0; i < r.jumlah; i++) if (r.jalur[i] === j && pindai[i]! >= 0) urut.push(i)
    urut.sort((a, b) => pindai[a]! - pindai[b]! || a - b)
    const tiba = new Map<number, number>()
    let sebelum = -Infinity
    for (const i of urut) {
      const jauh = (X_MASUK - xPetakBaki(r.tempatBaki[i]!)) / V
      const g = Math.max(pindai[i]! + jauh, sebelum + JARAK / V)
      sebelum = g
      tiba.set(i, g)
      berangkat[i] = g - jauh
    }
    const kosong = new Float64Array(JUMLAH_PETAK).fill(-Infinity)
    for (const i of [...urut].sort((a, b) => baki[a]! - baki[b]! || a - b)) {
      const p = r.tempatBaki[i]!
      muncul[i] = Math.max(baki[i]!, kosong[p]!)
      kosong[p] = berangkat[i]! + (GESER + 0.05) / V
    }
    sebelum = -Infinity
    for (const i of urut.sort((a, b) => ambil[a]! - ambil[b]! || a - b)) {
      sebelum = keluar[i] = Math.max(ambil[i]!, tiba.get(i)! + (X_TENGAH - X_MASUK) / V, sebelum + JARAK / V)
    }
  }
  return { r, muncul, berangkat, keluar, xrayKedua: r.coba?.xray === 2 }
}

/** Fungsi murni dari t. false = tidak terlihat (belum ada, di dalam X-ray, atau sudah diambil). */
export function posisiBaki(j: JadwalBaki, i: number, t: number, keluar: PosisiBaki): boolean {
  const { r } = j, selesai = r.waktu.naik[i]!
  if (!(t >= j.muncul[i]! && t < selesai)) return false
  const nomor = jalurDenah(r, i), rol = ROL[nomor]!
  let x: number, lajur: number
  if (t < j.keluar[i]!) {
    const asal = xPetakBaki(r.tempatBaki[i]!)
    x = Math.min(X_TENGAH, asal + Math.max(0, V * (t - j.berangkat[i]!)))
    lajur = 1 - 2 * halus((x - asal) / GESER)
  } else {
    const tujuan = xPetakAmbil(r.tempatAmbil[i]!)
    x = Math.min(tujuan, X_TENGAH + V * (t - j.keluar[i]!))
    lajur = 1 - 2 * halus((tujuan - x) / GESER)
  }
  if (Math.abs(x - X_TENGAH) < SELUBUNG) return false
  keluar.x = x
  keluar.y = rol.y0 + rol.h + 0.01
  keluar.z = tengahZ(rol) + LAJUR * lajur
  keluar.skala = jepit(Math.min((t - j.muncul[i]!) / MUNCUL, (selesai - t) / MUNCUL), 0.02)
  keluar.jalur = nomor
  // Barang masuk ke baki selama disiapkan, dan diangkat selama diambil
  const siap = (t - j.muncul[i]!) / (j.berangkat[i]! - j.muncul[i]!)
  const angkat = (selesai - t) / (selesai - r.waktu.ambil[i]!)
  keluar.terisi = halus(Math.min((siap - 0.25) * 4, angkat * 4))
  return true
}

// ---------- bentuk

/** Sekat ringan antara area umum dan area yang sudah diperiksa: segaris dengan X-ray di belakang, lalu sepanjang sisi jalur terdepan sampai sekat kaca. */
export function ruasSekat(): readonly (readonly [x0: number, z0: number, x1: number, z1: number])[] {
  const s = denah.benda('sekat-kaca'), zDepan = denah.jalurKeamanan[3]!.titikSudut[0]![1] + 0.95, xs = tengahX(s), x = X_TENGAH
  return [[x, -TAPAK.z + 0.1, x, X.xray.z0 - 0.15], [x, zDepan, xs, zDepan], [xs, zDepan, xs, s.z1]]
}
const TINGGI_SEKAT = 1.9
function geometriSekat(): { rangka: BufferGeometry; kaca: BufferGeometry } {
  const r = new Bentuk(), k = new Bentuk()
  for (const [x0, z0, x1, z1] of ruasSekat()) { if (x0 === x1) pagarKaca(r, k, 'z', z0, z1, x0, TINGGI_SEKAT); else pagarKaca(r, k, 'x', x0, x1, z0, TINGGI_SEKAT) }
  for (const [x0, z0, x1, z1] of ruasSekat()) r.kotak(WARNA.biru, x0 - 0.06, x1 + 0.06, TINGGI_SEKAT + 0.02, TINGGI_SEKAT + 0.07, z0 - 0.06, z1 + 0.06, { r: 0.01, kasar: 0.4 })
  return { rangka: r.jadi(), kaca: k.jadi(false) }
}

const geometriRol = (px: number, h: number) => gabung([
  kotak(WARNA.karet, 0, h - 0.1, 0, px, 0.1, 0.8, 0.02),
  ...[-0.42, 0.42].map((z) => kotak(WARNA.putih, 0, h - 0.12, z, px, 0.13, 0.06, 0.02)),
  ...[-0.65, 0.65].map((x) => kotak(WARNA.baja, x, 0, 0, 0.06, h - 0.1, 0.7, 0.02)),
])
const geometriXray = (px: number, h: number, pz: number) => gabung([
  kotak(WARNA.baja, 0, 0.7, 0, px, 0.1, pz * 0.7), kotak(WARNA.putih, 0, 0.1, 0, px * 0.66, h - 0.1, pz, 0.08),
  ...[-1, 1].map((s) => kotak(WARNA.karet, s * px * 0.35, 0.8, 0, px * 0.06, 0.5, pz * 0.65, 0.03)),
])
const geometriGerbang = () => gabung([...[-0.48, 0.48].map((z) => kotak(WARNA.sisi, 0, 0, z, 0.6, 2.2, 0.12, 0.04)), kotak(WARNA.biru, 0, 2.05, 0, 0.6, 0.2, 1.08, 0.04)])
const geometriBaki = () => gabung([
  kotak(WARNA.biru, 0, 0, 0, 0.56, 0.02, 0.38, 0.008),
  ...[-1, 1].map((s) => kotak(WARNA.biru, 0, 0, s * 0.195, 0.6, 0.13, 0.03, 0.012)), ...[-1, 1].map((s) => kotak(WARNA.biru, s * 0.285, 0, 0, 0.03, 0.13, 0.42, 0.012)),
])
const geometriIsi = () => gabung([kotak(WARNA.putih, -0.06, 0.02, 0, 0.32, 0.2, 0.27, 0.06, true), kotak(WARNA.tua, 0.18, 0.02, 0.02, 0.1, 0.06, 0.24, 0.02)])
const geometriMeja = () => gabung([kotak(WARNA.putih, 0, 0.5, 0, 1.8, 0.06, 0.8), ...[-0.8, 0.8].map((x) => kotak(WARNA.baja, x, 0, 0, 0.06, 0.5, 0.7)), kotak(WARNA.biru, -0.4, 0.56, 0, 0.6, 0.4, 0.42)])

/** Bingkai petak di lantai, sisi terbuka ke arah rol. */
function geometriPetak(px: number, pz: number): BufferGeometry {
  const t = 0.07
  return gabung([kotak(WARNA.putih, 0, 0, pz / 2 - t / 2, px, 0.012, t, 0.003, true), ...[-1, 1].map((s) => kotak(WARNA.putih, s * (px / 2 - t / 2), 0, 0, t, 0.012, pz, 0.003, true))])
}

/** Tanda jalur tutup, titik asal di mulut jalur: dua tiang, tali, dan arsir lantai. */
function geometriTutup(panjang: number): BufferGeometry {
  const isi = [-0.45, 0.45].flatMap((z) => [kotak(WARNA.baja, 0, 0, z, 0.3, 0.04, 0.3), kotak(WARNA.baja, 0, 0, z, 0.06, 0.95, 0.06)])
  isi.push(kotak(WARNA.tua, 0, 0.82, 0, 0.04, 0.08, 0.9))
  const putar = new Matrix4().makeRotationY(0.7)
  for (let x = 0.7; x < panjang - 0.4; x += 0.6) isi.push(kotak(WARNA.garis, 0, 0, 0, 0.1, 0.01, 1, 0.003).applyMatrix4(putar).translate(x, 0.002, 0))
  return gabung(isi)
}

/** Atlas 5 kolom: angka 1-4 dan tanda larangan. Tanpa kata: tulisan "Tutup" milik label HTML. */
function teksturRambu(): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const k = document.createElement('canvas')
  k.width = 640; k.height = 128
  const c = k.getContext('2d')
  if (!c) return null
  c.fillStyle = WARNA.kuning; c.fillRect(0, 0, 512, 128)
  c.fillStyle = '#16232B'; c.font = '800 104px "Overpass Variable", Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
  for (let n = 1; n <= 4; n++) c.fillText(String(n), n * 128 - 64, 70)
  c.fillStyle = WARNA.tutup; c.fillRect(512, 0, 128, 128)
  c.fillStyle = WARNA.koral; c.beginPath(); c.arc(576, 64, 50, 0, 7); c.fill()
  c.fillStyle = WARNA.putih; c.fillRect(544, 53, 64, 22)
  const t = new CanvasTexture(k)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}
/** Papan menghadap kamera (azimut 45 derajat). */
const papan = (kolom: number) => {
  const g = new PlaneGeometry(0.7, 0.7), uv = g.getAttribute('uv')
  for (let i = 0; i < 4; i++) uv.setX(i, (kolom + uv.getX(i)) / 5)
  return g.rotateY(Math.PI / 4)
}

export const buatKeamanan: PembuatBagian = (alat) => {
  const akar = new Group(), pudar = new PudarInstans(akar)
  akar.name = 'keamanan'
  // Putih polos; warna sebenarnya ada di verteks
  const bahan = alat.bahan.ambil('koper')
  const bahanRambu = new MeshBasicMaterial({ map: teksturRambu() })
  const xray = [1, 2, 3, 4].map((n) => denah.benda(`xray${n}`)), kedua = [1, 2, 3, 4].map((n) => denah.benda(`tempat-xray-kedua${n}`))
  const px = X.xray.x1 - X.xray.x0, pz = X.xray.z1 - X.xray.z0
  const buang: { dispose(): void }[] = [bahanRambu]
  const model: ModelLod[] = []
  const m4 = new Matrix4(), warna = new Color()

  const sekat = geometriSekat(), mSekat = new Mesh(sekat.rangka, alat.bahan.ambil('dinding')), mKaca = new Mesh(sekat.kaca, alat.bahan.ambil('kaca'))
  mSekat.name = 'sekat'; mKaca.name = 'sekat-kaca'; mKaca.renderOrder = 3
  pudar.tambah(mSekat); pudar.tambah(mKaca)
  const tambah = (nama: string, g: BufferGeometry, banyak: number, berkas?: string) => {
    const m = pudar.tambah(instans(nama, g, bahan, banyak))
    if (berkas) model.push(new ModelLod(m, alat, berkas)); else buang.push(g)
    return m
  }

  let mutu = alat.mutu
  const potong = 1.8, nRol = Math.round((X.rol.x1 - X.rol.x0) / potong), nAmbil = Math.round((X.ambil.x1 - X.ambil.x0) / potong)
  const mRol = tambah('rol', geometriRol(potong, X.rol.h), 4 * (nRol + nAmbil), 'rol-konveyor')
  for (const rol of ROL) {
    for (let i = 0; i < nRol; i++) mRol.setMatrixAt(mRol.count++, m4.makeTranslation(X.rol.x0 + potong * (i + 0.5), 0, tengahZ(rol)))
    for (let i = 0; i < nAmbil; i++) mRol.setMatrixAt(mRol.count++, m4.makeTranslation(X.ambil.x0 + potong * (i + 0.5), 0, tengahZ(rol)))
  }
  const mXray = tambah('xray', geometriXray(px, X.xray.h, pz), 8, 'xray')
  const mKepala = tambah('kepala-xray', kotak(WARNA.putih, 0, 0, 0, px * 0.42, 0.06, pz * 0.4, 0.02, true), 4)
  const mGerbang = tambah('gerbang', geometriGerbang(), 4, 'gerbang-pindai')
  const mMeja = tambah('meja-baki', geometriMeja(), 4, 'meja-baki')
  const mPetak = tambah('petak', geometriPetak((X.rol.x1 - X.rol.x0) / JUMLAH_PETAK - 0.12, 0.8), 4 * JUMLAH_PETAK)
  const zJalur = denah.jalurKeamanan.map((j) => j.titikSudut[0]![1]), mulut = X.rol.x0 - 0.6
  const mTutup = tambah('tutup', geometriTutup(X.ambil.x1 - mulut), 4)
  const mBaki = tambah('baki', geometriBaki(), 4 * 14, 'baki')
  const mIsi = tambah('isi-baki', geometriIsi(), 4 * 14)
  const mNomor = new Mesh(gabung(xray.map((b, j) => papan(j).translate(b.x1 - 0.4, b.h + 0.75, tengahZ(b)))), bahanRambu)
  mNomor.name = 'nomor'
  const mLarangan = instans('larangan', papan(4), bahanRambu, 4)
  pudar.tambah(mNomor)
  pudar.tambah(mLarangan)
  buang.push(mNomor.geometry, mLarangan.geometry)

  // Meja tumpukan baki berdiri melintang di pangkal rol; diperkecil supaya tidak masuk ke jalan jalur sebelahnya
  const skalaMeja = new Vector3(0.8, 1, 0.9)
  for (let j = 0; j < 4; j++) {
    mGerbang.setMatrixAt(j, m4.makeTranslation(X_TENGAH, 0, zJalur[j]!))
    mKepala.setMatrixAt(j, m4.makeTranslation(X_TENGAH, 1.6, tengahZ(xray[j]!) - pz * 0.22))
    mMeja.setMatrixAt(j, m4.makeRotationY(Math.PI / 2).scale(skalaMeja).setPosition(X.rol.x0 - 0.4, 0, tengahZ(ROL[j]!)))
  }
  mGerbang.count = mKepala.count = mMeja.count = 4

  const cermin = cerminkan(akar, [mXray, mGerbang, mMeja])
  /** Benda yang mengikuti kendali. */
  const atur = (r: Rekaman | null, xrayKedua: boolean) => {
    const bukaJalur = r?.kendali.jalur ?? 0, tempat = r?.kendali.baki ?? 0
    mXray.count = mTutup.count = mLarangan.count = mPetak.count = 0
    for (let u = 0; u < 4; u++) {
      const j = BUKA[u]!, buka = u < bukaJalur
      mXray.setMatrixAt(mXray.count++, m4.makeTranslation(X_TENGAH, 0, tengahZ(xray[j]!)))
      if (buka && xrayKedua) {
        const k = kedua[j]!
        mXray.setMatrixAt(mXray.count++, m4.makeScale(1, 1, (k.z1 - k.z0) / pz).setPosition(X_TENGAH, 0, tengahZ(k)))
      }
      mKepala.setColorAt(j, warna.set(buka ? WARNA.biru : WARNA.tutup))
      if (!buka) {
        mTutup.setMatrixAt(mTutup.count++, m4.makeTranslation(mulut, 0, zJalur[j]!))
        mLarangan.setMatrixAt(mLarangan.count++, m4.makeTranslation(mulut, 1.35, zJalur[j]!))
      }
      for (let p = 0; p < JUMLAH_PETAK; p++) {
        mPetak.setColorAt(mPetak.count, warna.set(buka && p < tempat ? WARNA.biru : WARNA.garis))
        mPetak.setMatrixAt(mPetak.count++, m4.makeTranslation(xPetakBaki(p), 0.004, ROL[j]!.z1 + 0.45))
      }
    }
    for (const m of [mXray, mTutup, mLarangan, mPetak, mKepala]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
  atur(null, false)

  const WARNA_ISI = [WARNA.tua, WARNA.baja, WARNA.koral, WARNA.laut, WARNA.karet].map((w) => new Color(w))
  const pos: PosisiBaki = { x: 0, y: 0, z: 0, skala: 1, jalur: 0, terisi: 0 }
  mIsi.setColorAt(0, WARNA_ISI[0]!)
  let jadwal: JadwalBaki | null = null
  const pasang = (r: Rekaman) => { jadwal = susunBaki(r); atur(r, jadwal.xrayKedua) }

  return {
    akar,
    rekaman: pasang,
    mutu(m) { mutu = m },
    perbarui(b: Bingkai) {
      pudar.atur(b.lihatL2)
      if (b.lihatL2 <= 0.005) return
      for (let i = 0; i < model.length; i++) model[i]!.pilih(b.lod)
      cermin.atur(b, mutu)
      if (b.rekaman && jadwal?.r !== b.rekaman) pasang(b.rekaman)
      let n = 0
      if (jadwal) {
        const maks = mBaki.instanceMatrix.count
        for (let i = 0; i < jadwal.r.jumlah && n < maks; i++) {
          if (!posisiBaki(jadwal, i, b.t, pos)) continue
          tulisMatriks(mBaki.instanceMatrix.array, n, pos.x, pos.y, pos.z, 0, pos.skala)
          tulisMatriks(mIsi.instanceMatrix.array, n, pos.x, pos.y, pos.z, 0, Math.max(0.001, pos.skala * pos.terisi))
          mIsi.setColorAt(n++, WARNA_ISI[(i * 7) % WARNA_ISI.length]!)
        }
      }
      mBaki.count = mIsi.count = n
      mBaki.instanceMatrix.needsUpdate = mIsi.instanceMatrix.needsUpdate = true
      mIsi.instanceColor!.needsUpdate = true
    },
    buang() {
      cermin.buang(); pudar.buang()
      for (const m of model) m.buang()
      bahanRambu.map?.dispose()
      for (const b of buang) b.dispose()
      for (const a of akar.children) if (a instanceof InstancedMesh) a.dispose()
      akar.clear()
    },
  }
}
