import { Color, DirectionalLight, HemisphereLight, NoToneMapping, SRGBColorSpace, Vector3, type Scene, type WebGLRenderer } from 'three'

/** Arah menuju matahari, belum dinormalkan: komponen y = 1 supaya mudah dipakai untuk bayangan rata. */
export const ARAH_SURYA = new Vector3(0.3, 1, 0.62)
/**
 * MeshStandardMaterial memindahkan ±5% cahaya difus ke kilap, sehingga putih berhenti di 249 (terukur). Dikembalikan di sini.
 * Jumlah pada muka atas: (langit + surya × 0,8237) ÷ π = 1 × GANTI_KILAP.
 */
export const GANTI_KILAP = 1.056
export const LANGIT = 2.4 * GANTI_KILAP
export const SURYA = 0.9 * GANTI_KILAP

/** Dipasang sekali oleh Panggung. Tanpa peta bayangan dan tanpa tone mapping. */
export function pasangCahaya(scene: Scene, renderer: WebGLRenderer): { buang(): void } {
  const lama = { nada: renderer.toneMapping, ruang: renderer.outputColorSpace, bayang: renderer.shadowMap.enabled, latar: scene.background }
  renderer.toneMapping = NoToneMapping
  renderer.outputColorSpace = SRGBColorSpace
  renderer.shadowMap.enabled = false
  scene.background ??= new Color('#ffffff')
  const langit = new HemisphereLight('#ffffff', '#F1F9FD', LANGIT)
  const surya = new DirectionalLight('#ffffff', SURYA)
  surya.position.copy(ARAH_SURYA).multiplyScalar(150)
  langit.name = 'langit'
  surya.name = 'surya'
  scene.add(langit, surya, surya.target)
  return {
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
