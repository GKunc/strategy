import * as THREE from 'three';

export interface Opt { rx?: number; ry?: number; rz?: number; part?: number; piv?: [number, number, number]; glow?: boolean; j?: number; /** liczba boków */ n?: number; /** drugi kolor co druga ćwiartka */ alt?: number; /** postrzępiony dół */ jag?: number; sx?: number; sy?: number; sz?: number }

/** rodzaj powierzchni wynika z koloru: 1 metal, 2 drewno, 3 kamień, 4 strzecha, 5 gont; 6 darń; reszta to tkanina i skóra */
const SURF = new Map<number, number>();
export function surf(kind: number, ...colors: number[]) { for (const c of colors) SURF.set(c, kind); }
surf(1, 0x9aa3a8, 0xd99a2b, 0xcfd6da);
surf(2, 0x7a5533, 0x5e4028, 0x92683f, 0x5b3e26, 0x5b4030, 0x4a3b34, 0x3a2f2c, 0x6d5a48, 0x8a735c, 0x4a4043, 0x3a3236, 0x6d5a42);
surf(3, 0x8b867c, 0x857d70, 0x9c8d72, 0x57525c, 0x4c4752, 0x4a4550, 0x6a6470, 0x4d4854, 0x3d3944, 0x7a746a, 0x6e685f);
surf(4, 0xb8924c, 0xcfa84e);
surf(5, 0x6b4a33);
surf(6, 0x7d7a34, 0x4b4650, 0x3f3b46);
surf(7, 0x8f999f, 0x6f6a86);

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), NN = new THREE.Vector3();
const cache = new Map<string, THREE.BufferGeometry>();
function prim(key: string, make: () => THREE.BufferGeometry, flat = false) {
  let g = cache.get(key);
  if (!g) {
    const m = make();
    g = m.index ? m.toNonIndexed() : m;
    if (flat || !g.getAttribute('normal')) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    cache.set(key, g);
  }
  return g;
}
/** obłe bryły dostają więcej boków, kanciaste (daszki, ostrza) zostają kanciaste */
const round = (seg: number) => (seg >= 7 ? Math.max(12, seg) : seg);

