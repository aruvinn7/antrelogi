import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, Vector3, type BufferGeometry, type Material } from 'three'
import { buatBahanBayangan } from '../bayangan'
import { buatJalan as buatGaris, denah, TAPAK, Y_LANTAI2, type Jalan, type Titik } from '../denah'
import { JARAK_TUNGGU, jadwalKoper, jarakPergi, LAJU_KERETA } from '../gerak-koper'
import { BATANG, JADWAL_GATE, letakPendorong, letakPesawat, SIAP_LAGI, type LetakPesawat, type LetakTraktor, X_MELAJU } from '../prosedural/gerak-apron'
import { beriPengemudi, dudukkan } from '../prosedural/pengemudi'
import { LAMPU_SOROT } from '../prosedural/rencana-jalan'
import type { Rekaman } from '../../mesin/tipe'
import { BENDA, MUKA, pinjamBahanLuar, rincikan, RINCI_PESAWAT } from '../prosedural/bahan-luar'
import { bahanLarut, pasangLarut, tulisMatriks } from '../prosedural/bahan'
import { letakKargo, letakKargoAwal, N_PETI } from '../prosedural/gerak-kargo'
import { mulus } from '../prosedural/kebisingan'
import { Penyusun } from '../prosedural/penyusun'
import { rakit } from '../rakit'
import type { PembuatBagian } from '../tipe'
import { buatForkliftKargo, buatGarpuKargo, buatPetiKargo, buatTrukKargo, susunGudang, susunMarkaKargo } from './kargo'

const A = denah.benda('apron'), PZ = denah.pesawat.z, HIDUNG = denah.pesawat.hidung, AMBANG = denah.pesawat.ambang, PANJANG = denah.pesawat.panjang
export const Y_APRON = A.y0 + A.h
/** Setengah lebar badan pesawat (m); muka kepala garbarata berhenti tepat di sini. */
export const SETENGAH_BADAN = 1.98
const MUKA_KEPALA = 2.29
export { JADWAL_GATE }

// ---------- kereta koper ----------
/** Pintu perut pesawat di sisi kamera, di antara garbarata dan mesin: lurus dari pintu timur. Kereta berhenti tepat di kaki ban pemuat. */
const X_PERUT = HIDUNG + 8.6, X_HENTI = X_PERUT + 3.06, PINTU_TIMUR = denah.jalan('traktor').titikSudut.at(-1)!, X_LAYANAN = A.x0 + 3.15
const JARI_BELOK = 4
/** Sudut siku diganti busur 8 ruas, supaya kereta berbelok dan tidak berputar seketika. */
function bulatkan(p: readonly (readonly [number, number])[]): [number, number][] {
  const h: [number, number][] = [[p[0]![0], p[0]![1]]]
  for (let i = 1; i < p.length - 1; i++) {
    const [x, z] = p[i]!, arah = (q: readonly [number, number]) => { const l = Math.hypot(q[0] - x, q[1] - z); return [(q[0] - x) / l, (q[1] - z) / l] as const }, a = arah(p[i - 1]!), b = arah(p[i + 1]!)
    for (let k = 0; k <= 8; k++) { const u = (k / 8) * (Math.PI / 2), m = JARI_BELOK * (1 - Math.sin(u)), n = JARI_BELOK * (1 - Math.cos(u)); h.push([x + a[0] * m + b[0] * n, z + a[1] * m + b[1] * n]) }
  }
  h.push([p.at(-1)![0], p.at(-1)![1]])
  return h
}
/** Dari pintu timur lantai 1 langsung ke perut pesawat; untuk gate 2 lewat jalan layanan dulu. */
export const RUTE: readonly Jalan[] = PZ.map((z, g) => buatGaris(`kereta-koper-${g + 1}`, 'T', 2.4, 0, bulatkan(g ? [[TAPAK.x, PINTU_TIMUR[1]], [X_LAYANAN, PINTU_TIMUR[1]], [X_LAYANAN, z + PINTU_TIMUR[1]], [X_HENTI, z + PINTU_TIMUR[1]]] : [[TAPAK.x, PINTU_TIMUR[1]], [X_HENTI, PINTU_TIMUR[1]]])))
/** Tikungan bebas sudut: tiap titik sudut diganti lengkung yang mulai sejauh `m` meter sebelumnya. */
function lengkungkan(p: readonly (readonly [number, number])[], m: number): [number, number][] {
  const h: [number, number][] = [[...p[0]!]]
  for (let i = 1; i < p.length - 1; i++) {
    const c = p[i]!, ke = (q: readonly [number, number]) => { const l = Math.hypot(q[0] - c[0], q[1] - c[1]), k = Math.min(m, l / 2) / l; return [(q[0] - c[0]) * k, (q[1] - c[1]) * k] as const }, a = ke(p[i - 1]!), b = ke(p[i + 1]!)
    for (let k = 0; k <= 10; k++) { const u = k / 10, w = (1 - u) ** 2, v = u * u; h.push([c[0] + a[0] * w + b[0] * v, c[1] + a[1] * w + b[1] * v]) }
  }
  h.push([...p.at(-1)!])
  return h
}
/** Jalan pulang: maju dari tempat bongkar, berputar ke sisi kamera, lalu kembali di lajur sendiri. Tidak pernah memakai lajur berangkat; gate 2 memotongnya sekali. */
const PUTAR = 4.6, X_PUTAR = X_HENTI + 4, PISAH = 2.45
export const RUTE_PULANG: readonly Jalan[] = PZ.map((z, g) => {
  const z0 = z + PINTU_TIMUR[1], z1 = z0 + PUTAR, x = X_LAYANAN - PISAH
  return buatGaris(`kereta-pulang-${g + 1}`, 'T', 2.4, 0, lengkungkan(g ? [[X_HENTI, z0], [X_PUTAR, z0], [X_PUTAR, z1], [x, z1], [x, PINTU_TIMUR[1] - PISAH], [TAPAK.x + 0.5, PINTU_TIMUR[1] - PISAH]] : [[X_HENTI, z0], [X_PUTAR, z0], [X_PUTAR, z1], [X_LAYANAN + 3, z1], [X_LAYANAN - 0.5, z0 + PISAH], [TAPAK.x + 0.5, z0 + PISAH]], 3))
})
/** Sama dengan rangkaian di lantai 1: satu kereta di belakang traktor. */
export const GERBONG = 1
const SAMBUNG = 3.06, LAMA_MIN = 60, LAMA_MAKS = 1500
/** Sesudah pesawat mundur, tempatnya kosong selama ini sampai penggantinya merapat dan ban pemuat maju lagi. */
const GANTI_PESAWAT = SIAP_LAGI + 20
/** keluar = saat melewati pintu timur, lanjut = saat maju dari titik tunggu, tiba = saat berhenti di pesawat, pulang = saat mulai kembali (detik simulasi). */
export interface Perjalanan { gate: number; keluar: number; lanjut: number; tiba: number; pulang: number }
/** Tempat gate 2 memotong lajur berangkat: jarak di jalan pulang dan di jalan berangkat. */
const POTONG = (() => {
  const zp = PZ[1]! + PINTU_TIMUR[1] + PUTAR, cari = (r: Jalan, kena: (q: Titik) => boolean) => { const q: Titik = { x: 0, z: 0, arah: 0 }; for (let d = 0; d < r.panjang; d += 0.1) { r.titik(d, q); if (kena(q)) return d } return r.panjang }
  return { pulang: cari(RUTE_PULANG[1]!, (q) => q.x <= X_LAYANAN && q.z >= zp - 0.1), pergi: cari(RUTE[1]!, (q) => q.x > X_LAYANAN - 0.2 && q.z <= zp) }
})()
/**
 * Perjalanan di luar gedung disusun dari keberangkatan kereta di lantai 1, jadi semua kereta yang keluar lewat pintu timur diteruskan ke pesawat.
 * Bila tempat bongkar masih terisi atau pesawatnya sedang berganti, kereta menunggu di titik tunggu. Kereta yang sudah kosong menunggu di samping
 * pesawat sampai rangkaian berikutnya hampir sampai, atau pesawatnya hampir pergi.
 */
