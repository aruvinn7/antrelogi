import { useEffect, useRef, useState } from 'react'
import { Color, Group, InstancedMesh, NoToneMapping, OrthographicCamera, SRGBColorSpace, Scene, Vector4, WebGLRenderer, type Material, type Mesh, type Object3D } from 'three'
import { buatAset, unduhAwal } from './aset'
import { perjalananRekaman, RUTE } from './bagian/apron'
import { buatBahan } from './bahan'
import { pasangCahaya } from './cahaya'
import { jeda, ukuranIrisan } from './cicil'
import type { DAFTAR } from './daftar'
import { Y_LANTAI2 } from './denah'
import { Penghalus, urutanBuram } from './gambar'
import { buatGelung, type Gelung } from './gelung'
import { KameraAdegan, pilihLod } from './kamera'
import { jadwalKoper } from './gerak-koper'
import { ikutiKoper } from './klip'
import { LuarPandang } from './luar-pandang'
import { layarKecil, PengawasMutu, persentil, pilihTangga, puncakTangga, rasioHp, TANGGA, TANGGA_UJI } from './mutu'
import { jadwalSiap, mintaJadwal } from './mulai-posisi'
import { mulaiRakit } from './mulai-rakit'
import { pasangSentuh } from './sentuh'
import { uFajar } from './suasana'
import type { Rekaman } from '../mesin/tipe'
import type { Aset, Bagian, Bingkai, Mutu, PropsAdegan, Tampilan } from './tipe'

declare const __MODEL__: readonly string[] | undefined
// Model diunduh sejak berkas ini dibaca, sementara geometri lain dibuat
if (typeof __MODEL__ !== 'undefined') unduhAwal(__MODEL__)
/** Diimpor terpisah supaya satu bagian yang rusak tidak mematikan halaman uji, yang membawa daftarnya sendiri. Berkasnya dimuat awal oleh vite.config.ts. */
const daftarBawaan = import('./daftar').then((m) => m.DAFTAR)
daftarBawaan.catch(() => {})
/** Rambu di dalam adegan digambar ke kanvas dengan huruf ini; menunggunya paling lama 1,5 detik. */
const huruf = Promise.race([Promise.resolve(document.fonts?.load('800 40px "Overpass Variable"')).catch(() => {}), new Promise((r) => setTimeout(r, 1500))])
/** Geometri statis mulai dihitung sekarang juga; pemasangan ulang memulai Worker baru. */
let rakitanAwal: ReturnType<typeof mulaiRakit> | null = mulaiRakit()

/**
 * Pemilik satu-satunya WebGLRenderer.
 * - `jam` hanya DIBACA. Yang memajukan jam adalah pemanggil, karena bilah waktu memakai jam yang sama.
 * - Tombol kamera: window.dispatchEvent(new CustomEvent('giliran:kamera', { detail: 'dekat' | 'jauh' | 'kiri' | 'kanan' })).
 * - Pemuatan dicicil: tiap bagian di daftar.ts dibuat dalam tugasnya sendiri, shader dikompilasi sambil jalan, lalu data dikirim ke GPU sedikit
 *   demi sedikit. Bagian baru ikut otomatis. Satu `buat()` sebaiknya di bawah 50 ms di laptop, karena isinya tidak bisa dipotong dari sini.
 * - LOD0 menyusul setelah adegan tampil (kecuali pembukanya memang dekat); di HP tidak pernah diminta.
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

const LAMA_LARUT = 0.3, TUNDA_LARUT = 0.2, TUNGGU_ASET = 12000
/** Atap turun ke gedung, dan musim berganti, dalam sekian detik. */
const LAMA_ATAP = 1.1, LAMA_MUSIM = 1.6, LAMA_FAJAR = 1.8
/** Meja tempat maket berdiri: sedikit lebih gelap daripada kartu putih, hangat saat musim gugur. */
const LATAR = { semi: new Color('#E6F0F7'), gugur: new Color('#F3ECE2'), fajar: new Color('#2B4263') }
const warnaLatar = (keluar: Color, musim: number, fajar: number) => { const k = fajar * fajar * (3 - 2 * fajar); uFajar.value = k; return keluar.lerpColors(LATAR.semi, LATAR.gugur, musim).lerp(LATAR.fajar, k) }
const LANTAI_TAMPIL: Record<Tampilan, readonly [number, number]> = { keduanya: [1, 1], lantai1: [1, 0], lantai2: [1, 1] }

