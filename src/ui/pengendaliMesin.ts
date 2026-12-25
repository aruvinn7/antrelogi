import { useEffect } from 'react'
import { gunakanKeadaan, kondisiAdegan, type Keadaan } from '../keadaan'
import { samaKendali } from '../konten/simulator'
import { buatKlienMesin, PermintaanUsang } from '../mesin/klien'
import { JUMLAH_VARIASI } from '../mesin/tetapan'
import { KENDALI_AWAL, type Hasil, type Kendali, type KlienMesin } from '../mesin/tipe'

const VARIASI_PENUH = JUMLAH_VARIASI
const VARIASI_HEMAT = 16
/** Bila kondisi awal butuh lebih lama dari ini, kedua sisi dihitung dengan variasi lebih sedikit. Milidetik. */
const BATAS_LAMBAT = 4000

let ulangi: () => void = () => undefined
export const hitungUlang = () => ulangi()

/** Menyambungkan keadaan dengan mesin. `buat` diganti tiruan hanya di uji. */
export function sambungkanMesin(buat: () => KlienMesin = () => buatKlienMesin()): () => void {
  // Dua klien: permintaan rekaman dan hasil tidak saling menunggu
  const adegan = buat()
  const penghitung = buat()
  const atur = gunakanKeadaan.setState
  const baca = gunakanKeadaan.getState
  let berhenti = false
  let awal: Promise<Hasil> | null = null
  let variasi = VARIASI_PENUH
  let diminta: Kendali | null = null
  let rekamanDiminta: ReturnType<typeof kondisiAdegan> | null = null
  let tunda: ReturnType<typeof setTimeout> | undefined

  const kondisiAwal = (k: ReturnType<typeof kondisiAdegan>) => !k.coba && samaKendali(k.kendali, KENDALI_AWAL)
  /** Pembanding, bila pengunjung langsung membuka kondisi lain. Kalah oleh permintaan yang lebih baru, lalu dicoba lagi sesudahnya. */
  function rekamAwal() {
    if (baca().rekamanAwal) return
    adegan.rekaman(KENDALI_AWAL).then((rekamanAwal) => berhenti || atur({ rekamanAwal }), () => undefined)
  }
  const abaikan = (g: unknown) => berhenti || g instanceof PermintaanUsang

  function rekam(s: Keadaan) {
    if (s.halaman === 'metodologi') return
    const k = kondisiAdegan(s)
    if (rekamanDiminta && samaKendali(rekamanDiminta.kendali, k.kendali) && rekamanDiminta.coba?.xray === k.coba?.xray && rekamanDiminta.coba?.ban === k.coba?.ban) return
    rekamanDiminta = k
    atur({ statusRekaman: 'menghitung' })
    adegan.rekaman(k.kendali, undefined, k.coba).then(
      (rekaman) => {
        if (berhenti) return
        if (kondisiAwal(k)) atur({ rekaman, rekamanAwal: rekaman, statusRekaman: 'siap' })
        else {
          atur({ rekaman, statusRekaman: 'siap' })
          rekamAwal()
        }
      },
      (g) => {
        if (abaikan(g)) return
        rekamanDiminta = null
        atur({ statusRekaman: 'gagal' })
      },
    )
  }

  function ambilAwal(): Promise<Hasil> {
    if (awal) return awal
    const janji = (async () => {
      const mulai = performance.now()
      const h = await penghitung.hasil(KENDALI_AWAL, VARIASI_PENUH)
      if (performance.now() - mulai <= BATAS_LAMBAT) return h
      variasi = VARIASI_HEMAT
      return penghitung.hasil(KENDALI_AWAL, VARIASI_HEMAT)
    })()
    awal = janji
    janji.catch(() => {
      awal = null
    })
    return janji
  }

  async function hitung() {
    const k = baca().kendali
    if (diminta === k) return
    diminta = k
    atur({ statusHasil: 'menghitung' })
    try {
      const hasilAwal = await ambilAwal()
      if (berhenti || diminta !== k) return
      const hasil = samaKendali(k, KENDALI_AWAL) ? hasilAwal : await penghitung.hasil(k, variasi)
      if (berhenti || diminta !== k) return
      atur({ hasilAwal, hasil, hasilUntuk: k, statusHasil: 'siap' })
    } catch (g) {
      if (abaikan(g) || diminta !== k) return
      diminta = null
      atur({ statusHasil: 'gagal' })
    }
  }

  function periksa(s: Keadaan, lama?: Keadaan) {
    if (!lama || s.halaman !== lama.halaman || s.pos !== lama.pos || s.sakelar !== lama.sakelar || s.sisi !== lama.sisi || s.kendali !== lama.kendali) rekam(s)
    if (s.halaman === 'simulator' && (!lama || s.halaman !== lama.halaman || s.kendali !== lama.kendali)) {
      clearTimeout(tunda)
      tunda = setTimeout(hitung, 120)
    }
  }
  ulangi = () => {
    diminta = null
    rekam(baca())
    void hitung()
  }
  const lepas = gunakanKeadaan.subscribe(periksa)
  periksa(baca())
  return () => {
    berhenti = true
    clearTimeout(tunda)
    lepas()
    adegan.tutup()
    penghitung.tutup()
  }
}

export function gunakanMesin() {
  useEffect(() => sambungkanMesin(), [])
}