export function susunPerjalanan(berangkat: readonly { gate: number; keluar: number }[]): Perjalanan[] {
  const hasil: Perjalanan[] = []
  for (const gate of [0, 1]) {
    const urut = berangkat.filter((k) => k.gate === gate).sort((a, b) => a.keluar - b.keluar), henti = (RUTE[gate]!.panjang - JARAK_TUNGGU) / LAJU_KERETA, maju = JARAK_TUNGGU / LAJU_KERETA, kembali = RUTE_PULANG[gate]!.panjang / LAJU_KERETA
    let sebelum: Perjalanan | undefined
    urut.forEach((k, n) => {
      const sampai = k.keluar + henti
      // titik tunggu masih dipakai: hanya terjadi bila tiga kereta satu gate keluar hampir bersamaan
      if (sebelum && sebelum.lanjut + 3 > sampai) return
      let lanjut = Math.max(sampai, sebelum ? sebelum.pulang + 3 : 0)
      for (const d of JADWAL_GATE[gate]!) if (lanjut + maju + LAMA_MIN + kembali + 5 > d && lanjut + maju < d + GANTI_PESAWAT) lanjut = d + GANTI_PESAWAT
      const tiba = lanjut + maju, terbang = JADWAL_GATE[gate]!.find((d) => d > tiba) ?? Infinity
      let pulang = Math.max(tiba + LAMA_MIN, Math.min(tiba + LAMA_MAKS, terbang - kembali - 5, (urut[n + 1]?.keluar ?? Infinity) + henti - 6))
      if (gate) {
        const papas = (p: number) => urut.some((q) => Math.abs(p + POTONG.pulang / LAJU_KERETA - q.keluar - POTONG.pergi / LAJU_KERETA) < 4)
        const semula = pulang
        while (papas(pulang) && pulang > tiba + LAMA_MIN) pulang -= 1
        if (papas(pulang)) { pulang = semula; while (papas(pulang)) pulang += 1 }
      }
      hasil.push(sebelum = { gate, keluar: k.keluar, lanjut, tiba, pulang })
    })
  }
  return hasil.sort((a, b) => a.keluar - b.keluar)
}
const simpanan = new WeakMap<Rekaman, Perjalanan[]>()
export function perjalananRekaman(r: Rekaman): Perjalanan[] {
  let p = simpanan.get(r)
  if (!p) simpanan.set(r, (p = susunPerjalanan(jadwalKoper(r).kereta.filter((k) => Number.isFinite(k.berangkat)).map((k) => {
    const b = denah.kereta[k.cabang]!, turun = PINTU_TIMUR[1] - (b.z0 + b.z1) / 2, jauh = PINTU_TIMUR[0] - (b.x0 + b.x1) / 2 - SAMBUNG
    return { gate: k.cabang % 2, keluar: k.berangkat + (turun + jauh) / LAJU_KERETA }
  }))))
  return p
}
/** Jarak traktor dari pintu; lebih dari panjang rute = sedang pulang; NaN = tidak tampak. */
export function jarakKereta(p: Perjalanan, t: number): number {
  const L = RUTE[p.gate]!.panjang
  if (t < p.keluar || t > p.pulang + (RUTE_PULANG[p.gate]!.panjang + SAMBUNG) / LAJU_KERETA) return NaN
  return t < p.pulang ? jarakPergi(p, L, t) : L + (t - p.pulang) * LAJU_KERETA
}
/** Letak kendaraan ke-i (0 traktor) bila traktornya di jarak d; nilai balik = larut 0..1. */
export function titikKereta(p: Perjalanan, d: number, i: number, keluar: Titik): number {
  const L = RUTE[p.gate]!.panjang, s = d - i * SAMBUNG
  if (s < 0) return 1
  if (s <= L) { RUTE[p.gate]!.titik(s, keluar); return 0 }
  const r = RUTE_PULANG[p.gate]!, sisa = r.panjang - (s - L)
  if (sisa <= 0) return 1
  r.titik(s - L, keluar)
  return sisa < 3 ? 1 - sisa / 3 : 0
}
/** Ban pemuat merapat (0) atau mundur dari pesawat (1). */
export function mundurPemuat(gate: number, t: number): number {
  let k = 0
  for (const d of JADWAL_GATE[gate]!) k = Math.max(k, Math.min(mulus(d - 25, d - 8, t), 1 - mulus(d + SIAP_LAGI, d + SIAP_LAGI + 17, t)))
  return k
}

