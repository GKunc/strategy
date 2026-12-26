// Mapa "Rozdroże nad Mętną": teren, przeszkody i miejsca do przejęcia.
// Mapa jest symetryczna względem obrotu o 180°, więc obie strony mają równe szanse.

export const HALF = 140;
export const CELL = 2;
export const N = (HALF * 2) / CELL; // komórek na bok
export const WATER_Y = -0.35;
export const FORT_R = 40;

export interface PlotDef { x: number; z: number; small: boolean }
export interface SiteDef {
  kind: 'fortress' | 'camp' | 'farm';
  name: string;
  x: number;
  z: number;
  r: number;
  owner: 0 | 1 | 2;
  plots: PlotDef[];
}
export interface Blob { x: number; z: number; r: number; h: number }

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iz: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
export function smooth(a: number, b: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const S2 = Math.SQRT1_2;
/** współrzędne ukośne: l = wzdłuż rzeki, a = w poprzek (gród A ma a < 0) */
export const fromLA = (l: number, a: number) => ({ x: (l + a) * S2, z: (l - a) * S2 });
export const toLA = (x: number, z: number) => ({ l: (x + z) * S2, a: (x - z) * S2 });

export const FORDS = [-85, 85];
export const BRIDGE_HALF_W = 5;
export const BRIDGE_HALF_L = 13;
export const BRIDGE_Y = 1.25;
export const riverCenter = (l: number) => 10 * Math.sin(l * 0.03);

export interface MapData {
  heights: Float32Array;
  blocked: Uint8Array;
  sites: SiteDef[];
  lairs: { x: number; z: number }[];
  forests: Blob[];
  rocks: Blob[];
  roads: { x: number; z: number }[][];
}

/** kierunki 12 odcinków wału; bramy w GATES, działki w PLOT_DIRS */
export const GATES = [2, 10];
export const PLOT_DIRS = [0, 1, 11, 3, 9, 4, 8, 6];

export function fortAngle(team: 0 | 1, k: number): number {
  const front = team === 0 ? -Math.PI / 4 : (Math.PI * 3) / 4;
  return front + (k * Math.PI) / 6;
}

function rot(p: { x: number; z: number }) { return { x: -p.x, z: -p.z }; }

export function buildMap(): MapData {
  const A = { x: -80, z: 80 };
  const sites: SiteDef[] = [];
  for (const team of [0, 1] as const) {
    const c = team === 0 ? A : rot(A);
    sites.push({
      kind: 'fortress', name: 'Twierdza', x: c.x, z: c.z, r: FORT_R, owner: team,
      plots: PLOT_DIRS.map((k) => {
        const an = fortAngle(team, k);
        return { x: c.x + Math.cos(an) * 26, z: c.z + Math.sin(an) * 26, small: false };
      }),
    });
  }
  const pair = (kind: 'camp' | 'farm', names: [string, string], l: number, a: number) => {
    const p = fromLA(l, a);
    [p, rot(p)].forEach((q, i) => {
      const sgn = i === 0 ? 1 : -1;
      sites.push({
        kind, name: names[i], x: q.x, z: q.z, r: kind === 'camp' ? 15 : 9, owner: 2,
        plots: kind === 'camp'
          ? [0, 1, 2].map((k) => {
              const an = (k * Math.PI * 2) / 3 + (sgn > 0 ? Math.PI / 4 : -Math.PI * 0.75);
              return { x: q.x + Math.cos(an) * 10, z: q.z + Math.sin(an) * 10, small: false };
            })
          : [{ x: q.x + sgn * 5.5, z: q.z, small: true }],
      });
    });
  };
  pair('farm', ['Osada Jarzębiec', 'Osada Wilczyca'], 62, -76);
  pair('farm', ['Osada Brzezie', 'Osada Suchy Bór'], -62, -76);
  pair('camp', ['Stanica Czapla', 'Stanica Krucza'], 104, -38);
  pair('farm', ['Osada Rogalin', 'Osada Topiel'], -106, -40);

  const lairs = [fromLA(30, -34), fromLA(-34, -30)].flatMap((p) => [p, rot(p)]);

  const forests: Blob[] = [];
  const rocks: Blob[] = [];
  const mir = (arr: Blob[], l: number, a: number, r: number, h = 0) => {
    const p = fromLA(l, a);
    arr.push({ ...p, r, h }, { ...rot(p), r, h });
  };
  mir(rocks, 0, -54, 8, 11);
  mir(rocks, 62, -34, 8, 10);
  mir(rocks, -66, -44, 7, 9);
  mir(rocks, 138, -20, 9, 12);
  mir(rocks, -140, -26, 9, 12);
  mir(forests, 34, -62, 8);
  mir(forests, -32, -60, 8);
  mir(forests, 50, -14, 7);
  mir(forests, -52, -16, 8);
  mir(forests, 90, -72, 8);
  mir(forests, -92, -72, 8);
  mir(forests, 118, -12, 8);
  mir(forests, -122, -14, 9);
  mir(forests, 12, -22, 5);
  mir(forests, 82, -52, 5);
  mir(forests, -86, -24, 6);

  const road = (pts: [number, number][]) => pts.map(([l, a]) => fromLA(l, a));
  const half: { x: number; z: number }[][] = [
    road([[8, -110], [34, -92], [44, -74], [46, -46], [18, -36], [0, -14], [0, 0]]),
    road([[-8, -110], [-34, -92], [-46, -74], [-46, -48], [-20, -42], [0, -14]]),
    road([[44, -74], [62, -72], [80, -40], [86, -12], [85, 6]]),
    road([[-46, -74], [-62, -72], [-78, -44], [-86, -30], [-85, -5]]),
    road([[80, -40], [104, -38]]),
    road([[-78, -44], [-106, -40]]),
  ];
  const roads = [...half, ...half.map((r) => r.map(rot))];

  // ---- wysokości ----
  const heights = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const x = -HALF + i * CELL, z = -HALF + j * CELL;
      const n = (noise(x * 0.035 + 50, z * 0.035 + 50) + noise(-x * 0.035 + 50, -z * 0.035 + 50)) / 2;
      const n2 = (noise(x * 0.12 + 9, z * 0.12 + 9) + noise(-x * 0.12 + 9, -z * 0.12 + 9)) / 2;
      let h = 0.4 + n * 3.4 + n2 * 0.9;
      for (const s of sites) {
        const R = s.kind === 'fortress' ? FORT_R + 4 : s.r + 2;
        const d = Math.hypot(x - s.x, z - s.z);
        h += ((s.kind === 'fortress' ? 2.6 : 1.8) - h) * (1 - smooth(R, R + 14, d));
      }
      for (const rk of rocks) {
        const d = Math.hypot(x - rk.x, z - rk.z);
        if (d < rk.r + 2) h += rk.h * Math.pow(1 - smooth(rk.r * 0.25, rk.r + 2, d), 1.1) * (0.75 + 0.5 * hash2(i, j));
      }
      const e = Math.max(Math.abs(x), Math.abs(z));
      if (e > 124) h += smooth(124, 140, e) * (13 + 9 * hash2(i, j));
      const { l, a } = toLA(x, z);
      const d = Math.abs(a - riverCenter(l));
      let bed = -2.7;
      for (const f of FORDS) bed += (-0.78 - bed) * (1 - smooth(7, 12, Math.abs(l - f)));
      const carve = 1 - smooth(5, 14, d);
      h += (bed - h) * carve;
      heights[j * (N + 1) + i] = h;
    }
  }

  const map: MapData = { heights, blocked: new Uint8Array(N * N), sites, lairs, forests, rocks, roads };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = -HALF + (i + 0.5) * CELL, z = -HALF + (j + 0.5) * CELL;
      const { l, a } = toLA(x, z);
      const onBridge = Math.abs(l) < BRIDGE_HALF_W - 0.6 && Math.abs(a) < BRIDGE_HALF_L + 1;
      let b = Math.max(Math.abs(x), Math.abs(z)) > 129 || (terrainHeight(map, x, z) < -1.15 && !onBridge);
      for (const r of rocks) if (Math.hypot(x - r.x, z - r.z) < r.r) b = true;
      for (const f of forests) if (Math.hypot(x - f.x, z - f.z) < f.r) b = true;
      if (b) map.blocked[j * N + i] = 1;
    }
  }
  return map;
}

/** wysokość terenu zgodna z trójkątami siatki */
export function terrainHeight(m: MapData, x: number, z: number): number {
  let gx = (x + HALF) / CELL, gz = (z + HALF) / CELL;
  gx = Math.max(0, Math.min(N - 0.001, gx));
  gz = Math.max(0, Math.min(N - 0.001, gz));
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, w = N + 1, H = m.heights;
  const a = H[j * w + i], b = H[j * w + i + 1], c = H[(j + 1) * w + i], d = H[(j + 1) * w + i + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

/** wysokość gruntu z uwzględnieniem mostu */
export function groundHeight(m: MapData, x: number, z: number): number {
  const h = terrainHeight(m, x, z);
  const { l, a } = toLA(x, z);
  if (Math.abs(l) < BRIDGE_HALF_W + 0.4 && Math.abs(a) < BRIDGE_HALF_L) {
    const deck = BRIDGE_Y + 0.7 * (1 - (a / BRIDGE_HALF_L) ** 2);
    return Math.max(h, deck);
  }
  return h;
}
