/** Satu pos simulator: angka, sebabnya, tuas, lalu grafiknya, supaya tiga yang pertama terlihat tanpa menggulir. Susunannya sama di semua pos. */
import type { ReactNode } from 'react'
import { gunakanKeadaan, naskah, ubahKendali } from '../../keadaan'
import { POS_ID, URUTAN, type PosTur } from '../../konten/naskah'
import { catatanBiaya, KENAPA, STATUS, UKURAN } from '../../konten/papan'
import { BATAS, daftarUbahan, loketTiapJam, NAMA_ANTREAN, NAMA_JADWAL, teksDatang, teksSimulator } from '../../konten/simulator'
import type { Kendali } from '../../mesin/tipe'
import { gunakanFokusJudul, Lembar } from '../Lembar'
import { alamatPos } from '../tautan'
import { Kemajuan, Panah, Segmen, Teks } from '../Teks'
import { AwalKini, Gagal, Geser, gunakanBanding, gunakanTunda, Hitungan, TandaStatus, type Banding } from './bagian'
import { EditorLoket } from './EditorLoket'
import { GrafikAman, GrafikAntre, GrafikDatang, GrafikGate, GrafikKoper } from './grafikPos'
import { BarisTantangan, TombolUrungkan } from './Ikhtisar'

const ANTREAN = (['banyak', 'satu'] as const).map((id) => ({ id, label: NAMA_ANTREAN[id] }))
const JADWAL = (['rata', 'gelombang', 'sendiri'] as const).map((id) => ({ id, label: NAMA_JADWAL[id] }))
const XRAY = [{ id: '1', label: '1 mesin' }, { id: '2', label: '2 mesin' }] as const
const BAN = [{ id: '1', label: 'Laju biasa' }, { id: '2', label: 'Dua kali lebih cepat' }] as const

export function PosSimulator({ pos }: { pos: PosTur }) {
  const k = gunakanKeadaan((s) => s.kendali)
  const b = gunakanBanding()
  return <IsiPos pos={pos} k={k} b={b} />
}

