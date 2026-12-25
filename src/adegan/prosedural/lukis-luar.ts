import { acak, type Acak } from '../../mesin/acak'
import { ARAH_SURYA } from '../cahaya'
import { denah } from '../denah'
import { mulus, simplex } from './kebisingan'
import { lukisGugus, type Tingkat } from './lukis-daun'
import { LAJUR_MAKRO, LAMPU_JALAN, LAMPU_SOROT } from './rencana-jalan'
import { lukisSerakan, POHON, semak } from './taman'
import { ALAS, DEPAN, jarakBangunan, jarakKotak, PELATARAN, PUTARAN, SEED } from './terrain'

/*
 * Tekstur luar ruang, dilukis sekali saat memuat, di Worker (pekerja-tekstur.ts) supaya halaman tidak tertahan:
 * - RINCI: ubin 4 x 4 m berisi butir halus, satu bahan per saluran. Matahari tidak pernah bergerak, jadi relief digambar langsung sebagai
 *   terang-gelap; tidak perlu peta normal.
 * - DAUN: ubin helai berserakan: R terang-gelap (kulit kayu, semak pangkas), G nomor acak per helai (daun gugur di tanah).
 * - GUGUS: atlas gugusan daun untuk kartu tanaman (lukis-daun.ts).
 * - SERAKAN: topeng daun gugur, bunga, dan kelopak di tanah (taman.ts).
 * - MAKRO: seluruh tapak dalam satu gambar (tambalan, jejak ban, noda, rumput), ditambah satu lajur untuk muka jalan layang.
 */
export const UBIN_RINCI = 4

