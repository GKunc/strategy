import * as THREE from 'three';
import { HALF, riverCenter, smooth, toLA } from '../sim/map';
import { World } from '../sim/world';
import { cobbleTex, litterTex, noiseTex } from './textures';

// Wspólny wygląd świata: złota godzina po stronie Grodu, noc po stronie Nawii,
// a między nimi szew wzdłuż rzeki. Każdy materiał przechodzi przez `dress`.

export type Quality = 'niska' | 'srednia' | 'wysoka';

/** słońce stoi nisko nad ziemią Grodu; współrzędna x zależy od strony mapy */
const SUN = new THREE.Vector3(-0.78, 0.5, -0.38).normalize();
export const SUN_COLOR = 0xffc88e;

export const U = {
  uFow: { value: null as THREE.Texture | null },
  uLit: { value: null as THREE.Texture | null },
  uNoise: { value: null as THREE.Texture | null },
  uCobble: { value: null as THREE.Texture | null },
  uLitter: { value: null as THREE.Texture | null },
  uTime: { value: 0 },
  /** xy: kierunek ku nocy, z: 1 gdy mapa ma nocną stronę */
  uNight: { value: new THREE.Vector3(Math.SQRT1_2, -Math.SQRT1_2, 0) },
  uSun: { value: SUN.clone() },
  /** xyz: punkt, na który patrzy kamera, w: siła prześwitu w koronach drzew */
  uFocus: { value: new THREE.Vector4() },
};

export function setupLook(factions: [number, number]) {
  U.uNoise.value = noiseTex();
  U.uCobble.value = cobbleTex();
  U.uLitter.value = litterTex();
  const s = factions[1] === 1 ? 1 : -1, any = factions[0] === 1 || factions[1] === 1;
  U.uNight.value.set(Math.SQRT1_2 * s, -Math.SQRT1_2 * s, any ? 1 : 0);
  U.uSun.value.set(SUN.x * s, SUN.y, SUN.z);
}

/** 0 = dzień, 1 = noc; to samo co `nightAt` w shaderze, bez drobnego szumu */
export function nightAt(x: number, z: number): number {
  const n = U.uNight.value;
  if (!n.z) return 0;
  const { l, a } = toLA(x, z), k = smooth(-9, 9, a - riverCenter(l));
  return n.x > 0 ? k : 1 - k;
}

export const GLSL_WORLD = /* glsl */`
uniform sampler2D uNoise; uniform float uTime; uniform vec3 uNight; uniform vec3 uSun;
float seamAt(vec2 p){ float l=(p.x+p.y)*0.70710678, a=(p.x-p.y)*0.70710678; return (a-10.0*sin(l*0.03)+(texture2D(uNoise,p*0.013).r-0.5)*9.0)*sign(uNight.x); }
float nightAt(vec2 p){ return smoothstep(-9.0,9.0,seamAt(p))*uNight.z; }
float nightDir(vec3 d){ float h=length(d.xz); return h<0.001?0.5*uNight.z:smoothstep(-0.55,0.6,dot(d.xz/h,uNight.xy))*uNight.z; }
vec3 nightGrade(vec3 c, float n){ float l=dot(c,vec3(0.3,0.55,0.15)); return mix(c, mix(vec3(l),c,0.46)*vec3(0.50,0.68,1.12)*0.92, n); }
vec3 hazeCol(vec3 v, float n){
  float s=max(dot(normalize(v.xz+1e-4),normalize(uSun.xz)),0.0);
  vec3 day=mix(vec3(0.42,0.38,0.36),vec3(1.25,0.70,0.30),0.25+0.75*pow(s,2.5));
  vec3 ngt=vec3(0.045,0.075,0.19);
  return mix(day,ngt,n);
}
vec3 haze(vec3 c, vec3 wp, float n){
  vec3 v=wp-cameraPosition; float d=length(v);
  float f=(1.0-exp(-max(0.0,d-55.0)*0.0042))*mix(1.0,0.45,clamp(wp.y/30.0,0.0,1.0));
  return mix(c,hazeCol(v/d,n),min(f,0.93));
}`;

