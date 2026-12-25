import { acak } from '../../mesin/acak'

export interface Sebar { x: number; z: number; r: number }
export interface OpsiSebar { x0: number; x1: number; z0: number; z1: number; rMin: number; rMaks: number; maks: number; coba?: number; seed: number; boleh(x: number, z: number, r: number): boolean }

/** Sebaran Poisson-disc dengan penolakan: dua lingkaran tidak pernah lebih dekat dari 1,25 x jumlah jari-jarinya. */
export function sebar(o: OpsiSebar): Sebar[] {
  const r = acak(o.seed), hasil: Sebar[] = [], sel = Math.max(0.1, o.rMaks * 2.5), kisi = new Map<number, Sebar[]>()
  const kunci = (i: number, j: number) => i * 4096 + j
  for (let n = o.coba ?? o.maks * 30; n > 0 && hasil.length < o.maks; n--) {
    const x = o.x0 + r() * (o.x1 - o.x0), z = o.z0 + r() * (o.z1 - o.z0), rr = o.rMin + r() * (o.rMaks - o.rMin)
    if (!o.boleh(x, z, rr)) continue
    const i = Math.floor((x - o.x0) / sel), j = Math.floor((z - o.z0) / sel)
    let bebas = true
    for (let a = i - 1; a <= i + 1 && bebas; a++) for (let b = j - 1; b <= j + 1 && bebas; b++) for (const q of kisi.get(kunci(a, b)) ?? []) if (Math.hypot(q.x - x, q.z - z) < 1.25 * (q.r + rr)) { bebas = false; break }
    if (!bebas) continue
    const titik = { x, z, r: rr }, isi = kisi.get(kunci(i, j))
    hasil.push(titik)
    if (isi) isi.push(titik); else kisi.set(kunci(i, j), [titik])
  }
  return hasil
}
