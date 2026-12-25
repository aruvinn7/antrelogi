/** Penilaian tantangan, dipakai ikhtisar, tiap pos, dan pencatat keberhasilan. */
import type { PosTur } from '../../konten/naskah'
import { tersendat } from '../../konten/papan'
import { halangan, type Tantangan } from '../../konten/simulator'
import { JUMLAH_VARIASI } from '../../mesin/tetapan'
import { jamPetugasKendali } from '../../mesin/turunan'
import type { Hasil, Kendali } from '../../mesin/tipe'

/** undefined = belum bisa dinilai: hitungannya usang, atau baru dari sebagian pagi. null = berhasil. */
export const nilai = (t: Tantangan, k: Kendali, h: Hasil | null, usang: boolean) => (h && !usang && h.jumlahVariasi >= JUMLAH_VARIASI ? halangan(t, k, h) : undefined)

/** Satu pos yang perlu dibuka lebih dulu. Antrean check-in dibenahi lewat jadwal, karena jam petugasnya dibatasi. */
export function posTantangan(t: Tantangan, k: Kendali, h: Hasil): PosTur {
  if (k.penumpangPersen !== t.penumpangPersen || (k.datangAwal ?? 0) !== 0) return 'datang'
  if (jamPetugasKendali(k) > t.jam) return 'jadwal'
  const { checkin, keamanan } = h.pos.sebabTerlambat
  return (tersendat(h) ?? (keamanan > checkin ? 'keamanan' : 'checkin')) === 'keamanan' ? 'keamanan' : 'jadwal'
}
