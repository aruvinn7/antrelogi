// Bangku uji render. window.uji(konfigurasi) membangun adegan, mengukur waktu frame GPU sinkron (readPixels), lalu membuangnya.
import * as THREE from 'three'
const W = 1920, H = 1080
const denah = await (await fetch('denah.json')).json()
const buatRenderer = (o) => { const r = new THREE.WebGLRenderer({ antialias: o.msaa !== false, powerPreference: 'default' }); r.setPixelRatio(o.dpr ?? 1); r.setSize(W, H); return r }
const gl0 = buatRenderer({}), dbg = gl0.getContext().getExtension('WEBGL_debug_renderer_info')
window.gpu = gl0.getContext().getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : 7937); gl0.dispose(); gl0.forceContextLoss()

let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
// ---- Orang sintetis: 9 bagian loft berbobot satu tulang; k = kerapatan, jumlah segitiga mengikuti
const TULANG = [['pinggul', 0, .95, 0], ['dada', 0, 1.2, 0], ['kepala', 0, 1.5, 0], ['lenganKi', 0, 1.4, .22], ['lenganKa', 0, 1.4, -.22], ['pahaKi', 0, .92, .1], ['pahaKa', 0, .92, -.1], ['betisKi', 0, .5, .1], ['betisKa', 0, .5, -.1]]
const BAGIAN = [[0, .85, 1.1, .17, 0], [1, 1.05, 1.48, .19, 0], [2, 1.5, 1.74, .115, 0], [3, .85, 1.42, .055, .24], [4, .85, 1.42, .055, -.24], [5, .48, .95, .085, .1], [6, .48, .95, .085, -.1], [7, 0, .52, .065, .1], [8, 0, .52, .065, -.1]]
export function orang(target) {
  const best = [4, 1]; let sel = 1e9
  for (let r = 3; r < 26; r++) for (let c = 1; c < 24; c++) { const n = 9 * (2 * r * c + 2 * (r - 2)); if (Math.abs(n - target) < sel && c >= r / 4 && c <= r) { sel = Math.abs(n - target); best[0] = r; best[1] = c } }
  const [R, C] = best, pos = [], nor = [], tul = [], idx = []
  for (const [b, y0, y1, rad, z] of BAGIAN) {
    const o = pos.length / 3
    for (let c = 0; c <= C; c++) for (let r = 0; r < R; r++) { const a = (r / R) * 6.28318, t = c / C, w = rad * (.75 + .5 * Math.sin(t * 2.6 + .3)); pos.push(Math.cos(a) * w, y0 + (y1 - y0) * t, z + Math.sin(a) * w * (b < 2 ? 1.25 : 1)); nor.push(Math.cos(a), 0, Math.sin(a)); tul.push(b) }
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) { const a = o + c * R + r, d = o + c * R + ((r + 1) % R); idx.push(a, a + R, d, d, a + R, d + R) }
    for (let r = 1; r < R - 1; r++) idx.push(o, o + r, o + r + 1, o + C * R, o + C * R + r + 1, o + C * R + r)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aTulang', new THREE.Float32BufferAttribute(tul, 1)); g.setIndex(idx); return g
}
const F = 24, KLIP = 8 // 8 klip × 24 bingkai
const poseTulang = (b, f, k, m) => {
  const p = (f / F) * 6.28318, a = [0, .06 * Math.sin(p), 0, -.45 * Math.sin(p), .45 * Math.sin(p), .5 * Math.sin(p), -.5 * Math.sin(p), 0, 0][b] * (1 - k * .1), [, x, y, z] = TULANG[b]
  const rot = (q, yy, zz, an) => q.multiply(new THREE.Matrix4().makeTranslation(0, yy, zz)).multiply(new THREE.Matrix4().makeRotationZ(an)).multiply(new THREE.Matrix4().makeTranslation(0, -yy, -zz))
  m.identity(); if (b >= 7) { rot(m, .92, z, .5 * Math.sin(p) * (b === 7 ? 1 : -1)); rot(m, .5, z, -.5 * Math.max(0, Math.cos(p) * (b === 7 ? 1 : -1))) } else rot(m, y, z, a); return m
}
const teks = (arr, w, h, tipe = THREE.FloatType) => { const t = new THREE.DataTexture(arr, w, h, THREE.RGBAFormat, tipe); t.needsUpdate = true; return t }
function teksturTulang() { const w = 9 * 3, h = F * KLIP, d = new Float32Array(w * h * 4), m = new THREE.Matrix4(); for (let k = 0; k < KLIP; k++) for (let f = 0; f < F; f++) for (let b = 0; b < 9; b++) { const e = poseTulang(b, f, k, m).elements; for (let r = 0; r < 3; r++) d.set([e[r], e[4 + r], e[8 + r], e[12 + r]], ((k * F + f) * w + b * 3 + r) * 4) } return teks(d, w, h) }
function teksturVerteks(g) { const n = g.attributes.position.count, h = F * KLIP, p = new Uint16Array(n * h * 4), q = new Uint16Array(n * h * 4), m = new THREE.Matrix4(), v = new THREE.Vector3(), hf = THREE.DataUtils.toHalfFloat; for (let k = 0; k < KLIP; k++) for (let f = 0; f < F; f++) { const ms = TULANG.map((_, b) => poseTulang(b, f, k, new THREE.Matrix4())); for (let i = 0; i < n; i++) { const M = ms[g.attributes.aTulang.getX(i)], o = ((k * F + f) * n + i) * 4; v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); p.set([hf(v.x), hf(v.y), hf(v.z), 0], o); v.fromBufferAttribute(g.attributes.normal, i).transformDirection(M); q.set([hf(v.x), hf(v.y), hf(v.z), 0], o) } } return [teks(p, n, h, THREE.HalfFloatType), teks(q, n, h, THREE.HalfFloatType)] }

