import { hampirSamaJumlah, hampirSamaMenit } from './format'
import type { Temuan } from './temuan'
import type { PosTur } from './naskah'

/** Arah hasil yang membuat naskah tiap pos tetap benar (PRD 4.3). Diuji di tests/konten. */
export const syarat: Record<PosTur, (t: Temuan) => boolean> = {
  datang: (t) => t.T0.nilai.jumlahPuncak === 2,
  checkin: ({ T1: { nilai: n } }) => n.tungguRataSatu.rata > n.tungguRataBanyak.rata && hampirSamaMenit(n.tungguRataBanyak.rata, n.tungguRataSatu.rata) && n.persenDisalipSatu.rata < n.persenDisalipBanyak.rata,
  jadwal: ({ T2: { nilai: n }, T5: { nilai: { jamMenunggu: jam } } }) =>
    n.tungguRataIkutGelombang.rata < n.tungguRataJadwalRata.rata && !hampirSamaMenit(n.tungguRataJadwalRata.rata, n.tungguRataIkutGelombang.rata) && n.antreKeamananSesudah.rata > n.antreKeamananSebelum.rata && hampirSamaJumlah(jam.awal.rata, jam.hanyaJadwal.rata),
  keamanan: ({ T3: { nilai: n }, T5: { nilai: { jamMenunggu: jam } } }) =>
    jam.jadwalDanTempatBaki.rata < 0.6 * jam.hanyaJadwal.rata && hampirSamaJumlah(jam.hanyaJadwal.rata, jam.jadwalDanXray.rata) &&
    n.tambah1TempatBaki.rata > n.dasar.rata && !hampirSamaJumlah(n.dasar.rata, n.tambah1TempatBaki.rata) && hampirSamaJumlah(n.dasar.rata, n.tambahXray.rata),
  koper: ({ T4: { nilai: n } }) => n.perjalananIkutGelombang.rata < n.perjalananBan2xCepat.rata && n.perjalananBan2xCepat.rata < n.perjalananAwal.rata && n.sampaiKeKereta.rata < n.perjalananAwal.rata / 2,
  gate: ({ T5: { nilai: n } }) => n.hanyaJadwal.rata < Math.min(n.hanyaSatuAntrean.rata, n.hanyaTempatBaki.rata) && n.jadwalDanTempatBaki.rata < n.hanyaJadwal.rata,
}

/** Pengganti judul pelajaran bila temuannya berubah arah. */
export const judulPengganti: Record<PosTur, (t: Temuan) => string> = {
  datang: () => 'Penumpang menumpuk di satu puncak',
  checkin: ({ T1: { nilai: n } }) => hampirSamaMenit(n.tungguRataBanyak.rata, n.tungguRataSatu.rata) ? 'Bentuk antrean hampir tidak berpengaruh' : n.tungguRataSatu.rata < n.tungguRataBanyak.rata ? 'Satu antrean lebih cepat' : 'Banyak antrean lebih cepat',
  jadwal: () => 'Jadwal baru hampir tidak berpengaruh',
  keamanan: () => 'X-ray memang yang tersendat',
  koper: () => 'Koper tertahan di area koper',
  gate: () => 'Antreannya hanya berpindah tempat',
}

/** Indeks jawaban atas satu-satunya tebakan, dihitung dari temuan. */
export const jawabanCheckin = ({ T1: { nilai: n } }: Temuan) => (hampirSamaMenit(n.tungguRataBanyak.rata, n.tungguRataSatu.rata) ? 2 : n.tungguRataSatu.rata < n.tungguRataBanyak.rata ? 0 : 1)
