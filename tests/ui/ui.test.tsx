import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { adeganGagal, aturMode3d, aturSakelar, aturSisi, bukaMetodologi, bukaPos, bukaSimulator, geserJam, gunakanKeadaan, keadaanAwal, kendaliOpsi, kondisiAdegan, mulaiDari, namaKondisi, naskah, opsiTur, tebak, ubahKendali, urungkan } from '../../src/keadaan'
import { KENDALI_AWAL, KENDALI_PERBAIKAN, type Hasil, type Kendali, type KlienMesin } from '../../src/mesin/tipe'
import { hitungHasil } from '../../src/mesin/nilai'
import { buatRekaman } from '../../src/mesin/rekaman'
import { URUTAN } from '../../src/konten/naskah'
import { adaPembuat } from '../../src/konten/identitas'
import { denah } from '../../src/adegan/denah'
import { koperTertinggal } from '../../src/adegan/tertinggal'
import { seriAntrean } from '../../src/ui/antrean'
import { DaftarIstilah } from '../../src/ui/Dialog'
import { isiDenah, kelompokWarna } from '../../src/ui/denahData'
import { IsiPos as IsiTur, KartuPembuka, KartuTur } from '../../src/ui/KartuTur'
import { Metodologi } from '../../src/ui/Metodologi'
import { IsiIkhtisar } from '../../src/ui/simulator/Ikhtisar'
import { IsiPos } from '../../src/ui/simulator/PosSimulator'
import { hitungUlang, sambungkanMesin } from '../../src/ui/pengendaliMesin'
import { siapkanKlip, selesaikan } from '../../src/ui/bukti'
import { tulisPagiContoh } from '../../src/ui/BilahBawah'
import { akanTertimpa, PilihanUbah } from '../../src/ui/DialogUbah'
import { posTantangan } from '../../src/ui/simulator/tantangan'
import { catatanBiaya } from '../../src/konten/papan'
import { TANTANGAN } from '../../src/konten/simulator'
import { alamatMode, alamatNavigasi, alamatTur, bacaTautan, menuju, mulaiTautan, tulisTautan } from '../../src/ui/tautan'

const reset = () => gunakanKeadaan.setState(keadaanAwal, true)
afterEach(reset)

/** TIRUAN untuk uji saja; angkanya karangan dan tidak pernah masuk ke aplikasi. */
const rata = (n: number) => Array<number>(12).fill(n)
const hasilTiruan = (terlambat: number): Hasil => ({
  jumlahVariasi: 40, penumpang: 100, tungguCheckin: 10, tungguCheckinP95: 20, disalipPersen: 0, tungguKeamanan: 3, terlambat, koperTertinggal: 0, masihMengantre: 0, jamPetugas: 36, jamLembur: 0, grafik: [{ menit: 0, checkin: 1, keamanan: 2 }, { menit: 30, checkin: 8, keamanan: 4 }],
  pos: {
    datang: { semua: rata(8), berkoper: rata(5) }, checkin: { sanggup: rata(130), loket: rata(6), terpakai: 0.8, tungguMaks: 30 },
    keamanan: { sanggup: { baki: 260, xray: 500, ambil: 480 }, aliran: 260, lewat: 200, tiba: rata(100), tungguP95: 8 }, koper: { menunggu: 10, dikerjakan: 6, keKereta: 5, jumlah: 60 },
    gate: [{ terbang: 135, penumpang: 100, terlambat }], sebabTerlambat: { checkin: 20, keamanan: 2 },
  },
})
const penuh: Kendali = { penumpangPersen: 130, antrean: 'satu', loket: 6, jadwal: 'sendiri', loketJam: [6, 8, 8, 8, 8, 6], jalur: 4, baki: 1, xray: 2, ban: 2, datangAwal: -15 }

