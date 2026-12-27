import { startTransition, StrictMode, useLayoutEffect } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource-variable/overpass/wght.css'
import './index.css'
import { App } from './App'
import { gunakanKeadaan } from './keadaan'
import { sesudahTampil } from './tampil'
import { mulaiTautan } from './ui/tautan'

const akar = document.getElementById('akar')!
/** Layar pertama sudah ada di HTML (scripts/prarender.mjs). Animasinya baru dijalankan setelah halamannya hidup. */
function Hidup() {
  useLayoutEffect(() => {
    akar.removeAttribute('data-prarender')
    document.documentElement.classList.remove('bukan-awal')
  }, [])
  return <App />
}
const isi = (
  <StrictMode>
    <Hidup />
  </StrictMode>
)
void sesudahTampil.then(() => {
  mulaiTautan()
  const s = gunakanKeadaan.getState()
  // HTML-nya dipakai langsung bila isinya memang sama; pengunjung lama atau alamat khusus digambar dari awal
  const sama = akar.hasChildNodes() && s.halaman === 'tur' && s.pos === 'ringkasan' && s.musim === 'semi' && !s.selesai.length && !s.gerakDikurangi
  // Transisi: React mencicil render pertamanya, jadi halaman tetap bisa disentuh
  startTransition(() => {
    if (sama) hydrateRoot(akar, isi)
    else createRoot(akar).render(isi)
  })
})