// Sisipan verteks: teknik 'tulang' (tekstur matriks tulang panggang) atau 'verteks' (VAT penuh); bay = bayangan planar
const sisip = (mat, teknik, U, bay) => {
  mat.customProgramCacheKey = () => teknik + (bay ? 'b' : '') + (U.gelap ? 'g' : '') + (U.rim ? 'r' : '')
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U)
    if (bay) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '').replace('#include <begin_vertex>', '#include <beginnormal_vertex>\n#include <begin_vertex>')
    sh.vertexShader = `uniform sampler2D tT,tP,tN; uniform float uT; uniform vec3 uS; attribute vec4 aAkar; attribute vec4 aGerak; attribute vec3 aWarna; attribute float aTulang; varying vec3 vW;varying float vNaik;
mat4 tl(int b,int f){return transpose(mat4(texelFetch(tT,ivec2(b*3,f),0),texelFetch(tT,ivec2(b*3+1,f),0),texelFetch(tT,ivec2(b*3+2,f),0),vec4(0.,0.,0.,1.)));}
` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `float fr=fract(uT*aGerak.x+aGerak.y)*${F}.; int f0=int(fr), f1=(f0+1)%${F}; float mx=fract(fr); int kl=int(aGerak.z)*${F}; vW=aWarna;
${teknik === 'tulang' ? `mat4 mm=tl(int(aTulang),kl+f0)*(1.-mx)+tl(int(aTulang),kl+f1)*mx; vec3 pp=(mm*vec4(position,1.)).xyz; vec3 objectNormal=mat3(mm)*normal;` : `vec3 pp=mix(texelFetch(tP,ivec2(gl_VertexID,kl+f0),0).xyz,texelFetch(tP,ivec2(gl_VertexID,kl+f1),0).xyz,mx); vec3 objectNormal=mix(texelFetch(tN,ivec2(gl_VertexID,kl+f0),0).xyz,texelFetch(tN,ivec2(gl_VertexID,kl+f1),0).xyz,mx);`}
float cw=cos(aAkar.w),sw=sin(aAkar.w); mat3 ry=mat3(cw,0.,-sw,0.,1.,0.,sw,0.,cw); objectNormal=ry*objectNormal;`)
      .replace('#include <begin_vertex>', `vec3 transformed=ry*pp; vNaik=transformed.y; ${bay ? 'transformed.xz-=uS.xz/uS.y*transformed.y; transformed.y=.02;' : ''} transformed+=aAkar.xyz;`)
    sh.fragmentShader = 'varying vec3 vW;varying float vNaik;\n' + sh.fragmentShader
    sh.fragmentShader = bay ? sh.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor=vec4(mix(vec3(.60,.66,.70),vec3(.80,.85,.88),clamp(vNaik/1.75,0.,1.)),1.);') : sh.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb*=${U.gelap ? 'mix(vec3(.006,.05,.107),vW,step(.93,vNaik)*step(vNaik,1.5))' : 'vW'}; ${U.rim ? 'float rm=clamp(dot(normalize(vNormal),vec3(0.,0.,1.)),0.,1.); diffuseColor.rgb*=mix(.28,1.,smoothstep(.12,.62,rm));' : ''}`)
  }
}
const arahSurya = new THREE.Vector3(.30, 1, .62).normalize()

