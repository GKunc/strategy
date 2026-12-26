import * as THREE from 'three';
import { mulberry } from '../sim/map';
import { dress, Quality, surface, SURF_COLOR, SURF_NORMAL, SURF_PARS, SURF_SURF, SURF_VERT, SURF_VERT_PARS } from './look';
import { MB } from './mb';
import { grassTex, leafTex, needleTex } from './textures';

// Drzewa z kart liści: normalne ułożone jak na kuli dają miękkie, pełne korony.

interface Blob { x: number; y: number; z: number; r: number; sy?: number; n: number }
interface TreeDef { wood: (m: MB) => void; blobs?: Blob[]; card?: number; needles?: boolean; colors: number[] }

const LEAVES: Record<string, TreeDef> = {
  zlota: { // brzoza
    wood: (m) => {
      m.beam([0, 0, 0], [0.12, 3.4, 0], 0.17, 0xddd8cb, { tip: 0.7, seg: 7 });
      m.beam([0.12, 3.3, 0], [0.05, 6.4, 0.1], 0.12, 0xcfc8b8, { tip: 0.3, seg: 6 });
      for (const [y, r] of [[0.7, 0.18], [1.5, 0.17], [2.2, 0.16], [2.9, 0.15]]) m.cyl(r, r, 0.1, 7, 0.04 + y * 0.02, y, 0, 0x2c2826);
      m.beam([0.1, 2.7, 0], [1.1, 4.3, 0.5], 0.07, 0xcfc8b8, { tip: 0.4 });
      m.beam([0.1, 3.1, 0], [-1.0, 4.7, -0.4], 0.07, 0xcfc8b8, { tip: 0.4 });
    },
    blobs: [{ x: 0, y: 5.6, z: 0, r: 1.35, sy: 1.5, n: 26 }, { x: 0.9, y: 4.2, z: 0.5, r: 1.05, n: 15 }, { x: -0.9, y: 4.5, z: -0.4, r: 1.1, n: 16 }, { x: 0.1, y: 3.5, z: -0.9, r: 0.85, n: 9 }],
    card: 1.35, colors: [0xf5b01e, 0xeea012, 0xffc83a, 0xe08a10],
  },
  klon: {
    wood: (m) => {
      const b = 0x3a2f2c;
      m.beam([0, -0.1, 0], [0.1, 2.0, 0.05], 0.3, b, { tip: 0.7, seg: 7 });
      m.beam([0.1, 1.8, 0], [1.3, 3.7, 0.4], 0.17, b, { tip: 0.4 });
      m.beam([0.1, 1.9, 0], [-1.2, 3.8, -0.5], 0.17, b, { tip: 0.4 });
      m.beam([0.1, 1.9, 0], [0.1, 4.3, 1.0], 0.15, b, { tip: 0.4 });
      m.beam([0.1, 1.9, 0], [0.2, 4.4, -1.1], 0.15, b, { tip: 0.4 });
    },
    blobs: [{ x: 0, y: 4.7, z: 0, r: 1.75, sy: 0.85, n: 32 }, { x: 1.5, y: 3.8, z: 0.4, r: 1.15, sy: 0.8, n: 17 }, { x: -1.4, y: 3.9, z: -0.5, r: 1.2, sy: 0.8, n: 17 }, { x: 0.1, y: 3.9, z: 1.4, r: 1.05, sy: 0.8, n: 13 }, { x: 0.2, y: 4.0, z: -1.5, r: 1.05, sy: 0.8, n: 13 }],
    card: 1.45, colors: [0xc41a0c, 0xd93412, 0xa8120e, 0xe2561a],
  },
  dab: {
    wood: (m) => {
      const b = 0x4a3b34;
      m.beam([0, -0.1, 0], [0, 2.6, 0], 0.42, b, { tip: 0.7, seg: 8 });
      m.beam([0, 2.3, 0], [1.6, 4.4, 0.7], 0.22, b, { tip: 0.4 });
      m.beam([0, 2.4, 0], [-1.5, 4.6, 0.6], 0.22, b, { tip: 0.4 });
      m.beam([0, 2.4, 0], [-0.1, 5.0, -1.3], 0.22, b, { tip: 0.4 });
    },
    blobs: [{ x: 0, y: 5.9, z: 0, r: 2.1, sy: 0.85, n: 36 }, { x: 1.8, y: 4.7, z: 0.8, r: 1.45, sy: 0.85, n: 19 }, { x: -1.8, y: 4.9, z: 0.7, r: 1.45, sy: 0.85, n: 19 }, { x: -0.1, y: 5.0, z: -1.7, r: 1.5, sy: 0.85, n: 19 }],
    card: 1.7, colors: [0xd97a12, 0xc7620e, 0xe89a1c, 0xb84e10],
  },
  swierk: { wood: (m) => { m.beam([0, -0.1, 0], [0, 7.4, 0], 0.24, 0x4a3b34, { tip: 0.15, seg: 6 }); }, needles: true, colors: [0x2f5a2c, 0x28502e, 0x3a6632, 0x254a34] },
  // nocna strona: fiolet i turkus zamiast złota
  mroczna: {
    wood: (m) => {
      const b = 0x3a3236;
      m.beam([0, -0.1, 0], [0.2, 2.4, 0.05], 0.3, b, { tip: 0.6, seg: 7 });
      m.beam([0.2, 2.2, 0], [1.2, 4.0, 0.5], 0.16, b, { tip: 0.4 });
      m.beam([0.2, 2.3, 0], [-1.1, 4.3, -0.5], 0.16, b, { tip: 0.4 });
    },
    blobs: [{ x: 0, y: 4.8, z: 0, r: 1.6, sy: 0.95, n: 26 }, { x: 1.3, y: 4.0, z: 0.5, r: 1.05, n: 14 }, { x: -1.2, y: 4.3, z: -0.5, r: 1.15, n: 15 }],
    card: 1.45, colors: [0x6a4cc0, 0x3f7fa8, 0x7a4aa8, 0x2f9a94],
  },
  krzak: { wood: () => undefined, blobs: [{ x: 0, y: 0.55, z: 0, r: 1.0, sy: 0.7, n: 13 }, { x: 0.8, y: 0.4, z: 0.4, r: 0.7, sy: 0.7, n: 7 }], card: 1.0, colors: [0xb8641a, 0x8a7a2a, 0xa83a14, 0xc88a22] },
};
export type TreeKind = keyof typeof LEAVES | 'martwe';

