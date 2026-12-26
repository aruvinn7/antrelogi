import { cerminkan } from '../pantulan'
import {
  CanvasTexture, ExtrudeGeometry, Group, InstancedMesh, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, Path, Quaternion,
  Shape, ShapeGeometry, SRGBColorSpace, TorusGeometry, CylinderGeometry, Vector3, BufferGeometry, BufferAttribute, type Material,
} from 'three'
import { jam } from '../../konten/format'
import { BAWAAN } from '../../mesin/data'
import { URUTAN_BUKA } from '../../mesin/tetapan'
import type { Rekaman } from '../../mesin/tipe'
import { aturRinci, KELAS, tandai } from '../bahan'
import { denah, TAPAK, type Benda } from '../denah'
import { rakit } from '../rakit'
import type { Aset, Bingkai, PembuatBagian } from '../tipe'
import { pinjamBahanLuar } from '../prosedural/bahan-luar'
import { buatSemak } from '../prosedural/tumbuhan'
import { lukisLantai } from './alur-lantai'
import { Bentuk, BentukBisu, linear, TEBAL_PELAT, W, type Hex } from './gedung'
import { PudarInstans } from './keamanan'

/** Loket yang buka pada t sebagai bit 0-7 (loket 1-8). `loketBuka` berisi jumlah tiap 30 menit; urutannya URUTAN_BUKA. */
export function loketMenyala(r: Rekaman, t: number): number {
  const n = r.loketBuka.length
  if (!n) return 0
  const buka = r.loketBuka[Math.max(0, Math.min(n - 1, Math.floor(t / 1800)))]!
  let bit = 0
  for (let i = 0; i < buka && i < URUTAN_BUKA.length; i++) bit |= 1 << URUTAN_BUKA[i]!
  return bit
}

const tengahZ = (b: Benda) => (b.z0 + b.z1) / 2, tengahX = (b: Benda) => (b.x0 + b.x1) / 2

/* ------------------------------------------------------------------ model Blender dengan pengganti */

/** Mesh instance yang mulai dari bentuk pengganti, lalu memakai model per LOD begitu termuat. */
export class ModelLod {
  private geo: (BufferGeometry | null)[] = [null, null, null]
  private lod = -1
  constructor(readonly mesh: InstancedMesh, private pengganti: BufferGeometry) {}
  muat(aset: Aset, berkas: string, benda = berkas): this {
    for (const l of [0, 1, 2] as const) void aset.geometri(berkas, benda, l).then((g) => { this.geo[l] = tandai(g); if (l === this.lod || this.lod < 0) this.pakai(l) })
    return this
  }
  private pakai(l: number) { const g = this.geo[l]; if (g && this.mesh.geometry !== g) this.mesh.geometry = g }
  atur(l: 0 | 1 | 2) { if (l !== this.lod) { this.lod = l; this.pakai(l) } }
  /** Geometri model milik Aset; yang dibuang di sini hanya penggantinya. */
  buang() { this.mesh.dispose(); this.pengganti.dispose() }
}

const TEGAK = new Vector3(0, 1, 0)
/** arah = putaran sumbu y; 0 = depan model ke +x, -PI/2 = ke +z. */
interface Tempat { x: number; y?: number; z: number; arah?: number; skala?: number }
const KE_DEPAN = -Math.PI / 2
function kawanan(nama: string, g: BufferGeometry, m: Material, tempat: readonly Tempat[]): InstancedMesh {
  const i = new InstancedMesh(g, m, tempat.length), M = new Matrix4(), p = new Vector3(), s = new Vector3(), q = new Quaternion()
  tempat.forEach((t, k) => i.setMatrixAt(k, M.compose(p.set(t.x, t.y ?? 0, t.z), q.setFromAxisAngle(TEGAK, t.arah ?? 0), s.setScalar(t.skala ?? 1))))
  i.name = nama
  i.frustumCulled = false
  return i
}

/** Tiga kolom kursi punggung-punggung; tiap bangku berisi tiga dan berjarak dari sebelahnya. */
export function letakBangku(): Tempat[] {
  const h: Tempat[] = []
  for (const k of denah.kursi) for (const arah of [0, Math.PI]) for (let j = 0; j < k.n / 3; j++) h.push({ x: k.x + (arah ? -0.33 : 0.33), z: k.z + (j * 3 + 1.5 - k.n / 2) * 0.55, arah })
  return h
}