// ---------- garbarata ----------
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** Garis tengah garbarata (tinggi lantai di y): titik akhir digeser supaya masuk ke punggung kepala, bukan ke badan pesawat. */
export function garisGarbarata(g: number): Vector3[] {
  const p = denah.garbarata[g]!, akhir = p[p.length - 1]!
  const semua = [...p.slice(0, -1).map(([x, z]) => [x, z] as const), [akhir[0], PZ[g]! + SETENGAH_BADAN + MUKA_KEPALA + 1.45] as const], jarak = [0]
  for (let i = 1; i < semua.length; i++) jarak.push(jarak[i - 1]! + Math.hypot(semua[i]![0] - semua[i - 1]![0], semua[i]![1] - semua[i - 1]![1]))
  // turun merata sejak pintu gate; ujungnya 10 cm di atas lantai kepala (ada pelat ambang), sehingga landainya 1:11,6
  const L = jarak[jarak.length - 1]!
  return semua.map(([x, z], i) => v3(x, Y_LANTAI2 + (AMBANG + 0.1 - Y_LANTAI2) * (jarak[i]! / L), z))
}
/** Satu potong lorong: lantai, atap, dinding berjendela, dan rusuk. */
function lorong(p: Penyusun, a: Vector3, b: Vector3, lebar: number, tinggi: number) {
  const d = b.clone().sub(a), L = d.length(), x = d.normalize(), z = x.clone().cross(v3(0, 1, 0)).normalize(), y = z.clone().cross(x), m = new Matrix4().makeBasis(x, y, z).setPosition(a), h = lebar / 2, n = Math.max(1, Math.round(L / 2.4))
  p.bulat('#F7F9FA', 0, L, -0.3, 0.02, -h - 0.04, h + 0.04, 0.05, 1, { m }); p.bulat('#FFFFFF', 0, L, tinggi - 0.2, tinggi, -h - 0.06, h + 0.06, 0.08, 2, { m })
  for (const s of [-1, 1]) {
    p.kotak('#FFFFFF', 0, L, 0, 0.85, s * h - 0.05, s * h + 0.05, { m }); p.kotak('#9FC6DF', 0, L, 0.85, tinggi - 0.45, s * h - 0.02, s * h + 0.02, { m, kasar: 0.12, tint: BENDA.kaca }); p.kotak('#FFFFFF', 0, L, tinggi - 0.45, tinggi - 0.15, s * h - 0.05, s * h + 0.05, { m })
    p.kotak('#6EC6F0', 0, L, 0.62, 0.76, s * h - 0.06, s * h + 0.06, { m })
    for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.05, Math.max(0.05, (i * L) / n)); p.kotak('#FFFFFF', u - 0.05, u + 0.05, 0, tinggi - 0.1, s * h - 0.08, s * h + 0.08, { m }) }
    for (let i = 0; i < n * 2; i++) { const u = ((i + 0.5) * L) / (n * 2); p.kotak('#C3CED4', u - 0.012, u + 0.012, 0.05, 0.58, s * h - 0.056, s * h + 0.056, { m }) }
  }
  for (let i = 1; i < n; i++) { const u = (i * L) / n; p.kotak('#E9EEF0', u - 0.03, u + 0.03, tinggi, tinggi + 0.03, -h, h, { m }) }
  p.kotak('#C3CED4', 0.2, L - 0.2, tinggi, tinggi + 0.09, h * 0.35, h * 0.35 + 0.18, { m })
}
export const buatGarbarata = rakit('apron.garbarata', (): { tetap: BufferGeometry; ikut: BufferGeometry } => {
  const p = new Penyusun(), q = new Penyusun(); q.dasar = new Matrix4().makeTranslation(0, -Y_LANTAI2, 0)
  for (const g of [0, 1]) {
    const [a, b, c, e] = garisGarbarata(g) as [Vector3, Vector3, Vector3, Vector3], arah = Math.sign(c.z - b.z)
    lorong(q, a.clone().setX(a.x + 0.45), b.clone().setX(b.x + 1.35), 2.8, 2.8)
    const mula = b.clone(); mula.z += arah * 1.45
    lorong(p, mula, c, 2.7, 2.72)
    // rotunda di belokan, tiang, dan dua tahap teleskop
    p.tabung('#F7F9FA', c.x, c.z, c.y - 0.45, c.y + 0.02, 2.05, 2.05, 28); p.tabung('#9FC6DF', c.x, c.z, c.y, c.y + 2.5, 1.86, 1.86, 28, { kasar: 0.12, tint: BENDA.kaca }); p.tabung('#FFFFFF', c.x, c.z, c.y, c.y + 0.85, 1.92, 1.92, 28); p.tabung('#FFFFFF', c.x, c.z, c.y + 2.45, c.y + 2.95, 2.1, 1.95, 28)
    for (let i = 0; i < 12; i++) { const u = (i * Math.PI) / 6, x = c.x + Math.cos(u) * 1.88, z = c.z + Math.sin(u) * 1.88; p.kotak('#FFFFFF', x - 0.05, x + 0.05, c.y, c.y + 2.6, z - 0.05, z + 0.05) }
    const tengah = c.clone().lerp(e, 0.52)
    lorong(p, c, c.clone().lerp(e, 0.58), 2.95, 2.9); lorong(p, tengah, e, 2.55, 2.55)
    for (const [t, r] of [[c, 0.55], [mula.clone().setZ(mula.z + arah * 1.2), 0.32]] as const) { p.tabung('#FFFFFF', t.x, t.z, 0, t.y - 0.3, r, r * 0.85, 20, { ao: 0.75 }); p.tabung('#EEF2F4', t.x, t.z, 0, 0.3, r + 0.4, r + 0.35, 20, { tint: BENDA.beton }); p.tabung('#FFCB52', t.x, t.z, 0.3, 1.1, r + 0.05, r + 0.05, 20) }
  }
  return { tetap: p.jadi('garbarata'), ikut: q.jadi('garbarata-pangkal') }
})