describe('tautan', () => {
  it('memulihkan seluruh isian', () => {
    const k: Kendali = { penumpangPersen: 130, antrean: 'satu', loket: 8, jadwal: 'gelombang', jalur: 4, baki: 1 }
    for (const isi of [k, penuh]) {
      expect(bacaTautan(tulisTautan('ringkasan', isi))).toEqual({ halaman: 'simulator', pos: 'ringkasan', kendali: isi })
      expect(bacaTautan(tulisTautan('keamanan', isi))).toEqual({ halaman: 'simulator', pos: 'keamanan', kendali: isi })
    }
    expect(bacaTautan('#simulator/koper')).toEqual({ halaman: 'simulator', pos: 'koper' })
    expect(bacaTautan('#koper')).toEqual({ halaman: 'tur', pos: 'koper' })
    expect(bacaTautan('#metodologi/rumus')).toEqual({ halaman: 'metodologi', bagian: 'rumus' })
  })
  it('tautan lama tanpa pos tetap terbaca, dan isian bawaan tidak menambah panjangnya', () => {
    const lama = '#simulator?penumpang=100&antrean=banyak&loket=6&jadwal=gelombang&jalur=2&baki=3'
    expect(bacaTautan(lama)).toEqual({ halaman: 'simulator', pos: 'ringkasan', kendali: KENDALI_PERBAIKAN })
    expect(tulisTautan('ringkasan', KENDALI_PERBAIKAN)).toBe(lama)
  })
  it('isian baru yang keliru ditolak', () => {
    const dasar = tulisTautan('jadwal', penuh)
    for (const [a, b] of [['petugas=688886', 'petugas=68888'], ['petugas=688886', 'petugas=688896'], ['petugas=688886', ''], ['xray=2', 'xray=3'], ['datang=-15', 'datang=10'], ['/jadwal', '/loket']] as const) {
      expect(dasar).toContain(a)
      expect(bacaTautan(dasar.replace(a, b)).halaman, b).toBe('rusak')
    }
  })
  it('1.000 masukan rusak tidak pernah menimbulkan galat atau nilai di luar batas', () => {
    let s = 7
    const acak = (n: number) => (s = (s * 16807) % 2147483647) % n
    const utuh = tulisTautan('datang', penuh)
    for (let i = 0; i < 1000; i++) {
      const t = bacaTautan([...utuh].map((c) => (acak(12) ? c : String.fromCharCode(33 + acak(90)))).join(''))
      if (t.halaman === 'simulator' && t.kendali) {
        const k = t.kendali
        expect(k.penumpangPersen >= 70 && k.penumpangPersen <= 140 && k.penumpangPersen % 10 === 0 && k.loket >= 4 && k.loket <= 8 && k.jalur >= 1 && k.jalur <= 4 && k.baki >= 1 && k.baki <= 4 && [-15, 0, 15, 30].includes(k.datangAwal ?? 0) && (k.jadwal !== 'sendiri' || (k.loketJam!.length === 6 && k.loketJam!.every((n) => n >= 1 && n <= 8)))).toBe(true)
      }
    }
    expect(bacaTautan('#simulator?loket=5').halaman).toBe('rusak')
    expect(bacaTautan('#%E0%A4%A').halaman).toBe('rusak')
  })
})

describe('keadaan', () => {
  it('urungkan mengembalikan kendali sebelumnya', () => {
    ubahKendali({ loket: 7 })
    ubahKendali({ loket: 7 })
    ubahKendali({ baki: 3 })
    urungkan()
    expect(gunakanKeadaan.getState().kendali).toEqual({ ...KENDALI_AWAL, loket: 7 })
    urungkan()
    expect(gunakanKeadaan.getState()).toMatchObject({ kendali: KENDALI_AWAL, riwayat: [], sisi: 'awal' })
  })
  it('pos mengatur lantai dan membuka momennya; hanya koper yang diulang saat kondisinya diganti', () => {
    bukaPos('keamanan')
    expect(gunakanKeadaan.getState().lantai).toBe('l2')
    expect(gunakanKeadaan.getState().bukti).toBe('keamanan')
    gunakanKeadaan.setState({ bukti: null })
    aturSakelar('keamanan', 'baki')
    expect(gunakanKeadaan.getState()).toMatchObject({ sakelar: { keamanan: 'baki' }, bukti: null })
    aturSakelar('koper', 'ban')
    expect(gunakanKeadaan.getState().bukti).toBe('koper')
  })
  it('sakelar menentukan kondisi adegan, termasuk percobaan X-ray', () => {
    bukaPos('keamanan')
    gunakanKeadaan.setState({ sakelar: { keamanan: 'xray' } })
    expect(kondisiAdegan(gunakanKeadaan.getState())).toMatchObject({ kendali: { jadwal: 'gelombang', baki: 2 }, coba: { xray: 2 } })
    bukaSimulator('ringkasan', KENDALI_PERBAIKAN)
    expect(kondisiAdegan(gunakanKeadaan.getState()).kendali).toEqual(KENDALI_PERBAIKAN)
  })
})

