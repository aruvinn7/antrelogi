import data from '../../docs/temuan.json'

/** Semua angka hasil di situs ini berasal dari docs/temuan.json. Jangan mengetik ulang angkanya. */
export type Temuan = typeof data
export const temuan: Temuan = data

/** Benar bila setiap angka yang dipakai naskah ada dan terbatas. */
export function temuanSah(t: Temuan): boolean {
  try {
    return [
      t.T0.nilai.puncak.rata, t.T0.nilai.rata, t.T0.nilai.jumlahPuncak,
      t.T1.nilai.tungguRataBanyak.rata, t.T1.nilai.tungguRataSatu.rata, t.T1.nilai.persenDisalipBanyak.rata, t.T1.nilai.persenDisalipSatu.rata,
      t.T1.nilai.palingLamaBanyak.rata, t.T1.nilai.palingLamaSatu.rata,
      t.T2.nilai.jamPetugas, t.T2.nilai.tungguRataJadwalRata.rata, t.T2.nilai.tungguRataIkutGelombang.rata, t.T2.nilai.antreKeamananSebelum.rata, t.T2.nilai.antreKeamananSesudah.rata,
      t.T3.nilai.dasar.rata, t.T3.nilai.tambahXray.rata, t.T3.nilai.tambah1TempatBaki.rata,
      t.T4.nilai.koperTertinggalAwal.rata, t.T4.nilai.koperTertinggalBan2xCepat.rata, t.T4.nilai.koperTertinggalIkutGelombang.rata, t.T4.nilai.sampaiKeKereta.rata,
      t.T5.nilai.total, t.T5.nilai.awal.rata, t.T5.nilai.hanyaSatuAntrean.rata, t.T5.nilai.hanyaTempatBaki.rata, t.T5.nilai.hanyaJadwal.rata, t.T5.nilai.jadwalDanTempatBaki.rata,
    ].every(Number.isFinite)
  } catch {
    return false
  }
}
