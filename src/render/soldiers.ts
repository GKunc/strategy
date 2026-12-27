import * as THREE from 'three';
import { groundHeight } from '../sim/map';
import { Soldier, World } from '../sim/world';
import { Fog } from './fog';
import { DEFAULT_SCALE, UNIT_MODELS, UNIT_SCALE } from './unitModels';

const ANIM_PARS = `
attribute float aPart; attribute vec3 aPivot; attribute vec4 aAnim;
vec3 animate(vec3 p) {
  float sw = sin(aAnim.x) * 0.8 * aAnim.y;
  float at = aAnim.z;
  float A = at < 1.0 ? (smoothstep(0.0, 0.3, at) - 1.55 * smoothstep(0.34, 0.5, at) + 0.55 * smoothstep(0.6, 1.0, at)) : 0.0;
  float ang = 0.0; vec3 off = vec3(0.0);
  if (aPart < 0.5) ang = 0.0;
  else if (aPart < 1.5) ang = sw;
  else if (aPart < 2.5) ang = -sw;
  else if (aPart < 3.5) ang = -sw * 0.4 + A * 1.9;
  else if (aPart < 4.5) ang = sw * 0.35 + A * 0.25;
  else if (aPart < 5.5) { off.x = -A * 0.75; ang = sw * 0.06; }
  else if (aPart < 6.5) ang = at < 1.0 ? smoothstep(0.0, 0.25, at) * 0.35 * (1.0 - smoothstep(0.6, 1.0, at)) : -0.35 * (1.0 - aAnim.y * 0.2);
  else if (aPart < 7.5) ang = sin(aAnim.x * 0.5) * 0.16 * (0.4 + aAnim.y) - A * 0.22;
  else ang = at < 1.0 ? -1.75 * smoothstep(0.18, 0.42, at) + 1.75 * smoothstep(0.55, 1.0, at) : 0.0;
  float c = cos(ang), s = sin(ang);
  vec3 q = p - aPivot;
  p = aPivot + vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z) + off;
  p.y += abs(sin(aAnim.x)) * 0.09 * aAnim.y;
  float d = aAnim.w;
  if (d > 0.0) {
    float f = min(1.0, d * 3.2); f = f * f * 1.45;
    float cf = cos(f), sf = sin(f);
    p = vec3(p.x * cf - p.y * sf, p.x * sf + p.y * cf + 0.15 * f, p.z);
  }
  return p;
}`;

function patch(mat: THREE.Material, tint: boolean) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + ANIM_PARS + (tint ? '\nattribute vec3 aTint; varying vec3 vTint;' : ''))
      .replace('#include <begin_vertex>', 'vec3 transformed = animate(position);' + (tint ? ' vTint = aTint;' : ''));
    if (tint) {
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vTint * (0.35 + diffuseColor.rgb);');
    }
  };
  mat.customProgramCacheKey = () => 'soldier' + tint;
}

interface Batch { mesh: THREE.InstancedMesh; glow: THREE.InstancedMesh | null; anim: THREE.InstancedBufferAttribute; tint: THREE.InstancedBufferAttribute; n: number; cap: number; geo: THREE.BufferGeometry; glowGeo: THREE.BufferGeometry | null }
interface Corpse { unit: string; x: number; z: number; face: number; t: number; y: number }

export class Soldiers {
  readonly group = new THREE.Group();
  private batches = new Map<string, Batch>();
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  private corpses: Corpse[] = [];
  private M = new THREE.Matrix4();

  constructor(private w: World, private fog: Fog, private player: 0 | 1) {
    patch(this.mat, true);
    patch(this.glowMat, false);
    patch(this.depth, false);
  }

