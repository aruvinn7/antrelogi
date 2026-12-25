// Sumber ukuran denah. Menulis denah.json dan denah.svg, lalu memeriksa bentrok.
// Pakai: node denah.mjs
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))

const benda = [] // {id, l(lantai: L1|L2|T), x0,x1,z0,z1, y0,h, m(bahan), g(kelompok yang memang bersambung)}
const B = (l, id, x0, x1, z0, z1, h, m = 'putih', g = id, y0 = 0) => benda.push({ id, l, x0, x1, z0, z1, h, m, g, y0 })
const jalur = [] // {id, l, w, p:[[x,z],...]}
const J = (l, id, w, p, antre = 0) => jalur.push({ id, l, w, p, antre })

const RUN = 7 / Math.tan(Math.PI / 6) // mendatar eskalator 30 derajat
export const LOKET = Array.from({ length: 8 }, (_, i) => +(-9.6 + 2.9 * i).toFixed(2))
export const JALURX = Array.from({ length: 4 }, (_, i) => +(-11.9 + 2.85 * i).toFixed(2))

// ---------- Lantai 2
LOKET.forEach((z, i) => {
  B('L2', `loket${i + 1}`, -5.0, -4.2, z - 1.1, z + 0.4, 1.1, 'biru')
  B('L2', `ban-loket${i + 1}`, -5.2, -2.1, z + 0.6, z + 1.3, 0.45, 'ban', 'ban-l2')
})
B('L2', 'ban-pengumpul', -2.1, -1.1, -9.2, 12.2, 0.5, 'ban', 'ban-l2')
B('L2', 'tabung-koper-atas', -2.55, -0.65, 2.25, 4.15, 1.2, 'kaca', 'ban-l2')
B('L2', 'dinding-rambu', -0.5, -0.3, -11, 13, 3.2, 'putih')
B('L2', 'sekat-kaca', 1.93, 2.07, -14, 14, 3.2, 'kaca')
B('L2', 'lubang-turun', -14.0, -9.3, -13.7, -12.1, 0, 'lubang')
B('L2', 'lubang-naik', 9.4, 14.1, -13.7, -12.1, 0, 'lubang')
export const KURSI = [3.9, 6.4, 8.9, 11.4, 13.9].flatMap((x) => [[-6.35, 15], [4.15, 9], [10.55, 9]].map(([z, n]) => ({ x, z, n })))
KURSI.forEach(({ x, z, n }, i) => B('L2', `kursi${i + 1}`, x - 0.65, x + 0.65, z - n * 0.275, z + n * 0.275, 0.85, 'biru')) // bangku punggung-punggung, 0,55 m per kursi
B('L2', 'toko', 18.6, 23.6, -13.7, -8.7, 3, 'putih')
B('L2', 'meja-gate1', 21.4, 22.4, 2.3, 4.1, 1.1, 'biru')
B('L2', 'meja-gate2', 21.4, 22.4, -7.4, -5.6, 1.1, 'biru')
B('L2', 'papan-jadwal', -23.8, -23.6, -4, 2, 2.6, 'biru')
const zA = 11, zB = -10, bar2 = Array.from({ length: 8 }, (_, i) => +(-19.9 + 1.5 * i).toFixed(2))
J('L2', 'masuk', 1.4, [[-24, 8], [-22.4, 8], [-22.4, 12.6], [-19.9, 12.6], [-19.9, zA]])
export const KEPALA = [-8.65, 0] // ujung antrean tunggal di tengah deretan loket, supaya jalan ke loket pendek
J('L2', 'antre-tunggal', 0.7, bar2.flatMap((x, i) => (i === 7 ? [[x, zB], [x, 0], KEPALA] : i % 2 ? [[x, zB], [x, zA]] : [[x, zA], [x, zB]])), 0.8)
for (const [i, z] of LOKET.entries()) J('L2', `antre-loket${i + 1}`, 0.7, [[-20.6, z - 0.35], [-8.65, z - 0.35]], 0.8)
J('L2', 'ke-loket', 0.9, [KEPALA, [-7.8, 0], [-7.8, -9.95], [-5.6, -9.95]])
J('L2', 'ke-loket-depan', 0.9, [KEPALA, [-7.8, 0], [-7.8, 10.35], [-5.6, 10.35]])
J('L2', 'turun', 0.9, [[-5.6, 10.35], [-6.9, 10.35], [-6.9, -12.9], [-9.3, -12.9]])
J('L2', 'tiba-atas', 1.1, [[9.4, -12.9], [7.2, -12.9], [7.2, -11.35], [16.4, -11.35], [16.4, 0], [24, 0]])
J('L2', 'gate2', 1.1, [[16.4, -4], [24, -4]])
J('L2', 'langsung', 1.1, [[-24, 5], [-22.4, 5], [-22.4, -11.2], [-8.4, -11.2], [-8.4, -12.9], [-9.3, -12.9]]) // 45 dari 100 orang tanpa koper bagasi
J('L2', 'lorong-kursi', 1.6, [[3, -0.6], [16.4, -0.6]])

