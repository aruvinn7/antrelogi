import { buatBahanPantulan } from '../../src/adegan/pantulan'
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, MeshBasicMaterial, OrthographicCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { tandai, TUBUH_BEDA } from '../../src/adegan/bahan'
import { TAPAK } from '../../src/adegan/denah'
import { cerminkan } from '../../src/adegan/pantulan'
import { ALAS } from '../../src/adegan/prosedural/terrain'
import { BOHLAM, pasangSuasana, TITIK_LANDAS } from '../../src/adegan/suasana'
import type { Bingkai } from '../../src/adegan/tipe'

const tubuh = () => {
  const isi: [string, number, number][] = [['#D9A982', 1.6, 0], ['#2B3940', 1.7, 0], ['#2B3940', 0.03, 0], ['#2B5D8A', 0.6, 0], ['#6EC6F0', 1.7, 0], ['#FFFFFF', 1.2, 255]]
  const g = new BufferGeometry(), c = isi.flatMap(([h]) => new Color(h).toArray())
  g.setAttribute('position', new BufferAttribute(new Float32Array(isi.flatMap(([, y]) => [0, y, 0])), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3))
  g.setAttribute('aData', new BufferAttribute(new Uint8Array(isi.flatMap(([, , t]) => [255, t, 0, 178])), 4, true))
  return g
}
const kode = (nama: string) => { const d = tandai(tubuh(), 'orang', nama).getAttribute('aData'); return Array.from({ length: d.count }, (_, i) => d.getY(i)) }

describe('variasi orang', () => {
  it('kulit, rambut, celana, dan topi ditandai; sepatu dan baju tidak', () => {
    const k = kode('orang-topi'), mau = [TUBUH_BEDA.kulit, TUBUH_BEDA.rambut, 0, TUBUH_BEDA.celana, TUBUH_BEDA.topi, 1]
    mau.forEach((v, i) => expect(k[i]).toBeCloseTo(v, 2))
  })
  it('hijab memakai warna kain, bukan warna rambut', () => expect(kode('orang-hijab')[1]).toBeCloseTo(TUBUH_BEDA.hijab, 2))
  it('seragam petugas tetap sama', () => { const k = kode('petugas'); expect(k[3]).toBe(0); expect(k[4]).toBe(0) })
})

describe('suasana fajar', () => {
  it('semua lampu berada di atas maket dan di luar terminal', () => {
    expect(BOHLAM.length).toBeGreaterThan(10); expect(TITIK_LANDAS.length).toBeGreaterThan(10)
    for (const b of [...BOHLAM, ...TITIK_LANDAS]) {
      expect(b.x).toBeGreaterThan(ALAS.x0); expect(b.x).toBeLessThan(ALAS.x1); expect(b.z).toBeGreaterThan(ALAS.z0); expect(b.z).toBeLessThan(ALAS.z1)
      expect(Math.abs(b.x) < TAPAK.x && Math.abs(b.z) < TAPAK.z).toBe(false)
    }
  })
  it('disisipkan tepat sebelum warna layar', () => expect(pasangSuasana('void main() {\n#include <colorspace_fragment>\n}')).toMatch(/suasana\( gl_FragColor\.rgb, vDunia, 0\. \);\n#include <colorspace_fragment>/))
})

describe('pantulan lantai', () => {
  const bingkai = (lihatL2: number, atap: number) => ({ lihatL2, atap, yLantai2: 7 }) as Bingkai
  it('mengikuti jumlah dan letak benda aslinya, hanya saat lantai 2 terbuka', () => {
    const akar = new Group(), s = new InstancedMesh(tubuh(), new MeshBasicMaterial(), 5); s.name = 'loket'; s.count = 3
    const c = cerminkan(akar, [s]), m = akar.children[0] as InstancedMesh
    c.atur(bingkai(1, 0), 'tinggi'); expect(m.visible).toBe(true); expect(m.count).toBe(3); expect(m.instanceMatrix).toBe(s.instanceMatrix)
    for (const [l, a, mutu] of [[0.5, 0, 'tinggi'], [1, 1, 'tinggi'], [1, 0, 'rendah'], [1, 0, 'sedang']] as const) { c.atur(bingkai(l, a), mutu); expect(m.visible).toBe(false) }
  })
  it('titik pantulan yang digeser sepanjang arah pandang jatuh di lantai tanpa berpindah di layar', () => {
    const k = new OrthographicCamera(-10, 10, 10, -10, 0.1, 200); k.position.set(30, 42, 40); k.lookAt(0, 7, 0); k.updateMatrixWorld()
    const v = new Vector3(0, 0, 1).transformDirection(k.matrixWorld), h = 1.4, cermin = new Vector3(2, 7 - h, 3), lantai = cermin.clone().addScaledVector(v, h / v.y)
    expect(lantai.y).toBeCloseTo(7, 6)
    const a = cermin.clone().project(k), b = lantai.clone().project(k); expect(a.x).toBeCloseTo(b.x, 6); expect(a.y).toBeCloseTo(b.y, 6); expect(b.z).toBeLessThan(a.z)
  })
})

it('pantulan tidak membuang titik menurut tingginya, supaya dinding tinggi tidak tertarik ke pojok layar', () => {
  const v = buatBahanPantulan().vertexShader, buang = v.slice(v.indexOf('gl_Position'), v.indexOf('vec4( 2.'))
  expect(buang).toContain('ada < .5'); expect(buang).not.toMatch(/\bh\b/)
})
