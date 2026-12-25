import { denah } from './denah'

/**
 * Lintasan jalan kaki: garis bersudut bulat, laju dengan percepatan terbatas, dan buku pesanan ruang-waktu supaya orang tidak saling menembus.
 * Semuanya dihitung sekali saat menyusun; sesudahnya posisi hanya dibaca. Tanpa three.js.
 */

/** x, z, dan keleluasaan bergeser ke samping (0 = titik tetap). */
export type Titik3 = readonly [x: number, z: number, lebar?: number]

export const PERCEPATAN = 0.9
/** Laju putar badan rata-rata, rad/dtk; puncaknya 1,5 kali (189 derajat/dtk). */
export const LAJU_PUTAR = 2.2
const PUTAR_BELOK = 2.1, JARI = 0.8
/** Selang contoh buku pesanan, detik; di antaranya geraknya dianggap lurus. Lebar petak, dan jauhnya orang yang masih mungkin bertemu dalam satu selang. */
const DT = 1, PETAK = 4, JANGKAU = 2, LEBAR_Z = 9, SEL_BANYAK = 200
/** Tabel kepala daftar: waktu dan petak yang berdekatan juga berdekatan di memori. */
const TOPENG = (1 << 18) - 1, TOPENG_D = (1 << 15) - 1
export const sisaSudut = (b: number) => { let a = b % (2 * Math.PI); if (a > Math.PI) a -= 2 * Math.PI; else if (a < -Math.PI) a += 2 * Math.PI; return a }
export const halus = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))

// ---------- langkah kaki
/** Meter per putaran klip jalan, dan laju saat langkahnya sudah penuh. */
export const SEPUTAR = 1.4, LAJU_PENUH = 0.75
const LANGKAH_MIN = 0.25, V_MIN = LANGKAH_MIN * LAJU_PENUH
/** Kuat langkah menurut laju: 1 = langkah penuh. */
export const kuatLangkah = (v: number) => (v >= LAJU_PENUH ? 1 : v <= V_MIN ? LANGKAH_MIN : v / LAJU_PENUH)
/** Integral (v / langkah) dv, supaya fase kaki = jarak / (1,40 x langkah) tetap fungsi murni waktu. */
const G = (v: number) => (v < V_MIN ? (v * v) / (2 * LANGKAH_MIN) : (V_MIN * V_MIN) / (2 * LANGKAH_MIN) + (v < LAJU_PENUH ? LAJU_PENUH * (v - V_MIN) : LAJU_PENUH * (LAJU_PENUH - V_MIN) + (v * v - LAJU_PENUH * LAJU_PENUH) / 2))
/** Tambahan fase klip jalan selama dt dengan laju berubah tetap dari va ke vb. */
export const faseJalan = (va: number, vb: number, dt: number) => (dt <= 0 ? 0 : (Math.abs(vb - va) < 1e-3 ? (va / kuatLangkah(va)) * dt : ((G(vb) - G(va)) / (vb - va)) * dt) / SEPUTAR)

/** Math.hypot berkali-kali lebih lambat. */
export const hipot = (a: number, b: number) => Math.sqrt(a * a + b * b)
type Larik = ArrayLike<number>
/** Hasil letakPada: titik dan arah maju (tidak dinormalkan). */
export const L = { x: 0, z: 0, gx: 1, gz: 0 }
/** Titik pada jarak d di lintasan p..e (indeks titik pertama dan terakhir). Belokan = kurva Bezier sepanjang pr di kedua sisinya. */
export function letakPada(px: Larik, pz: Larik, pd: Larik, pr: Larik, p: number, e: number, d: number): void {
  if (e === p) { L.x = px[p]!; L.z = pz[p]!; return }
  let m = p + 1
  while (m < e && pd[m]! < d) m++
  let v = -1, u = 0
  if (m < e && pd[m]! - d < pr[m]!) { v = m; u = (pr[m]! - pd[m]! + d) / (2 * pr[m]!) }
  else if (m - 1 > p && d - pd[m - 1]! < pr[m - 1]!) { v = m - 1; u = 0.5 + (d - pd[v]!) / (2 * pr[v]!) }
  if (v < 0) {
    const l = pd[m]! - pd[m - 1]!, f = l > 1e-6 ? Math.max(0, Math.min(1, (d - pd[m - 1]!) / l)) : 1
    L.gx = px[m]! - px[m - 1]!; L.gz = pz[m]! - pz[m - 1]!
    L.x = px[m - 1]! + L.gx * f; L.z = pz[m - 1]! + L.gz * f
    return
  }
  const r = pr[v]!, a = r / (pd[v]! - pd[v - 1]!), b = r / (pd[v + 1]! - pd[v]!), ax = (px[v]! - px[v - 1]!) * a, az = (pz[v]! - pz[v - 1]!) * a, bx = (px[v + 1]! - px[v]!) * b, bz = (pz[v + 1]! - pz[v]!) * b, w = 1 - u
  L.x = px[v]! - ax * w * w + bx * u * u; L.z = pz[v]! - az * w * w + bz * u * u
  L.gx = ax * w + bx * u; L.gz = az * w + bz * u
}