// ---------- Lantai 1
B('L1', 'eskalator-turun', -21.42, -9.3, -13.7, -12.1, 7, 'eskalator')
B('L1', 'eskalator-naik', 9.4, 21.52, -13.7, -12.1, 7, 'eskalator')
B('L1', 'dinding-pemisah', -24, 24, 0.45, 0.75, 1.6, 'putih')
JALURX.forEach((z, i) => {
  B('L1', `rol-baki${i + 1}`, -3.8, 1.6, z + 0.2, z + 1.1, 0.8, 'ban', `sinar${i}`)
  B('L1', `xray${i + 1}`, 1.6, 4.4, z + 0.1, z + 1.25, 1.75, 'putih', `sinar${i}`)
  B('L1', `tempat-xray-kedua${i + 1}`, 1.6, 4.4, z + 1.25, z + 2.0, 1.75, 'cadangan', `sinar${i}`)
  B('L1', `rol-ambil${i + 1}`, 4.4, 11.6, z + 0.2, z + 1.1, 0.8, 'ban', `sinar${i}`)
  J('L1', `jalur${i + 1}`, 0.8, [[-5.4, z + 2.42], [14.6, z + 2.42]])
})
for (const z of [-8.6, -6.2, -3.8]) B('L1', `bangku${z}`, 16.6, 20.4, z - 0.45, z + 0.45, 0.45, 'biru')
J('L1', 'dari-eskalator', 1.1, [[-21.42, -12.9], [-22.7, -12.9], [-22.7, -11.3], [-21, -11.3]])
J('L1', 'antre-keamanan', 0.7, Array.from({ length: 7 }, (_, i) => -11.3 + 1.55 * i).flatMap((z, i) => (i % 2 ? [[-7, z], [-21, z]] : [[-21, z], [-7, z]])), 0.8)
J('L1', 'bagi-jalur', 0.9, [[-7, -2], [-5.4, -2], [-5.4, JALURX[0] + 2.42]])
J('L1', 'ke-eskalator', 1.1, [[14.6, -0.93], [14.6, -11.1], [22.7, -11.1], [22.7, -12.9], [21.52, -12.9]])
B('L1', 'tabung-koper', -2.55, -0.65, 2.25, 4.15, 7, 'kaca', 'ban-l1')
B('L1', 'ban-barat', -21.0, -2.5, 2.7, 3.7, 0.8, 'ban', 'ban-l1')
B('L1', 'ban-belok', -22.0, -21.0, 2.7, 6.5, 0.8, 'ban', 'ban-l1')
B('L1', 'ban-sortir', -21.0, 20.0, 5.5, 6.5, 0.8, 'ban', 'ban-l1')
B('L1', 'xray-koper', -15.0, -11.5, 4.9, 7.1, 2.1, 'biru', 'ban-l1')
for (const [i, x] of [-3, 2, 7, 12, 17].entries()) {
  B('L1', `cabang${i + 1}`, x - 0.55, x + 0.55, 6.5, 9.2, 0.7, 'ban', 'ban-l1')
  B('L1', `kereta${i + 1}`, x - 1.2, x + 1.2, 10.3, 11.8, 1.5, 'kuning')
}
B('L1', 'cabang-periksa', -9.55, -8.45, 6.5, 9.2, 0.7, 'ban', 'ban-l1')
B('L1', 'meja-periksa', -10.0, -8.0, 9.9, 10.8, 0.9, 'putih')
B('L1', 'ruang-operator', -22.5, -16.5, 9.4, 13.4, 1.4, 'putih')
J('L1', 'traktor', 1.6, [[-6, 12.95], [24, 12.95]])
J('L1', 'petugas-koper', 0.7, [[-7, 9.75], [20, 9.75]])

