/** Waktu jalan ke loket dihitung langsung dari denah.json, supaya angka di mesin tidak bisa usang bila denahnya berubah. */
import { expect, test } from 'vitest'
import denah from '../../src/adegan/denah.json'
import { BAWAAN, JARAK_ANTREAN_TUNGGAL } from '../../src/mesin/data'
import { URUTAN_BUKA } from '../../src/mesin/tetapan'

/** Detik sampai orang sebelumnya menyingkir, dan laju jalan m/dtk (docs/mesin-dan-data.md bagian 3). */
const MENYINGKIR = 2.7
const LAJU = 1.3

const ujung = (id: string): number[] => denah.jalur.find((j) => j.id === id)!.p.at(-1)!
const zLoket = ujung('ke-loket')[1]
/** Jalan siku dari kepala antrean ke tempat dilayani di depan loket. */
const jalan = ([x, z]: number[], loket: number) => MENYINGKIR + (Math.abs(denah.loketX[loket] - x) + Math.abs(zLoket - z)) / LAJU

test('urutan buka loket di mesin sama dengan denah', () => expect(URUTAN_BUKA.map((l) => l + 1)).toEqual(denah.urutanLoket))

test('antrean tunggal: jalan ke tiap loket sama dengan denah', () => {
  expect(URUTAN_BUKA.map((l) => +jalan(ujung('antre-tunggal'), l).toFixed(1))).toEqual(JARAK_ANTREAN_TUNGGAL)
})

test('banyak antrean: jalan ke loket sama dengan denah setelah dibulatkan ke detik', () => {
  for (const l of URUTAN_BUKA) expect(Math.round(jalan(ujung(`antre-loket${l + 1}`), l))).toBe(BAWAAN.gantiOrang)
})
