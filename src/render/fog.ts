import * as THREE from 'three';
import { HALF } from '../sim/map';
import { World } from '../sim/world';

const FC = 4;
export const FN = (HALF * 2) / FC;

/** Mgła wojny widziana przez gracza. */
export class Fog {
  readonly vis = new Uint8Array(FN * FN);
  readonly seen = new Uint8Array(FN * FN);
  readonly data = new Uint8Array(FN * FN * 4);
  private cur = new Float32Array(FN * FN);
  readonly tex: THREE.DataTexture;
  enabled = true;
  private acc = 1;

  constructor(private w: World, private team: 0 | 1) {
    this.tex = new THREE.DataTexture(this.data, FN, FN, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
  }

  private stamp(x: number, z: number, r: number) {
    const ci = (x + HALF) / FC, cj = (z + HALF) / FC, R = r / FC;
    const j0 = Math.max(0, Math.floor(cj - R)), j1 = Math.min(FN - 1, Math.ceil(cj + R));
    for (let j = j0; j <= j1; j++) {
      const dj = j + 0.5 - cj, w2 = R * R - dj * dj;
      if (w2 <= 0) continue;
      const w = Math.sqrt(w2);
      const i0 = Math.max(0, Math.ceil(ci - w - 0.5)), i1 = Math.min(FN - 1, Math.floor(ci + w - 0.5));
      for (let i = i0; i <= i1; i++) { this.vis[j * FN + i] = 1; this.seen[j * FN + i] = 1; }
    }
  }

  update(dt: number) {
    this.acc += dt;
    if (this.acc > 0.3) {
      this.acc = 0;
      this.vis.fill(this.enabled ? 0 : 1);
      if (!this.enabled) this.seen.fill(1);
      for (const s of this.w.squads) if (s.team === this.team) this.stamp(s.cx, s.cz, s.def.sight);
      for (const s of this.w.structs) if (s.team === this.team && !s.dead) this.stamp(s.x, s.z, s.def.sight);
    }
    const k = Math.min(1, dt * 4);
    for (let c = 0; c < FN * FN; c++) {
      const t = this.vis[c] ? 1 : this.seen[c] ? 0.5 : 0.13;
      this.cur[c] += (t - this.cur[c]) * k;
      const v = (this.cur[c] * 255) | 0;
      this.data[c * 4] = v;
      this.data[c * 4 + 3] = 255;
    }
    this.tex.needsUpdate = true;
  }

  private idx(x: number, z: number) {
    const i = Math.max(0, Math.min(FN - 1, Math.floor((x + HALF) / FC))), j = Math.max(0, Math.min(FN - 1, Math.floor((z + HALF) / FC)));
    return j * FN + i;
  }
  visible(x: number, z: number) { return this.vis[this.idx(x, z)] === 1; }
  explored(x: number, z: number) { return this.seen[this.idx(x, z)] === 1; }
}

export const fogUniform = { value: null as THREE.Texture | null };

/** Dokleja przyciemnianie mgłą wojny do materiału three.js. */
export function withFog<T extends THREE.Material>(mat: T, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void, key = ''): T {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uFow = fogUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFow;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 fowP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fowP = instanceMatrix * fowP;
        #endif
        fowP = modelMatrix * fowP;
        vFow = (fowP.xz + ${HALF.toFixed(1)}) / ${(HALF * 2).toFixed(1)};`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFow;\nuniform sampler2D uFow;')
      .replace('#include <tonemapping_fragment>', `float fowK = texture2D(uFow, vFow).r;
        gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.55, 0.15))) * vec3(0.8, 0.88, 1.0), gl_FragColor.rgb, smoothstep(0.35, 0.95, fowK)) * (0.12 + 0.88 * fowK);
        #include <tonemapping_fragment>`);
    extra?.(s);
  };
  mat.customProgramCacheKey = () => 'fow' + key;
  return mat;
}
