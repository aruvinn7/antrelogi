import '../../ui/penanda.css'
import { menit, orang } from '../../konten/format'
import { jumlahDitolak, jumlahKoperTertinggal, jumlahTerlambat, susunTunggu, tungguTerlama, type Tunggu } from '../../ui/antrean'
import { gunakanKeadaan, naskah } from '../../keadaan'
import { URUTAN, type PosTur } from '../../konten/naskah'
import type { Rekaman } from '../../mesin/tipe'
import { denah, TAPAK, URUTAN_JALUR, Y_LANTAI2 } from '../denah'
import type { BingkaiLabel } from '../pesan'
import type { Pos } from '../tipe'

/**
 * Penunjuk tempat: titik bulat bernomor di ringkasan, titik keadaan kecil di dalam pos.
 * Titik selalu berada tepat di tempatnya dan ikut kamera; tidak ada garis penghubung. Gayanya di src/ui/penanda.css.
 */
export const MAKS_KEADAAN = 3
const MAKS_HP = 2, LEBAR_HP = 600
/** Jarak antarpusat titik: bidang sentuh 44 px tidak pernah bertumpuk. */
export const JARAK_TITIK = 46
const SELA = 4, TINGGI_KEADAAN = 26, TINGGI_DUA_BARIS = 44, GESER_ZONA = 160

/* ------------------------------------------------------------------ tata letak */

/** (ax, ay) = tempat aslinya di layar, (x, y) = pusat sesudah digeser, w x h = ukuran. */
export interface Tanda { ax: number; ay: number; x: number; y: number; w: number; h: number; /** teksnya di kiri titik, karena di kanan tidak ada tempat */ balik?: boolean }
const ULANG = 24
/** Menjauhkan titik yang berdekatan sesedikit mungkin, searah garis antarpusatnya. Dihitung dari tempat asli tiap kali, jadi tidak bergantung pada bingkai sebelumnya. */
export function renggangBulat(k: readonly Tanda[], n: number, jarak = JARAK_TITIK): void {
  for (let i = 0; i < n; i++) { k[i]!.x = k[i]!.ax; k[i]!.y = k[i]!.ay }
  for (let u = 0; u < ULANG; u++) {
    let diam = true
    for (let i = 1; i < n; i++) for (let j = 0; j < i; j++) {
      const a = k[i]!, b = k[j]!
      let dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy)
      if (d >= jarak - 0.1) continue
      if (d < 0.01) { dx = 1; dy = 0; d = 1 }
      const g = (jarak - Math.hypot(a.x - b.x, a.y - b.y)) / 2 / d
      a.x += dx * g; a.y += dy * g; b.x -= dx * g; b.y -= dy * g; diam = false
    }
    if (diam) return
  }
}
/** Keterangan yang bertumpuk digeser naik-turun saja, supaya tetap di atas bendanya. */
export function renggangKotak(k: readonly Tanda[], n: number): void {
  for (let i = 0; i < n; i++) { k[i]!.x = k[i]!.ax; k[i]!.y = k[i]!.ay }
  for (let u = 0; u < ULANG; u++) {
    let diam = true
    for (let i = 1; i < n; i++) for (let j = 0; j < i; j++) {
      const a = k[i]!, b = k[j]!
      // Titiknya di ujung kotak, jadi kotaknya memanjang ke satu sisi dari x
      const ka = a.balik ? a.x - a.w : a.x, kb = b.balik ? b.x - b.w : b.x
      if (ka >= kb + b.w + SELA || kb >= ka + a.w + SELA) continue
      const kurang = (a.h + b.h) / 2 + SELA - Math.abs(a.y - b.y)
      if (kurang <= 0.1) continue
      const arah = a.ay < b.ay ? -0.5 : 0.5
      a.y += arah * kurang; b.y -= arah * kurang; diam = false
    }
    if (diam) return
  }
}
/** Tepi yang ditutupi kartu, bilah, atau tombol: x0, y0, x1, y1 dalam piksel hamparan. */
export type Tutup = readonly [number, number, number, number]
const PUDAR = 18
/** 1 = terlihat penuh, 0 = pusatnya di balik penutup atau di tepi layar. */
export function terlihat(x: number, y: number, tutup: readonly Tutup[], lebar: number, tinggi: number): number {
  let d = Math.min(x, y, lebar - x, tinggi - y)
  for (const [x0, y0, x1, y1] of tutup) {
    const dx = Math.max(x0 - x, x - x1), dy = Math.max(y0 - y, y - y1)
    d = Math.min(d, dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy))
  }
  return d <= 0 ? 0 : d >= PUDAR ? 1 : d / PUDAR
}

