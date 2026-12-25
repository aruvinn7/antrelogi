import { Group } from 'three'
import type { Bagian } from '../tipe'

/** Tiruan untuk bagian yang belum dibuat. */
export const kosong = (nama: string): Bagian => { const akar = new Group(); akar.name = nama; return { akar, buang() {} } }