/** Składa model z prostych brył. Każda bryła ma kolor, część ciała (do animacji) i opcjonalny blask. */
export class MB {
  pos: number[] = []; col: number[] = []; part: number[] = []; piv: number[] = []; nor: number[] = []; srf: number[] = []; grain: number[] = [];
  gpos: number[] = []; gcol: number[] = [];
  /** liczba boków obłych brył z `loft`: mniej na słabszym sprzęcie, więcej na portretach */
  static sides = 9;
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
    const k = 1 + (this.rnd() - 0.5) * 2.4 * jit, n = g.getAttribute('normal'), kind = SURF.get(color) ?? 0;
    const sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1, off = this.rnd() * 9;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i) * sx, ly = p.getY(i) * sy, lz = p.getZ(i) * sz;
      V.fromBufferAttribute(p, i).applyMatrix4(M);
      pos.push(V.x * ca - V.z * sa + this.ox, V.y + this.oy, V.x * sa + V.z * ca + this.oz);
      C.set(color);
      if (!o.glow) C.multiplyScalar(k);
      col.push(C.r, C.g, C.b);
      if (o.glow) continue;
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      NN.set(nx / sx, ny / sy, nz / sz).normalize().applyQuaternion(Q);
      this.nor.push(NN.x * ca - NN.z * sa, NN.y, NN.x * sa + NN.z * ca);
      this.srf.push(kind);
      // słój biegnie wzdłuż dłuższego boku ścianki
      let u = ly, v = ax > az ? lz : lx, du = sy, dv = ax > az ? sz : sx;
      if (ay > ax && ay > az) { u = lx; v = lz; du = sx; dv = sz; }
      if (kind === 5) { if (ay > 0.05 && ay < 0.999 && ax < 0.1) { u = Math.hypot(ly, lz) * Math.sign(lz || 1); v = lx; } } else if (dv > du) { const t = u; u = v; v = t; }
      this.grain.push(u + off, v + off);
      this.part.push(o.part ?? 0);
      const q = o.piv;
      this.piv.push(q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0);
    }
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim('b', () => new THREE.BoxGeometry(1, 1, 1)), c, x, y, z, { ...o, sx: w, sy: h, sz: d });
  }
  cyl(rt: number, rb: number, h: number, seg: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim(`c${(rt / Math.max(rb, 0.001)).toFixed(2)}_${seg}`, () => new THREE.CylinderGeometry(rt / Math.max(rb, 0.001), 1, 1, round(seg)), seg < 5), c, x, y, z, { ...o, sx: rb, sy: h, sz: rb });
  }
  cone(r: number, h: number, seg: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim(`k${seg}`, () => new THREE.ConeGeometry(1, 1, round(seg)), seg < 7), c, x, y, z, { ...o, sx: r, sy: h, sz: r });
  }
  ball(r: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim('i0', () => new THREE.IcosahedronGeometry(1, 1)), c, x, y, z, { ...o, sx: r * (o?.sx ?? 1), sy: r * (o?.sy ?? 1), sz: r * (o?.sz ?? 1) });
  }
  ball1(r: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim('i1', () => new THREE.IcosahedronGeometry(1, 2)), c, x, y, z, { ...o, sx: r * (o?.sx ?? 1), sy: r * (o?.sy ?? 1), sz: r * (o?.sz ?? 1) });
  }
  /** drobiazg: koralik, kwiat, guz */
  bead(r: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return MB.sides > 12 ? this.ball(r, x, y, z, c, o) : this.add(prim('i-', () => new THREE.IcosahedronGeometry(1, 0)), c, x, y, z, { ...o, sx: r, sy: r, sz: r });
  }
  torus(r: number, t: number, x: number, y: number, z: number, c: number, o?: Opt) {
    return this.add(prim(`t${(t / r).toFixed(2)}`, () => new THREE.TorusGeometry(1, t / r, 6, 18)), c, x, y, z, { ...o, sx: r, sy: r, sz: r });
  }
  /** bryła obła z pierścieni [y, promień x, promień z, przesunięcie x, przesunięcie z], od dołu do góry */
  loft(rings: number[][], c: number, x = 0, y = 0, z = 0, o?: Opt) {
    const n = o?.n ?? MB.sides, pos: number[] = [], idx: number[][] = [[], []];
    rings.forEach(([h, rx, rz, dx = 0, dz = 0], i) => { for (let j = 0; j < n; j++) { const a = ((j + 0.5) / n) * Math.PI * 2; pos.push(Math.cos(a) * rx + dx, h + (i || !o?.jag ? 0 : j % 2 ? o.jag : -o.jag * 0.4), Math.sin(a) * rz + dz); } });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = i * n + j, b = i * n + k; idx[o?.alt === undefined ? 0 : Math.floor((j * 8) / n) % 2].push(a, a + n, b, b, a + n, b + n); }
    return this.skin(pos, idx[0].concat(idx[1]), [[c, idx[0].length], [o?.alt ?? c, idx[1].length]], x, y, z, o);
  }
  /** płat tkaniny: `f` zwraca punkt dla u, v z przedziału 0..1; ostatni rząd może mieć kolor lamówki */
  sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], c: number, trim = c, o?: Opt) {
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) pos.push(...f(j / nu, i / nv));
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    return this.skin(pos, idx, [[c, (nv - 1) * nu * 6], [trim, nu * 6]], 0, 0, 0, o);
  }
  /** gładki wąż wzdłuż punktów [x, y, z, promień]; `belly` maluje spód, czyli stronę wskazaną przez `front` */
  tube(pts: number[][], steps: number, n: number, c: number, belly: number, front: [number, number, number], o?: Opt) {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), F = new THREE.Vector3(...front), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();
    const pos: number[] = [], idx: number[][] = [[], []];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, q = t * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(q)), f = q - k, r = pts[k][3] + (pts[k + 1][3] - pts[k][3]) * f * f * (3 - 2 * f);
      cv.getPoint(t, P); cv.getTangent(t, T);
      A.copy(F).addScaledVector(T, -F.dot(T)).normalize();
      B.crossVectors(T, A);
      for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r * 0.92; pos.push(P.x + A.x * u + B.x * v, P.y + A.y * u + B.y * v, P.z + A.z * u + B.z * v); }
    }
    for (let i = 0; i < steps; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = i * n + j, b = i * n + k; idx[Math.min(j, n - 1 - j) < n * 0.17 ? 1 : 0].push(a, b, a + n, b, b + n, a + n); }
    return this.skin(pos, idx[0].concat(idx[1]), [[c, idx[0].length], [belly, idx[1].length]], 0, 0, 0, o);
  }
  /** wspólne normalne, potem podział na kolory */
  private skin(pos: number[], idx: number[], cols: [number, number][], x: number, y: number, z: number, o?: Opt) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    let at = 0;
    for (const [c, n] of cols) {
      if (!n) continue;
      g.setIndex(idx.slice(at, at + n));
      this.add(g.toNonIndexed(), c, x, y, z, o);
      at += n;
    }
    return this;
  }
  /** płaski kształt o grubości t, w płaszczyźnie xy: ostrza, zęby korony, znaki na tarczach */
  plate(pts: [number, number][], t: number, c: number, x: number, y: number, z: number, o?: Opt) {
    return this.add(prim('p' + t + pts.join(), () => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); g.deleteAttribute('uv'); return g; }, true), c, x, y, z, o);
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
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.srf, 1));
    g.setAttribute('aGrain', new THREE.Float32BufferAttribute(this.grain, 2));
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