/** Seperti letakPada, untuk perjalanan: belokan = busur lingkaran, pr = setengah panjang busurnya, dan pd = jarak yang sungguh ditempuh kaki. */
export function letakBusur(px: Larik, pz: Larik, pd: Larik, pr: Larik, p: number, e: number, d: number): void {
  if (e === p) { L.x = px[p]!; L.z = pz[p]!; return }
  let m = p + 1
  while (m < e && pd[m]! < d) m++
  const v = m < e && pd[m]! - d < pr[m]! ? m : m - 1 > p && d - pd[m - 1]! < pr[m - 1]! ? m - 1 : -1
  if (v < 0) {
    const gx = px[m]! - px[m - 1]!, gz = pz[m]! - pz[m - 1]!, l = Math.sqrt(gx * gx + gz * gz) || 1
    // jarak dihitung dari ujung busur di kedua sisinya
    const s = m - 1 > p ? mundurBusur(px, pz, pr, m - 1) + d - pd[m - 1]! - pr[m - 1]! : d - pd[p]!, f = Math.max(0, Math.min(l, s)) / l
    L.gx = gx; L.gz = gz; L.x = px[m - 1]! + gx * f; L.z = pz[m - 1]! + gz * f
    return
  }
  let ax = px[v]! - px[v - 1]!, az = pz[v]! - pz[v - 1]!, bx = px[v + 1]! - px[v]!, bz = pz[v + 1]! - pz[v]!
  const la = Math.sqrt(ax * ax + az * az), lb = Math.sqrt(bx * bx + bz * bz)
  ax /= la; az /= la; bx /= lb; bz /= lb
  const h = pr[v]!, b = Math.atan2(ax * bz - az * bx, ax * bx + az * bz), s = d - pd[v]! + h
  if (Math.abs(b) < 1e-3) { L.gx = ax; L.gz = az; L.x = px[v]! + ax * (s - h); L.z = pz[v]! + az * (s - h); return }
  const R = (2 * h) / b, r = R * Math.tan(b / 2), q = s / R, c = R * (1 - Math.cos(q)), g = R * Math.sin(q) - r
  L.x = px[v]! + ax * g - az * c; L.z = pz[v]! + az * g + ax * c
  L.gx = ax * Math.cos(q) - az * Math.sin(q); L.gz = az * Math.cos(q) + ax * Math.sin(q)
}
/** Jarak dari sudut v ke ujung busurnya. */
function mundurBusur(px: Larik, pz: Larik, pr: Larik, v: number): number {
  const h = pr[v]!
  if (h <= 0) return 0
  const ax = px[v]! - px[v - 1]!, az = pz[v]! - pz[v - 1]!, bx = px[v + 1]! - px[v]!, bz = pz[v + 1]! - pz[v]!, b = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz))
  return b < 1e-3 ? h : ((2 * h) / b) * Math.tan(b / 2)
}

/** Lama menempuh d meter dari diam ke diam. */
export const lamaTempuh = (d: number, v: number) => (d * PERCEPATAN < v * v ? 2 * Math.sqrt(d / PERCEPATAN) : d / v + v / PERCEPATAN)

