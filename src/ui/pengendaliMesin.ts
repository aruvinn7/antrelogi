import { useEffect } from 'react'
import { catatSelesai, gunakanKeadaan, kondisiAdegan, type Keadaan } from '../keadaan'
import { kendaliAwal, samaKendali, TANTANGAN } from '../konten/simulator'
import { buatKlienMesin, PermintaanUsang } from '../mesin/klien'
import { JUMLAH_VARIASI } from '../mesin/tetapan'
import { KENDALI_AWAL, type Hasil, type Kendali, type KlienMesin } from '../mesin/tipe'
import { nilai } from './simulator/tantangan'

const VARIASI_PENUH = JUMLAH_VARIASI
const VARIASI_HEMAT = 16
/** Bila kondisi awal butuh lebih lama dari ini, rancangan baru ditampilkan dulu dari variasi lebih sedikit, lalu disempurnakan. Milidetik. */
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
  const awal = new Map<number, Promise<Hasil>>()
  let hemat = false
  /** Tantangan dinilai dari semua pagi, juga di perangkat lambat. Kondisi awal sudah pernah dihitung penuh. */
  const variasi = () => (hemat && !baca().tantangan && !kendaliAwal(baca().kendali) ? VARIASI_HEMAT : VARIASI_PENUH)
  let diminta: { k: Kendali; variasi: number } | null = null
  let rekamanDiminta: Kendali | null = null
  let tunda: ReturnType<typeof setTimeout> | undefined

  /** Pembanding, bila pengunjung langsung membuka kondisi lain. Kalah oleh permintaan yang lebih baru, lalu dicoba lagi sesudahnya. */
  function rekamAwal() {
    if (baca().rekamanAwal) return
    adegan.rekaman(KENDALI_AWAL).then((rekamanAwal) => berhenti || atur({ rekamanAwal }), () => undefined)
  }
  const abaikan = (g: unknown) => berhenti || g instanceof PermintaanUsang

  function rekam(s: Keadaan) {
    if (s.halaman === 'metodologi') return
    const k = kondisiAdegan(s)
    // X-ray dan ban dari tur sama artinya dengan tuas di simulator
    const isi: Kendali = { ...k.kendali, ...k.coba }
    if (rekamanDiminta && samaKendali(rekamanDiminta, isi)) return
    rekamanDiminta = isi
    atur({ statusRekaman: 'menghitung' })
    adegan.rekaman(k.kendali, undefined, k.coba).then(
      (rekaman) => {
        if (berhenti) return
        if (kendaliAwal(isi)) atur({ rekaman, rekamanAwal: rekaman, statusRekaman: 'siap' })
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

  function ambilAwal(n: number): Promise<Hasil> {
    let janji = awal.get(n)
    if (!janji) {
      janji = penghitung.hasil(KENDALI_AWAL, n)
      awal.set(n, janji)
      janji.catch(() => awal.delete(n))
    }
    return janji
  }

  /** Hasil cepat diganti hasil dari semua pagi, supaya angkanya sama dengan di tur. Bila gagal, hasil cepatnya tetap tampil. */
  async function sempurnakan(ini: { k: Kendali }) {
    try {
      const hasilAwal = await ambilAwal(VARIASI_PENUH)
      if (berhenti || diminta !== ini) return
      const hasil = await penghitung.hasil(ini.k, VARIASI_PENUH)
      if (!berhenti && diminta === ini) atur({ hasilAwal, hasil })
    } catch {
      /* rancangan sudah berubah, atau mesinnya gagal */
    }
  }

  async function hitung() {
    const k = baca().kendali
    if (diminta?.k === k && diminta.variasi === variasi()) return
    const ini = { k, variasi: variasi() }
    diminta = ini
    atur({ statusHasil: 'menghitung' })
    try {
      const mulai = performance.now()
      const baru = !awal.has(ini.variasi)
      let hasilAwal = await ambilAwal(ini.variasi)
      if (berhenti || diminta !== ini) return
      if (baru && !hemat && performance.now() - mulai > BATAS_LAMBAT) {
        hemat = true
        ini.variasi = variasi()
        hasilAwal = await ambilAwal(ini.variasi)
        if (berhenti || diminta !== ini) return
      }
      const hasil = kendaliAwal(k) ? hasilAwal : await penghitung.hasil(k, ini.variasi)
      if (berhenti || diminta !== ini) return
      atur({ hasilAwal, hasil, hasilUntuk: k, statusHasil: 'siap' })
      const t = TANTANGAN.find((x) => x.id === baca().tantangan)
      if (t && nilai(t, k, hasil, false) === null) catatSelesai(t.id)
      if (ini.variasi < VARIASI_PENUH) await sempurnakan(ini)
    } catch (g) {
      if (abaikan(g) || diminta !== ini) return
      diminta = null
      atur({ statusHasil: 'gagal' })
    }
  }

  function periksa(s: Keadaan, lama?: Keadaan) {
    if (!lama || s.halaman !== lama.halaman || s.pos !== lama.pos || s.sakelar !== lama.sakelar || s.sisi !== lama.sisi || s.kendali !== lama.kendali) rekam(s)
    if (s.halaman === 'simulator' && (!lama || s.halaman !== lama.halaman || s.kendali !== lama.kendali || s.tantangan !== lama.tantangan)) {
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
