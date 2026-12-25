import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, TorusGeometry, Vector3, type Material } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Rekaman } from '../../mesin/tipe'
import { buatBahanBayangan } from '../bayangan'
import { denah, Y_LANTAI2, type Benda, type Jalan } from '../denah'
import { CABANG, DI_MESIN, jadwalKoper, jalan, jalurMaju, letak, maju, MASUK, mesin, posisiKereta, posisiKoper, posisiTraktor, spiral, tabung, tengahX, tengahZ, TIADA, traktor, TURUN_PER_PUTARAN, UKURAN, XM, XT, Y_BAN, ZS, ZT, type JadwalKoper, type PosisiKoper } from '../gerak-koper'
import { klipPos } from '../klip'
import type { Bingkai, PembuatBagian } from '../tipe'
import { TEBAL_PELAT } from './gedung'
import { gabung, instans, kotak, kotakBenda, ModelLod, PudarInstans, tulisMatriks, warnai, WARNA } from './keamanan'

const sortirB = denah.benda('ban-sortir'), cPeriksa = denah.benda('cabang-periksa'), meja = denah.benda('meja-periksa')

// ---------- bentuk

type Sela = readonly (readonly [number, number])[]
/** Ban: dua rangka putih bergaris biru, permukaan karet, kaki baja. Memanjang di sumbu terpanjang. `sela` = celah rangka di sisi -/+ (koordinat dunia searah ban). */
function geometriBan(b: Benda, arahX: boolean, sela: readonly [Sela, Sela] = [[], []]): BufferGeometry[] {
  const px = b.x1 - b.x0, pz = b.z1 - b.z0, x = tengahX(b), z = tengahZ(b), L = arahX ? px : pz, W = arahX ? pz : px, pusat = arahX ? x : z
  const k = (w: string, u: number, y: number, v: number, pu: number, h: number, pv: number) => (arahX ? kotak(w, x + u, y, z + v, pu, h, pv) : kotak(w, x + v, y, z + u, pv, h, pu))
  const isi = [k(WARNA.karet, 0, b.h - 0.12, 0, L, 0.12, W - 0.1), k(WARNA.putih, 0, b.h - 0.3, 0, L, 0.18, W - 0.16)]
  for (const s of [0, 1] as const) {
    const tanda = s ? 1 : -1
    let a = -L / 2
    for (const [p, q] of [...sela[s], [pusat + L / 2, Infinity] as const]) {
      const u1 = p - pusat
      if (u1 - a > 0.05) isi.push(k(WARNA.putih, (a + u1) / 2, b.h - 0.24, tanda * (W / 2 - 0.05), u1 - a, 0.28, 0.09), k(WARNA.biru, (a + u1) / 2, b.h - 0.17, tanda * (W / 2 + 0.002), u1 - a, 0.07, 0.02))
      a = q - pusat
    }
  }
  const n = Math.max(1, Math.round(L / 3))
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * (L / n) - L / 2; isi.push(k(WARNA.putih, u, 0.03, -W / 2 + 0.14, 0.09, b.h - 0.3, 0.09), k(WARNA.putih, u, 0.03, W / 2 - 0.14, 0.09, b.h - 0.3, 0.09), k(WARNA.tua, u, 0, 0, 0.16, 0.04, W - 0.1)) }
  return isi
}
function geometriStatis(): BufferGeometry {
  const cabang = [cPeriksa, ...CABANG], isi = [
    ...geometriBan(maju, false), ...geometriBan(sortirB, true, [[[maju.x0 + 0.09, maju.x1 - 0.09]], cabang.map((c) => [c.x0 + 0.09, c.x1 - 0.09] as const)]), ...cabang.flatMap((c) => geometriBan(c, false)),
    // tutup ujung ban sortir
    ...[sortirB.x0 + 0.045, sortirB.x1 - 0.045].map((x) => kotak(WARNA.putih, x, sortirB.h - 0.24, ZS, 0.09, 0.28, sortirB.z1 - sortirB.z0)),
  ]
  isi.push(kotakBenda(meja, WARNA.putih, meja.h - 0.08, 0.08), ...[meja.x0 + 0.15, meja.x1 - 0.15].map((x) => kotak(WARNA.baja, x, 0, tengahZ(meja), 0.08, meja.h - 0.08, meja.z1 - meja.z0 - 0.2)))
  // Ruang operator: dinding rendah dengan pintu di timur, meja, dan dua layar
  const o = denah.benda('ruang-operator'), t = 0.12, ox = o.x1 - o.x0, oz = o.z1 - o.z0
  isi.push(kotak(WARNA.putih, tengahX(o), 0, o.z0 + t / 2, ox, o.h, t), kotak(WARNA.putih, tengahX(o), 0, o.z1 - t / 2, ox, o.h, t), kotak(WARNA.putih, o.x0 + t / 2, 0, tengahZ(o), t, o.h, oz),
    kotak(WARNA.putih, o.x1 - t / 2, 0, o.z0 + oz * 0.3, t, o.h, oz * 0.6), kotak(WARNA.sisi, tengahX(o) - 0.5, 0, o.z0 + 0.6, ox * 0.6, 0.75, 0.7))
  for (const s of [-1.2, 0, 1.2]) isi.push(kotak(WARNA.tua, tengahX(o) - 0.5 + s, 0.8, o.z0 + 0.4, 0.8, 0.45, 0.06))
  // Batang henti belang di ujung tiap cabang, dan papan kecil di atasnya
  for (const c of CABANG) for (let i = 0; i < 4; i++) isi.push(kotak(i % 2 ? WARNA.tua : WARNA.kuning, c.x0 + 0.14 + i * 0.275, c.h - 0.02, c.z1 - 0.03, 0.27, 0.09, 0.07, 0.012))
  // Garis tepi jalur kereta
  for (const s of [-1, 1]) isi.push(kotak(WARNA.garis, (traktor[0]![0] + traktor[1]![0]) / 2, 0, traktor[0]![1] + s * 0.8, traktor[1]![0] - traktor[0]![0], 0.01, 0.08, 0.003))
  return gabung(isi)
}

