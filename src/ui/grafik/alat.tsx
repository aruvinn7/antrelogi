import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { gunakanKeadaan } from '../../keadaan'

/** Lebar nyata wadah: grafik digambar dalam piksel supaya hurufnya tidak mengecil di HP. */
export function gunakanLebar() {
  const ref = useRef<HTMLDivElement>(null)
  const [lebar, setLebar] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ukur = () => setLebar(Math.floor(el.clientWidth))
    ukur()
    const p = new ResizeObserver(ukur)
    p.observe(el)
    return () => p.disconnect()
  }, [])
  return [ref, lebar] as const
}

/** Angka meluncur ke nilai barunya, supaya perubahannya terlihat. */
export function gunakanLuncur(tujuan: number[]): number[] {
  const diam = gunakanKeadaan((s) => s.gerakDikurangi)
  const [kini, setKini] = useState(tujuan)
  const terakhir = useRef(tujuan)
  const kunci = tujuan.join()
  useEffect(() => {
    const awal = terakhir.current
    const akhir = kunci.split(',').map(Number)
    if (diam || awal.length !== akhir.length) {
      terakhir.current = akhir
      setKini(akhir)
      return
    }
    let nomor = 0
    let mulai = 0
    const maju = (t: number) => {
      mulai ||= t
      const p = Math.min(1, (t - mulai) / 450)
      const e = 1 - (1 - p) ** 3
      terakhir.current = akhir.map((b, i) => awal[i]! + (b - awal[i]!) * e)
      setKini(terakhir.current)
      if (p < 1) nomor = requestAnimationFrame(maju)
    }
    nomor = requestAnimationFrame(maju)
    return () => cancelAnimationFrame(nomor)
  }, [kunci, diam])
  return kini.length === tujuan.length ? kini : tujuan
}

export interface Kiat {
  x: number
  y: number
  isi: ReactNode
}
/** Wadah gambar: lebar terukur, garis bantu penunjuk, dan kotak kecil berisi angkanya. */
export function Kanvas({ tinggi, label, cari, children }: { tinggi: (lebar: number) => number; label: string; cari?: (x: number, y: number, lebar: number) => Kiat | null; children: (lebar: number, tinggi: number) => ReactNode }) {
  const [ref, lebar] = gunakanLebar()
  const [kiat, setKiat] = useState<Kiat | null>(null)
  const t = tinggi(lebar)
  const gerak = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setKiat(cari!(e.clientX - r.left, e.clientY - r.top, lebar))
  }
  return (
    <div className="g-kanvas" ref={ref} style={{ height: t }}>
      {lebar ? (
        <svg width={lebar} height={t} role="img" aria-label={label} {...(cari ? { onPointerMove: gerak, onPointerDown: gerak, onPointerLeave: () => setKiat(null) } : {})}>
          {children(lebar, t)}
        </svg>
      ) : null}
      {kiat ? (
        <div className="g-kiat" aria-hidden="true" style={{ left: Math.max(78, Math.min(lebar - 78, kiat.x)), top: kiat.y }} data-bawah={kiat.y < 70 ? '' : undefined}>
          {kiat.isi}
        </div>
      ) : null}
    </div>
  )
}

export interface IsiTabel {
  kepala: string[]
  baris: (string | number)[][]
}
/** Susunan tiap grafik: kendali di atas, gambar, keterangan warna, lalu tabel angkanya. */
export function Tata({ kendali, legenda, tabel, children }: { kendali?: ReactNode; legenda?: ReactNode; tabel: IsiTabel; children: ReactNode }) {
  return (
    <>
      {kendali ? <div className="g-kendali">{kendali}</div> : null}
      <div className="g-gambar">
        {legenda ? <ul className="g-legenda">{legenda}</ul> : null}
        {children}
      </div>
      <details className="g-tabel">
        <summary>Lihat angkanya</summary>
        <div className="gulir-tabel" tabIndex={0} role="region" aria-label="Tabel angka grafik">
          <table>
            <thead>
              <tr>{tabel.kepala.map((k) => <th key={k} scope="col">{k}</th>)}</tr>
            </thead>
            <tbody>
              {tabel.baris.map((b, i) => (
                <tr key={i}>{b.map((v, j) => (j ? <td key={j}>{v}</td> : <th key={j} scope="row">{v}</th>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
export const Kunci = ({ warna, garis, children }: { warna: string; garis?: boolean; children: ReactNode }) => (
  <li>
    <span className={garis ? 'g-kunci garis' : 'g-kunci'} style={{ background: warna }} />
    {children}
  </li>
)

export function Pilihan<T extends string>({ label, pilihan, nilai, ubah }: { label: string; pilihan: readonly { id: T; label: string; gambar?: ReactNode }[]; nilai: T; ubah: (id: T) => void }) {
  return (
    <div className="g-pilihan" role="group" aria-label={label}>
      {pilihan.map((p) => (
        <button key={p.id} type="button" aria-pressed={p.id === nilai} onClick={() => ubah(p.id)}>
          {p.gambar}
          <span>{p.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Batang tegak dengan ujung atas membulat. */
export function kolom(x: number, y: number, l: number, dasar: number, r = 4): string {
  const t = Math.max(0, dasar - y)
  const j = Math.min(r, t, l / 2)
  return `M${x} ${dasar}V${y + j}Q${x} ${y} ${x + j} ${y}H${x + l - j}Q${x + l} ${y} ${x + l} ${y + j}V${dasar}Z`
}
export const garisJalan = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
/** Garis bantu mendatar beserta angkanya. */
export const SumbuY = ({ nilai, y, x0, x1 }: { nilai: number[]; y: (v: number) => number; x0: number; x1: number }) => (
  <>
    {nilai.map((v) => (
      <g key={v}>
        <line x1={x0} x2={x1} y1={y(v)} y2={y(v)} className={v ? 'g-bantu' : 'g-dasar'} />
        <text x={x0 - 8} y={y(v) + 4} textAnchor="end">{v}</text>
      </g>
    ))}
  </>
)
