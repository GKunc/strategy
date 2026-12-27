import * as THREE from 'three';
import { groundHeight, HALF } from '../sim/map';
import { Squad, Structure, World } from '../sim/world';
import { Ambience } from './ambience';
import { Fog } from './fog';
import { Glowmap, nightAt, Quality, setupLook, SUN_COLOR, U } from './look';
import { Post } from './post';
import { FOE, GOLD, OWN, PALE, ringGeo, ringMat, RingMat } from './rings';
import { buildEnv, buildSky } from './sky';
import { buildTerrain } from './terrain';
import { Soldiers } from './soldiers';
import { Structures } from './structures';
import { Fx } from './fx';
import { STRUCT_HEIGHT } from './buildingModels';

export type { Quality };

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(38, 1, 1, 1100);
  readonly fog: Fog; readonly soldiers: Soldiers; readonly structs: Structures; readonly fx: Fx;
  private sun = new THREE.DirectionalLight(SUN_COLOR, 7.4);
  private post: Post | null = null; private glowmap: Glowmap; private air: Ambience;
  tx = 0; tz = 0; dist = 74; yaw = 0; time = 0;
  private gx = 0; private gz = 0; private gd = 74; private gy = 0; // cele wygładzania
  /** gdy karta nie nadąża, obraz liczy się w mniejszej rozdzielczości */
  adaptive = true; private res = 1; private slow = 0; private frames = 0;
  private rings: THREE.InstancedMesh; private ringN = 0;
  private stRing: THREE.Mesh; private stMat: RingMat;
  readonly target: THREE.Mesh; private targetMat: RingMat; private marks: { m: THREE.Mesh; mat: RingMat; t: number }[] = [];
  private markGeo = ringGeo(0.5, 1.1, 32);
  W = 1; H = 1;
  private M = new THREE.Matrix4(); private V = new THREE.Vector3();

  constructor(readonly canvas: HTMLCanvasElement, readonly w: World, readonly player: 0 | 1, readonly quality: Quality) {
    const high = quality !== 'niska';
    setupLook(w.factions);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !high, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.enabled = high;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.fog = new Fog(w, player);
    U.uFow.value = this.fog.tex;
    this.glowmap = new Glowmap(w, (x, z) => this.fog.explored(x, z));
    // cień jest chłodny, światło ciepłe
    if (high) {
      this.scene.environment = buildEnv(this.renderer);
      this.scene.environmentIntensity = 0.62;
      this.scene.add(new THREE.HemisphereLight(0x9db4e0, 0x6b4a30, 0.55));
      this.post = new Post(this.renderer, quality);
    } else this.scene.add(new THREE.HemisphereLight(0xa9b6d8, 0x7a5a3c, 2.3));
    this.sun.castShadow = high;
    const ms = quality === 'wysoka' ? 3072 : 1536;
    this.sun.shadow.mapSize.set(ms, ms);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.12;
    this.sun.shadow.radius = 2.2;
    this.scene.add(this.sun, this.sun.target, buildSky(), buildTerrain(w.map, quality));
    this.structs = new Structures(w, this.fog, player, quality);
    this.soldiers = new Soldiers(w, this.fog, player, quality);
    this.fx = new Fx(w, this.fog, quality);
    this.air = new Ambience(w, quality);
    this.scene.add(this.structs.group, this.soldiers.group, this.fx.group, this.air.group);

    this.rings = new THREE.InstancedMesh(ringGeo(0.62, 1.16, 28), ringMat(0.62, 1.16, 0xffffff), 700);
    this.rings.setColorAt(0, new THREE.Color(1, 1, 1));
    this.rings.frustumCulled = false;
    this.rings.renderOrder = 3;
    this.scene.add(this.rings);
    this.stMat = ringMat(0.86, 1.06, OWN);
    this.stRing = new THREE.Mesh(ringGeo(0.86, 1.06, 72), this.stMat);
    this.stRing.renderOrder = 3;
    this.scene.add(this.stRing);
    this.targetMat = ringMat(0, 1.12, GOLD, { ticks: 48, depthTest: false, fill: 0.2 });
    this.target = new THREE.Mesh(ringGeo(0.001, 1.12, 72), this.targetMat);
    this.target.renderOrder = 8;
    this.target.visible = false;
    this.scene.add(this.target);
    const h = w.sites[player];
    this.jump(h.x * 0.86, h.z * 0.86);
    this.yaw = this.gy = player === 0 ? 0 : Math.PI;
    this.resize();
  }

  resize() {
    const p = this.canvas.parentElement!;
    this.W = p.clientWidth || innerWidth;
    this.H = p.clientHeight || innerHeight;
    const cap = this.quality === 'wysoka' ? 1.75 : this.quality === 'srednia' ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * this.res);
    this.renderer.setSize(this.W, this.H, false);
    this.post?.resize(this.renderer.domElement.width, this.renderer.domElement.height);
    this.cam.aspect = this.W / this.H;
    this.cam.fov = this.W < this.H ? 52 : 38;
    this.cam.updateProjectionMatrix();
    this.fx.setHeight(this.renderer.domElement.height);
  }

  jump(x: number, z: number) { this.tx = this.gx = x; this.tz = this.gz = z; this.clamp(); }
  glide(x: number, z: number) { this.gx = x; this.gz = z; this.clamp(); }
  private clamp() { const L = HALF - 14; this.gx = Math.max(-L, Math.min(L, this.gx)); this.gz = Math.max(-L, Math.min(L, this.gz)); }
  /** przesuwa kamerę względem ekranu */
  pan(rx: number, ry: number) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.gx += rx * c + ry * s;
    this.gz += -rx * s + ry * c;
    this.clamp();
  }
  zoom(k: number) { this.gd = Math.max(11, Math.min(128, this.gd * k)); }
  rotate(a: number) { this.gy += a; }
  get zoomLevel() { return this.dist; }

  private place(dt: number) {
    const k = 1 - Math.exp(-dt * 14);
    this.tx += (this.gx - this.tx) * k;
    this.tz += (this.gz - this.tz) * k;
    this.dist += (this.gd - this.dist) * (1 - Math.exp(-dt * 9));
    this.yaw += (this.gy - this.yaw) * k;
    // z daleka widok z góry, z bliska kamera schodzi do żołnierzy i pokazuje horyzont
    const z = Math.min(1, Math.max(0, (this.dist - 11) / 117)), pitch = 0.2 + 0.86 * Math.pow(z, 0.52);
    const near = 1 - Math.min(1, Math.max(0, (this.dist - 11) / 45));
    const ty = Math.max(0, groundHeight(this.w.map, this.tx, this.tz) * (0.5 + 0.5 * near)) + near * 2.2;
    const sh = this.fx.shake, r = Math.cos(pitch) * this.dist;
    this.cam.position.set(this.tx + Math.sin(this.yaw) * r + (Math.random() - 0.5) * sh, ty + Math.sin(pitch) * this.dist + (Math.random() - 0.5) * sh, this.tz + Math.cos(this.yaw) * r);
    this.cam.position.y = Math.max(this.cam.position.y, groundHeight(this.w.map, this.cam.position.x, this.cam.position.z) + 1.6);
    this.cam.lookAt(this.tx, ty + 1, this.tz);
    this.cam.updateMatrixWorld();
    U.uFocus.value.set(this.tx, ty + 1.5, this.tz, 1);
    const S = Math.min(105, 32 + this.dist * 0.72), c = this.sun.shadow.camera;
    if (Math.abs(c.right - S) > 4) { c.left = c.bottom = -S; c.right = c.top = S; c.near = 10; c.far = 420; c.updateProjectionMatrix(); }
    const q = 2, fx = -Math.sin(this.yaw) * S * 0.28, fz = -Math.cos(this.yaw) * S * 0.28; // cienie sięgają głębiej w kadr
    const sx = Math.round((this.tx + fx) / q) * q, sz = Math.round((this.tz + fz) / q) * q;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.copy(U.uSun.value).multiplyScalar(190).add(this.sun.target.position);
  }

  /** punkt na ziemi pod wskaźnikiem oraz trafiona budowla */
  pick(sx: number, sy: number): { x: number; z: number; st: Structure | null; plot: { site: number; plot: number } | null } | null {
    const v = this.V.set((sx / this.W) * 2 - 1, -(sy / this.H) * 2 + 1, 0.5).unproject(this.cam).sub(this.cam.position).normalize();
    const o = this.cam.position, m = this.w.map;
    let t = Math.max(0, (o.y - 28) / Math.max(0.05, -v.y)), st: Structure | null = null;
    for (let i = 0; i < 700; i++) {
      const x = o.x + v.x * t, y = o.y + v.y * t, z = o.z + v.z * t, g = groundHeight(m, x, z);
      if (!st) {
        for (const s of this.w.structs) {
          if (s.dead || y > g + (STRUCT_HEIGHT[s.def.fn] ?? 6) || (s.team !== this.player && !this.fog.explored(s.x, s.z))) continue;
          // dwór jest szeroki tylko u podstawy, wyżej ma wąską wieżę
          const slim = s.def.fn === 'keep' && y > g + 6.5 ? -3.8 : 0;
          if (this.w.distTo(s, x, z) < slim) { st = s; break; }
        }
      }
      if (y <= g || t > 480) {
        let plot: { site: number; plot: number } | null = null;
        for (const s of this.w.sites) s.plots.forEach((p, k) => { if (!s.slots[k] && Math.hypot(p.x - x, p.z - z) < 5) plot = { site: s.id, plot: k }; });
        return { x, z, st, plot };
      }
      t += Math.max(0.35, Math.min(2, (y - g) * 0.12));
    }
    return null;
  }

  /** punkt na płaszczyźnie y=1 (dla ramki kamery na minimapie) */
  flatPick(sx: number, sy: number) {
    const v = this.V.set((sx / this.W) * 2 - 1, -(sy / this.H) * 2 + 1, 0.5).unproject(this.cam).sub(this.cam.position).normalize();
    const t = v.y < -0.02 ? Math.min(400, (this.cam.position.y - 1) / -v.y) : 400;
    return { x: this.cam.position.x + v.x * t, z: this.cam.position.z + v.z * t };
  }

  project(x: number, y: number, z: number): { x: number; y: number; ok: boolean } {
    const v = this.V.set(x, y, z).project(this.cam);
    return { x: ((v.x + 1) / 2) * this.W, y: ((1 - v.y) / 2) * this.H, ok: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.2 };
  }
  ground(x: number, z: number) { return groundHeight(this.w.map, x, z); }

  mark(x: number, z: number, attack: boolean) {
    const mat = ringMat(0.5, 1.1, attack ? FOE : OWN, { depthTest: false }), m = new THREE.Mesh(this.markGeo, mat);
    m.position.set(x, this.ground(x, z) + 0.3, z);
    m.renderOrder = 7;
    this.scene.add(m);
    this.marks.push({ m, mat, t: 0 });
  }

  drawRings(sel: Set<Squad>, hover: Squad | null, stSel: Structure | null, alpha: number) {
    this.ringN = 0;
    const C = new THREE.Color();
    const put = (x: number, z: number, r: number, c: number) => {
      if (this.ringN >= 700) return;
      this.M.makeScale(r, 1, r).setPosition(x, this.ground(x, z) + 0.18, z);
      this.rings.setMatrixAt(this.ringN, this.M);
      this.rings.setColorAt(this.ringN++, C.set(c));
    };
    const sq = (s: Squad, c: number) => { for (const m of s.men) put(m.px + (m.x - m.px) * alpha, m.pz + (m.z - m.pz) * alpha, s.def.rad * 1.5 + 0.1, c); };
    for (const s of sel) sq(s, OWN);
    if (hover && !sel.has(hover)) sq(hover, hover.team === this.player ? PALE : FOE);
    this.stRing.visible = !!stSel && !stSel.seg;
    if (stSel && !stSel.seg) {
      this.stRing.scale.setScalar(stSel.r * 1.3 + 0.4);
      this.stRing.position.set(stSel.x, this.ground(stSel.x, stSel.z) + 0.4, stSel.z);
      this.stMat.set(stSel.team === this.player ? OWN : FOE);
    }
    if (stSel?.rally) put(stSel.rally.x, stSel.rally.z, 1.6, GOLD);
    this.rings.count = this.ringN;
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }

  render(alpha: number, dt: number, simDt: number) {
    this.time += dt;
    this.place(dt);
    this.fog.update(dt);
    U.uTime.value = this.time;
    this.glowmap.update(dt);
    this.air.update(this.tx, this.ground(this.tx, this.tz), this.tz, this.dist);
    this.structs.update(simDt, this.time);
    this.soldiers.update(alpha, simDt, this.time);
    this.fx.update(simDt, alpha, this.time);
    for (const q of this.marks) { q.t += dt; const k = q.t / 0.5; q.m.scale.setScalar(2.6 - k * 1.9); q.mat.set(null, 1 - k); }
    for (const q of this.marks.filter((v) => v.t > 0.5)) { this.scene.remove(q.m); q.mat.dispose(); }
    this.marks = this.marks.filter((v) => v.t <= 0.5);
    if (this.post) {
      const n = nightAt(this.tx, this.tz);
      this.post.night += (n - this.post.night) * Math.min(1, dt * 2);
      this.post.far = Math.max(0, 1 - (this.dist - 11) / 26);
      this.post.render(this.scene, this.cam, this.time);
    } else this.renderer.render(this.scene, this.cam);
    this.pace(dt);
  }

  /** celowanie: złoto w zasięgu, czerwień poza nim */
  aimColor(ok: boolean) { this.targetMat.set(ok ? GOLD : FOE); }

  private pace(dt: number) {
    if (!this.adaptive || dt <= 0 || dt >= 0.1 && document.hidden) return;
    this.frames++;
    this.slow += dt;
    if (this.frames < 50) return;
    const avg = this.slow / this.frames;
    this.frames = this.slow = 0;
    if (avg > 0.03 && this.res > 0.55) { this.res = Math.max(0.55, this.res * (avg > 0.05 ? 0.75 : 0.87)); this.resize(); }
  }

  dispose() { this.post?.dispose(); this.scene.environment?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
