import type { Titik } from '../denah'

/**
 * Gudang kargo di sudut selatan apron: truk masuk dari tepi maket, mundur ke depan gudang, diisi tiga peti oleh forklift, lalu pergi membawanya.
 * Fungsi murni waktu, berulang tiap ULANG_KARGO detik. Tanpa three.js. arah = putaran sumbu y; depan kendaraan = +x model.
 */
export const GUDANG = { x0: 50.2, x1: 59.7, z0: 34.6, z1: 42, h: 4.3, pintu: { x0: 52.8, x1: 58.1, h: 2.9 } } as const
/** Titik nol truk = sumbu roda belakang. */
export const TRUK = { belakang: -1.35, bak: 2.95, depan: 4.5, setengah: 1.1, yBak: 0.98 } as const
export const PETI = { x: 1.24, y: 1.25, z: 1.6 } as const
export const N_PETI = 3
/** Pusat peti dari pusat forklift, ke depan. */
export const JULUR = 1.5
const X_JALAN = 46.1, JARI = 5.5, X_BELOK = X_JALAN + JARI, X_MUAT = 56.2, Z_LUAR = 66
/** Garis tengah tempat muat. */
export const Z_MUAT = 49
/** Tempat peti di bak, dihitung dari titik nol truk. */
const DI_BAK = [2.25, 0.85, -0.55] as const
const Z_DALAM = 36, Z_SIAP = 40.1, Z_ANGKAT = 45.2, Z_TARUH = Z_MUAT - TRUK.setengah - 0.66
/** Peti lebih dekat ke sisi forklift daripada ke tengah bak. */
const GESER = Z_TARUH + JULUR - Z_MUAT
const RENDAH = 0.12, TINGGI = TRUK.yBak + 0.14, DI_LANTAI = 0.03

/** Jarak sesudah s detik: dipercepat, tetap, lalu direm. */
const tempuh = (d: number, v: number, a: number, s: number): number => {
  if (d <= 0) return 0
  const p = Math.min(v, Math.sqrt(a * d)), naik = p / a, T = d / p + naik
  return s <= 0 ? 0 : s >= T ? d : s < naik ? (a * s * s) / 2 : s < T - naik ? (p * naik) / 2 + p * (s - naik) : d - (a * (T - s) ** 2) / 2
}
const lama = (d: number, v: number, a: number) => { const p = Math.min(v, Math.sqrt(a * d)); return d / p + p / a }
const halus = (k: number) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t) }

// ---------- truk
const BUSUR = (Math.PI / 2) * JARI, D_MASUK = Z_LUAR - (Z_MUAT - JARI), D_MUNDUR = BUSUR + X_MUAT - X_BELOK, D_PERGI = X_MUAT - X_BELOK + BUSUR + Z_LUAR - (Z_MUAT + JARI)
const V_MASUK = 3.6, V_MUNDUR = 1.5, V_PERGI = 3.2, A_TRUK = 0.8
const T_MASUK = lama(D_MASUK, V_MASUK, A_TRUK), T_MUNDUR = T_MASUK + 1.2, T_PARKIR = T_MUNDUR + lama(D_MUNDUR, V_MUNDUR, A_TRUK)

// ---------- forklift: urutan gerak lurus, disusun sekali
interface Ruas { t0: number; t1: number; z0: number; z1: number; g0: number; g1: number; v: number; x: number }
const V_FORKLIFT = 1.7, A_FORKLIFT = 0.8, xPeti = (k: number) => X_MUAT - DI_BAK[k]!
/** Saat peti ke-k berpindah dari garpu ke bak, dan saat garpu mengambil peti berikutnya di dalam gudang. */
const TARUH: number[] = [], AMBIL: number[] = []
const RUAS: Ruas[] = (() => {
  const h: Ruas[] = []; let t = T_PARKIR + 1, z = Z_SIAP, g = RENDAH, x = xPeti(0)
  const jalan = (ke: number, v = V_FORKLIFT) => { const T = lama(Math.abs(ke - z), v, A_FORKLIFT); h.push({ t0: t, t1: t + T, z0: z, z1: ke, g0: g, g1: g, v, x }); t += T; z = ke }
  const garpu = (ke: number, T: number) => { h.push({ t0: t, t1: t + T, z0: z, z1: z, g0: g, g1: ke, v: 0, x }); t += T; g = ke }
  for (let k = 0; k < N_PETI; k++) {
    jalan(Z_ANGKAT); garpu(TINGGI, 2.2); jalan(Z_TARUH, 0.8); garpu(TRUK.yBak, 0.7); TARUH.push(t); garpu(TRUK.yBak - 0.05, 0.4)
    jalan(Z_ANGKAT, 1); garpu(DI_LANTAI, 1.8); jalan(Z_DALAM)
    x = xPeti((k + 1) % N_PETI); garpu(DI_LANTAI, 1.2); AMBIL.push(t); garpu(RENDAH, 0.8)
  }
  jalan(Z_SIAP)
  return h
})()
/** Truk berangkat sesudah forklift menjauh dari bak. */
const T_PERGI = TARUH.at(-1)! + 6
export const ULANG_KARGO = Math.max(T_PERGI + lama(D_PERGI, V_PERGI, A_TRUK), RUAS.at(-1)!.t1) + 3
/** Gerak dimulai di tengah pemuatan, supaya keadaan diam pun langsung terbaca. */
const MULA = TARUH[0]! + 20