const loketPengganti = () => new Bentuk().kotak(W.putih, -0.4, 0.34, 0.08, 1, -0.75, 0.75).kotak(W.biru, 0.33, 0.39, 0.16, 1, -0.72, 0.72).kotak(W.putih, -0.45, 0.4, 1, 1.08, -0.78, 0.78, { r: 0.03 }).kotak(W.karet, -0.2, -0.14, 1.12, 1.45, 0, 0.55).jadi()
const banPengganti = () => new Bentuk().kotak(W.putih, -1.55, 1.55, 0, 0.35, -0.33, 0.33).kotak(W.biru, -1.55, 1.55, 0.3, 0.45, -0.35, -0.29).kotak(W.biru, -1.55, 1.55, 0.3, 0.45, 0.29, 0.35).jadi()
const bangkuPengganti = () => { const b = new Bentuk(); for (let i = -1; i < 2; i++) b.kotak(W.biru, -0.2, 0.27, 0.4, 0.46, i * 0.55 - 0.24, i * 0.55 + 0.24).kotak(W.biru, -0.3, -0.22, 0.45, 0.85, i * 0.55 - 0.24, i * 0.55 + 0.24); return b.kotak(W.baja, -0.06, 0.02, 0, 0.38, -0.81, 0.81).jadi() }

/* ------------------------------------------------------------------ rambu: semua teks dalam satu tekstur dan satu mesh */

