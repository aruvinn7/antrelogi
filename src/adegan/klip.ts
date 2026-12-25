import { denah } from './denah'
import { cabangKoper, halus, jadwalKoper, jalurMaju, posisiKoper, TIADA, type JadwalKoper, type PosisiKoper } from './gerak-koper'
import { BIDIKAN } from './sudut'
import type { Pos } from './tipe'
import type { Rekaman } from '../mesin/tipe'

/** Momen pembuka sebuah pos, dalam detik simulasi, sama untuk semua kondisi. Adegan lalu berjalan dalam waktu nyata. */
export interface Klip {
  pos: Pos
  mulai: number
  /** saat keretanya berangkat dari lantai 1; kamera terus mengikuti sampai kopernya masuk pesawat (ikutiKoper) */
  selesai: number
  /** penumpang pemilik koper yang ditandai kuning, -1 bila tidak ada */
  koper: number
}

/** 05.50: antrean check-in dan keamanan sama-sama ramai. Sama untuk semua kondisi supaya bisa dibandingkan. */
export const SAAT_RAMAI = 6600
/** 09.14: koper tertinggal sudah menumpuk (contoh: 51 lawan 13), ban masih ramai, dan pada tiap kondisi ada koper yang sedang turun dan segera diangkut. */
const SAAT_KOPER = 18855
/** 09.43: orang terakhir yang terlambat baru sampai di gate, jadi jumlahnya lengkap (contoh: 32 lawan 4), dan penerbangan terakhir masih naik pesawat. */
const SAAT_GATE = 20580
const MULAI: Record<Pos, number> = { ringkasan: SAAT_RAMAI, datang: 5400, checkin: SAAT_RAMAI, jadwal: SAAT_RAMAI, keamanan: 7200, koper: SAAT_KOPER, gate: SAAT_GATE }
const simpanan = new WeakMap<Rekaman, Klip>()

export function klipPos(pos: Pos, r: Rekaman): Klip {
  if (pos !== 'koper') return { pos, mulai: MULAI[pos], selesai: MULAI[pos], koper: -1 }
  let k = simpanan.get(r)
  if (!k) { k = klipKoper(r); simpanan.set(r, k) }
  return k
}

/** Koper kuning: sedang turun saat pos dibuka, dan keretanya paling cepat berangkat. Jam bukanya sama untuk semua kondisi. */
function klipKoper(r: Rekaman): Klip {
  const j = jadwalKoper(r), mulai = SAAT_KOPER
  let koper = -1, terbaik = Infinity, selesai = mulai
  for (let q = 0; q < j.urut.length; q++) {
    const pergi = j.berangkat[q]!, i = j.urut[q]!
    if (!(pergi > mulai) || j.sampaiMulut[q]! < mulai + 4) continue
    // Sampai di lantai 1 paling lambat 10 detik sesudah dibuka; bila tidak ada, yang paling dekat
    const telat = Math.max(0, j.sampaiMulut[q]! - jalurMaju.panjang / j.laju - mulai - 10, r.waktuKoper.serah[i]! - mulai)
    const skor = pergi - mulai + telat * 40
    if (skor < terbaik) { terbaik = skor; koper = i; selesai = pergi }
  }
  if (koper >= 0) keBarisDepan(j, j.nomor[koper]!)
  return { pos: 'koper', mulai, selesai, koper }
}
/** Koper kuning ditaruh di tengah baris yang menghadap kamera, jadi tetap terlihat di dalam kereta. Yang lain bergeser satu tempat. Dipanggil sekali, sebelum adegan memakai rekamannya. */
function keBarisDepan(j: JadwalKoper, q: number): void {
  const cabang = (k: number) => cabangKoper(j.r.penerbangan[j.urut[k]!]!), n = j.tempat[q]!, tuju = n >= 17 ? 17 : n >= 7 ? 7 : n < 5 ? n + 5 : n
  for (let k = 0; k < j.urut.length; k++) {
    if (k === q || j.berangkat[k] !== j.berangkat[q] || cabang(k) !== cabang(q)) continue
    const m = j.tempat[k]!
    if (tuju > n) { if (m === tuju) j.tempat[k] = n } else if (m >= tuju && m < n) j.tempat[k] = m + 1
  }
  j.tempat[q] = tuju
}

/** Selama koper masih di lantai 1 kamera hanya bergeser sedikit ke arahnya, supaya X-ray, kereta, dan zona koper tertinggal tetap tampak. */
const GESER_SEDIKIT = 0.15
/** Titik bidik kamera untuk koper kuning. false = belum mulai atau kopernya sudah di dalam pesawat: kamera dibiarkan. */
export function ikutiKoper(r: Rekaman, t: number, yLantai2: number, keluar: { x: number; y: number; z: number }): boolean {
  const k = klipPos('koper', r), d = BIDIKAN.koper
  if (k.koper < 0 || t < k.mulai || (t > k.selesai && posisiKoper(jadwalKoper(r), k.koper, t, yLantai2, letakKoper) === TIADA)) return false
  titikKoper(r, k.koper, t, yLantai2, keluar)
  const u = GESER_SEDIKIT + (1 - GESER_SEDIKIT) * halus((t - k.selesai) / 8)
  keluar.x = d.x + (keluar.x - d.x) * u; keluar.y = 0; keluar.z = d.z + (keluar.z - d.z) * u
  return true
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