// ---------- Luar (T = tanah)
const jalan = [ // boleh saling bersentuhan
  ['jalan-bawah', -58.5, -45.5, -60, 60], ['jalan-depan', -45.5, 26, 37, 47], ['parkir', -21, 9, 19.5, 30.5], ['akses-parkir', -9, -3, 30.5, 37], ['apron', 31, 84, -60, 60],
]
for (const [id, ...r] of jalan) B('T', id, ...r, 0.05, id === 'apron' ? 'apron' : 'jalan', 'jalan')
B('T', 'terminal', -24.4, 24.4, -14.4, 14.4, 5, 'terminal')
B('T', 'jalan-layang', -37.5, -26.5, -60, 60, 0.8, 'layang', 'jalan-layang', 6.2)
B('T', 'dek-turun', -26.5, -24.4, -14, 14, 0.8, 'layang', 'dek-turun', 6.2)
const gedung = [[-67, -42, 13, 30, 14], [-68, -20, 12, 18, 16], [-68, 3, 12, 24, 12], [-67, 24, 13, 13, 18], [-67, 47, 12, 20, 14], [-15, -53, 18, 17, 11], [9, -53, 16, 9, 11]]
gedung.forEach(([x, z, w, h, d], i) => B('T', `gedung${i + 1}`, x - w / 2, x + w / 2, z - d / 2, z + d / 2, h, 'gedung'))
B('T', 'menara', 26, 30, -50, -46, 27, 'gedung')
B('T', 'lorong-garbarata1', 26.6, 29.4, 1.5, 18, 2.8, 'garbarata', 'garbarata', 5.4)
B('T', 'lorong-garbarata2', 26.6, 29.4, -22, -5.5, 2.8, 'garbarata', 'garbarata', 5.4)
export const GARBARATA = [[24, 0], [28, 0], [28, 18], [41.5, 2]], GARBARATA2 = [[24, -4], [28, -4], [28, -22], [41.5, -39.9]]
export const PESAWAT = { hidung: 36.5, z: [0, -41.9], panjang: 37.6, bentang: 35.8, ambang: 3.45 }
J('T', 'kereta-koper', 2.4, [[24.4, 12.95], [33.2, 12.95], [33.2, -9], [47, -9]])
J('T', 'pagar-apron', 0.2, [[30, 16.5], [30, 60]])
J('T', 'pagar-belakang', 0.2, [[24.8, -14.6], [30.4, -14.6], [30.4, -60]])

// Pohon: Poisson-disc berseed dengan daerah terlarang
let s = 7
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
const larang = benda.filter((b) => b.l === 'T')
const pohon = []
for (let k = 0; k < 6000 && pohon.length < 130; k++) {
  const x = -76 + rnd() * 105, z = -59 + rnd() * 118, r = 1.3 + rnd() * 0.9
  if (x > 9 && z > -16 && z < 18) continue
  if (x > -45 && x < 25 && z > -14 && z < 31 && x > -24) continue // depan dan sisi gedung tetap lapang
  if (larang.some((b) => x > b.x0 - r - 0.6 && x < b.x1 + r + 0.6 && z > b.z0 - r - 0.6 && z < b.z1 + r + 0.6)) continue
  if (pohon.some((p) => Math.hypot(p.x - x, p.z - z) < (p.r + r) * 1.25)) continue
  pohon.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2) })
}

// Buang pohon yang tajuknya bisa menyentuh garbarata (dibuang belakangan supaya letak pohon lain tidak bergeser)
const jarakRuas = (p, [x0, z0], [x1, z1]) => { const L = (x1 - x0) ** 2 + (z1 - z0) ** 2, u = Math.max(0, Math.min(1, ((p.x - x0) * (x1 - x0) + (p.z - z0) * (z1 - z0)) / L)); return Math.hypot(p.x - x0 - u * (x1 - x0), p.z - z0 - u * (z1 - z0)) }
for (let i = pohon.length - 1; i >= 0; i--) if ([GARBARATA, GARBARATA2].some((g) => g.slice(1).some((c, k) => jarakRuas(pohon[i], g[k], c) < pohon[i].r + 1.8))) pohon.splice(i, 1)

