import type { GerakKamera } from './pesan'

const LUNCUR = 170 // ms gerak yang diteruskan sesudah dilepas
const DIAM = 8 // px sebelum tekanan di atas titik dianggap seretan

/**
 * Seperti peta: seret menggeser, klik kanan (atau Shift/Ctrl) + seret memutar, roda memperbesar ke arah kursor, klik ganda mendekat.
 * Layar sentuh: satu jari menggeser; dua jari memperbesar, memutar, dan menggeser.
 * Dipasang di wadah, bukan kanvas: gerak yang dimulai di atas titik bernomor ikut menggerakkan kamera, sedangkan tekanan diam tetap membuka posnya.
 */
export function pasangSentuh(kanvas: HTMLElement, kirim: (gerak: GerakKamera[]) => void): () => void {
  let antre: GerakKamera[] = []
  const kamera = {
    berhenti: () => { antre.push(['berhenti']) }, gaya: (j: 'seret' | 'zoom' | 'luncur') => { antre.push(['gaya', j]) }, geserLayar: (dx: number, dy: number) => { antre.push(['geser', dx, dy]) },
    putar: (az: number, el: number) => { antre.push(['putar', az, el]) }, perbesar: (kali: number, x?: number, y?: number) => { antre.push(['perbesar', kali, x, y]) },
  }
  const berubah = () => { const g = antre; antre = []; kirim(g) }
  const pemutus = new AbortController(), { signal } = pemutus
  const jari = new Map<number, { x: number; y: number }>()
  /** Jari yang turun di atas titik dan belum bergerak: letak mulanya. */
  const tertahan = new Map<number, { x: number; y: number }>()
  let putar = false, vx = 0, vy = 0, lalu = 0
  kanvas.style.touchAction = 'none'
  kanvas.style.cursor = 'grab'
  const dua = () => {
    const [a, b] = [...jari.values()] as [{ x: number; y: number }, { x: number; y: number }]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, jarak: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), sudut: Math.atan2(b.y - a.y, b.x - a.x) }
  }
  const letak = (e: MouseEvent) => { const r = kanvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }

  kanvas.addEventListener('pointerdown', (e) => {
    if (jari.size >= 2 || (e.pointerType === 'mouse' && jari.size)) return
    jari.set(e.pointerId, letak(e))
    if (e.target instanceof Element && e.target.closest('button') && jari.size < 2) tertahan.set(e.pointerId, letak(e))
    else { for (const id of jari.keys()) kanvas.setPointerCapture(id); tertahan.clear() }
    putar = e.pointerType === 'mouse' && (e.button !== 0 || e.shiftKey || e.ctrlKey)
    vx = vy = 0; lalu = e.timeStamp
    if (tertahan.size) return
    kanvas.style.cursor = 'grabbing'
    kamera.berhenti(); berubah()
  }, { signal })
  kanvas.addEventListener('pointermove', (e) => {
    const p = jari.get(e.pointerId)
    if (!p) return
    const tahan = tertahan.get(e.pointerId), q = letak(e)
    if (tahan) {
      if (Math.hypot(q.x - tahan.x, q.y - tahan.y) < DIAM) return
      // Sejak ditangkap wadah, lepasnya tidak lagi menjadi klik pada titik
      tertahan.delete(e.pointerId); kanvas.setPointerCapture(e.pointerId); kamera.berhenti(); berubah(); p.x = q.x; p.y = q.y; lalu = e.timeStamp
      return
    }
    const dx = q.x - p.x, dy = q.y - p.y
    kamera.gaya('seret')
    if (jari.size === 2) {
      const a = dua(); p.x = q.x; p.y = q.y; const b = dua()
      kamera.geserLayar(b.x - a.x, b.y - a.y)
      kamera.perbesar(b.jarak / a.jarak, b.x, b.y)
      let d = b.sudut - a.sudut; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI
      kamera.putar((d * 180) / Math.PI, 0)
    } else {
      p.x = q.x; p.y = q.y
      if (putar) kamera.putar(dx * 0.3, dy * 0.25)
      else kamera.geserLayar(dx, dy)
      const dt = Math.max(1, e.timeStamp - lalu), k = Math.min(1, dt / 40)
      vx += (dx / dt - vx) * k; vy += (dy / dt - vy) * k
    }
    lalu = e.timeStamp
    berubah()
  }, { signal })
  const lepas = (e: PointerEvent) => {
    const tunggal = jari.size === 1
    if (!jari.delete(e.pointerId)) return
    if (tertahan.delete(e.pointerId)) return
    if (jari.size) { vx = vy = 0; return }
    kanvas.style.cursor = 'grab'
    // Berhenti dulu baru dilepas: jangan meluncur
    if (!tunggal || e.timeStamp - lalu > 80 || Math.hypot(vx, vy) < 0.05) return
    kamera.gaya('luncur')
    if (putar) kamera.putar(vx * LUNCUR * 0.3, vy * LUNCUR * 0.25)
    else kamera.geserLayar(vx * LUNCUR, vy * LUNCUR)
    berubah()
  }
  kanvas.addEventListener('pointerup', lepas, { signal })
  kanvas.addEventListener('pointercancel', lepas, { signal })
  kanvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  kanvas.addEventListener('dblclick', (e) => {
    if (e.target instanceof Element && e.target.closest('button')) return
    const p = letak(e)
    kamera.gaya('luncur'); kamera.perbesar(1.8, p.x, p.y); berubah()
  }, { signal })
  kanvas.addEventListener('wheel', (e) => {
    e.preventDefault()
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, p = letak(e)
    kamera.gaya('zoom')
    // Cubitan papan sentuh datang sebagai ctrlKey
    kamera.perbesar(Math.exp(-Math.max(-120, Math.min(120, d)) * (e.ctrlKey ? 0.01 : 0.0018)), p.x, p.y); berubah()
  }, { passive: false, signal })
  return () => pemutus.abort()
}