interface Hidup { minta(): void; buang(): void }

function pasang(wadah: HTMLElement, hamparan: HTMLElement, props: { current: PropsPanggung }, hilang: () => void): Hidup {
  const kanvas = document.createElement('canvas')
  kanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  kanvas.setAttribute('aria-hidden', 'true')
  const renderer = new WebGLRenderer({ canvas: kanvas, antialias: true, powerPreference: 'high-performance', stencil: false })
  // Menanyakan galat tiap program menahan utas utama sampai program itu selesai disusun; cukup saat pengembangan
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NoToneMapping
  renderer.setOpaqueSort(urutanBuram() as unknown as Parameters<WebGLRenderer['setOpaqueSort']>[0])
  wadah.prepend(kanvas)
  const lepas: (() => void)[] = []
  const rakitan = rakitanAwal ?? mulaiRakit()
  rakitanAwal = null

  const p0 = props.current
  const hp = layarKecil()
  const luas = () => wadah.clientWidth * wadah.clientHeight
  const rasioMaks = () => (hp ? rasioHp(luas()) : 2)
  const tetap = p0.mutuTetap
  const pengawas = new PengawasMutu(tetap ? { tinggi: 0, sedang: 3, rendah: 5 }[tetap] : TANGGA_UJI)
  const tangga = () => TANGGA[pengawas.tangga]!
  /** Di laptop boleh melebihi rasio layar: gambar dikecilkan peramban. Kanvas dibatasi 9 juta piksel. Mutu tetap (halaman uji) mengikuti layar. */
  const rasio = () => Math.min(hp || tetap ? devicePixelRatio : 2, rasioMaks(), tangga().rasio, Math.sqrt(9e6 / Math.max(1, luas())))

  const adegan = new Scene(); const latar = warnaLatar(new Color(), props.current.musim === 'gugur' ? 1 : 0, props.current.cahaya === 'fajar' ? 1 : 0); adegan.background = latar
  const kamera3 = new OrthographicCamera(), kamera = new KameraAdegan()
  const L1 = new Group(), L2 = new Group(), tanah = new Group()
  L1.name = 'L1'; L2.name = 'L2'; tanah.name = 'T'
  L2.position.y = Y_LANTAI2
  adegan.add(tanah, L1, L2)

  const cahaya = pasangCahaya(adegan, renderer), penghalus = new Penghalus(renderer), bahan = buatBahan(renderer, tangga().mutu), asetAsli = buatAset()
  let menunggu = 0, rinciMenunggu = 0, bukaRinci = () => {}, bukaDekat = () => {}
  /** false sampai semua LOD1 terpasang: pembuka yang jauh cukup dengan LOD2, dan LOD1 dikerjakan sesudah adegan tampil. */
  let dekatSiap = false, dekatMenunggu = 0, dekatDibuka = false
  const giliranDekat = new Promise<void>((r) => { bukaDekat = () => { dekatDibuka = true; if (!dekatMenunggu) dekatSiap = true; r() } })
  /** true sejak semua LOD0 terpasang; sebelum itu LOD0 tidak dipakai supaya bentuk pengganti yang kasar tidak pernah tampak */
  let rinciSiap = false
  const giliranRinci = new Promise<void>((r) => { bukaRinci = r })
  const aset: Aset = {
    geometri(f, b, l, segera) {
      if (l === 0 && hp) l = 1
      if (l === 1 && !segera && !dekatDibuka) {
        dekatMenunggu++
        return giliranDekat.then(() => asetAsli.geometri(f, b, 1)).finally(() => { void jeda().then(() => { if (!--dekatMenunggu) { dekatSiap = true; gelung?.minta() } }) })
      }
      if (l > 0) { menunggu++; return asetAsli.geometri(f, b, l).finally(() => { menunggu--; gelung?.minta() }) }
      rinciMenunggu++
      return giliranRinci.then(() => asetAsli.geometri(f, b, 0)).finally(() => { void jeda().then(() => { if (!--rinciMenunggu) { rinciSiap = true; gelung?.minta() } }) })
    },
    buang: () => asetAsli.buang(),
  }
  const bagian = new Map<string, Bagian>()
  const alat = { hamparan, pilihPos: (pos: PropsAdegan['pos']) => props.current.onPilihPos(pos), renderer, bahan, aset, mutu: tangga().mutu, tunggu: (p: Promise<unknown>) => { menunggu++; void p.finally(() => { menunggu--; gelung?.minta() }) } }
  alat.tunggu(bahan.siap)

  const awal = LANTAI_TAMPIL[p0.tampilan]
  const b: Bingkai = { t: p0.jam.t, laju: 0, rekaman: null, angkat: 0, yLantai2: Y_LANTAI2, pos: p0.pos, tampilan: p0.tampilan, lihatL1: awal[0], lihatL2: awal[1], atap: p0.tampilan === 'keduanya' ? 1 : 0, musim: p0.musim === 'gugur' ? 1 : 0, fajar: p0.cahaya === 'fajar' ? 1 : 0, angin: 0, ppm: 1, lod: 2, kamera: kamera3, kurangiGerak: p0.kurangiGerak }
  let tundaLarut = 0
  cahaya.musim(b.musim)
  let siap = false, ikut = true, masukanTerakhir = performance.now()

  const aturLod = () => {
    b.ppm = kamera.ppm(rasio())
    const turun = tangga().turunLod || hp ? 1 : 0
    // Piksel tambahan yang nanti dikecilkan lagi tidak butuh model lebih rinci
    lodAsli = pilihLod(kamera.ppm(Math.min(rasio(), Math.max(1, devicePixelRatio))), lodAsli)
    b.lod = Math.min(2, Math.max(lodAsli + turun, rinciSiap ? 0 : dekatSiap ? 1 : 2)) as 0 | 1 | 2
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

  const jadwalLuar = (r: Rekaman) => { jadwalKoper(r).luar = perjalananRekaman(r).map((k) => ({ ...k, rute: RUTE[k.gate]! })) }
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
    // Jadwal orang disusun di Worker; adegan berganti begitu siap
    if (p.rekaman && p.rekaman !== b.rekaman && !jadwalSiap(p.rekaman)) void mintaJadwal(p.rekaman).then(() => gelung?.minta())
    else if (p.rekaman !== b.rekaman) {
      b.rekaman = p.rekaman
      if (p.rekaman) jadwalLuar(p.rekaman)
      if (p.rekaman) for (const [nama, x] of bagian) try { x.rekaman?.(p.rekaman) } catch (e) { console.error(`rekaman ${nama}`, e) }
      ubah = true
    }
    if (p.jam.t !== b.t || p.jam.laju !== b.laju) { b.t = p.jam.t; b.laju = p.jam.laju; ubah = true }

    // Koper kuning diikuti kamera sampai pengunjung menggerakkan kameranya sendiri
    if (b.rekaman && ubah && ikut && b.pos === 'koper') {
      if (ikutiKoper(b.rekaman, b.t, Y_LANTAI2, koper)) kamera.ikuti(koper.x, koper.y, koper.z, p.kurangiGerak)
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
    const atap = b.tampilan === 'keduanya' ? 1 : 0, musim = p.musim === 'gugur' ? 1 : 0
    if (b.atap !== atap) { const d = p.kurangiGerak ? 1 : dt / LAMA_ATAP; b.atap += Math.max(-d, Math.min(d, atap - b.atap)); ubah = true }
    if (b.musim !== musim) { const d = p.kurangiGerak ? 1 : dt / LAMA_MUSIM; b.musim += Math.max(-d, Math.min(d, musim - b.musim)); warnaLatar(latar, b.musim, b.fajar); cahaya.musim(b.musim); ubah = true }
    const fajar = p.cahaya === 'fajar' ? 1 : 0
    if (b.fajar !== fajar) { const d = p.kurangiGerak ? 1 : dt / LAMA_FAJAR; b.fajar += Math.max(-d, Math.min(d, fajar - b.fajar)); warnaLatar(latar, b.musim, b.fajar); ubah = true }
    if (p.jam.laju > 0 && !p.kurangiGerak) b.angin += dt
    const ubahKamera = kamera.langkah(dt)
    if (ubahKamera) ubah = true
    // Transisi di dalam bagian (larut, ganti LOD) butuh beberapa frame lagi sesudah perubahan terakhir
    if (ubah) gelung?.minta()
    // Tanpa masukan, cukup 30 fps: di pembuka setelah 60 detik; di HP setelah 12 detik di mana pun, supaya tidak cepat panas
    if (gelung) gelung.jeda = tangga().jedaMs || ((hp ? !ubahKamera && performance.now() - masukanTerakhir > 12_000 : b.pos === 'ringkasan' && performance.now() - masukanTerakhir > 60_000) ? 33 : 0)
    // Sudah dua bingkai tidak ada yang digambar: adegan diam, jadi haluskan sedikit demi sedikit
    if (ubah) bingkaiDiam = 0
    else if (siap && ++bingkaiDiam > 2 && !hp && tangga().mutu !== 'rendah' && !penghalus.selesai) penghalus.langkah(adegan, kamera3)
    return ubah
  }
  let bingkaiDiam = 0
  const rusak = new Set<string>()
  const perbaruiSatu = (nama: string, x: Bagian) => { try { x.perbarui?.(b) } catch (e) { if (!rusak.has(nama)) { rusak.add(nama); console.error(`perbarui ${nama}`, e) } } }
  let luarPandang: LuarPandang | undefined
  const lukis = () => {
    L1.visible = b.lihatL1 > 0; L2.visible = b.lihatL2 > 0
    kamera.terapkan(kamera3); aturLod()
    for (const [nama, x] of bagian) perbaruiSatu(nama, x)
    luarPandang?.terap(kamera3)
    renderer.render(adegan, kamera3)
    bingkaiDiam = 0; penghalus.ulang()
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

  /** Menunggu GPU menyusul tanpa memblokir utas utama. */
  const tungguGpu = async () => {
    const gl = renderer.getContext() as WebGL2RenderingContext, tanda = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!tanda) return
    gl.flush()
    while (!dibuang && gl.clientWaitSync(tanda, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 4))
    gl.deleteSync(tanda)
  }
  /** Tiap langkah dalam tugasnya sendiri; false bila adegan sudah dibuang. */
  const lanjut = async () => { await jeda(); return !dibuang }
  const LAPIS_TUNDA = 31
  /**
   * Boleh dipanaskan: yang tersembunyi hanya bila geometri sungguhannya sudah terpasang. Pengganti kosong tanpa normal membuat three menyusun shader tanpa vNormal, dan
   * gagal dikompilasi; yang tersembunyi seperti itu dibiarkan tersembunyi.
   */
  const terisi = (x: Object3D) => { const a = (x as Mesh).geometry.attributes; return !!a.position && (x.visible || !!a.normal) }
  /**
   * Menyusun program hanya untuk yang tampil dan untuk mesh yang modelnya masih diunduh (penggantinya punya normal tanpa position); sisanya menyusul di siapkanLarut().
   * Satu program butuh 0,1 sampai 0,5 detik di GPU bawaan, jadi yang tidak dipakai pembuka tidak boleh ikut mengantre.
   */
  const susunProgram = (akar: Object3D) => {
    const lewat: [Mesh, Mesh['material']][] = []
    const telusur = (x: Object3D, tampak: boolean) => {
      tampak &&= x.visible
      if ('geometry' in x && 'material' in x) { const m = x as Mesh, a = m.geometry.attributes; if (!(tampak && a.position) && (a.position || !a.normal)) lewat.push([m, m.material]) }
      for (const y of x.children) telusur(y, tampak)
    }
    telusur(akar, true)
    for (const [m] of lewat) m.material = undefined as unknown as Mesh['material']
    try { return renderer.compileAsync(akar, kamera3, adegan) } finally { for (const [m, asal] of lewat) m.material = asal }
  }
  /** Bahan dan geometri tiap mesh saat terakhir dipanaskan; bila salah satunya berganti, mesh itu dipanaskan lagi. */
  const sudahHangat = new Map<Object3D, string>()
  const rupa = (x: Object3D) => { const m = x as Mesh; return `${(m.material as Material).uuid} ${m.geometry.uuid}` }
  /** Mengirim geometri, tekstur, dan program ke GPU beberapa mesh sekali gambar, ke sudut kanvas yang masih tertutup kerangka. */
  const hangatkan = async (akar: Object3D = adegan, tungguSelesai = true) => {
    const semua: { x: Object3D; lapis: number; saring: boolean }[] = [], lain: [Object3D, number][] = []
    // Yang tersembunyi atau berjumlah nol dipanaskan nanti oleh siapkanLarut()
    akar.traverseVisible((x) => {
      if (!('geometry' in x && 'material' in x) || !terisi(x) || (x instanceof InstancedMesh && !x.count) || sudahHangat.get(x) === rupa(x)) return
      semua.push({ x, lapis: x.layers.mask, saring: x.frustumCulled }); sudahHangat.set(x, rupa(x))
    })
    if (!semua.length) return
    const ikut = new Set(semua.map((q) => q.x))
    adegan.traverse((x) => { if ('geometry' in x && !ikut.has(x)) { lain.push([x, x.layers.mask]); x.layers.set(LAPIS_TUNDA) } })
    for (const { x } of semua) { x.layers.set(LAPIS_TUNDA); x.frustumCulled = false }
    const kembali = (i: number) => { const { x, lapis, saring } = semua[i]!; x.layers.mask = lapis; x.frustumCulled = saring }
    let i = 0, banyak = 2
    try {
      while (i < semua.length) {
        const akhir = Math.min(semua.length, i + banyak), a = performance.now()
        for (let k = i; k < akhir; k++) semua[k]!.x.layers.mask = semua[k]!.lapis
        renderer.setViewport(0, 0, 16, 16)
        renderer.render(adegan, kamera3)
        for (let k = i; k < akhir; k++) semua[k]!.x.layers.set(LAPIS_TUNDA)
        i = akhir; banyak = ukuranIrisan(banyak, performance.now() - a)
        if (tungguSelesai) await tungguGpu()
        if (!await lanjut()) return
      }
    } finally { for (const [x, lapis] of lain) x.layers.mask = lapis; for (let k = 0; k < semua.length; k++) kembali(k); if (!dibuang) ukuran() }
  }

  /**
   * Bahan setengah larut hanya dipakai saat lantai berganti, jadi disiapkan sesudah adegan tampil, sedikit demi sedikit di sela bingkai.
   * Mengompilasi program saja tidak cukup: Direct3D menyusun ulang shader saat pertama kali dipakai bersama jenis atribut benda aslinya, jadi tiap mesh
   * juga digambar sekali ke sudut kanvas; gambar yang benar menimpanya dalam tugas yang sama, sehingga tidak pernah tampak.
   */
  const siapkanLarut = async (lebar: OrthographicCamera) => {
    const bingkaiBaru = () => new Promise<void>((r) => { const t = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r) }) })
    const berganti = () => [b.lihatL1, b.lihatL2, b.atap].some((v) => v > 0 && v < 1) || tundaLarut > 0
    /** Menjalankan `kerja` dalam keadaan setengah larut, lalu mengembalikan semuanya. */
    const setengah = (isi: Iterable<[string, Bagian]>, kerja: () => void) => {
      const { lihatL1, lihatL2, atap, kamera: k } = b, daftar = [...isi]
      b.lihatL1 = b.lihatL2 = b.atap = 0.5; b.kamera = lebar
      try { for (const [nama, x] of daftar) perbaruiSatu(nama, x); kerja() } finally {
        b.lihatL1 = lihatL1; b.lihatL2 = lihatL2; b.atap = atap; b.kamera = k
        for (const [nama, x] of daftar) perbaruiSatu(nama, x)
      }
    }
    /** Pengunjung sedang mengganti lantai, atau tabnya tidak terlihat: menunggu. */
    const giliran = async () => { do await bingkaiBaru(); while (!dibuang && (berganti() || document.hidden)); return !dibuang }
    const susun: Promise<unknown>[] = [], dingin: Object3D[] = []
    for (const satu of bagian) {
      if (!await giliran()) return
      setengah([satu], () => {
        satu[1].akar.traverse((x) => { if ('geometry' in x && 'material' in x && terisi(x) && sudahHangat.get(x) !== rupa(x)) dingin.push(x) })
        if (dingin.length) susun.push(renderer.compileAsync(satu[1].akar, kamera3, adegan))
      })
    }
    await Promise.race([Promise.all(susun), new Promise((r) => setTimeout(r, 8000))])
    const ukur = new Vector4()
    for (let i = 0, banyak = 2; i < dingin.length;) {
      if (!await giliran()) return
      const a = performance.now(), pilihan = new Set(dingin.slice(i, i + banyak))
      setengah(bagian, () => {
        const asal: [Object3D, number, boolean, boolean][] = [], kosong: InstancedMesh[] = []
        adegan.traverse((x) => {
          asal.push([x, x.layers.mask, x.visible, x.frustumCulled])
          if (!('geometry' in x)) { x.visible = true; return }
          if (!pilihan.has(x)) { x.layers.set(LAPIS_TUNDA); return }
          x.layers.set(0); x.visible = true; x.frustumCulled = false
          if (x instanceof InstancedMesh && !x.count) { x.count = 1; kosong.push(x) }
        })
        renderer.getViewport(ukur); renderer.setViewport(0, 0, 16, 16)
        try { renderer.render(adegan, kamera3) } finally {
          renderer.setViewport(ukur)
          for (const [x, lapis, tampak, saring] of asal) { x.layers.mask = lapis; x.visible = tampak; x.frustumCulled = saring }
          for (const x of kosong) x.count = 0
        }
      })
      lukis()
      i += banyak; banyak = ukuranIrisan(banyak, performance.now() - a, 14)
    }
  }

  if (p0.rekaman) void mintaJadwal(p0.rekaman)
  void (async () => {
    try {
      // Pembuka yang dekat butuh LOD0 sejak awal; dihitung pada kerapatan piksel tertinggi yang mungkin dipilih kalibrasi
      const perluRinci = !hp && pilihLod(kamera.ppm(Math.min(devicePixelRatio, rasioMaks())), 2) === 0
      if (perluRinci) bukaRinci()
      if (perluRinci || pilihLod(kamera.ppm(Math.min(devicePixelRatio, rasioMaks())), 2) + (hp ? 1 : 0) < 2) bukaDekat()
      await huruf
      const matang: Object3D[] = []
      for (const d of p0.daftar ?? await daftarBawaan) {
        const m = performance.now()
        await rakitan.siap(d.nama)
        performance.measure(`tunggu ${d.nama}`, { start: m })
        if (!await lanjut()) return
        // Satu bagian yang rusak tidak boleh mematikan seluruh adegan
        try {
          const a = performance.now(), x = d.buat(alat)
          bagian.set(d.nama, x); (d.lantai === 'L1' ? L1 : d.lantai === 'L2' ? L2 : tanah).add(x.akar)
          performance.measure(`buat ${d.nama}`, { start: a })
          if (!await lanjut()) return
          const c = performance.now()
          perbaruiSatu(d.nama, x)
          // GPU memanaskan bagian yang programnya sudah jadi selagi bagian berikutnya dibangun
          susunProgram(x.akar).then(() => { matang.push(x.akar) }, () => {})
          performance.measure(`susun ${d.nama}`, { start: c })
          for (let akar = matang.shift(); akar; akar = matang.shift()) await hangatkan(akar, false)
          if (dibuang) return
        } catch (e) { console.error(`bagian ${d.nama}`, e) }
      }
      rakitan.buang()
      if (!rinciMenunggu) rinciSiap = true
      const r = props.current.rekaman
      if (r) {
        await mintaJadwal(r)
        if (!await lanjut()) return
        jadwalLuar(r)
        for (const [nama, x] of bagian) if (x.rekaman) {
          if (!await lanjut()) return
          const a = performance.now()
          try { x.rekaman(r) } catch (e) { console.error(`rekaman ${nama}`, e) }
          performance.measure(`rekaman ${nama}`, { start: a })
        }
        b.rekaman = r
      }
      const batas = performance.now() + TUNGGU_ASET, mulaiTunggu = performance.now()
      while ((menunggu || (perluRinci && !rinciSiap)) && performance.now() < batas) { await new Promise((r) => setTimeout(r, 16)); if (dibuang) return }
      performance.measure('tunggu aset', { start: mulaiTunggu })
      if (!await lanjut()) return
      periksa(0); kamera.terapkan(kamera3); aturLod()
      // Yang dipanaskan sebelum tampil hanya keadaan utuh; bahan larutnya menyusul di siapkanLarut(). Kameranya melihat seluruh maket, karena bagian yang menyaring isinya
      // sendiri (orang luar) baru memasang geometrinya bila terlihat. Jadi pos pembuka mana pun tidak meninggalkan shader untuk nanti.
      const { lihatL1, lihatL2, atap: atapKini } = b, lebar = kamera3.clone()
      lebar.zoom /= 30; lebar.updateProjectionMatrix()
      b.kamera = lebar; b.lihatL1 = b.lihatL2 = b.atap = 1
      // Warna instance dan jumlah benda baru terisi di sini; keduanya menentukan varian shader
      for (const [nama, x] of bagian) {
        if (!await lanjut()) return
        const a = performance.now()
        perbaruiSatu(nama, x)
        performance.measure(`perbarui ${nama}`, { start: a })
      }
      L1.visible = L2.visible = true
      await susunProgram(adegan)
      if (!await lanjut()) return
      performance.mark('hangat')
      await hangatkan()
      if (dibuang) return
      b.lihatL1 = lihatL1; b.lihatL2 = lihatL2; b.atap = atapKini; b.kamera = kamera3
      for (const [nama, x] of bagian) perbaruiSatu(nama, x)
      performance.mark('kalibrasi')
      // orang.ts menaruh orangnya sendiri di shader
      luarPandang = new LuarPandang([...bagian].flatMap(([nama, x]) => (nama === 'orang' ? [] : [x.akar])))
      gambarTunggu(); await tungguGpu()
      if (!tetap) {
        const catatan: number[] = [], selesai = performance.now() + (hp ? 120 : 250)
        while (catatan.length < 30 && (catatan.length < (hp ? 3 : 8) || performance.now() < selesai)) { if (!await lanjut()) return; catatan.push(gambarTunggu()) }
        // Seperempat tercepat: mesin masih sibuk sehabis memuat, dan itu bukan beban adegan
        const maks = hp ? Math.min(devicePixelRatio, rasioMaks()) : rasioMaks()
        pengawas.tangga = pilihTangga(persentil(catatan, 0.25), maks, luas(), devicePixelRatio)
        pengawas.puncak = Math.min(pengawas.tangga, puncakTangga(devicePixelRatio, maks, luas()))
        turunMutu()
      }
      if (!await lanjut()) return
      periksa(0)
      gelung = buatGelung(periksa, (_, selang) => {
        lukis()
        if (!tetap && siap && pengawas.catat(gelung!.jeda ? 0 : selang)) turunMutu()
      })
      props.current.onAlat?.({ renderer, adegan, kamera, gelung, gambar: gambarTunggu, bingkai: b, tangga: () => pengawas.tangga, bagian })
      if (b.pos === 'ringkasan' && !b.kurangiGerak) { kamera.buka(); lukis() }
      siap = true
      props.current.onSiap()
      // Kerangka memudar dulu, lalu bahan larut disiapkan, baru LOD0 diunduh
      await new Promise((r) => setTimeout(r, 700))
      bukaDekat()
      await siapkanLarut(lebar)
      sudahHangat.clear()
      performance.mark('larut siap')
      if (!perluRinci && !hp) bukaRinci()
    } catch (e) { console.error(e); if (!dibuang) props.current.onGagal('muat') }
  })()

  return {
    minta,
    buang() {
      dibuang = true
      rakitan.buang()
      gelung?.buang(); lepas.forEach((f) => f())
      bagian.forEach((x) => x.buang()); aset.buang(); bahan.buang(); cahaya.buang(); penghalus.buang()
      renderer.dispose(); if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); kanvas.remove(); hamparan.replaceChildren()
    },
  }
}

