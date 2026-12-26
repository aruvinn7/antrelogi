/**
 * Halaman uji adegan tanpa antarmuka. Parameter URL (semua opsional):
 *   pos, tampilan (keduanya|lantai1|lantai2), musim (semi|gugur), cahaya (terang|fajar), t (detik, atau jam "05.30"), laju (0 = diam), mutu (rendah|sedang|tinggi; "auto" = kalibrasi)
 *   bagian=orang,lantai2  hanya memasang bagian ini      rangka=1  kotak abu dari denah
 *   antrean=banyak|satu, jadwal=rata|gelombang, jalur=1..4, baki=1..4   kendali rekaman; seed=16
 *   gerak=1  transisi kamera menyala (bawaan: langsung)   klip=1  mulai dari momen pos, waktu nyata
 */
import '@fontsource-variable/overpass'
import { createRoot } from 'react-dom/client'
import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import Panggung, { type AlatUji } from './Panggung'
import type { DAFTAR } from './daftar'
import { denah } from './denah'
import { klipPos } from './klip'
import type { Bagian, Cahaya, Musim, Mutu, PembuatBagian, Pos, Tampilan } from './tipe'
import { buatRekaman } from '../mesin/rekaman'
import { KENDALI_AWAL } from '../mesin/tipe'

const u = new URLSearchParams(location.search)
const angka = (nama: string, bawaan: number) => (u.has(nama) ? Number(u.get(nama)) : bawaan)
const jamKe = (s: string) => { const m = /^(\d\d?)[.:](\d\d)$/.exec(s); return m ? (Number(m[1]) - 4) * 3600 + Number(m[2]) * 60 : Number(s) }

/** Salinan kolom lantai dari daftar.ts: tiap berkas diimpor terpisah supaya satu bagian yang rusak tidak mematikan yang lain. */
const LANTAI: Record<string, 'L1' | 'L2' | 'T'> = { sekitar: 'T', jalan: 'T', kendaraan: 'T', apron: 'T', gedung: 'T', atap: 'T', maket: 'T', utara: 'T', hidup: 'T', fajar: 'T', lantai1: 'T', lantai2: 'L2', pembatas: 'T', keamanan: 'L2', koper: 'T', orang: 'T', label: 'T' }
const berkas = import.meta.glob<Record<string, PembuatBagian>>('./bagian/*.ts')
const pilihan = u.get('bagian')?.split(',')
const galat: string[] = []
const daftar: { nama: string; lantai: 'L1' | 'L2' | 'T'; buat: PembuatBagian }[] = []
for (const [nama, lantai] of Object.entries(LANTAI)) {
  if (pilihan && !pilihan.includes(nama)) continue
  const buat = `buat${nama[0]!.toUpperCase()}${nama.slice(1)}`
  try { const m = await berkas[`./bagian/${nama}.ts`]!(); if (!m[buat]) throw new Error(`ekspor ${buat} tidak ada`); daftar.push({ nama, lantai, buat: m[buat] }) } catch (e) { galat.push(`${nama}: ${e}`); console.error(`bagian ${nama} gagal dimuat`, e) }
}
if (u.get('rangka') === '1') for (const lantai of ['L1', 'L2', 'T'] as const) daftar.push({
  nama: `rangka-${lantai}`, lantai,
  buat: (): Bagian => {
    const isi = denah.semuaBenda.filter((x) => x.l === lantai && x.id !== 'terminal'), akar = new Group(), g = new BoxGeometry(), b = new MeshStandardMaterial({ color: '#DDE4E8' })
    const kotak = new InstancedMesh(g, b, isi.length), m = new Matrix4(), q = new Quaternion()
    isi.forEach((x, i) => kotak.setMatrixAt(i, m.compose(new Vector3((x.x0 + x.x1) / 2, x.y0 + x.h / 2, (x.z0 + x.z1) / 2), q, new Vector3(x.x1 - x.x0, Math.max(0.02, x.h), x.z1 - x.z0))))
    akar.add(kotak)
    if (lantai !== 'T') { const alas = new InstancedMesh(g, b, 1); alas.setMatrixAt(0, m.compose(new Vector3(0, -0.16, 0), q, new Vector3(72, 0.3, 28))); akar.add(alas) }
    return { akar, buang() { g.dispose(); b.dispose() } }
  },
})

const kendali = { ...KENDALI_AWAL, antrean: (u.get('antrean') ?? KENDALI_AWAL.antrean) as 'banyak' | 'satu', jadwal: (u.get('jadwal') ?? KENDALI_AWAL.jadwal) as 'rata' | 'gelombang', jalur: angka('jalur', KENDALI_AWAL.jalur), baki: angka('baki', KENDALI_AWAL.baki) }
const rekaman = buatRekaman(kendali, angka('seed', 16))
const pos = (u.get('pos') ?? 'ringkasan') as Pos, mutu = u.get('mutu') ?? 'tinggi'
const tampilan = (u.get('tampilan') ?? ({ ringkasan: 'keduanya', koper: 'lantai1' } as Partial<Record<Pos, Tampilan>>)[pos] ?? 'lantai2') as Tampilan
const klip = u.get('klip') === '1' ? klipPos(pos, rekaman) : null
const jam = { t: klip ? klip.mulai : jamKe(u.get('t') ?? '5400'), laju: angka('laju', klip ? 1 : 0) }

declare global { interface Window { uji: { siap: boolean; gagal: string | null; galat: string[]; alat: AlatUji | null; jam: { t: number; laju: number }; atur(p: { pos?: Pos; tampilan?: Tampilan; musim?: Musim; cahaya?: Cahaya }): void; lepas(): void } } }
const akar = createRoot(document.getElementById('akar')!)
const keadaan = { pos, tampilan, musim: (u.get('musim') ?? 'semi') as Musim, cahaya: (u.get('cahaya') ?? 'terang') as Cahaya }
const tampil = () => akar.render(
  <Panggung rekaman={rekaman} {...keadaan} jam={jam} kurangiGerak={u.get('gerak') !== '1'} daftar={daftar as unknown as typeof DAFTAR}
    {...(mutu === 'auto' ? {} : { mutuTetap: mutu as Mutu })}
    onAlat={(a) => { window.uji.alat = a }} onSiap={() => { window.uji.siap = true; window.uji.gagal = null }} onGagal={(a) => { window.uji.gagal = a }}
    onPilihPos={(p) => { keadaan.pos = p; tampil() }} />,
)
window.uji = { siap: false, gagal: null, galat, alat: null, jam, atur(p) { Object.assign(keadaan, p); tampil() }, lepas() { akar.render(null) } }

let lalu = performance.now()
const maju = (kini: number) => {
  const dt = Math.min(0.05, (kini - lalu) / 1000); lalu = kini
  if (window.uji.siap && jam.laju) {
    jam.t += jam.laju * dt
  }
  requestAnimationFrame(maju)
}
// Didaftarkan sebelum gelung Panggung, jadi jam sudah maju saat adegan digambar
requestAnimationFrame(maju)
tampil()
