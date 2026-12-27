import * as THREE from 'three';
import { CELL, FORDS, HALF, MapData, mulberry, N, noise, riverCenter, smooth, terrainHeight, toLA, WATER_Y, FORT_R } from '../sim/map';
import { BUILDING_MODELS } from './buildingModels';
import { buildFoliage, Spot, TreeKind } from './foliage';
import { dress, nightAt, Quality, surface, SURF_COLOR, SURF_NORMAL, SURF_PARS, SURF_SURF, SURF_VERT, SURF_VERT_PARS } from './look';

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

const GROUND_PARS = 'varying vec4 vMix;';
/** trawa, ściółka z liści, bruk i skała mieszane w shaderze */
const GROUND_COLOR = /* glsl */`
float gRough = 0.94; vec2 gBump = vec2(0.0);
{
  vec2 p = vWp.xz; float nt0 = nightAt(p);
  vec4 n1 = texture2D(uNoise, p * 0.021), n2 = texture2D(uNoise, p * 0.11), n3 = texture2D(uNoise, p * 0.52);
  vec3 b = diffuseColor.rgb * (0.62 + 0.7 * n2.r) * (0.62 + 0.76 * n3.g);
  gBump = (n3.ba - 0.5) * 1.15;
  // skała
  vec4 rk = texture2D(uNoise, vec2(p.x + p.y, vWp.y * 1.7) * 0.09);
  b = mix(b, vec3(0.235, 0.205, 0.18) * (0.4 + 1.1 * rk.r) * (0.7 + 0.6 * n3.g), vMix.z);
  // bruk i ubita ziemia
  float edge = (n2.r - 0.5) * 0.75 + (n3.g - 0.5) * 0.3;
  float road = smoothstep(0.34, 0.62, vMix.x + edge), yard = smoothstep(0.38, 0.6, vMix.y + edge);
  vec4 cb = texture2D(uCobble, p * 0.092);
  vec3 dirt = mix(vec3(0.21, 0.125, 0.065), vec3(0.13, 0.115, 0.13), nt0) * (0.55 + 0.9 * n3.g);
  vec3 stone = mix(vec3(0.30, 0.255, 0.20), vec3(0.17, 0.18, 0.23), nt0) * (0.55 + 0.75 * cb.g);
  float worn = smoothstep(0.30, 0.52, n1.r * 0.6 + n2.r * 0.4 + yard * 0.10);
  vec3 pave = mix(dirt, mix(dirt * 0.62, stone, smoothstep(0.08, 0.5, cb.r)), worn);
  float pv = max(road, yard);
  b = mix(b, pave, pv);
  gBump = mix(gBump, mix(gBump, (cb.ba - 0.5) * 1.25, worn), pv);
  // opadłe liście: gęste pod drzewami, zwiane na skraje dróg
  vec4 l1 = texture2D(uLitter, p * 0.083), l2 = texture2D(uLitter, vec2(p.y, -p.x) * 0.127 + 0.37);
  float dens = vMix.w * (1.0 - nt0 * 0.85) * (1.0 - pv * 0.55) * (1.0 - vMix.z * 0.6);
  float m1 = smoothstep(0.62, 0.28, n2.r - dens * 0.85 + 0.42), m2 = smoothstep(0.60, 0.30, n1.r - dens * 0.8 + 0.36);
  b = b * (1.0 - l1.a * m1) + l1.rgb * m1 * 0.86;
  b = b * (1.0 - l2.a * m2) + l2.rgb * m2 * 0.74;
  // mokry brzeg i mokry bruk nocą
  float wet = smoothstep(0.55, -0.25, vWp.y);
  b *= 1.0 - wet * 0.5;
  gRough = mix(mix(0.94, 0.72, pv), 0.42, max(wet, pv * nt0 * smoothstep(0.42, 0.62, n1.r + 0.06)));
  diffuseColor.rgb = b;
}`;
const GROUND_NORMAL = '{ vec3 wn = inverseTransformDirection(normal, viewMatrix); wn = normalize(wn + vec3(gBump.x, 0.0, gBump.y)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }';

