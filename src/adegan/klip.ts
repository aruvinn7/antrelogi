import { denah, Y_LANTAI2 } from './denah'
import { jadwalKoper, posisiKoper, TIADA, type PosisiKoper } from './gerak-koper'
import type { Pos } from './tipe'
import type { Rekaman } from '../mesin/tipe'

/** Momen pembuka sebuah pos, dalam detik simulasi. Adegan lalu berjalan dalam waktu nyata. */
export interface Klip {
  pos: Pos
  mulai: number
  /** sampai kapan kopernya diikuti kamera */
  selesai: number
  /** penumpang pemilik koper yang ditandai kuning, -1 bila tidak ada */
  koper: number
}

/** 05.50: antrean check-in dan keamanan sama-sama ramai. Sama untuk semua kondisi supaya bisa dibandingkan. */
export const SAAT_RAMAI = 6600
const MULAI: Record<Exclude<Pos, 'koper'>, number> = { ringkasan: SAAT_RAMAI, datang: 5400, checkin: SAAT_RAMAI, jadwal: SAAT_RAMAI, keamanan: 7200, gate: SAAT_RAMAI }
const simpanan = new WeakMap<Rekaman, Klip>()

export function klipPos(pos: Pos, r: Rekaman): Klip {
  if (pos !== 'koper') return { pos, mulai: MULAI[pos], selesai: MULAI[pos], koper: -1 }
  let k = simpanan.get(r)
  if (!k) { k = klipKoper(r); simpanan.set(r, k) }
  return k
}

/** Saat koper sudah terletak di kereta, sama dengan yang digambar. */
const tibaKereta = (r: Rekaman, i: number) => { const j = jadwalKoper(r), q = j.nomor[i]!; return q < 0 ? NaN : j.naikKereta[q]! + 2.5 }

/** Koper yang perjalanannya paling dekat dengan 200 detik di jam ramai, mulai sesaat sebelum ia sampai di lantai 1. */
function klipKoper(r: Rekaman): Klip {
  const { serah, kereta } = r.waktuKoper
  let i = -1, terbaik = Infinity
  for (let j = 0; j < r.jumlah; j++) {
    const lama = tibaKereta(r, j) - serah[j]!, antre = serah[j]! - r.waktu['antre-checkin'][j]!
    if (!Number.isFinite(lama) || !Number.isFinite(kereta[j]!) || antre < 360 || serah[j]! < 3000 || serah[j]! > 9000) continue
    const skor = Math.abs(lama - 200)
    if (skor < terbaik) { terbaik = skor; i = j }
  }
  if (i < 0) return { pos: 'koper', mulai: SAAT_RAMAI, selesai: SAAT_RAMAI, koper: -1 }
  const p = { x: 0, y: 0, z: 0 }, selesai = tibaKereta(r, i)
  let t = serah[i]!
  while (t < selesai && titikKoper(r, i, t, Y_LANTAI2, p) === 2) t++
  return { pos: 'koper', mulai: Math.max(serah[i]!, t - 6), selesai, koper: i }
}

const letakKoper: PosisiKoper = { x: 0, y: 0, z: 0, arah: 0, skala: 1 }
/** Titik bidik kamera: tempat koper digambar, setinggi lantainya. Sebelum diserahkan: pemiliknya di antrean. Mengembalikan lantai tempat koper berada. */
export function titikKoper(r: Rekaman, i: number, t: number, yLantai2: number, keluar: { x: number; y: number; z: number }): 1 | 2 {
  if (posisiKoper(jadwalKoper(r), i, t, yLantai2, letakKoper) === TIADA) {
    const antre = denah.jalan(`antre-loket${Math.max(1, r.loket[i]! + 1)}`).titikSudut.at(-1)!
    keluar.x = antre[0]; keluar.y = yLantai2; keluar.z = antre[1]
    return 2
  }
  keluar.x = letakKoper.x; keluar.z = letakKoper.z
  // Di tabung mengikuti ketinggian koper; di ban dan kereta setinggi lantai
  const atas = letakKoper.y > yLantai2 + 0.3
  keluar.y = atas ? yLantai2 : letakKoper.y < 2 ? 0 : letakKoper.y
  return atas ? 2 : 1
}