type V3 = readonly [number, number, number]
const TEPI = 1024
export class Rambu {
  private p: number[] = []; private u: number[] = []; private c: number[] = []; private i: number[] = []
  private petak: { x: number; y: number; w: number; h: number; lukis(c: CanvasRenderingContext2D, w: number, h: number): void }[] = []
  constructor(private lebar = TEPI, private tinggiKanvas = TEPI) {}
  private kx = 4; private ky = 4; private tinggi = 0
  /** Memesan tempat di tekstur; mengembalikan nomor petak. */
  pesan(w: number, h: number, lukis: (c: CanvasRenderingContext2D, w: number, h: number) => void): number {
    if (this.kx + w + 4 > this.lebar) { this.kx = 4; this.ky += this.tinggi + 8; this.tinggi = 0 }
    if (this.ky + h > this.tinggiKanvas) throw new Error('kanvas rambu penuh')
    this.petak.push({ x: this.kx, y: this.ky, w, h, lukis })
    this.kx += w + 8; this.tinggi = Math.max(this.tinggi, h)
    return this.petak.length - 1
  }
  teks(s: string, w: number, h: number, ukuran = 0.62): number {
    return this.pesan(w, h, (c) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); c.fillStyle = '#16232B'; c.font = `800 ${Math.round(h * ukuran)}px "Overpass Variable", Overpass, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, h * 0.54, w * 0.94) })
  }
  /** Bidang berpusat di p, dengan setengah vektor kanan dan atas. Mengembalikan nomor titik pertamanya. */
  bidang(petak: number, p: V3, kanan: V3, atas: V3, warna: Hex): number {
    const d = this.p.length / 3, k = this.petak[petak]!, w = linear(warna)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      this.p.push(p[0] + a * kanan[0] + b * atas[0], p[1] + a * kanan[1] + b * atas[1], p[2] + a * kanan[2] + b * atas[2])
      this.u.push((k.x + (a > 0 ? k.w - 0.5 : 0.5)) / this.lebar, 1 - (k.y + (b > 0 ? 0.5 : k.h - 0.5)) / this.tinggiKanvas)
      this.c.push(w.r, w.g, w.b)
    }
    this.i.push(d, d + 1, d + 2, d, d + 2, d + 3)
    return d
  }
  /** Bidang tegak menghadap ke +x (1) atau -x (-1). */
  tegakX(petak: number, x: number, y: number, z: number, lebar: number, tinggi: number, arah: 1 | -1, warna: Hex) { return this.bidang(petak, [x, y, z], [0, 0, (-arah * lebar) / 2], [0, tinggi / 2, 0], warna) }
  /** Bidang tegak menghadap ke +z (1) atau -z (-1). */
  tegakZ(petak: number, x: number, y: number, z: number, lebar: number, tinggi: number, arah: 1 | -1, warna: Hex) { return this.bidang(petak, [x, y, z], [(arah * lebar) / 2, 0, 0], [0, tinggi / 2, 0], warna) }

  jadi(minta: () => void) {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.setIndex(this.i)
    const m = new MeshBasicMaterial({ vertexColors: true })
    let hidup = true, tekstur: CanvasTexture | null = null, segar = () => {}
    if (typeof document !== 'undefined') {
      const k = document.createElement('canvas'), c = k.getContext('2d')
      k.width = this.lebar; k.height = this.tinggiKanvas
      const lukis = () => { if (!c) return; for (const p of this.petak) { c.save(); c.translate(p.x, p.y); c.beginPath(); c.rect(0, 0, p.w, p.h); c.clip(); p.lukis(c, p.w, p.h); c.restore() } }
      lukis()
      segar = () => { if (hidup && tekstur) { lukis(); tekstur.needsUpdate = true; minta() } }
      tekstur = new CanvasTexture(k)
      tekstur.colorSpace = SRGBColorSpace; tekstur.minFilter = LinearMipmapLinearFilter; tekstur.anisotropy = 4
      m.map = tekstur
      // Gambar ulang sesudah huruf Overpass siap
      void document.fonts?.load('800 40px "Overpass Variable"').then(() => segar(), () => {})
    }
    const mesh = new Mesh(g, m)
    mesh.name = 'rambu'
    return { mesh, segar: () => segar(), buang() { hidup = false; tekstur?.dispose(); m.dispose() } }
  }
}

/* ------------------------------------------------------------------ pelat dan isi */

const TEPI_PELAT = 0.4
/** Pelat lantai 2 yang tebal: muka tepi putih bersih, garis biru muda, dan lubang tabung koper. */
function pelat(cat: Bentuk): BufferGeometry {
  const X = TAPAK.x + TEPI_PELAT, Z = TAPAK.z + TEPI_PELAT, s = new Shape(), t = denah.benda('tabung-koper-atas'), bulat = new Path(), rebah = new Matrix4().makeRotationX(-Math.PI / 2)
  // bidang gambar (x, -z), lalu direbahkan
  s.moveTo(-X, -Z).lineTo(X, -Z).lineTo(X, Z).lineTo(-X, Z).lineTo(-X, -Z)
  bulat.absarc(tengahX(t), -tengahZ(t), (t.x1 - t.x0) / 2, 0, Math.PI * 2, true)
  s.holes.push(bulat)
  cat.tambah(W.putih, new ExtrudeGeometry(s, { depth: TEBAL_PELAT - 0.006, bevelEnabled: false, curveSegments: 24 }).applyMatrix4(rebah).translate(0, -TEBAL_PELAT, 0), { kasar: 0.6, kelas: KELAS.polos })
  for (const d of [-1, 1]) for (const [w, y0, y1, t0] of [[W.putih, -0.34, 0.03, 0.1], [W.biru, -0.52, -0.4, 0.05], [W.putih, -TEBAL_PELAT, -TEBAL_PELAT + 0.12, 0.05]] as const) {
    cat.kotak(w, -X - t0, X + t0, y0, y1, Math.min(d * (Z - 0.04), d * (Z + t0)), Math.max(d * (Z - 0.04), d * (Z + t0)), { r: 0.02, kasar: 0.4, kelas: KELAS.polos })
    cat.kotak(w, Math.min(d * (X - 0.04), d * (X + t0)), Math.max(d * (X - 0.04), d * (X + t0)), y0, y1, -Z, Z, { r: 0.02, kasar: 0.4, kelas: KELAS.polos })
  }
  const alas = new Bentuk().tambah(W.putih, new ShapeGeometry(s, 24).applyMatrix4(rebah))
  lukisLantai(alas, 'L2')
  return alas.jadi(false)
}

function toko(cat: Bentuk, kaca: Bentuk) {
  const b = denah.benda('toko'), h = b.h, { x0, x1, z0, z1 } = b
  cat.kotak('#F9FCFC', x0, x1, 0, 0.04, z0, z1, { r: 0.01 })
  cat.kotak(W.putih, x0, x1, 0.04, h, z0, z0 + 0.14).kotak(W.putih, x0, x0 + 0.14, 0.04, h, z0, z1 - 1.6)
  cat.kotak(W.biru, x0, x1, h, h + 0.1, z0 - 0.02, z0 + 0.16, { r: 0.015 }).kotak(W.biru, x0 - 0.02, x0 + 0.16, h, h + 0.1, z0, z1 - 1.6, { r: 0.015 })
  // rak di dinding belakang dengan barang warna-warni
  const warna: Hex[] = [W.biru, W.kuning, W.putih, W.koral, W.tua, W.kayu]
  for (let r = 0; r < 4; r++) {
    const y = 0.45 + r * 0.55
    cat.kotak(W.kayu, x0 + 0.3, x1 - 0.2, y, y + 0.05, z0 + 0.14, z0 + 0.6, { r: 0.01 })
    for (let k = 0; k < 15; k++) { const x = x0 + 0.42 + k * 0.28, t = 0.2 + ((k * 7 + r * 5) % 5) * 0.035; cat.kotak(warna[(k * 3 + r * 2 + (k >> 2)) % 6]!, x, x + 0.2, y + 0.05, y + 0.05 + t, z0 + 0.25, z0 + 0.5, { r: 0.015, kasar: 0.4 }) }
  }
  for (const x of [x0 + 0.28, x1 - 0.2]) cat.kotak(W.putih, x - 0.04, x + 0.04, 0.04, 2.5, z0 + 0.14, z0 + 0.62)
  // meja saji dengan etalase kaca
  const m0 = x0 + 0.5, m1 = x1 - 1.3, mz = z1 - 1.9
  cat.kotak(W.tua, m0 + 0.05, m1 - 0.05, 0.04, 0.12, mz + 0.05, mz + 0.65).kotak(W.putih, m0, m1, 0.12, 0.95, mz, mz + 0.7).kotak(W.biru, m0 + 0.08, m1 - 0.08, 0.25, 0.85, mz + 0.69, mz + 0.72, { r: 0.01 }).kotak(W.kayu, m0 - 0.05, m1 + 0.05, 0.95, 1.02, mz - 0.05, mz + 0.77, { r: 0.02 })
  kaca.kotak(W.putih, m0 + 0.2, m0 + 1.9, 1.02, 1.42, mz + 0.1, mz + 0.65, { r: 0 })
  for (let k = 0; k < 6; k++) cat.kotak(k % 2 ? '#E2A86B' : '#F0C98F', m0 + 0.32 + k * 0.26, m0 + 0.5 + k * 0.26, 1.03, 1.12, mz + 0.25, mz + 0.5, { r: 0.04 })
  cat.kotak(W.karet, m1 - 0.75, m1 - 0.3, 1.1, 1.42, mz + 0.35, mz + 0.4).kotak(W.baja, m1 - 0.56, m1 - 0.49, 1.02, 1.12, mz + 0.35, mz + 0.4)
  // meja bundar kecil di depan
  for (const x of [x0 + 1.1, x0 + 2.9]) {
    cat.batang(W.putih, [x, 0.72, z1 - 0.55], [x, 0.76, z1 - 0.55], 0.36, 24).batang(W.baja, [x, 0.04, z1 - 0.55], [x, 0.72, z1 - 0.55], 0.035, 8).batang(W.baja, [x, 0.04, z1 - 0.55], [x, 0.07, z1 - 0.55], 0.22, 16)
    cat.batang(W.putih, [x + 0.1, 0.76, z1 - 0.5], [x + 0.1, 0.85, z1 - 0.5], 0.035, 10, {}, 0.045)
  }
  // tenda belang di atas meja saji
  const n = 12, s = (x1 - x0 - 0.2) / n, tz = mz + 0.75
  for (let k = 0; k < n; k++) cat.prisma(k % 2 ? W.putih : W.biru, [[tz, 2.62], [tz + 0.75, 2.3], [tz + 0.75, 2.16], [tz + 0.72, 2.16], [tz + 0.72, 2.26], [tz, 2.57]].reverse() as [number, number][], x0 + 0.1 + k * s, x0 + 0.1 + (k + 1) * s, 'zy', { r: 0 })
  cat.kotak(W.kuning, x0 + 0.1, x1 - 0.1, 2.6, 3.1, tz - 0.1, tz + 0.02, { r: 0.02 })
  for (const x of [x0 + 0.16, x1 - 0.16]) cat.kotak(W.putih, x - 0.05, x + 0.05, 0.04, 2.62, tz - 0.1, tz)
}

/** `B` = BentukBisu bila hanya rambu, lampu, dan letak semaknya yang diperlukan. */
function isi(B = Bentuk) {
  const cat = new B(), kaca = new B(), karet = new B(), rambu = new Rambu(), semak: Tempat[] = []
  toko(cat, kaca)

  // Ban pengumpul: badan putih, bibir biru, karet beralur searah +x, ujungnya terbuka ke tabung
  const b = denah.benda('ban-pengumpul')
  cat.kotak(W.putih, b.x0, b.x1, 0.08, b.h - 0.06, b.z0 + 0.04, b.z1 - 0.04, { bawah: W.abu }).kotak(W.tua, b.x0 + 0.1, b.x1 - 0.1, 0, 0.08, b.z0 + 0.12, b.z1 - 0.12)
  cat.kotak(W.biru, b.x0, b.x1, b.h - 0.12, b.h + 0.05, b.z0, b.z0 + 0.1, { kasar: 0.4 }).kotak(W.biru, b.x0, b.x0 + 0.1, b.h - 0.12, b.h + 0.05, b.z0, b.z1, { kasar: 0.4 })
  // bibir depan terputus di tiap ban loket
  let ub = b.x0
  for (const q of [...denah.loket.map((_, k) => denah.benda(`ban-loket${k + 1}`)), null]) { const e = q ? q.x0 + 0.02 : b.x1; if (e - ub > 0.05) cat.kotak(W.biru, ub, e, b.h - 0.12, b.h + 0.05, b.z1 - 0.1, b.z1, { kasar: 0.4 }); if (q) ub = q.x1 - 0.02 }
  karet.kotak(W.putih, b.x0 + 0.1, b.x1, b.h - 0.06, b.h, b.z0 + 0.1, b.z1 - 0.02, { r: 0.01, kelas: KELAS.ban })

  // Mulut tabung koper: drum putih terbuka ke arah ban, dan bibir biru
  const t = denah.benda('tabung-koper-atas'), tx = tengahX(t), tz = tengahZ(t), tr = (t.x1 - t.x0) / 2
  // sudut 0 CylinderGeometry = +z; celah menghadap -x tempat koper masuk
  const buka = 0.62, mulai = -Math.PI / 2 + buka, busur = Math.PI * 2 - 2 * buka
  for (const r of [tr, tr - 0.08]) { const g = new CylinderGeometry(r, r, 0.78, 40, 1, true, mulai, busur).translate(tx, 0.39, tz); if (r < tr) { g.index!.array.reverse(); const nn = g.getAttribute('normal'); for (let k = 0; k < nn.count; k++) nn.setXYZ(k, -nn.getX(k), 0, -nn.getZ(k)) } cat.tambah(W.putih, g, { kelas: KELAS.polos }) }
  cat.tambah(W.biru, new TorusGeometry(tr - 0.04, 0.06, 10, 48, busur).rotateX(Math.PI / 2).rotateY(Math.PI - buka).translate(tx, 0.8, tz), { kasar: 0.4 })

  // Dinding rambu: panel menggantung di atas ban loket, bertumpu pada tiang di sela ban; pita kuning bernomor menghadap penumpang
  const d = denah.benda('dinding-rambu'), n = 10, lx = (d.x1 - d.x0) / n, dz = tengahZ(d), yb = 1.15
  for (let k = 0; k < n; k++) cat.kotak(W.putih, d.x0 + k * lx, d.x0 + (k + 1) * lx, yb, d.h, d.z0, d.z1, { r: 0.018, kasar: 0.7, kelas: KELAS.bilah })
  cat.kotak(W.biru, d.x0 - 0.03, d.x1 + 0.03, yb - 0.08, yb, d.z0 - 0.03, d.z1 + 0.03, { r: 0.01, kasar: 0.4 }).kotak(W.biru, d.x0 - 0.04, d.x1 + 0.04, d.h - 0.02, d.h + 0.08, d.z0 - 0.04, d.z1 + 0.04, { r: 0.015, kasar: 0.4 })
  for (const l of denah.loket) for (const x of [l.x0 + 0.15, l.x1 - 0.15]) cat.kotak(W.putih, x - 0.05, x + 0.05, 0, yb, dz - 0.06, dz + 0.06)
  cat.kotak(W.kuning, d.x0 - 0.05, d.x1 + 0.05, d.h - 1.05, d.h - 0.12, d.z0 - 0.04, d.z1 + 0.08, { r: 0.03, nyala: 1 })
  const polos = rambu.pesan(16, 16, (c, w, h) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h) })
  const tCheckin = rambu.teks(NAMA_CHECKIN, 384, 112), tTutup = rambu.teks('Tutup', 240, 88)
  const y = d.h - 0.585
  const lampu = denah.loket.map((l, i) => {
    const x = tengahX(l), angka = rambu.teks(String(i + 1), 112, 112, 0.8), titik: number[] = []
    titik.push(rambu.tegakZ(angka, x, y, d.z1 + 0.1, 0.84, 0.84, 1, W.putih), rambu.tegakZ(angka, x, y, d.z0 - 0.06, 0.84, 0.84, -1, W.putih))
    titik.push(rambu.bidang(polos, [x, d.h + 0.085, dz], [1.05, 0, 0], [0, 0, -(d.z1 - d.z0) / 2], W.putih))
    // papan "Tutup" di atas meja, dua muka
    cat.kotak(W.putih, x - 0.3, x + 0.3, 1.06, 1.09, l.z1 - 0.2, l.z1 - 0.12, { r: 0.008 })
    const papan = [rambu.tegakZ(tTutup, x, 1.3, l.z1 - 0.12, 0.95, 0.35, 1, W.putih), rambu.tegakZ(tTutup, x, 1.3, l.z1 - 0.19, 0.95, 0.35, -1, W.putih)]
    return { titik, papan }
  })
  for (const k of [0, 2, 4, 6]) rambu.tegakZ(tCheckin, (tengahX(denah.loket[k]!) + tengahX(denah.loket[k + 1]!)) / 2, y, d.z1 + 0.1, 1.45, 0.42, 1, W.kuning)

  // Bak tanaman: di tepi depan, di kaki dinding belakang, dan di dua ujung ruang tunggu
  const bak = (x0: number, x1: number, z0: number, z1: number) => {
    cat.kotak(W.putih, x0, x1, 0.06, 0.46, z0, z1, { r: 0.05 }).kotak(W.tua, x0 + 0.07, x1 - 0.07, 0, 0.08, z0 + 0.07, z1 - 0.07).kotak('#8A7564', x0 + 0.07, x1 - 0.07, 0.44, 0.465, z0 + 0.07, z1 - 0.07, { r: 0 })
    const datar = x1 - x0 > z1 - z0, L = Math.max(x1 - x0, z1 - z0), m = Math.max(2, Math.round(L / 0.5))
    for (let k = 0; k < m; k++) { const u = ((k + 0.5) * L) / m, g = k % 2 ? 0.06 : -0.06; semak.push({ x: datar ? x0 + u : (x0 + x1) / 2 + g, y: 0.44, z: datar ? (z0 + z1) / 2 + g : z0 + u, skala: 0.56 + ((k * 5 + Math.round(x0)) & 3) * 0.06, arah: k * 1.9 }) }
  }
  for (const x of [-29, -23, -17, -11, 4, 10, 16]) bak(x - 1.5, x + 1.5, 13, 13.75)
  for (const x of [-4.6, 3.4]) bak(x - 1.5, x + 1.5, -13.7, -12.95)
  bak(21.9, 23, -13.5, -12.6); bak(33.6, 35.3, -13.6, -12.7); bak(34.2, 35.2, 12.1, 13.5)
  bak(-35.3, -34.5, -8, -5.4)

  // Meja informasi bundar di ruang kosong belakang antrean keamanan
  const ix = -0.6, iz = -10.4, ring = (w: Hex, r0: number, r1: number, y0: number, y1: number, o = {}) => { const q = new Shape(), l = new Path(); q.absarc(0, 0, r1, 0, Math.PI * 2, false); l.absarc(0, 0, r0, 0, Math.PI * 2, true); q.holes.push(l); cat.tambah(w, new ExtrudeGeometry(q, { depth: y1 - y0, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2).translate(ix, y0, iz), { kasar: 0.4, ...o }) }
  ring(W.tua, 1.1, 1.42, 0, 0.1); ring(W.putih, 1.05, 1.5, 0.1, 1); ring(W.biru, 1.5, 1.52, 0.42, 0.52, { nyala: 0.4 }); ring(W.kayu, 0.95, 1.6, 1, 1.06, { kelas: KELAS.kayu })
  cat.batang(W.putih, [ix, 0, iz], [ix, 2.9, iz], 0.09, 16).batang(W.biru, [ix, 0, iz], [ix, 0.12, iz], 0.2, 16)
  cat.kotak(W.kuning, ix - 0.45, ix + 0.45, 2.5, 3.4, iz - 0.12, iz + 0.12, { r: 0.05, nyala: 1 })
  const tInfo = rambu.teks('i', 112, 112, 0.86)
  for (const a of [1, -1] as const) rambu.tegakZ(tInfo, ix, 2.95, iz + a * 0.125, 0.74, 0.74, a, W.kuning)
  for (const x of [ix - 0.55, ix + 0.35]) cat.kotak(W.karet, x, x + 0.45, 1.16, 1.46, iz + 1.12, iz + 1.16)

  // Papan jaga petugas (zona 3): tinggi batang = loket yang buka tiap 30 menit pada rekaman ini
  cat.kotak(W.putih, -35.2, -31.7, 0.9, 2.75, -13.5, -13.38, { r: 0.03 }).kotak(W.biru, -35.24, -31.66, 2.75, 2.85, -13.54, -13.34, { r: 0.02, kasar: 0.4 })
  for (const x of [-34.9, -32]) cat.kotak(W.putih, x - 0.04, x + 0.04, 0, 0.9, -13.48, -13.4)
  let jaga: ArrayLike<number> = []
  const tJaga = rambu.pesan(640, 336, (c, w, h) => {
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h)
    const m = Math.max(1, jaga.length), l = (w - 48) / m, s = (h - 56) / 8
    for (let k = 0; k < jaga.length; k++) for (let q = 0; q < 8; q++) { c.fillStyle = q < jaga[k]! ? '#6EC6F0' : '#EAF5FB'; c.fillRect(24 + k * l + 2, h - 28 - (q + 1) * s + 2, l - 4, s - 4) }
  })
  rambu.tegakZ(tJaga, -33.45, 1.82, -13.37, 3.3, 1.7, 1, W.putih)

  // Papan jadwal: jam terbang dari asumsi mesin
  const j = denah.benda('papan-jadwal')
  for (const z of [j.z0 + 0.5, j.z1 - 0.5]) cat.kotak(W.putih, j.x0 + 0.04, j.x1 - 0.06, 0, 0.8, z - 0.05, z + 0.05)
  const baris = BAWAAN.terbang.map((m, i) => [jam(m * 60), `Gate ${(i % 2) + 1}`] as const)
  cat.kotak(W.tua, j.x0, j.x1 - 0.02, 0.75, j.h, j.z0, j.z1, { r: 0.03 })
  const tJadwal = rambu.pesan(900, 272, (c, w, h) => {
    c.fillStyle = '#2B5D8A'; c.fillRect(0, 0, w, h)
    c.font = '800 44px "Overpass Variable", Overpass, system-ui, sans-serif'; c.textBaseline = 'middle'
    baris.forEach(([a, g], i) => { const x = 28 + (i >> 2) * (w / 2), y = 36 + (i % 4) * 67; if (i % 2) { c.fillStyle = '#1B4F70'; c.fillRect(x - 14, y - 33, w / 2 - 28, 66) } c.fillStyle = '#FFCB52'; c.fillText(a, x, y + 3); c.fillStyle = '#FFFFFF'; c.fillText(g, x + 170, y + 3) })
  })
  rambu.tegakX(tJadwal, j.x1 - 0.01, (0.75 + j.h) / 2, tengahZ(j), j.z1 - j.z0 - 0.16, j.h - 0.75 - 0.14, 1, W.putih)

  // Gate: meja, layar, dan rambu di atas pintu
  denah.garbarata.forEach((g, i) => {
    const m = denah.benda(`meja-gate${i + 1}`), z = g[0]![1], tg = rambu.teks(`Gate ${i + 1}`, 320, 96)
    cat.kotak(W.tua, m.x0 + 0.08, m.x1 - 0.08, 0, 0.1, m.z0 + 0.06, m.z1 - 0.06).kotak(W.biru, m.x0, m.x1, 0.1, m.h - 0.06, m.z0, m.z1, { r: 0.05, kasar: 0.4 }).kotak(W.putih, m.x0 - 0.05, m.x1 + 0.05, m.h - 0.06, m.h, m.z0 - 0.05, m.z1 + 0.05, { r: 0.025 })
    cat.kotak(W.putih, m.x0 - 0.012, m.x1 + 0.012, 0.5, 0.58, m.z0 - 0.012, m.z1 + 0.012, { r: 0.005, nyala: 0.4 })
    for (const q of [-0.45, 0.45]) cat.kotak(W.karet, m.x0 + 0.42, m.x0 + 0.47, m.h + 0.1, m.h + 0.42, tengahZ(m) + q - 0.27, tengahZ(m) + q + 0.27).kotak(W.tua, m.x0 + 0.47, m.x0 + 0.52, m.h, m.h + 0.3, tengahZ(m) + q - 0.035, tengahZ(m) + q + 0.035).kotak(W.tua, m.x0 + 0.38, m.x0 + 0.6, m.h, m.h + 0.025, tengahZ(m) + q - 0.14, tengahZ(m) + q + 0.14)
    const X = TAPAK.x
    cat.kotak(W.kuning, X + 0.08, X + 0.32, 2.93, 3.5, z - 1.2, z + 1.2, { r: 0.03, nyala: 1 })
    for (const a of [1, -1] as const) rambu.tegakX(tg, X + 0.2 + a * 0.125, 3.215, z, 1.6, 0.48, a, W.kuning)
  })
  // Meja bantuan untuk yang ketinggalan pesawat; mereka berkumpul di depannya
  const h = denah.benda('meja-bantuan'), hz = tengahZ(h), tBantuan = rambu.teks('Bantuan', 256, 80)
  cat.kotak(W.tua, h.x0 + 0.08, h.x1 - 0.08, 0, 0.1, h.z0 + 0.06, h.z1 - 0.06).kotak(W.putih, h.x0, h.x1, 0.1, h.h - 0.06, h.z0, h.z1, { r: 0.05, kasar: 0.4 }).kotak(W.biru, h.x0 - 0.012, h.x0 + 0.04, 0.32, 0.82, h.z0 + 0.12, h.z1 - 0.12, { r: 0.01, kasar: 0.4 }).kotak(W.kayu, h.x0 - 0.05, h.x1 + 0.05, h.h - 0.06, h.h, h.z0 - 0.05, h.z1 + 0.05, { r: 0.02 })
  for (const z of [h.z0 + 0.1, h.z1 - 0.1]) cat.batang(W.putih, [h.x1 - 0.1, h.h, z], [h.x1 - 0.1, 2.3, z], 0.035, 8)
  cat.kotak(W.kuning, h.x1 - 0.17, h.x1 - 0.03, 2.2, 2.75, h.z0, h.z1, { r: 0.03, nyala: 1 }).kotak(W.karet, h.x0 + 0.42, h.x0 + 0.47, h.h + 0.1, h.h + 0.42, hz - 0.27, hz + 0.27).kotak(W.tua, h.x0 + 0.47, h.x0 + 0.52, h.h, h.h + 0.3, hz - 0.035, hz + 0.035).kotak(W.tua, h.x0 + 0.38, h.x0 + 0.6, h.h, h.h + 0.025, hz - 0.14, hz + 0.14)
  rambu.tegakX(tBantuan, h.x1 - 0.175, 2.475, hz, 1.5, 0.46, -1, W.kuning); rambu.tegakX(tBantuan, h.x1 - 0.025, 2.475, hz, 1.5, 0.46, 1, W.kuning)
  return { cat, kaca, karet, rambu, lampu, semak, aturJaga(v: ArrayLike<number>) { jaga = v } }
}

/** Sama dengan naskah.pos.checkin.nama (dijaga uji). Tidak diimpor: keadaan.ts membawa React dan seluruh naskah ke dalam Worker geometri. */
export const NAMA_CHECKIN = 'Check-in'

const geometriIsi = rakit('lantai2.isi', () => { const { cat, kaca, karet } = isi(), alas = pelat(cat); return { alas, cat: cat.jadi(), kaca: kaca.jadi(false), karet: karet.jadi(false) } })

const NYALA = linear(W.kuning), PADAM = linear(W.abu), LAMPU = linear(W.biru)

export const buatLantai2: PembuatBagian = (alat) => {
  const { bahan, aset, hamparan } = alat, luar = pinjamBahanLuar(alat)
  const akar = new Group(), pudar = new PudarInstans(akar), geo = geometriIsi(), i = isi(BentukBisu), dinding = bahan.ambil('dinding')
  akar.name = 'lantai2'
  const pasang = (nama: string, g: BufferGeometry, m: Material, urut = 0) => { const o = new Mesh(g, m); o.name = nama; o.renderOrder = urut; return pudar.tambah(o) }
  // Lantai digambar terakhir, supaya piksel yang tertutup orang dan perabot tidak dihitung
  pasang('lantai2-alas', geo.alas, bahan.ambil('lantai'), 2); const perabot = pasang('lantai2-isi', geo.cat, dinding)
  pasang('lantai2-ban', geo.karet, bahan.ambil('karet')); pasang('lantai2-kaca', geo.kaca, bahan.ambil('kaca'), 3)
  const { mesh: rambu, segar, buang: buangRambu } = i.rambu.jadi(() => hamparan.dispatchEvent(new Event('gambar')))
  pudar.tambah(rambu)

  const model = (nama: string, g: BufferGeometry, m: Material, tempat: readonly Tempat[]) => new ModelLod(pudar.tambah(kawanan(nama, g, m, tempat)), g).muat(aset, nama)
  const banyak = [
    model('loket', loketPengganti(), dinding, denah.loket.map((l) => ({ x: tengahX(l), z: tengahZ(l), arah: KE_DEPAN }))),
    model('timbangan', banPengganti(), dinding, denah.loket.map((_, k) => denah.benda(`ban-loket${k + 1}`)).map((b) => ({ x: tengahX(b), z: tengahZ(b), arah: KE_DEPAN }))),
    model('kursi-tunggu', bangkuPengganti(), dinding, letakBangku()),
    model('semak', buatSemak(), luar.daun, i.semak),
  ]

  const cermin = cerminkan(akar, [perabot, ...akar.children.filter((x): x is Mesh => x instanceof Mesh && (x.name === 'loket' || x.name === 'kursi-tunggu'))])
  let mutu = alat.mutu
  const posisi = rambu.geometry.getAttribute('position') as BufferAttribute, warna = rambu.geometry.getAttribute('color') as BufferAttribute, asal = posisi.array.slice()
  let nyala = -1
  const aturLampu = (bit: number) => {
    if (bit === nyala) return
    nyala = bit
    for (let k = 0; k < i.lampu.length; k++) {
      const buka = (bit >> k) & 1, l = i.lampu[k]!
      for (let q = 0; q < l.titik.length; q++) { const c = !buka ? PADAM : q === 2 ? LAMPU : NYALA; for (let e = 0; e < 4; e++) warna.setXYZ(l.titik[q]! + e, c.r, c.g, c.b) }
      // papan Tutup dilipat menjadi satu titik saat loket buka
      for (let q = 0; q < 2; q++) for (let e = 0; e < 4; e++) { const s = (l.papan[q]! + (buka ? 0 : e)) * 3; posisi.setXYZ(l.papan[q]! + e, asal[s]!, asal[s + 1]!, asal[s + 2]!) }
    }
    posisi.needsUpdate = warna.needsUpdate = true
    akar.userData.loketMenyala = bit
  }
  aturLampu(0)

  return {
    akar,
    rekaman(r: Rekaman) { i.aturJaga(r.loketBuka); segar() },
    perbarui(b: Bingkai) {
      pudar.atur(b.lihatL2)
      for (let k = 0; k < banyak.length; k++) banyak[k]!.atur(b.lod)
      cermin.atur(b, mutu)
      if (b.rekaman) aturLampu(loketMenyala(b.rekaman, b.t))
    },
    mutu(m) { mutu = m; aturRinci(bahan, m) },
    buang() { for (const m of banyak) m.buang(); cermin.buang(); pudar.buang(); buangRambu(); luar.lepas() },
  }
}