/* ------------------------------------------------------------------ titik */

interface Tempat { x: number; y: number; z: number; lantai: 1 | 2 | 0 }
const tengah = (p: readonly (readonly [number, number])[], s: 0 | 1) => (Math.min(...p.map((q) => q[s])) + Math.max(...p.map((q) => q[s]))) / 2

/** Tempat titik bernomor. y dari muka lantainya. lantai 0 = selalu tampak. */
export function tempatPos(): Record<PosTur, Tempat> {
  const masuk = denah.jalan('masuk').titikSudut[0]!, antre = denah.jalan('antre-tunggal').titikSudut, loket = denah.loket
  const aman = denah.jalurKeamanan, rol = denah.benda('rol-baki1'), ambil = denah.benda('rol-ambil1'), kereta = denah.kereta[1]!, sortir = denah.benda('ban-sortir'), lorong = denah.jalan('lorong-kursi').titikSudut
  return {
    datang: { x: masuk[0], y: 1, z: masuk[1], lantai: 0 },
    checkin: { x: tengah(antre, 0), y: 2, z: tengah(antre, 1), lantai: 2 },
    jadwal: { x: (loket[0]!.x0 + loket[7]!.x1) / 2, y: 4.4, z: loket[0]!.z0, lantai: 2 },
    keamanan: { x: (rol.x0 + ambil.x1) / 2, y: 2, z: (aman[0]!.titikSudut[0]![1] + aman[3]!.titikSudut[0]![1]) / 2, lantai: 2 },
    koper: { x: (kereta.x0 + kereta.x1) / 2, y: 1.6, z: (sortir.z1 + kereta.z0) / 2, lantai: 1 },
    gate: { x: tengah(lorong, 0), y: 1.6, z: lorong[0]![1], lantai: 2 },
  }
}

/**
 * Titik lantai 1 yang tertutup lantai 2 dari arah kamera digeser ke tepi gedung di sisi kamera, supaya tidak seolah menempel di pos lantai 2.
 * (ax, ay, az) = arah satuan menuju kamera. Nilai balik = jauhnya digeser (m), 0 bila tempatnya memang terlihat.
 */
export function geserKeTepi(p: { x: number; y: number; z: number }, ax: number, ay: number, az: number, yLantai2: number, keluar: { x: number; z: number }): number {
  // tempat garis pandang menembus lantai 2, lalu sejauh apa lagi sampai keluar dari tapaknya
  const k = (yLantai2 - p.y) / Math.max(0.05, ay), x = p.x + ax * k, z = p.z + az * k
  keluar.x = p.x; keluar.z = p.z
  if (Math.abs(x) >= TAPAK.x || Math.abs(z) >= TAPAK.z) return 0
  const l = Math.hypot(ax, az); if (l < 1e-3) return 0
  const ux = ax / l, uz = az / l, d = Math.min(ux ? (Math.sign(ux) * TAPAK.x - x) / ux : Infinity, uz ? (Math.sign(uz) * TAPAK.z - z) / uz : Infinity)
  keluar.x += ux * d; keluar.z += uz * d
  return d
}
/** Titik yang digeser tampak lebih pudar; mencapai pudarnya sesudah 2 m supaya tidak meloncat saat kamera diputar. */
const PUDAR_TERTUTUP = 0.35, TANDA_LANTAI1 = ' (lantai 1)'

