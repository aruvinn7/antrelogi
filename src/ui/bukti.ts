import { useEffect } from 'react'
import { gunakanKeadaan, type Keadaan } from '../keadaan'

/** klip.ts dimuat terpisah supaya tidak memperlambat layar pertama. */
let modul: typeof import('../adegan/klip') | null = null

function selesaikan(s: Keadaan) {
  if (!modul || !s.rekaman || s.statusRekaman !== 'siap') return
  if (!s.bukti || s.halaman !== 'tur') return
  gunakanKeadaan.setState({ bukti: null, jam: modul.klipPos(s.bukti, s.rekaman).mulai, ...(s.gerakDikurangi ? {} : { jeda: false }) })
}

export function gunakanBukti() {
  useEffect(() => {
    let aktif = true
    void import('../adegan/klip').then((m) => {
      modul = m
      if (aktif) selesaikan(gunakanKeadaan.getState())
    })
    const lepas = gunakanKeadaan.subscribe((s, lama) => {
      if (s.bukti !== lama.bukti || s.rekaman !== lama.rekaman || s.statusRekaman !== lama.statusRekaman) selesaikan(s)
    })
    return () => {
      aktif = false
      lepas()
    }
  }, [])
}