/** niebo: zachód słońca po jednej stronie, gwiazdy i zorza po drugiej */
export const GLSL_SKY = /* glsl */`
vec3 skyCol(vec3 d, float detail){
  float n=nightDir(d), y=max(d.y,0.0), s=max(dot(d,uSun),0.0);
  vec3 day=mix(vec3(1.05,0.66,0.36),vec3(0.24,0.36,0.54),smoothstep(0.0,0.42,y));
  day+=vec3(1.0,0.52,0.18)*(pow(s,5.0)*0.55+pow(s,48.0)*1.4);
  vec3 ngt=mix(vec3(0.075,0.115,0.27),vec3(0.012,0.018,0.065),smoothstep(0.0,0.5,y));
  if(detail>0.5){
    vec2 q=d.xz/(y+0.16);
    float c=texture2D(uNoise,q*0.045+uTime*0.0011).r*0.65+texture2D(uNoise,q*0.13-uTime*0.0017).r*0.35;
    float cl=smoothstep(0.44,0.78,c)*smoothstep(0.015,0.16,y);
    day=mix(day,mix(vec3(0.62,0.44,0.36),vec3(1.7,1.12,0.68),smoothstep(0.5,0.9,c+s*0.25)),cl*0.86);
    day+=vec3(16.0,9.5,4.0)*smoothstep(0.9991,0.9996,dot(d,uSun));
    vec2 st=d.xz/(y+0.35)*46.0, id=floor(st), fr=fract(st)-0.5;
    float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5);
    ngt+=vec3(0.9,1.0,1.3)*step(0.93,h)*smoothstep(0.16,0.0,length(fr))*(0.6+0.4*sin(uTime*2.0+h*90.0))*smoothstep(0.03,0.2,y)*1.6;
    float au=texture2D(uNoise,vec2(q.x*0.05+q.y*0.02+uTime*0.002,0.3)).r;
    float cur=smoothstep(0.42,0.75,au)*smoothstep(0.02,0.14,y)*smoothstep(0.62,0.16,y);
    ngt+=mix(vec3(0.05,0.62,0.52),vec3(0.42,0.16,0.85),smoothstep(0.1,0.38,y))*cur*0.55;
    ngt=mix(ngt,vec3(0.05,0.07,0.15),cl*0.5);
  }
  return mix(day,ngt,n);
}`;

interface Dress {
  key: string;
  /** mgła wojny; oddziały jej nie potrzebują, bo znikają w całości */
  fow?: boolean;
  /** światło własne: bez nocy i bez cudzych świateł */
  glow?: number;
  vertPars?: string; vert?: string;
  /** obrót normalnej razem z animacją */
  vertNormal?: string;
  pars?: string;
  /** po ustaleniu koloru bazowego */
  color?: string;
  /** po szorstkości i metaliczności (tylko materiały standardowe) */
  surf?: string;
  /** po normalnej; dostępne są `normal` i `vWp` */
  normal?: string;
  /** tuż przed mapowaniem tonów; kolor w `gl_FragColor` */
  out?: string;
  uniforms?: Record<string, THREE.IUniform>;
}

export function dress<T extends THREE.Material>(mat: T, o: Dress): T {
  const std = (mat as unknown as THREE.MeshStandardMaterial).isMeshStandardMaterial === true;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTime;\n${o.vertPars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vertNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vWp = (modelMatrix * q).xyz; }`);
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nuniform sampler2D uFow, uLit, uCobble, uLitter;\n${GLSL_WORLD}\n${o.pars ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.color ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal ?? ''}`);
    if (std && o.surf) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.surf}`);
    f = f.replace('#include <tonemapping_fragment>', `
        { vec2 mapUv = (vWp.xz + ${HALF.toFixed(1)}) / ${(HALF * 2).toFixed(1)};
          float nt = nightAt(vWp.xz);
          vec3 c = gl_FragColor.rgb;
          ${o.glow ? `c *= ${o.glow.toFixed(2)};` : `
          c = nightGrade(c, nt);
          vec3 lit = texture2D(uLit, mapUv).rgb * (0.94 + 0.06 * sin(uTime * 7.0 + vWp.x * 0.3));
          c += (diffuseColor.rgb + 0.02) * lit * lit * mix(0.9, 3.0, nt) * smoothstep(17.0, 3.0, vWp.y);`}
          ${o.fow ? `
          float fk = texture2D(uFow, mapUv).r;
          float dim = smoothstep(0.52, 0.98, fk), hid = 1.0 - smoothstep(0.14, 0.5, fk);
          c = mix(mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.4) * vec3(0.52, 0.55, 0.62), c, dim);
          if (hid > 0.001) {
            float mz = texture2D(uNoise, vWp.xz * 0.012 + uTime * 0.0035).r * 0.6 + texture2D(uNoise, vWp.xz * 0.031 - uTime * 0.005).r * 0.4;
            vec3 mist = mix(vec3(0.30, 0.215, 0.15), vec3(0.030, 0.045, 0.105), nt) * (0.45 + 1.15 * mz);
            c = mix(c, mist, hid * 0.9 * clamp(1.15 - (vWp.y - 1.0) / 15.0, 0.42, 1.0));
          }` : ''}
          ${o.out ?? ''}
          gl_FragColor.rgb = haze(c, vWp, nt);
        }
        #include <tonemapping_fragment>`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'dress-' + o.key;
  return mat;
}