/** karty liści: pozycja, normalna, uv i zacieniony kolor */
function cards(def: TreeDef, density: number): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], UV: number[] = [], C: number[] = [], r = mulberry(def.blobs?.length ?? 3);
  const u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3();
  const quad = (w: number, h: number, shade: (y: number) => number, norm: (p: THREE.Vector3) => THREE.Vector3) => {
    const K = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of K) {
      q.copy(c).addScaledVector(u, a * w).addScaledVector(v, b * h);
      P.push(q.x, q.y, q.z);
      const m = norm(q);
      N.push(m.x, m.y, m.z);
      UV.push((a + 1) / 2, (b + 1) / 2);
      const s = shade(q.y);
      C.push(s, s, s);
    }
  };
  if (def.needles) {
    const L = density < 0.8 ? 6 : 8;
    for (let k = 0; k < L; k++) {
      const f = k / (L - 1), y = 1.0 + f * 6.0, R = 2.25 * Math.pow(1 - f, 0.85) + 0.42, m = Math.max(5, Math.round((9 - f * 3) * density));
      for (let i = 0; i < m; i++) {
        const a = (i / m) * 6.283 + k * 0.9 + r() * 0.3, dx = Math.cos(a), dz = Math.sin(a), drop = 0.32 + 0.25 * (1 - f);
        v.set(dx, -drop, dz).normalize();
        u.set(-dz, 0.12 * (r() - 0.5), dx).normalize();
        c.set(dx * R * 0.5, y - drop * R * 0.5 + 0.12, dz * R * 0.5);
        quad(R * 0.46 + 0.2, R * 0.56, () => 0.5 + 0.55 * f, (p) => t.set(p.x * 0.8, 0.9, p.z * 0.8).normalize());
      }
    }
  } else {
    const top = Math.max(...def.blobs!.map((b) => b.y + b.r)), low = Math.min(...def.blobs!.map((b) => b.y - b.r)), mid = (top + low) / 2;
    for (const b of def.blobs!) for (let i = 0, cnt = Math.max(4, Math.round(b.n * density)); i < cnt; i++) {
      const z = 1 - (2 * (i + 0.5)) / cnt, a = i * 2.39996 + r(), s = Math.sqrt(1 - z * z), d = 0.62 + r() * 0.42, sy = b.sy ?? 1;
      n.set(s * Math.cos(a), z, s * Math.sin(a));
      c.set(b.x + n.x * b.r * d, b.y + n.y * b.r * d * sy, b.z + n.z * b.r * d);
      t.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5).add(n).normalize();
      u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(t).normalize();
      v.crossVectors(t, u);
      const w = def.card! * (0.42 + r() * 0.2) / Math.sqrt(density);
      quad(w, w, (y) => 0.42 + 0.68 * Math.max(0, Math.min(1, (y - low) / (top - low))) * (0.85 + r() * 0.2), (p) => q.set(p.x - b.x * 0.4, (p.y - mid) * 0.8 + 0.7, p.z - b.z * 0.4).normalize().clone());
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere();
  return g;
}