// ---------- Periksa
const masalah = []
const kena = (a, b) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.z0 < b.z1 - 1e-6 && b.z0 < a.z1 - 1e-6
for (let i = 0; i < benda.length; i++) for (let j = i + 1; j < benda.length; j++) {
  const a = benda[i], b = benda[j]
  if (a.l === b.l && a.g !== b.g && kena(a, b) && a.y0 < b.y0 + b.h && b.y0 < a.y0 + a.h) masalah.push(`benda ${a.l}: ${a.id} × ${b.id}`)
}
for (const b of benda) if (b.l !== 'T' && (b.x0 < -24 || b.x1 > 24 || b.z0 < -14 || b.z1 > 14)) masalah.push(`keluar tapak: ${b.id}`)
const jarakKotak = (x, z, b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))
let sempit = {}
for (const j of jalur) for (let i = 1; i < j.p.length; i++) {
  const [a, c] = [j.p[i - 1], j.p[i]], L = Math.hypot(c[0] - a[0], c[1] - a[1])
  for (let d = 0; d <= L; d += 0.05) {
    const x = a[0] + ((c[0] - a[0]) * d) / L, z = a[1] + ((c[1] - a[1]) * d) / L
    for (const b of benda) {
      if (b.l !== j.l || b.g === 'jalan' || b.m === 'lubang' || b.y0 > 3) continue
      // ujung jalur memang menyentuh eskalator, loket, dan tepi gedung
      if (/eskalator|terminal|dek/.test(b.id)) { if (/eskalator|turun|tiba|kereta/.test(j.id)) continue }
      const s = jarakKotak(x, z, b) - j.w / 2
      if (s < (sempit[j.id]?.s ?? 9)) sempit[j.id] = { s: +s.toFixed(2), b: b.id }
    }
  }
}
for (const [id, v] of Object.entries(sempit)) if (v.s < -1e-6) masalah.push(`jalur ${id} menabrak ${v.b} (${v.s} m)`)

const panjang = (p) => p.slice(1).reduce((n, c, i) => n + Math.hypot(c[0] - p[i][0], c[1] - p[i][1]), 0)
const kapasitas = Object.fromEntries(jalur.filter((j) => j.antre).map((j) => [j.id, { meter: +panjang(j.p).toFixed(1), orang: Math.floor(panjang(j.p) / j.antre) }]))
const g = panjang(GARBARATA), turunG = 7 - PESAWAT.ambang

// Panjang ban (m): loket ke X-ray koper, lalu X-ray ke ujung tiap cabang
const kumpul = LOKET.map((z) => 3.1 + Math.abs(z + 0.95 - 3.2)), rata = (a) => a.reduce((x, y) => x + y, 0) / a.length
const ban = { loketKeMesinKoper: +(rata(kumpul) + 7 + 19.9 + 2.8 + 6.5).toFixed(1), mesinKeCabang: [-3, 2, 7, 12, 17].map((x) => +(x + 11.5 + 3.2).toFixed(1)) }

// Kamera mockup: titik lantai 1 mana yang tertutup pelat lantai 2 saat terangkat?
const kam = [150 - 4, 130 - 9, 150], tanE = kam[1] / Math.hypot(kam[0], kam[2]), elev = (Math.atan(tanE) * 180) / Math.PI
const tertutup = (x, y, z, L) => { const t = (L - 0.6 - y) / kam[1]; const X = x + kam[0] * t, Z = z + kam[2] * t; return X > -24.5 && X < 24.5 && Z > -14.5 && Z < 14.5 }
const tutup = (y, L) => { let n = 0, k = 0; for (let x = -23.5; x < 24; x++) for (let z = -13.5; z < 14; z++) { k++; if (tertutup(x, y, z, L)) n++ } return +((100 * n) / k).toFixed(1) }
let eskTutup = 9; for (let y = 0; y < 7; y += 0.05) if (tertutup(-21.42 + y / Math.tan(Math.PI / 6), y, -12.9, 24)) { eskTutup = +y.toFixed(2); break }

// Jalan dari kepala antrean ke titik loket (m): serong satu garis dan 1,3 m/dtk
const keLoket = LOKET.map((z) => +Math.hypot(-5.6 - KEPALA[0], z - 0.35 - KEPALA[1]).toFixed(1))
const hasil = { masalah, ruangSisaTersempit: Object.fromEntries(Object.entries(sempit).sort((a, b) => a[1].s - b[1].s).slice(0, 8)), kapasitas, kursi: KURSI.reduce((n, k) => n + 2 * k.n, 0),  garbarata: { panjang: +g.toFixed(1), landai: `1:${(g / turunG).toFixed(1)}`, landai2: `1:${(panjang(GARBARATA2) / turunG).toFixed(1)}` }, ban, keLoket: { tunggal: keLoket, rata: +rata(keLoket).toFixed(1), banyak: 3.1 }, eskalatorMendatar: +RUN.toFixed(2), pohon: pohon.length, kamera: { elevasi: +elev.toFixed(1), lantai1TertutupPersen_y0: tutup(0, 24), y1_7: tutup(1.7, 24), eskalatorTertutupMulaiTinggi: eskTutup } }
console.log(JSON.stringify(hasil, null, 1))
writeFileSync(join(here, 'denah.json'), JSON.stringify({ satuan: 'meter', benda, jalur, pohon, garbarata: GARBARATA, garbarata2: GARBARATA2, kursi: KURSI, pesawat: PESAWAT, loketZ: LOKET, keLoket, urutanLoket: [4, 5, 3, 6, 2, 7, 1, 8], urutanJalur: [3, 4, 2, 1], keamananZ: JALURX }))

