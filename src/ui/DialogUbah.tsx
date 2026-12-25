/** "Ubah sendiri" saat pengunjung sudah punya rancangan: ia yang memilih, supaya rancangannya tidak tertimpa diam-diam. */
import { gunakanKeadaan, kendaliOpsi, opsiTur } from '../keadaan'
import type { PosTur } from '../konten/naskah'
import { kendaliAwal, samaKendali } from '../konten/simulator'
import { Kepala, Kotak } from './Dialog'
import { gunakanDialog, tutupDialog } from './dialogKeadaan'
import { alamatPos, tulisTautan } from './tautan'

/** Benar bila membuka contoh akan mengganti rancangan yang ada. */
export const akanTertimpa = (pos: PosTur) => {
  const s = gunakanKeadaan.getState()
  return !kendaliAwal(s.kendali) && !samaKendali(s.kendali, kendaliOpsi(opsiTur(s, pos)!))
}

export function DialogUbah({ pos }: { pos: PosTur }) {
  const buka = gunakanDialog((s) => s.dialog?.jenis === 'ubah')
  const opsi = gunakanKeadaan((s) => opsiTur(s, pos))!
  return (
    <Kotak buka={buka} kelas="dialog-tengah" label="Kamu sudah punya rancangan">
      <Kepala judul="Kamu sudah punya rancangan" />
      <PilihanUbah lanjut={alamatPos(pos)} contoh={tulisTautan(pos, kendaliOpsi(opsi))} nama={opsi.label} />
    </Kotak>
  )
}

export const PilihanUbah = ({ lanjut, contoh, nama }: { lanjut: string; contoh: string; nama: string }) => (
  <>
    <p>Mau melanjutkannya, atau mulai dari contoh yang sedang diputar ({nama})?</p>
    <div className="pilihan-ubah">
      <a className="tombol utama" href={lanjut} onClick={tutupDialog}>Lanjutkan rancanganku</a>
      <a className="tombol" href={contoh} onClick={tutupDialog}>Pakai contoh ini</a>
    </div>
    <p className="kecil">Bila memakai contoh, rancanganmu bisa kembali lewat Urungkan.</p>
  </>
)