export function adegan(o) {
  s = 7; const scene = new THREE.Scene(); scene.background = new THREE.Color('#fff')
  const lepas = [], uT = { value: 0 }
  const LL = o.cahaya ?? { langit: 1.55, bawah: '#dfeaf0', surya: 2.1 }; scene.add(new THREE.HemisphereLight('#ffffff', LL.bawah, LL.langit)); const sun = new THREE.DirectionalLight('#ffffff', LL.surya); sun.position.copy(arahSurya).multiplyScalar(150); scene.add(sun)
  const peta = o.bayangan === 'peta-semua' || o.bayangan === 'peta-orang'
  if (peta) { sun.castShadow = true; sun.shadow.mapSize.setScalar(o.ukuranPeta ?? 2048); const c = o.bayangan === 'peta-orang' ? 40 : 95; Object.assign(sun.shadow.camera, { left: -c, right: c, top: c, bottom: -c, near: 1, far: 320 }); sun.shadow.normalBias = .1 }
  // tekstur detail opsional
  let map = null, rough = null
  if (o.bahan === 'standar-tekstur') { const n = 1024, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const v = 238 + rnd() * 17; d.set([v, v, v, 255], i * 4) } map = teks(d, n, n, THREE.UnsignedByteType); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = 1000; map.generateMipmaps = true; map.minFilter = 1008; map.anisotropy = 4; rough = map.clone(); rough.colorSpace = ''; rough.needsUpdate = true; lepas.push(map, rough) }
  const bahan = (c, x = {}) => o.bahan === 'lambert' ? new THREE.MeshLambertMaterial({ color: c, ...x }) : new THREE.MeshStandardMaterial({ color: c, roughness: .7, map, roughnessMap: rough, ...x })
  // Lingkungan statis: kotak denah + pengisi sampai jumlah segitiga sasaran
  const g1 = new THREE.BoxGeometry(1, 1, 1), W1 = { putih: '#fff', biru: '#35AECB', ban: '#8FA3AD', eskalator: '#c9d6dc', kuning: '#FFCB52', jalan: '#D3DCE1', apron: '#EDF2F4', layang: '#D3DCE1', gedung: '#fff', garbarata: '#fff' }
  const perB = {}; for (const b of denah.benda) if (W1[b.m]) (perB[b.m] ??= []).push([(b.x0 + b.x1) / 2, (b.l === 'L2' ? 24 : 0) + b.y0 + b.h / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.h, b.z1 - b.z0])
  perB.putih.push([0, -.3, 0, 48.8, .6, 28.8], [0, 23.7, 0, 48.8, .6, 28.8], [-24.2, 2.3, 0, .4, 4.6, 28.8], [0, 2.3, -14.2, 48.8, 4.6, .4], [-24.2, 26.3, 0, .4, 4.6, 28.8], [0, 26.3, -14.2, 48.8, 4.6, .4]); (perB.tanah = [[3.5, -.9, 0, 161, .6, 120]]); W1.tanah = '#EDF3F0'
  if (o.panggang) {
    delete perB.tanah; perB.putih = perB.putih.filter((t) => t[3] !== 48.8 || t[4] !== .6); perB.putih.push([0, -.31, 0, 48.8, .58, 28.8], [0, 23.69, 0, 48.8, .58, 28.8])
    for (const [n, y, x0, x1, z0, z1, c] of [['T', 0, -77, 84, -60, 60, '#EDF3F0'], ['L1', .012, -24, 24, -14, 14, '#ffffff'], ['L2', 24.012, -24, 24, -14, 14, '#ffffff']]) {
      const t = o.tekstur[n]; const mt = new THREE.MeshLambertMaterial({ color: c }); mt.customProgramCacheKey = () => 'panggang'
      mt.onBeforeCompile = (sh) => { sh.uniforms.tC = { value: t }; sh.vertexShader = 'varying vec2 vC;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=uv;'); sh.fragmentShader = 'varying vec2 vC;uniform sampler2D tC;\n' + sh.fragmentShader.replace('#include <aomap_fragment>', 'vec2 cc=texture2D(tC,vC).rg; reflectedLight.indirectDiffuse*=clamp(cc.r/.78,.35,1.); reflectedLight.directDiffuse*=cc.g;') }
      const q = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), mt); q.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(q)
    }
    for (const k of ['jalan', 'apron']) perB[k].forEach((t) => { t[1] = .004; t[4] = .012 }); perB.putih.push([3.5, -.92, 0, 161, 1.8, 120]); perB.putih.at(-1)[1] = -.91
  }
  const m4 = new THREE.Matrix4(), kasta = o.bayangan === 'peta-semua'
  const inst = (g, mat, a, bay = kasta) => { const i = new THREE.InstancedMesh(g, mat, a.length); a.forEach((t, k) => i.setMatrixAt(k, m4.makeScale(t[3], t[4], t[5]).setPosition(t[0], t[1], t[2]))); i.castShadow = bay; i.receiveShadow = peta; scene.add(i); return i }
  for (const k in perB) inst(g1, bahan(W1[k]), perB[k])
  const bola = new THREE.IcosahedronGeometry(1, 4) // 500 segitiga
  inst(bola, bahan('#93BF9A', { flatShading: false }), denah.pohon.map((p) => [p.x, 3.4, p.z, p.r, p.r * 1.3, p.r]))
  const sisa = Math.max(0, (o.statis ?? 0) - 130 * bola.index?.count / 3 || (o.statis ?? 0) - 130 * 500), pengisi = new THREE.TorusGeometry(.5, .16, 10, 25) // 500 segitiga
  if (sisa > 500) inst(pengisi, bahan('#ffffff'), Array.from({ length: Math.floor(sisa / 500) }, () => { const l = rnd() < .5; return [-22 + rnd() * 44, (l ? 24 : 0) + .5, -13 + rnd() * 26, .8, .8, .8] }))
  if (o.kaca) { const kaca = bahan('#A9DEEC', { transparent: true, opacity: .35, depthWrite: false }); kaca.map = null; for (let i = 0; i < o.kaca; i++) { const q = new THREE.Mesh(g1, kaca); q.scale.set(48, 3, .1); q.position.set(0, (i % 2 ? 24 : 0) + 1.5, 14 - i * .8); scene.add(q) } }
  // Orang
  const U = { ...(o.gelap && { gelap: { value: 1 } }), ...(o.rim && { rim: { value: 1 } }), tT: { value: null }, tP: { value: null }, tN: { value: null }, uT, uS: { value: arahSurya } }
  let segOrang = 0, geoO = null
  const kawanan = (tri, n, mulai, ekstra) => {
    const g = orang(tri); segOrang ||= g.index.count / 3; const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const a in g.attributes) ig.setAttribute(a, g.attributes[a]); ig.instanceCount = n
    const A = new Float32Array(n * 4), D = new Float32Array(n * 4), C = new Float32Array(n * 3), warna = ['#35AECB', '#FFCB52', '#DB4A36'].map((c) => new THREE.Color(c)); s = 99
    for (let i = 0; i < n; i++) { const l2 = i % 2; A.set([-22 + rnd() * 44, l2 ? 24 : 0, -13 + rnd() * 26, rnd() * 6.28], i * 4); D.set([.8 + rnd() * .3, rnd(), Math.floor(rnd() * KLIP), 0], i * 4); warna[Math.floor(rnd() * 3)].toArray(C, i * 3) }
    const dyn = (a, k) => { const t = new THREE.InstancedBufferAttribute(a, k); t.setUsage(THREE.DynamicDrawUsage); return t }
    ig.setAttribute('aAkar', dyn(A, 4)); ig.setAttribute('aGerak', dyn(D, 4)); ig.setAttribute('aWarna', dyn(C, 3)); return { g, ig }
  }
  const akar = []
  if (o.orang) {
    const teknik = o.teknik ?? 'tulang', { g, ig } = kawanan(o.tri, o.orang); geoO = g
    if (teknik === 'tulang') lepas.push(U.tT.value = teksturTulang()); else { [U.tP.value, U.tN.value] = teksturVerteks(g); lepas.push(U.tP.value, U.tN.value) }
    const mat = bahan('#ffffff'); mat.map = null; sisip(mat, teknik, U); const m = new THREE.Mesh(ig, mat); m.frustumCulled = false; scene.add(m); akar.push(ig.attributes.aAkar)
    if (o.larut) { const mat2 = bahan('#fff'); mat2.map = null; sisip(mat2, teknik, U); const lama = mat2.onBeforeCompile; for (const [mm, arah] of [[mat, '<'], [mat2, '>=']]) { const dasar = mm === mat2 ? lama : mat.onBeforeCompile; mm.customProgramCacheKey = () => 'larut' + arah; mm.onBeforeCompile = (sh) => { dasar(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{float d=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(d${arah}.5)discard;}`) } } const k2 = kawanan(o.larut, o.orang); const mm = new THREE.Mesh(k2.ig, mat2); mm.frustumCulled = false; scene.add(mm) }
    if (peta) { m.castShadow = true; const d = new THREE.MeshDepthMaterial(); sisip(d, teknik, U); d.vertexShader; const f = d.onBeforeCompile; d.onBeforeCompile = (sh) => { f(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '').replace('void main() {', 'void main() {') }; m.customDepthMaterial = depth(teknik, U) }
    if (o.bayangan === 'planar') { const { ig: ib } = kawanan(o.triBay ?? 300, o.orang); const mb = new THREE.MeshBasicMaterial({ color: '#fff', blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthWrite: false }); sisip(mb, 'tulang', U, true); if (!U.tT.value) lepas.push(U.tT.value = teksturTulang()); const q = new THREE.Mesh(ib, mb); q.frustumCulled = false; scene.add(q); ib.setAttribute('aAkar', ig.attributes.aAkar) }
    if (o.bayangan === 'bercak') { const qg = new THREE.CircleGeometry(.36, 12).rotateX(-Math.PI / 2); const im = new THREE.InstancedMesh(qg, new THREE.MeshBasicMaterial({ color: '#c3d0d7', blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false }), o.orang), a = ig.attributes.aAkar; for (let i = 0; i < o.orang; i++) im.setMatrixAt(i, m4.makeTranslation(a.getX(i), a.getY(i) + .03, a.getZ(i))); scene.add(im) }
  }
  const h = (o.setengahTinggi ?? 43), a = W / H, cam = new THREE.OrthographicCamera(-h * a, h * a, h, -h, 1, 600); cam.position.set(150, 130, 150); cam.lookAt(4, 9, 0); if (o.pusat) { cam.position.set(o.pusat[0] + 146, o.pusat[1] + 121, o.pusat[2] + 150); cam.lookAt(...o.pusat) }
  return { scene, cam, uT, akar, segOrang: () => segOrang, sun, buang() { scene.traverse((x) => { x.geometry?.dispose(); x.material?.dispose?.(); x.dispose?.() }); lepas.forEach((t) => t.dispose()) } }
}
const depth = (teknik, U) => { const d = new THREE.MeshDepthMaterial(); sisip(d, teknik, U); d.customProgramCacheKey = () => 'dalam' + teknik; const f = d.onBeforeCompile; d.onBeforeCompile = (sh) => { if (!sh.vertexShader.includes('#include <beginnormal_vertex>\n#include')) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <beginnormal_vertex>\n#include <begin_vertex>').replace(/(#ifdef USE_DISPLACEMENTMAP)([\s\S]*?)(#endif)/, ''); f(sh) }; return d }

const kuantil = (a, q) => { const b = [...a].sort((x, y) => x - y); return +b[Math.floor((b.length - 1) * q)].toFixed(2) }
const muatTekstur = async (o) => { o.tekstur = {}; for (const n of ['L1', 'L2', 'T']) { const t = await new THREE.TextureLoader().loadAsync(`cahaya-${n}.png`); t.anisotropy = 4; o.tekstur[n] = t } }
window.uji = async (o) => {
  if (o.panggang) await muatTekstur(o)
  const r = buatRenderer(o); r.toneMapping = o.nada ?? THREE.NoToneMapping; if (o.bayangan?.startsWith('peta')) { r.shadowMap.enabled = true }
  document.body.replaceChildren(r.domElement)
  const A = adegan(o), gl = r.getContext(), px = new Uint8Array(4); r.info.autoReset = true
  if (o.bekukan) { r.render(A.scene, A.cam); r.shadowMap.autoUpdate = false }
  const kerja = [], cpu = []; const t0 = performance.now(); let n = 0
  while (performance.now() - t0 < (o.ms ?? 1500)) {
    const m = performance.now(); A.uT.value = n / 60
    for (const a of A.akar) { const d = a.array; for (let i = 0; i < d.length; i += 4) d[i] += .002 * Math.sin(n * .02 + i); a.needsUpdate = true } // unggah posisi tiap frame
    r.render(A.scene, A.cam); cpu.push(performance.now() - m); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (n++ > 12) kerja.push(performance.now() - m)
    if (n % 8 === 0) await new Promise((f) => setTimeout(f))
  }
  const hasil = { median: kuantil(kerja, .5), p95: kuantil(kerja, .95), cpu: kuantil(cpu, .5), frame: n, dc: r.info.render.calls, segitiga: r.info.render.triangles, triOrang: A.segOrang() }
  if (!o.simpan) { A.buang(); r.dispose(); r.forceContextLoss(); r.domElement.remove() }
  return hasil
}
window.siap = true

window.potret = async (o) => {
  if (o.panggang) await muatTekstur(o)
  const r = buatRenderer(o); r.toneMapping = o.nada ?? 0; document.body.replaceChildren(r.domElement); const A = adegan(o); r.render(A.scene, A.cam)
  const gl = r.getContext(), baca = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(A.cam), p = new Uint8Array(4); gl.readPixels(Math.round((v.x + 1) / 2 * W), Math.round((v.y + 1) / 2 * H), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return [...p].slice(0, 3).join(' ') }
  return Object.fromEntries(Object.entries(o.titik ?? {}).map(([k, p]) => [k, baca(...p)]))
}
