import * as THREE from 'three';
import { groundHeight } from '../sim/map';
import { Ev, World } from '../sim/world';
import { Fog } from './fog';
import { GLSL_WORLD, Quality, surface, dress, U } from './look';
import { MB } from './mb';
import { GOLD, OWN, ringGeo, ringMat, RingMat } from './rings';

const NAV = 0x35f0dc;

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s0: number; s1: number; r: number; g: number; b: number; a: number; grav: number; drag: number }

class Cloud {
  readonly pts: THREE.Points;
  private list: P[] = [];
  private pos: Float32Array; private colr: Float32Array; private size: Float32Array;
  private geo = new THREE.BufferGeometry();
  readonly mat: THREE.ShaderMaterial;
  constructor(private cap: number, additive: boolean) {
    this.pos = new Float32Array(cap * 3);
    this.colr = new Float32Array(cap * 4);
    this.size = new Float32Array(cap);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aCol', new THREE.BufferAttribute(this.colr, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uH: { value: 600 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 aCol; attribute float aSize; varying vec4 vC; varying float vS; uniform float uH; ${GLSL_WORLD}
        void main(){ vC=aCol; ${additive ? '' : 'vC.rgb=nightGrade(vC.rgb*1.5,nightAt(position.xz));'} vS=aSize; vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p; gl_PointSize=min(420.0, aSize*uH*projectionMatrix[1][1]*0.5/max(0.1,-p.z)); }`,
      fragmentShader: `varying vec4 vC; varying float vS; uniform sampler2D uNoise;
        void main(){ vec2 q=gl_PointCoord-0.5; float d=length(q)*2.0; ${additive
          ? 'float a=pow(max(0.0,1.0-d),1.7); float core=smoothstep(0.45,0.0,d); gl_FragColor=vec4(mix(vC.rgb,vec3(1.0,0.95,0.85),core*0.45)*(1.6+core*4.5),vC.a*a);'
          : 'float n=texture2D(uNoise,q*0.42+vS*0.37).r; float a=smoothstep(1.0,0.2,d+(0.5-n)*0.9); gl_FragColor=vec4(vC.rgb*(0.72+0.75*n-q.y*0.35),vC.a*a);'}
          if(gl_FragColor.a<0.01) discard;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.pts = new THREE.Points(this.geo, this.mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = additive ? 6 : 5;
  }
  add(p: P) { if (this.list.length < this.cap) this.list.push(p); }
  update(dt: number) {
    let n = 0;
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.t += dt;
      if (p.t >= p.life) continue;
      const dr = Math.max(0, 1 - p.drag * dt);
      p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = p.t / p.life, fade = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z;
      this.colr[n * 4] = p.r; this.colr[n * 4 + 1] = p.g; this.colr[n * 4 + 2] = p.b; this.colr[n * 4 + 3] = p.a * fade;
      this.size[n] = p.s0 + (p.s1 - p.s0) * k;
      L[n++] = p;
    }
    L.length = n;
    this.geo.setDrawRange(0, n);
    for (const k of ['position', 'aCol', 'aSize']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
  }
}

export class Fx {
  readonly group = new THREE.Group();
  private glow: Cloud; private smoke: Cloud;
  private bolts: { mesh: THREE.Mesh; t: number }[] = [];
  private rings: { mesh: THREE.Mesh; mat: RingMat; t: number; life: number; r: number }[] = [];
  private rg = ringGeo(0.62, 1.12, 64);
  private flash = new THREE.PointLight(0xbfd4ff, 0, 90, 1.2);
  private arrows: THREE.InstancedMesh; private stones: THREE.InstancedMesh;
  private bird: THREE.Group; private wings: THREE.Mesh[] = [];
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private V = new THREE.Vector3(); private D = new THREE.Vector3(); private S = new THREE.Vector3(1, 1, 1);
  shake = 0;
  private k: number;

  constructor(private w: World, private fog: Fog, q: Quality) {
    const high = q !== 'niska';
    this.k = high ? 1 : 0.5;
    this.glow = new Cloud(high ? 2600 : 1000, true);
    this.smoke = new Cloud(high ? 1800 : 700, false);
    this.group.add(this.glow.pts, this.smoke.pts, this.flash);
    const ag = new MB().box(1.5, 0.07, 0.07, 0, 0, 0, 0x7a5533).box(0.3, 0.12, 0.12, 0.8, 0, 0, 0xcfd6da).box(0.35, 0.2, 0.03, -0.7, 0, 0, 0xe6dcc4).geometry();
    const lm = dress(surface(q, { vertexColors: true }), { key: 'shot' });
    this.arrows = new THREE.InstancedMesh(ag, lm, 260);
    this.stones = new THREE.InstancedMesh(new MB().ball(0.6, 0, 0, 0, 0x8a8680).geometry(), lm, 24);
    for (const m of [this.arrows, this.stones]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; this.group.add(m); }
    this.bird = new THREE.Group();
    const body = new MB().ball1(1, 0, 0, 0, 0xff9a2a, { sx: 2.2, glow: true }).cone(0.5, 1.4, 5, 2.6, 0.3, 0, 0xffe08a, { rz: -1.57, glow: true })
      .cone(0.9, 6, 4, -4.4, 0, 0, 0xff5a1a, { rz: 1.57, glow: true }).cone(0.6, 5, 4, -4, 0.2, 1.4, 0xffb23a, { rz: 1.57, ry: -0.3, glow: true }).cone(0.6, 5, 4, -4, 0.2, -1.4, 0xffb23a, { rz: 1.57, ry: 0.3, glow: true });
    const bm = dress(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'bird', glow: 4 });
    this.bird.add(new THREE.Mesh(body.glowGeometry()!, bm));
    for (const s of [1, -1]) {
      const wing = new MB().beam([0.6, 0, s * 0.6], [0.9, 0.3, s * 5], 0.42, 0xff8a2a, { glow: true, tip: 0.6 }).beam([0.9, 0.3, s * 5], [-0.6, 0.1, s * 8.2], 0.28, 0xffb23a, { glow: true, tip: 0.3 });
      // wachlarz piór: od czerwieni przy ciele do złota na końcach
      for (let i = 0; i < 9; i++) { const z = s * (1.1 + i * 0.86), L = 3.4 - Math.abs(i - 3.5) * 0.32; wing.beam([0.7 - Math.max(0, i - 5) * 0.45, 0.1, z], [0.7 - L - Math.max(0, i - 5) * 0.5, -0.1, z + s * (0.3 + i * 0.12)], 0.34, [0xe8481a, 0xf4641e, 0xff7f24, 0xff972e, 0xffab3a, 0xffbd4a, 0xffcd62, 0xffdb80, 0xffe79e][i], { glow: true, tip: 0.15, seg: 4 }); }
      const wm = new THREE.Mesh(wing.glowGeometry()!, bm);
      this.wings.push(wm);
      this.bird.add(wm);
    }
    this.bird.visible = false;
    this.group.add(this.bird);
  }

  setHeight(h: number) { this.glow.mat.uniforms.uH.value = h; this.smoke.mat.uniforms.uH.value = h; }

  private gy(x: number, z: number) { return groundHeight(this.w.map, x, z); }

  /** wyrzuca n cząstek */
  emit(kind: 'glow' | 'smoke', n: number, x: number, y: number, z: number, o: { spread?: number; v?: number; vy?: number; life?: number; s0?: number; s1?: number; c: number; a?: number; grav?: number; drag?: number }) {
    n = Math.max(1, Math.round(n * this.k));
    const C = new THREE.Color(o.c);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = (o.spread ?? 0.5) * Math.sqrt(Math.random()), v = (o.v ?? 1) * (0.4 + Math.random() * 0.6), j = 0.85 + Math.random() * 0.3;
      (kind === 'glow' ? this.glow : this.smoke).add({
        x: x + Math.cos(a) * sp, y: y + Math.random() * 0.4, z: z + Math.sin(a) * sp, vx: Math.cos(a) * v, vy: (o.vy ?? 1) * (0.5 + Math.random() * 0.8), vz: Math.sin(a) * v,
        t: 0, life: (o.life ?? 0.8) * (0.7 + Math.random() * 0.6), s0: o.s0 ?? 0.5, s1: o.s1 ?? 0.1, r: C.r * j, g: C.g * j, b: C.b * j, a: o.a ?? 0.9, grav: o.grav ?? 0, drag: o.drag ?? 0.5,
      });
    }
  }

