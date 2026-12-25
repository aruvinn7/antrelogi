import {
  BackSide, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, OctahedronGeometry, type DataTexture, type Material, type MeshStandardMaterial, type WebGLProgramParametersWithUniforms,
} from 'three'
import type { Rekaman } from '../../mesin/tipe'
import type { AsetLod3 } from '../aset'
import { tandai } from '../bahan'
import { cacah, pembaca } from '../baca'
import { buatBahanBayangan } from '../bayangan'
import { denah, URUTAN_JALUR, URUTAN_LOKET, Y_LANTAI2 } from '../denah'
import { isiOrangTiba, isiPetugasTiba, MAKS_ID_TIBA, ORANG_TIBA, warnaKoperTiba } from '../gerak-tiba'
import { buatPosisi, isiPosisi, KLIP, MAKS_ORANG, siapkanPosisi } from '../posisi'
import type { Bingkai, PembuatBagian } from '../tipe'
import { BINGKAI, DURASI, muatTeksturGerak, teksturGerakPengganti, tubuhPengganti } from './orangPose'

/** Orang, petugas, dan bawaannya: satu tekstur gerak, satu gambar per tubuh per LOD. Posisi seluruhnya dari posisi.ts. */

const TUBUH = ['orang-pendek', 'orang-panjang', 'orang-hijab', 'orang-topi'] as const
const LAMA_LOD = 0.25, LAMA_KLIP = 0.2, SIKLUS_MAKS = 2.2
/** Mutu rendah memakai LOD3 di bawah ppm ini; naik lagi ke LOD2 di atas PPM_LOD3_NAIK. */
const PPM_LOD3 = 9, PPM_LOD3_NAIK = 10.5
/** Bentuk terinci orang baru dipakai bila tingginya di layar sekitar 200 piksel; histeresis supaya tidak berkedip. */
const PPM_LOD0_NAIK = 125, PPM_LOD0 = 115
/** ... dan hanya bila yang tampak sedikit, supaya kerumunan tidak melewati anggaran segitiga. */
const RAMAI_LOD0_NAIK = 30, RAMAI_LOD0 = 40
const MENIT_KUNING = 10, MENIT_KORAL = 20

const KEPALA = /* glsl */ `
attribute vec4 aAkar; attribute vec4 aGerak; attribute vec4 aWarna; attribute vec2 aTulang; attribute vec2 aBobot;
uniform highp sampler2D uGerak;
mat3x4 giTulang( int b, float baris ) {
  float k = floor( baris / ${BINGKAI}. ) * ${BINGKAI}., f = baris - k;
  int f0 = int( k + floor( f ) ), f1 = int( k + mod( floor( f ) + 1., ${BINGKAI}. ) ); float u = fract( f );
  return mat3x4( texelFetch( uGerak, ivec2( b * 3, f0 ), 0 ), texelFetch( uGerak, ivec2( b * 3 + 1, f0 ), 0 ), texelFetch( uGerak, ivec2( b * 3 + 2, f0 ), 0 ) ) * ( 1. - u )
    + mat3x4( texelFetch( uGerak, ivec2( b * 3, f1 ), 0 ), texelFetch( uGerak, ivec2( b * 3 + 1, f1 ), 0 ), texelFetch( uGerak, ivec2( b * 3 + 2, f1 ), 0 ) ) * u;
}
mat3x4 giKulit( float baris ) {
  mat3x4 m = giTulang( int( aTulang.x + .5 ), baris );
  if ( aBobot.y > .01 ) m = m * aBobot.x + giTulang( int( aTulang.y + .5 ), baris ) * aBobot.y;
  return m;
}
mat3x4 giPose() {
  mat3x4 m = giKulit( aGerak.x );
  if ( aGerak.z > .001 ) m = m * ( 1. - aGerak.z ) + giKulit( aGerak.y ) * aGerak.z;
  return m;
}
vec3 giPutar( vec3 p ) { float c = cos( aAkar.w ), s = sin( aAkar.w ); return vec3( c * p.x + s * p.z, p.y, c * p.z - s * p.x ); }
`
// v * M dengan M 3 kolom × 4 baris = perkalian matriks 3x4 dengan titik
const LETAK = 'giPutar( ( vec4( position, 1. ) * giM ) * aGerak.w ) + aAkar.xyz'

