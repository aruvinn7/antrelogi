import { useEffect } from 'react'
import { akhirJam, gunakanKeadaan, jamAdegan } from '../keadaan'

/** Waktu nyata: orang berjalan dan mobil melaju seperti aslinya. */
const LAJU = 1
const SELANG_TAMPIL = 100

/**
 * Satu-satunya yang memajukan jam. Berhenti saat tab tidak terlihat karena memakai requestAnimationFrame.
 * Selama terminal dimuat jamnya menunggu: ceritanya mulai saat terlihat, dan prosesor HP tidak dibagi dengan bingkai yang tidak tampak.
 */
export function gunakanPemutar() {
  const jalan = gunakanKeadaan((s) => !s.jeda && s.rekaman !== null && s.mode3d !== 'memuat' && s.halaman !== 'metodologi')
  useEffect(() => {
    if (!jalan) return
    let nomor = 0
    let lalu = performance.now()
    let tampil = lalu
    const maju = (kini: number) => {
      nomor = requestAnimationFrame(maju)
      const dt = Math.min(0.1, Math.max(0, kini - lalu) / 1000)
      lalu = kini
      const ujung = akhirJam(gunakanKeadaan.getState().rekaman)
      jamAdegan.laju = LAJU
      jamAdegan.t = Math.min(ujung, jamAdegan.t + dt * jamAdegan.laju)
      if (jamAdegan.t >= ujung) gunakanKeadaan.setState({ jam: ujung, jeda: true })
      else if (kini - tampil >= SELANG_TAMPIL) {
        tampil = kini
        gunakanKeadaan.setState({ jam: jamAdegan.t })
      }
    }
    nomor = requestAnimationFrame(maju)
    return () => {
      cancelAnimationFrame(nomor)
      jamAdegan.laju = 0
    }
  }, [jalan])
}
