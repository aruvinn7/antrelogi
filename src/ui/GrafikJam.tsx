import { useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { akhirJam, aturSisi, geserJam, gunakanKeadaan, namaKondisi, seret } from '../keadaan'
import { jam, orang } from '../konten/format'
import { MOMEN } from '../konten/momen'
import { kendaliAwal } from '../konten/simulator'
import { seriAntrean, type SeriAntrean } from './antrean'
import { garisJalan, gunakanLebar } from './grafik/alat'

const TINGGI = 40
/** Ruang di kedua ujung supaya bulatan penunjuk tidak terpotong. */
const TEPI = 9
const LANGKAH = 300
const WARNA = { checkin: 'var(--color-laut)', keamanan: 'var(--color-jingga)' } as const
const pada = (s: SeriAntrean | null, t: number) => ({ checkin: s?.checkin[Math.floor(t / 60)] ?? 0, keamanan: s?.keamanan[Math.floor(t / 60)] ?? 0 })
const kunci = (warna: string) => ({ '--w': warna }) as CSSProperties

const SISI = [{ id: 'awal', label: 'Kondisi awal' }, { id: 'rancangan', label: 'Rancanganmu' }] as const
/** Kondisi yang sedang diputar terminal. Di simulator sekaligus sakelar pembandingnya. */
function Memutar() {
  const nama = gunakanKeadaan(namaKondisi)
  const sisi = gunakanKeadaan((s) => s.sisi)
  const bisaGanti = gunakanKeadaan((s) => s.terminal === 'simulator' && !kendaliAwal(s.kendali))
  const menunggu = gunakanKeadaan((s) => s.statusRekaman === 'menghitung')
  return (
    <div className="memutar" data-menunggu={menunggu ? '' : undefined}>
      <span>Memutar:</span>
      {bisaGanti ? (
        <span role="group" aria-label="Kondisi yang diputar di terminal">
          {SISI.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === sisi} onClick={() => aturSisi(s.id)}>
              {s.label}
            </button>
          ))}
        </span>
      ) : (
        <strong>{nama}</strong>
      )}
    </div>
  )
}

