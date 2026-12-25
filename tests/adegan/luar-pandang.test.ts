import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, OrthographicCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { LuarPandang } from '../../src/adegan/luar-pandang'

describe('LuarPandang', () => {
  const kamera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 100); kamera.position.set(0, 0, 50); kamera.updateMatrixWorld()
  const siapkan = (...x: number[]) => {
    const akar = new Group(), m = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), Math.max(1, x.length)); akar.add(m); m.count = x.length
    x.forEach((v, i) => m.setMatrixAt(i, new Matrix4().makeTranslation(v, 0, 0)))
    return { akar, m, l: new LuarPandang([akar]) }
  }
  it('hanya melewati kawanan yang semuanya di luar layar, dan menampilkannya lagi begitu satu masuk', () => {
    const { m, l } = siapkan(40, 60)
    expect(l.terap(kamera)).toBe(1); expect(m.layers.test(kamera.layers)).toBe(false)
    m.setMatrixAt(1, new Matrix4().makeTranslation(9, 0, 0))
    expect(l.terap(kamera)).toBe(0); expect(m.layers.test(kamera.layers)).toBe(true)
  })
  it('memakai skala tiap benda dan letak induknya yang baru saja diubah', () => {
    const { akar, m, l } = siapkan(40)
    m.setMatrixAt(0, new Matrix4().makeScale(40, 40, 40).setPosition(40, 0, 0)); expect(l.terap(kamera)).toBe(0)
    m.setMatrixAt(0, new Matrix4().makeTranslation(40, 0, 0)); expect(l.terap(kamera)).toBe(1)
    akar.position.x = -40; expect(l.terap(kamera)).toBe(0)
  })
  it('yang di tepi layar tetap digambar, dan yang kosong tidak disentuh', () => {
    expect(siapkan(11).l.terap(kamera)).toBe(0)
    const { m, l } = siapkan(); expect(l.terap(kamera)).toBe(0); expect(m.layers.mask).toBe(1)
  })
})