// ---------- ubin rinci ----------
type Bidang = Float32Array
/** Derau nilai berulang mulus, k sel per sisi. */
function derau(n: number, k: number, r: Acak): Bidang {
  const kisi = Float32Array.from({ length: k * k }, () => r()), d = new Float32Array(n * n), h = (t: number) => t * t * (3 - 2 * t)
  for (let y = 0; y < n; y++) {
    const v = (y / n) * k, j = Math.floor(v), f = h(v - j), a = j * k, b = ((j + 1) % k) * k
    for (let x = 0; x < n; x++) { const u = (x / n) * k, i = Math.floor(u), g = h(u - i), e = (i + 1) % k; d[y * n + x] = (kisi[a + i]! * (1 - g) + kisi[a + e]! * g) * (1 - f) + (kisi[b + i]! * (1 - g) + kisi[b + e]! * g) * f }
  }
  return d
}
const tumpuk = (n: number, r: Acak, ...isi: (readonly [sel: number, kuat: number])[]): Bidang => {
  const d = new Float32Array(n * n)
  for (const [k, w] of isi) { const a = derau(n, k, r); for (let i = 0; i < d.length; i++) d[i]! += (a[i]! - 0.5) * w }
  return d
}
/** Bulatan berkubah; dipakai untuk kerikil (naik) dan pori (turun). */
function bulatan(d: Bidang, n: number, r: Acak, banyak: number, r0: number, r1: number, t0: number, t1: number, ganti: boolean) {
  for (let q = 0; q < banyak; q++) {
    const cx = r() * n, cy = r() * n, jj = r0 + r() * (r1 - r0), t = t0 + r() * (t1 - t0), a = Math.ceil(jj)
    for (let y = -a; y <= a; y++) for (let x = -a; x <= a; x++) {
      const l = (x * x + y * y) / (jj * jj); if (l > 1) continue
      const i = (((cy + y) | 0) & (n - 1)) * n + (((cx + x) | 0) & (n - 1)), v = t * Math.sqrt(1 - l); d[i] = ganti ? Math.max(d[i]!, v) : d[i]! + v
    }
  }
}
/** Helai pipih: rumput (panjang) atau daun (lebar). */
function helai(d: Bidang, n: number, r: Acak, banyak: number, p0: number, p1: number, lebar: number, naik: number, nomor?: Bidang) {
  for (let q = 0; q < banyak; q++) {
    const x = r() * n, y = r() * n, a = r() * 6.283, L = p0 + r() * (p1 - p0), c = Math.cos(a), s = Math.sin(a), t = (q / banyak) * naik + r() * 0.5, w = Math.ceil(lebar), no = (q * 0.61803) % 1
    for (let u = 0; u < L; u += 0.7) {
      const lw = lebar * Math.sin(Math.PI * Math.min(1, 0.12 + (u / L) * 0.88))
      for (let v = -w; v <= w; v += 0.7) { if (Math.abs(v) > lw) continue; const i = ((y + s * u + c * v) & (n - 1)) * n + ((x + c * u - s * v) & (n - 1)); d[i] = t + 0.35 * (u / L) - 0.12 * Math.abs(v) / lebar; if (nomor) nomor[i] = no }
    }
  }
}
/** Tinggi menjadi terang: sisi yang menghadap matahari (-x, +z) terang, sisi sebaliknya gelap. Rata-rata 0,5. */
function sinari(h: Bidang, n: number, tinggi: number, relief: number): Uint8Array {
  const keluar = new Uint8Array(n * n), t = new Float32Array(n * n), m = n - 1
  let jumlah = 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, v = h[i]! * tinggi + relief * (h[i]! - h[((y + 2) & m) * n + ((x - 1) & m)]!); t[i] = v; jumlah += v }
  jumlah /= n * n
  for (let i = 0; i < t.length; i++) keluar[i] = Math.max(0, Math.min(255, Math.round(127.5 + 255 * (t[i]! - jumlah))))
  return keluar
}
/** R aspal, G beton, B rumput, A ubin trotoar 40 x 20 cm. n harus pangkat dua. */
export function dataRinci(n: number, seed = SEED): Uint8Array<ArrayBuffer> {
  const r = acak(seed + 70), s = n / 1024, k = (v: number) => Math.max(2, Math.round(v * s)), luas = s * s
  const aspal = tumpuk(n, r, [9, 0.35], [31, 0.28], [k(256), 0.25]); bulatan(aspal, n, r, 26000 * luas, 1.4 * s + 0.4, 3.9 * s + 0.3, 0.15, 0.75, true)
  const beton = tumpuk(n, r, [5, 0.3], [17, 0.3], [61, 0.25], [k(340), 0.3]); bulatan(beton, n, r, 1500 * luas, 1.2 * s + 0.4, 3.4 * s + 0.4, -0.5, -0.15, false)
  const rumput = tumpuk(n, r, [7, 0.4], [23, 0.4]); helai(rumput, n, r, 15000 * luas, 16 * s, 40 * s, 2.1 * s + 0.4, 0.45)
  const ubin = tumpuk(n, r, [11, 0.12], [k(300), 0.16]), kol = 10, bar = 20, nada = Float32Array.from({ length: kol * bar * 2 }, () => r())
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const b = (y / n) * bar, j = Math.floor(b), a = (x / n) * kol + (j & 1) * 0.5, i = Math.floor(a) % kol, fx = Math.min(a % 1, 1 - (a % 1)) * 40, fy = Math.min(b % 1, 1 - (b % 1)) * 20
    ubin[y * n + x]! += (nada[j * kol + i]! - 0.5) * 0.34 - 0.55 * (1 - mulus(0.35, 1.1, Math.min(fx, fy)))
  }
  const c = [sinari(aspal, n, 0.34, 0.4), sinari(beton, n, 0.42, 0.45), sinari(rumput, n, 0.5, 0.32), sinari(ubin, n, 0.6, 0.35)], d = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) for (let q = 0; q < 4; q++) d[i * 4 + q] = c[q]![i]!
  return d
}
export function dataDaun(n: number, seed = SEED): Uint8Array<ArrayBuffer> {
  const r = acak(seed + 90), d = tumpuk(n, r, [6, 0.7], [15, 0.4]), no = new Float32Array(n * n)
  helai(d, n, r, 2600 * (n / 512) ** 2, 13 * n / 512, 25 * n / 512, 4.6 * n / 512, 0.8, no)
  const t = sinari(d, n, 0.42, 0.26), h = new Uint8Array(n * n * 2)
  for (let i = 0; i < n * n; i++) { h[i * 2] = t[i]!; h[i * 2 + 1] = Math.round(no[i]! * 255) }
  return h
}
// ---------- makro ----------
const LX = ALAS.x1 - ALAS.x0, LZ = ALAS.z1 - ALAS.z0
const layang = denah.benda('jalan-layang'), TERMINAL = denah.benda('terminal')
/** Tata letak gambar makro dalam meter: tapak di atas, muka jalan layang direbahkan di lajur bawah. */
export const MAKRO = { lebar: LX, tinggi: LZ + 12, lajur: LZ + 0.5 } as const
type C = CanvasRenderingContext2D // OffscreenCanvas memakai perintah gambar yang sama
const antara = (r: Acak, a: number, b: number) => a + r() * (b - a)
const GELAP = '52,64,76', TERANG = '255,255,255'