type Jenis = 'antre-checkin' | 'antre-keamanan' | 'loket' | 'baki' | 'xray' | 'ambil' | 'tutup' | 'ditolak' | 'terlambat' | 'tertinggal'
type Warna = 'biru' | 'kuning' | 'koral' | 'abu'
interface Keadaan extends Tempat { jenis: Jenis; /** urutan buka jalur, 0-3 */ urut: number }
/** Yang diceritakan tiap pos, urut penting. */
const ISI: Record<Exclude<Pos, 'ringkasan'>, readonly Jenis[]> = {
  datang: ['antre-checkin'], checkin: ['antre-checkin', 'ditolak'], jadwal: ['antre-checkin', 'loket', 'ditolak', 'antre-keamanan'],
  keamanan: ['baki', 'xray', 'antre-keamanan', 'ambil', 'tutup'], koper: ['antre-checkin', 'tertinggal'], gate: ['ditolak', 'terlambat', 'antre-keamanan', 'antre-checkin'],
}
function tempatKeadaan(): Keadaan[] {
  const benda = (jenis: Jenis, id: string, y: number, urut = 0): Keadaan => { const b = denah.benda(id); return { jenis, urut, lantai: 2, x: (b.x0 + b.x1) / 2, y: b.h + y, z: (b.z0 + b.z1) / 2 } }
  // Di lantai kosong di ujung ekor antrean, tempat orang mulai mengantre, supaya tidak ada orang yang tertutup
  const antre = (jenis: Jenis, id: string): Keadaan => { const p = denah.jalan(id).titikSudut; return { jenis, urut: 0, lantai: 2, x: tengah(p, 0), y: 0.2, z: Math.max(...p.map((q) => q[1])) + 1.4 } }
  const j = URUTAN_JALUR[0], loket = denah.loket
  // Di tepi belakang kotaknya, supaya tumpukannya tidak tertutup
  const zona = (jenis: Jenis, id: string, lantai: 1 | 2, y: number, x?: number): Keadaan => { const b = denah.benda(id); return { jenis, urut: 0, lantai, x: x ?? (b.x0 + b.x1) / 2, y, z: b.z0 } }
  return [
    antre('antre-checkin', 'antre-tunggal'), antre('antre-keamanan', 'antre-keamanan'),
    { jenis: 'loket', urut: 0, lantai: 2, x: loket[7]!.x1 + 0.6, y: 2.6, z: loket[7]!.z0 },
    benda('baki', `rol-baki${j}`, 0.4), benda('xray', `xray${j}`, 0.3), benda('ambil', `rol-ambil${j}`, 0.4),
    ...URUTAN_JALUR.map((n, urut) => benda('tutup', `xray${n}`, 0.8, urut)).slice(1),
    zona('ditolak', 'zona-ditolak', 2, 2), zona('terlambat', 'zona-terlambat', 2, 2), zona('tertinggal', 'zona-koper-tertinggal', 1, 0.6, denah.benda('zona-koper-tertinggal').x0 + 5), // tumpukannya mulai dari kiri
  ]
}

/* ------------------------------------------------------------------ kata */

const LANGKAH = { baki: 'Baki', xray: 'X-ray', ambil: 'Ambil barang' } as const
/** Porsi waktu terpakai selama 10 menit ini, di jalur keamanan pertama. */
export const persenSibuk = (r: Rekaman, langkah: keyof typeof LANGKAH, t: number) => Math.round(100 * (r.kesibukan[langkah][Math.floor(t / 600)] ?? 0))
export const teksSibuk = (langkah: keyof typeof LANGKAH, persen: number) => `${LANGKAH[langkah]} ${persen}% sibuk`
export const teksAntre = (m: number) => (m > 0 ? `Terlama ${menit(m < 1 ? m : Math.round(m))}` : 'Tidak ada antrean')
export const teksTertinggal = (n: number) => `Tertinggal ${orang(n)} koper`
export const teksTerlambat = (n: number) => `Sampai saat gate tutup ${orang(n)} orang`
export const teksDitolak = (n: number) => `Ditolak, check-in tutup: ${orang(n)} orang`
/** Jumlah di kondisi awal pada jam yang sama; kosong bila yang diputar memang kondisi awal. */
export const teksTadinya = (awal: number | null) => (awal === null ? '' : `tadinya ${orang(awal)}`)
const warnaAntre = (m: number): Warna => (m < 5 ? 'biru' : m < 15 ? 'kuning' : 'koral')
/** Loket yang buka pada detik t. */
export const loketBuka = (r: Rekaman, t: number) => r.loketBuka[Math.min(r.loketBuka.length - 1, Math.floor(t / 1800))] ?? 0