/** Peramban tiruan: alamat dan riwayat, tanpa DOM. */
function tiruPeramban() {
  const entri: { hash: string; state: unknown }[] = [{ hash: '', state: null }]
  let i = 0
  const pendengar = new Set<() => void>()
  vi.stubGlobal('location', {
    get hash() { return entri[i]!.hash },
    set hash(h: string) {
      h = h.startsWith('#') ? h : `#${h}`
      if (h !== entri[i]!.hash) { entri.splice(++i, Infinity, { hash: h, state: null }) }
    },
  })
  vi.stubGlobal('history', { get state() { return entri[i]!.state }, replaceState: (state: unknown, _: string, hash: string) => { entri[i] = { hash, state } } })
  const simpanan = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => simpanan.get(k) ?? null, setItem: (k: string, v: string) => simpanan.set(k, v) })
  vi.stubGlobal('addEventListener', (_: string, f: () => void) => pendengar.add(f))
  vi.stubGlobal('removeEventListener', (_: string, f: () => void) => pendengar.delete(f))
  return { hash: () => entri[i]!.hash, geser: (n: number) => { i += n; for (const f of pendengar) f() } }
}

/** Keluhan pemilik: "saya klik pos-posnya itu seperti tidak ada yang berubah dan mengikuti default turnya". */
describe('rancangan pengunjung tidak pernah tertukar dengan tur', () => {
  const s = gunakanKeadaan.getState
  let p: ReturnType<typeof tiruPeramban>
  let lepas: () => void
  beforeEach(() => { p = tiruPeramban(); lepas = mulaiTautan() })
  afterEach(() => { lepas(); vi.unstubAllGlobals() })

  it('ubah pengaturan, klik titik pos: tetap di simulator dengan rancangan yang sama; hanya koper dan ruang tunggu yang memindahkan jam', () => {
    menuju('#simulator')
    ubahKendali({ jadwal: 'gelombang' })
    ubahKendali({ baki: 3 })
    geserJam(9000)
    for (const pos of URUTAN) {
      menuju(alamatMode(pos)) // yang dipanggil titik pos di terminal, denah, dan tombol N/B
      expect(s(), pos).toMatchObject({ halaman: 'simulator', pos, jam: 9000, bukti: pos === 'koper' || pos === 'gate' ? pos : null, lantai: naskah.pos[pos].lantai })
      expect(kondisiAdegan(s()).kendali).toEqual(KENDALI_PERBAIKAN)
      expect(namaKondisi(s())).toBe('rancanganmu')
      expect(p.hash()).toBe(tulisTautan(pos, KENDALI_PERBAIKAN))
    }
  })
  it('pos koper dan ruang tunggu dibuka pada momennya; tuas tidak menggeser jam; pos lain kembali ke jam semula', async () => {
    const { klipPos } = await siapkanKlip()
    menuju('#simulator')
    ubahKendali({ jadwal: 'gelombang' })
    const r = buatRekaman(KENDALI_PERBAIKAN, 16)
    geserJam(7000)
    for (const pos of ['koper', 'gate'] as const) {
      menuju(alamatMode(pos))
      gunakanKeadaan.setState({ rekaman: r, statusRekaman: 'siap', jeda: true })
      selesaikan(s())
      expect(s(), pos).toMatchObject({ jam: klipPos(pos, r).mulai, bukti: null, jeda: true })
      expect(s().jam).toBeGreaterThan(15000)
      const jam = s().jam
      ubahKendali({ ban: s().kendali.ban === 2 ? 1 : 2 })
      selesaikan(s())
      expect(s().jam).toBe(jam)
    }
    menuju(alamatMode('keamanan'))
    expect(s().jam).toBe(7000)
    // Jam yang dipilih sendiri di pos koper tidak dikembalikan
    menuju(alamatMode('koper'))
    geserJam(12000)
    menuju(alamatMode('checkin'))
    expect(s().jam).toBe(12000)
  })
  it('muat ulang memulihkan rancangan, Urungkan, tantangan, dan pilihan tur', () => {
    menuju('#simulator')
    mulaiDari({ ...KENDALI_AWAL, penumpangPersen: 130 }, 'mudik')
    ubahKendali({ jalur: 3 })
    menuju('#checkin')
    tebak(2)
    aturSakelar('checkin', 'satu')
    lepas()
    reset()
    lepas = mulaiTautan()
    expect(s()).toMatchObject({ kendali: { penumpangPersen: 130, jalur: 3 }, tantangan: 'mudik', tebakan: 2, sakelar: { checkin: 'satu' } })
    expect(namaKondisi(s())).toBe('satu antrean')
    urungkan()
    expect(s().kendali).toMatchObject({ penumpangPersen: 130, jalur: 2 })
    urungkan()
    expect(s()).toMatchObject({ kendali: KENDALI_AWAL, tantangan: null })
  })
  it('simpanan rusak tidak menggagalkan halaman', () => {
    for (const isi of ['{', 'null', '7', '{"riwayat":[1,[2],["#simulator?loket=99","x"]],"sakelar":{"checkin":"apa"},"tebakan":9}', '{"kendali":"#koper","sakelar":null}']) {
      lepas()
      reset()
      sessionStorage.setItem('antrelogi-kunjungan', isi)
      lepas = mulaiTautan()
      expect(s(), isi).toMatchObject({ kendali: KENDALI_AWAL, riwayat: [], sakelar: {}, tebakan: null })
    }
  })
  it('Urungkan memulihkan tantangan yang tergantikan', () => {
    mulaiDari({ ...KENDALI_AWAL, penumpangPersen: 130 }, 'mudik')
    mulaiDari(KENDALI_PERBAIKAN)
    expect(s().tantangan).toBeNull()
    urungkan()
    expect(s()).toMatchObject({ tantangan: 'mudik', kendali: { penumpangPersen: 130 } })
  })
  it('akhir tur membuka rancangan yang ada, dan "Ubah sendiri" menawarkan pilihan', () => {
    const akhir = () => /href="(#simulator[^"]*)"[^>]*><span>Simulator/.exec(renderToStaticMarkup(<KartuTur pos="gate" />))![1]
    expect(akhir()).toContain('baki=3')
    expect(akanTertimpa('gate')).toBe(false)
    ubahKendali({ loket: 8 })
    expect(akanTertimpa('gate')).toBe(true)
    const h = renderToStaticMarkup(<PilihanUbah lanjut="#simulator/gate" contoh="#simulator/gate?x" nama="kondisi awal" />)
    expect(h).toContain('Lanjutkan rancanganku')
    expect(h).toContain('Pakai contoh ini')
    menuju('#gate')
    menuju('#simulator')
    expect(s().kendali.loket).toBe(8)
  })
  it('menu HP dan navbar menuju alamat yang sama: pos terakhir', () => {
    menuju('#simulator/keamanan')
    menuju('#metodologi')
    expect([alamatNavigasi('tur')(s()), alamatNavigasi('simulator')(s())]).toEqual(['#keamanan', '#simulator/keamanan'])
    menuju('#koper')
    expect([alamatNavigasi('tur')(s()), alamatNavigasi('simulator')(s())]).toEqual(['#koper', '#simulator'])
  })
  it('mesin merekam rancangan itu untuk adegan, juga setelah berpindah pos', async () => {
    const rekaman = vi.fn<KlienMesin['rekaman']>(async (kendali) => ({ kendali }) as never)
    const putus = sambungkanMesin(() => ({ hasil: async (k) => hasilTiruan(k.baki), rekaman, tutup: () => undefined }))
    menuju('#simulator')
    ubahKendali({ baki: 4 })
    menuju(alamatMode('keamanan'))
    await vi.waitFor(() => expect(s().rekaman?.kendali.baki).toBe(4))
    await vi.waitFor(() => expect(s().hasil?.terlambat).toBe(4))
    menuju(alamatMode('gate'))
    expect(s().rekaman!.kendali.baki).toBe(4)
    putus()
  })
  it('kembali dan maju di peramban mengganti pos, bukan mengembalikan rancangan lama', () => {
    menuju('#simulator/checkin')
    ubahKendali({ loket: 7 })
    menuju('#simulator/keamanan')
    ubahKendali({ jalur: 3 })
    p.geser(-1)
    expect(s()).toMatchObject({ halaman: 'simulator', pos: 'checkin', kendali: { loket: 7, jalur: 3 } })
    expect(p.hash()).toContain('jalur=3')
    p.geser(1)
    expect(s()).toMatchObject({ pos: 'keamanan', kendali: { loket: 7, jalur: 3 } })
  })
  it('tombol Tur membuka pos yang sama; rancangan tersimpan dan bisa dibuka lagi', () => {
    menuju('#simulator/koper')
    ubahKendali({ ban: 2 })
    menuju(alamatTur(s()))
    expect(s()).toMatchObject({ halaman: 'tur', pos: 'koper', kendali: { ban: 2 } })
    expect(kondisiAdegan(s()).kendali).toEqual(KENDALI_AWAL)
    menuju('#simulator/koper')
    expect(kondisiAdegan(s()).kendali).toMatchObject({ ban: 2 })
    // Dari ikhtisar, tur dibuka di pos terakhirnya
    menuju('#simulator')
    expect(alamatTur(s())).toBe('#koper')
  })
  it('metodologi menutup kembali ke simulator, bukan ke tur', () => {
    menuju('#simulator/gate')
    ubahKendali({ baki: 3 })
    bukaMetodologi(null)
    expect(alamatMode(s().pos)).toBe('#simulator/gate')
    expect(kondisiAdegan(s()).kendali.baki).toBe(3)
  })
  it('"Ubah sendiri" membawa kondisi yang diputar ke pos yang sama; rancangan lama bisa diurungkan', () => {
    menuju('#simulator')
    ubahKendali({ loket: 8 })
    menuju('#keamanan')
    aturSakelar('keamanan', 'xray')
    menuju(tulisTautan('keamanan', kendaliOpsi(opsiTur(s())!)))
    expect(s()).toMatchObject({ halaman: 'simulator', pos: 'keamanan', sisi: 'rancangan', kendali: { jadwal: 'gelombang', xray: 2 } })
    expect(s().pesan).toMatch(/Urungkan/)
    urungkan()
    expect(s().kendali.loket).toBe(8)
  })
  it('sakelar putar awal hanya mengganti yang diputar, dan namanya ikut berganti', () => {
    menuju('#simulator/checkin')
    expect(namaKondisi(s())).toBe('kondisi awal')
    ubahKendali({ antrean: 'satu' })
    aturSisi('awal')
    expect([namaKondisi(s()), kondisiAdegan(s()).kendali, s().kendali.antrean]).toEqual(['kondisi awal', KENDALI_AWAL, 'satu'])
    menuju('#keamanan')
    aturSakelar('keamanan', 'baki')
    expect(namaKondisi(s())).toBe('jadwal baru + tempat baki')
  })
  it('satu tarikan menjadi satu langkah urungkan; tantangan berakhir saat memulai dari keadaan lain', () => {
    menuju('#simulator/jadwal')
    for (const n of [7, 8, 5]) ubahKendali({ jadwal: 'sendiri', loketJam: [n, 6, 6, 6, 6, 6] }, 'petugas')
    expect(s().riwayat).toHaveLength(1)
    urungkan()
    expect(s().kendali.jadwal).toBe('rata')
    mulaiDari({ ...KENDALI_AWAL, penumpangPersen: 130 }, 'mudik')
    expect(s().tantangan).toBe('mudik')
    mulaiDari(KENDALI_AWAL)
    expect(s()).toMatchObject({ tantangan: null, sisi: 'awal' })
  })
})