/** Kotak yang tidak boleh dimasuki badan orang di lantai 2, sudah dilebarkan. */
const SEL = 0.1, NX = 760, NZ = 290, X0 = -38, Z0 = -14.5
let padat: Uint8Array | null = null
const petaPadat = (): Uint8Array => {
  if (padat) return padat
  padat = new Uint8Array(NX * NZ)
  const isi = (x0: number, x1: number, z0: number, z1: number, w: number) => {
    for (let a = Math.max(0, Math.round((x0 - w - X0) / SEL)); a < Math.min(NX, Math.round((x1 + w - X0) / SEL)); a++) for (let b = Math.max(0, Math.round((z0 - w - Z0) / SEL)); b < Math.min(NZ, Math.round((z1 + w - Z0) / SEL)); b++) padat![a * NZ + b] = 1
  }
  for (const b of denah.semuaBenda) if (b.l === 'L2' && b.h > 0 && b.m !== 'cadangan') isi(b.x0, b.x1, b.z0, b.z1, b.id.startsWith('kursi') ? 0.05 : 0.24)
  // bak tanaman dan meja informasi (bagian/lantai2.ts)
  for (const x of [-29, -23, -17, -11, 4, 10, 16]) isi(x - 1.5, x + 1.5, 13, 13.75, 0.24)
  isi(-35.3, -34.5, -8, -5.4, 0.24); isi(-2.2, 1, -12, -8.8, 0.2); isi(34.2, 35.2, 12.1, 13.5, 0.24)
  return padat
}

export interface Jalan { pAwal: number; pAkhir: number; kAwal: number; kAkhir: number; panjang: number; /** detik dari mulai bergerak sampai berhenti */ lama: number }
export interface Pilihan {
  v0?: number; v1?: number
  /** tiba pada saat ini, bukan berangkat pada t */
  tibaPada?: number
  /** tundaan terlama sebelum berangkat, detik (bawaan 8) */
  tunda?: number
  tanpaCek?: boolean
}
/** Nilai yang sudah dianggap bebas: paling banyak beberapa kali berpapasan dalam 0,46-0,6 m. */
const CUKUP = 1.3
const TUNDA = [1, 2, 3, 4, 6, 8, 11, 15] as const
/** Larik yang bertambah panjang sendiri. */
const lebih = <T extends Int32Array | Float32Array | Float64Array>(a: T, n: number): T => { if (n <= a.length) return a; const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a as never); return b }, NOL = [0] as const

/** Menyimpan lintasan dan laju semua orang, dan siapa berada di mana pada saat apa. */
export class Perencana {
  readonly px: number[] = []; readonly pz: number[] = []; readonly pd: number[] = []; readonly pr: number[] = []
  /** Simpul laju: waktu, jarak, laju, dan fase kaki. Di antaranya percepatannya tetap. */
  readonly kt: number[] = []; readonly kd: number[] = []; readonly kv: number[] = []; readonly kf: number[] = []
  /** Hasil jalan() terakhir. */
  mulai = 0; tiba = 0; tunda = 0
  /** Perjalanan yang tetap menyentuh orang lain walau semua cara dicoba. */
  buruk = 0
  private padat = petaPadat()
  // orang berjalan: contoh tiap DT. eI = kunci, siapa, berikutnya; eF = x, z, kecepatan
  private kepala = new Int32Array(TOPENG + 1).fill(-1); private nE = 0; private eI = new Int32Array(3 << 17); private eF = new Float32Array(4 << 17)
  // orang diam: selang waktu, per 128 detik. dI = kunci, siapa, berikutnya; dF = mulai, selesai, x, z
  private kepalaD = new Int32Array(TOPENG_D + 1).fill(-1); private nD = 0; private dI = new Int32Array(3 << 15); private dF = new Float64Array(4 << 15)
  // contoh lintasan yang sedang dicoba
  private n = 0; private cx = new Float64Array(4000); private cz = new Float64Array(4000)