/** Peluncur spiral: papan selebar tetap dengan dua tepi putih dan tiang tengah. */
function geometriPeluncur(): BufferGeometry {
  const yL2 = Y_LANTAI2, RUAS = 24 * Math.ceil(yL2 / TURUN_PER_PUTARAN + 1), p: PosisiKoper = { x: 0, y: 0, z: 0, arah: 0, skala: 1 }
  // Penampang: geser ke luar, tinggi, normal (luar, atas)
  const L = 0.25, T = 0.14, P = 0.045, B = -0.06
  const muka: readonly (readonly [number, number, number, number, number, number])[] = [
    [-L, 0, L, 0, 0, 1], [L + P, B, -L - P, B, 0, -1],
    [L, 0, L, T, -1, 0], [L, T, L + P, T, 0, 1], [L + P, T, L + P, B, 1, 0],
    [-L, T, -L, 0, 1, 0], [-L - P, T, -L, T, 0, 1], [-L - P, B, -L - P, T, -1, 0],
  ]
  // Dua titik per muka per cincin
  const nCincin = muka.length * 2, nPapan = (RUAS + 1) * nCincin, indeks: number[] = []
  for (let i = 0; i < RUAS; i++) for (let m = 0; m < muka.length; m++) {
    const a = i * nCincin + m * 2, b = a + nCincin
    indeks.push(a, b, b + 1, a, b + 1, a + 1)
  }
  const tiang = new CylinderGeometry(0.07, 0.07, 1, 14), nT = tiang.getAttribute('position').count, n = nPapan + nT
  for (const i of tiang.index!.array) indeks.push(nPapan + i)
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), warna = new Float32Array(n * 3).fill(1), data = new Uint8Array(n * 4), biru = new Color(WARNA.biru)
  for (let i = 0; i < n; i++) data.set([255, 0, 0, 140], i * 4)
  for (let i = 0; i <= RUAS; i++) for (let k = 0; k < 4; k++) biru.toArray(warna, (i * nCincin + k) * 3)
  nor.set(tiang.getAttribute('normal').array, nPapan * 3)
  const satuan = tiang.getAttribute('position').array.slice()
  tiang.dispose()
  const g = new BufferGeometry(), aPos = new BufferAttribute(pos, 3), aNor = new BufferAttribute(nor, 3)
  g.setAttribute('position', aPos); g.setAttribute('normal', aNor); g.setAttribute('color', new BufferAttribute(warna, 3)); g.setAttribute('aData', new BufferAttribute(data, 4, true))
  g.setIndex(indeks)
  for (let i = 0; i <= RUAS; i++) {
    spiral(MASUK + ((1 - MASUK) * i) / RUAS, yL2, p)
    const nx = -Math.sin(p.arah), nz = -Math.cos(p.arah)
    for (let m = 0; m < muka.length; m++) {
      const u = muka[m]!
      for (let k = 0; k < 2; k++) {
        const o = (i * nCincin + m * 2 + k) * 3, geser = u[k * 2]!
        pos[o] = p.x + nx * geser; pos[o + 1] = p.y - 0.02 + u[k * 2 + 1]!; pos[o + 2] = p.z + nz * geser
        nor[o] = nx * u[4]; nor[o + 1] = u[5]; nor[o + 2] = nz * u[4]
      }
    }
  }
  for (let i = 0; i < nT; i++) { const o = (nPapan + i) * 3; pos[o] = XT + satuan[i * 3]!; pos[o + 1] = (satuan[i * 3 + 1]! + 0.5) * yL2; pos[o + 2] = ZT + satuan[i * 3 + 2]! }
  return g
}
/** Tabung kaca dengan mulut terbuka ke arah ban maju di kakinya, dan cincin rangka. */
function geometriTabung(): { kaca: BufferGeometry; rangka: BufferGeometry } {
  const jari = (tabung.x1 - tabung.x0) / 2 - 0.03, sela = 0.72, T = 1.75, tinggi = Y_LANTAI2 - TEBAL_PELAT
  // sudut 0 CylinderGeometry = +z
  const kaca = mergeGeometries([new CylinderGeometry(jari, jari, tinggi - T, 40, 1, true).translate(XT, T + (tinggi - T) / 2, ZT), new CylinderGeometry(jari, jari, T, 32, 1, true, sela, Math.PI * 2 - 2 * sela).translate(XT, T / 2, ZT)])!
  const cincin = (y: number, w: string) => warnai(new TorusGeometry(jari, 0.05, 8, 40).rotateX(Math.PI / 2).translate(XT, y, ZT), w)
  const rangka = [cincin(T, WARNA.biru), cincin((T + tinggi) / 2, WARNA.putih), cincin(tinggi - 0.05, WARNA.biru), warnai(new TorusGeometry(jari, 0.05, 8, 40, Math.PI * 2 - 2 * sela).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 - sela).translate(XT, 0.05, ZT), WARNA.biru)]
  for (const s of [-1, 1]) rangka.push(kotak(WARNA.biru, XT + s * Math.sin(sela) * jari, 0, ZT + Math.cos(sela) * jari, 0.08, T, 0.08))
  return { kaca, rangka: gabung(rangka) }
}

