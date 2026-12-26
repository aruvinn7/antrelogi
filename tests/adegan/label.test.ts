import { describe, expect, it } from 'vitest'
import { geserKeTepi, JARAK_TITIK, loketBuka, persenSibuk, renggangBulat, renggangKotak, teksAntre, teksSibuk, teksTadinya, teksTerlambat, teksTertinggal, tempatPos, terlihat, type Tanda } from '../../src/adegan/bagian/label'
import { jumlahDitolak, jumlahTerlambat, susunTunggu, tungguTerlama } from '../../src/ui/antrean'
import { TAPAK } from '../../src/adegan/denah'
import { buatRekaman } from '../../src/mesin/rekaman'
import { KENDALI_AWAL } from '../../src/mesin/tipe'

const tanda = (ax: number, ay: number, w = 44, h = 44): Tanda => ({ ax, ay, x: 0, y: 0, w, h })
let u = 7
const acak = () => (u = (u * 16807) % 2147483647) / 2147483647

describe('label', () => {
  it('titik bernomor tidak saling menutupi; yang sudah berjauhan tidak bergeser', () => {
    for (let c = 0; c < 1000; c++) {
      const k = Array.from({ length: 6 }, () => tanda(60 + acak() * 270, 60 + acak() * 270))
      renggangBulat(k, 6)
      for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) expect(Math.hypot(k[i]!.x - k[j]!.x, k[i]!.y - k[j]!.y), `kasus ${c}`).toBeGreaterThan(JARAK_TITIK - 3)
    }
    const jauh = [tanda(10, 10), tanda(60, 10), tanda(10, 60)]
    renggangBulat(jauh, 3)
    expect(jauh.map((k) => [k.x, k.y])).toEqual([[10, 10], [60, 10], [10, 60]])
    const sama = [tanda(50, 50), tanda(50, 50)]
    renggangBulat(sama, 2)
    expect(Math.abs(sama[0]!.x - sama[1]!.x)).toBeCloseTo(JARAK_TITIK, 0)
  })
  it('titik mengikuti kamera tanpa melompat', () => {
    const k = Array.from({ length: 6 }, () => tanda(0, 0)), lama = k.map(() => [NaN, NaN])
    for (let g = 0; g < 2000; g++) {
      k.forEach((q, i) => { const a = i * 2.4 + g / 400; q.ax = 400 + 70 * Math.cos(a); q.ay = 300 + 45 * Math.sin(a) })
      renggangBulat(k, 6)
      k.forEach((q, i) => { if (g) expect(Math.hypot(q.x - lama[i]![0]!, q.y - lama[i]![1]!)).toBeLessThan(4); lama[i] = [q.x, q.y] })
    }
  })
  it('keterangan keadaan tidak bertumpuk dan hanya bergeser tegak', () => {
    for (let c = 0; c < 1000; c++) {
      const k = Array.from({ length: 3 }, () => tanda(acak() * 200, acak() * 90, 90 + acak() * 60, 26))
      renggangKotak(k, 3)
      for (let i = 0; i < 3; i++) {
        expect(k[i]!.x).toBe(k[i]!.ax)
        for (let j = 0; j < i; j++) { const a = k[i]!, b = k[j]!; expect(a.x < b.x + b.w && b.x < a.x + a.w && Math.abs(a.y - b.y) < 25, `kasus ${c}`).toBe(false) }
      }
    }
  })
  it('memudar di balik kartu dan di tepi layar', () => {
    const kartu = [[24, 60, 376, 700]] as const
    expect(terlihat(200, 300, kartu, 1366, 768)).toBe(0)
    expect(terlihat(385, 300, kartu, 1366, 768)).toBeCloseTo(0.5)
    expect(terlihat(700, 300, kartu, 1366, 768)).toBe(1)
    expect(terlihat(1366, 300, [], 1366, 768)).toBe(0)
  })
  it('enam titik ada di terminal, berurutan dari pintu sampai gate, dan hanya koper di lantai 1', () => {
    const p = tempatPos()
    for (const q of Object.values(p)) { expect(Math.abs(q.x)).toBeLessThanOrEqual(TAPAK.x); expect(Math.abs(q.z)).toBeLessThanOrEqual(TAPAK.z) }
    expect(p.datang.x).toBeLessThan(p.checkin.x); expect(p.checkin.x).toBeLessThan(p.keamanan.x); expect(p.keamanan.x).toBeLessThan(p.gate.x)
    expect(Object.entries(p).filter(([, q]) => q.lantai === 1).map(([n]) => n)).toEqual(['koper'])
  })
  it('titik koper tidak pernah tampak menempel di lantai 2: dari belakang ia pindah ke tepi gedung, dari depan tetap di tempatnya', () => {
    const p = tempatPos().koper, q = { x: 0, z: 0 }, el = Math.PI / 6
    let lalu: { x: number; z: number } | null = null
    for (let az = 0; az <= 360; az += 0.5) {
      const a = (az * Math.PI) / 180, ax = Math.cos(a) * Math.cos(el), ay = Math.sin(el), kz = Math.sin(a) * Math.cos(el), d = geserKeTepi(p, ax, ay, kz, 7, q), k = (7 - p.y) / ay
      // garis pandang ke tempat barunya tidak lagi menembus lantai 2
      expect(Math.abs(q.x + ax * k) >= TAPAK.x - 1e-6 || Math.abs(q.z + kz * k) >= TAPAK.z - 1e-6, `azimut ${az}`).toBe(true)
      expect(Math.abs(q.x) <= TAPAK.x && Math.abs(q.z) <= TAPAK.z).toBe(true)
      if (az === 62) expect(d).toBe(0)
      if (az === 200 || az === 290) expect(d).toBeGreaterThan(5)
      if (lalu) expect(Math.hypot(q.x - lalu.x, q.z - lalu.z), `loncat di ${az}`).toBeLessThan(3.5)
      lalu = { ...q }
    }
  })
  it('kata pendek yang dimengerti orang awam', () => {
    expect(teksAntre(38.2)).toBe('Terlama 38 menit')
    expect(teksAntre(0)).toBe('Tidak ada antrean')
    expect(teksTertinggal(41)).toBe('Tertinggal 41 koper')
    expect(teksTerlambat(12)).toBe('Sampai saat gate tutup 12 orang')
    expect([teksTadinya(28), teksTadinya(0), teksTadinya(null)]).toEqual(['tadinya 28', 'tadinya 0', ''])
    expect(teksSibuk('baki', 100)).toBe('Baki 100% sibuk')
  })
  it('tunggu terlama adalah lama menunggu sampai saat itu, dan hanya menghitung yang masih mengantre pada saat itu', () => {
    const q = { masuk: Float64Array.of(0, 60, 120), lama: Float64Array.of(600, 1200, 300) }
    expect([-1, 30, 90, 700, 1259, 1260].map((t) => tungguTerlama(q, t))).toEqual([0, 0.5, 1.5, 640 / 60, 1199 / 60, 0])
  })
  it('angka berasal dari rekaman, nol saat sepi, dan jumlah terlambat berakhir sama dengan rekaman', () => {
    const r = buatRekaman(KENDALI_AWAL), q = susunTunggu(r, 'antre-checkin', 'checkin'), maks = Math.max(...q.lama) / 60
    expect(tungguTerlama(q, -1)).toBe(0)
    for (let t = 0; t < r.akhir; t += 300) {
      const m = tungguTerlama(q, t); expect(m).toBeGreaterThanOrEqual(0); expect(m).toBeLessThanOrEqual(maks)
      for (const l of ['baki', 'xray', 'ambil'] as const) { const s = persenSibuk(r, l, t); expect(s >= 0 && s <= 100, `${l} ${t} ${s}`).toBe(true) }
      expect(loketBuka(r, t)).toBeGreaterThan(0)
    }
    expect(jumlahTerlambat(r, 1e9) + jumlahDitolak(r, 1e9)).toBe(r.terlambat.reduce((a, b) => a + b, 0))
  })
})
