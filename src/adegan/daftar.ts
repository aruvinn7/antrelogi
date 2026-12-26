import { buatLantai1 } from './bagian/lantai1'
import { buatLantai2 } from './bagian/lantai2'
import { buatOrang } from './bagian/orang'
import { buatPembatas } from './bagian/pembatas'
import { buatLabel } from './bagian/label'
import { buatKeamanan } from './bagian/keamanan'
import { buatKoper } from './bagian/koper'
import { buatGedung } from './bagian/gedung'
import { buatJalan } from './bagian/jalan'
import { buatKendaraan } from './bagian/kendaraan'
import { buatSekitar } from './bagian/sekitar'
import { buatApron } from './bagian/apron'
import { buatAtap } from './bagian/atap'
import { buatFajar } from './bagian/fajar'
import { buatMaket } from './bagian/maket'
import { buatUtara } from './bagian/utara'
import { buatHidup } from './bagian/hidup'
import type { PembuatBagian } from './tipe'

/** Lantai tempat bagian dipasang. 'L2' = y dihitung dari muka lantai 2; 'T' dari tanah. */
export const DAFTAR: readonly { nama: string; lantai: 'L1' | 'L2' | 'T'; buat: PembuatBagian }[] = [
  { nama: 'sekitar', lantai: 'T', buat: buatSekitar },
  { nama: 'jalan', lantai: 'T', buat: buatJalan },
  { nama: 'kendaraan', lantai: 'T', buat: buatKendaraan },
  { nama: 'apron', lantai: 'T', buat: buatApron },
  { nama: 'gedung', lantai: 'T', buat: buatGedung },
  { nama: 'atap', lantai: 'T', buat: buatAtap },
  { nama: 'maket', lantai: 'T', buat: buatMaket },
  { nama: 'utara', lantai: 'T', buat: buatUtara },
  { nama: 'hidup', lantai: 'T', buat: buatHidup },
  { nama: 'fajar', lantai: 'T', buat: buatFajar },
  { nama: 'lantai1', lantai: 'T', buat: buatLantai1 },
  { nama: 'lantai2', lantai: 'L2', buat: buatLantai2 },
  { nama: 'pembatas', lantai: 'T', buat: buatPembatas },
  { nama: 'keamanan', lantai: 'L2', buat: buatKeamanan },
  { nama: 'koper', lantai: 'T', buat: buatKoper },
  { nama: 'orang', lantai: 'T', buat: buatOrang },
  { nama: 'label', lantai: 'T', buat: buatLabel },
]
