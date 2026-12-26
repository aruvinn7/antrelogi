import { keParameter } from './data'
import { lewatTutup, terlambat } from './nilai'
import { bagiPetak, JEDA_SIBUK, jalankan, type Perjalanan } from './simulasi'
import { SEED_CONTOH, URUTAN_BUKA } from './tetapan'
import type { Coba, Kendali, Rekaman } from './tipe'

/** Naik pesawat mulai 25 menit sebelum terbang, bergiliran tiap 15 detik. Hanya tampilan, tidak memengaruhi angka. */
const NAIK_SEBELUM = 1500
const GILIRAN = 60
const JEDA_GILIRAN = 15

/** Sakelar yang benar-benar berlaku, juga bila datang dari kendali: adegan hanya membaca rekaman.coba. */
function cobaBerlaku(kendali: Kendali, coba?: Coba): Coba | undefined {
  const xray = coba?.xray ?? kendali.xray
  const ban = coba?.ban ?? kendali.ban
  const berlaku: Coba = { ...(xray === 2 && { xray }), ...(ban === 2 && { ban }) }
  return coba || berlaku.xray || berlaku.ban ? berlaku : undefined
}

export function buatRekaman(kendali: Kendali, seed = SEED_CONTOH, coba?: Coba): Rekaman {
  const p = keParameter(kendali, seed, coba)
  const berlaku = cobaBerlaku(kendali, coba)
  const { perjalanan, akhir, kerjaXray } = jalankan(p)
  const waktu = (ambil: (o: Perjalanan) => number) => Float32Array.from(perjalanan, ambil)
  const tempat = (ambil: (o: Perjalanan) => number) => Int8Array.from(perjalanan, ambil)
  const naikPesawat = (o: Perjalanan) =>
    lewatTutup(p, o) ? NaN : Math.max(o.gerbang, o.sifat.berangkat - NAIK_SEBELUM + (o.sifat.id % GILIRAN) * JEDA_GILIRAN)
  const serahKoper = (o: Perjalanan) => (o.sifat.koper && !o.ditolak ? o.turun : NaN)

  const petak = Math.ceil(akhir / JEDA_SIBUK), kerjaBaki: number[] = [], kerjaAmbil: number[] = []
  for (const o of perjalanan) if (o.jalur === 0) {
    bagiPetak(kerjaBaki, o.mulaiBaki, o.lepasBaki)
    bagiPetak(kerjaAmbil, o.mulaiAmbil, o.selesaiAmbil)
  }
  const porsi = (kerja: number[], tempat: number) => Float32Array.from({ length: petak }, (_, i) => (kerja[i] ?? 0) / (tempat * JEDA_SIBUK))

  return {
    seed,
    kendali: { ...kendali },
    ...(berlaku && { coba: berlaku }),
    akhir,
    jumlah: perjalanan.length,
    waktu: {
      tiba: waktu((o) => o.sifat.tiba),
      'antre-checkin': waktu((o) => o.antreCheckin),
      checkin: waktu((o) => o.mulaiCheckin),
      turun: waktu((o) => o.turun),
      'antre-keamanan': waktu((o) => o.antreKeamanan),
      baki: waktu((o) => o.mulaiBaki),
      // Saat meninggalkan tempat baki, supaya tempat itu benar-benar kosong bagi orang berikutnya
      pindai: waktu((o) => o.lepasBaki),
      ambil: waktu((o) => o.mulaiAmbil),
      naik: waktu((o) => o.selesaiAmbil),
      tunggu: waktu((o) => o.gerbang),
      'naik-pesawat': waktu(naikPesawat),
    },
    waktuKoper: {
      serah: waktu(serahKoper),
      'turun-konveyor': waktu(serahKoper),
      'pindai-koper': waktu((o) => o.mulaiPindaiKoper),
      sortir: waktu((o) => o.mulaiSortir),
      // Saat kereta berangkat; NaN bila koper tertinggal
      kereta: waktu((o) => o.keretaBerangkat),
    },
    // Indeks loket di denah: 0 sampai 7 untuk loket 1 sampai 8
    loket: tempat((o) => (o.loket < 0 ? -1 : URUTAN_BUKA[o.loket])),
    jalur: tempat((o) => o.jalur),
    tempatBaki: tempat((o) => o.tempatBaki),
    tempatAmbil: tempat((o) => o.tempatAmbil),
    penerbangan: Uint8Array.from(perjalanan, (o) => o.sifat.penerbangan),
    terlambat: Uint8Array.from(perjalanan, (o) => (terlambat(p, o) ? 1 : 0)),
    ditolak: Uint8Array.from(perjalanan, (o) => (o.ditolak ? 1 : 0)),
    loketBuka: Uint8Array.from(p.meja),
    kesibukan: { baki: porsi(kerjaBaki, p.baki), xray: porsi(kerjaXray, p.xray), ambil: porsi(kerjaAmbil, p.ambil) },
  }
}