  private batch(key: string): Batch {
    let b = this.batches.get(key);
    if (!b) {
      const m = UNIT_MODELS[key]();
      const geo = m.geometry(), gg = m.glowGeometry();
      if (gg) {
        const n = gg.getAttribute('position').count;
        gg.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
        gg.setAttribute('aPivot', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
      }
      b = this.make(geo, gg, key === 'zmij' ? 4 : 48);
      this.batches.set(key, b);
    }
    return b;
  }

  private make(geo: THREE.BufferGeometry, gg: THREE.BufferGeometry | null, cap: number): Batch {
    const g = geo.clone();
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    anim.setUsage(THREE.DynamicDrawUsage);
    tint.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAnim', anim);
    g.setAttribute('aTint', tint);
    const mesh = new THREE.InstancedMesh(g, this.mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.customDepthMaterial = this.depth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    let glow: THREE.InstancedMesh | null = null;
    if (gg) {
      const g2 = gg.clone();
      g2.setAttribute('aAnim', anim);
      glow = new THREE.InstancedMesh(g2, this.glowMat, cap);
      glow.instanceMatrix = mesh.instanceMatrix;
      glow.frustumCulled = false;
      this.group.add(glow);
    }
    return { mesh, glow, anim, tint, n: 0, cap, geo, glowGeo: gg };
  }

  private grow(key: string, b: Batch): Batch {
    this.group.remove(b.mesh);
    if (b.glow) this.group.remove(b.glow);
    const nb = this.make(b.geo, b.glowGeo, b.cap * 2);
    nb.n = b.n;
    (nb.mesh.instanceMatrix.array as Float32Array).set(b.mesh.instanceMatrix.array as Float32Array);
    (nb.anim.array as Float32Array).set(b.anim.array as Float32Array);
    (nb.tint.array as Float32Array).set(b.tint.array as Float32Array);
    b.mesh.dispose();
    b.glow?.dispose();
    this.batches.set(key, nb);
    return nb;
  }

  corpse(unit: string, x: number, z: number, face: number) {
    if (!this.fog.visible(x, z)) return;
    this.corpses.push({ unit, x, z, face, t: 0, y: groundHeight(this.w.map, x, z) });
    if (this.corpses.length > 140) this.corpses.shift();
  }

  private put(key: string, x: number, y: number, z: number, face: number, a: number, b1: number, c: number, d: number, r: number, g: number, bl: number) {
    let b = this.batch(key);
    if (b.n >= b.cap) b = this.grow(key, b);
    const s = UNIT_SCALE[key] ?? DEFAULT_SCALE;
    const co = Math.cos(face) * s, si = Math.sin(face) * s;
    // obrót wokół Y o -face
    this.M.set(co, 0, -si, x, 0, s, 0, y, si, 0, co, z, 0, 0, 0, 1);
    this.M.toArray(b.mesh.instanceMatrix.array as Float32Array, b.n * 16);
    b.anim.setXYZW(b.n, a, b1, c, d);
    b.tint.setXYZ(b.n, r, g, bl);
    b.n++;
  }

  update(alpha: number, dt: number, time: number) {
    for (const b of this.batches.values()) b.n = 0;
    const w = this.w;
    for (const sq of w.squads) {
      if (sq.team !== this.player && !this.fog.visible(sq.cx, sq.cz)) continue;
      const buff = w.time < sq.buffUntil, deb = w.time < sq.debuffUntil, sum = sq.ttl !== Infinity;
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);
      const r = buff ? 0.28 + pulse * 0.12 : deb ? 0.02 : 0, g = buff ? 0.16 : sum ? 0.16 : 0, bl = deb ? 0.09 : sum ? 0.06 : 0;
      const at = sq.def.key === 'miotacz' ? 1.3 : sq.def.key === 'bies' || sq.def.key === 'zmij' ? 1.0 : 0.75;
      for (const m of sq.men) this.man(m, alpha, at, r, g, bl);
    }
    for (const c of this.corpses) {
      c.t += dt;
      const sink = Math.max(0, c.t - 5) * 0.35;
      this.put(c.unit, c.x, c.y - sink, c.z, c.face, 0, 0, 1, Math.min(1, 0.02 + c.t * 0.6), 0, 0, 0);
    }
    if (this.corpses.length && this.corpses[0].t > 8) this.corpses = this.corpses.filter((c) => c.t <= 8);
    for (const b of this.batches.values()) {
      b.mesh.count = b.n;
      b.mesh.visible = b.n > 0;
      if (b.glow) { b.glow.count = b.n; b.glow.visible = b.n > 0; }
      if (!b.n) continue;
      b.mesh.instanceMatrix.needsUpdate = true;
      b.anim.needsUpdate = true;
      b.tint.needsUpdate = true;
    }
  }

  private man(m: Soldier, alpha: number, at: number, r: number, g: number, b: number) {
    const x = m.px + (m.x - m.px) * alpha, z = m.pz + (m.z - m.pz) * alpha;
    const v = Math.hypot(m.x - m.px, m.z - m.pz) * 20;
    const y = groundHeight(this.w.map, x, z);
    this.put(m.sq.def.key, x, y, z, m.face, m.walk, Math.min(1, v / 4), Math.min(1, m.atk / at), 0, r, g, b);
  }
}
