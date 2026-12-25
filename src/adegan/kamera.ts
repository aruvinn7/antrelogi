import { MathUtils, type OrthographicCamera } from 'three'
import { Y_LANTAI2 } from './denah'
import { AZIMUT, BIDIKAN, bidikanUntuk, ELEVASI, type Bidikan } from './sudut'
import type { Pos, Tampilan } from './tipe'

export { AZIMUT, BIDIKAN, ELEVASI, type Bidikan } from './sudut'
const ELEVASI_MIN = 15, ELEVASI_MAKS = 85, TINGGI_MAKS = 140, PPM_MAKS = 150, JARAK = 220
/** Lama pegas (detik) menurut jenis gerak: seretan menempel di jari, lepasnya meluncur. */
const HALUS = { seret: 0.07, zoom: 0.2, luncur: 0.42, pos: 0.5, lantai: 0.55, buka: 0.9 }
export const LEBAR_DESKTOP = 1024
const KARTU = 340 + 32, TUTUP_ATAS = 124
/** HP yang dimiringkan: kartunya juga di kiri (varian `kiri` di index.css), selebar 47% layar. */
const KARTU_MIRING = 0.47

/** Tingkat LOD dengan histeresis (desain-3d.md 3.4). */
export function pilihLod(ppm: number, kini: 0 | 1 | 2): 0 | 1 | 2 {
  if (ppm >= 55) return 0
  if (ppm < 19) return 2
  if (kini === 0) return ppm < 48 ? 1 : 0
  if (kini === 2) return ppm >= 22 ? 1 : 2
  return 1
}

export const easeInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2)

/** Urutan: pusat x, y, z, azimut, elevasi, tinggi pandangan. */
const X = 0, Y = 1, Z = 2, AZ = 3, EL = 4, T = 5
const AMBANG = [0.004, 0.004, 0.004, 0.01, 0.01, 0.004]

/** Kamera ortografik dengan pegas teredam kritis. Tidak menyentuh DOM, jadi bisa diuji di Node. */
export class KameraAdegan {
  readonly kini = new Float64Array([BIDIKAN.ringkasan.x, Y_LANTAI2 / 2, BIDIKAN.ringkasan.z, AZIMUT, ELEVASI, BIDIKAN.ringkasan.tinggi])
  readonly tujuan = Float64Array.from(this.kini)
  private readonly laju = new Float64Array(6)
  private halus = HALUS.pos
  lebar = 1; tinggi = 1
  private dasar = BIDIKAN.ringkasan.tinggi
  bergerak = false

  /** Ukuran kanvas dalam piksel CSS. */
  aturLayar(lebar: number, tinggi: number) {
    const lama = this.lebarMin(this.dasarBidikan)
    this.lebar = Math.max(1, lebar); this.tinggi = Math.max(1, tinggi)
    const baru = this.lebarMin(this.dasarBidikan), kali = baru / lama
    this.dasar = baru
    this.kini[T]! *= kali; this.tujuan[T]! *= kali
  }
  private dasarBidikan: Bidikan = BIDIKAN.ringkasan
  /** Lebar kanvas yang tidak tertutup kartu. */
  get geser() { return this.lebar >= LEBAR_DESKTOP ? KARTU / 2 : this.miring ? (this.lebar * KARTU_MIRING) / 2 : 0 }
  /** Kanvas HP tegak hanya pita di atas lembar, jadi lebarnya di bawah 560. */
  private get miring() { return this.lebar >= 560 && this.lebar < LEBAR_DESKTOP && this.tinggi <= 500 }
  /** Di layar sempit navbar dan pemilih lantai menutup 124 px teratas: pusat pandangan diturunkan setengahnya. */
  get turun() { return this.lebar >= LEBAR_DESKTOP || this.miring ? 0 : TUTUP_ATAS / 2 }
  private lebarMin(b: Bidikan) { return Math.max(b.tinggi, (b.lebar * this.tinggi) / (this.lebar - this.geser * 2)) }

  bidik(pos: Pos, tampilan: Tampilan, langsung: boolean, gantiLantai = false) {
    const b = bidikanUntuk(pos, tampilan), az = b.azimut ?? AZIMUT
    // Tampilan satu lantai membidik lantai itu; selain itu menurut posnya
    const lantai = tampilan === 'lantai1' ? 1 : tampilan === 'lantai2' ? 2 : b.lantai
    const y = lantai === 1 ? 0 : lantai === 2 ? Y_LANTAI2 : Y_LANTAI2 / 2
    this.arahkan(b, y, langsung, gantiLantai)
    // Sudut bebas berputar penuh; kembali lewat arah terdekat
    this.kini[AZ]! -= 360 * Math.round((this.kini[AZ]! - az) / 360)
    this.tujuan[AZ] = az; this.tujuan[EL] = b.elevasi ?? ELEVASI
    if (langsung) this.lompat()
  }
  arahkan(b: Bidikan, y: number, langsung: boolean, gantiLantai = false) {
    this.dasarBidikan = b
    this.dasar = this.lebarMin(b)
    this.halus = gantiLantai ? HALUS.lantai : HALUS.pos
    this.tujuan[X] = b.x; this.tujuan[Y] = y; this.tujuan[Z] = b.z; this.tujuan[T] = this.dasar
    if (langsung) this.lompat(); else this.bergerak = true
  }
  /** Pembukaan: mulai sedikit lebih jauh dan dari samping, lalu meluncur ke bidikan. */
  buka() {
    this.kini[T]! *= 1.22; this.kini[AZ]! += 14; this.kini[EL]! += 5
    this.laju.fill(0); this.halus = HALUS.buka; this.bergerak = true
  }
  /** Mengikuti benda bergerak tanpa mengubah zoom dan sudut. */
  ikuti(x: number, y: number, z: number, langsung: boolean) {
    this.tujuan[X] = x; this.tujuan[Y] = y; this.tujuan[Z] = z
    if (langsung) this.lompat(); else this.bergerak = true
  }
  lompat() { this.kini.set(this.tujuan); this.laju.fill(0); this.bergerak = true }
  /** Sentuhan pengunjung menghentikan gerak seketika. */
  berhenti() { this.tujuan.set(this.kini); this.laju.fill(0) }

