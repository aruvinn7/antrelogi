import { useEffect, useId, useRef, useState } from 'react'
import { aturSisi, gunakanKeadaan, ubahKendali, urungkan } from '../keadaan'
import { angka, angkaMenit, orang } from '../konten/format'
import { BARIS_HASIL, BATAS, kesimpulan, PRESET, presetCocok, samaKendali, teksSimulator } from '../konten/simulator'
import { KENDALI_AWAL, type Hasil, type Kendali } from '../mesin/tipe'
import { GrafikAntre } from './GrafikAntre'
import { gunakanFokusJudul, Lembar } from './Lembar'
import { hitungUlang } from './pengendaliMesin'
import { bagikan } from './tautan'
import { Segmen } from './Teks'

const nilaiTampil = (jenis: 'menit' | 'orang', n: number) => (jenis === 'orang' ? orang(n) : n < 1 ? '< 1' : angkaMenit(n))

export function PanelSimulator() {
  const kendali = gunakanKeadaan((s) => s.kendali)
  const adaRiwayat = gunakanKeadaan((s) => s.riwayat.length > 0)
  const ref = gunakanFokusJudul('simulator')
  const preset = presetCocok(kendali)
  const awal = samaKendali(kendali, KENDALI_AWAL)
  return (
    <Lembar kelas="simulator">
      {(perkecil) => (
        <>
          <h1 className="judul kecilan" ref={ref} tabIndex={-1}>
            {teksSimulator.judul}
          </h1>
          <label className="preset">
            <span>Keadaan</span>
            <select value={preset?.id ?? ''} onChange={(e) => ubahKendali(PRESET.find((p) => p.id === e.target.value)!.kendali)}>
              {preset ? null : (
                <option value="" disabled>
                  Rancanganmu
                </option>
              )}
              {PRESET.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </label>
          <HasilSimulator kendali={kendali} berubah={!awal} />
          <Kontrol k={kendali} />
          <div className="aksi">
            <button type="button" className="tombol" disabled={!adaRiwayat} onClick={urungkan}>
              Urungkan
            </button>
            <button type="button" className="tombol" disabled={awal} onClick={() => ubahKendali(KENDALI_AWAL)}>
              Kembali ke awal
            </button>
            <button type="button" className="tombol" onClick={() => void bagikan()}>
              Bagikan
            </button>
            <button type="button" className="tombol utama hanya-sempit" onClick={perkecil}>
              Lihat terminalnya
            </button>
          </div>
        </>
      )}
    </Lembar>
  )
}

const ANTREAN = [{ id: 'banyak', label: 'Banyak antrean' }, { id: 'satu', label: 'Satu antrean' }] as const
const JADWAL = [{ id: 'rata', label: 'Rata' }, { id: 'gelombang', label: 'Mengikuti gelombang' }] as const

function Kontrol({ k }: { k: Kendali }) {
  const id = useId()
  const b = BATAS.penumpangPersen
  const penuh = k.loket === BATAS.loket.maks
  return (
    <div className="kontrol">
      <div className="kontrol-baris menurun">
        <label htmlFor={id}>Jumlah penumpang</label>
        <span className="geser">
          <input id={id} type="range" min={b.min} max={b.maks} step={b.langkah} value={k.penumpangPersen} aria-valuetext={`${k.penumpangPersen}%`} onChange={(e) => ubahKendali({ penumpangPersen: e.target.valueAsNumber })} />
          <output htmlFor={id}>{k.penumpangPersen}%</output>
        </span>
      </div>
      <Segmen label="Bentuk antrean" tampilkanLabel nilai={k.antrean} ubah={(antrean) => ubahKendali({ antrean })} pilihan={ANTREAN} />
      <Hitungan nama="Loket buka, rata-rata" bidang="loket" nilai={k.loket} />
      <Segmen label="Jadwal petugas" tampilkanLabel mati={penuh} nilai={k.jadwal} ubah={(jadwal) => ubahKendali({ jadwal })} pilihan={JADWAL} />
      {penuh ? <p className="kecil">{teksSimulator.loketPenuh}</p> : null}
      <Hitungan nama="Jalur keamanan buka" bidang="jalur" nilai={k.jalur} />
      <Hitungan nama="Tempat baki per jalur" bidang="baki" nilai={k.baki} />
      {k.baki > KENDALI_AWAL.baki ? <p className="kecil">{teksSimulator.bakiTambahan}</p> : null}
    </div>
  )
}

function Hitungan({ nama, bidang, nilai }: { nama: string; bidang: 'loket' | 'jalur' | 'baki'; nilai: number }) {
  const { min, maks } = BATAS[bidang]
  return (
    <div className="kontrol-baris" role="group" aria-label={nama}>
      <span>{nama}</span>
      <span className="hitungan">
        <button type="button" className="tombol ikon" aria-label={`Kurangi ${nama.toLowerCase()}`} disabled={nilai <= min} onClick={() => ubahKendali({ [bidang]: nilai - 1 })}>
          −
        </button>
        <output>{nilai}</output>
        <button type="button" className="tombol ikon" aria-label={`Tambah ${nama.toLowerCase()}`} disabled={nilai >= maks} onClick={() => ubahKendali({ [bidang]: nilai + 1 })}>
          +
        </button>
      </span>
    </div>
  )
}

/** Benar setelah `aktif` bertahan 0,3 detik, supaya hitungan cepat tidak berkedip. */
function gunakanTunda(aktif: boolean) {
  const [lewat, setLewat] = useState(false)
  useEffect(() => {
    if (!aktif) return
    const t = setTimeout(() => setLewat(true), 300)
    return () => {
      clearTimeout(t)
      setLewat(false)
    }
  }, [aktif])
  return lewat
}

function HasilSimulator({ kendali, berubah }: { kendali: Kendali; berubah: boolean }) {
  const awal = gunakanKeadaan((s) => s.hasilAwal)
  const hasil = gunakanKeadaan((s) => s.hasil)
  const untuk = gunakanKeadaan((s) => s.hasilUntuk)
  const status = gunakanKeadaan((s) => s.statusHasil)
  const sisi = gunakanKeadaan((s) => s.sisi)
  const segar = status === 'siap' && !!untuk && samaKendali(untuk, kendali)
  const lama = gunakanTunda(!segar && status !== 'gagal')
  // Hasil lama tetap tampil redup; "–" bila memang belum ada perubahan
  const baru = berubah && untuk && !samaKendali(untuk, KENDALI_AWAL) ? hasil : null
  return <TabelHasil awal={awal} baru={baru} usang={!segar} menghitung={lama} gagal={status === 'gagal'} berubah={berubah} sisi={sisi} />
}

export function TabelHasil({ awal, baru, usang, menghitung, gagal, berubah, sisi }: { awal: Hasil | null; baru: Hasil | null; usang: boolean; menghitung: boolean; gagal: boolean; berubah: boolean; sisi: 'awal' | 'rancangan' }) {
  const kalimat = !berubah ? teksSimulator.belumBerubah : awal && baru && !usang ? kesimpulan(awal, baru) : null
  const [terakhir, setTerakhir] = useState(kalimat)
  if (kalimat && kalimat !== terakhir) setTerakhir(kalimat)
  return (
    <section className="hasil" aria-label="Hasil">
      <div aria-live="polite" className="kesimpulan">
        {gagal ? <p className="galat">{awal ? teksSimulator.gagalLama : teksSimulator.gagal}</p> : <p>{menghitung ? teksSimulator.menghitung : (kalimat ?? terakhir ?? teksSimulator.menghitung)}</p>}
      </div>
      {gagal ? (
        <div className="aksi">
          <button type="button" className="tombol utama" onClick={hitungUlang}>
            Coba lagi
          </button>
          <button type="button" className="tombol" onClick={() => ubahKendali(KENDALI_AWAL)}>
            Kembali ke awal
          </button>
        </div>
      ) : null}
      <table data-redup={usang && awal ? '' : undefined}>
        <thead>
          <tr>
            <td />
            <th scope="col">Awal</th>
            <th scope="col">Rancanganmu</th>
          </tr>
        </thead>
        <tbody>
          {BARIS_HASIL.map((b) => (
            <tr key={b.id}>
              <th scope="row">
                {b.nama} <span className="satuan">({b.jenis})</span>
                {awal && baru ? <span className="selisih">{b.selisih(awal, baru)}</span> : null}
              </th>
              <td>{awal ? nilaiTampil(b.jenis, b.ambil(awal)) : <Kosong />}</td>
              <td className="baru">{baru ? nilaiTampil(b.jenis, b.ambil(baru)) : <Kosong />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {berubah ? <Segmen label="Kondisi yang diputar di terminal" nilai={sisi} ubah={aturSisi} pilihan={SISI} /> : null}
      {awal ? <Rincian awal={awal} baru={baru} /> : null}
    </section>
  )
}
const SISI = [{ id: 'awal', label: 'Putar awal' }, { id: 'rancangan', label: 'Putar rancanganmu' }] as const

function Rincian({ awal, baru }: { awal: Hasil; baru: Hasil | null }) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [buka, setBuka] = useState(false)
  return (
    <details ref={ref} onToggle={() => setBuka(!!ref.current?.open)}>
      <summary>Rincian</summary>
      {buka ? <GrafikAntre awal={awal} baru={baru} /> : null}
      <p className="kecil">Rata-rata {angka(awal.jumlahVariasi)} pagi, dengan penumpang yang sama di kedua kondisi.</p>
      <a className="tautan" href="#metodologi/rumus">
        Kenapa? Lihat rumusnya
      </a>
    </details>
  )
}

const Kosong = () => (
  <>
    <span aria-hidden="true">–</span>
    <span className="sr">belum ada data</span>
  </>
)
