import { create } from 'zustand'
import type { PosTur } from '../konten/naskah'

export type IsiDialog = { jenis: 'istilah-kecil'; id: string; x: number; y: number } | { jenis: 'istilah' } | { jenis: 'grafik'; pos: PosTur } | { jenis: 'ubah' } | { jenis: 'pintasan' } | { jenis: 'menu' } | null

export const gunakanDialog = create<{ dialog: IsiDialog }>()(() => ({ dialog: null }))
export const bukaDialog = (dialog: IsiDialog) => gunakanDialog.setState({ dialog })
export const tutupDialog = () => gunakanDialog.setState({ dialog: null })
