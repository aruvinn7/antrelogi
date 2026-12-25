import { denah } from '../denah'
import { DEPAN as depan } from './terrain'

/** Letak lajur dan tiang lampu; dipakai jalan.ts untuk bentuknya dan lukis-luar.ts untuk jejak ban serta bayangan tiangnya. */
const parkir = denah.benda('parkir'), akses = denah.benda('akses-parkir'), layang = denah.benda('jalan-layang')
/** Garis tengah lajur. arah: +1 searah sumbu, -1 berlawanan; lalu lintas berjalan di kiri. */
export const LAJUR_DEPAN = [0.27, 0.73].map((k, i) => ({ z: depan.z0 + (depan.z1 - depan.z0) * k, arah: i === 0 ? 1 : -1 }))
/** Jalan layang searah +z: lajur turun penumpang di sisi terminal, lajur datang, lajur pergi. */
export const LAJUR_LAYANG = { turun: layang.x1 - 1.5, datang: layang.x1 - 4.9, pergi: layang.x1 - 8.3 } as const
export const LAJUR_MAKRO = { depan: LAJUR_DEPAN.map((l) => l.z), layang: Object.values(LAJUR_LAYANG), x0: layang.x0 }

/** x, z, arah lengan (dx, dz), tinggi, dan apakah berdiri di jalan layang. */
export type Lampu = readonly [x: number, z: number, dx: number, dz: number, tinggi: number, atas: boolean]
function susunLampu(): Lampu[] {
  const h: Lampu[] = []
  // tiap 16 m, selang-seling; yang jatuh di jalan masuk parkir atau zebra digeser ke timur zebra
  for (let z = layang.z0 + 8; z < layang.z1 - 2; z += 16) h.push([layang.x0 + 0.16, z, 1, 0, 5.4, true])
  for (let i = 0, x = depan.x0 + 3; x < depan.x1 - 2; x += 16, i++) if (x < layang.x0 - 1.5 || x > layang.x1 + 1.5) h.push([i % 2 && x > akses.x0 - 0.8 && x < akses.x1 + 5.6 ? akses.x1 + 5.6 : x, i % 2 ? depan.z0 - 0.45 : depan.z1 + 0.7, 0, i % 2 ? 1 : -1, 6.4, false])
  for (const x of [parkir.x0 + 7, parkir.x1 - 4]) h.push([x, parkir.z1 + 0.7, 0, -1, 5, false])
  return h
}
export const LAMPU_JALAN = susunLampu()
/** Lampu sorot apron: di sela kedua pesawat dan di sudut tempat alat, bebas dari jalur kereta koper. */
export const LAMPU_SOROT = [-21, 38].map((d) => ({ x: denah.benda('apron').x0 + 5.3, z: denah.pesawat.z[0]! + d }))
