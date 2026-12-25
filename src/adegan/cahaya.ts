import { Color, DirectionalLight, HemisphereLight, NoToneMapping, SRGBColorSpace, Vector3, type Scene, type WebGLRenderer } from 'three'
import { SURYA_KE } from './surya'

/**
 * Arah menuju matahari, belum dinormalkan: komponen y = 1 supaya mudah dipakai untuk bayangan rata.
 * Datang dari kiri layar pada sudut kamera bawaan (azimut 62), sekitar 70 derajat dari arah pandang: muka depan (+z) terang, muka samping (+x) teduh,
 * dan bayangan jatuh ke kanan. Matahari yang searah kamera menyembunyikan semua bayangan di balik bendanya, dan maket tampak datar.
 */
export const ARAH_SURYA = new Vector3(SURYA_KE.x, SURYA_KE.y, SURYA_KE.z)
const TEGAK = 1 / ARAH_SURYA.length()
/** MeshStandardMaterial memindahkan ±5% cahaya difus ke kilap, sehingga putih berhenti di 249 (terukur). Dikembalikan di sini. */
export const GANTI_KILAP = 1.056
/** Bagian cahaya muka atas yang datang dari matahari; sisanya dari langit. Inilah kuatnya bayangan. */
const BAGIAN = { semi: 0.31, gugur: 0.36 } as const
/** Jumlah pada muka atas: (langit + surya × TEGAK) ÷ π = 1 × GANTI_KILAP. Angka musim semi; musim gugur diatur `musim()`. */
export const LANGIT = (1 - BAGIAN.semi) * Math.PI * GANTI_KILAP
export const SURYA = (BAGIAN.semi * Math.PI * GANTI_KILAP) / TEGAK

/** Matahari hangat; langit mengisi kekurangannya sampai tepat `jumlah`. Jadi putih yang kena matahari tetap putih, dan yang teduh kebiruan. */
type W = readonly [number, number, number]
const RONA: Record<'semi' | 'gugur', { surya: W; jumlah: W }> = {
  semi: { surya: [1.12, 1, 0.8], jumlah: [1, 1, 1] },
  gugur: { surya: [1.26, 0.99, 0.62], jumlah: [1.01, 0.995, 0.965] },
}
/** Warna kedua cahaya untuk musim 0..1, sudah dikalikan bagiannya. */
export function cahayaMusim(m: number): { surya: [number, number, number]; langit: [number, number, number] } {
  const a = RONA.semi, b = RONA.gugur, k = BAGIAN.semi + (BAGIAN.gugur - BAGIAN.semi) * m, surya: [number, number, number] = [0, 0, 0], langit: [number, number, number] = [0, 0, 0]
  for (const i of [0, 1, 2] as const) { surya[i] = k * (a.surya[i] + (b.surya[i] - a.surya[i]) * m); langit[i] = a.jumlah[i] + (b.jumlah[i] - a.jumlah[i]) * m - surya[i] }
  return { surya, langit }
}
/** Cahaya yang memantul dari tanah ke muka tegak, dibanding langit. */
const PANTUL: W = [0.97, 0.965, 0.94]

/** Dipasang sekali oleh Panggung. Tanpa peta bayangan dan tanpa tone mapping. */
export function pasangCahaya(scene: Scene, renderer: WebGLRenderer): { /** 0 = semi, 1 = gugur */ musim(m: number): void; buang(): void } {
  const lama = { nada: renderer.toneMapping, ruang: renderer.outputColorSpace, bayang: renderer.shadowMap.enabled, latar: scene.background }
  renderer.toneMapping = NoToneMapping
  renderer.outputColorSpace = SRGBColorSpace
  renderer.shadowMap.enabled = false
  scene.background ??= new Color('#ffffff')
  const langit = new HemisphereLight('#ffffff', '#ffffff', Math.PI * GANTI_KILAP)
  const surya = new DirectionalLight('#ffffff', (Math.PI * GANTI_KILAP) / TEGAK)
  surya.position.copy(ARAH_SURYA).multiplyScalar(150)
  langit.name = 'langit'
  surya.name = 'surya'
  const musim = (m: number) => {
    const c = cahayaMusim(m)
    surya.color.setRGB(...c.surya); langit.color.setRGB(...c.langit)
    langit.groundColor.setRGB(c.langit[0] * PANTUL[0], c.langit[1] * PANTUL[1], c.langit[2] * PANTUL[2])
  }
  musim(0)
  scene.add(langit, surya, surya.target)
  return {
    musim,
    buang() {
      scene.remove(langit, surya, surya.target)
      langit.dispose()
      surya.dispose()
      renderer.toneMapping = lama.nada
      renderer.outputColorSpace = lama.ruang
      renderer.shadowMap.enabled = lama.bayang
      scene.background = lama.latar
    },
  }
}