  /** Menyusun lintasan dari titik; g = geseran ke kanan bagi titik yang leluasa. */
  private bentuk(t: readonly Titik3[], g: number): Jalan {
    const { px, pz, pd, pr } = this, p = px.length
    for (let j = 0; j < t.length; j++) {
      const q = t[j]!, w = q[2] ?? 0
      let x = q[0], z = q[1]
      if (w && g && j && j < t.length - 1) {
        const a = t[j - 1]!, b = t[j + 1]!, ax = x - a[0], az = z - a[1], bx = b[0] - x, bz = b[1] - z, la = hipot(ax, az) || 1, lb = hipot(bx, bz) || 1
        // kanan dari arah (dx, dz) = (-dz, dx)
        const n1x = -az / la, n1z = ax / la, n2x = -bz / lb, n2z = bx / lb, k = Math.max(0.6, 1 + n1x * n2x + n1z * n2z), s = Math.max(-w, Math.min(w, g))
        x += ((n1x + n2x) / k) * s; z += ((n1z + n2z) / k) * s
      }
      const e = px.length - 1
      if (j && hipot(x - px[e]!, z - pz[e]!) < 0.12) { if (j < t.length - 1) continue; if (e > p) { px.pop(); pz.pop() } }
      px.push(x); pz.push(z)
    }
    const e = px.length - 1
    pd.push(0); pr.push(0)
    for (let m = p + 1; m <= e; m++) { pd.push(pd[m - 1]! + hipot(px[m]! - px[m - 1]!, pz[m]! - pz[m - 1]!)); pr.push(0) }
    // Sudut dipotong busur; jaraknya dikurangi sebesar jalan pintas itu supaya laju dan langkah kaki tepat juga di belokan
    let a = pd[p + 1]! - pd[p]!, pintas = 0
    for (let m = p + 1; m < e; m++) {
      const b = pd[m + 1]! - pd[m]!, r = Math.min(JARI, m === p + 1 ? a * 0.85 : a / 2, m === e - 1 ? b * 0.85 : b / 2)
      const ax = px[m]! - px[m - 1]!, az = pz[m]! - pz[m - 1]!, bx = px[m + 1]! - px[m]!, bz = pz[m + 1]! - pz[m]!, w = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz))
      const h = w < 1e-3 ? r : w > 2.9 ? 0 : (r * w) / 2 / Math.tan(w / 2)
      pr[m] = h; if (h > 0) pintas += r - h
      a = b
      pd[m] = pd[m]! - pintas; if (h > 0) pintas += r - h
    }
    if (e > p) pd[e] = pd[e]! - pintas
    return { pAwal: p, pAkhir: e, kAwal: 0, kAkhir: 0, panjang: pd[e]!, lama: 0 }
  }

  private sD: number[] = []; private sV: number[] = []; private sM: number[] = []
  /** Laju sepanjang lintasan: melambat di belokan tajam, percepatan terbatas. */
  private laju(j: Jalan, v: number, v0: number, v1: number): void {
    const { px, pz, pd, pr, kt, kd, kv, kf, sD, sV, sM } = this, a = PERCEPATAN
    sD.length = sV.length = sM.length = 0
    sD.push(0); sV.push(Math.min(v, v0)); sM.push(v)
    for (let m = j.pAwal + 1; m < j.pAkhir; m++) {
      const r = pr[m]!; if (r <= 0) continue
      const ax = px[m]! - px[m - 1]!, az = pz[m]! - pz[m - 1]!, bx = px[m + 1]! - px[m]!, bz = pz[m + 1]! - pz[m]!, tg = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) / 2
      const vc = Math.max(0.12, (PUTAR_BELOK * r) / (tg + 1e-6))
      if (vc >= v) continue
      sD.push(Math.max(sD[sD.length - 1]!, pd[m]! - r)); sV.push(vc); sM.push(vc); sD.push(pd[m]! + r); sV.push(vc); sM.push(v)
    }
    sD.push(j.panjang); sV.push(Math.min(v, v1)); sM.push(v)
    const n = sD.length
    for (let q = n - 2; q >= 0; q--) sV[q] = Math.min(sV[q]!, Math.sqrt(sV[q + 1]! ** 2 + 2 * a * (sD[q + 1]! - sD[q]!)))
    for (let q = 1; q < n; q++) sV[q] = Math.min(sV[q]!, Math.sqrt(sV[q - 1]! ** 2 + 2 * a * (sD[q]! - sD[q - 1]!)))
    j.kAwal = kt.length
    let t = 0
    kt.push(0); kd.push(0); kv.push(sV[0]!); kf.push(0)
    const simpul = (dt: number, d: number, vb: number) => {
      const q = kt.length - 1
      if (dt < 1e-4) { kd[q] = d; return }
      t += dt; kt.push(t); kd.push(d); kf.push(kf[q]! + faseJalan(kv[q]!, vb, dt)); kv.push(vb)
    }
    for (let q = 1; q < n; q++) {
      const l = sD[q]! - sD[q - 1]!, va = sV[q - 1]!, vb = sV[q]!
      if (l < 1e-5) continue
      const vp = Math.max(va, vb, Math.min(sM[q - 1]!, Math.sqrt((va * va + vb * vb + 2 * a * l) / 2))), l1 = (vp * vp - va * va) / (2 * a), l3 = (vp * vp - vb * vb) / (2 * a), l2 = Math.max(0, l - l1 - l3)
      simpul((vp - va) / a, sD[q - 1]! + l1, vp); simpul(l2 / vp, sD[q - 1]! + l1 + l2, vp); simpul((vp - vb) / a, sD[q]!, vb)
    }
    j.kAkhir = kt.length - 1; j.lama = t
  }

  /** Letak pada tiap kelipatan DT dari saat mulai sampai tiba, masuk cx dan cz. */
  private contoh(j: Jalan, mulai: number): void {
    const { px, pz, pd, pr, kt, kd, kv } = this, q0 = Math.ceil(mulai / DT), q1 = Math.floor((mulai + j.lama) / DT)
    let k = j.kAwal, n = 0, m = j.pAwal
    for (let q = q0; q <= q1 && n < 4000; q++) {
      const t = q * DT - mulai
      while (k < j.kAkhir - 1 && kt[k + 1]! < t) k++
      const u = t - kt[k]!, l = kt[k + 1]! - kt[k]!, d = kd[k]! + kv[k]! * u + (l > 0 ? ((kv[k + 1]! - kv[k]!) / l) * u * u * 0.5 : 0)
      while (m < j.pAkhir - 1 && pd[m + 1]! < d) m++
      letakBusur(px, pz, pd, pr, j.pAwal, j.pAkhir, d)
      this.cx[n] = L.x; this.cz[n++] = L.z
    }
    this.n = n
  }
  private static sel(x: number, z: number) { return (((x + 42) / PETAK) | 0) * LEBAR_Z + (((z + 17) / PETAK) | 0) }

  /** Seberapa buruk contoh di cx, cz bila dimulai pada kelipatan q0: 0 = tidak menyentuh siapa pun. Berhenti begitu melewati batas. */
  private nilai(i: number, q0: number, batas: number): number {
    const { cx, cz, n, kepala, eI, eF, kepalaD, dI, dF, padat } = this
    let h = 0
    i |= 0; q0 |= 0
    for (let c = 0; c < n; c++) {
      const x = cx[c]!, z = cz[c]!, q = (q0 + c) | 0, t = q * DT, ux = c + 1 < n ? (cx[c + 1]! - x) / DT : c ? (x - cx[c - 1]!) / DT : 0, uz = c + 1 < n ? (cz[c + 1]! - z) / DT : c ? (z - cz[c - 1]!) / DT : 0
      if (x > -35.5 && x < 35.9 && padat[Math.round((x - X0) / SEL) * NZ + Math.round((z - Z0) / SEL)]) h += 3
      const s0 = Perencana.sel(x - JANGKAU, z - JANGKAU), s1 = Perencana.sel(x + JANGKAU, z - JANGKAU), sz1 = Perencana.sel(x - JANGKAU, z + JANGKAU) - s0
      for (let a = s0; a <= s1; a += LEBAR_Z) for (let s = a; s <= a + sz1; s++) {
        const kk = (Math.imul(q, SEL_BANYAK) + s) | 0
        for (let e = kepala[kk & TOPENG]!; e >= 0; e = eI[e * 3 + 2]!) {
          if (eI[e * 3] !== kk || eI[e * 3 + 1] === i) continue
          const f = e * 4, rx = eF[f]! - x, rz = eF[f + 1]! - z, wx = eF[f + 2]! - ux, wz = eF[f + 3]! - uz, w2 = wx * wx + wz * wz, tt = w2 > 1e-6 ? Math.max(-DT / 2, Math.min(DT / 2, -(rx * wx + rz * wz) / w2)) : 0
          const d2 = (rx + wx * tt) ** 2 + (rz + wz * tt) ** 2
          if (d2 < 0.36) h += d2 < 0.1 ? 8 : d2 < 0.2116 ? 3 : 0.4
        }
        const kd = (Math.imul(t >> 7, SEL_BANYAK) + s) | 0
        for (let e = kepalaD[kd & TOPENG_D]!; e >= 0; e = dI[e * 3 + 2]!) {
          const f = e * 4
          if (dI[e * 3] !== kd || t < dF[f]! || t > dF[f + 1]! || dI[e * 3 + 1] === i) continue
          const rx = dF[f + 2]! - x, rz = dF[f + 3]! - z, w2 = ux * ux + uz * uz, tt = w2 > 1e-6 ? Math.max(-DT / 2, Math.min(DT / 2, (rx * ux + rz * uz) / w2)) : 0, d2 = (rx - ux * tt) ** 2 + (rz - uz * tt) ** 2
          if (d2 < 0.3) h += d2 < 0.1 ? 8 : d2 < 0.2116 ? 3 : 0.4
        }
      }
      if (h >= batas) return h
    }
    return h
  }

  private catat(i: number, mulai: number): void {
    const q0 = Math.ceil(mulai / DT) | 0, { cx, cz, n, kepala } = this
    const eI = (this.eI = lebih(this.eI, (this.nE + n) * 3)), eF = (this.eF = lebih(this.eF, (this.nE + n) * 4))
    for (let c = 0; c < n; c++) {
      const x = cx[c]!, z = cz[c]!, kk = (q0 + c) * SEL_BANYAK + Perencana.sel(x, z), h = kk & TOPENG, e = this.nE++
      eI[e * 3] = kk; eI[e * 3 + 1] = i; eI[e * 3 + 2] = kepala[h]!; kepala[h] = e
      eF[e * 4] = x; eF[e * 4 + 1] = z
      if (c + 1 < n) { eF[e * 4 + 2] = (cx[c + 1]! - x) / DT; eF[e * 4 + 3] = (cz[c + 1]! - z) / DT }
    }
  }
  /** Memesan tempat berdiri atau duduk dari saat a sampai b. */
  diam(i: number, x: number, z: number, a: number, b: number): void {
    if (b <= a) return
    const s = Perencana.sel(x, z), q1 = Math.floor(b / 128)
    for (let q = Math.floor(a / 128); q <= q1; q++) {
      const kk = q * SEL_BANYAK + s, h = kk & TOPENG_D, e = this.nD++, I = (this.dI = lebih(this.dI, this.nD * 3)), F = (this.dF = lebih(this.dF, this.nD * 4))
      I[e * 3] = kk; I[e * 3 + 1] = i; I[e * 3 + 2] = this.kepalaD[h]!; this.kepalaD[h] = e
      F[e * 4] = a; F[e * 4 + 1] = b; F[e * 4 + 2] = x; F[e * 4 + 3] = z
    }
  }
  /** Benar bila tidak ada orang diam dalam jarak d dari titik itu selama a..b. */
  kosong(i: number, x: number, z: number, a: number, b: number, d: number): boolean {
    const { dI, dF } = this
    for (let q = Math.floor(a / 128); q <= Math.floor(b / 128); q++) for (let gx = -1; gx <= 1; gx += 2) for (let gz = -1; gz <= 1; gz += 2) {
      const kk = q * SEL_BANYAK + Perencana.sel(x + gx * d, z + gz * d)
      for (let e = this.kepalaD[kk & TOPENG_D]!; e >= 0; e = dI[e * 3 + 2]!) {
        const f = e * 4
        if (dI[e * 3] === kk && dI[e * 3 + 1] !== i && dF[f]! < b && dF[f + 1]! > a && hipot(dF[f + 2]! - x, dF[f + 3]! - z) < d) return false
      }
    }
    return true
  }

  /** Benar bila ada perjalanan yang sudah dipesan lewat dalam jarak d dari titik itu selama a..b. */
  dilewati(i: number, x: number, z: number, a: number, b: number, d: number): boolean {
    const { kepala, eI, eF } = this, w = d + 0.75, s0 = Perencana.sel(x - w, z - w), s1 = Perencana.sel(x + w, z - w), sz = Perencana.sel(x - w, z + w) - s0, q1 = Math.floor(b / DT)
    for (let q = Math.ceil(a / DT); q <= q1; q++) for (let c = s0; c <= s1; c += LEBAR_Z) for (let s = c; s <= c + sz; s++) {
      const kk = q * SEL_BANYAK + s
      for (let e = kepala[kk & TOPENG]!; e >= 0; e = eI[e * 3 + 2]!) {
        if (eI[e * 3] !== kk || eI[e * 3 + 1] === i) continue
        const f = e * 4, rx = eF[f]! - x, rz = eF[f + 1]! - z, wx = eF[f + 2]!, wz = eF[f + 3]!, w2 = wx * wx + wz * wz, tt = w2 > 1e-6 ? Math.max(-DT / 2, Math.min(DT / 2, -(rx * wx + rz * wz) / w2)) : 0
        if (hipot(rx + wx * tt, rz + wz * tt) < d) return true
      }
    }
    return false
  }

  /**
   * Merencanakan satu perjalanan: dicoba lajur samping, lalu berangkat lebih lambat, lalu laju lain, sampai tidak ada yang tersentuh.
   * `geser` = lajur kesukaan orang itu (+ = kanan). Mengisi mulai, tunda (berputar di tempat), dan tiba.
   */
  jalan(i: number, t: number, arah: number, titik: readonly Titik3[], v: number, geser: number, o: Pilihan = {}): Jalan {
    const { px, pz, pd, pr, kt, kd, kv, kf } = this, p = px.length, k = kt.length, maks = o.tunda ?? 8
    let baik = Infinity, bg = geser, bv = v, bt = 0, tunda = 0, ag = NaN, av = NaN, kini: Jalan | null = null
    const susun = (g: number, w: number) => {
      if (kini && g === ag && w === av) return kini
      ag = g; av = w
      px.length = pz.length = pd.length = pr.length = p; kt.length = kd.length = kv.length = kf.length = k
      const j = this.bentuk(titik, g)
      this.laju(j, w, o.v0 ?? 0, o.v1 ?? 0)
      const b = Math.abs(sisaSudut(Math.atan2(-(pz[p + 1]! - pz[p]!), px[p + 1]! - px[p]!) - arah))
      tunda = b > 0.5 && !o.v0 ? b / LAJU_PUTAR : 0
      return (kini = j)
    }
    const saat = (j: Jalan, d: number) => (o.tibaPada !== undefined ? Math.max(t + tunda, o.tibaPada - j.lama) : t + tunda) + d
    if (!o.tanpaCek) {
      let luas = false
      for (let q = 1; q < titik.length - 1; q++) if (titik[q]![2]) luas = true
      const coba = (g: number, w: number, tundaan: readonly number[]) => {
        const j = susun(g, w), m = saat(j, 0)
        this.contoh(j, m)
        for (const d of tundaan) {
          if (d > maks) break
          // tundaan kelipatan DT, jadi contohnya tetap berlaku
          const h = this.nilai(i, Math.ceil(m / DT) + d / DT, baik) + d * 0.02 + Math.abs(g - geser) * 0.01
          if (h < baik) { baik = h; bg = g; bv = w; bt = d }
          if (baik < CUKUP) return
        }
      }
      coba(geser, v, NOL)
      if (baik >= CUKUP && luas) for (const g of [geser + 0.45, geser - 0.45, geser + 0.9, geser - 0.9]) { coba(g, v, NOL); if (baik < CUKUP) break }
      if (baik >= CUKUP) coba(geser, v, TUNDA)
      if (baik >= CUKUP && luas) { coba(geser - 0.5, v, TUNDA); if (baik >= CUKUP) coba(geser + 0.5, v, TUNDA) }
      if (baik >= CUKUP) coba(geser, v * 0.85, [0, ...TUNDA])
      if (baik >= CUKUP) coba(geser, Math.min(1.6, v * 1.15), [0, ...TUNDA])
      // Jalan terakhir: memutar lebih lebar, atau menunggu sambil berjalan pelan
      if (baik >= 3 && luas) for (const g of [geser + 1.3, geser - 1.3, geser + 0.25, geser - 0.25]) { coba(g, v, [0, ...TUNDA]); if (baik < CUKUP) break }
      if (baik >= 3) coba(geser, v * 0.7, [0, ...TUNDA])
      if (baik >= 3) this.buruk++
    }
    const j = susun(bg, bv), m = saat(j, bt)
    this.contoh(j, m); this.catat(i, m)
    this.mulai = m; this.tunda = tunda; this.tiba = m + j.lama
    return j
  }
}
