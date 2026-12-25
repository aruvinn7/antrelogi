import { useEffect, useRef, useState } from 'react'
import { Color, DoubleSide, Group, HemisphereLight, DirectionalLight, MeshStandardMaterial, NoToneMapping, OrthographicCamera, SRGBColorSpace, Scene, WebGLRenderer, type Material } from 'three'
import { perjalananRekaman, RUTE } from './bagian/apron'
import { DAFTAR } from './daftar'
import { Y_LANTAI2 } from './denah'
import { buatGelung, type Gelung } from './gelung'
import { BIDIKAN, KameraAdegan, pilihLod } from './kamera'
import { jadwalKoper } from './gerak-koper'
import { klipPos, titikKoper } from './klip'
import { median, PengawasMutu, pilihTangga, TANGGA, TANGGA_UJI } from './mutu'
import { pasangSentuh } from './sentuh'
import type { Aset, Bagian, Bahan, Bingkai, Mutu, NamaBahan, PropsAdegan, Tampilan } from './tipe'

/**
 * Pemilik satu-satunya WebGLRenderer.
 * - `jam` hanya DIBACA. Yang memajukan jam adalah pemanggil, karena denah 2D memakai jam yang sama.
 * - Tombol kamera: window.dispatchEvent(new CustomEvent('giliran:kamera', { detail: 'dekat' | 'jauh' | 'kiri' | 'kanan' })).
 * - Bagian yang berubah sendiri saat jam berhenti (misalnya gambar selesai dimuat) meminta gambar lewat
 *   alat.hamparan.dispatchEvent(new Event('gambar')). Muatan lewat `Aset` sudah otomatis.
 */
export interface PropsPanggung extends PropsAdegan {
  /** Untuk halaman uji: mutu tetap, tanpa kalibrasi. */
  mutuTetap?: Mutu
  daftar?: typeof DAFTAR
  onAlat?(alat: AlatUji): void
}
export interface AlatUji { renderer: WebGLRenderer; adegan: Scene; kamera: KameraAdegan; gelung: Gelung; /** gambar satu frame sekarang juga dan tunggu GPU selesai; ms */ gambar(): number; bingkai: Bingkai; tangga(): number; bagian: ReadonlyMap<string, Bagian> }

type Pembuat = { bahan(r: WebGLRenderer, m: Mutu): Bahan; cahaya(s: Scene, r: WebGLRenderer): { buang(): void }; aset(): Aset }
const TIRUAN: Pembuat = {
  bahan() {
    const warna: Record<NamaBahan, string> = { lantai: '#FFFFFF', dinding: '#FFFFFF', trim: '#6EC6F0', kaca: '#CBEAFA', baja: '#D8E2E9', karet: '#3C4A52', kain: '#2F8FCB', koper: '#2B5D8A', cat: '#FFFFFF', pesawat: '#FFFFFF', aspal: '#D3DCE1', apron: '#E6ECEF', tanah: '#EEF4F0', daun: '#93BF9A' }
    const peta = new Map<NamaBahan, Material>()
    return {
      ambil(n) { let b = peta.get(n); if (!b) { b = new MeshStandardMaterial({ color: warna[n], roughness: 0.8, ...(n === 'kaca' ? { transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false } : {}) }); peta.set(n, b) } return b },
      buang() { peta.forEach((b) => b.dispose()); peta.clear() },
    }
  },
  cahaya(adegan) {
    const langit = new HemisphereLight('#FFFFFF', '#F1F9FD', 2.4), matahari = new DirectionalLight('#FFFFFF', 0.9)
    matahari.position.set(0.3, 1, 0.62); adegan.add(langit, matahari)
    return { buang() { adegan.remove(langit, matahari) } }
  },
  aset: () => ({ geometri: async () => null, buang() {} }),
}
// Dipakai selama bahan.ts, cahaya.ts, dan aset.ts dibuat agen lain; berkas yang belum ada memakai TIRUAN.
const LUAR = import.meta.glob<Record<string, unknown>>(['./bahan.ts', './cahaya.ts', './aset.ts'])
async function muatPembuat(): Promise<Pembuat> {
  const ambil = async <T,>(berkas: string, nama: string, ganti: T): Promise<T> => {
    try { return ((await LUAR[berkas]?.())?.[nama] as T | undefined) ?? ganti } catch (e) { console.error(berkas, e); return ganti }
  }
  const [bahan, cahaya, aset] = await Promise.all([ambil('./bahan.ts', 'buatBahan', TIRUAN.bahan), ambil('./cahaya.ts', 'pasangCahaya', TIRUAN.cahaya), ambil('./aset.ts', 'buatAset', TIRUAN.aset)])
  return { bahan, cahaya, aset }
}

