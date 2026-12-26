import * as THREE from 'three';
import { groundHeight, HALF } from '../sim/map';
import { Squad, Structure, World } from '../sim/world';
import { Fog, fogUniform } from './fog';
import { buildTerrain } from './terrain';
import { Soldiers } from './soldiers';
import { Structures } from './structures';
import { Fx } from './fx';
import { STRUCT_HEIGHT } from './buildingModels';

export type Quality = 'niska' | 'srednia' | 'wysoka';

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(38, 1, 1, 520);
  readonly fog: Fog; readonly soldiers: Soldiers; readonly structs: Structures; readonly fx: Fx;
  private sun = new THREE.DirectionalLight(0xffe2b0, 3.1);
  private tickTerrain: (t: number) => void;
  tx = 0; tz = 0; dist = 82; yaw = 0; time = 0;
  private gx = 0; private gz = 0; private gd = 82; private gy = 0; // cele wygładzania
  private rings: THREE.InstancedMesh; private ringN = 0;
  private stRing: THREE.Mesh;
  readonly target: THREE.Mesh; private marks: { m: THREE.Mesh; t: number }[] = [];
  W = 1; H = 1;
  private M = new THREE.Matrix4(); private V = new THREE.Vector3();

  constructor(readonly canvas: HTMLCanvasElement, readonly w: World, readonly player: 0 | 1, readonly quality: Quality) {
    const high = quality !== 'niska';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: high, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = high;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.fog = new Fog(w, player);
    fogUniform.value = this.fog.tex;
    const nav = w.teams[player].faction === 1;
    const sky = nav ? 0x2c2a36 : 0x57584f;
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(sky, 150, 330);
    this.scene.add(new THREE.HemisphereLight(nav ? 0xb4b8dc : 0xcfdcf0, nav ? 0x4a4440 : 0x6b5a3c, 1.55));
    if (nav) this.sun.color.set(0xe6d6e4);
    this.sun.castShadow = high;
    const ms = quality === 'wysoka' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(ms, ms);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.35;
    this.scene.add(this.sun, this.sun.target);
    const t = buildTerrain(w.map, w.factions, quality === 'wysoka');
    this.tickTerrain = t.tick;
    this.scene.add(t.group);
    this.structs = new Structures(w, this.fog, player);
    this.soldiers = new Soldiers(w, this.fog, player);
    this.fx = new Fx(w, this.fog, high);
    this.scene.add(this.structs.group, this.soldiers.group, this.fx.group);

    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.78, 1, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), 700);
    this.rings.setColorAt(0, new THREE.Color(1, 1, 1));
    this.rings.frustumCulled = false;
    this.rings.renderOrder = 3;
    this.scene.add(this.rings);
    this.stRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    this.stRing.renderOrder = 3;
    this.scene.add(this.stRing);
    this.target = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc44a, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
    this.target.add(new THREE.Mesh(new THREE.CircleGeometry(0.9, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc44a, transparent: true, opacity: 0.16, depthTest: false })));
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
    const cap = this.quality === 'wysoka' ? 2 : this.quality === 'srednia' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
    this.renderer.setSize(this.W, this.H, false);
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
  zoom(k: number) { this.gd = Math.max(26, Math.min(128, this.gd * k)); }
  rotate(a: number) { this.gy += a; }
  get zoomLevel() { return this.dist; }

  private place(dt: number) {
    const k = 1 - Math.exp(-dt * 14);
    this.tx += (this.gx - this.tx) * k;
    this.tz += (this.gz - this.tz) * k;
    this.dist += (this.gd - this.dist) * (1 - Math.exp(-dt * 9));
    this.yaw += (this.gy - this.yaw) * k;
    const pitch = 0.72 + 0.34 * Math.min(1, Math.max(0, (this.dist - 26) / 90));
    const ty = Math.max(0, groundHeight(this.w.map, this.tx, this.tz) * 0.5);
    const sh = this.fx.shake, r = Math.cos(pitch) * this.dist;
    this.cam.position.set(this.tx + Math.sin(this.yaw) * r + (Math.random() - 0.5) * sh, ty + Math.sin(pitch) * this.dist + (Math.random() - 0.5) * sh, this.tz + Math.cos(this.yaw) * r);
    this.cam.lookAt(this.tx, ty + 1, this.tz);
    this.cam.updateMatrixWorld();
    const S = Math.min(105, 32 + this.dist * 0.72), c = this.sun.shadow.camera;
    if (Math.abs(c.right - S) > 4) { c.left = c.bottom = -S; c.right = c.top = S; c.near = 10; c.far = 320; c.updateProjectionMatrix(); }
    const q = 2;
    const sx = Math.round(this.tx / q) * q, sz = Math.round(this.tz / q) * q;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx - 78, 96, sz + 52);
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
    const m = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: attack ? 0xff5a3a : 0x9be07a, transparent: true, depthTest: false }));
    m.position.set(x, this.ground(x, z) + 0.3, z);
    m.renderOrder = 7;
    this.scene.add(m);
    this.marks.push({ m, t: 0 });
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
    for (const s of sel) sq(s, 0xaef08a);
    if (hover && !sel.has(hover)) sq(hover, hover.team === this.player ? 0xe6f5d8 : 0xff6a4a);
    this.stRing.visible = !!stSel && !stSel.seg;
    if (stSel && !stSel.seg) {
      this.stRing.scale.setScalar(stSel.r * 1.3 + 0.4);
      this.stRing.position.set(stSel.x, this.ground(stSel.x, stSel.z) + 0.4, stSel.z);
      (this.stRing.material as THREE.MeshBasicMaterial).color.set(stSel.team === this.player ? 0xaef08a : 0xff6a4a);
    }
    if (stSel?.rally) put(stSel.rally.x, stSel.rally.z, 1.6, 0xffc44a);
    this.rings.count = this.ringN;
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }

  render(alpha: number, dt: number, simDt: number) {
    this.time += dt;
    this.place(dt);
    this.fog.update(dt);
    this.tickTerrain(this.time);
    this.structs.update(simDt, this.time);
    this.soldiers.update(alpha, simDt, this.time);
    this.fx.update(simDt, alpha, this.time);
    for (const q of this.marks) { q.t += dt; const k = q.t / 0.5; q.m.scale.setScalar(2.6 - k * 1.9); (q.m.material as THREE.MeshBasicMaterial).opacity = 1 - k; }
    for (const q of this.marks.filter((v) => v.t > 0.5)) { this.scene.remove(q.m); q.m.geometry.dispose(); }
    this.marks = this.marks.filter((v) => v.t <= 0.5);
    this.renderer.render(this.scene, this.cam);
  }

  dispose() { this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