/** Jumlah orang mengantre sepanjang pagi, sekaligus penggeser jam. Angkanya dari rekaman yang sedang diputar. */
export function GrafikJam() {
  const rekaman = gunakanKeadaan((s) => s.rekaman)
  const rekamanAwal = gunakanKeadaan((s) => s.rekamanAwal)
  const menitKe = gunakanKeadaan((s) => Math.floor(s.jam / 60))
  const [ref, lebar] = gunakanLebar()
  const [sorot, setSorot] = useState<number | null>(null)
  const isi = useMemo(() => (rekaman ? seriAntrean(rekaman) : null), [rekaman])
  const isiAwal = useMemo(() => (rekamanAwal && rekamanAwal !== rekaman ? seriAntrean(rekamanAwal) : null), [rekaman, rekamanAwal])
  const ujung = akhirJam(rekaman)
  const kini = Math.min(ujung, menitKe * 60)
  const n = pada(isi, kini)
  const x = (t: number) => TEPI + (Math.min(t, ujung) / ujung) * (lebar - 2 * TEPI)

  const waktuDi = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(ujung, ((e.clientX - r.left - TEPI) / (r.width - 2 * TEPI)) * ujung))
  }
  const lepas = () => {
    seret.aktif = false
  }
  const tekan = (e: PointerEvent<HTMLDivElement>) => {
    if (!isi || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    seret.aktif = true
    setSorot(null)
    geserJam(waktuDi(e))
  }
  const gerak = (e: PointerEvent<HTMLDivElement>) => {
    if (!isi) return
    if (seret.aktif) geserJam(waktuDi(e))
    else if (e.pointerType === 'mouse') setSorot(waktuDi(e))
  }
  const tombol = (e: KeyboardEvent) => {
    // Langkah 5 menit selalu jatuh di kelipatan 5
    const maju = (k: number) => ((k > 0 ? Math.floor : Math.ceil)(kini / LANGKAH) + k) * LANGKAH
    const tujuan = { ArrowRight: maju(1), ArrowUp: maju(1), ArrowLeft: maju(-1), ArrowDown: maju(-1), PageUp: maju(6), PageDown: maju(-6), Home: 0, End: ujung }[e.key]
    if (tujuan === undefined || !isi || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    geserJam(Math.max(0, Math.min(ujung, tujuan)))
  }

  const dasar = TINGGI - 7
  const jejak = useMemo(() => {
    if (!lebar || !isi) return null
    const puncak = Math.max(20, isi.puncak, isiAwal?.puncak ?? 0)
    const garis = (v: Uint16Array) => {
      const p: [number, number][] = []
      for (let m = 0; m * 60 <= ujung; m += 2) p.push([TEPI + ((m * 60) / ujung) * (lebar - 2 * TEPI), dasar - ((v[m] ?? 0) / puncak) * (dasar - 2)])
      return garisJalan(p)
    }
    const checkin = garis(isi.checkin)
    return (
      <>
        <path d={`${checkin}V${dasar}H${TEPI}Z`} className="jejak-luas" />
        {isiAwal ? (
          <g className="jejak-awal">
            <path d={garis(isiAwal.checkin)} stroke={WARNA.checkin} />
            <path d={garis(isiAwal.keamanan)} stroke={WARNA.keamanan} />
          </g>
        ) : null}
        <g className="jejak-garis">
          <path d={checkin} stroke={WARNA.checkin} />
          <path d={garis(isi.keamanan)} stroke={WARNA.keamanan} />
        </g>
      </>
    )
  }, [lebar, isi, isiAwal, ujung, dasar])

  const s = sorot === null ? null : pada(isi, sorot)
  return (
    <div className="jejak">
      <Memutar />
      <dl className="jejak-keterangan">
        <div style={kunci(WARNA.checkin)}>
          <dt><span className="hanya-lebar">Antre </span>check-in</dt>
          <dd>{isi ? orang(n.checkin) : '–'}</dd>
        </div>
        <div style={kunci(WARNA.keamanan)}>
          <dt><span className="hanya-lebar">Antre </span>keamanan</dt>
          <dd>{isi ? orang(n.keamanan) : '–'}</dd>
        </div>
        {isiAwal ? (
          <div className="jejak-tipis">
            <dt><span className="hanya-lebar">Garis </span>tipis: awal</dt>
          </div>
        ) : null}
      </dl>
      <div className="jejak-gambar" ref={ref}>
        <div
          className="jejak-bidang"
          role="slider"
          tabIndex={isi ? 0 : -1}
          aria-disabled={!isi}
          aria-label="Jam di terminal"
          aria-valuemin={0}
          aria-valuemax={ujung / 60}
          aria-valuenow={kini / 60}
          aria-valuetext={!isi ? `Pukul ${jam(kini)}` : `Pukul ${jam(kini)}. Mengantre: ${orang(n.checkin)} orang di check-in, ${orang(n.keamanan)} di keamanan`}
          onPointerDown={tekan}
          onPointerMove={gerak}
          onPointerUp={lepas}
          onLostPointerCapture={lepas}
          onPointerLeave={() => setSorot(null)}
          onKeyDown={tombol}
        >
          {lebar ? (
            <svg width={lebar} height={TINGGI} aria-hidden="true">
              <line x1={x(0)} x2={x(ujung)} y1={dasar} y2={dasar} className="jejak-dasar" />
              {jejak}
              {MOMEN.map((m) => (
                <circle key={m.t} cx={x(m.t)} cy={dasar} r={3} className="jejak-tanda" />
              ))}
              {sorot !== null ? <line x1={x(sorot)} x2={x(sorot)} y1={0} y2={dasar} className="jejak-sorot" /> : null}
              <line x1={x(kini)} x2={x(kini)} y1={0} y2={dasar} className="jejak-kini" />
              <circle cx={x(kini)} cy={dasar} r={6} className="jejak-pegang" />
            </svg>
          ) : null}
        </div>
        {s && sorot !== null ? (
          <div className="jejak-kiat" aria-hidden="true" style={{ left: Math.max(90, Math.min(lebar - 90, x(sorot))) }}>
            <strong>{jam(sorot)}</strong> {orang(s.checkin)} di check-in, {orang(s.keamanan)} di keamanan
          </div>
        ) : null}
        <div className="momen" role="group" aria-label="Pilih waktu">
          {MOMEN.map((m) => (
            <button key={m.t} type="button" disabled={!rekaman} aria-pressed={Math.abs(kini - m.t) < 120} aria-label={`${jam(m.t)} ${m.nama}`} title={m.nama} style={{ left: `calc(${TEPI}px + (100% - ${2 * TEPI}px) * ${m.t / ujung})` }} onClick={() => geserJam(m.t)}>
              {jam(m.t)} <span>{m.nama}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