/** Noda bertepi lembut. */
function noda(c: C, x: number, z: number, rx: number, rz: number, rgb: string, alfa: number) {
  c.save(); c.translate(x, z); c.scale(rx, rz)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${alfa.toFixed(3)})`); g.addColorStop(0.55, `rgba(${rgb},${(alfa * 0.55).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`)
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore()
}
/** Garis bergoyang: retak yang ditambal, sambungan aspal. */
function retak(c: C, r: Acak, x: number, z: number, arah: number, panjang: number, lebar: number, warna: string) {
  c.beginPath(); c.moveTo(x, z)
  for (let u = 0, a = arah; u < panjang; u += 0.35) { a = arah + (r() - 0.5) * 1.5; x += Math.cos(a) * 0.35; z += Math.sin(a) * 0.35; c.lineTo(x, z) }
  c.lineWidth = lebar; c.strokeStyle = warna; c.stroke()
}
/** Jejak ban putus-putus yang pekatnya berubah; dua roda berjarak `lebar`. */
function ban(c: C, r: Acak, titik: readonly (readonly [number, number])[], lebar: number, alfa: number, tebal = 0.2) {
  c.lineCap = 'butt'; c.lineWidth = tebal
  for (const s of [-lebar / 2, lebar / 2]) for (let i = 1; i < titik.length; i++) {
    const [ax, az] = titik[i - 1]!, [bx, bz] = titik[i]!, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L
    for (let u = 0; u < L;) { const p = Math.min(L, u + antara(r, 1, 5)); if (r() < 0.8) { c.beginPath(); c.moveTo(ax + ux * u - uz * s, az + uz * u + ux * s); c.lineTo(ax + ux * p - uz * s, az + uz * p + ux * s); c.strokeStyle = `rgba(${GELAP},${(alfa * antara(r, 0.4, 1)).toFixed(3)})`; c.stroke() } u = p }
  }
}
const lengkung = (a: readonly [number, number], k: readonly [number, number], b: readonly [number, number]) => Array.from({ length: 15 }, (_, i) => { const t = i / 14, u = 1 - t; return [u * u * a[0] + 2 * u * t * k[0] + t * t * b[0], u * u * a[1] + 2 * u * t * k[1] + t * t * b[1]] as const })

/** Rumput, tanah, dan kerikil: warna per piksel kasar lalu diperhalus; tepi alaminya dipertajam shader dengan butir rumput. */
function kebun(c: C, r: Acak) {
  const k = 3, w = Math.round(LX * k), h = Math.round(LZ * k), g = kanvasBaru(w, h)
  const q = konteks(g), d = q.createImageData(w, h), a = simplex(SEED + 21), b = simplex(SEED + 22), e = simplex(SEED + 23)
  const RUMPUT = [186, 214, 164], SEGAR = [158, 198, 142], KERING = [212, 220, 176], TANAH = [228, 221, 209], KERIKIL = [225, 230, 231]
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = ALAS.x0 + (i + 0.5) / k, z = ALAS.z0 + (j + 0.5) / k, jb = jarakBangunan(x, z), n1 = a(x / 17, z / 17), n2 = b(x / 5.5, z / 5.5), n3 = e(x / 1.7, z / 1.7), o = (j * w + i) * 4
    const segar = mulus(-0.15, 0.8, n1 + n2 * 0.4), kering = mulus(0.35, 0.95, n2 * 0.7 - n1 * 0.4 + n3 * 0.25) * 0.8
    // tanah tampak di tepi perkerasan dan di beberapa petak gundul
    const tanah = Math.max(1 - mulus(0.12, 0.75 + n2 * 0.4, jb + n3 * 0.22), mulus(0.62, 0.85, n2 * 0.55 + n3 * 0.45 + n1 * 0.15) * 0.42)
    const kolong = x > layang.x0 - 0.6 && x < layang.x1 + 0.6 ? 1 : 0, keras = Math.max(kolong * mulus(-0.9, -0.5, Math.min(x - layang.x0, layang.x1 - x) + n3 * 0.5), jarakKotak(TERMINAL, x, z) < 0.6 || jarakKotak(PELATARAN.timur, x, z) <= 0 ? 1 : 0)
    for (let m = 0; m < 3; m++) { let v = RUMPUT[m]! + (SEGAR[m]! - RUMPUT[m]!) * segar; v += (KERING[m]! - v) * kering; v += (TANAH[m]! - v) * tanah; v += (KERIKIL[m]! - v) * keras; d.data[o + m] = v + n3 * 4 }
    d.data[o + 3] = 255
  }
  q.putImageData(d, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(g, ALAS.x0, ALAS.z0, LX, LZ)
  for (let i = 0; i < 26000; i++) { const s = antara(r, 0.06, 0.2), t = r(); c.fillStyle = t < 0.5 ? 'rgba(92,140,96,.2)' : t < 0.92 ? 'rgba(236,243,214,.3)' : 'rgba(150,132,104,.26)'; c.fillRect(antara(r, ALAS.x0, ALAS.x1), antara(r, ALAS.z0, ALAS.z1), s, s * antara(r, 0.6, 1.6)) }
  // piringan tanah di pangkal pohon, dan bayangan lembut di kaki semak
  for (const p of POHON) {
    noda(c, p.x, p.z, p.r * 1.5, p.r * 1.4, '104,132,96', 0.2); for (let i = 0; i < 3; i++) noda(c, p.x + antara(r, -0.2, 0.2), p.z + antara(r, -0.2, 0.2), antara(r, 0.45, 0.8), antara(r, 0.45, 0.8), '166,140,110', 0.6)
  }
  for (const s of semak()) { noda(c, s.x + s.r * 0.35, s.z - s.r * 0.4, s.r * 1.5, s.r * 1.4, '62,92,70', 0.5); noda(c, s.x, s.z, s.r * 0.9, s.r * 0.9, '92,84,66', 0.4) }
}

interface Lajur { sumbu: 'x' | 'z'; di: number }
/** Satu badan jalan: dasar, tambalan, sambungan, retak, lintasan roda, dan tetesan oli. */
function aspal(c: C, r: Acak, x0: number, x1: number, z0: number, z1: number, lajur: readonly Lajur[], sumbu: 'x' | 'z', dasar = '#D3DCE1') {
  const lx = x1 - x0, lz = z1 - z0, luas = lx * lz
  c.save(); c.beginPath(); c.rect(x0, z0, lx, lz); c.clip()
  c.fillStyle = dasar; c.fillRect(x0, z0, lx, lz)
  // lintasan roda digosok licin: sedikit lebih gelap, tepinya lembut
  for (const l of lajur) {
    const jalur = (geser: number, lebar: number, rgb: string, alfa: number) => { const q = l.di + geser, g = l.sumbu === 'z' ? c.createLinearGradient(q - lebar, 0, q + lebar, 0) : c.createLinearGradient(0, q - lebar, 0, q + lebar); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.5, `rgba(${rgb},${alfa})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; if (l.sumbu === 'z') c.fillRect(q - lebar, z0, lebar * 2, lz); else c.fillRect(x0, q - lebar, lx, lebar * 2) }
    jalur(-0.78, 0.5, GELAP, 0.13); jalur(0.78, 0.5, GELAP, 0.13); jalur(0, 0.38, GELAP, 0.06)
  }
  for (let i = 0; i < luas / 9; i++) { const g = r() < 0.55; noda(c, antara(r, x0, x1), antara(r, z0, z1), antara(r, 0.5, 3), antara(r, 0.5, 3), g ? GELAP : TERANG, antara(r, 0.02, g ? 0.05 : 0.15)) }
  // tambalan persegi dengan tepi bitumen
  for (let i = 0; i < luas / 190; i++) {
    const a = antara(r, 1, 2.3), b = antara(r, 1.6, 6), w = sumbu === 'z' ? a : b, d = sumbu === 'z' ? b : a, x = antara(r, x0 + 0.4, x1 - w - 0.4), z = antara(r, z0 + 0.4, z1 - d - 0.4), gelap = r() < 0.68
    if (w > lx - 1 || d > lz - 1) continue
    c.fillStyle = gelap ? `rgba(${GELAP},${antara(r, 0.04, 0.09).toFixed(3)})` : `rgba(255,255,255,${antara(r, 0.12, 0.24).toFixed(3)})`; c.fillRect(x, z, w, d)
    c.strokeStyle = `rgba(${GELAP},.15)`; c.lineWidth = 0.06; c.strokeRect(x, z, w, d)
  }
  // sambungan melintang tiap hamparan dan sambungan memanjang di batas lajur
  c.fillStyle = `rgba(${GELAP},.2)`
  if (sumbu === 'z') for (let z = z0 + antara(r, 4, 9); z < z1; z += antara(r, 11, 19)) c.fillRect(x0, z, lx, 0.07); else for (let x = x0 + antara(r, 4, 9); x < x1; x += antara(r, 11, 19)) c.fillRect(x, z0, 0.07, lz)
  for (let i = 0; i < luas / 170; i++) retak(c, r, antara(r, x0, x1), antara(r, z0, z1), r() * 6.283, antara(r, 1, 5), antara(r, 0.045, 0.09), `rgba(${GELAP},${antara(r, 0.1, 0.2).toFixed(2)})`)
  for (const l of lajur) for (let i = 0, n = (l.sumbu === 'z' ? lz : lx) / 2.6; i < n; i++) { const u = r(), g = antara(r, -0.35, 0.35), s = antara(r, 0.07, 0.36), x = l.sumbu === 'z' ? l.di + g : x0 + u * lx, z = l.sumbu === 'z' ? z0 + u * lz : l.di + g; noda(c, x, z, l.sumbu === 'z' ? s : s * 1.7, l.sumbu === 'z' ? s * 1.7 : s, '44,52,62', antara(r, 0.12, 0.34)) }
  for (let i = 0; i < luas * 7; i++) { const s = antara(r, 0.04, 0.09); c.fillStyle = r() < 0.6 ? `rgba(${GELAP},.16)` : 'rgba(255,255,255,.34)'; c.fillRect(antara(r, x0, x1), antara(r, z0, z1), s, s) }
  // debu terang di kaki bibir jalan
  for (const s of [0, 1]) { const g = sumbu === 'z' ? c.createLinearGradient(s ? x1 : x0, 0, s ? x1 - 0.9 : x0 + 0.9, 0) : c.createLinearGradient(0, s ? z1 : z0, 0, s ? z1 - 0.9 : z0 + 0.9); g.addColorStop(0, 'rgba(236,232,222,.5)'); g.addColorStop(1, 'rgba(236,232,222,0)'); c.fillStyle = g; c.fillRect(x0, z0, lx, lz) }
  c.restore()
}
/** Tutup saluran bundar dan kisi air di tepi jalan. */
function tutup(c: C, x: number, z: number) {
  c.fillStyle = 'rgba(70,82,92,.5)'; c.beginPath(); c.arc(x, z, 0.42, 0, 6.3); c.fill(); c.fillStyle = '#A3AFB7'; c.beginPath(); c.arc(x, z, 0.34, 0, 6.3); c.fill()
  c.fillStyle = 'rgba(70,82,92,.45)'; for (let i = -2; i <= 2; i++) c.fillRect(x - 0.24, z + i * 0.11 - 0.02, 0.48, 0.04)
}
function kisi(c: C, x: number, z: number, w: number, d: number) {
  c.fillStyle = '#8E9BA4'; c.fillRect(x, z, w, d); c.fillStyle = 'rgba(46,58,68,.75)'
  if (w > d) for (let u = 0.04; u < w - 0.04; u += 0.11) c.fillRect(x + u, z + 0.05, 0.055, d - 0.1); else for (let u = 0.04; u < d - 0.04; u += 0.11) c.fillRect(x + 0.05, z + u, w - 0.1, 0.055)
}
/** Bayangan tiang tipis yang tidak ada di peta cahaya; arah sama dengan ARAH_SURYA. */
function bayangTiang(c: C, x: number, z: number, tinggi: number, dx: number, dz: number, lebar = 0.16) {
  const g = (y: number, px = x, pz = z) => [px - ARAH_SURYA.x * y, pz - ARAH_SURYA.z * y] as const, a = g(0), b = g(tinggi), e = g(tinggi, x + dx * 1.9, z + dz * 1.9)
  c.strokeStyle = `rgba(${GELAP},.2)`; c.lineWidth = lebar; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(e[0], e[1]); c.stroke(); c.lineWidth = 0.42; c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(e[0] + dx * 0.5, e[1] + dz * 0.5); c.stroke()
}