  ring(x: number, z: number, r: number, c: number, life = 0.8) {
    const mat = ringMat(0.62, 1.12, c), m = new THREE.Mesh(this.rg, mat);
    m.renderOrder = 5;
    m.position.set(x, this.gy(x, z) + 0.6, z);
    this.group.add(m);
    this.rings.push({ mesh: m, mat, t: 0, life, r });
  }

  bolt(x: number, z: number) {
    const m = new MB();
    const gy = this.gy(x, z), R = () => Math.random() - 0.5, core = 0xe6dcff, side = 0x9a7dff;
    let p: [number, number, number] = [x + R() * 10, 48, z + R() * 10];
    for (let i = 1; i <= 16; i++) {
      const t = i / 16, w = i < 16 ? 3.2 : 0, n: [number, number, number] = [p[0] + (x - p[0]) * t + R() * w, 48 + (gy - 48) * t, p[2] + (z - p[2]) * t + R() * w];
      m.beam(p, n, 0.13 - t * 0.05, core, { glow: true, seg: 4 });
      // boczne gałęzie
      if (i % 3 === 0 && i < 16) {
        const q: [number, number, number] = [n[0] + R() * 6, n[1] - 3 - Math.random() * 2, n[2] + R() * 6];
        m.beam(n, q, 0.05, side, { glow: true, seg: 4, tip: 0.6 });
        m.beam(q, [q[0] + R() * 5, q[1] - 2.5, q[2] + R() * 5], 0.03, side, { glow: true, seg: 4, tip: 0.2 });
      }
      p = n;
    }
    const mesh = new THREE.Mesh(m.glowGeometry()!, dress(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), { key: 'bolt', glow: 9 }));
    this.group.add(mesh);
    this.bolts.push({ mesh, t: 0 });
    this.flash.position.set(x, gy + 12, z);
    this.flash.intensity = 900;
    this.emit('glow', 26, x, gy + 0.4, z, { spread: 1.5, v: 9, vy: 7, life: 0.6, s0: 0.7, c: 0x9fc4ff, grav: 14 });
    this.emit('smoke', 12, x, gy + 0.3, z, { spread: 2, v: 3, vy: 2, life: 1.6, s0: 1.4, s1: 4, c: 0x4a4540, a: 0.4 });
  }

  event(e: Ev) {
    if ('x' in e && !this.fog.visible(e.x, e.z)) return;
    switch (e.k) {
      case 'hit': {
        const y = this.gy(e.x, e.z) + 1.3;
        this.emit('glow', e.big ? 9 : 3, e.x, y, e.z, { spread: 0.25, v: e.big ? 9 : 5, vy: 3.2, life: 0.34, s0: 0.26, s1: 0.08, c: 0xffb050, grav: 13 });
        this.emit('glow', 1, e.x, y, e.z, { spread: 0.1, v: 0, vy: 0, life: 0.13, s0: e.big ? 3.4 : 1.25, s1: e.big ? 1.2 : 0.5, c: 0xffc070, a: 0.8 });
        if (e.big) this.emit('smoke', 3, e.x, y - 0.8, e.z, { spread: 0.8, v: 2, vy: 1, life: 0.8, s0: 0.7, s1: 1.8, c: 0x9a8a6c, a: 0.35 });
        break;
      }
      case 'die': this.emit('smoke', 3, e.x, this.gy(e.x, e.z) + 0.6, e.z, { spread: 0.5, v: 1, vy: 0.6, life: 0.9, s0: 0.6, s1: 1.6, c: 0x8a7a62, a: 0.32 }); break;
      case 'impact': {
        const y = this.gy(e.x, e.z);
        if (e.kind === 'stone') {
          this.emit('smoke', 22, e.x, y + 0.4, e.z, { spread: 2, v: 6, vy: 5, life: 1.2, s0: 1.1, s1: 3.2, c: 0x9a8a6c, a: 0.55, drag: 2 });
          this.emit('smoke', 14, e.x, y + 1, e.z, { spread: 1, v: 9, vy: 9, life: 0.9, s0: 0.5, s1: 0.3, c: 0x5a4a38, a: 1, grav: 20 });
          this.shake = Math.max(this.shake, 0.35);
        } else if (e.kind === 'magic') this.emit('glow', 14, e.x, y + 1.2, e.z, { spread: 0.6, v: 5, vy: 2, life: 0.45, s0: 0.9, c: 0xffc86a });
        break;
      }
      case 'bolt': this.bolt(e.x, e.z); this.shake = Math.max(this.shake, 0.6); break;
      case 'fx': this.spell(e.kind, e.x, e.z, e.r); break;
      case 'level': if (this.fog.visible(e.sq.cx, e.sq.cz)) { this.ring(e.sq.cx, e.sq.cz, 5, GOLD, 0.9); this.emit('glow', 26, e.sq.cx, this.gy(e.sq.cx, e.sq.cz) + 0.4, e.sq.cz, { spread: 3, v: 0.4, vy: 4, life: 1.1, s0: 0.45, c: GOLD }); } break;
      case 'placed': case 'built': if (this.fog.visible(e.st.x, e.st.z)) this.emit('smoke', 18, e.st.x, this.gy(e.st.x, e.st.z) + 0.3, e.st.z, { spread: 4, v: 3, vy: 1.2, life: 1.3, s0: 1.4, s1: 3.4, c: 0xa8926c, a: 0.4 }); break;
      case 'destroyed':
        if (this.fog.visible(e.st.x, e.st.z)) {
          const big = e.st.def.fn === 'keep' ? 3 : 1;
          for (let i = 0; i < 5 * big; i++) {
            const ox = (Math.random() - 0.5) * 7 * big, oz = (Math.random() - 0.5) * 7 * big, y = this.gy(e.st.x, e.st.z);
            this.emit('smoke', 14, e.st.x + ox, y + 1 + Math.random() * 3 * big, e.st.z + oz, { spread: 2, v: 4, vy: 3, life: 2.4, s0: 2, s1: 6, c: 0x6a5c4a, a: 0.5, drag: 1.4 });
            this.emit('glow', 6, e.st.x + ox, y + 1, e.st.z + oz, { spread: 1.5, v: 5, vy: 8, life: 0.9, s0: 0.8, c: 0xff8a3a, grav: 9 });
          }
          this.shake = Math.max(this.shake, 0.5 * big);
        }
        break;
    }
  }

  private spell(kind: string, x: number, z: number, r: number) {
    const y = this.gy(x, z) + 0.3;
    if (kind === 'rosa') { this.ring(x, z, r, OWN, 1.1); this.emit('glow', 110, x, y, z, { spread: r, v: 0.3, vy: 3.4, life: 1.6, s0: 0.6, c: OWN }); }
    else if (kind === 'rog') { this.ring(x, z, r, GOLD, 1.1); this.ring(x, z, r * 0.6, 0xffe6a0, 0.8); this.emit('glow', 60, x, y, z, { spread: r * 0.8, v: 0.5, vy: 4, life: 1, s0: 0.5, c: GOLD }); }
    else if (kind === 'mlynek') { this.ring(x, z, r, 0xffffff, 0.45); this.emit('smoke', 34, x, y, z, { spread: 2, v: 13, vy: 1.4, life: 0.8, s0: 1, s1: 2.6, c: 0xb8a888, a: 0.5, drag: 2.5 }); }
    else if (kind === 'skok') { this.ring(x, z, r, 0xd02a3a, 0.6); this.emit('smoke', 34, x, y, z, { spread: 1.5, v: 11, vy: 3, life: 0.9, s0: 1.1, s1: 2.6, c: 0x5a1622, a: 0.7, drag: 2 }); this.shake = Math.max(this.shake, 0.4); }
    else if (kind === 'krzyk') { for (const k of [1, 0.7, 0.4]) this.ring(x, z, r * k, 0xb59af0, 0.6 + k * 0.5); this.emit('smoke', 40, x, y + 1, z, { spread: 3, v: 15, vy: 0.6, life: 1, s0: 1, s1: 3, c: 0x6a5a96, a: 0.4, drag: 1.4 }); }
    else if (kind === 'wskrzes' || kind === 'zmij') {
      this.ring(x, z, r, NAV, 1);
      this.emit('smoke', 60, x, y, z, { spread: r * 0.7, v: 4, vy: 6, life: 1.6, s0: 1.4, s1: 3.6, c: 0x3b3432, a: 0.7, grav: 5 });
      this.emit('glow', 60, x, y, z, { spread: r * 0.8, v: 1, vy: 5, life: 1.2, s0: 0.8, c: NAV });
      if (kind === 'zmij') this.shake = 1;
    } else if (kind === 'ogien') this.emit('glow', 40, x, y, z, { spread: r * 0.8, v: 3, vy: 7, life: 0.9, s0: 2.2, s1: 0.4, c: 0xff7a2a, a: 0.7 });
  }

  update(dt: number, alpha: number, time: number) {
    // pociski
    let na = 0, ns = 0;
    for (const s of this.w.shots) {
      const t = Math.min(1, (s.t - 0.05 + alpha * 0.05) / s.total), d = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
      const arc = s.kind === 'stone' ? 0.32 * d : s.kind === 'magic' || s.kind === 'bolt' ? 0.04 * d : 0.13 * d;
      const x = s.x0 + (s.x1 - s.x0) * t, z = s.z0 + (s.z1 - s.z0) * t;
      if (!this.fog.visible(x, z)) continue;
      const g0 = this.gy(s.x0, s.z0) + s.y0, g1 = this.gy(s.x1, s.z1) + s.y1;
      const y = g0 + (g1 - g0) * t + 4 * arc * t * (1 - t), dy = g1 - g0 + 4 * arc * (1 - 2 * t);
      if (s.kind === 'magic') { this.emit('glow', 1, x, y, z, { spread: 0.1, v: 0.4, vy: 0.2, life: 0.35, s0: 1.3, c: s.src?.team === 0 ? 0xffc86a : NAV }); this.emit('glow', 1, x, y, z, { spread: 0.05, v: 0.1, vy: 0, life: 0.12, s0: 1, c: 0xffffff }); continue; }
      if (s.kind === 'bolt') { this.emit('glow', 1, x, y, z, { spread: 0.05, v: 0.2, vy: 0, life: 0.22, s0: 0.95, c: NAV }); continue; }
      if (s.kind === 'stone') {
        if (ns < 24) { this.M.makeRotationFromEuler(new THREE.Euler(time * 6, time * 4, 0)).setPosition(x, y, z); this.stones.setMatrixAt(ns++, this.M); }
        continue;
      }
      if (na < 260) {
        this.D.set(s.x1 - s.x0, dy, s.z1 - s.z0).normalize();
        this.Q.setFromUnitVectors(this.V.set(1, 0, 0), this.D);
        this.M.compose(this.V.set(x, y, z), this.Q, this.S);
        this.arrows.setMatrixAt(na++, this.M);
      }
    }
    this.arrows.count = na;
    this.stones.count = ns;
    this.arrows.instanceMatrix.needsUpdate = this.stones.instanceMatrix.needsUpdate = true;

    // strefy
    const chance = (rate: number) => Math.random() < rate * dt;
    for (const z of this.w.zones) {
      if (!this.fog.visible(z.x, z.z)) continue;
      const y = this.gy(z.x, z.z);
      if (z.kind === 'ogien' && chance(26)) { this.emit('glow', 2, z.x, y + 0.2, z.z, { spread: z.r * 0.85, v: 0.6, vy: 3.4, life: 0.8, s0: 1.7, s1: 0.2, c: Math.random() < 0.5 ? 0xff6a1a : 0xffa63a, a: 0.75 }); if (Math.random() < 0.3) this.emit('smoke', 1, z.x, y + 2, z.z, { spread: z.r * 0.7, vy: 3, life: 2, s0: 1.4, s1: 4, c: 0x2b2622, a: 0.3 }); }
      if (z.kind === 'mgla' && chance(34)) this.emit('smoke', 1, z.x, y + 0.8, z.z, { spread: z.r, v: 0.9, vy: 0.3, life: 3.2, s0: 5, s1: 8, c: 0x8f88a8, a: 0.3 });
      if (z.kind === 'zaraza' && chance(34)) { this.emit('smoke', 1, z.x, y + 0.6, z.z, { spread: z.r, v: 0.7, vy: 0.8, life: 2, s0: 2.6, s1: 5, c: 0x6f8a3a, a: 0.4 }); if (Math.random() < 0.4) this.emit('glow', 1, z.x, y + 0.6, z.z, { spread: z.r, v: 0.3, vy: 1.6, life: 1.2, s0: 0.35, c: NAV }); }
      if (z.kind === 'kruki') for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = Math.random() * z.r, cx = z.x + Math.cos(a) * r, cz = z.z + Math.sin(a) * r; this.smoke.add({ x: cx, y: y + 1.5 + Math.random() * 4.5, z: cz, vx: -Math.sin(a) * 13, vy: (Math.random() - 0.5) * 3, vz: Math.cos(a) * 13, t: 0, life: 0.5, s0: 0.75, s1: 0.75, r: 0.03, g: 0.03, b: 0.05, a: 1, grav: 0, drag: 0 }); }
    }

    // żar-ptak
    const b = this.w.birds[0];
    this.bird.visible = !!b;
    if (b) {
      this.bird.position.set(b.x + b.dx * alpha * 0.05, this.gy(b.x, b.z) * 0.3 + 13, b.z + b.dz * alpha * 0.05);
      this.bird.rotation.y = -Math.atan2(b.dz, b.dx);
      const f = Math.sin(time * 9) * 0.55;
      this.wings[0].rotation.x = -f;
      this.wings[1].rotation.x = f;
      this.emit('glow', 5, b.x, this.bird.position.y - 0.5, b.z, { spread: 2.6, v: 2, vy: -5, life: 1, s0: 1.6, s1: 0.3, c: 0xff9a2a, a: 0.8 });
    }

    // dym z kominów Grodu i błędne ogniki Nawii
    for (const st of this.w.structs) {
      if (st.dead || st.seg || st.team === 2 || st.built < 1 || !this.fog.visible(st.x, st.z)) continue;
      const y = this.gy(st.x, st.z);
      if (this.w.teams[st.team].faction === 1) { if (chance(st.def.fn === 'keep' ? 5 : 1.6)) this.emit('glow', 1, st.x, y + 1, st.z, { spread: st.r * 1.2, v: 0.3, vy: 1.3, life: 2.6, s0: 0.34, s1: 0.1, c: Math.random() < 0.7 ? NAV : 0x9a5cff }); }
      else if ((st.def.fn === 'keep' || st.def.fn === 'smith' || st.def.fn === 'farm') && chance(3)) this.emit('smoke', 1, st.x - Math.cos(st.ang) * 1.6, y + (st.def.fn === 'keep' ? 10 : 4.6), st.z - Math.sin(st.ang) * 1.6, { spread: 0.3, v: 0.5, vy: 1.7, life: 4, s0: 0.8, s1: 3.4, c: 0xa08a78, a: 0.2, drag: 0.2 });
    }

    // płonące budynki
    for (const st of this.w.structs) {
      if (st.dead || st.team === 2 || st.built < 1) continue;
      const hp = st.hp / st.maxHp;
      if (hp > 0.6 || !this.fog.visible(st.x, st.z) || !chance(hp < 0.3 ? 26 : 12)) continue;
      const n = st.seg ? 7 : st.r * 0.7, y = this.gy(st.x, st.z), ox = st.seg ? (st.seg.bx - st.seg.ax) * (Math.random() - 0.5) : 0, oz = st.seg ? (st.seg.bz - st.seg.az) * (Math.random() - 0.5) : 0;
      this.emit('glow', 1, st.x + ox, y + 3 + Math.random() * 2, st.z + oz, { spread: st.seg ? 0.6 : n, v: 0.4, vy: 3, life: 0.8, s0: 1.8, s1: 0.2, c: 0xff7a2a, a: 0.8 });
      this.emit('smoke', 1, st.x + ox, y + 5, st.z + oz, { spread: 1, v: 0.5, vy: 3.4, life: 2.6, s0: 1.6, s1: 4.6, c: 0x2b2622, a: 0.36 });
    }

    for (const q of this.bolts) { q.t += dt; (q.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - q.t / 0.32) * (Math.random() * 0.4 + 0.6); }
    for (const q of this.bolts.filter((v) => v.t > 0.32)) { this.group.remove(q.mesh); q.mesh.geometry.dispose(); }
    this.bolts = this.bolts.filter((v) => v.t <= 0.32);
    this.flash.intensity *= Math.max(0, 1 - dt * 9);
    for (const q of this.rings) { q.t += dt; const k = Math.min(1, q.t / q.life), s = q.r * (1 - (1 - k) ** 3); q.mesh.scale.set(s, 1, s); q.mat.set(null, 1 - k * k); }
    for (const q of this.rings.filter((v) => v.t > v.life)) { this.group.remove(q.mesh); q.mat.dispose(); }
    this.rings = this.rings.filter((v) => v.t <= v.life);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.glow.update(dt);
    this.smoke.update(dt);
  }
}