describe('adegan 3D gagal', () => {
  it('konteks hilang: kembali memuat tanpa pesan; hilang lagi (webgl) atau gagal memuat: denah 2D', () => {
    const s = gunakanKeadaan.getState
    aturMode3d('siap')
    adeganGagal('hilang')
    expect(s()).toMatchObject({ mode3d: 'memuat', pesan: null })
    for (const alasan of ['webgl', 'muat'] as const) {
      reset()
      adeganGagal(alasan)
      expect(s().mode3d).toBe('gagal')
      expect(s().pesan).toMatch(/Denah 2D/)
    }
  })
})

describe('pengendali mesin', () => {
  const klien = (hasil: KlienMesin['hasil']): KlienMesin => ({ hasil, rekaman: () => new Promise(() => undefined), tutup: () => undefined })
  it('perangkat lambat memakai lebih sedikit pagi, tetapi tantangan tetap dinilai dari semuanya', async () => {
    let kini = 0
    const jam = vi.spyOn(performance, 'now').mockImplementation(() => kini)
    const lepas = sambungkanMesin(() => klien(async (k, v) => { kini += 5000; return { ...hasilTiruan(k.loket), jumlahVariasi: v! } }))
    const s = gunakanKeadaan.getState
    bukaSimulator()
    await vi.waitFor(() => expect(s().hasil?.jumlahVariasi).toBe(16))
    mulaiDari({ ...KENDALI_AWAL, loket: 7 }, 'biasa')
    await vi.waitFor(() => expect(s().hasil).toMatchObject({ jumlahVariasi: 40, terlambat: 7 }))
    lepas()
    jam.mockRestore()
  })
  it('menghitung kedua sisi, membuang yang usang, dan menahan hasil lama saat gagal', async () => {
    let rusak = false
    const lepas = sambungkanMesin(() => klien(async (k) => { if (rusak) throw new Error('rusak'); return hasilTiruan(k.loket) }))
    const s = gunakanKeadaan.getState
    bukaSimulator()
    ubahKendali({ loket: 7 })
    ubahKendali({ loket: 8 })
    await vi.waitFor(() => expect(s().hasil?.terlambat).toBe(8))
    expect(s().hasilAwal?.terlambat).toBe(6)
    rusak = true
    ubahKendali({ loket: 5 })
    await vi.waitFor(() => expect(s().statusHasil).toBe('gagal'))
    expect(s().hasil?.terlambat).toBe(8)
    rusak = false
    hitungUlang()
    await vi.waitFor(() => expect(s().hasil?.terlambat).toBe(5))
    lepas()
  })
})