// ---------- muka dan perabot apron ----------
const SEGMEN: Record<string, string> = { '1': 'bc', '2': 'abged' }
function angka(p: Penyusun, s: string, x: number, z: number, u: number, y: number) {
  const b = u * 0.28, g = { a: [-u / 2, u / 2, -u, -u + b], b: [u / 2 - b, u / 2, -u, 0], c: [u / 2 - b, u / 2, 0, u], d: [-u / 2, u / 2, u - b, u], e: [-u / 2, -u / 2 + b, 0, u], g: [-u / 2, u / 2, -b / 2, b / 2] } as Record<string, number[]>
  for (const k of SEGMEN[s]!) { const q = g[k]!; p.rata('#2F8FCB', x + q[0]!, x + q[1]!, z + q[2]!, z + q[3]!, y) }
}
export const buatMuka = rakit('apron.muka', (): BufferGeometry => {
  const p = new Penyusun(), y = Y_APRON, m = y + 0.012, kuning = '#FFC23D', putih = '#FFFFFF', koral = '#E08573', biru = '#71BBE8'
  p.rata(putih, A.x0, A.x1, A.z0, A.z1, y, { tint: MUKA.beton })
  p.jenis = MUKA.marka
  // jalan layanan sejajar terminal
  p.rata(putih, A.x0 + 0.6, A.x0 + 4, A.z0, A.z1, y + 0.004, { tint: MUKA.aspal })
  for (const x of [A.x0 + 0.6, A.x0 + 4]) p.rata(putih, x - 0.06, x + 0.06, A.z0, A.z1, m)
  for (let z = A.z0 + 1; z < A.z1 - 2; z += 4) p.rata(putih, A.x0 + 2.24, A.x0 + 2.36, z, z + 2, m)
  // garis pandu
  const tx = X_MELAJU; p.rata('#7F8E98', tx - 0.2, tx + 0.2, A.z0, A.z1, y + 0.006); p.rata(kuning, tx - 0.1, tx + 0.1, A.z0, A.z1, m)
  PZ.forEach((z, g) => {
    p.rata('#7F8E98', HIDUNG - 0.5, tx - 6, z - 0.17, z + 0.17, y + 0.006); p.rata(kuning, HIDUNG - 0.5, tx - 6, z - 0.09, z + 0.09, m)
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI / 2, b = ((i + 1) / 10) * Math.PI / 2; for (const s of g ? [-1] : [1, -1]) if (s > 0) p.garis(kuning, tx - 6 + 6 * Math.sin(a), z + 6 - 6 * Math.cos(a), tx - 6 + 6 * Math.sin(b), z + 6 - 6 * Math.cos(b), 0.18, m); else p.garis(kuning, tx - 6 + 6 * Math.sin(b), z - 6 + 6 * Math.cos(b), tx - 6 + 6 * Math.sin(a), z - 6 + 6 * Math.cos(a), 0.18, m) }
    p.rata(kuning, HIDUNG + 4.5, HIDUNG + 4.75, z - 1.6, z + 1.6, m); p.rata(kuning, HIDUNG - 0.6, HIDUNG - 0.4, z - 1, z + 1, m)
    // batas aman mengikuti bentuk pesawat, putus-putus
    const S = denah.pesawat.bentang / 2 + 1.8, x0 = HIDUNG - 1.4, x1 = HIDUNG + PANJANG + 1.6, batas = [[x0, 2.6], [HIDUNG + 11, 6.5], [HIDUNG + 18, S], [HIDUNG + 24, S], [x1 - 6, 8], [x1, 6.8]] as const
    for (const s of [-1, 1]) for (let i = 0; i < batas.length; i++) {
      const a = batas[i]!, b = batas[i + 1] ?? ([x1, 0] as const), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.floor(L / 1.6))
      for (let k = 0; k < n; k++) { const u = k / n, v = (k + 0.62) / n, z0 = z + s * (a[1] + (b[1] - a[1]) * u), z1 = z + s * (a[1] + (b[1] - a[1]) * v); if (Math.min(z0, z1) > A.z0 + 0.3) p.garis(koral, a[0] + (b[0] - a[0]) * u, z0, a[0] + (b[0] - a[0]) * v, z1, 0.14, m) }
    }
    p.garis(koral, x0, z - 2.6, x0, z + 2.6, 0.14, m)
    angka(p, String(g + 1), HIDUNG + 5, z + 17.6, 1.7, m)
  })
  // tempat alat
  const pz = PZ[0]! + 25
  p.rata(biru, A.x0 + 6.5, A.x0 + 19.1, pz - 0.08, pz + 0.08, m); p.rata(biru, A.x0 + 6.5, A.x0 + 19.1, pz + 6, pz + 6.16, m)
  for (let i = 0; i <= 4; i++) p.rata(biru, A.x0 + 6.5 + i * 3 - 0.08, A.x0 + 6.5 + i * 3 + 0.08, pz, pz + 6, m)
  // jalur kereta koper: menyambung pita koper di lantai 1 (lebar, warna, dan panah yang sama), dari pintu timur sampai ujung ban pemuat
  const PITA = 0.6, ym = m + 0.004
  const T: Titik = { x: 0, z: 0, arah: 0 }
  RUTE.forEach((r, g) => {
    // sampai belokan pertama gate 2 memakai pita gate 1
    const mula = g ? X_LAYANAN - TAPAK.x - JARI_BELOK : 0.4
    for (let i = 1, d = 0; i < r.titikSudut.length; i++) {
      const [ax, az] = r.titikSudut[i - 1]!, [bx, bz] = r.titikSudut[i]!, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, a = Math.max(0, mula - d), e = i < r.titikSudut.length - 1 ? 0.04 : 0
      if (a < L - 1e-6) p.garis('#FFCB52', ax + ux * a, az + uz * a, bx + ux * e, bz + uz * e, PITA, ym, { tint: MUKA.polos })
      d += L
    }
    for (let d = mula + 2; d < r.panjang - 1; d += 3) {
      r.titik(d, T); const ux = Math.cos(T.arah), uz = -Math.sin(T.arah)
      for (const s of [-1, 1]) p.garis('#8A5A00', T.x - ux * 0.16 - uz * s * 0.16, T.z - uz * 0.16 + ux * s * 0.16, T.x, T.z, 0.08, ym + 0.004, { tint: MUKA.polos })
    }
  })
  // kotak larangan parkir di kaki garbarata dan tutup hidran bahan bakar
  for (const z of PZ) {
    const x0 = A.x0 + 5.2, x1 = HIDUNG - 2.4, a = z + 4.6, b = z + 9
    for (const [q, r, s, t] of [[x0, x1, a, a + 0.12], [x0, x1, b, b + 0.12], [x0, x0 + 0.12, a, b], [x1 - 0.12, x1, a, b + 0.12]] as const) if (x1 > x0) p.rata('#DB4A36', q, r, s, t, m)
    for (const s of [-1, 1]) { p.rata('#FFCB52', HIDUNG + 14, HIDUNG + 15.1, z + s * 9.4 - 0.55, z + s * 9.4 + 0.55, m); p.rata('#73899A', HIDUNG + 14.2, HIDUNG + 14.9, z + s * 9.4 - 0.35, z + s * 9.4 + 0.35, m + 0.004) }
  }
  susunMarkaKargo(p, m)
  return p.jadi('muka-apron')
})
/** Truk bahan bakar, tangga, peti muatan, dan lampu sorot. */
export const buatPerabot = rakit('apron.perabot', (): BufferGeometry => {
  const p = new Penyusun(), y = Y_APRON
  const roda = (x: number, z: number, r: number, m: Matrix4) => {
    const bundar = (k: number) => Array.from({ length: 18 }, (_, i) => [x + k * Math.cos((i / 18) * 6.283), r + k * Math.sin((i / 18) * 6.283)] as const)
    p.sayat('#2B3940', bundar(r), 0.3, 0.04, 1, { m }, z); p.sayat('#EBF0F4', bundar(r * 0.55), 0.33, 0.01, 1, { m }, z); p.sayat('#8FA1AD', bundar(r * 0.2), 0.36, 0.01, 1, { m }, z)
  }
  const pz = PZ[0]! + 28
  { // truk bahan bakar
    const m = new Matrix4().makeRotationY(Math.PI / 2).setPosition(A.x0 + 17.6, y, pz + 0.6)
    p.bulat('#FFFFFF', 2.2, 4, 0.5, 2.5, -1.15, 1.15, 0.18, 3, { m, kasar: 0.3 }); p.bulat('#2B5D8A', 3, 4.03, 1.5, 2.25, -1.17, 1.17, 0.08, 2, { m, kasar: 0.15 }); p.kotak('#8FA1AD', -3.9, 2.4, 0.55, 0.8, -0.9, 0.9, { m, bawah: true })
    // gril, lampu, kaca depan, spion, tangga, selang, dan pelat
    p.kotak('#2B3940', 4, 4.02, 0.75, 1.15, -0.6, 0.6, { m }); for (const s of [-0.9, 0.9]) { p.kotak('#FFFFFF', 4, 4.03, 0.8, 1, s - 0.16, s + 0.16, { m, menyala: 0.7 }); p.batang('#2B3940', v3(3.95, 1.9, s * 1.25), v3(3.95, 1.9, s * 1.5), 0.03, 0.03, 5, { m }); p.kotak('#2B3940', 3.88, 4, 1.6, 2.15, s * 1.62 - 0.05, s * 1.62 + 0.05, { m, bawah: true }) }
    p.kotak('#F9FCFD', 4.02, 4.04, 0.56, 0.68, -0.25, 0.25, { m }); p.tabung('#EBF0F4', -1, 0, 2.66, 2.78, 0.35, 0.35, 16, { m }); p.kotak('#8FA1AD', -3.4, 1.5, 2.7, 2.74, -0.36, 0.36, { m }); for (const s of [-0.36, 0.36]) p.batang('#EBF0F4', v3(-3.4, 3.05, s), v3(1.5, 3.05, s), 0.02, 0.02, 5, { m }); for (let i = 0; i < 6; i++) for (const s of [-0.36, 0.36]) p.batang('#EBF0F4', v3(-3.4 + i * 0.98, 2.7, s), v3(-3.4 + i * 0.98, 3.05, s), 0.02, 0.02, 5, { m })
    p.kotak('#73899A', -1.6, 1.2, 0.35, 0.95, 0.75, 1.12, { m, bawah: true }); for (let i = 0; i < 4; i++) p.kotak('#EBF0F4', -1.45 + i * 0.68, -0.95 + i * 0.68, 0.45, 0.85, 1.12, 1.14, { m })
    const cin = [[-3.9, 0.02], [-3.85, 0.8], [-3.6, 1], [1.7, 1], [1.95, 0.8], [2, 0.02]].map(([x, k]) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return v3(x!, 1.75 + Math.sin(a) * 0.95 * k!, -Math.cos(a) * 1.15 * k!) }))
    p.cincin(cin, '#FFFFFF', { m, kasar: 0.3 }); p.kotak('#6EC6F0', -3.4, 1.5, 1.66, 1.84, -1.17, 1.17, { m }); for (const x of [-3, -1.9, 3.1]) for (const s of [-0.95, 0.95]) roda(x, s, 0.48, m)
  }
  { // tangga penumpang bergerak
    const m = new Matrix4().makeRotationY(-Math.PI / 2).setPosition(A.x0 + 8, y, pz)
    p.bulat('#FFFFFF', -2.4, 2.4, 0.5, 0.95, -0.95, 0.95, 0.1, 2, { m }); for (const x of [-1.7, 1.7]) for (const s of [-0.8, 0.8]) roda(x, s, 0.36, m)
    for (let i = 0; i < 14; i++) p.kotak('#EBF0F4', -2.3 + i * 0.32, -1.96 + i * 0.32, 0.95 + i * 0.18, 1.02 + i * 0.18, -0.75, 0.75, { m, bawah: true })
    // induk tangga di kedua sisi, bordes, pagar berjeruji, dan rangka silang yang berdiri di atas badan mobilnya
    p.kotak('#EBF0F4', 2.15, 3.05, 3.3, 3.4, -0.8, 0.8, { m, bawah: true })
    for (const s of [-0.8, 0.8]) {
      p.sayat('#6EC6F0', [[-2.45, 0.8], [-2.1, 0.8], [2.35, 3.22], [3.05, 3.22], [3.05, 3.42], [2.2, 3.42], [-2.45, 1.02]], 0.08, 0.01, 1, { m }, s)
      const tegak = (x: number) => 1 + Math.min(2.4, Math.max(0, (x + 2.3) * 0.5333))
      for (const x of [-2.3, -1.2, -0.1, 1, 2.2, 3]) p.batang('#8FA1AD', v3(x, tegak(x), s), v3(x, tegak(x) + 0.95, s), 0.025, 0.025, 5, { m })
      for (const k of [0.5, 0.95]) { p.batang('#6EC6F0', v3(-2.3, 1 + k, s), v3(2.2, 3.4 + k, s), 0.035, 0.035, 6, { m }); p.batang('#6EC6F0', v3(2.2, 3.4 + k, s), v3(3, 3.4 + k, s), 0.035, 0.035, 6, { m }) }
      for (const [x, y1] of [[0.1, 2.05], [2.25, 3.25]] as const) p.batang('#8FA1AD', v3(x, 0.9, s * 0.95), v3(x, y1, s * 0.95), 0.05, 0.05, 6, { m })
      p.batang('#8FA1AD', v3(0.1, 0.95, s * 0.95), v3(2.25, 2.9, s * 0.95), 0.035, 0.035, 5, { m }); p.batang('#8FA1AD', v3(2.25, 0.95, s * 0.95), v3(0.1, 1.95, s * 0.95), 0.035, 0.035, 5, { m })
    }
    for (const k of [1.4, 3.1]) p.batang('#8FA1AD', v3(2.25, k, -0.76), v3(2.25, k, 0.76), 0.035, 0.035, 5, { m })
  }
  for (let i = 0; i < 2; i++) { // peti muatan
    const x = A.x0 + 11.1 + i * 3
    p.kotak('#8FA1AD', x - 0.95, x + 0.95, y + 0.25, y + 0.42, pz - 1.3, pz + 1.3, { bawah: true }); p.sayat(i === 1 ? '#C8E0EF' : '#FCFEFF', [[x - 0.85, y + 0.44], [x + 0.55, y + 0.44], [x + 0.88, y + 0.8], [x + 0.88, y + 2], [x - 0.85, y + 2]], 2.3, 0.05, 2, { kasar: 0.35 }, pz)
    for (const q of [-1.16, 1.16]) for (const u of [-0.62, -0.2, 0.22, 0.62]) p.kotak('#B4C0C6', x + u - 0.015, x + u + 0.015, y + 0.5, y + 1.94, pz + q - 0.005, pz + q + 0.005)
    for (const q of [-0.55, 0, 0.55]) p.kotak('#B4C0C6', x - 0.82, x + 0.85, y + 2, y + 2.012, pz + q - 0.015, pz + q + 0.015); p.kotak('#6EC6F0', x - 0.86, x - 0.85, y + 1.3, y + 1.65, pz - 0.6, pz + 0.6)
    for (const s of [-0.9, 0.9]) p.kotak('#2B3940', x - 0.8, x + 0.8, y, y + 0.26, pz + s - 0.1, pz + s + 0.1)
  }
  for (const { x, z } of LAMPU_SOROT) {
    p.tabung('#EEF2F4', x, z, y, y + 0.5, 0.5, 0.4, 14); p.tabung('#F7F9FA', x, z, y + 0.5, 15, 0.22, 0.12, 12); p.tabung('#FFFFFF', x, z, 14.9, 15.15, 0.9, 0.9, 18)
    for (let i = 0; i < 6; i++) { const m = new Matrix4().makeRotationY((i * Math.PI) / 3).setPosition(x, 14.8, z); p.bulat('#FFFFFF', 0.6, 1.2, -0.2, 0.15, -0.22, 0.22, 0.05, 1, { m }); p.kotak('#FFF6DC', 0.68, 1.12, -0.23, -0.19, -0.17, 0.17, { m, bawah: true, menyala: 0.6 }) }
  }
  susunGudang(p, y)
  return p.jadi('perabot-apron')
})
const PANJANG_BAN = 9, NAIK_BAN = 1.75, SUDUT_BAN = Math.atan2(NAIK_BAN, PANJANG_BAN), Z_BAN = SETENGAH_BADAN - 0.45, Y_BAN = 0.85
/** Mobil ban pemuat. Titik nol = ujung atas ban di pintu perut, memanjang ke +z. */
function buatPemuat(): BufferGeometry {
  const p = new Penyusun(), L = Math.hypot(PANJANG_BAN, NAIK_BAN), m = new Matrix4().makeRotationX(SUDUT_BAN).setPosition(0, Y_BAN + NAIK_BAN, 0)
  p.bulat('#FFFFFF', -0.52, 0.52, -0.22, -0.02, 0, L, 0.05, 2, { m, kasar: 0.35 }); p.kotak('#4A5A64', -0.36, 0.36, -0.02, 0.01, 0.04, L - 0.04, { m })
  for (const s of [-0.45, 0.45]) { p.kotak('#6EC6F0', s - 0.05, s + 0.05, -0.02, 0.1, 0, L, { m }); if (s < 0) { for (let u = 0.7; u < L; u += 1.2) p.batang('#EBF0F4', new Vector3(s, 0.1, u), new Vector3(s, 0.85, u), 0.022, 0.022, 6, { m }); p.batang('#EBF0F4', new Vector3(s, 0.85, 0.7), new Vector3(s, 0.85, L - 0.4), 0.025, 0.025, 6, { m }) } }
  for (let u = 0.4; u < L; u += 0.8) p.kotak('#74858F', -0.36, 0.36, 0.01, 0.018, u - 0.03, u + 0.03, { m })
  // badan mobil dan kabin
  p.bulat('#FFFFFF', -0.85, 0.85, 0.32, 0.78, 4.6, 9.1, 0.1, 2, { kasar: 0.35 }); p.bulat('#FFCB52', -0.87, 0.87, 0.42, 0.54, 4.8, 8.9, 0.04, 1)
  p.bulat('#FFFFFF', 0.55, 1.35, 0.32, 1, 7, 8.6, 0.1, 2, { kasar: 0.35 }); p.bulat('#2F8FCB', 0.68, 1.22, 0.95, 1.12, 7.4, 7.9, 0.05, 1); p.bulat('#2F8FCB', 0.68, 1.22, 1, 1.55, 7.9, 8.05, 0.05, 1)
  for (const x of [-0.74, 0.74]) for (const z of [5.3, 8.3]) p.sayat('#2B3940', Array.from({ length: 16 }, (_, i) => [z + 0.34 * Math.cos((i / 16) * 6.283), 0.34 + 0.34 * Math.sin((i / 16) * 6.283)] as const), 0.26, 0.03, 1, { m: new Matrix4().set(0, 0, 1, x, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1) })
  p.batang('#8FA1AD', new Vector3(-0.4, 0.7, 4.8), new Vector3(-0.4, 1.8, 3.6), 0.05, 0.05, 6); p.batang('#8FA1AD', new Vector3(0.4, 0.7, 4.8), new Vector3(0.4, 1.8, 3.6), 0.05, 0.05, 6)
  return p.jadi('pemuat')
}
/** Yang hanya ada selama pesawat dilayani: pintu perut terbuka (lubang gelap mengikuti lengkung badan, daun pintu terangkat), kerucut, dan ganjal roda. Titik nol = sumbu badan. */
export function buatPintuPerut(): BufferGeometry {
  const p = new Penyusun(), y = 3.9, busur = (r: number, a: number) => [y + r * Math.sin(a), r * Math.cos(a)] as const
  const kulit = (w: string, r: number, x0: number, x1: number, a0: number, a1: number) => { for (let i = 0; i < 6; i++) { const [y0, z0] = busur(r, a0 + ((a1 - a0) * i) / 6), [y1, z1] = busur(r, a0 + ((a1 - a0) * (i + 1)) / 6); p.segi4(w, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]) } }
  kulit('#EBF0F4', SETENGAH_BADAN + 0.015, -1.02, 1.02, -0.86, -0.1); kulit('#33424B', SETENGAH_BADAN + 0.025, -0.9, 0.9, -0.8, -0.16)
  p.bulat('#FFFFFF', -0.9, 0.9, 3.52, 3.6, 1.95, 3.05, 0.03, 1)
  const h = HIDUNG - X_PERUT, kerucut = (x: number, z: number) => { p.kotak('#DB4A36', x - 0.2, x + 0.2, 0, 0.04, z - 0.2, z + 0.2); p.tabung('#DB4A36', x, z, 0.04, 0.7, 0.15, 0.03, 10); p.tabung('#FFFFFF', x, z, 0.3, 0.45, 0.112, 0.08, 10) }
  for (const s of [-1, 1]) {
    kerucut(h + 20.8, s * 17.6); kerucut(h + 10.4, s * 5.8)
    for (const d of [-0.75, 0.75]) p.kotak('#FFCB52', h + 17.4 + d - 0.12, h + 17.4 + d + 0.12, 0, 0.2, s * 2.9 - 0.5, s * 2.9 + 0.5)
  }
  kerucut(h + PANJANG + 0.8, 0)
  return p.jadi('pintu-perut')
}
/** Traktor pendorong pesawat: rendah, berat, terbuka, dengan batang dorong yang ujungnya di roda hidung. Bayangannya bidang gelap di bawahnya, supaya cukup satu panggilan gambar. */
export function buatPendorong(): BufferGeometry {
  const p = new Penyusun(), biru = '#2F8FCB', gelap = '#2B3940'
  p.rata('#A3B0B8', -1.95, 1.95, -0.95, 1.35, 0.025, { kasar: 1 }); p.rata('#A3B0B8', 1.9, BATANG, -0.02, 0.3, 0.025, { kasar: 1 })
  p.bulat('#FFFFFF', -1.9, 1.9, 0.3, 0.82, -1, 1, 0.12, 1, { kasar: 0.35 }); p.kotak('#FFCB52', -1.905, 1.905, 0.46, 0.58, -1.005, 1.005); p.bulat('#FFFFFF', 0.35, 1.8, 0.75, 1.02, -0.95, 0.95, 0.1, 1, { kasar: 0.35 })
  p.bulat(biru, -0.75, -0.2, 0.78, 0.95, -0.3, 0.3, 0.06, 1); p.bulat(biru, -0.86, -0.72, 0.85, 1.4, -0.3, 0.3, 0.05, 1)
  p.batang(gelap, new Vector3(0.45, 0.95, 0), new Vector3(0.05, 1.24, 0), 0.025, 0.025, 6); p.batang(gelap, new Vector3(0.03, 1.21, 0), new Vector3(0.06, 1.26, 0), 0.17, 0.17, 12)
  p.tabung('#EBF0F4', -1.7, 0.8, 0.8, 1.75, 0.03, 0.03, 6); p.bulat('#FF9F2E', -1.79, -1.61, 1.72, 1.9, 0.71, 0.89, 0.08, 1, { menyala: 0.6 })
  for (const s of [-0.66, 0.66]) { p.kotak('#FFF6DC', 1.895, 1.915, 0.62, 0.76, s - 0.14, s + 0.14, { menyala: 0.6 }); p.kotak('#DB4A36', -1.915, -1.895, 0.62, 0.74, s - 0.12, s + 0.12) }
  for (const x of [-1.15, 1.15]) for (const s of [-0.88, 0.88]) for (const [w, r, t] of [[gelap, 0.42, 0.32], ['#EBF0F4', 0.22, 0.36]] as const) p.batang(w, new Vector3(x, 0.42, s - t / 2), new Vector3(x, 0.42, s + t / 2), r, r, 16)
  // batang dorong
  p.batang('#FFCB52', new Vector3(1.85, 0.42, 0), new Vector3(BATANG - 0.35, 0.34, 0), 0.06, 0.06, 8); p.kotak(gelap, BATANG - 0.4, BATANG - 0.25, 0.26, 0.42, -0.32, 0.32, { bawah: true })
  for (const s of [-0.28, 0.28]) p.kotak(gelap, BATANG - 0.3, BATANG + 0.02, 0.29, 0.38, s - 0.035, s + 0.035, { bawah: true })
  dudukkan(p, -0.48, 0.98, 0)
  return p.jadi('pendorong')
}
function buatKoperNaik(): BufferGeometry {
  const p = new Penyusun(), m = new Matrix4().makeRotationX(SUDUT_BAN)
  p.bulat('#FFFFFF', -0.24, 0.24, 0.02, 0.32, -0.36, 0.36, 0.06, 2, { m, tint: 1 }); for (const z of [-0.2, 0.2]) p.kotak('#4A5A64', -0.245, 0.245, 0.02, 0.325, z - 0.02, z + 0.02, { m }); p.bulat('#4A5A64', -0.09, 0.09, 0.14, 0.2, 0.35, 0.41, 0.02, 1, { m })
  return p.jadi('koper-naik')
}
/** Bentuk sederhana selama model belum termuat atau bila berkasnya hilang. */
function pesawatCadangan(): BufferGeometry {
  const p = new Penyusun(), n = 24, cin = [[0, 0.05, 3.3], [0.6, 0.8, 3.4], [2, 1.5, 3.7], [5, 1.98, 3.9], [26, 1.98, 3.9], [32, 1.3, 4.5], [37.6, 0.25, 5]].map(([x, r, y]) => Array.from({ length: n }, (_, i) => v3(x!, y! + Math.sin((i / n) * 6.283) * r!, -Math.cos((i / n) * 6.283) * r!)))
  p.kasar = 0.25; p.cincin(cin, '#FFFFFF')
  for (const s of [-1, 1]) { const q = [[12.5, 3, s * 1.7], [20.5, 4.2, s * 17.9], [22, 4.2, s * 17.9], [19, 3, s * 1.7]] as const; if (s > 0) p.segi4('#F9FCFD', q[0], q[1], q[2], q[3]); else p.segi4('#F9FCFD', q[3], q[2], q[1], q[0]) }
  p.sayat('#6EC6F0', [[30, 5], [34.5, 11.6], [37, 11.6], [36, 5]], 0.35, 0.08)
  return p.jadi('pesawat')
}
/**
 * Yang lewat di luar tepi utara dan selatan maket larut dalam beberapa meter pertama, titik demi titik; bayangannya berhenti tepat di tepi.
 * Memakai fungsi larut yang sama dengan bahanLarut.
 */