const LEAF_ALPHA = `
  { vec2 du = fwidth(vMapUv) * 256.0; diffuseColor.a *= 1.0 + clamp(log2(max(1.0, max(du.x, du.y))), 0.0, 4.0) * 0.32; }`;

/** korony między kamerą a środkiem kadru rozpływają się, żeby nie zasłaniały walki */
const SEE_PARS = 'uniform vec4 uFocus;';
const SEE = `
  { vec3 sa = vWp - cameraPosition, sb = uFocus.xyz - cameraPosition; float sl = length(sb), st = dot(sa, sb) / (sl * sl), sr = length(sa - sb * st) / (sl * max(st, 0.05));
    float hide = (1.0 - smoothstep(0.15, 0.36, sr)) * (1.0 - smoothstep(0.7, 0.86, st)) * uFocus.w;
    hide = max(hide, 1.0 - smoothstep(3.0, 8.0, length(sa)));
    if (hide > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) + 0.002) discard; }`;

export interface Spot { m: THREE.Matrix4; kind: TreeKind; tint?: number }

export function buildFoliage(q: Quality, spots: Spot[], grass: { m: THREE.Matrix4; c: THREE.Color }[]): THREE.Group {
  const g = new THREE.Group(), low = q === 'niska', dens = low ? 0.55 : q === 'srednia' ? 0.8 : 1;
  const wood = dress(surface(q, { vertexColors: true }), { key: 'wood', fow: true, vertPars: SURF_VERT_PARS, vert: SURF_VERT, pars: SURF_PARS + SEE_PARS, color: SURF_COLOR + SEE, surf: SURF_SURF, normal: SURF_NORMAL });
  const mk = (tex: THREE.Texture, glow: string, sway: number, key: string) => {
    const m = dress(surface(q, { map: tex, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.6 }), {
      key, fow: true,
      vert: `{ vec3 wq = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float sw = ${sway.toFixed(3)} * max(0.0, transformed.y); transformed.x += sin(uTime * 1.5 + wq.x * 0.21 + wq.z * 0.13 + transformed.y * 0.4) * sw; transformed.z += cos(uTime * 1.2 + wq.x * 0.17) * sw * 0.7; }`,
      pars: SEE_PARS, color: LEAF_ALPHA + SEE,
      // karty mają normalne korony, więc tył karty nie może jej odwracać
      normal: 'normal = normalize(vNormal);',
      out: glow,
    });
    if (!low) (m as THREE.MeshStandardMaterial).alphaToCoverage = true;
    return m;
  };
  // światło przechodzące przez liście, gdy patrzy się pod słońce
  const back = `{ vec3 vd = normalize(vWp - cameraPosition); float bl = 0.10 + 0.55 * pow(max(dot(vd, uSun), 0.0), 2.0); c += diffuseColor.rgb * vec3(1.3, 0.85, 0.45) * bl * (1.0 - nt); }`;
  const leafM = mk(leafTex(), back, 0.012, 'leaf'), needleM = mk(needleTex(), '', 0.006, 'needle'), grassM = mk(grassTex(), back.replace('0.10', '0.02').replace('0.55', '0.22'), 0.09, 'grass');
  // ---- drzewa, w kawałkach mapy, żeby poza kadrem nic nie kosztowały ----
  const S = 70, by = new Map<string, Spot[]>();
  for (const s of spots) {
    const e = s.m.elements, k = `${s.kind}|${Math.floor(e[12] / S)}|${Math.floor(e[14] / S)}`;
    let l = by.get(k);
    if (!l) by.set(k, (l = []));
    l.push(s);
  }
  const geo = new Map<string, { wood: THREE.BufferGeometry | null; leaves: THREE.BufferGeometry | null }>();
  const rnd = mulberry(64), col = new THREE.Color();
  for (const [k, l] of by) {
    const kind = k.split('|')[0];
    let G = geo.get(kind);
    if (!G) {
      const def = LEAVES[kind], m = new MB();
      if (def) def.wood(m); else dead(m);
      G = { wood: m.pos.length ? m.geometry() : null, leaves: def ? cards(def, dens) : null };
      geo.set(kind, G);
    }
    if (G.wood) {
      const im = new THREE.InstancedMesh(G.wood, wood, l.length);
      l.forEach((s, i) => im.setMatrixAt(i, s.m));
      im.castShadow = im.receiveShadow = true;
      g.add(im);
    }
    if (G.leaves) {
      const def = LEAVES[kind], im = new THREE.InstancedMesh(G.leaves, def.needles ? needleM : leafM, l.length);
      l.forEach((s, i) => { im.setMatrixAt(i, s.m); im.setColorAt(i, col.set(s.tint ?? def.colors[(rnd() * def.colors.length) | 0]).multiplyScalar(1.25 + rnd() * 0.5)); });
      im.castShadow = true;
      im.receiveShadow = !low;
      g.add(im);
    }
  }
  // ---- trawa ----
  const gg = new THREE.BufferGeometry(), P: number[] = [], N: number[] = [], UV: number[] = [], C: number[] = [];
  for (let k = 0; k < (low ? 2 : 3); k++) {
    const a = (k * Math.PI) / (low ? 2 : 3), x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62;
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { P.push(x * s, t * 0.95, z * s); N.push(0, 1, 0); UV.push((s + 1) / 2, t); C.push(1, 1, 1); }
  }
  gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  gg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  gg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  gg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const gb = new Map<string, typeof grass>();
  for (const s of grass) { const e = s.m.elements, k = `${Math.floor(e[12] / 56)}|${Math.floor(e[14] / 56)}`; let l = gb.get(k); if (!l) gb.set(k, (l = [])); l.push(s); }
  for (const l of gb.values()) {
    const im = new THREE.InstancedMesh(gg, grassM, l.length);
    l.forEach((s, i) => { im.setMatrixAt(i, s.m); im.setColorAt(i, s.c); });
    im.receiveShadow = !low;
    g.add(im);
  }
  return g;
}

function dead(m: MB) {
  const b = 0x3a3236;
  m.beam([0, -0.1, 0], [0.2, 3.2, 0.1], 0.32, b, { tip: 0.6, seg: 7 });
  m.beam([0.2, 3, 0.1], [1.4, 5, 0.5], 0.17, b, { tip: 0.25 });
  m.beam([1.0, 4.3, 0.36], [2.0, 5.0, -0.2], 0.07, b, { tip: 0.2 });
  m.beam([0.2, 3.1, 0.1], [-0.8, 5.4, -0.4], 0.19, b, { tip: 0.25 });
  m.beam([0.1, 2.1, 0], [-1.3, 3.3, 0.6], 0.13, b, { tip: 0.2 });
  m.beam([-0.8, 2.85, 0.36], [-1.5, 4.1, 0.1], 0.06, b, { tip: 0.2 });
  m.beam([0.1, 2.5, 0], [0.5, 3.8, -1.3], 0.12, b, { tip: 0.2 });
  m.beam([-0.4, 4.4, -0.2], [0.3, 5.8, -0.6], 0.09, b, { tip: 0.2 });
  m.beam([-0.6, 4.9, -0.3], [-1.5, 6.1, -0.1], 0.07, b, { tip: 0.2 });
}