describe('tantangan', () => {
  const t = TANTANGAN[0]!
  const s = gunakanKeadaan.getState
  it('hanya yang sedang dikerjakan yang dicatat, dan tetap diingat setelah mulai yang lain', async () => {
    const lepas = sambungkanMesin(() => ({ hasil: async (k) => hasilTiruan(k.baki === 3 ? 3 : 28), rekaman: () => new Promise(() => undefined), tutup: () => undefined }))
    bukaSimulator()
    ubahKendali({ baki: 3 })
    await vi.waitFor(() => expect(s().hasil?.terlambat).toBe(3))
    expect(s().selesai).toEqual([])
    mulaiDari(KENDALI_AWAL, 'biasa')
    ubahKendali({ baki: 3 })
    await vi.waitFor(() => expect(s().selesai).toEqual(['biasa']))
    mulaiDari({ ...KENDALI_AWAL, penumpangPersen: 130 }, 'mudik')
    expect(s().selesai).toEqual(['biasa'])
    lepas()
  })
  it('menunjuk satu pos yang perlu dibuka lebih dulu', () => {
    const h = hasilTiruan(28)
    expect(posTantangan(t, { ...KENDALI_AWAL, penumpangPersen: 120 }, h)).toBe('datang')
    expect(posTantangan(t, { ...KENDALI_AWAL, loket: 8 }, h)).toBe('jadwal')
    expect(posTantangan(t, KENDALI_AWAL, h)).toBe('jadwal')
    expect(posTantangan(t, KENDALI_AWAL, { ...h, tungguCheckin: 3, tungguKeamanan: 12, pos: { ...h.pos, sebabTerlambat: { checkin: 2, keamanan: 20 } } })).toBe('keamanan')
  })
})