export function buildTerrain(map: MapData, q: Quality): THREE.Group {
  const group = new THREE.Group(), high = q !== 'niska';
  const night = (x: number, z: number) => nightAt(x, z);
  const inSite = (x: number, z: number) => {
    let v = 0;
    for (const s of map.sites) { const R = s.kind === 'fortress' ? FORT_R : s.r; v = Math.max(v, 1 - smooth(R - 9, R + 1, Math.hypot(x - s.x, z - s.z))); }
    return v;
  };
  const trees = (x: number, z: number) => {
    let v = 0;
    for (const f of map.forests) v = Math.max(v, 1 - smooth(f.r - 1, f.r + 11, Math.hypot(x - f.x, z - f.z)));
    return Math.max(v, smooth(112, 128, Math.max(Math.abs(x), Math.abs(z))));
  };

  // ---- grunt ----
  const w = N + 1, H = map.heights, pos = new Float32Array(w * w * 3), cols = new Float32Array(w * w * 3), mix = new Float32Array(w * w * 4), idx: number[] = [];
  const G = { grass: col(0x5f6e2c), grass2: col(0x7d7a30), dry: col(0xa07e34), bed: col(0x4a3f2c), sand: col(0x9a7d4c), night: col(0x5f7468), night2: col(0x5a6480) };
  const c = new THREE.Color(), t = new THREE.Color();
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const o = j * w + i, x = i * CELL - HALF, z = j * CELL - HALF, h = H[o], nt = night(x, z);
    pos.set([x, h, z], o * 3);
    const n = noise(x * 0.08 + 3, z * 0.08 + 7), n2 = noise(x * 0.3, z * 0.3);
    c.copy(G.grass).lerp(G.grass2, n).lerp(G.dry, smooth(0.55, 0.95, n2) * 0.6);
    c.lerp(t.copy(G.night).lerp(G.night2, n), nt);
    const { l, a } = toLA(x, z), rv = Math.abs(a - riverCenter(l));
    if (rv < 14 && h < 1.1) c.lerp(h < WATER_Y ? G.bed : G.sand, h < WATER_Y ? 0.9 : smooth(1.1, 0, h) * 0.8);
    cols.set([c.r, c.g, c.b], o * 3);
    const at = (di: number, dj: number) => H[Math.max(0, Math.min(N, j + dj)) * w + Math.max(0, Math.min(N, i + di))];
    const slope = Math.max(Math.abs(at(1, 0) - at(-1, 0)), Math.abs(at(0, 1) - at(0, -1))) / 2;
    mix.set([1 - smooth(1.4, 4.6, roadDist(map, x, z)), inSite(x, z), Math.max(smooth(1.1, 2.4, slope), smooth(9, 13, h)), Math.min(1, trees(x, z) + smooth(0.62, 0.9, n) * 0.5)], o * 4);
    if (i < N && j < N) { const a0 = o, b0 = o + 1, c0 = o + w, d0 = o + w + 1; idx.push(a0, c0, b0, b0, c0, d0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.setAttribute('aMix', new THREE.BufferAttribute(mix, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const groundMat = dress(surface(q, { vertexColors: true, envMapIntensity: 0.55 }), { key: 'ground', fow: true, vertPars: 'attribute vec4 aMix; varying vec4 vMix;', vert: 'vMix = aMix;', pars: GROUND_PARS, color: GROUND_COLOR, surf: 'roughnessFactor = gRough;', normal: GROUND_NORMAL });
  const ground = new THREE.Mesh(g, groundMat);
  ground.receiveShadow = true;
  ground.castShadow = high;
  group.add(ground);

  // ---- wzgórza za krawędzią mapy, żeby niska kamera miała horyzont ----
  {
    const R = 47, S = 22, P: number[] = [], C: number[] = [], X: number[] = [], I: number[] = [], W = R + 1;
    const put = (i: number) => { const u = (i - R / 2) / (R / 2); return Math.sign(u) * (Math.abs(u) ** 1.25) * (R / 2) * S; };
    for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) {
      let x = put(i), z = put(j);
      const e = Math.max(Math.abs(x), Math.abs(z));
      // pierścień przylegający do mapy wchodzi pod jej brzeg
      if (e < 138) { x *= 0.96; z *= 0.96; }
      const { l, a } = toLA(x, z), out = smooth(135, 420, e), valley = smooth(10, 60, Math.abs(a - riverCenter(l)));
      const h = e < 138 ? -6 : (9 + noise(x * 0.013 + 9, z * 0.013 + 4) * (16 + 74 * out) + noise(x * 0.05, z * 0.05) * 9) * (0.12 + 0.88 * valley) - 2;
      P.push(x, h, z);
      const nn = noise(x * 0.06 + 20, z * 0.06);
      c.copy(col(0xa8641c)).lerp(col(0x4d5a28), smooth(0.35, 0.6, nn)).lerp(col(0x9a2f12), smooth(0.7, 0.9, nn));
      c.lerp(col(0x44506a), night(x, z));
      C.push(c.r, c.g, c.b);
      X.push(0, 0, 0, 0.7);
      if (i < R && j < R) { const o = j * W + i; I.push(o, o + W, o + 1, o + 1, o + W, o + W + 1); }
    }
    const og = new THREE.BufferGeometry();
    og.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    og.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    og.setAttribute('aMix', new THREE.Float32BufferAttribute(X, 4));
    og.setIndex(I);
    og.computeVertexNormals();
    group.add(new THREE.Mesh(og, groundMat));
  }

  // ---- rzeka: odbija niebo, a pośrodku biegnie szew dnia i nocy ----
  const wg = new THREE.PlaneGeometry(700, 40, high ? 220 : 110, 16);
  wg.rotateX(-Math.PI / 2);
  const p = wg.getAttribute('position'), depth = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, p.getZ(i) - riverCenter(p.getX(i)));
    const l = p.getX(i), a = -p.getZ(i), x = (l + a) * Math.SQRT1_2, z = (l - a) * Math.SQRT1_2;
    depth[i] = Math.max(Math.abs(x), Math.abs(z)) > HALF ? 2 : WATER_Y - terrainHeight(map, x, z);
  }
  wg.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));
  const water = new THREE.Mesh(wg, dress(surface(q, { color: 0x1d3f42, transparent: true, roughness: 0.12, metalness: 0, envMapIntensity: 1.7 }), {
    key: 'water', fow: true, vertPars: 'attribute float aDepth; varying float vDepth;', vert: 'vDepth = aDepth;', pars: 'varying float vDepth;',
    color: `
      vec2 wq = vWp.xz; vec4 w1 = texture2D(uNoise, wq * 0.045 + uTime * vec2(0.011, 0.007)), w2 = texture2D(uNoise, wq * 0.12 - uTime * vec2(0.013, 0.017)), w3 = texture2D(uNoise, wq * 0.31 + uTime * vec2(-0.02, 0.012));
      float foam = smoothstep(0.32, 0.02, vDepth) * smoothstep(0.42, 0.62, w3.g + w1.r * 0.25);
      diffuseColor.rgb = mix(mix(vec3(0.10, 0.12, 0.07), diffuseColor.rgb, smoothstep(0.0, 1.4, vDepth)), vec3(0.75, 0.68, 0.56), foam * 0.7);
      diffuseColor.a = clamp(smoothstep(-0.02, 0.9, vDepth) * 0.9 + foam * 0.5, 0.0, 0.95);`,
    surf: 'roughnessFactor = mix(0.10, 0.6, foam);',
    normal: '{ vec2 nb = (w1.ba - 0.5) * 0.18 + (w2.ba - 0.5) * 0.20 + (w3.ba - 0.5) * 0.14; normal = normalize((viewMatrix * vec4(normalize(vec3(nb.x, 1.0, nb.y)), 0.0)).xyz); }',
    out: `{ float sm = seamAt(vWp.xz); float wob = (w1.r - 0.5) * 5.0 + (w2.r - 0.5) * 2.2;
      float line = exp(-abs(sm + wob) * 2.6) * 1.5 + exp(-abs(sm + wob) * 0.42) * 0.22;
      c += mix(vec3(0.62, 0.22, 1.35), vec3(0.25, 0.75, 1.2), w3.r * 0.5) * line * uNight.z * (0.7 + 0.3 * sin(uTime * 1.3 + (vWp.x + vWp.z) * 0.11)) * smoothstep(0.2, 0.9, texture2D(uFow, mapUv).r + 0.25); }`,
  }));
  water.position.y = WATER_Y;
  water.rotation.y = -Math.PI / 4;
  group.add(water);

  // ---- most ----
  const props = dress(surface(q, { vertexColors: true }), { key: 'wood', fow: true, vertPars: SURF_VERT_PARS, vert: SURF_VERT, pars: SURF_PARS, color: SURF_COLOR, surf: SURF_SURF, normal: SURF_NORMAL });
  const bridge = new THREE.Mesh(BUILDING_MODELS.bridge().geometry(), props);
  bridge.rotation.y = Math.PI / 4;
  bridge.castShadow = bridge.receiveShadow = true;
  group.add(bridge);

  // ---- drzewa, krzewy, trawa ----
  const rnd = mulberry(42), spots: Spot[] = [], rocks: THREE.Matrix4[] = [], reeds: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const at = (x: number, z: number, s: number, dy = 0, sy = 0.85 + rnd() * 0.35) => new THREE.Matrix4().compose(new THREE.Vector3(x, terrainHeight(map, x, z) + dy, z), Q.setFromAxisAngle(Y, rnd() * 6.28), new THREE.Vector3(s, s * sy, s));
  const DAY: TreeKind[] = ['zlota', 'zlota', 'zlota', 'klon', 'klon', 'dab', 'dab', 'swierk'], NIGHT: TreeKind[] = ['martwe', 'martwe', 'mroczna', 'mroczna', 'mroczna', 'swierk', 'swierk'];
  const tree = (x: number, z: number, s: number, bias: number) => {
    const L = rnd() < night(x, z) ? NIGHT : DAY;
    // sąsiednie drzewa trzymają się jednego gatunku, więc las ma plamy barw
    spots.push({ m: at(x, z, s, -0.2), kind: L[Math.floor((rnd() < 0.62 ? bias : rnd()) * L.length)] });
  };
  for (const f of map.forests) {
    const n = Math.round(f.r * f.r * 0.27), bias = rnd();
    for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (f.r + 0.4); tree(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, 0.85 + rnd() * 0.5, bias); }
  }
  for (const r of map.rocks) for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, d = r.r * (0.6 + rnd() * 0.55); rocks.push(at(r.x + Math.cos(a) * d, r.z + Math.sin(a) * d, 0.8 + rnd() * 1.5)); }
  for (let i = 0; i < (high ? 620 : 300); i++) {
    const e = 125 + rnd() * 15, s = (rnd() * 2 - 1) * 140, side = i % 4, x = side === 0 ? e : side === 1 ? -e : s, z = side === 2 ? e : side === 3 ? -e : s;
    if (Math.abs(toLA(x, z).a - riverCenter(toLA(x, z).l)) > 12) tree(x, z, 0.9 + rnd() * 0.8, noise(x * 0.04, z * 0.04));
  }
  const tone = [col(0xd0b04c), col(0xa8a044), col(0xe0c060), col(0x8c9a40), col(0x9aa848), col(0xc89040)], dusk = [col(0x5a7a78), col(0x4c6a80), col(0x6a6a90)];
  const blade = (x: number, z: number, s: number, reed = false) => {
    const c2 = (rnd() < night(x, z) ? dusk[(rnd() * dusk.length) | 0] : tone[(rnd() * tone.length) | 0]).clone().multiplyScalar(0.85 + rnd() * 0.45);
    reeds.push({ m: at(x, z, s, reed ? -0.2 : -0.16, reed ? 2.1 : 0.75 + rnd() * 0.5), c: c2 });
  };
  for (let i = 0; i < 520; i++) {
    const l = (rnd() * 2 - 1) * 180, a = riverCenter(l) + (rnd() < 0.5 ? 1 : -1) * (7.5 + rnd() * 3.5), x = (l + a) * Math.SQRT1_2, z = (l - a) * Math.SQRT1_2;
    if (Math.max(Math.abs(x), Math.abs(z)) > 130 || FORDS.some((f) => Math.abs(l - f) < 13) || Math.abs(l) < 9) continue;
    blade(x, z, 0.9 + rnd() * 0.5, true);
  }
  const open = (x: number, z: number, gap: number) => terrainHeight(map, x, z) > 0.6 && terrainHeight(map, x, z) < 8 && roadDist(map, x, z) > gap && !map.sites.some((s) => Math.hypot(x - s.x, z - s.z) < (s.kind === 'fortress' ? FORT_R + 4 : s.r + 1));
  const tries = q === 'wysoka' ? 26000 : q === 'srednia' ? 11000 : 1600;
  for (let i = 0; i < tries; i++) {
    const x = (rnd() * 2 - 1) * 128, z = (rnd() * 2 - 1) * 128;
    if (noise(x * 0.11 + 5, z * 0.11 + 8) + rnd() * 0.35 > 0.5 && open(x, z, 3.2)) blade(x, z, 0.75 + rnd() * 0.6);
  }
  for (let i = 0; i < 260; i++) {
    const x = (rnd() * 2 - 1) * 126, z = (rnd() * 2 - 1) * 126;
    if (!open(x, z, 4)) continue;
    if (rnd() < 0.3) rocks.push(at(x, z, 0.35 + rnd() * 0.4)); else spots.push({ m: at(x, z, 0.6 + rnd() * 0.55), kind: 'krzak', tint: rnd() < night(x, z) ? [0x3f7fa8, 0x6a4cc0, 0x35606a][(rnd() * 3) | 0] : undefined });
  }
  group.add(buildFoliage(q, spots, reeds));

  // ---- głazy ----
  const rg = new THREE.IcosahedronGeometry(1.25, 3), rp = rg.getAttribute('position'), rc: number[] = [], V = new THREE.Vector3();
  for (let i = 0; i < rp.count; i++) {
    V.fromBufferAttribute(rp, i);
    const k = 0.62 + 0.62 * noise(V.x * 1.3 + 9, V.z * 1.3 + V.y * 1.7 + 4) + 0.16 * noise(V.x * 4 + 3, V.y * 4 + V.z * 3);
    V.multiplyScalar(k);
    rp.setXYZ(i, V.x * 1.15, Math.max(-0.3, V.y * 0.8 + 0.25), V.z);
  }
  rg.deleteAttribute('normal');
  rg.computeVertexNormals();
  // kanty zostają, ale ścianki łagodnie przechodzą jedna w drugą
  const rn = rg.getAttribute('normal'), sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${rp.getX(i).toFixed(2)}|${rp.getY(i).toFixed(2)}|${rp.getZ(i).toFixed(2)}`;
  for (let i = 0; i < rp.count; i++) { const k = key(i), v = sum.get(k); V.fromBufferAttribute(rn, i); if (v) v.add(V); else sum.set(k, V.clone()); }
  for (let i = 0; i < rp.count; i++) { const v = sum.get(key(i))!; V.copy(v).normalize().multiplyScalar(0.62).add(new THREE.Vector3().fromBufferAttribute(rn, i).multiplyScalar(0.38)).normalize(); rn.setXYZ(i, V.x, V.y, V.z); }
  for (let i = 0; i < rp.count; i++) { const up = rg.getAttribute('normal').getY(i); c.set(0x8d857a).lerp(t.set(0x8a7440), smooth(0.6, 0.95, up) * 0.6); rc.push(c.r, c.g, c.b); }
  rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
  const rockMat = dress(surface(q, { vertexColors: true }), { key: 'rock', fow: true, color: 'diffuseColor.rgb *= (0.45 + 0.85 * texture2D(uNoise, (vWp.xz + vWp.yy) * 0.19).r) * (0.7 + 0.6 * texture2D(uNoise, vWp.xy * 0.7 + vWp.z * 0.3).g);' });
  const im = new THREE.InstancedMesh(rg, rockMat, rocks.length);
  rocks.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = im.receiveShadow = true;
  group.add(im);
  return group;
}