/* ------------------------------------------------------------------ elemen */

/** Bagian antarmuka yang berada di atas adegan. */
const PENUTUP = '.bilah-atas, .kartu, .bilah-bawah, .kamera, .panduan, .pemilih-lantai'
/** Pos terakhir yang dibuka; bertahan saat adegan dimuat ulang. Titik sesudahnya yang disarankan. */
let terakhirDibuka = -1

export interface Label { rekaman(r: Rekaman): void; perbarui(b: BingkaiLabel): void; buang(): void }
/** Elemen HTML di atas kanvas. Berjalan di halaman; adegannya mengabarkan kamera tiap bingkai (pesan.ts). */
export function buatLabel(hamparan: HTMLElement, pilihPos: (pos: Pos) => void): Label {
  const dok = hamparan.ownerDocument, tempat = tempatPos(), keadaan = tempatKeadaan()
  const buat = (nama: string, kelas: string, teks = '') => { const e = dok.createElement(nama); e.className = kelas; e.textContent = teks; return e }

  const titik = URUTAN.map((pos, i) => {
    const b = buat('button', 'titik') as HTMLButtonElement, nama = naskah.pos[pos].nama, gelembung = buat('span', 'titik-nama', nama)
    b.type = 'button'; b.setAttribute('aria-label', `Pos ${i + 1}: ${nama}`); gelembung.setAttribute('aria-hidden', 'true')
    b.append(buat('span', 'titik-bulat', String(i + 1)), gelembung)
    const r = { b, gelembung, pos, p: tempat[pos], nama, tertutup: 0, tampak: false, x: NaN, y: NaN, pudar: NaN }
    // Gelembung tidak keluar layar: digeser mendatar, atau pindah ke bawah bila titiknya di dekat tepi atas
    const sorot = () => {
      const w = gelembung.offsetWidth / 2 + 6, L = hamparan.clientWidth
      gelembung.style.setProperty('--geser', `${Math.round(Math.max(w - r.x, 0) + Math.min(L - w - r.x, 0))}px`)
      b.classList.toggle('titik-atas', r.y < 76)
    }
    b.addEventListener('pointerenter', sorot); b.addEventListener('focus', sorot)
    b.addEventListener('click', () => pilihPos(pos))
    hamparan.append(b)
    return r
  })
  const ket = keadaan.map((p) => {
    const b = buat('span', 'keadaan'), teks = buat('span', 'keadaan-teks'), utama = buat('span', ''), kecil = buat('span', 'keadaan-tadinya')
    teks.append(utama, kecil); b.append(buat('span', 'keadaan-bulat'), teks); hamparan.append(b)
    return { b, utama, kecil, p, teks: '', tadinya: '', warna: '' as Warna | '', w: 0, balik: false, tampak: false, x: NaN, y: NaN, pudar: NaN }
  })
  const tanda: Tanda[] = Array.from({ length: Math.max(titik.length, MAKS_KEADAAN) }, () => ({ ax: 0, ay: 0, x: 0, y: 0, w: 0, h: TINGGI_KEADAAN })), punya = new Int8Array(tanda.length), pakai = new Uint8Array(ket.length)
  const geser = { x: 0, z: 0 }
  let tutup: Tutup[] = [], tutupTerakhir = -Infinity, saran = -2, diamkan: boolean | null = null
  let r: Rekaman | null = null, checkin: Tunggu | null = null, keamanan: Tunggu | null = null
  let teksTerakhir = -Infinity, tLama = NaN

  const bacaTutup = () => {
    const h = hamparan.getBoundingClientRect()
    tutup = [...dok.querySelectorAll(PENUTUP)].map((e) => e.getBoundingClientRect()).filter((q) => q.width && q.height).map((q) => [q.left - h.left, q.top - h.top, q.right - h.left, q.bottom - h.top] as const)
  }
  const tulis = (e: (typeof ket)[number], teks: string, warna: Warna, tadinya = '') => {
    if (warna !== e.warna) { e.warna = warna; e.b.dataset.warna = warna }
    if (teks !== e.teks) { e.teks = teks; e.utama.textContent = teks; e.w = 0 }
    if (tadinya !== e.tadinya) { e.tadinya = tadinya; e.kecil.textContent = tadinya; e.w = 0 }
  }
  const tulisJumlah = (e: (typeof ket)[number], hitung: (r: Rekaman, t: number) => number, teks: (n: number) => string, t: number) => {
    const pembanding = gunakanKeadaan.getState().rekamanAwal, n = hitung(r!, t), lalu = pembanding && pembanding !== r ? hitung(pembanding, t) : null
    tulis(e, n || lalu ? teks(n) : '', n ? 'koral' : 'biru', n || lalu ? teksTadinya(lalu) : '')
  }
  const isiTeks = (t: number) => {
    if (!r) return
    for (const e of ket) switch (e.p.jenis) {
      case 'antre-checkin': case 'antre-keamanan': { const m = tungguTerlama((e.p.jenis === 'antre-checkin' ? checkin : keamanan)!, t); tulis(e, teksAntre(m), warnaAntre(m)); break }
      case 'loket': { const n = loketBuka(r, t); tulis(e, `${n} loket buka`, 'biru'); break }
      case 'tutup': tulis(e, e.p.urut >= r.kendali.jalur ? 'Tutup' : '', 'abu'); break
      case 'ditolak': tulisJumlah(e, jumlahDitolak, teksDitolak, t); break
      case 'terlambat': tulisJumlah(e, jumlahTerlambat, teksTerlambat, t); break
      case 'tertinggal': tulisJumlah(e, jumlahKoperTertinggal, teksTertinggal, t); break
      default: { const s = persenSibuk(r, e.p.jenis, t); tulis(e, teksSibuk(e.p.jenis, s), s >= 85 ? 'kuning' : 'biru') }
    }
  }
  /** Proyeksi ke piksel hamparan; false bila di luar layar. */
  const proyeksi = (p: Tempat, b: BingkaiLabel, k: Tanda, di: { x: number; z: number } = p) => {
    const m = b.proyeksi, y = p.y + (p.lantai === 1 ? 0 : Y_LANTAI2), vx = m[0]! * di.x + m[4]! * y + m[8]! * di.z + m[12]!, vy = m[1]! * di.x + m[5]! * y + m[9]! * di.z + m[13]!
    k.ax = ((vx + 1) / 2) * b.w; k.ay = ((1 - vy) / 2) * b.h
    return Math.abs(vx) < 1 && Math.abs(vy) < 1
  }
  const lantaiTampak = (p: Tempat, b: BingkaiLabel) => p.lantai === 0 || (p.lantai === 1 ? b.lihatL1 : b.lihatL2) > 0.5
  const taruh = (e: { b: HTMLElement; x: number; y: number; pudar: number }, k: Tanda, pudar: number) => {
    const x = Math.round(k.x), y = Math.round(k.y), q = Math.round(pudar * 20) / 20
    if (x !== e.x || y !== e.y) { e.x = x; e.y = y; e.b.style.transform = `translate(${x}px,${y}px)` }
    // Yang tertutup penuh juga dilewati Tab
    if (q !== e.pudar) { e.pudar = q; e.b.style.opacity = String(q); e.b.style.visibility = q ? '' : 'hidden' }
  }
  const aturTampak = (e: { b: HTMLElement; tampak: boolean }, tampak: boolean) => { if (tampak !== e.tampak) { e.tampak = tampak; e.b.classList.toggle('ada', tampak) } }

  return {
    rekaman(baru: Rekaman) {
      r = baru
      checkin = susunTunggu(r, 'antre-checkin', 'checkin'); keamanan = susunTunggu(r, 'antre-keamanan', 'baki')
      teksTerakhir = -Infinity; tLama = NaN
    },
    perbarui(b: BingkaiLabel) {
      const L = b.w, T = b.h, [ax, ay, az] = b.arah, kini = performance.now(), ringkasan = b.pos === 'ringkasan'
      if (kini - tutupTerakhir > 250) { bacaTutup(); tutupTerakhir = kini }
      if (b.kurangiGerak !== diamkan) { diamkan = b.kurangiGerak; hamparan.classList.toggle('tanpa-denyut', diamkan) }
      if (b.pos !== 'ringkasan') terakhirDibuka = URUTAN.indexOf(b.pos)
      if (saran !== terakhirDibuka + 1) { saran = terakhirDibuka + 1; titik.forEach((e, i) => e.b.classList.toggle('titik-saran', i === saran)) }

      let n = 0
      for (let i = 0; i < titik.length; i++) {
        const e = titik[i]!, tertutup = e.p.lantai === 1 && b.lihatL2 > 0.5 ? geserKeTepi(e.p, ax, ay, az, Y_LANTAI2, geser) : 0
        if (tertutup > 0 !== e.tertutup > 0) e.gelembung.textContent = e.nama + (tertutup > 0 ? TANDA_LANTAI1 : '')
        e.tertutup = tertutup
        const ada = ringkasan && lantaiTampak(e.p, b) && proyeksi(e.p, b, tanda[n]!, tertutup > 0 ? geser : e.p)
        aturTampak(e, ada)
        if (ada) punya[n++] = i
      }
      if (ringkasan) {
        renggangBulat(tanda, n)
        for (let i = 0; i < n; i++) { const k = tanda[i]!; const e = titik[punya[i]!]!; taruh(e, k, terlihat(k.x, k.y, tutup, L, T) * (1 - PUDAR_TERTUTUP * Math.min(1, e.tertutup / 2))) }
      }

      // Teks paling sering 4 kali per detik supaya terbaca; langsung bila jam digeser atau berhenti
      if (!ringkasan && b.t !== tLama && (kini - teksTerakhir > 250 || b.laju === 0)) { isiTeks(b.t); teksTerakhir = kini; tLama = b.t }
      const daftar = ringkasan || !r ? null : ISI[b.pos as Exclude<Pos, 'ringkasan'>], maks = L < LEBAR_HP ? MAKS_HP : MAKS_KEADAAN
      n = 0
      pakai.fill(0)
      if (daftar) for (const jenis of daftar) for (let i = 0; i < ket.length; i++) {
        const e = ket[i]!
        if (n >= maks || e.p.jenis !== jenis || !e.teks || !lantaiTampak(e.p, b)) continue
        const k = tanda[n]!
        if (!proyeksi(e.p, b, k)) continue
        aturTampak(e, true); pakai[i] = 1
        if (!e.w) e.w = e.b.offsetWidth
        k.w = e.w; k.h = e.tadinya ? TINGGI_DUA_BARIS : TINGGI_KEADAAN
        k.balik = terlihat(k.ax + k.w - 8, k.ay, tutup, L, T) < 1 && terlihat(k.ax - k.w + 8, k.ay, tutup, L, T) === 1
        // Zona cukup lebar: bila teksnya terpotong di kedua arah, tandanya boleh bergeser ke kiri di dalam zonanya
        if (!k.balik && (jenis === 'ditolak' || jenis === 'terlambat' || jenis === 'tertinggal')) for (let g = 0; g < GESER_ZONA && terlihat(k.ax + k.w - 8, k.ay, tutup, L, T) < 1; g += 8) k.ax -= 8
        if (k.balik !== e.balik) { e.balik = k.balik; e.b.classList.toggle('keadaan-balik', k.balik) }
        punya[n++] = i
      }
      for (let i = 0; i < ket.length; i++) if (!pakai[i]) aturTampak(ket[i]!, false)
      renggangKotak(tanda, n)
      for (let i = 0; i < n; i++) { const k = tanda[i]!; taruh(ket[punya[i]!]!, k, terlihat(k.x, k.y, tutup, L, T)) }
    },
    buang() { for (const e of titik) e.b.remove(); for (const e of ket) e.b.remove() },
  }
}
