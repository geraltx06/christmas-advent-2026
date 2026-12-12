import * as THREE from 'three'

// Paper flex, done on the GPU. Every mesh on the card (both faces, the edge, stamps, ink) has
// its vertices in card space and runs through the same bend, so they all flex as one sheet and
// the CPU never touches a vertex while the card turns.
import { portrait } from './device'
export const CARD_W = portrait ? 0.8 : 1.6, CARD_H = portrait ? 1.4 : 0.9
// x: flex across the width (from turning), y: flex across the height (from tipping), z: resting curl
export const bend = { value: new THREE.Vector3(0, 0, 0.008) }
const AX = 0.07, AY = 0.035

export function bendZ(x, y, b = bend.value) {
  const cx = x / (CARD_W / 2), cy = y / (CARD_H / 2)
  return b.x * AX * (cx * cx - 0.33) + b.y * AY * (cy * cy - 0.33) + b.z * cx * cx
}

const GLSL = /* glsl */ `
uniform vec3 uBend;
float bendZ(vec2 p) {
  vec2 c = p / vec2(${(CARD_W / 2).toFixed(4)}, ${(CARD_H / 2).toFixed(4)});
  return uBend.x * ${AX.toFixed(4)} * (c.x * c.x - 0.33) + uBend.y * ${AY.toFixed(4)} * (c.y * c.y - 0.33) + uBend.z * c.x * c.x;
}
vec2 bendSlope(vec2 p) {
  vec2 h = vec2(${(CARD_W / 2).toFixed(4)}, ${(CARD_H / 2).toFixed(4)});
  vec2 c = p / h;
  return vec2((uBend.x * ${(2 * AX).toFixed(4)} + uBend.z * 2.0) * c.x / h.x, uBend.y * ${(2 * AY).toFixed(4)} * c.y / h.y);
}
`

// Patches a built-in material: bends it with the card, and samples its colour map a little
// sharper than the GPU would by default (negative LOD bias), which keeps small handwriting crisp
// when the card is smaller on screen than its texture. `unpremultiply` is for overlays uploaded
// with premultiplied alpha (clean mipmaps on cut-out edges).
export function cardMaterial(mat, { sharpen = -0.55, unpremultiply = false } = {}) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBend = bend
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        if (abs(objectNormal.z) > 0.5) objectNormal = normalize(objectNormal + sign(objectNormal.z) * vec3(-bendSlope(position.xy), 0.0));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.z += bendZ(position.xy);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */ `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D(map, vMapUv, ${sharpen.toFixed(2)});
        ${unpremultiply ? 'sampledDiffuseColor.rgb /= max(sampledDiffuseColor.a, 0.0001);' : ''}
        diffuseColor *= sampledDiffuseColor;
      #endif`)
  }
  mat.customProgramCacheKey = () => `card:${sharpen}:${unpremultiply}`
  return mat
}