describe('satu pagi contoh', () => {
  it('jumlah terlambatnya disebut hanya bila berbeda lebih dari sepersepuluh', () => {
    expect(tulisPagiContoh(32, 28.3)).toBe('Satu pagi contoh: 32 terlambat, rata-ratanya 28.')
    for (const [a, b] of [[30, 28.3], [4, 3.6], [0, 0], [9, null]] as const) expect(tulisPagiContoh(a, b)).toBe('Satu pagi contoh.')
  })
})

describe('denah 2D dari rekaman mesin asli', () => {
  const r = buatRekaman(KENDALI_AWAL, 16)
  it('jumlah orang di antrean sama dengan hitungan langsung', () => {
    for (const t of [3600, 5400, 7200, 14400]) {
      const isi = isiDenah(r, t)
      let n = 0
      for (let i = 0; i < r.jumlah; i++) if ((r.waktu['antre-checkin'][i]! <= t && t < r.waktu.checkin[i]!) || (r.waktu['antre-keamanan'][i]! <= t && t < r.waktu.baki[i]!)) n++
      expect(isi.l2.filter((p) => p.w >= 0).length + (isi.antreCheckin?.lebih ?? 0) + (isi.antreKeamanan?.lebih ?? 0)).toBe(n)
      for (const p of [...isi.l2, ...isi.koper]) expect(Math.abs(p.x) <= 36 && Math.abs(p.z) <= 14, `${t} ${p.x} ${p.z}`).toBe(true)
    }
  })
  it('yang tertinggal di akhir sama dengan rekaman, dan semuanya digambar di zonanya', () => {
    const isi = isiDenah(r, 1e9)
    const di = (id: string, t: { x: number; z: number }[]) => { const b = denah.benda(id); return t.filter((p) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1).length }
    expect(isi.terlambat).toBe(r.terlambat.reduce((a, b) => a + b, 0))
    expect(di('zona-terlambat', isi.l2)).toBe(isi.terlambat)
    expect(isi.koperTertinggal).toBe(koperTertinggal(r).length)
    expect(di('zona-koper-tertinggal', isi.koper)).toBe(isi.koperTertinggal)
  })
  it('grafik antrean sepanjang pagi sama dengan hitungan langsung', () => {
    const s = seriAntrean(r)
    for (const m of [60, 90, 120, 240]) {
      const n = (a: 'antre-checkin' | 'antre-keamanan', b: 'checkin' | 'baki') => Array.from({ length: r.jumlah }, (_, i) => i).filter((i) => r.waktu[a][i]! >= 0 && r.waktu[a][i]! <= m * 60 && m * 60 < r.waktu[b][i]!).length
      expect([s.checkin[m], s.keamanan[m]]).toEqual([n('antre-checkin', 'checkin'), n('antre-keamanan', 'baki')])
    }
  })
  it('koral hanya mulai 20 menit', () => expect([0, 600, 1199, 1200].map(kelompokWarna)).toEqual([0, 2, 3, 4]))
})

