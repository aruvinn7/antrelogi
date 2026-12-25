import { hampirSamaJumlah, hampirSamaMenit } from './format'
import type { Temuan } from './temuan'
import type { PosTur } from './naskah'

/** Arah hasil yang membuat naskah tiap pos tetap benar (PRD 4.3). Diuji di tests/konten. */
export const syarat: Record<PosTur, (t: Temuan) => boolean> = {
  datang: (t) => t.T0.nilai.jumlahPuncak === 2,
  checkin: ({ T1: { nilai: n } }) => n.tungguRataSatu.rata > n.tungguRataBanyak.rata && hampirSamaMenit(n.tungguRataBanyak.rata, n.tungguRataSatu.rata) && n.persenDisalipSatu.rata < n.persenDisalipBanyak.rata,
  jadwal: ({ T2: { nilai: n } }) =>
    n.tungguRataIkutGelombang.rata < n.tungguRataJadwalRata.rata && !hampirSamaMenit(n.tungguRataJadwalRata.rata, n.tungguRataIkutGelombang.rata) && n.antreKeamananSesudah.rata > n.antreKeamananSebelum.rata,
  keamanan: ({ T3: { nilai: n } }) =>
    n.tambah1TempatBaki.rata > n.dasar.rata && !hampirSamaJumlah(n.dasar.rata, n.tambah1TempatBaki.rata) && hampirSamaJumlah(n.dasar.rata, n.tambahXray.rata),
  koper: ({ T4: { nilai: n } }) => n.koperTertinggalIkutGelombang.rata < n.koperTertinggalBan2xCepat.rata && n.koperTertinggalIkutGelombang.rata < n.koperTertinggalAwal.rata,
  gate: ({ T5: { nilai: n } }) => n.hanyaJadwal.rata < Math.min(n.hanyaSatuAntrean.rata, n.hanyaTempatBaki.rata) && n.jadwalDanTempatBaki.rata < n.hanyaJadwal.rata,
}

export const judulPengganti: Record<PosTur, (t: Temuan) => string> = {
  datang: () => 'Penumpang menumpuk di satu puncak',
  checkin: ({ T1: { nilai: n } }) => hampirSamaMenit(n.tungguRataBanyak.rata, n.tungguRataSatu.rata) ? 'Bentuk antrean hampir tidak berpengaruh' : n.tungguRataSatu.rata < n.tungguRataBanyak.rata ? 'Satu antrean lebih cepat' : 'Banyak antrean lebih cepat',
  jadwal: () => 'Jadwal baru hampir tidak berpengaruh',
  keamanan: () => 'X-ray memang yang tersendat',
  koper: () => 'Koper tertahan di area koper',
  gate: () => 'Antreannya hanya berpindah tempat',
}

/** Indeks jawaban tebakan, dihitung dari temuan. */
export const jawaban: Record<PosTur, (t: Temuan) => number> = {
  datang: (t) => Math.min(t.T0.nilai.jumlahPuncak, 2),
  checkin: ({ T1: { nilai: n } }) => (hampirSamaMenit(n.tungguRataBanyak.rata, n.tungguRataSatu.rata) ? 2 : n.tungguRataSatu.rata < n.tungguRataBanyak.rata ? 0 : 1),
  jadwal: ({ T2: { nilai: n } }) => (hampirSamaMenit(n.tungguRataJadwalRata.rata, n.tungguRataIkutGelombang.rata) ? 2 : n.tungguRataIkutGelombang.rata < n.tungguRataJadwalRata.rata ? 1 : 0),
  keamanan: ({ T3: { nilai: n } }) => {
    const terbaik = Math.max(n.tambahXray.rata, n.tambah1TempatBaki.rata)
    return hampirSamaJumlah(n.dasar.rata, terbaik) ? 2 : terbaik === n.tambahXray.rata ? 0 : 1
  },
  koper: ({ T4: { nilai: n } }) => {
    const terbaik = Math.min(n.koperTertinggalBan2xCepat.rata, n.koperTertinggalIkutGelombang.rata)
    return hampirSamaJumlah(n.koperTertinggalAwal.rata, terbaik) ? 2 : terbaik === n.koperTertinggalBan2xCepat.rata ? 0 : 1
  },
  gate: ({ T5: { nilai: n } }) => {
    const p = [n.hanyaSatuAntrean.rata, n.hanyaJadwal.rata, n.hanyaTempatBaki.rata]
    return p.indexOf(Math.min(...p))
  },
}
