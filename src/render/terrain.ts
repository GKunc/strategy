import * as THREE from 'three';
import { CELL, FORDS, HALF, MapData, mulberry, N, noise, riverCenter, smooth, terrainHeight, toLA, WATER_Y, FORT_R } from '../sim/map';
import { withFog } from './fog';
import { MB } from './mb';
import { BUILDING_MODELS } from './buildingModels';

const col = (h: number) => new THREE.Color(h);

function roadDist(m: MapData, x: number, z: number): number {
  let best = 99;
  for (const r of m.roads) {
    for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
  }
  return best;
}

/** `blight(a)` mówi, jak bardzo ziemia jest skażona Nawią (0..1) */
export function buildTerrain(map: MapData, factions: [number, number], high: boolean): { group: THREE.Group; tick: (t: number) => void } {
  const group = new THREE.Group();
  const blight = (x: number, z: number) => {
    const { a } = toLA(x, z);
    const k = smooth(-30, 60, a + (noise(x * 0.05, z * 0.05) - 0.5) * 50);
    return factions[0] === 1 ? 1 - k : factions[1] === 1 ? k : 0;
  };

  // ---- grunt ----
  const pos: number[] = [], cols: number[] = [];
  const w = N + 1, H = map.heights;
  const G = { grass: col(0x6f8a3e), grass2: col(0x8c9a48), dry: col(0xa8944f), dirt: col(0x8a6b47), rock: col(0x7d786f), snow: col(0xb9b7b0), bed: col(0x5b5138), sand: col(0x9c8a5e), ash: col(0x5a5a5e), ash2: col(0x4c5248), dead: col(0x756a56), yard: col(0x9a7d55), nyard: col(0x514740) };
  const c = new THREE.Color(), t = new THREE.Color();
  const tri = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => {
    const P = [[ax, az], [bx, bz], [cx, cz]];
    const hs = P.map(([i, j]) => H[j * w + i]);
    const x = ((ax + bx + cx) / 3) * CELL - HALF, z = ((az + bz + cz) / 3) * CELL - HALF, h = (hs[0] + hs[1] + hs[2]) / 3;
    const slope = Math.max(...hs) - Math.min(...hs);
    const n = noise(x * 0.08 + 3, z * 0.08 + 7), n2 = noise(x * 0.5, z * 0.5);
    const b = blight(x, z);
    c.copy(G.grass).lerp(G.grass2, n).lerp(G.dry, smooth(0.62, 0.95, n2) * 0.5);
    t.copy(G.ash).lerp(G.ash2, n).lerp(G.dead, smooth(0.55, 0.95, n2) * 0.7);
    c.lerp(t, b);
    const rd = roadDist(map, x, z);
    c.lerp(t.copy(G.dirt).lerp(G.nyard, b * 0.6), (1 - smooth(1.6, 4.4, rd + (n2 - 0.5) * 2)) * 0.85);
    for (let k = 0; k < map.sites.length; k++) {
      const s = map.sites[k], d = Math.hypot(x - s.x, z - s.z), R = s.kind === 'fortress' ? FORT_R : s.r;
      const yard = s.kind === 'fortress' && factions[k] === 1 ? G.nyard : G.yard;
      c.lerp(yard, (1 - smooth(R - 6, R + 3, d + (n2 - 0.5) * 5)) * 0.62);
    }
    if (slope > 2.1) c.lerp(G.rock, smooth(2.1, 4, slope));
    if (h > 9) c.lerp(G.snow, smooth(11, 17, h) * 0.6);
    const { l, a } = toLA(x, z);
    const rv = Math.abs(a - riverCenter(l));
    if (rv < 14 && h < 1.1) c.lerp(h < WATER_Y ? G.bed : G.sand, h < WATER_Y ? 0.9 : smooth(1.1, 0, h) * 0.8);
    c.multiplyScalar(0.94 + n2 * 0.12);
    for (let q = 0; q < 3; q++) { pos.push(P[q][0] * CELL - HALF, hs[q], P[q][1] * CELL - HALF); cols.push(c.r, c.g, c.b); }
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { tri(i, j, i, j + 1, i + 1, j); tri(i + 1, j, i, j + 1, i + 1, j + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, withFog(new THREE.MeshLambertMaterial({ vertexColors: true })));
  ground.receiveShadow = true;
  group.add(ground);

  // ---- rzeka ----
  const time = { value: 0 };
  const wg = new THREE.PlaneGeometry(420, 40, 90, 10);
  wg.rotateX(-Math.PI / 2);
  const p = wg.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - riverCenter(p.getX(i)));
  const water = new THREE.Mesh(wg, withFog(new THREE.MeshPhongMaterial({ color: 0x3b6670, transparent: true, opacity: 0.8, shininess: 70, specular: 0x8a7a55, flatShading: true }), (s) => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += sin(position.x * 0.45 + uT * 1.7) * 0.09 + sin(position.z * 0.9 - uT * 1.1 + position.x * 0.2) * 0.07;');
  }, 'water'));
  water.position.y = WATER_Y;
  water.rotation.y = -Math.PI / 4;
  group.add(water);

  // ---- most ----
  const props = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  withFog(props);
  const bridge = new THREE.Mesh(BUILDING_MODELS.bridge().geometry(), props);
  bridge.rotation.y = Math.PI / 4;
  bridge.castShadow = bridge.receiveShadow = true;
  group.add(bridge);

  // ---- rośliny i głazy ----
  const rnd = mulberry(42);
  const lists: Record<string, THREE.Matrix4[]> = { pine: [], birch: [], dead: [], rock: [], reed: [], tuft: [], bush: [] };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const put = (k: string, x: number, z: number, s: number, dy = 0) => {
    M4.compose(new THREE.Vector3(x, terrainHeight(map, x, z) + dy, z), Q.setFromAxisAngle(Y, rnd() * 6.28), new THREE.Vector3(s, s * (0.85 + rnd() * 0.35), s));
    lists[k].push(M4.clone());
  };
  const tree = (x: number, z: number, s: number) => put(rnd() < blight(x, z) ? 'dead' : rnd() < 0.6 ? 'pine' : 'birch', x, z, s, -0.2);
  for (const f of map.forests) {
    const n = Math.round(f.r * f.r * 0.3);
    for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (f.r + 0.4); tree(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, 0.85 + rnd() * 0.55); }
  }
  for (const r of map.rocks) for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, d = r.r * (0.6 + rnd() * 0.55); put('rock', r.x + Math.cos(a) * d, r.z + Math.sin(a) * d, 0.8 + rnd() * 1.5); }
  for (let i = 0; i < 460; i++) {
    const e = 126 + rnd() * 12, s = (rnd() * 2 - 1) * 138;
    const side = i % 4, x = side === 0 ? e : side === 1 ? -e : s, z = side === 2 ? e : side === 3 ? -e : s;
    if (Math.abs(toLA(x, z).a - riverCenter(toLA(x, z).l)) > 12) tree(x, z, 0.9 + rnd() * 0.8);
  }
  for (let i = 0; i < 130; i++) {
    const l = (rnd() * 2 - 1) * 180, a = riverCenter(l) + (rnd() < 0.5 ? 1 : -1) * (7.5 + rnd() * 3.5);
    const x = (l + a) * Math.SQRT1_2, z = (l - a) * Math.SQRT1_2;
    if (Math.max(Math.abs(x), Math.abs(z)) > 130 || FORDS.some((f) => Math.abs(l - f) < 13) || Math.abs(l) < 9) continue;
    put('reed', x, z, 0.8 + rnd() * 0.6);
  }
  const openSpot = (x: number, z: number) => terrainHeight(map, x, z) > 0.6 && roadDist(map, x, z) > 3 && !map.sites.some((s) => Math.hypot(x - s.x, z - s.z) < (s.kind === 'fortress' ? FORT_R + 4 : s.r + 1));
  for (let i = 0; i < (high ? 2600 : 500); i++) { const x = (rnd() * 2 - 1) * 126, z = (rnd() * 2 - 1) * 126; if (openSpot(x, z)) put('tuft', x, z, 0.6 + rnd() * 0.7); }
  for (let i = 0; i < 170; i++) { const x = (rnd() * 2 - 1) * 126, z = (rnd() * 2 - 1) * 126; if (openSpot(x, z)) put(rnd() < 0.3 ? 'rock' : 'bush', x, z, 0.35 + rnd() * 0.4); }

  const T: Record<string, () => MB> = {
    pine: () => { const m = new MB(); m.cyl(0.2, 0.32, 2, 5, 0, 1, 0, 0x5b4030); m.cone(1.75, 2.6, 7, 0, 2.7, 0, 0x3f5e36, { j: 0.14 }); m.cone(1.4, 2.3, 7, 0, 4.1, 0, 0x48693b, { j: 0.14 }); m.cone(0.95, 2, 7, 0, 5.5, 0, 0x52763f, { j: 0.14 }); return m; },
    birch: () => { const m = new MB(); m.cyl(0.14, 0.24, 3.6, 5, 0, 1.8, 0, 0xddd8cb); m.box(0.4, 0.14, 0.3, 0, 1.3, 0, 0x33302c); m.box(0.36, 0.1, 0.3, 0, 2.3, 0, 0x33302c); m.ball1(1.35, 0, 4.3, 0, 0x8fa045, { sy: 1.15, j: 0.13 }); m.ball1(0.95, 0.75, 3.5, 0.4, 0xa3a44a, { j: 0.13 }); m.ball1(0.85, -0.6, 3.7, -0.5, 0xb59a3f, { j: 0.13 }); return m; },
    dead: () => { const m = new MB(); const b = 0x3f3638; m.beam([0, 0, 0], [0.2, 3.2, 0.1], 0.34, b, { tip: 0.6 }); m.beam([0.2, 3, 0.1], [1.4, 5, 0.5], 0.18, b, { tip: 0.2 }); m.beam([0.2, 3.1, 0.1], [-0.8, 5.4, -0.4], 0.2, b, { tip: 0.2 }); m.beam([0.1, 2.1, 0], [-1.3, 3.3, 0.6], 0.14, b, { tip: 0.2 }); m.beam([0.1, 2.5, 0], [0.5, 3.8, -1.3], 0.13, b, { tip: 0.2 }); m.beam([-0.4, 4.4, -0.2], [0.3, 5.8, -0.6], 0.1, b, { tip: 0.2 }); return m; },
    rock: () => new MB().ball1(1.2, 0, 0.3, 0, 0x7d786f, { sy: 0.75, sx: 1.2, j: 0.12 }).ball(0.7, 0.9, 0.2, 0.5, 0x8b867c, { j: 0.12 }),
    reed: () => { const m = new MB(); for (let i = 0; i < 6; i++) { const a = i * 1.1; m.beam([Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 0.6, 1.7 + (i % 3) * 0.3, Math.sin(a) * 0.6], 0.05, 0x7e8a4a, { tip: 0.3, seg: 3 }); } return m; },
    tuft: () => { const m = new MB(); for (let i = 0; i < 4; i++) { const a = i * 1.6; m.cone(0.09, 0.7, 3, Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16, 0x8d9650, { rz: Math.cos(a) * -0.35, rx: Math.sin(a) * 0.35, j: 0.16 }); } return m; },
    bush: () => new MB().ball(1.2, 0, 0.5, 0, 0x5d7040, { sy: 0.7, j: 0.14 }).ball(0.8, 0.9, 0.35, 0.4, 0x6f7d42, { sy: 0.75, j: 0.14 }),
  };
  for (const k in lists) {
    if (!lists[k].length) continue;
    const im = new THREE.InstancedMesh(T[k]().geometry(), props, lists[k].length);
    lists[k].forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = k !== 'tuft' && k !== 'reed';
    im.receiveShadow = k === 'rock';
    im.frustumCulled = false;
    group.add(im);
  }
  return { group, tick: (tt) => { time.value = tt; } };
}
