import * as THREE from 'three';

export interface Opt { rx?: number; ry?: number; rz?: number; part?: number; piv?: [number, number, number]; glow?: boolean; j?: number; sx?: number; sy?: number; sz?: number }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const cache = new Map<string, THREE.BufferGeometry>();
function prim(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) { const m = make(); g = m.index ? m.toNonIndexed() : m; cache.set(key, g); }
  return g;
}

/** Składa model z prostych brył. Każda bryła ma kolor, część ciała (do animacji) i opcjonalny blask. */
export class MB {
  pos: number[] = []; col: number[] = []; part: number[] = []; piv: number[] = [];
  gpos: number[] = []; gcol: number[] = [];
  private seed = 1;
  /** przesunięcie wspólne dla kolejnych brył */
  ox = 0; oy = 0; oz = 0; oa = 0;

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  add(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, o: Opt = {}) {
    E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
    Q.setFromEuler(E);
    M.compose(V.set(x, y, z), Q, S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    const p = g.getAttribute('position');
    const ca = Math.cos(this.oa), sa = Math.sin(this.oa);
    const pos = o.glow ? this.gpos : this.pos, col = o.glow ? this.gcol : this.col;
    const jit = o.j ?? 0.07;
    let k = 1;
    for (let i = 0; i < p.count; i++) {
      if (i % 3 === 0) k = 1 + (this.rnd() - 0.5) * 2 * jit;
      V.fromBufferAttribute(p, i).applyMatrix4(M);
      const vx = V.x * ca - V.z * sa + this.ox, vz = V.x * sa + V.z * ca + this.oz;
      pos.push(vx, V.y + this.oy, vz);
      C.set(color).multiplyScalar(o.glow ? 1 : k);
      col.push(C.r, C.g, C.b);
      if (!o.glow) { this.part.push(o.part ?? 0); const q = o.piv; this.piv.push(q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0); }
    }
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim('b', () => new THREE.BoxGeometry(1, 1, 1)), c, x, y, z, { ...o, sx: w, sy: h, sz: d });
  }
  cyl(rt: number, rb: number, h: number, seg: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim(`c${(rt / Math.max(rb, 0.001)).toFixed(2)}_${seg}`, () => new THREE.CylinderGeometry(rt / Math.max(rb, 0.001), 1, 1, seg)), c, x, y, z, { ...o, sx: rb, sy: h, sz: rb });
  }
  cone(r: number, h: number, seg: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim(`k${seg}`, () => new THREE.ConeGeometry(1, 1, seg)), c, x, y, z, { ...o, sx: r, sy: h, sz: r });
  }
  ball(r: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim('i0', () => new THREE.IcosahedronGeometry(1, 0)), c, x, y, z, { ...o, sx: r * (o?.sx ?? 1), sy: r * (o?.sy ?? 1), sz: r * (o?.sz ?? 1) });
  }
  ball1(r: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim('i1', () => new THREE.IcosahedronGeometry(1, 1)), c, x, y, z, { ...o, sx: r * (o?.sx ?? 1), sy: r * (o?.sy ?? 1), sz: r * (o?.sz ?? 1) });
  }
  torus(r: number, t: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim(`t${(t / r).toFixed(2)}`, () => new THREE.TorusGeometry(1, t / r, 4, 10)), c, x, y, z, { ...o, sx: r, sy: r, sz: r });
  }
  /** belka między dwoma punktami */
  beam(a: [number, number, number], b: [number, number, number], r: number, c: number, o?: Opt & { seg?: number; tip?: number }) {
    const d = V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    return this.cyl(r * (o?.tip ?? 1), r, len, o?.seg ?? 5, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, c, { ...o, rx: e.x, ry: e.y, rz: e.z });
  }
  /** dach dwuspadowy: kalenica wzdłuż osi x */
  roof(w: number, h: number, d: number, x: number, y: number, z: number, c: number, o?: Opt) {
    const g = prim('roof', () => {
      const b = new THREE.BufferGeometry();
      const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], Cc = [0.5, 0, 0.5], D = [-0.5, 0, 0.5], R0 = [-0.5, 1, 0], R1 = [0.5, 1, 0];
      const t = [D, Cc, R1, D, R1, R0, B, A, R0, B, R0, R1, A, D, R0, Cc, B, R1, A, B, Cc, A, Cc, D];
      b.setAttribute('position', new THREE.Float32BufferAttribute(t.flat(), 3));
      return b;
    });
    return this.add(g, c, x, y, z, { ...o, sx: w, sy: h, sz: d });
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(this.piv, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  glowGeometry(): THREE.BufferGeometry | null {
    if (!this.gpos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.gpos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.gcol, 3));
    g.computeBoundingSphere();
    return g;
  }
}
