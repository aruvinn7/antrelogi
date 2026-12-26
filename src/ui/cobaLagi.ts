import type { Galat3d } from '../keadaan'

/**
 * Jeda sebelum 3D dicoba lagi, menurut banyaknya kegagalan beruntun; null = tunggu pengunjung menekan "Coba lagi".
 * Berkas yang gagal terambil (jaringan putus, server dihidupkan ulang) dicoba terus. WebGL yang ditolak browser tidak akan sembuh sendiri.
 */
export const jedaCoba = (galat: Galat3d, gagalKe: number): number | null => (galat === 'webgl' ? [2000, 6000] : [1500, 4000, 8000, 15000])[Math.min(gagalKe, galat === 'webgl' ? 3 : 4) - 1] ?? null

const KUNCI = 'antrelogi-muat-ulang', SELANG = 30 * 60_000
/**
 * Sesudah situs diperbarui, tab lama meminta berkas yang sudah tidak ada: hanya memuat ulang halaman yang menolong. Paling sering sekali per setengah jam,
 * dan hanya bila halamannya memang bisa diambil, supaya pengunjung tidak mendarat di halaman galat browser. Rancangan simulator tersimpan di alamat.
 */
export async function muatUlangHalaman(): Promise<boolean> {
  try {
    if (Date.now() - Number(sessionStorage.getItem(KUNCI) ?? 0) < SELANG) return false
    if (!(await fetch(location.pathname, { cache: 'no-store' })).ok) return false
    sessionStorage.setItem(KUNCI, String(Date.now()))
    location.reload()
    return true
  } catch {
    return false
  }
}
