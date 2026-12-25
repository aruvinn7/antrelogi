import { Frustum, InstancedMesh, Matrix4, Sphere, type Camera, type Material, type Object3D } from 'three'

/**
 * Melewati InstancedMesh yang seluruh isinya di luar layar. three hanya menguji satu bola untuk seluruh kawanan, dan sebagian besar kawanan di sini
 * mematikannya karena isinya bergerak; di pos yang dekat 25 sampai 35 dari 115 panggilan gambar tidak menghasilkan satu piksel pun.
 * Yang dilihat hanya titik benda dan jari-jarinya, jadi tidak boleh dipakai untuk bahan yang menaruh bendanya sendiri di shader (orang.ts).
 */
/** Tambahan jari-jari (m) untuk goyangan angin. Mesh bayangan jatuh sejauh 0,81 x tinggi bendanya, jadi jari-jarinya dikali dua. */
const LONGGAR = 1
const proyeksi = new Matrix4(), bingkai = new Frustum(), bola = new Sphere()

export class LuarPandang {
  private readonly isi: { m: InstancedMesh; lapis: number; kali: number }[] = []
  constructor(akar: Iterable<Object3D>) { for (const a of akar) a.traverse((x) => { if (x instanceof InstancedMesh) this.isi.push({ m: x, lapis: x.layers.mask, kali: /bayang/.test(`${x.name} ${(x.material as Material).name}`) ? 2 : 1 }) }) }
  /** Dipanggil sesudah semua bagian diperbarui dan sebelum menggambar. Mengembalikan banyaknya yang dilewati. */
  terap(kamera: Camera): number {
    kamera.updateMatrixWorld()
    bingkai.setFromProjectionMatrix(proyeksi.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse))
    let lewat = 0
    for (const { m, lapis, kali } of this.isi) {
      if (!m.count || !m.visible) continue
      const tampak = this.tampak(m, kali)
      m.layers.mask = tampak ? lapis : 0
      if (!tampak) lewat++
    }
    return lewat
  }
  private tampak(m: InstancedMesh, kali: number): boolean {
    const g = m.geometry
    if (!g.boundingSphere) g.computeBoundingSphere()
    const { center: c, radius } = g.boundingSphere!, jari = radius + Math.hypot(c.x, c.y, c.z), a = m.instanceMatrix.array
    if (!(jari > 0)) return true
    // matrixWorld induknya bisa baru digeser bagian ini (lantai 2): hitung dari induk, bukan dari gambar sebelumnya
    m.updateWorldMatrix(true, false)
    const w = m.matrixWorld.elements
    for (let i = 0; i < m.count; i++) {
      const o = i * 16, x = a[o + 12]!, y = a[o + 13]!, z = a[o + 14]!
      const s = Math.sqrt(Math.max(a[o]! ** 2 + a[o + 1]! ** 2 + a[o + 2]! ** 2, a[o + 4]! ** 2 + a[o + 5]! ** 2 + a[o + 6]! ** 2, a[o + 8]! ** 2 + a[o + 9]! ** 2 + a[o + 10]! ** 2))
      bola.center.set(w[0]! * x + w[4]! * y + w[8]! * z + w[12]!, w[1]! * x + w[5]! * y + w[9]! * z + w[13]!, w[2]! * x + w[6]! * y + w[10]! * z + w[14]!)
      bola.radius = jari * s * kali + LONGGAR
      if (bingkai.intersectsSphere(bola)) return true
    }
    return false
  }
}