/** materiał zależny od jakości: pełne PBR albo tańszy Lambert */
export function surface(q: Quality, p: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  if (q !== 'niska') return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...p });
  const { roughness: _r, metalness: _m, envMapIntensity: _e, ...rest } = p;
  return new THREE.MeshLambertMaterial(rest);
}

/** faktura brył z MB: drewno, kamień, strzecha, gont, metal, tkanina */
export const SURF_PARS = 'varying float vSurf; varying vec2 vGrain;';
export const SURF_VERT_PARS = 'attribute float aSurf; attribute vec2 aGrain; varying float vSurf; varying vec2 vGrain;';
export const SURF_VERT = 'vSurf = aSurf; vGrain = aGrain;';
export const SURF_COLOR = /* glsl */`
float sRough = 0.86, sMetal = 0.0; vec2 sBump = vec2(0.0);
{
  int k = int(vSurf + 0.5);
  if (k == 1) { sMetal = 0.92; sRough = 0.34 + 0.2 * texture2D(uNoise, vGrain * 0.7).g; }
  else if (k == 2) {
    vec4 w = texture2D(uNoise, vec2(vGrain.x * 0.045, vGrain.y * 0.62));
    diffuseColor.rgb *= 0.52 + 0.86 * w.g * (0.6 + 0.6 * texture2D(uNoise, vGrain * 0.09).r);
    sBump = vec2(0.0, w.a - 0.5) * 0.9; sRough = 0.8;
  } else if (k == 3) {
    vec4 w = texture2D(uCobble, vGrain * 0.085), z = texture2D(uNoise, vGrain * 0.35);
    diffuseColor.rgb *= (0.34 + 0.74 * w.r) * (0.74 + 0.46 * w.g) * (0.8 + 0.4 * z.g);
    sBump = (w.ba - 0.5) * 1.5; sRough = 0.78;
  } else if (k == 4) {
    vec4 w = texture2D(uNoise, vec2(vGrain.x * 0.11, vGrain.y * 1.5));
    float row = fract(vGrain.x * 0.75 + w.r * 0.35);
    diffuseColor.rgb *= (0.5 + 0.95 * w.g) * mix(0.62, 1.12, row);
    sBump = vec2(0.0, w.a - 0.5) * 1.1; sRough = 0.95;
  } else if (k == 5) {
    float r = vGrain.x * 1.9, rw = floor(r), fy = fract(r), cx = vGrain.y * 1.5 + mod(rw, 2.0) * 0.5, id = floor(cx), fx = abs(fract(cx) - 0.5) * 2.0;
    float tone = fract(sin(id * 12.7 + rw * 41.3) * 437.5), edge = smoothstep(0.0, 0.16, fy) * smoothstep(1.0, 0.86, fx);
    diffuseColor.rgb *= (0.62 + 0.62 * tone) * mix(0.34, 1.0, edge) * (0.72 + 0.5 * texture2D(uNoise, vGrain * 0.5).g);
    sBump = vec2(fy - 0.5, 0.0) * 0.55; sRough = 0.74;
  } else if (k == 6) { // darń i ziemia wałów: faktura jak na gruncie obok
    vec4 w = texture2D(uNoise, (vWp.xz + vWp.yy) * 0.11), z = texture2D(uNoise, vWp.xz * 0.52 + vWp.yy * 0.4), l1 = texture2D(uLitter, vWp.xz * 0.11 + vWp.y * 0.07);
    diffuseColor.rgb *= (0.6 + 0.75 * w.r) * (0.55 + 0.9 * z.g);
    float lm = smoothstep(0.46, 0.7, w.r) * (1.0 - nightAt(vWp.xz)) * l1.a; diffuseColor.rgb = mix(diffuseColor.rgb, l1.rgb, lm * 0.85);
    sBump = (z.ba - 0.5) * 1.1; sRough = 0.95;
  } else if (k == 7) { // łuska: z daleka przechodzi w gładki metal
    vec2 g = vGrain * vec2(15.0, 12.0); float fw = clamp(fwidth(g.x) * 1.6, 0.0, 1.0);
    g.y += mod(floor(g.x), 2.0) * 0.5; vec2 q = vec2(fract(g.y) - 0.5, fract(g.x) - 0.72);
    diffuseColor.rgb *= mix(mix(1.25, 0.34, smoothstep(0.3, 0.6, length(q * vec2(1.0, 0.72)))), 0.86, fw);
    sMetal = 0.78; sRough = 0.42; sBump = vec2(q.y, q.x) * 0.6 * (1.0 - fw);
  } else diffuseColor.rgb *= 0.86 + 0.28 * texture2D(uNoise, vGrain * 0.45).g;
}`;
export const SURF_SURF = 'roughnessFactor = sRough; metalnessFactor = sMetal;';
export const SURF_NORMAL = 'if (dot(sBump, sBump) > 0.0) { vec3 bt = normalize(cross(normal, vec3(0.31, 0.83, 0.46))); normal = normalize(normal + bt * sBump.y + cross(normal, bt) * sBump.x); }';