/** Pengganti sebelum xray-koper.glb termuat; titik asal di lantai, tengah tapak. */
const geometriXray = () => { const px = mesin.x1 - mesin.x0, pz = mesin.z1 - mesin.z0; return gabung([kotak(WARNA.putih, 0, 0.12, 0, px - 0.4, mesin.h - 0.12, pz, 0.1), kotak(WARNA.biru, 0, 0.1, 0, 0.34, mesin.h, pz + 0.06, 0.05), ...[-1, 1].map((s) => kotak(WARNA.karet, s * (px / 2 - 0.2), 0.8, 0, 0.1, 0.75, 1.1, 0.02))]) }
const geometriTraktor = () => gabung([kotak(WARNA.putih, 0, 0.25, 0, 2.8, 0.6, 1.36, 0.08), kotak(WARNA.putih, -0.38, 1.9, 0, 1.75, 0.07, 1.36, 0.03), ...[-1.1, 0.42].flatMap((x) => [-0.6, 0.6].map((z) => kotak(WARNA.putih, x, 0.8, z, 0.06, 1.12, 0.06))), ...[-0.88, 0.92].map((x) => kotak(WARNA.karet, x, 0, 0, 0.56, 0.5, 1.3, 0.1))])

const geometriKoper = () => gabung([
  kotak(WARNA.putih, 0, 0.02, 0, UKURAN.panjang - 0.04, UKURAN.tinggi - 0.02, UKURAN.lebar, 0.06, true),
  ...[-0.12, 0, 0.12].map((z) => kotak(WARNA.sisi, -0.01, UKURAN.tinggi - 0.015, z, UKURAN.panjang * 0.8, 0.015, 0.03, 0.006, true)),
  kotak(WARNA.karet, UKURAN.panjang / 2 - 0.03, 0.1, 0, 0.05, 0.07, 0.2, 0.015), ...[-0.17, 0.17].map((z) => kotak(WARNA.karet, -UKURAN.panjang / 2 + 0.03, 0.02, z, 0.06, 0.08, 0.06, 0.02)),
])
/** Model Blender berdiri (tinggi di y); direbahkan dan disamakan ukurannya. */
function rebahkan(asalnya: BufferGeometry): BufferGeometry {
  const g = asalnya.clone()
  g.applyMatrix4(new Matrix4().makeRotationZ(-Math.PI / 2))
  g.computeBoundingBox()
  const b = g.boundingBox!, u = b.getSize(new Vector3()), p = b.getCenter(new Vector3())
  g.translate(-p.x, -b.min.y, -p.z)
  g.scale(UKURAN.panjang / u.x, UKURAN.tinggi / u.y, UKURAN.lebar / u.z)
  g.computeBoundingSphere()
  return g
}