export default function Panggung(p: PropsPanggung) {
  const wadah = useRef<HTMLDivElement>(null), hamparan = useRef<HTMLDivElement>(null), props = useRef(p)
  const hidup = useRef<Hidup | null>(null), putus = useRef<number[]>([])
  const [percobaan, ulang] = useState(0)
  useEffect(() => { props.current = p; hidup.current?.minta() })

  useEffect(() => {
    let batal = false, jam = 0
    const hilang = () => {
      props.current.onGagal('hilang')
      const kini = performance.now()
      putus.current = [...putus.current.filter((t) => kini - t < 120_000), kini]
      // GPU yang sibuk atau baru dihidupkan ulang diberi waktu makin lama; empat kali dalam dua menit berarti tidak sanggup
      const jeda = [800, 3000, 8000][putus.current.length - 1]
      if (jeda === undefined) props.current.onGagal('webgl')
      else jam = window.setTimeout(() => ulang((n) => n + 1), jeda)
    }
    // Di luar efek React: pasang-lepas ganda StrictMode tidak sempat membuat dua renderer
    void jeda().then(() => {
      if (batal || !wadah.current || !hamparan.current) return
      try { hidup.current = pasang(wadah.current, hamparan.current, props, hilang) } catch (e) { console.error(e); props.current.onGagal('webgl') }
    })
    return () => { batal = true; clearTimeout(jam); hidup.current?.buang(); hidup.current = null }
  }, [percobaan])

  return (
    <div ref={wadah} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <div ref={hamparan} style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }} />
    </div>
  )
}
