import { cerminkan } from '../pantulan'
import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type Material } from 'three'
import type { Rekaman } from '../../mesin/tipe'
import { buatBahanBayangan } from '../bayangan'
import { tandai } from '../bahan'
import { denah } from '../denah'
import { easeInOutCubic } from '../kamera'
import { garisAntre, type GarisAntre } from '../posisi'
import type { Bingkai, PembuatBagian } from '../tipe'
import { goresan, LAPIS_LANTAI, pita as pitaLantai, RONA, tumpulkan } from './alur-lantai'
import { Bentuk, W } from './gedung'
import { PudarInstans } from './keamanan'

export type Ruas = readonly [x0: number, z0: number, x1: number, z1: number]
type Titik = readonly (readonly [number, number])[]
export interface Susunan { tiang: Float32Array; pita: Float32Array }

const SELA = 0.45, /** ujung pita di dalam belokan mundur sejauh ini, supaya koper yang ikut membelok tidak menyentuh tiangnya */ SELA_DALAM = 0.8, /** pita di luar belokan ke kanan: koper ada di kiri badan, jadi di sisi luar */ SELA_LUAR = 0.62, JARAK_TIANG = 2.1, LAMA = 500

/** Garis di kiri (1) atau kanan (-1) sebuah garis antrean. Ruas panjang berjarak setengah sela antarbaris, ruas pendek di belokan memakai SELA_LUAR atau SELA_DALAM. */
function sejajar(p: Titik, sisi: 1 | -1, jauh: number): Ruas[] {
  const n = p.length - 1, arah: [number, number, number][] = []
  for (let i = 0; i < n; i++) {
    const dx = p[i + 1]![0] - p[i]![0], dz = p[i + 1]![1] - p[i]![1], l = Math.hypot(dx, dz), o = p[i - 1], kanan = o ? (p[i]![0] - o[0]) * dz - (p[i]![1] - o[1]) * dx : 0
    const d = sisi * (l < 3 ? (sisi * kanan > 0 ? SELA_DALAM : kanan > 0 ? SELA_LUAR : SELA) : jauh) // ruas pendek = belokan
    arah.push([(-dz / l) * d, (dx / l) * d, l])
  }
  const q: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    // semua belokan siku, jadi titik potongnya adalah jumlah dua geseran
    const a = arah[i - 1], b = arah[i]
    q.push([p[i]![0] + (a?.[0] ?? 0) + (b?.[0] ?? 0), p[i]![1] + (a?.[1] ?? 0) + (b?.[1] ?? 0)])
  }
  return q.slice(1).map((e, i) => [q[i]![0], q[i]![1], e[0], e[1]] as Ruas)
}

/** Menyatukan ruas segaris yang bertumpuk; dua baris bersebelahan berbagi satu pita. */
export function satukan(ruas: readonly Ruas[]): Ruas[] {
  const garis = new Map<string, { datar: boolean; tetap: number; s: [number, number][] }>()
  for (const [x0, z0, x1, z1] of ruas) {
    const datar = Math.abs(z1 - z0) < 1e-6, tetap = datar ? z0 : x0, a = datar ? x0 : z0, b = datar ? x1 : z1
    if (Math.abs(a - b) < 1e-6) continue
    const k = `${datar}${Math.round(tetap * 100)}`, g = garis.get(k) ?? { datar, tetap, s: [] }
    g.s.push([Math.min(a, b), Math.max(a, b)]); garis.set(k, g)
  }
  const h: Ruas[] = []
  for (const g of garis.values()) {
    g.s.sort((a, b) => a[0] - b[0])
    let [a, b] = g.s[0]!
    const tutup = () => h.push(g.datar ? [a, g.tetap, b, g.tetap] : [g.tetap, a, g.tetap, b])
    for (const s of g.s.slice(1)) { if (s[0] <= b + 0.01) b = Math.max(b, s[1]); else { tutup(); [a, b] = s } }
    tutup()
  }
  return h
}