const LAMA_LARUT = 0.3, TUNDA_LARUT = 0.2, TUNGGU_ASET = 12000
const LANTAI_TAMPIL: Record<Tampilan, readonly [number, number]> = { keduanya: [1, 1], lantai1: [1, 0], lantai2: [1, 1] }

interface Hidup { minta(): void; buang(): void }

function pasang(wadah: HTMLElement, hamparan: HTMLElement, props: { current: PropsPanggung }, pembuat: Pembuat, hilang: () => void): Hidup {
  const kanvas = document.createElement('canvas')
  kanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  kanvas.setAttribute('aria-hidden', 'true')
  const renderer = new WebGLRenderer({ canvas: kanvas, antialias: true, powerPreference: 'high-performance', stencil: false })
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NoToneMapping
  wadah.prepend(kanvas)
  const lepas: (() => void)[] = []

  const p0 = props.current
  const hp = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 820
  const rasioMaks = hp ? 1.5 : 2
  const tetap = p0.mutuTetap
  const pengawas = new PengawasMutu(tetap ? { tinggi: 0, sedang: 2, rendah: 4 }[tetap] : TANGGA_UJI)
  const tangga = () => TANGGA[pengawas.tangga]!
  const rasio = () => Math.min(devicePixelRatio, rasioMaks, tangga().rasio)

  const adegan = new Scene(); adegan.background = new Color('#FFFFFF')
  const kamera3 = new OrthographicCamera(), kamera = new KameraAdegan()
  const L1 = new Group(), L2 = new Group(), tanah = new Group()
  L1.name = 'L1'; L2.name = 'L2'; tanah.name = 'T'
  L2.position.y = Y_LANTAI2
  adegan.add(tanah, L1, L2)

  const cahaya = pembuat.cahaya(adegan, renderer), bahan = pembuat.bahan(renderer, tangga().mutu), asetAsli = pembuat.aset()
  let menunggu = 0
  const aset: Aset = {
    geometri(f, b, l) { menunggu++; return asetAsli.geometri(f, b, l).finally(() => { menunggu--; gelung?.minta() }) },
    buang: () => asetAsli.buang(),
  }
  const bagian = new Map<string, Bagian>()
  const alat = { hamparan, pilihPos: (pos: PropsAdegan['pos']) => props.current.onPilihPos(pos), renderer, bahan, aset, mutu: tangga().mutu, tunggu: (p: Promise<unknown>) => { menunggu++; void p.finally(() => { menunggu--; gelung?.minta() }) } }
  for (const d of p0.daftar ?? DAFTAR) {
    // Satu bagian yang rusak tidak boleh mematikan seluruh adegan
    try {
      const b = d.buat(alat)
      bagian.set(d.nama, b); (d.lantai === 'L1' ? L1 : d.lantai === 'L2' ? L2 : tanah).add(b.akar)
    } catch (e) { console.error(`bagian ${d.nama}`, e) }
  }

  const awal = LANTAI_TAMPIL[p0.tampilan]
  const b: Bingkai = { t: p0.jam.t, laju: 0, rekaman: null, angkat: 0, yLantai2: Y_LANTAI2, pos: p0.pos, tampilan: p0.tampilan, lihatL1: awal[0], lihatL2: awal[1], ppm: 1, lod: 2, kamera: kamera3, kurangiGerak: p0.kurangiGerak }
  let tundaLarut = 0
  let siap = false, ikut = true, masukanTerakhir = performance.now()

  const aturLod = () => {
    b.ppm = kamera.ppm(rasio())
    const turun = tangga().turunLod || hp ? 1 : 0
    lodAsli = pilihLod(b.ppm, lodAsli)
    b.lod = Math.min(2, lodAsli + turun) as 0 | 1 | 2
  }
  let lodAsli: 0 | 1 | 2 = 2
  const koper = { x: 0, y: 0, z: 0 }

  const ukuran = () => {
    const w = wadah.clientWidth, h = wadah.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(rasio()); renderer.setSize(w, h, false)
    kamera.aturLayar(w, h); aturLod(); gelung?.minta()
  }
  const turunMutu = () => {
    const m = tangga().mutu
    bagian.forEach((x) => x.mutu?.(m)); ukuran()
  }

  /** Mengubah keadaan menurut props terbaru; true bila ada yang berubah. */
  const periksa = (dt: number): boolean => {
    const p = props.current
    let ubah = false
    const gantiPos = p.pos !== b.pos, gantiTampilan = p.tampilan !== b.tampilan
    b.kurangiGerak = p.kurangiGerak
    if (gantiPos || gantiTampilan) {
      b.pos = p.pos; b.tampilan = p.tampilan; ikut = true
      kamera.bidik(p.pos, p.tampilan, p.kurangiGerak, gantiTampilan)
      if (gantiTampilan) tundaLarut = p.kurangiGerak ? 0 : TUNDA_LARUT
      ubah = true
    }
    if (p.rekaman !== b.rekaman) {
      b.rekaman = p.rekaman
      if (p.rekaman) jadwalKoper(p.rekaman).luar = perjalananRekaman(p.rekaman).map((k) => ({ ...k, rute: RUTE[k.gate]! }))
      if (p.rekaman) for (const [nama, x] of bagian) try { x.rekaman?.(p.rekaman) } catch (e) { console.error(`rekaman ${nama}`, e) }
      ubah = true
    }
    if (p.jam.t !== b.t || p.jam.laju !== b.laju) { b.t = p.jam.t; b.laju = p.jam.laju; ubah = true }

    // Koper kuning diikuti kamera sampai pengunjung menggerakkan kameranya sendiri
    if (b.rekaman && ubah && ikut && b.pos === 'koper') {
      const k = klipPos('koper', b.rekaman)
      if (k.koper >= 0 && b.t >= k.mulai && b.t <= k.selesai) {
        titikKoper(b.rekaman, k.koper, b.t, Y_LANTAI2, koper)
        // Hanya bergeser sedikit ke arah koper: X-ray, semua cabang, dan kereta harus tetap di dalam layar
        const d = BIDIKAN.koper, u = 0.15
        kamera.ikuti(d.x + (koper.x - d.x) * u, 0, d.z + (koper.z - d.z) * u, p.kurangiGerak)
      }
    }

    const lihat = LANTAI_TAMPIL[b.tampilan]
    if (b.lihatL1 !== lihat[0] || b.lihatL2 !== lihat[1]) {
      if (tundaLarut > 0) tundaLarut -= dt
      else {
        const d = p.kurangiGerak ? 1 : dt / LAMA_LARUT
        b.lihatL1 += Math.max(-d, Math.min(d, lihat[0] - b.lihatL1)); b.lihatL2 += Math.max(-d, Math.min(d, lihat[1] - b.lihatL2))
      }
      ubah = true
    }
    if (kamera.langkah(dt)) ubah = true
    // Transisi di dalam bagian (larut, ganti LOD) butuh beberapa frame lagi sesudah perubahan terakhir
    if (ubah) gelung?.minta()
    // Setelah 60 detik tanpa masukan di pembuka, cukup 30 fps
    if (gelung) gelung.jeda = tangga().jedaMs || (b.pos === 'ringkasan' && performance.now() - masukanTerakhir > 60_000 ? 33 : 0)
    return ubah
  }
  const rusak = new Set<string>()
  const lukis = () => {
    L1.visible = b.lihatL1 > 0; L2.visible = b.lihatL2 > 0
    kamera.terapkan(kamera3); aturLod()
    for (const [nama, x] of bagian) try { x.perbarui?.(b) } catch (e) { if (!rusak.has(nama)) { rusak.add(nama); console.error(`perbarui ${nama}`, e) } }
    renderer.render(adegan, kamera3)
  }
  const piksel = new Uint8Array(4)
  const gambarTunggu = () => {
    const a = performance.now(), gl = renderer.getContext()
    lukis(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, piksel)
    return performance.now() - a
  }

  let gelung: Gelung | undefined
  let dibuang = false
  kamera.bidik(p0.pos, p0.tampilan, true)
  ukuran()
  const pantau = new ResizeObserver(ukuran); pantau.observe(wadah); lepas.push(() => pantau.disconnect())
  const diLayar = new IntersectionObserver((e) => gelung?.terlihat(e.at(-1)!.isIntersecting)); diLayar.observe(wadah); lepas.push(() => diLayar.disconnect())
  const disentuh = () => { ikut = false; dispatchEvent(new Event('giliran:disentuh')); masukanTerakhir = performance.now(); gelung?.minta() }
  lepas.push(pasangSentuh(wadah, kamera, rasio, disentuh))
  const perintah = (e: Event) => {
    const j = (e as CustomEvent<string>).detail
    const { pos, tampilan, kurangiGerak } = props.current, LANGKAH = 140
    if (j === 'awal') { kamera.bidik(pos, tampilan, kurangiGerak); disentuh(); ikut = true; return }
    kamera.gaya('luncur')
    if (j === 'dekat' || j === 'jauh') kamera.perbesar(j === 'dekat' ? 1.5 : 1 / 1.5, rasio())
    else if (j === 'putar-kiri' || j === 'putar-kanan') kamera.putar(j === 'putar-kiri' ? -30 : 30, 0)
    else if (j === 'kiri' || j === 'kanan') kamera.geserLayar(j === 'kiri' ? LANGKAH : -LANGKAH, 0)
    else if (j === 'atas' || j === 'bawah') kamera.geserLayar(0, j === 'atas' ? LANGKAH : -LANGKAH)
    else return
    if (props.current.kurangiGerak) kamera.lompat()
    disentuh()
  }
  addEventListener('giliran:kamera', perintah); lepas.push(() => removeEventListener('giliran:kamera', perintah))
  const minta = () => gelung?.minta()
  hamparan.addEventListener('gambar', minta); lepas.push(() => hamparan.removeEventListener('gambar', minta))
  const kabur = (e: Event) => { e.preventDefault(); gelung?.tahan(true); hilang() }
  kanvas.addEventListener('webglcontextlost', kabur); lepas.push(() => kanvas.removeEventListener('webglcontextlost', kabur))

  void (async () => {
    try {
      periksa(0)
      const batas = performance.now() + TUNGGU_ASET
      while (menunggu && performance.now() < batas) await new Promise((r) => setTimeout(r, 30))
      if (dibuang) return
      // Semua grup terlihat supaya programnya ikut dikompilasi sekarang, bukan saat tombol lantai ditekan
      L1.visible = L2.visible = true; kamera.terapkan(kamera3)
      await renderer.compileAsync(adegan, kamera3)
      if (dibuang) return
      gambarTunggu(); gambarTunggu()
      if (!tetap) {
        const catatan: number[] = [], selesai = performance.now() + 500
        while (catatan.length < 30 && (catatan.length < 8 || performance.now() < selesai)) catatan.push(gambarTunggu())
        pengawas.tangga = pilihTangga(median(catatan), Math.min(devicePixelRatio, rasioMaks))
        turunMutu()
      }
      gelung = buatGelung(periksa, (_, selang) => {
        lukis()
        if (!tetap && siap && pengawas.catat(gelung!.jeda ? 0 : selang)) turunMutu()
      })
      props.current.onAlat?.({ renderer, adegan, kamera, gelung, gambar: gambarTunggu, bingkai: b, tangga: () => pengawas.tangga, bagian })
      if (b.pos === 'ringkasan' && !b.kurangiGerak) { kamera.buka(); lukis() }
      siap = true
      props.current.onSiap()
    } catch (e) { console.error(e); if (!dibuang) props.current.onGagal('muat') }
  })()

  return {
    minta,
    buang() {
      dibuang = true
      gelung?.buang(); lepas.forEach((f) => f())
      bagian.forEach((x) => x.buang()); aset.buang(); bahan.buang(); cahaya.buang()
      renderer.dispose(); renderer.forceContextLoss(); kanvas.remove(); hamparan.replaceChildren()
    },
  }
}

export default function Panggung(p: PropsPanggung) {
  const wadah = useRef<HTMLDivElement>(null), hamparan = useRef<HTMLDivElement>(null), props = useRef(p)
  const hidup = useRef<Hidup | null>(null), hilangTerakhir = useRef(-Infinity)
  const [percobaan, ulang] = useState(0)
  useEffect(() => { props.current = p; hidup.current?.minta() })

  useEffect(() => {
    let batal = false, jam = 0
    const hilang = () => {
      props.current.onGagal('hilang')
      const kini = performance.now(), sering = kini - hilangTerakhir.current < 60_000
      hilangTerakhir.current = kini
      if (!sering) jam = window.setTimeout(() => ulang((n) => n + 1), 800)
    }
    void muatPembuat().then((pembuat) => {
      if (batal || !wadah.current || !hamparan.current) return
      try { hidup.current = pasang(wadah.current, hamparan.current, props, pembuat, hilang) } catch (e) { console.error(e); props.current.onGagal('webgl') }
    })
    return () => { batal = true; clearTimeout(jam); hidup.current?.buang(); hidup.current = null }
  }, [percobaan])

  return (
    <div ref={wadah} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <div ref={hamparan} style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }} />
    </div>
  )
}