function potongTepi<M extends Material>(m: M, bayangan: boolean): M {
  const lama = m.onBeforeCompile, kunci = m.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-tepi`
  m.onBeforeCompile = (sh, r) => {
    lama.call(m, sh, r)
    // bahan bayangan sudah menghitung letak dunianya; pesawat menghitungnya di sini
    sh.vertexShader = 'varying vec2 vTepi;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>\nvTepi = ${bayangan ? 'dunia.xz' : '( modelMatrix * instanceMatrix * vec4( transformed, 1. ) ).xz'};`)
    const uji = bayangan ? `if ( abs( vTepi.y ) > ${A.z1.toFixed(1)} || vTepi.x > ${A.x1.toFixed(1)} ) discard;`
      : `float luar = ( abs( vTepi.y ) - ${A.z1.toFixed(1)} ) / 3.5; if ( luar > .004 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) < luar ) discard;`
    sh.fragmentShader = 'varying vec2 vTepi;\n' + sh.fragmentShader.replace('void main() {', `void main() {\n${uji}`)
  }
  return m
}
const MAKS_KERETA = 6, KOPER_NAIK = 5, JEDA_NAIK = PANJANG_BAN / KOPER_NAIK, LAJU_NAIK = 0.5
function kotakCadangan(nama: string, warna: string): BufferGeometry { const p = new Penyusun(); p.bulat(warna, -1.2, 1.2, 0.3, 1.2, -0.7, 0.7, 0.1, 2); return p.jadi(nama) }