/** Membuka celah selebar 1 m pada pita di dekat tiap titik masuk. */
export function buka(ruas: readonly Ruas[], pintu: Titik): Ruas[] {
  let h = [...ruas]
  for (const [px, pz] of pintu) h = h.flatMap((r): Ruas[] => {
    const datar = Math.abs(r[3] - r[1]) < 1e-6, a = datar ? r[0] : r[1], b = datar ? r[2] : r[3], c = datar ? px : pz
    if (Math.abs(datar ? r[1] - pz : r[0] - px) > SELA_LUAR + 0.01 || c + 0.5 <= a || c - 0.5 >= b) return [r]
    const potong: Ruas[] = []
    if (c - 0.5 - a > 0.3) potong.push(datar ? [a, r[1], c - 0.5, r[1]] : [r[0], a, r[0], c - 0.5])
    if (b - c - 0.5 > 0.3) potong.push(datar ? [c + 0.5, r[1], b, r[1]] : [r[0], c + 0.5, r[0], b])
    return potong
  })
  return h
}

/** Memendekkan ujung garis, supaya pita tidak menutup mulut antrean. */
function pendek(p: Titik, d: number): Titik {
  const a = p[p.length - 2]!, b = p[p.length - 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(0.1, 1 - d / l)
  return [...p.slice(0, -1), [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]]
}
/** Pita berkelok yang mengapit garis antrean, terbuka di belokan sisi lorong tempat orang masuk dan di kepala antrean. */
export function ruasBerkelok(p: Titik): Ruas[] {
  const s = Math.abs(p[1]![0] - p[0]![0]) > Math.abs(p[1]![1] - p[0]![1]) ? 0 : 1, lorong = p[0]![s], q = pendek(p, 0.7)
  const jauh = Math.abs(p[2]![1 - s]! - p[1]![1 - s]!) / 2
  const pintu = p.filter((t, i) => t[s] === lorong && (i === 0 || p[i - 1]![s] === lorong))
  return buka(satukan([...sejajar(q, 1, jauh), ...sejajar(q, -1, jauh)]), pintu)
}

/**
 * Lajur per loket memanjang searah z. Lajur lurus mendapat satu pita di sisi baratnya; sisi timurnya terbuka karena orang masuk dari sana.
 * Lajur terlipat mendapat dua pita di antara ketiga lipatannya.
 */
export function ruasLajur(lajur: readonly Titik[]): Ruas[] {
  const h: Ruas[] = []
  lajur.forEach((t, i) => {
    const x = t[t.length > 2 ? 2 : 1]![0], a = t[0]![1], b = t[t.length - 1]![1], s = Math.sign(b - a)
    if (t.length > 2) {
      const d = Math.abs(t[0]![0] - x) / 2, lipat = t[1]![1]
      h.push([x - d, a - s * 0.3, x - d, lipat - s * SELA], [x + d, a + s * SELA, x + d, lipat])
      if (i === 0) h.push([x - d * 3, a, x - d * 3, lipat])
    } else {
      h.push([x - 0.6, a, x - 0.6, b])
      if (i === lajur.length - 1) h.push([x + 1.9, a, x + 1.9, b])
    }
  })
  return h
}

/** Tiang tiap ±2 m, dan pita di antaranya (x, z, ke x, ke z). Diurutkan supaya tiang terdekat saling berpasangan saat berganti. */
export function susun(ruas: readonly Ruas[]): Susunan {
  const tiang = new Map<string, [number, number]>(), pita: [number, number, number, number][] = []
  const taruh = (x: number, z: number) => { tiang.set(`${Math.round(x * 20)},${Math.round(z * 20)}`, [x, z]) }
  for (const [x0, z0, x1, z1] of ruas) {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / JARAK_TIANG))
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n
      taruh(x, z)
      if (i) pita.push([x0 + ((x1 - x0) * (i - 1)) / n, z0 + ((z1 - z0) * (i - 1)) / n, x, z])
    }
  }
  const urut = (a: readonly number[], b: readonly number[]) => Math.round(a[0]! / 2) - Math.round(b[0]! / 2) || a[1]! - b[1]!
  return { tiang: Float32Array.from([...tiang.values()].sort(urut).flat()), pita: Float32Array.from(pita.sort(urut).flat()) }
}

