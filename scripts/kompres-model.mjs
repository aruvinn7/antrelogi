/** Mengecilkan GLB di dist/model sesudah build (Meshopt + kuantisasi). Berkas asli di public/model tidak disentuh. */
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { Logger, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { quantize, reorder } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const folder = process.argv[2] ?? 'dist/model'
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
let sebelum = 0, sesudah = 0
for (const n of readdirSync(folder).filter((x) => x.endsWith('.glb'))) {
  const p = join(folder, n), d = (await io.read(p)).setLogger(new Logger(Logger.Verbosity.ERROR))
  sebelum += statSync(p).size
  // _TULANG dan _BOBOT dibiarkan: nomor tulang tidak boleh dibulatkan
  await d.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|COLOR|TEXCOORD)/, quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8, quantizeTexcoord: 12 }))
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  await io.write(p, d)
  sesudah += statSync(p).size
}
console.log(`model: ${(sebelum / 1e6).toFixed(2)} MB -> ${(sesudah / 1e6).toFixed(2)} MB`)