// ---------- Gambar
const W = { putih: '#FFFFFF', biru: '#35AECB', ban: '#8FA3AD', kaca: '#A9DEEC', lubang: '#123F5C', cadangan: '#F1F6F8', eskalator: '#5C7F93', kuning: '#FFCB52', jalan: '#D3DCE1', apron: '#E9EFF2', terminal: '#FFFFFF', layang: '#BCC9D0', gedung: '#F4F7F8', garbarata: '#A9DEEC' }
const panel = (l, x0, x1, z0, z1, ox, oy, k, judul) => {
  const X = (x) => (ox + (x - x0) * k).toFixed(1), Z = (z) => (oy + (z - z0) * k).toFixed(1)
  let o = `<text x="${ox}" y="${oy - 10}" font-size="16" font-weight="700">${judul}</text><rect x="${ox}" y="${oy}" width="${(x1 - x0) * k}" height="${(z1 - z0) * k}" fill="${l === 'T' ? '#EDF3F0' : '#fff'}" stroke="#123F5C"/>`
  if (l === 'T') for (const p of pohon) o += `<circle cx="${X(p.x)}" cy="${Z(p.z)}" r="${p.r * k}" fill="#93BF9A"/>`
  for (const b of benda.filter((b) => b.l === l)) {
    o += `<rect x="${X(b.x0)}" y="${Z(b.z0)}" width="${(b.x1 - b.x0) * k}" height="${(b.z1 - b.z0) * k}" fill="${W[b.m]}" stroke="#4b626f" stroke-width=".6"/>`
    if ((b.x1 - b.x0) * k > 46 && !/^ban|rol/.test(b.id)) o += `<text x="${X((b.x0 + b.x1) / 2)}" y="${(+Z((b.z0 + b.z1) / 2) + 3).toFixed(1)}" font-size="9" text-anchor="middle">${b.id}</text>`
  }
  for (const j of jalur.filter((j) => j.l === l && !/antre-loket/.test(j.id))) o += `<polyline points="${j.p.map(([x, z]) => X(x) + ',' + Z(z)).join(' ')}" fill="none" stroke="${j.antre ? '#DB4A36' : '#00708F'}" stroke-opacity=".55" stroke-width="${Math.max(1.5, j.w * k * 0.35)}"/>`
  if (l === 'T') for (const [i, zp] of PESAWAT.z.entries()) o += `<polyline points="${[GARBARATA, GARBARATA2][i].map(([x, z]) => X(x) + ',' + Z(z)).join(' ')}" fill="none" stroke="#35AECB" stroke-width="${2.4 * k}"/><rect x="${X(PESAWAT.hidung)}" y="${Z(zp - 2)}" width="${PESAWAT.panjang * k}" height="${4 * k}" rx="8" fill="#fff" stroke="#123F5C"/><path d="M${X(48)} ${Z(zp)}L${X(55.5)} ${Z(zp - 17.9)}h${2 * k}L${X(55)} ${Z(zp)}L${X(57.5)} ${Z(zp + 17.9)}h${-2 * k}Z" fill="#fff" stroke="#123F5C"/>`
  return o
}
writeFileSync(join(here, 'denah.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 1420" font-family="Overpass,Arial" fill="#16232B"><rect width="1500" height="1420" fill="#F6FAFB"/>${panel('L2', -24, 24, -14, 14, 20, 40, 15, 'Lantai 2 (atas = z negatif, kiri = jalan, kanan = apron)')}${panel('L1', -24, 24, -14, 14, 765, 40, 15, 'Lantai 1')}${panel('T', -77, 84, -60, 60, 20, 500, 7.5, 'Sekitar terminal')}</svg>`)
if (masalah.length) process.exitCode = 1