// ---------- światła budowli ----------

const LN = 140;
/** Rozlane na ziemi światło okien, latarni i grzybów: jedna mała tekstura zamiast dziesiątek świateł. */
export class Glowmap {
  private data = new Uint8Array(LN * LN * 4);
  private f = new Float32Array(LN * LN * 3);
  readonly tex: THREE.DataTexture;
  private acc = 1;
  constructor(private w: World, private seen: (x: number, z: number) => boolean) {
    this.tex = new THREE.DataTexture(this.data, LN, LN, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    U.uLit.value = this.tex;
  }
  private stamp(x: number, z: number, r: number, R: number, G: number, B: number) {
    const k = LN / (HALF * 2), ci = (x + HALF) * k - 0.5, cj = (z + HALF) * k - 0.5, q = r * k;
    for (let j = Math.max(0, Math.ceil(cj - q)); j <= Math.min(LN - 1, cj + q); j++) for (let i = Math.max(0, Math.ceil(ci - q)); i <= Math.min(LN - 1, ci + q); i++) {
      const d = Math.hypot(i - ci, j - cj) / q;
      if (d >= 1) continue;
      const v = (1 - d) * (1 - d) * (1 + d), o = (j * LN + i) * 3;
      this.f[o] += R * v; this.f[o + 1] += G * v; this.f[o + 2] += B * v;
    }
  }
  update(dt: number) {
    this.acc += dt;
    if (this.acc < 0.25) return;
    this.acc = 0;
    this.f.fill(0);
    for (const s of this.w.structs) {
      if (s.dead || s.built < 1 || s.team === 2 || !this.seen(s.x, s.z)) continue;
      const nav = this.w.teams[s.team].faction === 1, big = s.def.fn === 'keep' ? 24 : s.seg ? 11 : 14, a = s.seg ? 0.62 : 0.95;
      const front = s.seg ? 0 : s.def.fn === 'keep' ? 7 : 3, x = s.x + Math.cos(s.ang) * front, z = s.z + Math.sin(s.ang) * front;
      if (nav) this.stamp(x, z, big, 0.1 * a, 0.78 * a, 0.74 * a); else this.stamp(x, z, big, 1 * a, 0.55 * a, 0.2 * a);
      if (s.hp < s.maxHp * 0.6) this.stamp(s.x, s.z, 13, 0.9, 0.36, 0.08);
    }
    for (const z of this.w.zones) if (z.kind === 'ogien') this.stamp(z.x, z.z, z.r * 1.9, 1, 0.45, 0.12); else if (z.kind === 'zaraza') this.stamp(z.x, z.z, z.r * 1.5, 0.3, 0.8, 0.2);
    for (const b of this.w.birds) this.stamp(b.x, b.z, 22, 1, 0.55, 0.15);
    for (const q of this.w.squads) if (q.def.role === 'hero' && q.team !== 2) { if (this.w.teams[q.team].faction === 1) this.stamp(q.cx, q.cz, 9, 0.12, 0.6, 0.6); else this.stamp(q.cx, q.cz, 9, 0.7, 0.42, 0.18); }
    for (let i = 0; i < LN * LN; i++) for (let c = 0; c < 3; c++) this.data[i * 4 + c] = Math.min(255, this.f[i * 3 + c] * 255);
    this.tex.needsUpdate = true;
  }
}
