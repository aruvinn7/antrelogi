import { Frustum, InstancedBufferAttribute, Matrix4, Sphere, type BufferGeometry, type Camera, type InstancedMesh, type MeshStandardMaterial } from 'three'
import type { Alat, NamaBahan } from '../tipe'

/** Salinan bahan bersama dengan atribut instance `larut` (0 = utuh, 1 = hilang), memakai derau layar tanpa transparansi. Pemanggil membuangnya. */
export function bahanLarut(alat: Alat, nama: NamaBahan): MeshStandardMaterial {
  const m = alat.bahan.ambil(nama).clone() as MeshStandardMaterial, lama = m.onBeforeCompile, kunci = m.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-larut`
  m.onBeforeCompile = (sh, r) => {
    lama.call(m, sh, r)
    sh.vertexShader = 'attribute float larut;\nvarying float vLarut;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLarut = larut;')
    sh.fragmentShader = 'varying float vLarut;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( vLarut > .004 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) < vLarut ) discard;')
  }
  return m
}
/** Geometri dipakai satu mesh saja, jadi atribut instance boleh dipasang langsung padanya. */
export function pasangLarut(g: BufferGeometry, n: number): InstancedBufferAttribute {
  const a = new InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('larut', a); return a
}
/** Tulis matriks putar-y + posisi + skala langsung ke larik; tanpa objek baru. */
export function tulisMatriks(m: InstancedMesh, i: number, x: number, y: number, z: number, arah: number, sx = 1, sy = sx, sz = sx): void {
  const a = m.instanceMatrix.array, o = i * 16, c = Math.cos(arah), s = Math.sin(arah)
  a[o] = c * sx; a[o + 1] = 0; a[o + 2] = -s * sx; a[o + 3] = 0
  a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0
  a[o + 8] = s * sz; a[o + 9] = 0; a[o + 10] = c * sz; a[o + 11] = 0
  a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1
}

const bingkai = new Frustum(), mProyeksi = new Matrix4(), bola = new Sphere()
/**
 * Hanya menggambar instance yang terlihat. Dipanggil setelah semua matriks dan warna diisi; hasilnya fungsi yang dipanggil tiap frame dan
 * tidak berbuat apa-apa selama kamera diam. `jari` = jari-jari bola pembungkus tiap instance (m), `naik` = tinggi pusatnya.
 */
export function saring(m: InstancedMesh, jari: number, naik: number): (k: Camera) => void {
  const n = m.count, asal = m.instanceMatrix.array.slice(0, n * 16), warna = m.instanceColor!.array.slice(0, n * 3), lama = new Float64Array(16)
  m.frustumCulled = false
  return (k) => {
    mProyeksi.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); const e = mProyeksi.elements
    let sama = true; for (let i = 0; i < 16; i++) if (lama[i] !== e[i]) { sama = false; lama[i] = e[i]! }
    if (sama) return
    bingkai.setFromProjectionMatrix(mProyeksi); bola.radius = jari
    const M = m.instanceMatrix.array, W = m.instanceColor!.array; let j = 0
    for (let i = 0; i < n; i++) {
      const o = i * 16; bola.center.set(asal[o + 12]!, asal[o + 13]! + naik, asal[o + 14]!); if (!bingkai.intersectsSphere(bola)) continue
      for (let q = 0; q < 16; q++) M[j * 16 + q] = asal[o + q]!
      for (let q = 0; q < 3; q++) W[j * 3 + q] = warna[i * 3 + q]!
      j++
    }
    m.count = j; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true
  }
}
