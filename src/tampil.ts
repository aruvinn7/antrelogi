/**
 * Selesai saat teks dari HTML (scripts/prarender.mjs) sudah tampil di layar. Pekerjaan yang menggambar ulang halaman atau menyiapkan WebGL menunggu ini:
 * bila lebih dulu, kartu grafis sibuk sampai sedetik lebih dan teks pertamanya ikut tertahan.
 */
export const sesudahTampil = new Promise<void>((selesai) => {
  if (typeof document === 'undefined') return selesai()
  const cek = () => performance.getEntriesByName('first-contentful-paint').length > 0
  // Tanpa isi awal, atau tabnya di belakang: tidak ada yang akan tampil lebih dulu
  const kosong = !document.querySelector('[data-prarender]') || document.documentElement.classList.contains('bukan-awal')
  if (kosong || document.hidden || typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes?.includes('paint') || cek()) return selesai()
  const p = new PerformanceObserver(() => { if (cek()) { p.disconnect(); selesai() } })
  p.observe({ type: 'paint', buffered: true })
  setTimeout(selesai, 3000)
})
