/**
 * Mengecilkan GLB di dist/model sesudah build (Meshopt + kuantisasi). Berkas asli di public/model tidak disentuh.
 * LOD0 dipindah ke <berkas>-rinci.glb, sehingga pembukaan (dan HP seluruhnya) tidak mengunduhnya. Tandanya: extras.rinci pada adegan.
 */
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { Logger, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { cloneDocument, prune, quantize, reorder } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const folder = process.argv[2] ?? 'dist/model'
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
let sebelum = 0, sesudah = 0, rinci = 0
const lodNode = (n) => /_LOD([0-3])(?:_\d+)?$/i.exec(n.getName())?.[1]
/** Membuang simpul (beserta anaknya) yang LOD-nya tidak dipakai. */
async function sisakan(d, pakai) {
  for (const n of d.getRoot().listNodes()) { const l = lodNode(n); if (l !== undefined && !pakai(l)) { n.traverse((x) => { x.setMesh(null) }); n.dispose() } }
  await d.transform(prune({ keepAttributes: true, keepExtras: true }))
  return d
}
async function tulis(d, p) {
  // _TULANG dan _BOBOT dibiarkan: nomor tulang tidak boleh dibulatkan
  await d.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|COLOR|TEXCOORD)/, quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8, quantizeTexcoord: 12 }))
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  await io.write(p, d)
  return statSync(p).size
}
for (const n of readdirSync(folder).filter((x) => x.endsWith('.glb') && !x.endsWith('-rinci.glb'))) {
  const p = join(folder, n), d = (await io.read(p)).setLogger(new Logger(Logger.Verbosity.ERROR)), lod = new Set(d.getRoot().listNodes().map(lodNode))
  sebelum += statSync(p).size
  if (lod.has('0') && lod.size > 1 && (lod.has('1') || lod.has('2'))) {
    rinci += await tulis(await sisakan(cloneDocument(d).setLogger(new Logger(Logger.Verbosity.ERROR)), (l) => l === '0'), p.replace(/\.glb$/, '-rinci.glb'))
    await sisakan(d, (l) => l !== '0')
    for (const s of d.getRoot().listScenes()) s.setExtras({ ...s.getExtras(), rinci: 1 })
  }
  sesudah += await tulis(d, p)
}
console.log(`model: ${(sebelum / 1e6).toFixed(2)} MB -> ${(sesudah / 1e6).toFixed(2)} MB + LOD0 ${(rinci / 1e6).toFixed(2)} MB menyusul`)