  putar(dAzimut: number, dElevasi: number) {
    this.tujuan[AZ]! += dAzimut
    this.tujuan[EL] = MathUtils.clamp(this.tujuan[EL]! + dElevasi, ELEVASI_MIN, ELEVASI_MAKS)
    this.bergerak = true
  }
  /** kali > 1 = mendekat. px, py = titik layar (CSS) yang tetap di tempatnya; bawaan: tengah pandangan. */
  perbesar(kali: number, rasio: number, px?: number, py?: number) {
    const lama = this.tujuan[T]!, baru = MathUtils.clamp(lama / kali, (this.tinggi * rasio) / PPM_MAKS, TINGGI_MAKS)
    this.tujuan[T] = baru
    if (px !== undefined && py !== undefined) {
      const m = (lama - baru) / this.tinggi
      this.geserMeter((px - this.lebar / 2 - this.geser) * m, (py - this.tinggi / 2 - this.turun) * m)
    }
    this.bergerak = true
  }
  /** Geser menurut piksel CSS; benda mengikuti jari. */
  geserLayar(dx: number, dy: number) {
    const m = this.tujuan[T]! / this.tinggi
    this.geserMeter(-dx * m, -dy * m)
  }
  /** Memindahkan titik bidik menurut arah layar, dalam meter layar. */
  private geserMeter(kanan: number, turun: number) {
    const az = this.tujuan[AZ]! * MathUtils.DEG2RAD, maju = turun / Math.sin(this.tujuan[EL]! * MathUtils.DEG2RAD)
    // Arah kanan layar = (sin az, −cos az); arah mendekat ke kamera = (cos az, sin az)
    this.tujuan[X] = MathUtils.clamp(this.tujuan[X]! + kanan * Math.sin(az) + maju * Math.cos(az), -56, 96)
    this.tujuan[Z] = MathUtils.clamp(this.tujuan[Z]! - kanan * Math.cos(az) + maju * Math.sin(az), -60, 60)
    this.bergerak = true
  }
  /** Dipanggil sebelum gerak pengunjung supaya pegasnya sesuai. */
  gaya(jenis: 'seret' | 'zoom' | 'luncur') { this.halus = HALUS[jenis] }

  langkah(dt: number): boolean {
    if (!this.bergerak) return false
    let diam = true
    const w = 2 / this.halus, a = w * dt, redam = 1 / (1 + a + 0.48 * a * a + 0.235 * a * a * a)
    for (let i = 0; i < 6; i++) {
      const beda = this.kini[i]! - this.tujuan[i]!, v = this.laju[i]!, s = (v + w * beda) * dt
      this.laju[i] = (v - w * s) * redam
      this.kini[i] = this.tujuan[i]! + (beda + s) * redam
      if (Math.abs(this.kini[i]! - this.tujuan[i]!) > AMBANG[i]! || Math.abs(this.laju[i]!) > AMBANG[i]! * 10) diam = false
    }
    if (diam) { this.kini.set(this.tujuan); this.laju.fill(0); this.bergerak = false }
    return true
  }

  /** Piksel perangkat per meter pada zoom tujuan. */
  ppm(rasio: number) { return (this.tinggi * rasio) / this.tujuan[T]! }

  terapkan(k: OrthographicCamera) {
    const t = this.kini[T]! / 2, l = (t * this.lebar) / this.tinggi, az = this.kini[AZ]! * MathUtils.DEG2RAD, el = this.kini[EL]! * MathUtils.DEG2RAD
    k.left = -l; k.right = l; k.top = t; k.bottom = -t; k.near = 1; k.far = 700; k.zoom = 1
    const x = this.kini[X]!, y = this.kini[Y]!, z = this.kini[Z]!, d = Math.cos(el) * JARAK
    k.position.set(x + d * Math.cos(az), y + JARAK * Math.sin(el), z + d * Math.sin(az))
    k.up.set(0, 1, 0)
    k.lookAt(x, y, z)
    if (this.geser || this.turun) k.setViewOffset(this.lebar, this.tinggi, -this.geser, -this.turun, this.lebar, this.tinggi)
    else if (k.view) k.clearViewOffset()
    k.updateProjectionMatrix()
    k.updateMatrixWorld()
  }
}
