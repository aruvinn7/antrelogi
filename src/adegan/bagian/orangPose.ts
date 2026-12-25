import { BufferAttribute, BufferGeometry, DataTexture, DataUtils, HalfFloatType, Matrix4, NearestFilter, RGBAFormat, Vector3 } from 'three'

/**
 * Tekstur gerak dan tubuh pengganti. Susunannya sama dengan buatan Blender (desain-3d.md 3.2), jadi keduanya bisa dicampur:
 * tekstur lebar 54 (18 tulang × 3 baris matriks dunia × invers ikat), tinggi 512 (16 klip × 32 bingkai). Tulang 11 = koper, 12 dan 13 = telapak kaki,
 * 14 dan 15 = lengan yang memegang gagang koper (pengganti 4 dan 6), 16 = gagang koper (masuk saat duduk), 17 = ransel (di lantai saat duduk).
 */
export const TULANG = 18, KLIP_BANYAK = 16, BINGKAI = 32
/** Lama satu putaran tiap klip, detik nyata. */
export const DURASI: readonly number[] = [1.1, 1.1, 5, 1.6, 7, 3, 2.5, 3, 3, 4, 3, 6, 9, 8, 6, 1.8]
const SENDI: readonly (readonly [y: number, z: number])[] = [[0.95, 0], [1.1, 0], [1.48, 0], [1.4, 0.19], [1.4, -0.19], [1.12, 0.21], [1.12, -0.21], [0.92, 0.09], [0.92, -0.09], [0.5, 0.09], [0.5, -0.09], [0, 0], [0.08, 0.09], [0.08, -0.09], [1.4, -0.19], [1.12, -0.21], [0, 0], [0, 0]]
const INDUK = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, -1, 9, 10, 1, 14, -1, 1]

/** Putaran tiap tulang pada sumbu z (maju-mundur), radian; isi [akarY] di indeks 11. */
function pose(klip: number, f: number, a: Float64Array): void {
  const p = (f / BINGKAI) * 2 * Math.PI, s = Math.sin(p)
  a.fill(0)
  const kaki = (kuat: number) => {
    a[7] = 0.06 + 0.4 * kuat * s; a[8] = 0.06 - 0.4 * kuat * s
    a[9] = -0.12 - 0.62 * kuat * Math.max(0, Math.cos(p + 0.3)) ** 1.6; a[10] = -0.12 - 0.62 * kuat * Math.max(0, -Math.cos(p + 0.3)) ** 1.6
  }
  const lengan = (atas: number, siku: number) => { a[3] = a[4] = atas; a[5] = a[6] = siku }
  switch (klip) {
    case 0: case 1: kaki(1); a[3] = -0.42 * s; a[4] = klip ? -0.5 : 0.42 * s; a[5] = 0.4 - 0.12 * s; a[6] = klip ? 0.1 : 0.4 + 0.12 * s; break
    case 3: { const k = Math.sin(p / 2) ** 2 * 0.9; kaki(k); a[7]! *= k; a[8]! *= k; a[3] = -0.3 * s * k; a[4] = 0.3 * s * k; a[5] = a[6] = 0.2; break }
    case 14: a[7] = a[8] = 1.5; a[9] = a[10] = -1.5; lengan(0.55, 1.4); a[2] = -0.36; a[11] = 0.54 - 0.92; break
    case 15: { const h = Math.min(1, f / (BINGKAI - 1)), u = h * h * (3 - 2 * h); a[7] = a[8] = 1.5 * u; a[9] = a[10] = -1.5 * u; a[1] = -0.5 * Math.sin(Math.PI * h); lengan(0.38 * u, 0.15 + 0.8 * u); a[11] = (0.54 - 0.92) * u; break }
    case 4: case 9: a[7] = a[8] = 1.5; a[9] = a[10] = -1.5; lengan(klip === 4 ? 0.38 : 0.55, 0.95); a[11] = 0.54 - 0.92; break
    case 5: case 7: case 10: { const u = 0.5 - 0.5 * Math.cos(p); a[1] = -0.25 * u; lengan(0.5 + 0.4 * u, 1.45 - u); break }
    case 6: { const u = 0.5 - 0.5 * Math.cos(p); lengan(2.6 * u, 0.2); break }
    case 8: lengan(0.32, 1.2 + 0.05 * Math.sin(4 * p)); a[2] = -0.16; break
    case 11: a[3] = 0.5; a[5] = 1.75; a[4] = 0.05; a[6] = 0.15; a[2] = -0.3; break
    default: a[1] = 0.012 * s; a[3] = 0.04; a[4] = 0.02; a[5] = a[6] = 0.15
  }
}

const tekstur = (d: Uint16Array): DataTexture => {
  const t = new DataTexture(d as unknown as Uint16Array<ArrayBuffer>, TULANG * 3, KLIP_BANYAK * BINGKAI, RGBAFormat, HalfFloatType)
  t.minFilter = t.magFilter = NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
}

