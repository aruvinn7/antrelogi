/**
 * Worker sekali pakai: menghitung semua geometri yang didaftarkan lewat rakit(), bagian demi bagian.
 * Bagian baru ikut otomatis. label.ts dan orang.ts dikecualikan: keduanya membawa CSS, keadaan antarmuka, atau data rekaman, dan tidak punya geometri untuk dirakit.
 */
import { kemas, pekerjaan, type Kabar } from './rakit'

import.meta.glob(['./bagian/*.ts', '!./bagian/label.ts', '!./bagian/orang*.ts', '!./bagian/_*.ts'], { eager: true })
/** Urutan pembuatan di daftar.ts; yang tidak tersebut menyusul. */
const URUTAN = ['sekitar', 'jalan', 'kendaraan', 'apron', 'gedung', 'atap', 'maket', 'utara', 'lantai1', 'lantai2', 'pembatas', 'keamanan', 'koper']
const kirim = (k: Kabar, pindah: ArrayBufferLike[] = []) => self.postMessage(k, { transfer: pindah as ArrayBuffer[] })
/** Nama Worker = "ke/banyak": pekerjaan dibagi bergiliran supaya kedua Worker sama-sama mengerjakan bagian terdepan. */
const [ke = 0, banyak = 1] = self.name.split('/').map(Number)
const milik = pekerjaan(URUTAN).filter((_, i) => i % (banyak || 1) === ke), nama = (p: { nama: string }) => p.nama.split('.')[0]!
const hitung = new Map<string, number>()
for (const p of milik) hitung.set(nama(p), (hitung.get(nama(p)) ?? 0) + 1)
kirim({ jenis: 'rencana', bagian: [...hitung] })
for (const p of milik) {
  const pindah = new Set<ArrayBufferLike>()
  let isi: unknown
  try { isi = kemas(p.kerja(...p.arg as never[]), pindah) } catch (e) { pindah.clear(); console.error(`rakit ${p.nama}`, e) }
  kirim({ jenis: 'jadi', bagian: nama(p), kunci: p.kunci, isi }, [...pindah])
}
