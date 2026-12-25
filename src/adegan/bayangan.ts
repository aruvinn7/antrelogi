import { Color, CustomBlending, DoubleSide, MeshBasicMaterial, MinEquation, OneFactor, type IUniform, type Material } from 'three'
import { ARAH_SURYA } from './cahaya'

/**
 * Bayangan rata untuk benda bergerak. Gambar geometri LOD2 sekali lagi dengan bahan ini; matriks instance-nya sama persis dengan bendanya
 * (boleh berbagi `instanceMatrix`). Titik asal benda harus di lantai. Setel `frustumCulled = false` pada mesh-nya.
 * MIN: bayangan bertumpuk, atau di atas bayangan panggang, tidak menjadi lebih gelap.
 */
export interface OpsiBayangan {
  /** warna di pangkal dan di ujung bayangan */
  kaki?: string; ujung?: string
  /** tinggi (m) tempat warna ujung tercapai */
  tinggi?: number
  /** jarak di atas lantai (m), pencegah z-fighting */
  angkat?: number
  /**
   * Untuk geometri yang verteksnya digerakkan shader (orang). `kepala`: deklarasi atribut, uniform, fungsi. `badan`: GLSL yang mendeklarasikan
   * `vec3 transformed` dalam ruang benda. `lantai`: ekspresi float tinggi lantai di ruang dunia; bawaannya titik asal instance.
   */
  sisipan?: { kunci: string; kepala: string; badan: string; lantai?: string; uniform: Record<string, IUniform> }
}

/** Di lantai terminal yang putih, dan di jalan yang lebih gelap. */
export const BAYANGAN_LANTAI = { kaki: '#8FA1AD', ujung: '#C4D1D8' } as const
export const BAYANGAN_JALAN = { kaki: '#8C9BA5', ujung: '#A3B1BA' } as const

/** Geseran bayangan per meter tinggi, searah x dan z. */
export const GESER_BAYANGAN = { x: -ARAH_SURYA.x / ARAH_SURYA.y, z: -ARAH_SURYA.z / ARAH_SURYA.y } as const

export function buatBahanBayangan(o: OpsiBayangan = {}): Material {
  const m = new MeshBasicMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, toneMapped: false, fog: false,
    blending: CustomBlending, blendEquation: MinEquation, blendSrc: OneFactor, blendDst: OneFactor,
  })
  m.name = 'bayangan'
  const s = o.sisipan
  const u: Record<string, IUniform> = {
    uKaki: { value: new Color(o.kaki ?? BAYANGAN_LANTAI.kaki) }, uUjung: { value: new Color(o.ujung ?? BAYANGAN_LANTAI.ujung) },
    uUkur: { value: [GESER_BAYANGAN.x, GESER_BAYANGAN.z, o.tinggi ?? 1.75, o.angkat ?? 0.03] },
  }
  m.customProgramCacheKey = () => `giliran-bayangan-${s?.kunci ?? ''}`
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, s?.uniform)
    sh.vertexShader = `uniform vec4 uUkur; varying float vNaik;\n${s?.kepala ?? ''}\n${sh.vertexShader}`
      .replace('#include <begin_vertex>', s?.badan ?? '#include <begin_vertex>')
      .replace('#include <project_vertex>', /* glsl */ `
        mat4 keDunia = modelMatrix;
        #ifdef USE_INSTANCING
          keDunia = modelMatrix * instanceMatrix;
        #endif
        vec4 dunia = keDunia * vec4( transformed, 1. );
        float yLantai = ${s?.lantai ?? 'keDunia[ 3 ].y'};
        vNaik = max( dunia.y - yLantai, 0. );
        dunia.xz += uUkur.xy * vNaik;
        dunia.y = yLantai + uUkur.w;
        vec4 mvPosition = viewMatrix * dunia;
        gl_Position = projectionMatrix * mvPosition;`)
    sh.fragmentShader = `uniform vec3 uKaki; uniform vec3 uUjung; uniform vec4 uUkur; varying float vNaik;\n${sh.fragmentShader}`
      .replace('#include <color_fragment>', 'diffuseColor = vec4( mix( uKaki, uUjung, clamp( vNaik / uUkur.z, 0., 1. ) ), 1. );')
  }
  return m
}
