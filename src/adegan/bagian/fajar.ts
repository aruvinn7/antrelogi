import { AdditiveBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { BOHLAM, TITIK_LANDAS, uFajar } from '../suasana'
import type { PembuatBagian } from '../tipe'

/** Pendar di sekeliling bohlam dan lampu landas, hanya saat fajar. Satu panggilan gambar; tidak digambar sama sekali saat terang. */
export const buatFajar: PembuatBagian = () => {
  const akar = new Group(), bidang = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(), n = BOHLAM.length + TITIK_LANDAS.length, letak = new Float32Array(n * 4), warna = new Float32Array(n * 3)
  akar.name = 'fajar'
  BOHLAM.forEach((b, i) => { letak.set([b.x, b.y, b.z, b.r * 2], i * 4); warna.set(b.dingin ? [0.75, 0.88, 1] : [1, 0.74, 0.4], i * 3) })
  TITIK_LANDAS.forEach((t, k) => { const i = BOHLAM.length + k; letak.set([t.x, 0.25, t.z, 1.3], i * 4); warna.set(t.hijau ? [0.15, 0.9, 0.5] : [0.12, 0.42, 1], i * 3) })
  g.index = bidang.index; g.setAttribute('position', bidang.getAttribute('position')); g.setAttribute('aLetak', new InstancedBufferAttribute(letak, 4)); g.setAttribute('aWarna', new InstancedBufferAttribute(warna, 3)); g.instanceCount = n
  const m = new ShaderMaterial({
    name: 'pendar', transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uFajar },
    vertexShader: 'attribute vec4 aLetak; attribute vec3 aWarna; varying vec2 vU; varying vec3 vC; void main() { vU = position.xy * 2.; vC = aWarna; vec4 p = viewMatrix * vec4( aLetak.xyz, 1. ); p.xy += position.xy * aLetak.w; p.z += .6; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uFajar; varying vec2 vU; varying vec3 vC; void main() { float d = length( vU ), a = max( 0., 1. - d ); gl_FragColor = vec4( vC * ( .5 * a * a * a + 1.6 * smoothstep( .2, .08, d ) ), uFajar ); }',
  })
  const o = new Mesh(g, m); o.name = 'pendar'; o.frustumCulled = false; o.renderOrder = 6; o.visible = false; akar.add(o)
  // Langit di belakang maket: biru malam di atas, merah muda matahari terbit di bawah. Digambar paling belakang, hanya di piksel yang kosong.
  const ml = new ShaderMaterial({
    name: 'langit-fajar', transparent: true, depthWrite: false, uniforms: { uFajar }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4( position.xy * 2., .99999, 1. ); }',
    fragmentShader: `uniform float uFajar; varying vec2 vU;
void main() {
  float y = vU.y + .1 * ( vU.x - .5 ); vec3 c = mix( vec3( .20, .115, .15 ), vec3( .050, .085, .185 ), smoothstep( -.05, .5, y ) ); c = mix( c, vec3( .014, .034, .092 ), smoothstep( .4, 1.05, y ) );
  c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) - .5 ) * .0022;
  gl_FragColor = vec4( c, uFajar );
  #include <colorspace_fragment>
}`,
  }), langit = new Mesh(bidang, ml); langit.name = 'langit-fajar'; langit.frustumCulled = false; langit.renderOrder = -3; langit.visible = false; akar.add(langit)
  return { akar, perbarui(b) { o.visible = langit.visible = b.fajar > 0.002 }, buang() { g.dispose(); bidang.dispose(); m.dispose(); ml.dispose() } }
}