export interface LetakKargo { truk: Titik & { ada: boolean }; forklift: Titik; /** tinggi garpu dari lantai */ garpu: number; /** N_PETI di bak, lalu satu di garpu */ peti: (Titik & { y: number; ada: boolean })[] }
export const letakKargoAwal = (): LetakKargo => ({ truk: { x: 0, z: 0, arah: 0, ada: false }, forklift: { x: 0, z: 0, arah: -Math.PI / 2 }, garpu: 0, peti: Array.from({ length: N_PETI + 1 }, () => ({ x: 0, z: 0, arah: 0, y: 0, ada: false })) })
export function letakKargo(waktu: number, o: LetakKargo): void {
  const t = (((waktu + MULA) % ULANG_KARGO) + ULANG_KARGO) % ULANG_KARGO, q = o.truk, H = Math.PI / 2
  if (t < T_PERGI) {
    const d = tempuh(D_MASUK, V_MASUK, A_TRUK, t), m = tempuh(D_MUNDUR, V_MUNDUR, A_TRUK, t - T_MUNDUR), a = Math.min(H, m / JARI)
    // busur berpusat di (X_BELOK, Z_MUAT - JARI): dari menghadap utara mundur sampai menghadap barat
    q.x = X_BELOK - JARI * Math.cos(a) + Math.max(0, m - BUSUR); q.z = (m > 0 ? Z_MUAT - JARI : Z_LUAR - d) + JARI * Math.sin(a); q.arah = H + a
  } else {
    const d = tempuh(D_PERGI, V_PERGI, A_TRUK, t - T_PERGI), lurus = X_MUAT - X_BELOK, a = Math.min(H, Math.max(0, d - lurus) / JARI)
    q.x = X_MUAT - Math.min(d, lurus) - JARI * Math.sin(a); q.z = Z_MUAT + JARI * (1 - Math.cos(a)) + Math.max(0, d - lurus - BUSUR); q.arah = Math.PI + a
  }
  q.ada = q.z + TRUK.belakang < Z_LUAR - 1.5 && t < T_PERGI + lama(D_PERGI, V_PERGI, A_TRUK)

  const f = o.forklift
  let r = RUAS[0]!; for (const s of RUAS) if (t >= s.t0) r = s
  f.x = r.x; f.z = r.z0 + Math.sign(r.z1 - r.z0) * tempuh(Math.abs(r.z1 - r.z0), r.v || 1, A_FORKLIFT, t - r.t0); f.arah = -H
  o.garpu = r.g0 + (r.g1 - r.g0) * halus((t - r.t0) / (r.t1 - r.t0))

  const c = Math.cos(q.arah), s = Math.sin(q.arah)
  for (let k = 0; k < N_PETI; k++) {
    // sisi forklift = sisi kanan truk yang menghadap barat
    const p = o.peti[k]!, u = DI_BAK[k]!, w = -GESER
    p.ada = q.ada && t >= TARUH[k]!; p.x = q.x + c * u + s * w; p.z = q.z - s * u + c * w; p.y = TRUK.yBak; p.arah = q.arah
  }
  const p = o.peti[N_PETI]!, naik = TARUH.findIndex((a, k) => t >= a && t < AMBIL[k]!)
  p.ada = naik < 0; p.x = f.x; p.z = f.z + JULUR; p.y = o.garpu; p.arah = 0
}
