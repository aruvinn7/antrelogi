import { useEffect } from 'react'
import { gunakanKeadaan, opsiTur, type Keadaan } from '../keadaan'

/** klip.ts dimuat terpisah supaya tidak memperlambat layar pertama. */
let modul: typeof import('../adegan/klip') | null = null
export const siapkanKlip = async () => (modul ??= await import('../adegan/klip'))

export function selesaikan(s: Keadaan) {
  if (!modul || !s.rekaman || s.statusRekaman !== 'siap') return
  if (!s.bukti || s.halaman === 'metodologi') return
  const tur = s.halaman === 'tur'
  // Pilihan yang memindahkan jam tetap berlaku saat posnya dibuka lagi
  const pilihan = tur && s.sakelar[s.bukti] ? opsiTur(s, s.bukti)?.jam : undefined
  // Di simulator, jeda pengunjung dihormati
  gunakanKeadaan.setState({ bukti: null, jam: pilihan ?? modul.klipPos(s.bukti, s.rekaman).mulai, ...(s.gerakDikurangi || !tur ? {} : { jeda: false }) })
}

export function gunakanBukti() {
  useEffect(() => {
    let aktif = true
    void siapkanKlip().then(() => {
      if (aktif) selesaikan(gunakanKeadaan.getState())
    })
    const lepas = gunakanKeadaan.subscribe((s, lama) => {
      if (s.bukti !== lama.bukti || s.halaman !== lama.halaman || s.rekaman !== lama.rekaman || s.statusRekaman !== lama.statusRekaman) selesaikan(s)
    })
    return () => {
      aktif = false
      lepas()
    }
  }, [])
}
