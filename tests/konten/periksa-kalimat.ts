import { KENAPA, sebab, STATUS, tersendat } from '../../src/konten/papan'
import { kendaliAwal } from '../../src/konten/simulator'
import { acak } from '../../src/mesin/acak'
import type { Hasil, Kendali } from '../../src/mesin/tipe'

/** Kendali acak yang bisa diulang; semua tuas ikut berubah. */
export function kendaliAcak(seed: number, n: number): Kendali[] {
  const r = acak(seed)
  const pilih = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!
  return Array.from({ length: n }, () => {
    const k: Kendali = {
      penumpangPersen: pilih([70, 80, 90, 100, 100, 110, 120, 130, 140]), antrean: pilih(['banyak', 'banyak', 'satu'] as const), loket: pilih([4, 5, 6, 7, 8]), jadwal: pilih(['rata', 'gelombang', 'sendiri'] as const),
      jalur: pilih([1, 2, 2, 3, 4]), baki: pilih([1, 2, 2, 3, 4]), xray: pilih([1, 1, 2] as const), ban: pilih([1, 1, 2] as const), datangAwal: pilih([-15, 0, 0, 0, 15, 30]),
    }
    return k.jadwal === 'sendiri' ? { ...k, loketJam: Array.from({ length: 6 }, () => pilih([1, 2, 3, 4, 5, 6, 7, 8])) } : k
  })
}

const menitDari = (jam: string) => (+jam.slice(0, 2) - 4) * 60 + +jam.slice(3)
const TITIK = { 'check-in': 'checkin', keamanan: 'keamanan' } as const
type Nama = keyof typeof TITIK

/** Mencocokkan tiap kalimat papan dengan angka mentahnya. Mengembalikan daftar yang salah. */
export function periksaKalimat(awal: Hasil, h: Hasil, k: Kendali): string[] {
  const salah: string[] = []
  const cek = (benar: boolean, apa: string) => benar || salah.push(apa)
  const s = sebab(awal, h, k, !kendaliAwal(k))
  const { datang, checkin, jadwal, keamanan, koper, gate } = Object.fromEntries(Object.entries(KENAPA).map(([p, f]) => [p, f(h, k)])) as Record<keyof typeof KENAPA, string>
  const orangDatang = h.pos.datang.berkoper.map((n) => 2 * n), { sanggup, loket } = h.pos.checkin
  const tanda = tersendat(h)
  const [ci, km] = [h.pos.sebabTerlambat.checkin, h.pos.sebabTerlambat.keamanan]

  for (const [p, t] of Object.entries({ sebab: s, datang, checkin, jadwal, keamanan, koper, gate })) {
    cek(!/NaN|undefined|–|\b0 menit/.test(t), `${p}: isian kosong`)
    if (p !== 'sebab') cek(t.split(/\s+/).length <= 36, `${p}: terlalu panjang`)
  }

  // Check-in: sejak kapan menumpuk, dan kapan terpanjang
  const puncak = Math.max(...h.grafik.map((g) => g.checkin))
  const jamPuncak = checkin.match(/orang, pukul (\d\d\.\d\d)/)?.[1]
  if (jamPuncak) cek(h.grafik.find((g) => g.menit === menitDari(jamPuncak))!.checkin === puncak, 'checkin: jam terpanjang')
  const sejak = checkin.match(/sejak pukul (\d\d\.\d\d)/)?.[1]
  if (sejak) {
    const m = menitDari(sejak)
    cek(orangDatang[m / 30]! > sanggup[m / 30]!, 'checkin: sejak pukul itu tidak melebihi kesanggupan')
    cek(m <= menitDari(jamPuncak!), 'checkin: menumpuk sesudah puncaknya')
    cek(h.grafik.find((g) => g.menit === m)!.checkin < 0.5 * puncak, 'checkin: antreannya sudah panjang sebelum pukul itu')
  } else if (/Saat itu yang datang tidak/.test(checkin)) {
    const b = Math.min(11, Math.floor(menitDari(jamPuncak!) / 30))
    cek(orangDatang[b]! <= sanggup[b]!, 'checkin: sebenarnya melebihi kesanggupan')
  }

  // Jadwal
  const butuh = orangDatang.map((n) => Math.ceil((n * 166) / 3600))
  const berlebih = [0, 1, 2, 3, 4, 5].some((j) => loket[2 * j]! > 1 && loket[2 * j]! > Math.max(butuh[2 * j]!, butuh[2 * j + 1]!))
  if (/Pindahkan/.test(jadwal)) cek(berlebih, 'jadwal: tidak ada loket berlebih')
  if (/Setiap saat/.test(jadwal)) cek(butuh.every((n, b) => n <= loket[b]!), 'jadwal: loketnya kurang')
  cek(/jam datang biasa/.test(jadwal) === (k.jadwal === 'gelombang' && !!k.datangAwal), 'jadwal: jam datang')

  // Keamanan: yang disebut pendek memang lancar, dan "tidak menolong" tidak pernah ditulis untuk alat yang menolong
  if (/pendek/.test(keamanan)) cek(STATUS.keamanan(h) === 'lancar', 'keamanan: antreannya tidak pendek')
  if (/padahal/.test(keamanan)) cek(2 * Math.max(...h.pos.keamanan.tiba) > h.pos.keamanan.aliran, 'keamanan: tidak melebihi aliran')
  cek(h.pos.keamanan.lewat <= h.pos.keamanan.aliran * 1.1, 'keamanan: yang lewat jauh di atas alirannya')

  // Sebab, tanda, dan saran menunjuk titik yang sama
  const utama = gate.match(/Longgarkan (check-in|keamanan) lebih/)?.[1] as Nama | undefined
  if (utama) {
    cek(!tanda || tanda === TITIK[utama], 'tanda lawan saran')
    cek(TITIK[utama] === (ci > km ? 'checkin' : 'keamanan'), 'saran lawan antrean orang terlambat')
  }
  for (const m of s.matchAll(/(?:menit di|tertahan di) (check-in|keamanan)/g)) if (tanda) cek(TITIK[m[1] as Nama] === tanda, 'sebab lawan tanda')
  const naik = s.match(/lagi terlambat: tunggu (check-in|keamanan)/)?.[1] as Nama | undefined
  if (naik && tanda) cek(TITIK[naik] === tanda, 'sebab memburuk lawan tanda')
  if (/Longgarkan check-in/.test(gate)) cek(loket.some((n) => n < 8), 'gate: semua loket sudah buka')

  // Jumlah
  for (const t of [s, gate]) {
    if (/Tidak ada yang/.test(t)) cek(h.terlambat === 0, 'tidak ada: padahal kadang ada')
    if (/Hampir tidak ada/.test(t)) cek(h.terlambat > 0 && h.terlambat < 0.5, 'hampir tidak ada')
  }
  if (/tertolong/.test(s)) cek(k.penumpangPersen === 100 && h.terlambat < awal.terlambat, 'tertolong')
  if (/lebih awal/.test(s)) cek(k.datangAwal! > 0 && h.terlambat < awal.terlambat, 'datang lebih awal')
  if (/lebih mepet/.test(s)) cek(k.datangAwal! < 0 && h.terlambat > awal.terlambat, 'datang lebih mepet')
  if (/sudah singkat/.test(koper)) cek(h.pos.koper.menunggu <= 5, 'koper: antreannya tidak singkat')
  if (/Ban yang lebih cepat/.test(koper)) cek(k.ban !== 2, 'koper: ban sudah dipercepat')
  return salah
}