export function teksturGerakPengganti(): DataTexture {
  const d = new Uint16Array(TULANG * 3 * KLIP_BANYAK * BINGKAI * 4), a = new Float64Array(TULANG), m = SENDI.map(() => new Matrix4()), u = new Matrix4(), hf = DataUtils.toHalfFloat, v = new Vector3()
  for (let k = 0; k < KLIP_BANYAK; k++) for (let f = 0; f < BINGKAI; f++) {
    pose(k, f, a)
    SENDI.forEach(([y, z], b) => {
      const M = m[b]!
      if (b === 11 || b === 16) M.makeTranslation(-0.02, 0, -0.42)
      else {
        if (INDUK[b]! < 0) M.makeTranslation(0, a[11]!, 0); else M.copy(m[INDUK[b]!]!)
        M.multiply(u.makeTranslation(0, y, z)).multiply(u.makeRotationZ(b < 11 ? a[b]! : b === 14 ? a[4]! : b === 15 ? a[6]! : 0)).multiply(u.makeTranslation(0, -y, -z))
      }
    })
    // Telapak terendah selalu menyentuh lantai, kecuali saat duduk
    if (k !== 4 && k !== 9 && k < 14) {
      let rendah = Infinity
      for (const b of [9, 10]) for (const x of [-0.09, 0.16]) rendah = Math.min(rendah, v.set(x, 0, b === 9 ? 0.087 : -0.087).applyMatrix4(m[b]!).y)
      u.makeTranslation(0, -rendah, 0)
      for (let b = 0; b < TULANG; b++) if (b !== 11 && b !== 16) m[b]!.premultiply(u)
    }
    for (let b = 0; b < TULANG; b++) for (let r = 0; r < 3; r++) {
      const e = m[b]!.elements, o = ((k * BINGKAI + f) * TULANG * 3 + b * 3 + r) * 4
      d[o] = hf(e[r]!); d[o + 1] = hf(e[4 + r]!); d[o + 2] = hf(e[8 + r]!); d[o + 3] = hf(e[12 + r]!)
    }
  }
  return tekstur(d)
}

/** null bila berkasnya tidak ada atau ukurannya salah. */
export async function muatTeksturGerak(url: string): Promise<DataTexture | null> {
  try {
    const r = await fetch(url), b = r.ok ? await r.arrayBuffer() : null
    return b?.byteLength === TULANG * 3 * KLIP_BANYAK * BINGKAI * 8 ? tekstur(new Uint16Array(b)) : null
  } catch { return null }
}

type Bagian = readonly [tulang: number, y0: number, y1: number, rx: number, rz: number, x: number, z: number, warna: string]
const GELAP = '#2B5D8A', KULIT = '#C99A7B', RAMBUT = '#2B3940'
const TUBUH: readonly Bagian[] = [
  [0, 0.84, 1.12, 0.115, 0.165, 0, 0, '*'], [1, 1.05, 1.46, 0.125, 0.19, 0, 0, '*'], [1, 1.44, 1.54, 0.05, 0.05, 0, 0, KULIT], [2, 1.5, 1.68, 0.09, 0.078, 0, 0, KULIT], [2, 1.6, 1.72, 0.105, 0.09, -0.012, 0, RAMBUT],
  [3, 1.1, 1.43, 0.052, 0.05, 0, 0.215, '*'], [4, 1.1, 1.43, 0.052, 0.05, 0, -0.215, '*'], [5, 0.88, 1.14, 0.042, 0.04, 0, 0.225, '*'], [6, 0.88, 1.14, 0.042, 0.04, 0, -0.225, '*'], [5, 0.76, 0.89, 0.036, 0.02, 0.01, 0.227, KULIT], [6, 0.76, 0.89, 0.036, 0.02, 0.01, -0.227, KULIT],
  [7, 0.48, 0.94, 0.082, 0.078, 0, 0.09, GELAP], [8, 0.48, 0.94, 0.082, 0.078, 0, -0.09, GELAP], [9, 0.06, 0.52, 0.06, 0.056, 0, 0.088, GELAP], [10, 0.06, 0.52, 0.06, 0.056, 0, -0.088, GELAP],
  [12, 0, 0.085, 0.13, 0.046, 0.035, 0.087, RAMBUT], [13, 0, 0.085, 0.13, 0.046, 0.035, -0.087, RAMBUT],
]
const linear = (h: string, i: number) => { const c = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }

/** Tubuh pengganti: badan, kepala, lengan, dan kaki terpisah dengan proporsi 1,70 m. `baju` = warna tetap (petugas). */
export function tubuhPengganti(lod: 0 | 1 | 2 | 3, baju?: string): BufferGeometry {
  const R = [14, 9, 6, 4][lod]!, C = [5, 3, 2, 1][lod]!, pos: number[] = [], nor: number[] = [], warna: number[] = [], data: number[] = [], tulang: number[] = [], bobot: number[] = [], idx: number[] = []
  for (const [b, y0, y1, rx, rz, x, z, w] of TUBUH) {
    const o = pos.length / 3, isi = w === '*' ? baju ?? '#FFFFFF' : w, topeng = w === '*' && !baju ? 255 : 0
    for (let c = 0; c <= C; c++) for (let r = 0; r < R; r++) {
      const t = c / C, u = (r / R) * 2 * Math.PI, bulat = 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 6)), nx = Math.cos(u) / rx, nz = Math.sin(u) / rz, l = Math.hypot(nx, nz), ny = c === 0 ? -0.7 : c === C ? 0.7 : 0, k = Math.sqrt(1 - ny * ny) / l
      pos.push(x + Math.cos(u) * rx * bulat, y0 + (y1 - y0) * t, z + Math.sin(u) * rz * bulat); nor.push(nx * k, ny, nz * k)
      warna.push(linear(isi, 0), linear(isi, 1), linear(isi, 2)); data.push(255, topeng, 0, 178); tulang.push(b, b); bobot.push(255, 0)
    }
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) { const a = o + c * R + r, d = o + c * R + ((r + 1) % R); idx.push(a, a + R, d, d, a + R, d + R) }
    for (let r = 1; r < R - 1; r++) idx.push(o, o + r, o + r + 1, o + C * R, o + C * R + r + 1, o + C * R + r)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(warna), 3))
  g.setAttribute('aData', new BufferAttribute(new Uint8Array(data), 4, true)); g.setAttribute('aTulang', new BufferAttribute(new Uint8Array(tulang), 2)); g.setAttribute('aBobot', new BufferAttribute(new Uint8Array(bobot), 2, true))
  g.setIndex(idx)
  return g
}
