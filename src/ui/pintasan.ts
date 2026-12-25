import { useEffect } from 'react'
import { aturLantai, gunakanKeadaan, jedaAtauPutar } from '../keadaan'
import { URUTAN, type PosId } from '../konten/naskah'
import { bukaDialog } from './dialogKeadaan'
import { menuju } from './tautan'

const KUNCI_SIMPAN = 'giliran-pintasan'
const SEMUA: PosId[] = ['ringkasan', ...URUTAN]

export function simpanPintasan(nyala: boolean) {
  gunakanKeadaan.setState({ pintasan: nyala })
  try {
    localStorage.setItem(KUNCI_SIMPAN, nyala ? '1' : '0')
  } catch {
    /* penyimpanan diblokir: pilihan berlaku sampai halaman ditutup */
  }
}

export const DAFTAR_TOMBOL: [string, string][] = [
  ['Tab, Enter, Spasi', 'Memilih dan menekan kontrol'],
  ['Panah', 'Menggeser adegan 3D, atau jamnya 5 menit bila grafik jam yang dipilih'],
  ['Q / E', 'Memutar adegan'],
  ['+ − 0', 'Memperbesar, memperkecil, kembali ke awal'],
  ['N / B', 'Pos berikutnya / sebelumnya'],
  ['1 2 3', 'Semua lantai, Lantai 2, Lantai 1'],
  ['J', 'Jeda atau lanjut'],
  ['Esc', 'Menutup panel'],
  ['?', 'Daftar tombol ini'],
]

export function gunakanPintasan() {
  useEffect(() => {
    try {
      if (localStorage.getItem(KUNCI_SIMPAN) === '0') gunakanKeadaan.setState({ pintasan: false })
    } catch {
      /* biarkan bawaan */
    }
    const tekan = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target
      if ((t instanceof Element && t.closest('input[type=search],input[type=text],textarea,select')) || document.querySelector('dialog[open]')) return
      const s = gunakanKeadaan.getState()
      if (e.key === 'Escape' && s.halaman === 'metodologi') return menuju(s.pos)
      if (e.key === '?') return bukaDialog({ jenis: 'pintasan' })
      if (!s.pintasan || s.halaman === 'metodologi') return
      const k = e.key.toLowerCase()
      if (k === 'n' || k === 'b') {
        if (s.halaman !== 'tur') return
        const tujuan = SEMUA[SEMUA.indexOf(s.pos) + (k === 'n' ? 1 : -1)]
        if (tujuan) menuju(tujuan)
      } else if (k === '1') aturLantai('keduanya')
      else if (k === '2') aturLantai('l2')
      else if (k === '3') aturLantai('l1')
      else if (k === 'j') jedaAtauPutar()
    }
    addEventListener('keydown', tekan)
    return () => removeEventListener('keydown', tekan)
  }, [])
}