/** Susunan pita untuk garis antre yang dipakai orang. */
export function susunanUntuk(garis: readonly GarisAntre[]): { checkin: Susunan; keamanan: Susunan } {
  const c = garis.filter((g) => g.id !== 'keamanan'), k = garis.find((g) => g.id === 'keamanan')!
  return { checkin: susun(c.length === 1 ? ruasBerkelok(c[0]!.titik) : ruasLajur(c.map((g) => g.titik))), keamanan: susun(ruasBerkelok(k.titik)) }
}
/** Pita alur pucat di dalam antrean, dengan panah ke arah kepala antrean. */
function pitaAntre(garis: readonly { id: string; titik: Titik }[]): BufferGeometry {
  const b = new Bentuk()
  for (const g of garis) {
    const rapat = g.titik.length > 2 && Math.min(...g.titik.slice(1).map((q, i) => Math.hypot(q[0] - g.titik[i]![0], q[1] - g.titik[i]![1])).filter((l) => l > 0.1)) < 1.2
    if (g.titik.length > 2) pitaLantai(b, g.titik, rapat ? 0.3 : 0.42, RONA.tipis, RONA.pita, 3.2, rapat ? 0.35 : 0.5)
    else b.tambah(RONA.tipis, goresan(tumpulkan(g.titik, 0), 0.42, LAPIS_LANTAI.pita)).tambah(RONA.pita, goresan([[g.titik[1]![0] - 0.3, g.titik[1]![1]], [g.titik[1]![0] + 0.3, g.titik[1]![1]]], 0.1, LAPIS_LANTAI.panah))
  }
  // Antrean per loket: pita pintu masuk diteruskan melintasi mulut semua lajur
  const lajur = garis.filter((g) => g.id !== 'keamanan'), awal = denah.jalan('masuk').titikSudut.at(-1)!
  if (lajur.length > 1) pitaLantai(b, [awal, [Math.max(...lajur.map((g) => g.titik[g.titik.length - 1]![0])) + 0.3, awal[1]]], 0.56, RONA.pita, RONA.panah)
  return b.jadi(false)
}
const loket = Array.from({ length: 8 }, (_, i) => denah.jalan(`antre-loket${i + 1}`).titikSudut)
const AWAL = { checkin: susun(ruasLajur(loket)), keamanan: susun(ruasBerkelok(denah.jalan('antre-keamanan').titikSudut)) }
/** Cukup untuk bentuk paling rapat: 12 baris x 21 m. */
const MAKS = 320

const Y = new Vector3(0, 1, 0), M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3()

/** Menulis keadaan antara susunan a dan b; k = 0..1. Yang tidak punya pasangan mengecil atau tumbuh di tempat. */
function tulis(tiang: InstancedMesh, pita: InstancedMesh, a: Susunan, b: Susunan, k: number) {
  const nt = Math.min(MAKS, Math.max(a.tiang.length, b.tiang.length) / 2), np = Math.min(MAKS, Math.max(a.pita.length, b.pita.length) / 4)
  for (let i = 0; i < nt; i++) {
    const adaA = i * 2 < a.tiang.length, adaB = i * 2 < b.tiang.length, p = adaA ? a.tiang : b.tiang, q = adaB ? b.tiang : a.tiang
    const s = Math.max(1e-4, adaA && adaB ? 1 : adaA ? 1 - k : k)
    tiang.setMatrixAt(i, M.compose(P.set(p[i * 2]! + (q[i * 2]! - p[i * 2]!) * k, 0, p[i * 2 + 1]! + (q[i * 2 + 1]! - p[i * 2 + 1]!) * k), Q.identity(), S.setScalar(s)))
  }
  for (let i = 0; i < np; i++) {
    const o = i * 4, adaA = o < a.pita.length, adaB = o < b.pita.length, p = adaA ? a.pita : b.pita, q = adaB ? b.pita : a.pita
    const s = Math.max(1e-4, adaA && adaB ? 1 : adaA ? 1 - k : k)
    const x0 = p[o]! + (q[o]! - p[o]!) * k, z0 = p[o + 1]! + (q[o + 1]! - p[o + 1]!) * k, dx = p[o + 2]! + (q[o + 2]! - p[o + 2]!) * k - x0, dz = p[o + 3]! + (q[o + 3]! - p[o + 3]!) * k - z0
    pita.setMatrixAt(i, M.compose(P.set(x0, 0, z0), Q.setFromAxisAngle(Y, Math.atan2(-dz, dx)), S.set(Math.max(1e-4, Math.hypot(dx, dz)), s, s)))
  }
  tiang.count = nt; pita.count = np
  tiang.instanceMatrix.needsUpdate = pita.instanceMatrix.needsUpdate = true
}