function lataran(c: C, r: Acak) {
  const A = denah.benda('apron'), P = denah.pesawat, sel = 5, lx = A.x1 - A.x0, lz = A.z1 - A.z0
  c.save(); c.beginPath(); c.rect(A.x0, A.z0, lx, lz); c.clip()
  c.fillStyle = '#F0F4F6'; c.fillRect(A.x0, A.z0, lx, lz)
  // tiap pelat dicor terpisah: rona dan arah sapunya berbeda
  for (let x = A.x0; x < A.x1; x += sel) for (let z = A.z0; z < A.z1; z += sel) {
    const t = r(); c.fillStyle = t < 0.5 ? `rgba(${GELAP},${antara(r, 0, 0.035).toFixed(3)})` : t < 0.57 ? 'rgba(226,214,190,.14)' : `rgba(255,255,255,${antara(r, 0, 0.42).toFixed(3)})`; c.fillRect(x, z, sel, sel)
    if (r() < 0.1) { const w = antara(r, 1, 2.5), d = antara(r, 1, 2.5), u = x + (r() < 0.5 ? 0 : sel - w), v = z + (r() < 0.5 ? 0 : sel - d); c.fillStyle = r() < 0.5 ? `rgba(${GELAP},.1)` : 'rgba(255,255,255,.5)'; c.fillRect(u, v, w, d); c.strokeStyle = `rgba(${GELAP},.24)`; c.lineWidth = 0.05; c.strokeRect(u, v, w, d) }
    if (r() < 0.12) retak(c, r, x + antara(r, 0.5, 4), z + antara(r, 0.5, 4), r() * 6.283, antara(r, 1, 4), 0.045, `rgba(${GELAP},.14)`)
  }
  for (let i = 0; i < 760; i++) { const g = r() < 0.6; noda(c, antara(r, A.x0, A.x1), antara(r, A.z0, A.z1), antara(r, 0.6, 5), antara(r, 0.6, 5), g ? GELAP : TERANG, antara(r, 0.01, g ? 0.03 : 0.2)) }
  // jejak roda pesawat menuju tiap gate, lalu jejak kendaraan layanan
  const tx = A.x1 - 5
  for (const z of P.z) {
    const masuk = [[P.hidung + 2, z], [tx - 6, z], ...lengkung([tx - 6, z], [tx, z], [tx, z + 6]), [tx, A.z1]] as const
    for (let i = 0; i < 5; i++) { const g = antara(r, -0.35, 0.35), t = masuk.map(([x, y]) => [x + g * 0.5, y + g] as const); ban(c, r, t.slice(0, 2), 7.4, 0.13, 0.42); ban(c, r, t, 0.55, 0.12, 0.22) }
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) noda(c, P.hidung + antara(r, 11, 16), z + s * antara(r, 4.6, 6.8), antara(r, 0.12, 0.7), antara(r, 0.12, 0.6), '58,54,50', antara(r, 0.06, 0.18)); noda(c, P.hidung + 17.4, z + s * 3.7, 2, 1.1, GELAP, 0.22) }
    noda(c, P.hidung + 4.4, z, 1.6, 0.7, GELAP, 0.2)
    for (let i = 0; i < 8; i++) { const s = r() < 0.5 ? -1 : 1, x = P.hidung + antara(r, 3, 28); ban(c, r, lengkung([A.x0 + 3, z + s * antara(r, 6, 17)], [x - 6, z + s * antara(r, 6, 15)], [x, z + s * antara(r, 3.4, 6)]), 1.35, 0.1, 0.16) }
  }
  for (let i = 0; i < 20; i++) { const x = antara(r, A.x0 + 6, A.x1 - 3), z = antara(r, A.z0, A.z1); for (let k = 0; k < 5; k++) noda(c, x + antara(r, -0.8, 0.8), z + antara(r, -0.8, 0.8), antara(r, 0.06, 0.4), antara(r, 0.06, 0.4), '58,54,50', antara(r, 0.1, 0.3)) }
  aspal(c, r, A.x0 + 0.6, A.x0 + 4, A.z0, A.z1, [{ sumbu: 'z', di: A.x0 + 1.45 }, { sumbu: 'z', di: A.x0 + 3.15 }], 'z', '#D9E1E5')
  for (let z = A.z0 + 6; z < A.z1; z += 1) kisi(c, A.x0 + 4.35, z, 0.3, 0.98)
  for (const l of LAMPU_SOROT) bayangTiang(c, l.x, l.z, 15, 0, 0, 0.3)
  c.restore()
}

