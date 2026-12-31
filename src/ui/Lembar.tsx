import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Panah } from './Teks'

/** Kartu kiri di layar lebar; lembar bawah dua tinggi di layar sempit. */
export function Lembar({ children, kaki, kelas = '' }: { children: ReactNode | ((perkecil: () => void) => ReactNode); kaki?: ReactNode; kelas?: string }) {
  const [penuh, setPenuh] = useState(false)
  const [terpotong, setTerpotong] = useState(false)
  const isi = useRef<HTMLDivElement>(null)
  // Tepi bawah memudar bila isinya masih berlanjut
  useEffect(() => {
    const el = isi.current
    if (!el) return
    const ukur = () => setTerpotong(el.scrollHeight - el.scrollTop - el.clientHeight > 8)
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(el)
    const mutasi = new MutationObserver(ukur)
    mutasi.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] })
    el.addEventListener('scroll', ukur, { passive: true })
    return () => {
      pengamat.disconnect()
      mutasi.disconnect()
      el.removeEventListener('scroll', ukur)
    }
  }, [])
  return (
    <div className={`kartu ${kelas}`} data-tinggi={penuh ? 'penuh' : 'ringkas'} data-terpotong={terpotong ? '' : undefined}>
      <button type="button" className="pegangan" aria-expanded={penuh} aria-label={penuh ? 'Perkecil panel' : 'Perbesar panel'} onClick={() => setPenuh(!penuh)}>
        <span />
      </button>
      <div className="kartu-gulir" ref={isi}>
        {typeof children === 'function' ? children(() => setPenuh(false)) : children}
      </div>
      {/* Layar sempit: separuh isinya di bawah lipatan, termasuk pelajarannya */}
      {terpotong ? (
        <button type="button" className="ke-bawah" aria-label="Gulir ke bawah" onClick={() => isi.current?.scrollBy({ top: isi.current.clientHeight * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
          <Panah d="M10 4v12m-5-5l5 5 5-5" />
        </button>
      ) : null}
      {kaki}
    </div>
  )
}

let pernahBuka = false
/** Pindah pos atau panel memindahkan fokus ke judul, kecuali saat situs pertama kali dibuka. */
export function gunakanFokusJudul(kunci: string) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (pernahBuka) {
      ref.current?.focus({ preventScroll: true })
      ref.current?.closest('.kartu-gulir')?.scrollTo(0, 0)
    }
    const t = setTimeout(() => {
      pernahBuka = true
    })
    return () => clearTimeout(t)
  }, [kunci])
  return ref
}