function geometriKereta(): BufferGeometry {
  const b = denah.kereta[0]!, px = b.x1 - b.x0, pz = b.z1 - b.z0, isi = [kotak(WARNA.kuning, 0, 0.26, 0, px, 0.14, pz, 0.03)]
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const roda = warnai(new CylinderGeometry(0.15, 0.15, 0.1, 14).rotateX(Math.PI / 2), WARNA.karet)
    isi.push(kotak(WARNA.kuning, x * (px / 2 - 0.04), 0.38, z * (pz / 2 - 0.04), 0.06, b.h - 0.38, 0.06), roda.translate(x * (px / 2 - 0.4), 0.15, z * (pz / 2 - 0.12)))
  }
  for (const x of [-1, 1]) for (const y of [0.75, 1.12, b.h - 0.06]) isi.push(kotak(WARNA.kuning, x * (px / 2 - 0.04), y, 0, 0.05, 0.05, pz - 0.1))
  isi.push(kotak(WARNA.karet, px / 2 + 0.2, 0.28, 0, 0.4, 0.05, 0.08))
  return gabung(isi)
}

export const buatKoper: PembuatBagian = (alat) => {
  const akar = new Group(), g1 = new Group(), g2 = new Group()
  akar.name = 'koper'
  akar.add(g1, g2)
  const p1 = new PudarInstans(g1), p2 = new PudarInstans(g2), bahan = alat.bahan.ambil('koper'), kaca = alat.bahan.ambil('kaca').clone(), gelap = buatBahanBayangan({ tinggi: 1.5 })
  kaca.side = DoubleSide
  const pasangMesh = (nama: string, g: BufferGeometry, b: Material) => { const m = new Mesh(g, b); m.name = nama; return p1.tambah(m) }
  const silinder = geometriTabung()
  pasangMesh('statis', gabung([geometriStatis(), silinder.rangka]), bahan); pasangMesh('spiral', geometriPeluncur(), bahan)
  pasangMesh('tabung', silinder.kaca, kaca).renderOrder = 3
  const mXray = p1.tambah(instans('xray-koper', geometriXray(), bahan, 1))
  mXray.setMatrixAt(0, new Matrix4().makeTranslation(XM, 0, ZS))
  mXray.count = 1
  // Koper di lantai 2 dan di lantai 1 memudar sendiri-sendiri
  const mBawah = p1.tambah(instans('koper-bawah', geometriKoper(), bahan, 700)), mAtas = p2.tambah(instans('koper-atas', geometriKoper(), bahan, 80))
  const mKereta = p1.tambah(instans('kereta', geometriKereta(), bahan, 12)), mTraktor = p1.tambah(instans('traktor', geometriTraktor(), bahan, 6))
  const mSirip = p1.tambah(instans('sirip-ban', kotak(WARNA.tua, 0, -0.004, 0, 0.05, 0.012, 0.86, 0.003), bahan, 80))
  const model = [new ModelLod(mBawah, alat, 'koper-bagasi', rebahkan), new ModelLod(mAtas, alat, 'koper-bagasi', rebahkan), new ModelLod(mKereta, alat, 'kereta'), new ModelLod(mTraktor, alat, 'traktor'), new ModelLod(mXray, alat, 'xray-koper')]
  const bayangan = [mKereta, mTraktor].map((m) => {
    const b = new InstancedMesh(m.geometry, gelap, m.instanceMatrix.count)
    b.instanceMatrix = m.instanceMatrix
    b.name = `bayangan-${m.name}`
    b.frustumCulled = false
    b.count = 0
    g1.add(b)
    return { b, m }
  })

  // Kuning hanya untuk koper yang diikuti
  const PALET = [WARNA.tua, WARNA.karet, WARNA.baja, WARNA.koral, WARNA.laut, WARNA.tua, '#FFFFFF'].map((w) => new Color(w)), kuning = new Color(WARNA.kuning)
  mBawah.setColorAt(0, kuning)
  mAtas.setColorAt(0, kuning)
  const pos: PosisiKoper = { x: 0, y: 0, z: 0, arah: 0, skala: 1 }
  let jadwal: JadwalKoper | null = null, ikut = -1
  const pasang = (r: Rekaman) => { jadwal = jadwalKoper(r); ikut = klipPos('koper', r).koper }
  // Sirip menunjukkan ban berjalan: dari tabung sampai X-ray, lalu ban sortir dengan lajunya sendiri
  const jalurTimur = jalan('sirip-timur', [[mesin.x1, ZS], [denah.benda('ban-sortir').x1, ZS]]), JEDA_SIRIP = 1
  const isiSirip = (j: Jalan, laju: number, t: number, n: number) => {
    for (let d = (laju * t) % JEDA_SIRIP; d < j.panjang && n < mSirip.instanceMatrix.count; d += JEDA_SIRIP) {
      letak(j, d, pos)
      tulisMatriks(mSirip.instanceMatrix.array, n++, pos.x, Y_BAN - 0.01, pos.z, pos.arah, 1)
    }
    return n
  }
  const tulis = (m: InstancedMesh) => { if (m.count < m.instanceMatrix.count) tulisMatriks(m.instanceMatrix.array, m.count++, pos.x, pos.y, pos.z, pos.arah, pos.skala) }

  return {
    akar,
    rekaman: pasang,
    perbarui(b: Bingkai) {
      p1.atur(b.lihatL1)
      p2.atur(b.lihatL2)
      if (b.lihatL1 <= 0.005 && b.lihatL2 <= 0.005) { for (const x of bayangan) x.b.visible = false; return }
      // Dua yang pertama ratusan koper kecil: bentuk paling rinci baru terlihat bedanya di atas 90 piksel per meter
      for (let i = 0; i < model.length; i++) model[i]!.pilih(i < 2 && b.lod === 0 && b.ppm < 90 ? 1 : b.lod)
      if (b.rekaman && jadwal?.r !== b.rekaman) pasang(b.rekaman)
      mBawah.count = mAtas.count = mKereta.count = mTraktor.count = 0
      if (jadwal) {
        const { urut } = jadwal, batas = b.yLantai2 + 0.3
        for (let q = 0; q < urut.length; q++) {
          const i = urut[q]!, s = posisiKoper(jadwal, i, b.t, b.yLantai2, pos)
          if (s === TIADA || s === DI_MESIN) continue
          const m = pos.y > batas ? mAtas : mBawah
          if (m.count === m.instanceMatrix.count) continue
          m.setColorAt(m.count, i === ikut ? kuning : PALET[(i * 5 + jadwal.r.penerbangan[i]!) % PALET.length]!)
          tulis(m)
        }
        for (let n = 0; n < jadwal.kereta.length; n++) {
          if (posisiKereta(jadwal, n, b.t, pos)) tulis(mKereta)
          if (posisiTraktor(jadwal, n, b.t, pos)) tulis(mTraktor)
        }
      } else for (const g of denah.kereta) { pos.x = tengahX(g); pos.y = 0; pos.z = tengahZ(g); pos.arah = 0; pos.skala = 1; tulis(mKereta) }
      mSirip.count = isiSirip(jalurTimur, jadwal?.lajuSortir ?? 0, b.t, isiSirip(jalurMaju, jadwal?.laju ?? 0, b.t, 0))
      for (const x of bayangan) { x.b.visible = b.lihatL1 > 0.5 && x.m.count > 0; x.b.count = x.m.count; x.b.geometry = x.m.geometry }
      mBawah.instanceMatrix.needsUpdate = mAtas.instanceMatrix.needsUpdate = mKereta.instanceMatrix.needsUpdate = mTraktor.instanceMatrix.needsUpdate = mSirip.instanceMatrix.needsUpdate = true
      mBawah.instanceColor!.needsUpdate = mAtas.instanceColor!.needsUpdate = true
    },
    buang() {
      p1.buang()
      p2.buang()
      for (const m of model) m.buang()
      kaca.dispose()
      gelap.dispose()
      for (const x of bayangan) x.b.dispose()
      for (const m of [mXray, mBawah, mAtas, mKereta, mTraktor, mSirip]) m.dispose()
      akar.clear()
    },
  }
}
