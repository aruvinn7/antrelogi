import { BackSide, InstancedMesh, Mesh, ShaderMaterial, type Group, type IUniform } from 'three'
import { TAPAK } from './denah'
import type { Bingkai, Mutu } from './tipe'

/**
 * Pantulan benda di lantai poles. Kamera ortografik membuat cermin rata menjadi hitungan pasti: benda digambar sekali lagi terbalik terhadap lantai,
 * lalu tiap verteksnya digeser sepanjang arah pandang sampai menyentuh lantai. Letaknya di layar tidak berubah, tetapi kedalamannya milik lantai,
 * jadi benda di depannya tetap menutupi tanpa stensil dan tanpa menggambar adegan dua kali. Makin tinggi bendanya, makin pudar.
 */
export interface OpsiPantulan {
  kuat?: number
  /** tinggi (m) tempat pantulan habis */
  tinggi?: number
  /** Untuk geometri yang verteksnya digerakkan shader: deklarasi, lalu GLSL yang mengisi `vec3 titik` (dunia), `vec3 warna`, `float ada`, dan `float lantai`. */
  sisipan?: { kepala: string; badan: string; uniform: Record<string, IUniform> }
}
export function buatBahanPantulan(o: OpsiPantulan = {}): ShaderMaterial {
  const s = o.sisipan
  return new ShaderMaterial({
    name: 'pantulan', transparent: true, depthWrite: true, side: BackSide, vertexColors: !s,
    uniforms: { uKuat: { value: o.kuat ?? 0.3 }, uTinggi: { value: o.tinggi ?? 1 }, uLantai: { value: 0 }, ...s?.uniform },
    vertexShader: /* glsl */ `
uniform float uTinggi; uniform float uLantai; varying vec3 vWarna; varying float vSisa; varying vec2 vTepi;
${s?.kepala ?? 'attribute vec4 aData;'}
void main() {
  vec3 titik, warna; float ada = 1., lantai = uLantai;
  ${s?.badan ?? `
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
  titik = ( M * vec4( position, 1. ) ).xyz; warna = color.rgb;
  #ifdef USE_INSTANCING_COLOR
    warna *= mix( vec3( 1. ), instanceColor.rgb, aData.y );
  #endif`}
  float h = titik.y - lantai;
  vec3 v = vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] ), c = vec3( titik.x, lantai - h, titik.z ), q = c + v * ( h / max( v.y, .1 ) );
  // urutan antarpantulan: yang lebih dekat ke kamera di dunia cermin menang, dalam beberapa milimeter saja
  q += v * ( .014 + .004 * clamp( - h, -2., 2. ) );
  vWarna = warna; vSisa = ada * ( 1. - h / uTinggi ); vTepi = q.xz;
  // Hanya benda yang seluruhnya tidak ada yang dibuang di sini. Titik yang terlalu tinggi tetap di tempatnya dan dipotong per piksel: bila dibuang sendiri,
  // segitiga yang titik lainnya masih rendah tertarik sampai ke pojok layar.
  gl_Position = ada < .5 ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( q, 1. );
}`,
    fragmentShader: /* glsl */ `
uniform float uKuat; varying vec3 vWarna; varying float vSisa; varying vec2 vTepi;
void main() {
  if ( vSisa < .02 || vSisa > 1.05 || abs( vTepi.x ) > ${TAPAK.x.toFixed(2)} || abs( vTepi.y ) > ${TAPAK.z.toFixed(2)} ) discard;
  gl_FragColor = vec4( vWarna, uKuat * vSisa * vSisa );
  #include <colorspace_fragment>
}`,
  })
}

/** Pantulan perabot: mengikuti geometri, letak, dan jumlah benda aslinya, jadi tidak menyimpan apa pun sendiri. */
export function cerminkan(akar: Group, sumber: readonly Mesh[], kuat = 0.3): { atur(b: Bingkai, mutu: Mutu): void; buang(): void } {
  const bahan = buatBahanPantulan({ kuat, tinggi: 1.25 }), isi = sumber.map((s) => {
    const c = s instanceof InstancedMesh ? new InstancedMesh(s.geometry, bahan, 0) : new Mesh(s.geometry, bahan)
    c.name = `pantulan-${s.name}`; c.frustumCulled = false; c.renderOrder = 2.5; c.visible = false; akar.add(c)
    return { s, c }
  })
  return {
    atur(b, mutu) {
      const ada = mutu === 'tinggi' && tampakPantulan(b, mutu) // mutu sedang cukup pantulan orang
      bahan.uniforms.uLantai!.value = b.yLantai2
      for (const { s, c } of isi) {
        c.geometry = s.geometry
        if (s instanceof InstancedMesh && c instanceof InstancedMesh) { c.instanceMatrix = s.instanceMatrix; c.instanceColor = s.instanceColor; c.count = s.count; c.visible = ada && s.count > 0 } else c.visible = ada
      }
    },
    buang() { bahan.dispose() },
  }
}
/** Hanya saat lantai 2 utuh dan terbuka; di bawah atap pantulannya tidak terlihat. */
export const tampakPantulan = (b: Bingkai, mutu: Mutu): boolean => mutu !== 'rendah' && b.lihatL2 > 0.99 && b.atap < 0.02
