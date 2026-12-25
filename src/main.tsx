import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/overpass/wght.css'
import './index.css'
import { App } from './App'
import { mulaiTautan } from './ui/tautan'

mulaiTautan()
createRoot(document.getElementById('akar')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