export function IsiPos({ pos, k, b }: { pos: PosTur; k: Kendali; b: Banding }) {
  const ref = gunakanFokusJudul(`simulator-${pos}`)
  const { awal, kini } = b
  const redup = gunakanTunda(b.usang && !b.gagal)
  const data = awal && kini ? { awal, kini, berubah: b.berubah } : null
  return (
    <Lembar kelas={`simulator pos-${pos}`} kaki={<KakiPos pos={pos} b={b} />}>
      <Kemajuan pos={pos} alamat={alamatPos} label="Pos simulator" ikhtisar />
      <div className="kepala-pos">
        <h1 className="judul" ref={ref} tabIndex={-1}>{naskah.pos[pos].nama}</h1>
        {kini ? <TandaStatus status={STATUS[pos](kini)} /> : null}
      </div>
      {b.gagal ? <Gagal adaHasil={!!awal} /> : null}
      <section className="ukuran" aria-label="Hasil di pos ini" data-redup={redup ? '' : undefined} aria-busy={b.usang}>
        <dl>
          {UKURAN[pos].map((u) => (
            <div key={u.nama}>
              <dt>{u.nama}</dt>
              <dd>{data ? <AwalKini awal={u.ambil(data.awal)} kini={u.ambil(data.kini)} satuan={u.satuan} berubah={b.berubah} /> : <Tunggu />}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="kenapa" aria-live="polite">
        <h2>Kenapa begini</h2>
        <p><Teks>{kini && !redup ? KENAPA[pos](kini, k) : teksSimulator.menghitung}</Teks></p>
      </section>
      <section className="tuas" aria-label={pos === 'gate' ? 'Yang sudah kamu ubah' : 'Pengaturan'}>
        <Tuas pos={pos} k={k} b={b} />
      </section>
      {pos === 'jadwal' ? null : (
        <div className="wadah-grafik" data-redup={redup ? '' : undefined}>
          {data ? pos === 'datang' ? <GrafikDatang h={data.kini} /> : pos === 'checkin' ? <GrafikAntre {...data} /> : pos === 'keamanan' ? <GrafikAman h={data.kini} /> : pos === 'koper' ? <GrafikKoper {...data} /> : <GrafikGate {...data} /> : null}
        </div>
      )}
      <a className="tautan" href={`#${pos}`}>Pelajari konsepnya di tur</a>
    </Lembar>
  )
}

function Tuas({ pos, k, b }: { pos: PosTur; k: Kendali; b: Banding }): ReactNode {
  const biaya = catatanBiaya(k)
  switch (pos) {
    case 'datang':
      return (
        <>
          <Geser nama="Jumlah penumpang" bidang="penumpangPersen" nilai={k.penumpangPersen} teks={`${k.penumpangPersen}%`} />
          <Geser nama="Waktu datang" bidang="datangAwal" nilai={k.datangAwal ?? 0} teks={teksDatang(k.datangAwal ?? 0)} />
        </>
      )
    case 'checkin':
      return (
        <>
          <Segmen label="Bentuk antrean" tampilkanLabel nilai={k.antrean} ubah={(antrean) => ubahKendali({ antrean })} pilihan={ANTREAN} />
          {k.jadwal === 'sendiri' ? (
            <p className="kecil">Loketnya mengikuti susunanmu di <a href={alamatPos('jadwal')}>jadwal petugas</a>.</p>
          ) : (
            <>
              <Hitungan nama={k.jadwal === 'rata' ? 'Loket buka' : 'Loket buka, rata-rata'} bidang="loket" nilai={k.loket} />
              {k.loket === BATAS.loket.maks ? <p className="kecil">{teksSimulator.loketPenuh}</p> : null}
            </>
          )}
        </>
      )
    case 'jadwal':
      return (
        <>
          <Segmen label="Jadwal petugas" nilai={k.jadwal} pilihan={JADWAL} ubah={(jadwal) => ubahKendali(jadwal === 'sendiri' ? { jadwal, loketJam: loketTiapJam(k) } : { jadwal })} />
          <EditorLoket k={k} h={b.kini} />
        </>
      )
    case 'keamanan':
      return (
        <>
          <Hitungan nama="Jalur buka" bidang="jalur" nilai={k.jalur} />
          <Hitungan nama="Tempat baki per jalur" bidang="baki" nilai={k.baki} />
          <Segmen label="X-ray per jalur" tampilkanLabel nilai={k.xray === 2 ? '2' : '1'} ubah={(n) => ubahKendali({ xray: n === '2' ? 2 : 1 })} pilihan={XRAY} />
          {biaya ? <p className="kecil">{biaya}</p> : null}
        </>
      )
    case 'koper':
      return <Segmen label="Ban koper" tampilkanLabel nilai={k.ban === 2 ? '2' : '1'} ubah={(n) => ubahKendali({ ban: n === '2' ? 2 : 1 })} pilihan={BAN} />
    case 'gate':
      return <Ubahan k={k} />
  }
}

function Ubahan({ k }: { k: Kendali }) {
  const isi = daftarUbahan(k)
  return (
    <>
      <h2>Yang kamu ubah</h2>
      {isi.length ? (
        <ul className="ubahan">
          {isi.map((u) => (
            <li key={u.id}>
              <span>
                <a href={alamatPos(u.pos)}>{u.nama}</a>
                <small>{u.kini}, awalnya {u.awal}</small>
              </span>
              <button type="button" className="tombol" aria-label={`Kembalikan ${u.nama.toLowerCase()} ke ${u.awal}`} onClick={() => ubahKendali(u.balik)}>Kembalikan</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="kecil">Belum ada. Ubah satu tuas di pos lain, lalu lihat akibatnya di sini.</p>
      )}
    </>
  )
}

const Tunggu = () => (
  <>
    <span aria-hidden="true">–</span>
    <span className="sr">belum ada data</span>
  </>
)

/** Yang terlambat selalu terlihat, dari pos mana pun tuasnya diubah. */
function KakiPos({ pos, b }: { pos: PosTur; b: Banding }) {
  const i = URUTAN.indexOf(pos)
  const lalu = POS_ID[i]!
  const lanjut = URUTAN[i + 1]
  const ke = (p: typeof lalu | undefined) => (!p || p === 'ringkasan' ? 'Ke ikhtisar' : `Ke ${naskah.pos[p].nama}`)
  return (
    <>
      <BarisTantangan />
      <div className="navigasi-pos">
        <a className="tombol ikon" href={alamatPos(lalu)} aria-label={ke(lalu)}>
          <Panah d="M16 10H4m5-5l-5 5 5 5" />
        </a>
        <p className="kaki-terlambat" data-redup={b.usang ? '' : undefined}>
          <span><Teks>[[Terlambat|terlambat]]</Teks></span>
          {b.awal && b.kini ? <AwalKini awal={b.awal.terlambat} kini={b.kini.terlambat} satuan="orang" berubah={b.berubah} /> : <Tunggu />}
        </p>
        <TombolUrungkan ikon />
        <a className="tombol ikon" href={alamatPos(lanjut ?? 'ringkasan')} aria-label={ke(lanjut)}>
          <Panah d="M4 10h12m-5-5l5 5-5 5" />
        </a>
      </div>
    </>
  )
}
