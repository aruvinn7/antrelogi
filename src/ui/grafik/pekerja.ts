/** Worker pop-up grafik: satu permintaan, satu jawaban. */
import type { PosTur } from '../../konten/naskah'
import { HITUNG } from './hitung'

const lingkup = typeof self === 'undefined' ? undefined : self
if (lingkup) lingkup.onmessage = ({ data }: MessageEvent<PosTur>) => lingkup.postMessage(HITUNG[data]())