describe('tampilan', () => {
  const html = renderToStaticMarkup
  it('layar pertama memuat catatan tepat setelah angka', () => {
    const h = html(<KartuPembuka />)
    expect(h.indexOf(naskah.pembuka.catatan)).toBeGreaterThan(h.indexOf(naskah.pembuka.satuan))
    expect(h).toContain('Mulai tur')
  })
  it('tebakan yang berbeda dibalas tanpa kata salah', () => {
    const n = naskah.pos.checkin
    const h = html(<IsiTur pos="checkin" n={n} tebakan={0} />)
    expect(h).toContain('Tebakanmu: Satu antrean panjang. Hasil simulasi: Hampir sama.')
    expect(h).not.toMatch(/\bsalah\b/i)
    expect(html(<IsiTur pos="checkin" n={n} tebakan={2} />)).toContain('Tebakanmu tepat.')
    expect(html(<KartuTur pos="checkin" />)).not.toContain(n.pelajaran.judul)
    tebak('lewati')
  })
  it('kartu tur berurutan: masalah, coba, ubah sendiri, pelajaran, grafik, penjelasan', () => {
    for (const pos of URUTAN) {
      const { masalah, coba, pelajaran } = naskah.pos[pos]
      const h = html(<IsiTur pos={pos} n={naskah.pos[pos]} tebakan={null} />)
      const letak = [masalah.slice(0, 20), coba.ajakan, 'Ubah sendiri', coba.sakelar[0]!.id && coba.angka[0]!.label, pelajaran.judul, pelajaran.konsep, pelajaran.contoh, 'Grafiknya', 'Penjelasan lengkap'].map((t) => h.indexOf(t))
      expect(letak.every((l, i) => l >= 0 && (!i || l > letak[i - 1]!)), `${pos} ${letak}`).toBe(true)
      expect(h).toContain(`href="#simulator/${pos}?`)
    }
  })
  const banding = (h: Hasil | null, k = KENDALI_AWAL) => ({ awal: h && hasilTiruan(28), kini: h, usang: false, berubah: k !== KENDALI_AWAL, gagal: false })
  it('ikhtisar: enam pos ke simulator, satu paling tersendat, angka sebelum dan sesudah', () => {
    const h = html(<IsiIkhtisar k={penuh} b={banding(hasilTiruan(4), penuh)} />)
    expect(URUTAN.map((p) => h.indexOf(`href="#simulator/${p}"`))).not.toContain(-1)
    expect(h.match(/Paling tersendat/g)).toHaveLength(1)
    expect(h).toMatch(/Awalnya <\/span><s>28<\/s>.*menjadi <\/span><b>4<\/b>/)
    expect(h).toContain('Lancar')
    expect(html(<IsiIkhtisar k={KENDALI_AWAL} b={banding(null)} />)).not.toMatch(/NaN|undefined/)
    expect(html(<IsiIkhtisar k={penuh} b={{ ...banding(hasilTiruan(4), penuh), gagal: true }} />)).toContain('Hasil terakhir masih ditampilkan')
  })
  it('pos simulator: susunannya sama, dan angkanya berubah mengikuti rancangan', () => {
    const awal = hitungHasil(KENDALI_AWAL, 4), baru = hitungHasil(KENDALI_PERBAIKAN, 4)
    for (const pos of URUTAN) {
      const lama = html(<IsiPos pos={pos} k={KENDALI_AWAL} b={{ awal, kini: awal, usang: false, berubah: false, gagal: false }} />)
      const h = html(<IsiPos pos={pos} k={KENDALI_PERBAIKAN} b={{ awal, kini: baru, usang: false, berubah: true, gagal: false }} />)
      const letak = ['aria-current="step"', '<h1', 'Hasil di pos ini', 'Kenapa begini', 'class="tuas"', `href="#${pos}"`, 'Terlambat'].map((t) => h.indexOf(t))
      expect(letak.every((l, i) => l >= 0 && (!i || l > letak[i - 1]!)), `${pos} ${letak}`).toBe(true)
      expect(h, pos).toContain('Awalnya')
      expect(h, pos).not.toMatch(/NaN|undefined/)
      expect(lama, pos).not.toContain('Awalnya')
      // Satu-satunya jalan ke tur adalah tautan konsep
      expect([...h.matchAll(/href="(#[^"]*)"/g)].map((m) => m[1]!).filter((a) => !a.startsWith('#simulator'))).toEqual([`#${pos}`])
    }
  })
  it('susun sendiri: enam slider beserta kebutuhannya dan hitungan jam petugas', () => {
    const k: Kendali = { ...KENDALI_AWAL, jadwal: 'sendiri', loketJam: [6, 8, 8, 8, 8, 2] }
    const h = html(<IsiPos pos="jadwal" k={k} b={banding(hasilTiruan(4), k)} />)
    expect(h.match(/role="slider"/g)).toHaveLength(6)
    expect(h).toContain('aria-valuetext="8 loket, butuh 1"')
    expect(h).toMatch(/<b>40<\/b> dari 36 jam petugas<span>4 lebih banyak/)
  })
  it('biaya alat keamanan disebut di posnya, lembur disebut di jadwal', () => {
    const k: Kendali = { ...KENDALI_AWAL, jalur: 3 }
    expect(html(<IsiPos pos="keamanan" k={k} b={banding(hasilTiruan(4), k)} />)).toContain(catatanBiaya(k))
    expect(html(<IsiPos pos="jadwal" k={KENDALI_AWAL} b={banding({ ...hasilTiruan(4), jamLembur: 1.5 })} />)).toContain('+ 1,5 lembur')
  })
  it('ruang tunggu: tiap ubahan bisa dikembalikan', () => {
    const h = html(<IsiPos pos="gate" k={penuh} b={banding(hasilTiruan(4), penuh)} />)
    expect(h.match(/>Kembalikan</g)).toHaveLength(8)
  })
  it('metodologi dan istilah utuh', () => {
    const h = html(<Metodologi />)
    expect(h).not.toMatch(/NaN|\{\{|undefined/)
    // Bagian pembuat hanya ada setelah identitas.ts diisi pemilik
    expect(h.includes('Tentang pembuat')).toBe(adaPembuat)
    expect(h).toContain('Seberapa peka hasilnya')
    expect(html(<DaftarIstilah awal="zzz" />)).toContain('Tidak ada istilah itu.')
  })
})