function sisipkan(m: MeshStandardMaterial, uniform: { uGerak: { value: DataTexture }; uLarut: { value: number } }): void {
  const dasar = m.onBeforeCompile.bind(m), kunci = m.customProgramCacheKey()
  m.customProgramCacheKey = () => `${kunci}-orang`
  m.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms, r) => {
    dasar(sh, r)
    Object.assign(sh.uniforms, uniform)
    sh.vertexShader = `varying float vLarut;\n${KEPALA}\n${sh.vertexShader}`
      .replace('#include <beginnormal_vertex>', 'vColor.rgb *= mix( vec3( 1. ), aWarna.rgb, aData.y ); vLarut = aWarna.a;\nmat3x4 giM = giPose(); vec3 objectNormal = giPutar( vec4( normal, 0. ) * giM );')
      .replace('#include <begin_vertex>', `vec3 transformed = ${LETAK};`)
    // Larut memakai pola derau layar. uLarut > 0: LOD baru muncul; < 0: LOD lama hilang, dengan piksel yang saling melengkapi.
    sh.fragmentShader = `varying float vLarut; uniform float uLarut;\n${sh.fragmentShader}`
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float giD = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( .06711056, .00583715 ) ) ) );
if ( giD >= vLarut || ( uLarut >= 0. ? giD >= uLarut : giD < 1. + uLarut ) ) discard;`)
      // Tepi gelap: orang kuning tetap terbaca di lantai putih (desain-3d.md 1.3)
      .replace('#include <roughnessmap_fragment>', 'diffuseColor.rgb *= mix( .28, 1., smoothstep( .12, .62, clamp( normalize( vNormal ).z, 0., 1. ) ) );\n#include <roughnessmap_fragment>')
  }
}

interface Kawanan { n: number; akar: Float32Array; gerak: Float32Array; warna: Float32Array; atribut: InstancedBufferAttribute[]; rentang: { start: number; count: number }[]; mesh: Mesh<InstancedBufferGeometry, Material>[]; /** [dari dekat (LOD2), biasa (LOD3)] */ bayangan: Mesh<InstancedBufferGeometry, Material>[]; asal: (BufferGeometry | null)[] }

const acak = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }

export const buatOrang: PembuatBagian = (alat) => {
  const akar = new Group()
  akar.name = 'orang'
  const pengganti = teksturGerakPengganti(), uGerak = { value: pengganti }, uLarut = [0, 1, 2, 3].map(() => ({ value: 1 }))
  let hidup = true, gerakAsli: DataTexture | null = null
  const bahan = uLarut.map((u) => { const m = alat.bahan.ambil('koper').clone() as MeshStandardMaterial; sisipkan(m, { uGerak, uLarut: u }); return m })
  const bahanBayangan = buatBahanBayangan({ sisipan: { kunci: 'orang', kepala: KEPALA, badan: `mat3x4 giM = giPose(); vec3 transformed = aWarna.a < .5 ? aAkar.xyz : ${LETAK};`, lantai: 'aAkar.y', uniform: { uGerak } } })
  const milikSendiri: BufferGeometry[] = []

  const kawanan: Kawanan[] = []
  const pasangGeometri = (w: Kawanan, lod: number, g: BufferGeometry) => {
    w.asal[lod] = g
    for (const m of lod >= 2 ? [w.mesh[lod]!, w.bayangan[lod - 2]!] : [w.mesh[lod]!]) {
      m.geometry.dispose()
      const baru = new InstancedBufferGeometry()
      baru.index = g.index
      for (const a of ['position', 'normal', 'color', 'aData', 'aBahan', 'aTulang', 'aBobot']) { const x = g.getAttribute(a); if (x) baru.setAttribute(a, x) }
      baru.setAttribute('aAkar', w.atribut[0]!); baru.setAttribute('aGerak', w.atribut[1]!); baru.setAttribute('aWarna', w.atribut[2]!)
      baru.instanceCount = w.n
      m.geometry = baru
    }
  }
  const tambahKawanan = (nama: string, maks: number): Kawanan => {
    const larik = [0, 1, 2].map(() => new Float32Array(maks * 4)), atribut = larik.map((l) => new InstancedBufferAttribute(l, 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute)
    const buat = (m: Material, n: string) => { const x = new Mesh(new InstancedBufferGeometry(), m); x.name = n; x.frustumCulled = false; x.visible = false; x.matrixAutoUpdate = false; akar.add(x); return x }
    const w: Kawanan = { n: 0, akar: larik[0]!, gerak: larik[1]!, warna: larik[2]!, atribut, rentang: atribut.map(() => ({ start: 0, count: 0 })), mesh: bahan.map((b, l) => buat(b, `${nama}_LOD${l}`)), bayangan: ['-dekat', ''].map((n) => buat(bahanBayangan, `${nama}-bayangan${n}`)), asal: [null, null, null, null] }
    kawanan.push(w)
    return w
  }
  /** Bawaan tidak punya tulang sendiri: seluruhnya menempel pada satu tulang. */
  const tempel = (g: BufferGeometry, tulang: number, geser: readonly [number, number, number]): BufferGeometry => {
    const h = g.clone(), n = h.getAttribute('position').count
    if (geser[0] || geser[1] || geser[2]) h.translate(geser[0], geser[1], geser[2])
    h.setAttribute('aTulang', new BufferAttribute(new Uint8Array(n * 2).fill(tulang), 2))
    h.setAttribute('aBobot', new BufferAttribute(new Uint8Array(n * 2).map((_, i) => (i % 2 ? 0 : 255)), 2, true))
    milikSendiri.push(h)
    return h
  }
  const LODS = [3, 2, 1, 0] as const, aset = alat.aset as AsetLod3
  const muat = (w: Kawanan, nama: string, olah: (g: BufferGeometry) => BufferGeometry = (g) => g) => {
    for (const l of LODS) void aset.geometri(nama, nama, l).then((g) => { if (g && hidup) { pasangGeometri(w, l, tandai(olah(g), nama.startsWith('koper') ? 'koper' : nama === 'ransel' ? 'ransel' : 'orang')); alat.hamparan.dispatchEvent(new Event('gambar')) } })
  }
  const orang = TUBUH.map((n) => tambahKawanan(n, MAKS_ORANG)), petugas = tambahKawanan('petugas', 64)
  for (const l of LODS) {
    const g = tubuhPengganti(l), p = tubuhPengganti(l, '#2B5D8A')
    milikSendiri.push(g, p)
    tandai(g, 'orang'); tandai(p, 'orang')
    orang.forEach((w) => pasangGeometri(w, l, g)); pasangGeometri(petugas, l, p)
  }
  orang.forEach((w, i) => muat(w, TUBUH[i]!)); muat(petugas, 'petugas')
  const bagasi = tambahKawanan('koper-bagasi', 400), kabin = tambahKawanan('koper-kabin', 500), ransel = tambahKawanan('ransel', 400)
  muat(bagasi, 'koper-bagasi', (g) => tempel(g, 11, [0, 0, 0])); muat(kabin, 'koper-kabin', (g) => tempel(g, 11, [0, 0, 0])); muat(ransel, 'ransel', (g) => tempel(g, 1, [-0.215, 0.98, 0]))
  void muatTeksturGerak(`${import.meta.env?.BASE_URL ?? './'}model/orang-gerak.bin`).then((t) => { if (!t) return; if (!hidup) { t.dispose(); return } gerakAsli = uGerak.value = t; alat.hamparan.dispatchEvent(new Event('gambar')) })

  // Tanda belah ketupat untuk yang menunggu ≥ 20 menit; kulit luarnya menjadi garis tepi gelap
  const gTanda = new OctahedronGeometry(0.175), gTepi = new OctahedronGeometry(0.235), bTanda = new MeshBasicMaterial({ color: '#DB4A36' }), bTepi = new MeshBasicMaterial({ color: '#5A1B12', side: BackSide })
  const tanda = new InstancedMesh(gTanda, bTanda, MAKS_ORANG), tepi = new InstancedMesh(gTepi, bTepi, MAKS_ORANG)
  tepi.instanceMatrix = tanda.instanceMatrix
  tanda.instanceMatrix.setUsage(DynamicDrawUsage)
  tanda.frustumCulled = tepi.frustumCulled = false; tanda.count = tepi.count = 0
  const mTanda = tanda.instanceMatrix.array as Float32Array, rentangTanda = { start: 0, count: 0 }
  akar.add(tanda, tepi)

  // Petugas: tempatnya dari denah, muncul bila loket atau jalurnya buka
  interface Tugas { x: number; z: number; arah: number; klip: number; lantai: 1 | 2; loket: number; jalur: number; larut: number }
  const tugas: Tugas[] = [], xKedua = denah.benda('tempat-xray-kedua1').x1 + 0.35
  const tambahTugas = (x: number, z: number, arah: number, klip: number, lantai: 1 | 2, loket = -1, jalur = -1) => tugas.push({ x, z, arah, klip, lantai, loket, jalur, larut: 0 })
  denah.loket.forEach((b, i) => tambahTugas((b.x0 + b.x1) / 2, b.z0 - 0.55, -Math.PI / 2, KLIP.ketik, 2, i))
  for (let j = 0; j < 4; j++) { const x = denah.benda(`xray${j + 1}`); tambahTugas(x.x1 - 0.3, x.z1 + 0.3, Math.PI, KLIP.berdiri, 2, -1, j) }
  for (const id of ['meja-gate1', 'meja-gate2']) { const b = denah.benda(id); tambahTugas(b.x1 + 0.45, (b.z0 + b.z1) / 2, Math.PI, KLIP.ketik, 2) }
  { const m = denah.benda('meja-periksa'); tambahTugas((m.x0 + m.x1) / 2, m.z1 + 0.45, Math.PI / 2, KLIP.baki, 1) } // petugas lantai 1 lainnya dari gerak-tiba.ts

  const biru = new Color('#6EC6F0'), tengah = new Color('#A5D6BC'), kuning = new Color('#FFCB52'), koral = new Color('#DB4A36')
  // Baju yang tidak sedang mengantre: tenang, dan tidak sama dengan kursi. Warna lama menunggu hanya untuk yang mengantre.
  const warnaBaju = ['#FFFFFF', '#FAFCFE', '#D8E2E9', '#AEBDC6', '#E0F1FB', '#CFE8F8', '#2B5D8A', '#4F7FA8', '#FFFFFF', '#6EC6F0'].map((c) => new Color(c))
  const warnaKoper = ['#2B5D8A', '#FFFFFF', '#8FA3AD', '#2F8FCB', '#4F7FA8', '#D8E2E9'].map((c) => new Color(c))
  const warnaTiba = Array.from({ length: MAKS_ID_TIBA }, (_, n) => new Color(warnaKoperTiba(ORANG_TIBA + n)))
  /** Penumpang; penumpang yang baru tiba di lantai 1; petugas lantai 1. */
  const posisi = buatPosisi(), tiba = buatPosisi(MAKS_ID_TIBA), petugasTiba = buatPosisi(40), proyeksi = new Matrix4()
  // Keadaan gerak tiap orang; hanya untuk peralihan klip yang halus
  let klipKini = new Uint8Array(0), barisKini = new Float32Array(0), barisLama = new Float32Array(0), campur = new Float32Array(0), terakhir = new Float64Array(0), antre = new Float32Array(0), menit = new Float32Array(0)
  let rekaman: Rekaman | null = null, jam = 0, nyata = 0, waktuNyata = 0, mutu = alat.mutu, lod: 0 | 1 | 2 | 3 = 2, lodLama = -1, majuLod = 1, pertama = true, tampak = Infinity

  const tulis = (w: Kawanan, x: number, y: number, z: number, arah: number, a: number, b: number, c: number, skala: number, r: number, g: number, bl: number, larut: number) => {
    const o = w.n * 4
    if (o >= w.akar.length) return
    w.akar[o] = x; w.akar[o + 1] = y; w.akar[o + 2] = z; w.akar[o + 3] = arah
    w.gerak[o] = a; w.gerak[o + 1] = b; w.gerak[o + 2] = c; w.gerak[o + 3] = skala
    w.warna[o] = r; w.warna[o + 1] = g; w.warna[o + 2] = bl; w.warna[o + 3] = larut
    w.n++
  }
  const kirim = (a: InstancedBufferAttribute, r: { start: number; count: number }, n: number) => { r.start = 0; r.count = n; a.updateRanges.length = 0; a.updateRanges.push(r); a.needsUpdate = true }

  const perbarui = (b: Bingkai) => {
    const kini = performance.now(), dt = Math.min(0.05, (kini - nyata) / 1000)
    nyata = kini; waktuNyata += dt
    if (b.laju > 0 && !b.kurangiGerak) jam += dt

    // LOD: kedua tingkat digambar bersama 250 ms dengan piksel yang saling melengkapi
    const sasaran = b.lod === 0 && (b.ppm < (lod === 0 ? PPM_LOD0 : PPM_LOD0_NAIK) || tampak > (lod === 0 ? RAMAI_LOD0 : RAMAI_LOD0_NAIK)) ? 1 : b.lod === 2 && mutu === 'rendah' && b.ppm < (lod === 3 ? PPM_LOD3_NAIK : PPM_LOD3) ? 3 : b.lod
    if (sasaran !== lod) { lodLama = pertama || b.kurangiGerak ? -1 : lod; lod = sasaran; majuLod = lodLama < 0 ? 1 : 0 }
    else if (majuLod < 1) majuLod = Math.min(1, majuLod + dt / LAMA_LOD)
    pertama = false
    if (majuLod >= 1) lodLama = -1
    else alat.hamparan.dispatchEvent(ACARA)
    for (let l = 0; l < 4; l++) uLarut[l]!.value = l === lod ? (majuLod >= 1 ? 1 : majuLod) : -majuLod

    for (let k = 0; k < kawanan.length; k++) kawanan[k]!.n = 0
    let nTanda = 0, nOrang = 0
    const r = rekaman
    if (r) {
      isiPosisi(r, b.t, posisi)
      if (b.lihatL1 > 0.01) { isiOrangTiba(b.t, tiba, 0); isiPetugasTiba(b.t, petugasTiba, 0, r) } else tiba.jumlah = petugasTiba.jumlah = 0
      const P = proyeksi.multiplyMatrices(b.kamera.projectionMatrix, b.kamera.matrixWorldInverse).elements, tepiX = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[0]!), tepiY = 1 + 2.5 * Math.abs(b.kamera.projectionMatrix.elements[5]!)
      const mulaiBaki = r.waktu.baki, selesaiAmbil = r.waktu.naik
      const skalaTanda = Math.max(1, 7 / (0.35 * b.ppm))
      for (let rombongan = 0; rombongan < 2; rombongan++) { const o = rombongan ? tiba : posisi; for (let k = 0; k < o.jumlah; k++) {
        const id = o.orang[k]!, L = o.lantai[k]!, x = o.x[k]!, z = o.z[k]!, y = L === 1 ? 0 : Y_LANTAI2
        // i = tempat keadaan geraknya; yang baru tiba memakai tempat sesudah semua penumpang rekaman
        const i = rombongan ? r.jumlah + id - ORANG_TIBA : id
        const larut = o.larut[k]! * (L === 2 ? b.lihatL2 : L === 1 ? b.lihatL1 : 1)
        if (larut <= 0.01) continue
        if (Math.abs(P[0]! * x + P[4]! * y + P[8]! * z + P[12]!) > tepiX || Math.abs(P[1]! * x + P[5]! * y + P[9]! * z + P[13]!) > tepiY) continue

        nOrang++
        const bagasiAda = o.bawaKoper[k] === 1, sifat = rombongan ? 1 : acak(id, 3), diperiksa = !rombongan && b.t >= mulaiBaki[i]! && b.t < selesaiAmbil[i]!, kabinAda = !bagasiAda && !diperiksa && sifat < 0.3, ranselAda = !diperiksa && sifat >= 0.3 && sifat < 0.6
        let klip = o.klip[k]!, fase = o.fase[k]!
        const siklus = (o.cepat[k]! * b.laju) / (klip === KLIP.maju ? 0.8 : 1.4)
        if (klip === KLIP.maju && siklus > 1.6) { klip = bagasiAda ? KLIP.jalanKoper : KLIP.jalan; fase = (jam * 1.6 + acak(id, 5)) % 1 }
        else if (klip <= KLIP.jalanKoper) { if (siklus > SIKLUS_MAKS) fase = (jam * SIKLUS_MAKS + acak(id, 5)) % 1 }
        else if (klip !== KLIP.maju && !rombongan) fase = (fase + jam / DURASI[klip]!) % 1
        if (klip === KLIP.jalan && kabinAda) klip = KLIP.jalanKoper
        const baris = klip * BINGKAI + Math.min(fase, 0.99999) * BINGKAI

        // Warna berganti halus selama 0,3 detik saat masuk dan keluar antrean
        const mengantre = o.tunggu[k]! > 0, baru = waktuNyata - terakhir[i]! > 0.5
        if (mengantre) menit[i] = o.tunggu[k]! / 60
        antre[i] = baru || b.kurangiGerak ? (mengantre ? 1 : 0) : Math.max(0, Math.min(1, antre[i]! + (mengantre ? dt : -dt) / 0.3))
        if (baru) { klipKini[i] = klip; campur[i] = 0 }
        else if (klipKini[i] !== klip) { barisLama[i] = barisKini[i]!; campur[i] = b.kurangiGerak ? 0 : 1; klipKini[i] = klip }
        else if (campur[i]! > 0) campur[i] = Math.max(0, campur[i]! - dt / LAMA_KLIP)
        terakhir[i] = waktuNyata; barisKini[i] = baris

        const m = menit[i]!, u0 = Math.min(2.999, m < MENIT_KUNING ? (m / MENIT_KUNING) * 2 : 2 + (m - MENIT_KUNING) / (MENIT_KORAL - MENIT_KUNING)), u = u0 % 1
        // Lewat hijau pucat: biru langsung ke kuning menjadi abu-abu di tengah
        const c1 = u0 < 1 ? biru : u0 < 2 ? tengah : kuning, c2 = u0 < 1 ? tengah : u0 < 2 ? kuning : koral
        const s1 = warnaBaju[Math.floor(acak(id, 6) * warnaBaju.length)]!, q1 = antre[i]!, c = campur[i]!, bl = barisLama[i]!, a = o.arah[k]!, skala = 0.92 + 0.15 * acak(id, 1)
        tulis(orang[Math.floor(acak(id, 2) * 4)]!, x, y, z, a, baris, bl, c, skala, s1.r + (c1.r + (c2.r - c1.r) * u - s1.r) * q1, s1.g + (c1.g + (c2.g - c1.g) * u - s1.g) * q1, s1.b + (c1.b + (c2.b - c1.b) * u - s1.b) * q1, larut)
        if (bagasiAda || kabinAda || ranselAda) { const w = rombongan ? warnaTiba[id - ORANG_TIBA]! : warnaKoper[Math.floor(acak(id, 4) * 6)]!; tulis(bagasiAda ? bagasi : kabinAda ? kabin : ransel, x, y, z, a, baris, bl, c, skala, w.r, w.g, w.b, larut) }
        if (mengantre && m >= MENIT_KORAL && larut > 0.5) {
          const q = nTanda++ * 16, s = skalaTanda
          mTanda.fill(0, q, q + 16)
          mTanda[q] = s * 0.8; mTanda[q + 5] = s; mTanda[q + 10] = s * 0.8; mTanda[q + 12] = x; mTanda[q + 13] = y + 1.95 + 0.2 * s; mTanda[q + 14] = z; mTanda[q + 15] = 1
        }
      } }

      const buka = r.loketBuka[Math.max(0, Math.min(r.loketBuka.length - 1, Math.floor(b.t / 1800)))]!, baca = pembaca(r)
      for (let k = 0; k < tugas.length; k++) {
        const g = tugas[k]!
        let ada = true
        if (g.loket >= 0) {
          ada = URUTAN_LOKET.indexOf((g.loket + 1) as (typeof URUTAN_LOKET)[number]) < buka
          // Loket yang baru tutup menyelesaikan orang terakhirnya
          if (!ada) { const q = baca.perLoket[g.loket]!, n = cacah(q.layan, b.t); ada = n > 0 && r.waktu.turun[q.orang[n - 1]!]! > b.t }
        } else if (g.jalur >= 0) ada = URUTAN_JALUR.indexOf((g.jalur + 1) as (typeof URUTAN_JALUR)[number]) < r.kendali.jalur
        // Pilihan "+ X-ray" memakai petak tempat petugas jalur berdiri; ia pindah ke ujung keluar alat
        const gx = g.jalur >= 0 && r.coba?.xray === 2 ? xKedua : g.x
        g.larut = b.kurangiGerak || dt >= 0.05 ? (ada ? 1 : 0) : Math.max(0, Math.min(1, g.larut + (ada ? dt : -dt) / 0.3))
        const larut = g.larut * (g.lantai === 1 ? b.lihatL1 : b.lihatL2)
        if (larut > 0.01) tulis(petugas, gx, g.lantai === 1 ? 0 : b.yLantai2, g.z, g.arah, g.klip * BINGKAI + ((jam / DURASI[g.klip]! + acak(k, 9)) % 1) * 31.999, 0, 0, 0.96 + 0.08 * acak(k, 8), 1, 1, 1, larut)
      }
    }

    if (r) for (let k = 0, o = petugasTiba; k < o.jumlah; k++) {
      const klip = o.klip[k]!, id = o.orang[k]!, siklus = (o.cepat[k]! * b.laju) / 1.4
      const fase = klip === KLIP.jalan && siklus > SIKLUS_MAKS ? (jam * SIKLUS_MAKS + acak(id, 5)) % 1 : o.fase[k]!, larut = o.larut[k]! * b.lihatL1
      if (larut > 0.01) tulis(petugas, o.x[k]!, o.y[k]!, o.z[k]!, o.arah[k]!, (klip + Math.min(fase, 0.99999)) * BINGKAI, 0, 0, 0.96 + 0.08 * acak(id, 8), 1, 1, 1, larut)
    }

    for (let k = 0; k < kawanan.length; k++) {
      const w = kawanan[k]!
      if (w.n) for (let a = 0; a < 3; a++) kirim(w.atribut[a]!, w.rentang[a]!, w.n * 4)
      for (let l = 0; l < 4; l++) { const m = w.mesh[l]!; m.visible = w.n > 0 && w.asal[l] !== null && (l === lod || l === lodLama); m.geometry.instanceCount = w.n }
      for (let l = 0; l < 2; l++) { const m = w.bayangan[l]!; m.visible = w.n > 0 && w.asal[l + 2] !== null && (l === 0) === (lod === 0); m.geometry.instanceCount = w.n }
    }
    tampak = nOrang
    tanda.count = tepi.count = nTanda
    tanda.visible = tepi.visible = nTanda > 0
    if (nTanda) kirim(tanda.instanceMatrix, rentangTanda, nTanda * 16)
  }
  const ACARA = new Event('gambar')

  return {
    akar,
    perbarui,
    mutu(m) { mutu = m },
    rekaman(r) {
      rekaman = r
      siapkanPosisi(r)
      const n = r.jumlah + MAKS_ID_TIBA
      if (klipKini.length < n) { klipKini = new Uint8Array(n); barisKini = new Float32Array(n); barisLama = new Float32Array(n); campur = new Float32Array(n); terakhir = new Float64Array(n); antre = new Float32Array(n); menit = new Float32Array(n) }
      terakhir.fill(-1)
    },
    buang() {
      hidup = false
      for (const w of kawanan) { for (const m of w.mesh) m.geometry.dispose(); for (const m of w.bayangan) m.geometry.dispose() }
      for (const g of milikSendiri) g.dispose()
      for (const x of [...bahan, bahanBayangan, bTanda, bTepi, gTanda, gTepi, pengganti]) x.dispose()
      tanda.dispose(); tepi.dispose(); gerakAsli?.dispose()
    },
  }
}