export const buatApron: PembuatBagian = (alat) => {
  const akar = new Group(); akar.name = 'apron'
  const milik = new Set<BufferGeometry>(), luar = pinjamBahanLuar(alat), larut = bahanLarut(alat, 'pesawat'), badan = potongTepi(rincikan(bahanLarut(alat, 'pesawat'), 'pesawat-luar', RINCI_PESAWAT), false), gelap = potongTepi(buatBahanBayangan({ kaki: '#96A4AD', ujung: '#B7C3CA', tinggi: 9, angkat: 0.02 }), true)
  const dinding = luar.benda, g = buatGarbarata(), pasang = (q: BufferGeometry, b: Mesh['material']) => { milik.add(q); const m = new Mesh(q, b); m.name = q.name; akar.add(m); return m }
  pasang(buatMuka(), luar.muka).renderOrder = 4; pasang(buatPerabot(), dinding); pasang(g.tetap, dinding)
  const pangkal = pasang(g.ikut, dinding)

  // Benda ber-instance: pesawat 2, traktor dan kereta, ban pemuat; masing-masing dengan bayangan rata
  const buat = (nama: string, n: number, q: BufferGeometry, larut: Mesh['material']) => {
    milik.add(q); const la = pasangLarut(q, n), m = new InstancedMesh(q, larut, n), b = new InstancedMesh(q, gelap, n)
    m.name = nama; b.name = `bayangan-${nama}`; m.instanceMatrix.setUsage(DynamicDrawUsage); b.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = b.frustumCulled = false; b.renderOrder = 1; akar.add(m, b)
    return { nama, m, b, la, geo: [q, q, q] }
  }
  const pesawat = buat('pesawat', 2, pesawatCadangan(), badan), traktor = buat('traktor', MAKS_KERETA, kotakCadangan('traktor', '#6EC6F0'), larut), kereta = buat('kereta', MAKS_KERETA * GERBONG, kotakCadangan('kereta', '#FFCB52'), larut), benda = [pesawat, traktor, kereta], pemuat = buat('pemuat', 2, buatPemuat(), larut)
  const pintu = buat('pintu-perut', 2, buatPintuPerut(), larut), naik = buat('koper-naik', 2 * KOPER_NAIK, buatKoperNaik(), larut), pendorong = buat('pendorong', 2, buatPendorong(), larut); for (const x of [pintu, naik, pendorong]) akar.remove(x.b)
  for (let i = 0; i < 2 * KOPER_NAIK; i++) naik.m.setColorAt(i, new Color(['#2F8FCB', '#2B5D8A', '#FFFFFF', '#6EC6F0', '#73899A'][(i * 3) % 5]!))
  // Muatan kargo berjalan menurut detik suasana: berhenti saat dijeda dan saat gerak dikurangi. Truk memudar di tepi maket seperti pesawat.
  const lewat = potongTepi(bahanLarut(alat, 'pesawat'), false), K = letakKargoAwal(), truk = buat('truk-kargo', 1, buatTrukKargo(), lewat), forklift = buat('forklift-kargo', 1, buatForkliftKargo(), larut), garpu = buat('garpu-kargo', 1, buatGarpuKargo(), larut), peti = buat('peti-kargo', N_PETI + 1, buatPetiKargo(), lewat), kargo = [truk, forklift, garpu, peti]
  akar.remove(garpu.b)
  let perjalanan: Perjalanan[] = []
  let lod: 0 | 1 | 2 = 2, mutu = alat.mutu, dibuang = false
  // Pesawat besar di layar, jadi pada tampilan luas pun memakai LOD1
  const pilih = () => { for (const x of benda) { x.m.geometry = x.geo[mutu === 'rendah' ? 2 : x === pesawat && lod === 2 ? 1 : lod]!; x.b.geometry = x.geo[2]! } }
  for (const x of benda) for (const l of [0, 1, 2] as const) void alat.aset.geometri(x.nama, x.nama, l, x === pesawat).then((q) => { if (q && !dibuang) { const s = x === traktor ? beriPengemudi(q) : q.clone(); s.setAttribute('larut', x.la); milik.add(s); x.geo[l] = s; pilih() } })
  const kepala: InstancedMesh[] = []
  void Promise.all([alat.aset.geometri('kepala-garbarata', 'kepala-garbarata', 1, true), alat.aset.geometri('kepala-garbarata', 'kepala-garbarata-kaca', 1, true)]).then((isi) => isi.forEach((q, i) => {
    if (!q || dibuang) return
    const m = new InstancedMesh(q, alat.bahan.ambil(i ? 'kaca' : 'dinding'), 2); m.name = i ? 'kepala-garbarata-kaca' : 'kepala-garbarata'
    for (const k of [0, 1]) tulisMatriks(m, k, denah.garbarata[k]!.at(-1)![0], Y_APRON, PZ[k]! + SETENGAH_BADAN + MUKA_KEPALA, Math.PI / 2)
    m.computeBoundingSphere(); kepala.push(m); akar.add(m)
  }))
  const L: LetakPesawat = { x: 0, z: 0, arah: 0, parkir: true, ada: true }, D: LetakTraktor = { x: 0, z: 0, arah: 0, laju: 0 }, T: Titik = { x: 0, z: 0, arah: 0 }
  const taruh = (x: typeof pesawat, i: number, px: number, pz: number, arah: number, l: number) => {
    tulisMatriks(x.m, i, px, Y_APRON, pz, arah, l < 1 ? 1 : 0); (x.la.array as Float32Array)[i] = l
    // bayangan hilang di tengah peralihan: bahan MIN tidak mengenal alfa
    tulisMatriks(x.b, i, px, Y_APRON, pz, arah, l > 0.5 ? 0 : 1)
  }
  return {
    akar,
    rekaman(r) { perjalanan = perjalananRekaman(r) },
    mutu(m) { mutu = m; pilih() },
    perbarui(b) {
      if (b.lod !== lod) { lod = b.lod; pilih() }
      pangkal.position.y = b.yLantai2; pangkal.visible = b.lihatL2 > 0.5
      for (let k = 0; k < 2; k++) {
        letakPesawat(k, b.t, L); taruh(pesawat, k, L.x, L.z, L.arah, L.ada ? 0 : 1); letakPendorong(k, b.t, D); taruh(pendorong, k, D.x, D.z, D.arah, 0)
        const mundur = mundurPemuat(k, b.t), rapat = mundur === 0 && L.parkir, muat = rapat && perjalanan.some((p) => p.gate === k && b.t > p.tiba + 4 && b.t < p.pulang - 4)
        taruh(pemuat, k, X_PERUT, PZ[k]! + Z_BAN + mundur * 2.5, 0, 0); taruh(pintu, k, X_PERUT, PZ[k]!, 0, L.parkir ? Math.min(1, mundur * 3) : 1)
        for (let i = 0; i < KOPER_NAIK; i++) { const d = (i * JEDA_NAIK + b.t * LAJU_NAIK) % PANJANG_BAN, sisa = PANJANG_BAN - d; tulisMatriks(naik.m, k * KOPER_NAIK + i, X_PERUT, Y_APRON + Y_BAN + (d / PANJANG_BAN) * NAIK_BAN + 0.02, PZ[k]! + Z_BAN + sisa, 0, muat ? Math.min(1, d / 0.4, sisa / 0.3) : 0) }
      }
      let n = 0
      for (const p of perjalanan) {
        const d = jarakKereta(p, b.t); if (Number.isNaN(d) || n >= MAKS_KERETA) continue
        for (let i = 0; i <= GERBONG; i++) { const x = i ? kereta : traktor, l = titikKereta(p, d, i, T); if (l >= 1) taruh(x, n, 0, 0, 0, 1); else taruh(x, n, T.x, T.z, T.arah, l) }
        n++
      }
      letakKargo(b.angin, K)
      taruh(truk, 0, K.truk.x, K.truk.z, K.truk.arah, 0); truk.m.visible = truk.b.visible = K.truk.ada; taruh(forklift, 0, K.forklift.x, K.forklift.z, K.forklift.arah, 0); tulisMatriks(garpu.m, 0, K.forklift.x, Y_APRON + K.garpu, K.forklift.z, K.forklift.arah)
      n = 0; for (const p of K.peti) if (p.ada) { tulisMatriks(peti.m, n, p.x, Y_APRON + p.y, p.z, p.arah); tulisMatriks(peti.b, n++, p.x, Y_APRON + p.y, p.z, p.arah) }
      peti.m.count = peti.b.count = n
      // yang tidak dipakai tidak ikut digambar
      for (const x of [traktor, kereta]) { x.m.count = x.b.count = n * (x === kereta ? GERBONG : 1); x.m.visible = x.b.visible = n > 0 }
      for (const x of [...benda, pemuat, pintu, naik, pendorong, ...kargo]) { x.m.instanceMatrix.needsUpdate = true; x.b.instanceMatrix.needsUpdate = true; x.la.needsUpdate = true }
    },
    buang() { dibuang = true; for (const q of milik) q.dispose(); larut.dispose(); lewat.dispose(); badan.dispose(); luar.lepas(); gelap.dispose(); for (const x of [...benda, pemuat, pintu, naik, pendorong, ...kargo]) { x.m.dispose(); x.b.dispose() } for (const m of kepala) m.dispose(); akar.clear() },
  }
}