type Kanvas = OffscreenCanvas | HTMLCanvasElement
const kanvasBaru = (w: number, h: number): Kanvas => typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h)
const konteks = (g: Kanvas, alpha = true): C => g.getContext('2d', { alpha }) as C

/** Seluruh tapak. */
export function lukisMakro(w: number): Kanvas {
  const lampu = LAMPU_JALAN, lajur = LAJUR_MAKRO, s = w / MAKRO.lebar, h = Math.round(MAKRO.tinggi * s), g = kanvasBaru(w, h)
  const c = konteks(g, false), r = acak(SEED + 60), dasar = () => c.setTransform(s, 0, 0, s, -ALAS.x0 * s, -ALAS.z0 * s)
  const depan = DEPAN, parkir = denah.benda('parkir'), akses = denah.benda('akses-parkir')
  dasar(); kebun(c, r)
  const P = PUTARAN, lingkar = Array.from({ length: 41 }, (_, i) => [P.x + 5.7 * Math.cos((i / 20) * Math.PI), P.z + 5.7 * Math.sin((i / 20) * Math.PI)] as const)
  c.save(); c.beginPath(); c.arc(P.x, P.z, P.r, 0, 6.3); c.clip(); aspal(c, r, P.x - P.r, P.x + P.r, P.z - P.r, P.z + P.r, [], 'x'); for (let i = 0; i < 3; i++) ban(c, r, lingkar, 1.5 + i * 0.12, 0.14); c.restore()
  aspal(c, r, depan.x0, depan.x1, depan.z0, depan.z1, lajur.depan.map((di) => ({ sumbu: 'x', di })), 'x')
  aspal(c, r, akses.x0, akses.x1, akses.z0, akses.z1, [{ sumbu: 'z', di: akses.x0 + 1.5 }, { sumbu: 'z', di: akses.x1 - 1.5 }], 'z', '#D8E0E4')
  aspal(c, r, parkir.x0, parkir.x1, parkir.z0, parkir.z1, [{ sumbu: 'x', di: parkir.z0 + 6.8 }], 'x', '#D8E0E4')
  // belokan jalan depan ke parkir
  for (let i = 0; i < 4; i++) { const k = antara(r, -0.4, 0.4), a = lajur.depan[0]! + k; ban(c, r, lengkung([akses.x0 - 5, a], [akses.x0 + 1.5 + k, a], [akses.x0 + 1.5 + k, akses.z0]), 1.5, 0.14) }
  const petak = (parkir.x1 - parkir.x0) / 9
  for (let i = 0; i < 9; i++) { const x = parkir.x0 + (i + 0.5) * petak; for (let k = 0; k < 7; k++) noda(c, x + antara(r, -0.4, 0.4), parkir.z0 + antara(r, 1, 4.4), antara(r, 0.08, 0.45), antara(r, 0.08, 0.4), '44,50,58', antara(r, 0.14, 0.36)); ban(c, r, [[x, parkir.z0 + 1], [x, parkir.z0 + 5.5]], 1.5, 0.12) }
  for (const [x, z] of [[-30, 40.2], [-14, 43.8], [6, 43.8], [24, 40.2]] as const) tutup(c, x, z)
  for (let x = depan.x0 + 6; x < depan.x1; x += 14) kisi(c, x, depan.z1 - 0.32, 0.9, 0.28)
  lataran(c, r)
  for (const l of lampu) if (!l[5]) bayangTiang(c, l[0], l[1], l[4], l[2], l[3])
  // muka jalan layang: beton aspal lebih terang, sambungan muai, bayangan dinding tepi
  c.setTransform(0, s, s, 0, -ALAS.z0 * s, (MAKRO.lajur - layang.x0) * s)
  c.beginPath(); c.rect(layang.x0 - 0.5, layang.z0, 12, LX); c.clip() // bayangan lampu tidak boleh melimpah ke gambar tapak
  c.fillStyle = '#D9E1E5'; c.fillRect(layang.x0 - 0.5, layang.z0, 12, LX)
  aspal(c, r, layang.x0, layang.x1, layang.z0, layang.z1, lajur.layang.map((di) => ({ sumbu: 'z', di })), 'z', '#D9E1E5')
  for (let z = layang.z0 + 4.4 + 6.4; z < layang.z1; z += 12.8) { c.fillStyle = 'rgba(48,60,70,.62)'; c.fillRect(layang.x0, z - 0.07, 11, 0.14); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(layang.x0, z - 0.2, 11, 0.11); c.fillRect(layang.x0, z + 0.09, 11, 0.11); noda(c, layang.x0 + 4, z, 7, 0.8, GELAP, 0.13) }
  for (let z = layang.z0 + 7; z < layang.z1; z += 12.8) kisi(c, layang.x0 + 0.36, z, 0.26, 0.8)
  c.fillStyle = `rgba(${GELAP},.24)`; for (const [a, b] of [[layang.z0, -14], [14, layang.z1]] as const) c.fillRect(layang.x1 - 0.26, a, 0.26, b - a)
  for (const l of lampu) if (l[5]) bayangTiang(c, l[0], l[1], l[4], l[2], l[3])
  return g
}

/** Dua kelompok yang dilukis bersamaan di dua Worker: permukaan, dan segala yang tumbuh atau berserakan. */
export interface LukisanMuka { rinci: Uint8Array<ArrayBuffer>; daun: Uint8Array<ArrayBuffer>; makro: Kanvas | ImageBitmap | null }
export interface LukisanTanaman { gugus: Tingkat[]; serakan: { data: Uint8Array<ArrayBuffer>; w: number; h: number } }
export const ukuranLuar = (rendah: boolean) => (rendah ? { rinci: 512, daun: 256, gugus: 128, makro: 2048 } : { rinci: 1024, daun: 512, gugus: 256, makro: 4096 })
export function lukisMuka(rendah: boolean): LukisanMuka {
  const u = ukuranLuar(rendah)
  return { rinci: dataRinci(u.rinci), daun: dataDaun(u.daun), makro: typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined' ? null : lukisMakro(u.makro) }
}
export const lukisTanaman = (rendah: boolean): LukisanTanaman => ({ gugus: lukisGugus(ukuranLuar(rendah).gugus), serakan: lukisSerakan(rendah ? 2 : 3) })