const tiangPengganti = () => new Bentuk().batang(W.baja, [0, 0, 0], [0, 0.04, 0], 0.16, 12).batang(W.baja, [0, 0.04, 0], [0, 0.86, 0], 0.024, 8).batang(W.biru, [0, 0.85, 0], [0, 0.95, 0], 0.034, 10).jadi()
const pitaPengganti = () => new Bentuk().kotak(W.biru, 0, 1, 0.87, 0.92, -0.004, 0.004, { r: 0 }).jadi()

export const buatPembatas: PembuatBagian = ({ bahan, aset, hamparan, mutu: awalMutu }) => {
  const akar = new Group(), pudar = new PudarInstans(akar), dinding = bahan.ambil('dinding'), gelap = buatBahanBayangan({ tinggi: 0.95 })
  akar.name = 'pembatas'
  const gt = tiangPengganti(), gp = pitaPengganti(), semua: { mesh: InstancedMesh; jenis: 0 | 1; bayang: boolean }[] = []
  const buat = (nama: string) => {
    const mesh = (g: BufferGeometry, m: Material, jenis: 0 | 1, matriks?: InstancedMesh) => {
      const i = new InstancedMesh(g, m, MAKS)
      if (matriks) { i.instanceMatrix = matriks.instanceMatrix; i.renderOrder = 1 }
      i.frustumCulled = false; i.name = `${nama}-${jenis ? 'pita' : 'tiang'}${matriks ? '-bayang' : ''}`
      semua.push({ mesh: i, jenis, bayang: !!matriks })
      return pudar.tambah(i)
    }
    const tiang = mesh(gt, dinding, 0), pita = mesh(gp, dinding, 1)
    return { tiang, pita, bt: mesh(gt, gelap, 0, tiang), bp: mesh(gp, gelap, 1, pita) }
  }
  const depan = buat('checkin'), aman = buat('keamanan')
  const alas = pudar.tambah(new Mesh(pitaAntre([...loket.map((titik, i) => ({ id: `loket${i + 1}`, titik })), { id: 'keamanan', titik: denah.jalan('antre-keamanan').titikSudut }]), bahan.ambil('lantai')))
  alas.name = 'pita-antre'; alas.renderOrder = 2

  const model: (BufferGeometry | null)[][] = [[null, null, null], [null, null, null]]
  let lod = -1
  const pakai = () => { for (const m of semua) { const g = model[m.jenis]![m.bayang ? 2 : Math.max(0, lod)]; if (g) m.mesh.geometry = g } }
  for (const l of [0, 1, 2] as const) (['tiang-antre', 'pita-antre'] as const).forEach((n, j) => void aset.geometri(n, n, l).then((g) => { model[j]![l] = tandai(g); pakai() }))

  const cermin = cerminkan(akar, [depan.tiang, aman.tiang], 0.24)
  let mutu = awalMutu
  let dari = AWAL.checkin, ke = AWAL.checkin, mulai = -1, pertama = true
  const terap = (m: typeof depan, a: Susunan, b: Susunan, k: number) => { tulis(m.tiang, m.pita, a, b, k); m.bt.count = m.tiang.count; m.bp.count = m.pita.count }
  terap(depan, dari, ke, 1); terap(aman, AWAL.keamanan, AWAL.keamanan, 1)
  return {
    akar,
    mutu(m) { mutu = m },
    rekaman(r: Rekaman) {
      const garis = garisAntre(r), s = susunanUntuk(garis)
      alas.geometry.dispose(); alas.geometry = pitaAntre(garis)
      terap(aman, s.keamanan, s.keamanan, 1)
      if (pertama) { pertama = false; dari = ke = s.checkin; mulai = -1; terap(depan, dari, ke, 1) } else { dari = ke; ke = s.checkin; mulai = performance.now() }
    },
    perbarui(b: Bingkai) {
      akar.position.y = b.yLantai2
      pudar.atur(b.lihatL2)
      if (b.lod !== lod) { lod = b.lod; pakai() }
      cermin.atur(b, mutu)
      if (mulai < 0) return
      const k = b.kurangiGerak ? 1 : Math.min(1, (performance.now() - mulai) / LAMA)
      terap(depan, dari, ke, easeInOutCubic(k))
      if (k === 1) { mulai = -1; dari = ke } else hamparan.dispatchEvent(new Event('gambar'))
    },
    buang() { cermin.buang(); for (const m of semua) m.mesh.dispose(); pudar.buang(); gt.dispose(); gp.dispose(); gelap.dispose() },
  }
}
