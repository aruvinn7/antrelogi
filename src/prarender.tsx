/** Dipakai scripts/prarender.mjs sesudah build: isi layar pertama sebagai HTML, supaya teksnya tampil sebelum JavaScript selesai diunduh. */
import { renderToString } from 'react-dom/server'
import { App } from './App'

export const isiAwal = () => renderToString(<App />)
