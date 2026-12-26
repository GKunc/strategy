import * as THREE from 'three';
import { groundHeight } from '../sim/map';
import { Structure, World } from '../sim/world';
import { BUILDING_MODELS } from './buildingModels';
import { Fog } from './fog';
import { FOE, GOLD, OWN, PALE, ringGeo, ringMat } from './rings';
import { dress, Quality, surface, SURF_COLOR, SURF_NORMAL, SURF_PARS, SURF_SURF, SURF_VERT, SURF_VERT_PARS } from './look';

interface View { root: THREE.Group; body: THREE.Group; door: THREE.Mesh | null; scaf: THREE.Mesh | null; rubble: THREE.Mesh | null; open: number; fall: number }

const geos = new Map<string, { g: THREE.BufferGeometry; glow: THREE.BufferGeometry | null }>();
function geo(key: string) {
  let v = geos.get(key);
  if (!v) { const m = BUILDING_MODELS[key](); v = { g: m.geometry(), glow: m.glowGeometry() }; geos.set(key, v); }
  return v;
}

export class Structures {
  readonly group = new THREE.Group();
  private views = new Map<Structure, View>();
  private falling: { v: View; t: number; st: Structure }[] = [];
  private mat: THREE.Material;
  private glow = dress(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'glow', glow: 3.4, fow: true, out: 'c *= (0.86 + 0.14 * sin(uTime * 9.0 + vWp.x * 3.1 + vWp.z * 1.7) * sin(uTime * 5.3 + vWp.y)) * mix(0.8, 1.35, nt);' });
  private flags: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial; site: number; ring: THREE.Mesh; rm: ReturnType<typeof ringMat> }[] = [];
  private plots: { mesh: THREE.Mesh; site: number; plot: number; ring: THREE.Mesh }[] = [];
  private ringMat = ringMat(3.4, 5.2, GOLD, { opacity: 0.6, ticks: 24 });
  hoverPlot: { site: number; plot: number } | null = null;

  constructor(private w: World, private fog: Fog, private player: 0 | 1, q: Quality) {
    this.mat = dress(surface(q, { vertexColors: true, envMapIntensity: 0.9 }), { key: 'wood', fow: true, vertPars: SURF_VERT_PARS, vert: SURF_VERT, pars: SURF_PARS, color: SURF_COLOR, surf: SURF_SURF, normal: SURF_NORMAL });
    const ring = ringGeo(3.4, 5.2, 48);
    for (const s of w.sites) {
      s.plots.forEach((p, i) => {
        const y = groundHeight(w.map, p.x, p.z);
        const m = this.mesh('plot');
        m.position.set(p.x, y, p.z);
        if (p.small) m.scale.setScalar(0.92);
        const r = new THREE.Mesh(ring, this.ringMat);
        r.position.set(p.x, y + 0.35, p.z);
        this.group.add(m, r);
        this.plots.push({ mesh: m, site: s.id, plot: i, ring: r });
      });
      if (s.kind === 'fortress') continue;
      const y = groundHeight(w.map, s.x, s.z);
      const k = s.kind === 'camp' ? 1.35 : 1;
      const p = this.mesh('pillar');
      p.position.set(s.x, y, s.z);
      p.scale.setScalar(k);
      const mat = dress(surface(q, { color: 0xcfc6b0, side: THREE.DoubleSide }), { key: 'flag', fow: true, vert: 'transformed.z += sin(uTime * 2.6 + position.x * 2.4 + position.y * 0.8) * 0.16 * (position.x + 0.85);' });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.6, 10, 8), mat);
      f.position.set(s.x, y + 3.2 * k, s.z);
      f.castShadow = true;
      const R = s.kind === 'camp' ? 13 : 9;
      const rm = ringMat(R - 1.5, R + 0.8, 0xffffff, { ticks: 60 });
      const rg = new THREE.Mesh(ringGeo(R - 1.5, R + 0.8, 72), rm);
      rg.renderOrder = 2;
      rg.position.set(s.x, y + 0.4, s.z);
      this.group.add(p, f, rg);
      this.flags.push({ mesh: f, mat, site: s.id, ring: rg, rm });
    }
  }

  private mesh(key: string) {
    const v = geo(key), m = new THREE.Mesh(v.g, this.mat);
    m.castShadow = m.receiveShadow = true;
    if (v.glow) m.add(new THREE.Mesh(v.glow, this.glow));
    return m;
  }

  private make(st: Structure): View {
    const root = new THREE.Group(), body = new THREE.Group();
    root.position.set(st.x, groundHeight(this.w.map, st.x, st.z) - 0.1, st.z);
    root.rotation.y = -st.ang;
    body.add(this.mesh(st.def.key));
    root.add(body);
    let door: THREE.Mesh | null = null, scaf: THREE.Mesh | null = null;
    if (st.def.fn === 'gate') { door = this.mesh(st.def.key.replace('gate', 'door')); body.add(door); }
    if (!st.seg && st.built < 1) { scaf = this.mesh('scaffold'); root.add(scaf); }
    this.group.add(root);
    return { root, body, door, scaf, rubble: null, open: 0, fall: 0 };
  }

  update(dt: number, time: number) {
    const live = new Set(this.w.structs);
    for (const st of this.w.structs) {
      let v = this.views.get(st);
      const seen = st.team === this.player || this.fog.explored(st.x, st.z);
      if (!v) { if (!seen) continue; v = this.make(st); this.views.set(st, v); }
      v.root.visible = seen;
      if (st.dead) { // zburzony odcinek wału
        v.fall = Math.min(1, v.fall + dt * 1.1);
        v.body.position.y = -v.fall * 8;
        v.body.rotation.x = v.fall * 0.14;
        v.body.visible = v.fall < 1;
        if (!v.rubble) { v.rubble = this.mesh('rubble'); v.rubble.scale.set(1.3, 1.1, 2.6); v.root.add(v.rubble); }
        v.rubble.visible = true;
        continue;
      }
      v.fall = 0;
      v.body.visible = true;
      if (v.rubble) v.rubble.visible = false;
      v.body.rotation.x = 0;
      const h = st.def.fn === 'farm' ? 4 : 7;
      v.body.position.y = st.built < 1 ? -(1 - st.built) * h : 0;
      if (v.scaf) { v.scaf.visible = st.built < 1; if (st.built >= 1) { v.root.remove(v.scaf); v.scaf = null; } }
      const s = st.level > 1 ? 1.12 : 1;
      if (!st.seg) v.body.scale.setScalar(v.body.scale.x + (s - v.body.scale.x) * Math.min(1, dt * 3));
      if (v.door) { v.open += (st.open - v.open) * Math.min(1, dt * 3); v.door.position.y = -v.open * 5.6; }
    }
    for (const [st, v] of this.views) {
      if (live.has(st)) continue;
      this.views.delete(st);
      if (v.scaf) v.root.remove(v.scaf);
      const r = this.mesh('rubble');
      r.scale.setScalar(st.def.fn === 'keep' ? 2.4 : 1);
      v.root.add(r);
      this.falling.push({ v, t: 0, st });
    }
    for (const f of this.falling) {
      f.t += dt;
      const h = f.st.def.fn === 'keep' ? 20 : 8;
      f.v.body.position.y -= dt * h * (0.3 + f.t);
      f.v.body.rotation.z = Math.min(0.2, f.t * 0.12);
      if (f.t > 2) f.v.body.visible = false;
      if (f.t > 14) f.v.root.position.y -= dt * 0.25;
    }
    for (const f of this.falling.filter((q) => q.t > 20)) this.group.remove(f.v.root);
    this.falling = this.falling.filter((q) => q.t <= 20);

    this.ringMat.set(null, 0.42 + 0.22 * Math.sin(time * 3));
    for (const p of this.plots) {
      const s = this.w.sites[p.site], empty = !s.slots[p.plot], ok = this.fog.explored(s.plots[p.plot].x, s.plots[p.plot].z);
      p.mesh.visible = empty && ok;
      p.ring.visible = empty && s.owner === this.player;
      const hov = this.hoverPlot && this.hoverPlot.site === p.site && this.hoverPlot.plot === p.plot;
      p.ring.scale.setScalar(hov ? 1.12 : 1);
    }
    for (const f of this.flags) {
      const s = this.w.sites[f.site];
      const own = s.owner === 2 ? 0xcfc6b0 : this.w.teams[s.owner].faction === 0 ? 0xb3231f : 0x1f8f8a;
      f.mat.color.lerp(new THREE.Color(own), Math.min(1, dt * 3));
      f.rm.set(s.owner === 2 ? PALE : s.owner === this.player ? OWN : FOE, s.contested ? 0.45 + 0.5 * Math.abs(Math.sin(time * 5)) : 0.4);
      f.ring.visible = this.fog.visible(s.x, s.z);
      const a = time * 0.4 + f.site;
      f.mesh.rotation.y = Math.PI / 4 + Math.sin(a) * 0.25;
      f.mesh.position.x = s.x + 0.9;
      f.mesh.position.z = s.z + 0.9;
    }
  }
}
