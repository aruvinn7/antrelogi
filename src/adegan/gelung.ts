/** Dt terpanjang yang diteruskan ke gerak, detik. */
export const DT_MAKS = 0.05
/** Setelah ada perubahan, gambar terus selama ini supaya transisi di dalam bagian selesai. */
export const EKOR = 0.7

export interface Gelung {
  /** Minta gambar selama `detik` ke depan. */
  minta(detik?: number): void
  /** false = kanvas di luar layar */
  terlihat(ya: boolean): void
  /** jarak minimum antarframe, ms; 0 = secepat layar */
  jeda: number
  readonly jumlahGambar: number
  tahan(ya: boolean): void
  buang(): void
}

/**
 * requestAnimationFrame yang hanya menggambar bila perlu.
 * `periksa(dt)` murah, dipanggil tiap frame, dan menjawab apakah ada yang berubah; `gambar(dt, selang)` yang mahal.
 * selang = jarak nyata dari gambar sebelumnya (ms), 0 bila gambar sebelumnya bukan frame yang berurutan.
 */
export function buatGelung(periksa: (dt: number) => boolean, gambar: (dt: number, selang: number) => void): Gelung {
  let id = 0, lalu = 0, gambarLalu = 0, berurutan = false, sisa = EKOR, tampak = true, ditahan = false, jumlah = 0
  const putar = (kini: number) => {
    id = requestAnimationFrame(putar)
    if (!tampak || ditahan) { lalu = kini; berurutan = false; return }
    if (g.jeda && kini - lalu < g.jeda - 2) return
    const dt = Math.min(DT_MAKS, Math.max(0, (kini - lalu) / 1000))
    lalu = kini
    const berubah = periksa(dt)
    if (!berubah && sisa <= 0) { berurutan = false; return }
    sisa -= dt
    const selang = berurutan ? kini - gambarLalu : 0
    gambarLalu = kini; berurutan = true; jumlah++
    gambar(dt, selang)
  }
  const tab = () => {
    cancelAnimationFrame(id)
    berurutan = false
    if (!document.hidden) { lalu = performance.now(); sisa = Math.max(sisa, 0.05); id = requestAnimationFrame(putar) }
  }
  const g: Gelung = {
    jeda: 0,
    get jumlahGambar() { return jumlah },
    minta(detik = EKOR) { if (detik > sisa) sisa = detik },
    terlihat(ya) { if (ya && !tampak) sisa = Math.max(sisa, 0.05); tampak = ya },
    tahan(ya) { ditahan = ya; if (!ya) sisa = Math.max(sisa, 0.05) },
    buang() { cancelAnimationFrame(id); document.removeEventListener('visibilitychange', tab) },
  }
  document.addEventListener('visibilitychange', tab)
  tab()
  return g
}
