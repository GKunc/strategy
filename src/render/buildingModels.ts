import { MB } from './mb';

// Budynki patrzą frontem w +x (ku środkowi twierdzy).
const W = 0x7a5533, W2 = 0x5e4028, W3 = 0x92683f, THATCH = 0xb8924c, SHING = 0x6b4a33, LINEN = 0xe6dcc4, RED = 0xa3262a, GOLD = 0xd99a2b, STONE = 0x8b867c, HAY = 0xcfa84e, DARK = 0x33271f, STEEL = 0x9aa3a8;
const EARTH = 0x4b4650, EARTH2 = 0x3f3b46, BONE = 0xd3cbb0, ROOT = 0x4a3b34, MOSS = 0x56653c, FUNGUS = 0x35f0dc, VIOLET = 0x5d5478, BLOOD = 0x7a1a24;
const FIRE = 0xffa040, NAV = 0x2fe6d6;

/** latarnia na słupie: ciepła w Grodzie, turkusowa w Nawii */
function lantern(m: MB, x: number, y: number, z: number, c: number) {
  m.beam([x, y + 1.05, z], [x, y + 0.72, z], 0.04, DARK);
  m.cone(0.3, 0.24, 4, x, y + 0.6, z, DARK, { ry: Math.PI / 4 });
  m.box(0.3, 0.44, 0.3, x, y + 0.26, z, c, { glow: true });
  m.box(0.4, 0.08, 0.4, x, y, z, DARK);
}
function post(m: MB, x: number, z: number, h: number, c: number, wood = W2) {
  m.cyl(0.1, 0.13, h, 6, x, h / 2, z, wood);
  m.beam([x, h - 0.15, z], [x + 0.7, h, z], 0.06, wood);
  lantern(m, x + 0.62, h - 1.1, z, c);
}

/** chata z bali: kalenica wzdłuż x */
function hut(m: MB, w: number, h: number, d: number, x: number, z: number, roofC: number, roofH: number, o: { y?: number; wall?: number } = {}) {
  const y = o.y ?? 0, c = o.wall ?? W;
  const n = Math.max(3, Math.round(h / 0.5));
  for (let i = 0; i < n; i++) m.box(w + (i % 2 ? 0.25 : 0), h / n - 0.04, d + (i % 2 ? 0 : 0.25), x, y + (i + 0.5) * (h / n), z, i % 2 ? c : W2);
  m.roof(w + 1.1, roofH, d + 1.3, x, y + h - 0.05, z, roofC);
  // skrzyżowane deski szczytowe
  for (const s of [1, -1]) {
    const ex = x + s * (w / 2 + 0.55);
    m.beam([ex, y + h - 0.2, z - d / 2 - 0.65], [ex, y + h + roofH + 0.7, z + 0.35], 0.1, W3);
    m.beam([ex, y + h - 0.2, z + d / 2 + 0.65], [ex, y + h + roofH + 0.7, z - 0.35], 0.1, W3);
  }
}
function banner(m: MB, x: number, y: number, z: number, h: number, c: number, c2: number) {
  m.cyl(0.08, 0.1, h, 5, x, y + h / 2, z, W2);
  m.box(0.05, h * 0.42, 0.95, x + 0.06, y + h * 0.74, z + 0.5, c);
  m.box(0.07, h * 0.06, 0.95, x + 0.06, y + h * 0.6, z + 0.5, c2);
  m.box(0.07, 0.4, 0.4, x + 0.06, y + h * 0.78, z + 0.5, c2, { rx: Math.PI / 4 });
}
function bones(m: MB, x: number, z: number, h: number, lean: number, a: number) {
  const dx = Math.cos(a) * lean, dz = Math.sin(a) * lean;
  m.beam([x, 0, z], [x + dx * 0.4, h * 0.6, z + dz * 0.4], 0.22, BONE, { tip: 0.8 });
  m.beam([x + dx * 0.4, h * 0.6, z + dz * 0.4], [x + dx, h, z + dz], 0.18, BONE, { tip: 0.15 });
}
function fungi(m: MB, pts: [number, number, number][], c = FUNGUS) {
  for (const [x, y, z] of pts) { m.cyl(0.06, 0.08, 0.4, 4, x, y + 0.2, z, 0xb8b09a); m.cone(0.24, 0.24, 6, x, y + 0.5, z, c, { glow: true }); }
}
function menhir(m: MB, x: number, z: number, h: number, w: number, ry: number, c = 0x57525c) {
  m.box(w, h, w * 0.7, x, h / 2, z, c, { ry, rz: 0.06 });
  m.cone(w * 0.62, h * 0.25, 4, x - h * 0.03, h * 1.1, z, c, { ry: ry + Math.PI / 4, rz: 0.06 });
}

export const BUILDING_MODELS: Record<string, () => MB> = {
  g_keep() {
    const m = new MB();
    m.cyl(7.2, 7.8, 1.2, 12, 0, 0.6, 0, STONE);
    m.cyl(6.6, 6.9, 0.5, 12, 0, 1.4, 0, 0x9c8d72);
    m.oy = 1.6;
    hut(m, 9, 4.2, 6.4, 0, 0, SHING, 3.4);
    m.box(9.2, 0.35, 6.6, 0, 3.2, 0, RED);
    m.oy = 0;
    // wieża główna
    for (let i = 0; i < 12; i++) m.box(3.9 + (i % 2) * 0.2, 0.62, 3.9 + ((i + 1) % 2) * 0.2, -1.6, 5 + i * 0.64, 0, i % 2 ? W : W2);
    m.box(5.2, 0.4, 5.2, -1.6, 12.6, 0, W3);
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) m.box(0.3, 1.6, 0.3, -1.6 + x * 2.3, 13.5, z * 2.3, W2);
    m.cone(4.1, 4.2, 4, -1.6, 16.3, 0, SHING, { ry: Math.PI / 4 });
    m.ball(0.42, -1.6, 18.6, 0, GOLD);
    m.beam([-1.6, 18.6, 0], [-1.6, 19.9, 0], 0.08, GOLD);
    m.box(0.1, 1.4, 1.4, 0.55, 9.6, 0, RED);
    m.box(0.14, 0.7, 0.7, 0.56, 9.6, 0, LINEN, { rx: Math.PI / 4 });
    // schody i ganek
    for (let i = 0; i < 4; i++) m.box(0.8, 0.4, 3.0, 5.4 + i * 0.62, 1.5 - i * 0.4, 0, W3);
    m.box(1.6, 0.2, 3.4, 5.2, 4.6, 0, W3);
    m.roof(2.6, 1.5, 4, 5.2, 4.7, 0, SHING);
    m.cyl(0.16, 0.2, 3, 6, 5.8, 3.1, 1.4, W2);
    m.cyl(0.16, 0.2, 3, 6, 5.8, 3.1, -1.4, W2);
    m.box(0.12, 2.1, 1.5, 4.66, 2.8, 0, DARK);
    for (const z of [-2.2, 2.2]) m.box(0.14, 0.8, 0.8, 4.68, 3.9, z, FIRE, { glow: true });
    m.box(0.14, 0.7, 0.5, 0.45, 7.4, 0, FIRE, { glow: true });
    for (const z of [-2.3, 0.4, 2.6]) for (const q of [1, -1]) m.box(0.62, 0.85, 0.12, z - 0.4, 3.6, q * 3.36, FIRE, { glow: true });
    for (const q of [1, -1]) m.box(0.5, 0.8, 0.12, -1.6, 10.4, q * 2.08, FIRE, { glow: true });
    post(m, 7.6, 2.4, 3, FIRE);
    post(m, 7.6, -2.4, 3, FIRE);
    banner(m, 6.2, 1.2, 3.6, 5, RED, LINEN);
    banner(m, 6.2, 1.2, -4.6, 5, RED, LINEN);
    for (const [x, z] of [[-6, 3.4], [-6, -3.4]]) hut(m, 2.6, 2, 2.4, x + 1.2, z, THATCH, 1.4, { y: 1.4 });
    return m;
  },
  g_farm() {
    const m = new MB();
    hut(m, 3.6, 1.7, 2.9, -1.2, -1.2, THATCH, 2.1);
    m.box(0.1, 1.2, 0.8, 0.75, 0.65, -1.2, DARK);
    m.box(0.12, 0.45, 0.45, 0.76, 1.15, -2.1, FIRE, { glow: true });
    m.ball1(1.05, 1.7, 0.7, 1.9, HAY, { sy: 1.1 });
    m.cone(0.8, 1, 7, 1.7, 1.9, 1.9, HAY);
    for (let i = 0; i < 5; i++) m.box(2.8, 0.14, 0.32, -1.4, 0.1, 0.9 + i * 0.62, i % 2 ? 0x7d8f45 : 0xc8a03e);
    for (let i = 0; i < 9; i++) { const a = -0.6 + i * 0.42; m.box(0.12, 0.9, 0.12, Math.cos(a) * 3.7, 0.45, Math.sin(a) * 3.7, W2); }
    m.beam([3.3, 0.6, -1.7], [2.6, 0.6, 2.7], 0.05, W3);
    m.cyl(0.55, 0.6, 0.7, 8, 2.3, 0.35, -1.6, STONE);
    return m;
  },
  g_inf() {
    const m = new MB();
    hut(m, 6, 2.4, 3.6, -0.6, 0, SHING, 2.4);
    m.box(0.12, 1.6, 1.3, 2.5, 0.9, 0, DARK);
    m.cyl(0.8, 0.8, 0.12, 10, 2.56, 2.6, 0, RED, { rz: Math.PI / 2 });
    m.cyl(0.4, 0.4, 0.16, 4, 2.56, 2.6, 0, LINEN, { rz: Math.PI / 2 });
    banner(m, 3.1, 0, 2.2, 4.4, RED, LINEN);
    for (const x of [-2.6, -0.4, 1.4]) m.box(0.5, 0.6, 0.12, x - 0.3, 1.5, -1.88, FIRE, { glow: true });
    post(m, 3, -1.4, 2.6, FIRE);
    for (let i = 0; i < 4; i++) { m.beam([1.2 - i * 0.6, 0, -2.9], [1.0 - i * 0.6, 2.2, -2.5], 0.05, W3); m.cone(0.09, 0.3, 4, 0.98 - i * 0.6, 2.3, -2.48, STEEL); }
    m.beam([1.6, 1.5, -2.65], [-1.1, 1.5, -2.65], 0.06, W2);
    m.cyl(0.18, 0.2, 1.6, 6, 2.2, 0.8, -2.4, W2);
    m.box(0.3, 0.2, 1.1, 2.2, 1.2, -2.4, W2);
    m.box(0.14, 0.5, 0.5, -0.4, 1.6, 1.96, FIRE, { glow: true });
    return m;
  },
  g_ranged() {
    const m = new MB();
    hut(m, 3.4, 1.9, 2.6, -1.8, -1.2, THATCH, 1.8);
    for (const [x, z] of [[1.4, -2.4], [2.2, 0], [1.4, 2.4]]) {
      m.beam([x - 0.5, 0, z - 0.4], [x, 1.7, z], 0.07, W2);
      m.beam([x - 0.5, 0, z + 0.4], [x, 1.7, z], 0.07, W2);
      m.cyl(0.8, 0.8, 0.22, 10, x + 0.08, 1.35, z, HAY, { rz: Math.PI / 2 });
      m.cyl(0.5, 0.5, 0.26, 10, x + 0.1, 1.35, z, LINEN, { rz: Math.PI / 2 });
      m.cyl(0.22, 0.22, 0.3, 8, x + 0.12, 1.35, z, RED, { rz: Math.PI / 2 });
    }
    m.box(3, 0.2, 2.2, -1.6, 2.5, 2.1, W3);
    for (const [x, z] of [[-2.9, 1.2], [-2.9, 3], [-0.3, 1.2], [-0.3, 3]]) m.cyl(0.12, 0.14, 4.2, 5, x, 2.1, z, W2);
    m.roof(3.6, 1.3, 2.9, -1.6, 4.1, 2.1, THATCH);
    banner(m, -3.3, 0, -3.2, 4.2, MOSS, LINEN);
    return m;
  },
  g_cav() {
    const m = new MB();
    hut(m, 3, 2.1, 6.2, -1.7, 0, THATCH, 2.4);
    for (let i = -1; i <= 1; i++) { m.box(0.14, 1.5, 1.3, -0.1, 0.8, i * 2, DARK); m.box(0.2, 0.55, 1.35, -0.05, 0.4, i * 2, W3); }
    for (let i = 0; i < 8; i++) { const a = -1.25 + i * 0.36; m.box(0.14, 1.2, 0.14, 0.4 + Math.cos(a) * 3.3, 0.6, Math.sin(a) * 3.4, W2); }
    m.beam([1.4, 0.9, -3.2], [3.6, 0.9, -1], 0.06, W3);
    m.beam([3.6, 0.9, 1], [1.4, 0.9, 3.2], 0.06, W3);
    m.ball1(0.7, 1.2, 0.45, -1.7, HAY);
    m.box(1.4, 0.4, 0.6, 1.3, 0.25, 1.7, W2);
    m.torus(0.42, 0.12, -0.05, 2.5, 0, STEEL, { ry: Math.PI / 2 });
    return m;
  },
  g_siege() {
    const m = new MB();
    for (const [x, z] of [[-3, -2.5], [-3, 2.5], [1.4, -2.5], [1.4, 2.5]]) m.cyl(0.18, 0.22, 3.2, 6, x, 1.6, z, W2);
    m.roof(5.8, 2.1, 6.4, -0.8, 3.1, 0, SHING);
    m.box(0.2, 2.6, 5, -3, 1.4, 0, W);
    m.cyl(0.95, 0.95, 0.2, 10, -0.6, 0.95, -1.4, W3, { rx: Math.PI / 2 });
    m.box(2.6, 0.3, 0.3, -0.8, 0.8, 0.8, W3);
    m.beam([-1.6, 0.4, 1.4], [1.2, 2.2, 1.4], 0.12, W3);
    for (let i = 0; i < 4; i++) m.cyl(0.24, 0.24, 3.2, 6, 2.9, 0.25 + (i > 1 ? 0.42 : 0), -1.6 + (i % 2) * 0.5 + (i > 1 ? 0.25 : 0) + 0.6, W, { rx: Math.PI / 2 });
    m.ball(0.5, 2.5, 0.4, 2.4, STONE);
    m.ball(0.45, 3.1, 0.35, 2.0, STONE);
    return m;
  },
  g_smith() {
    const m = new MB();
    hut(m, 3.8, 2.2, 3.6, -1.2, 0, SHING, 1.9, { wall: 0x857d70 });
    m.cyl(0.7, 1.1, 4.6, 6, -2.6, 2.3, -1.6, STONE);
    m.box(0.7, 0.3, 0.7, -2.6, 4.7, -1.6, FIRE, { glow: true });
    m.box(0.2, 1.1, 1.3, 0.76, 0.8, 0, FIRE, { glow: true });
    m.cyl(0.35, 0.45, 0.6, 7, 2.2, 0.3, 0.2, W2);
    m.box(0.9, 0.3, 0.36, 2.2, 0.75, 0.2, STEEL);
    m.cone(0.18, 0.5, 5, 2.85, 0.76, 0.2, STEEL, { rz: -Math.PI / 2 });
    m.cyl(0.4, 0.36, 0.7, 8, 2, 0.35, -2, W3);
    for (let i = 0; i < 3; i++) m.beam([1.4 + i * 0.4, 0, 2.6], [1.3 + i * 0.4, 1.7, 2.2], 0.05, STEEL);
    return m;
  },
  g_tower() {
    const m = new MB();
    m.cyl(2.5, 3, 1.2, 8, 0, 0.6, 0, STONE);
    for (let i = 0; i < 9; i++) { const s = 3.5 - i * 0.1; m.box(s + (i % 2) * 0.2, 0.74, s + ((i + 1) % 2) * 0.2, 0, 1.6 + i * 0.76, 0, i % 2 ? W : W2); }
    m.box(4.6, 0.35, 4.6, 0, 8.4, 0, W3);
    for (const s of [1, -1]) { m.box(4.6, 0.8, 0.18, 0, 8.95, s * 2.2, W); m.box(0.18, 0.8, 4.6, s * 2.2, 8.95, 0, W); }
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) m.box(0.24, 1.9, 0.24, x * 2, 9.4, z * 2, W2);
    m.cone(3.6, 2.7, 4, 0, 11.6, 0, THATCH, { ry: Math.PI / 4 });
    m.box(0.12, 0.8, 0.4, 1.7, 5.4, 0, FIRE, { glow: true });
    m.box(0.06, 1.8, 1, 1.85, 7, 0, RED);
    return m;
  },
  g_wall() {
    // wał ziemny z palisadą; wzdłuż osi z, długość 1 = skalowana
    const m = new MB();
    m.roof(20.7, 2.2, 5.6, 0, 0, 0, 0x7d7a34, { ry: Math.PI / 2 });
    for (let i = 0; i < 24; i++) {
      const z = -10 + i * 0.87, h = 5.1 + ((i * 7) % 5) * 0.12;
      m.cyl(0.4, 0.44, h, 6, 0.4, h / 2, z, i % 3 ? W : W2);
      m.cone(0.42, 0.75, 6, 0.4, h + 0.35, z, W3);
    }
    m.box(1.5, 0.22, 20.4, -0.75, 3.5, 0, W3);
    m.beam([0.9, 3.9, -10.2], [0.9, 3.9, 10.2], 0.13, W2);
    for (let i = 0; i < 6; i++) m.beam([-1.4, 0.4, -8.8 + i * 3.5], [-1.2, 3.5, -8.8 + i * 3.5], 0.14, W2);
    // baszta narożna
    m.oz = 10.35;
    m.cyl(1.7, 1.95, 6.8, 6, 0, 3.4, 0, W);
    m.cyl(1.8, 1.8, 0.35, 6, 0, 4.4, 0, RED);
    m.cyl(2.2, 2.2, 0.3, 6, 0, 6.9, 0, W3);
    m.cone(2.7, 2.6, 6, 0, 8.6, 0, SHING);
    for (const a of [Math.PI, 0]) m.box(0.16, 0.85, 0.5, Math.cos(a) * 1.72, 5.7, 0, FIRE, { glow: true });
    m.oz = 0;
    lantern(m, -1.55, 3.9, -3.4, FIRE);
    return m;
  },
  g_gate() {
    const m = new MB();
    for (const s of [1, -1]) {
      m.oz = s * 6.9;
      for (let i = 0; i < 9; i++) m.box(3.3 + (i % 2) * 0.2, 0.8, 6.2 + ((i + 1) % 2) * 0.2, 0, 0.4 + i * 0.82, 0, i % 2 ? W : W2);
      m.box(4, 0.3, 6.8, 0, 7.5, 0, W3);
      m.cone(4.9, 2.6, 4, 0, 8.9, 0, SHING, { ry: Math.PI / 4 });
      m.box(0.1, 3, 1.3, 1.78, 5, 0, RED);
      for (const q of [1, -1]) m.box(0.12, 0.9, 0.5, 1.74, 6.4, q * 1.7, FIRE, { glow: true });
      m.box(0.14, 0.7, 0.7, 1.8, 5.2, 0, LINEN, { rx: Math.PI / 4 });
      lantern(m, 2.1, 2.7, -s * 2.6, FIRE);
      m.oz = 0;
    }
    m.box(2.4, 0.9, 8, 0, 6.4, 0, W);
    m.roof(8.4, 1.4, 3.4, 0, 6.8, 0, SHING, { ry: Math.PI / 2 });
    m.oz = 10.35;
    m.cyl(1.7, 1.95, 6.8, 6, 0, 3.4, 0, W);
    m.cone(2.4, 2.6, 6, 0, 8.1, 0, SHING);
    return m;
  },
  g_door() {
    const m = new MB();
    for (let i = 0; i < 7; i++) m.box(0.4, 5.4, 1, 0, 2.7, -3 + i, i % 2 ? W : W3);
    m.box(0.55, 0.4, 7, 0, 1.4, 0, STEEL);
    m.box(0.55, 0.4, 7, 0, 4.2, 0, STEEL);
    m.box(0.6, 1.3, 1.3, 0, 2.8, 0, GOLD, { rx: Math.PI / 4 });
    return m;
  },

  n_keep() {
    const m = new MB();
    m.cone(9, 5.6, 11, 0, 2.6, 0, EARTH);
    m.cyl(3.2, 6.2, 3.4, 9, 0, 5.2, 0, EARTH2);
    // iglica ze splecionych korzeni
    for (let k = 0; k < 6; k++) {
      let a = (k / 6) * Math.PI * 2, px = Math.cos(a) * 3, pz = Math.sin(a) * 3, py = 5.4;
      for (let i = 0; i < 5; i++) {
        a += 0.55;
        const r = 2.6 - i * 0.5, nx = Math.cos(a) * r, nz = Math.sin(a) * r, ny = 5.4 + (i + 1) * 2.4;
        m.beam([px, py, pz], [nx, ny, nz], 0.62 - i * 0.1, i % 2 ? ROOT : 0x3a2f2c, { tip: 0.85 });
        px = nx; py = ny; pz = nz;
      }
    }
    m.ball1(1.5, 0, 11.6, 0, NAV, { glow: true, sy: 1.5 });
    m.ball(0.7, 0, 16.6, 0, NAV, { glow: true });
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + 0.35; if (Math.cos(a) < 0.82) menhir(m, Math.cos(a) * 7.2, Math.sin(a) * 7.2, 3.4 + (k % 3) * 0.7, 1.1, a); }
    // wejście
    m.box(1.4, 4.6, 0.9, 7, 2.3, 2, 0x4c4752);
    m.box(1.4, 4.6, 0.9, 7, 2.3, -2, 0x4c4752);
    m.box(1.7, 1, 5.4, 7, 5, 0, 0x57525c);
    m.box(0.3, 3.6, 3, 6.5, 1.9, 0, NAV, { glow: true });
    for (const s of [1, -1]) { bones(m, 7.6, 3.6 * s, 5.4, 1.4, -s * 1.2); bones(m, 5.6, 5.4 * s, 4.4, 1.2, -s * 1.9); }
    fungi(m, [[5.5, 1.4, 4.8], [-4, 3, 4.6], [-5.6, 1.9, -3.4], [3, 3.6, -4.4], [1, 3.4, 5.2]]);
    return m;
  },
  n_farm() {
    const m = new MB();
    m.cyl(3.1, 3.5, 0.4, 9, 0, 0.2, 0, EARTH);
    m.cyl(1.1, 1.4, 1.3, 7, 0, 0.9, 0, 0x57525c);
    m.cyl(0.9, 0.9, 0.12, 7, 0, 1.6, 0, 0x8a48ff, { glow: true });
    for (let k = 0; k < 5; k++) { const a = 0.6 + (k / 5) * Math.PI * 2; menhir(m, Math.cos(a) * 2.8, Math.sin(a) * 2.8, 2 + (k % 2) * 0.8, 0.7, a); }
    bones(m, 1.6, 1.9, 2.6, 0.8, 4);
    fungi(m, [[-1.8, 0.3, 1], [2.2, 0.3, -0.6]], 0xb07aff);
    return m;
  },
  n_inf() {
    const m = new MB();
    m.ball1(3.6, -0.8, 0, 0, EARTH, { sy: 0.8 });
    m.box(0.5, 2.4, 0.6, 2.4, 1.2, 1, 0x57525c);
    m.box(0.5, 2.4, 0.6, 2.4, 1.2, -1, 0x57525c);
    m.box(0.7, 0.5, 2.9, 2.4, 2.6, 0, 0x57525c);
    m.box(0.2, 2, 1.5, 2.15, 1.1, 0, NAV, { glow: true });
    for (const [x, z, h] of [[-2.6, 2.4, 1.5], [-0.6, 3.1, 1.2], [-3, -2, 1.4], [0.2, -3, 1.6]]) { m.box(0.25, h, 0.8, x, h / 2, z, 0x6a6470, { rx: 0.1 }); m.box(0.27, 0.22, 1.2, x, h * 0.72, z, 0x6a6470, { rx: 0.1 }); }
    bones(m, 2.8, 2.6, 3.6, 1, -1.9);
    bones(m, 2.8, -2.6, 3.6, 1, 1.9);
    return m;
  },
  n_ranged() {
    const m = new MB();
    m.cyl(3, 3.4, 0.35, 8, 0, 0.17, 0, 0x2f3a30);
    m.cyl(1.9, 1.9, 0.1, 9, 0.9, 0.38, 0, 0x1c9c98, { glow: true });
    m.beam([-1.8, 0, 0], [-1.4, 4.4, 0.4], 0.75, ROOT, { tip: 0.6, seg: 6 });
    const br: [number, number, number][] = [[0.9, 5.9, 1.6], [-2.8, 6.4, -1.2], [0.4, 6.3, -1.9], [-2.6, 5.6, 2.3], [-0.6, 7.2, 0.5]];
    for (const b of br) m.beam([-1.4, 4.2, 0.4], b, 0.3, ROOT, { tip: 0.2 });
    for (const b of [br[0], br[2]]) { m.beam(b, [b[0], b[1] - 1.5, b[2]], 0.03, 0x8f866e); m.ball(0.3, b[0], b[1] - 1.7, b[2], 0xfff2b0, { glow: true }); }
    m.ball(0.24, -0.72, 2.6, 0.2, 0xfff2b0, { glow: true });
    fungi(m, [[2.4, 0.3, 1.8], [2.7, 0.3, -1.4], [-0.4, 0.3, 2.8]]);
    return m;
  },
  n_cav() {
    const m = new MB();
    m.ball1(2.9, -1.4, 0, 0, 0x4d4854, { sy: 1.05, sz: 1.25 });
    m.ball1(1.5, -2.6, 1.8, 1.6, 0x57525c);
    m.ball(1.5, 1, 0.8, 0, EARTH2, { sx: 0.5, sz: 1.1 });
    m.ball(0.12, 1.75, 1.2, 0.35, 0xffb23a, { glow: true });
    m.ball(0.12, 1.75, 1.2, -0.05, 0xffb23a, { glow: true });
    for (const s of [1, -1]) bones(m, 1.6, 2.4 * s, 3.8, 1.8, -s * 1.7);
    m.beam([2.6, 0.2, 1.2], [3.6, 0.2, 0.6], 0.1, BONE);
    m.beam([2.4, 0.2, -1.6], [3.3, 0.2, -1.2], 0.1, BONE);
    m.ball(0.28, 3, 0.25, -0.4, BONE);
    m.beam([-0.8, 2.6, -1.2], [0.2, 4.6, -1.6], 0.14, BONE, { tip: 0.2 });
    return m;
  },
  n_siege() {
    const m = new MB();
    m.cyl(3.4, 3.9, 0.7, 9, 0, 0.35, 0, EARTH2);
    m.cyl(2.2, 2.2, 0.2, 9, 0.4, 0.72, 0, 0x1a1618);
    for (let k = 0; k < 7; k++) { const a = 0.75 + (k / 7) * Math.PI * 1.75; bones(m, Math.cos(a) * 3.1, Math.sin(a) * 3.1, 4.6 + (k % 2), 1.9, a + Math.PI); }
    m.ball1(0.9, -2.9, 3.6, 0, BONE, { sx: 0.9 });
    m.beam([-2.8, 4.2, 0.5], [-2.3, 6, 1.7], 0.2, BONE, { tip: 0.2 });
    m.beam([-2.8, 4.2, -0.5], [-2.3, 6, -1.7], 0.2, BONE, { tip: 0.2 });
    m.ball(0.15, -2.1, 3.8, 0.3, 0xff8a2a, { glow: true });
    m.ball(0.15, -2.1, 3.8, -0.3, 0xff8a2a, { glow: true });
    m.torus(0.5, 0.1, 2.6, 0.9, 0.8, STEEL, { rx: 1.2 });
    return m;
  },
  n_smith() {
    const m = new MB();
    for (let i = 0; i < 3; i++) m.box(5.4 - i * 1.4, 0.7, 5.4 - i * 1.4, 0, 0.35 + i * 0.7, 0, i % 2 ? 0x4d4854 : 0x3d3944, { ry: i * 0.12 });
    m.cyl(1.05, 1.05, 0.14, 8, 0, 2.14, 0, 0xb02030, { glow: true });
    m.box(0.14, 1.5, 0.7, 2.75, 0.4, 0, 0xb02030, { glow: true, rz: 0.6 });
    for (const [x, z] of [[-2.2, -2.2], [-2.2, 2.2]]) { menhir(m, x, z, 4.8, 0.8, 0.4); m.beam([x, 4.4, z], [x + 1.6, 5.4, z * 0.5], 0.16, BONE, { tip: 0.3 }); }
    m.beam([-1.2, 0, 2.9], [0.4, 2.8, 2.4], 0.08, STEEL);
    m.beam([0.6, 0, 2.9], [-0.6, 2.6, 2.4], 0.08, STEEL);
    m.box(0.8, 1.4, 0.08, -2, 3, 0, BLOOD);
    return m;
  },
  n_tower() {
    // krucze drzewo: uschnięty pień z gniazdami, ptakami i wiszącymi latarniami
    const m = new MB();
    const bark = 0x4a4043, bark2 = 0x3a3236, crow = 0x17151b;
    m.cone(3.2, 1.6, 9, 0, 0.6, 0, EARTH);
    for (let k = 0; k < 5; k++) { const a = k * 1.26; m.beam([Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8], [Math.cos(a) * 0.7, 1.9, Math.sin(a) * 0.7], 0.34, bark2, { tip: 1.3 }); }
    m.beam([0, 0.6, 0], [-0.3, 4.8, 0.2], 1.15, bark, { tip: 0.75, seg: 7 });
    m.beam([-0.3, 4.6, 0.2], [0.2, 8, -0.2], 0.85, bark, { tip: 0.6, seg: 6 });
    const br: [number, number, number, number, number, number][] = [[-0.2, 5, 0.2, 3.1, 7.4, 1.5], [-0.3, 5.6, 0.1, -2.9, 8, -1.3], [0, 7, 0, 1.6, 10, -2.3], [0.1, 7.6, -0.2, -1.5, 10.8, 1.7], [0.2, 7.8, -0.2, 0.7, 11.6, 0.1]];
    for (const [x, y, z, X, Y, Z] of br) m.beam([x, y, z], [X, Y, Z], 0.36, bark2, { tip: 0.3 });
    for (const [X, Y, Z] of [[2.4, 7.2, 1.1], [-2.2, 7.7, -1], [0.3, 9.3, -0.4]]) { m.cyl(1.05, 0.6, 0.6, 8, X, Y, Z, 0x6d5a42, { j: 0.16 }); m.cyl(0.85, 0.85, 0.1, 8, X, Y + 0.28, Z, 0x2b2420); }
    for (const [X, Y, Z, r] of [[2.4, 7.8, 1.1, 0.4], [-2.2, 8.3, -1, 2.2], [0.3, 9.9, -0.4, -0.7], [1.6, 10.2, -2.3, 1.2], [-1.5, 11, 1.7, 3]]) {
      const c = Math.cos(r), q = Math.sin(r);
      m.ball(0.34, X, Y, Z, crow, { sx: 1.5, ry: -r });
      m.ball(0.2, X + c * 0.45, Y + 0.25, Z + q * 0.45, crow);
      m.cone(0.08, 0.3, 4, X + c * 0.72, Y + 0.23, Z + q * 0.72, BONE, { rz: -1.57, ry: -r });
    }
    for (const [X, Y, Z] of [[3, 7.3, 1.5], [-2.8, 7.9, -1.3]]) { m.beam([X, Y, Z], [X, Y - 1.8, Z], 0.04, 0x8f866e); m.box(0.42, 0.6, 0.42, X, Y - 2.1, Z, FUNGUS, { glow: true }); m.box(0.56, 0.12, 0.56, X, Y - 1.75, Z, bark2); m.box(0.56, 0.12, 0.56, X, Y - 2.45, Z, bark2); }
    return m;
  },
  n_wall() {
    const m = new MB();
    m.roof(20.7, 2, 5.6, 0, 0, 0, EARTH, { ry: Math.PI / 2 });
    for (let i = 0; i < 9; i++) menhir(m, 0.2 + (i % 2) * 0.4, -9.2 + i * 2.3, 4.2 + (i % 3) * 0.5, 1.5, 0.2 + i * 0.7, i % 2 ? 0x4a4550 : 0x57525c);
    for (let i = 0; i < 8; i++) {
      const z = -10 + i * 2.6;
      m.beam([0.6, 1 + (i % 3), z], [0.9, 3.8 - (i % 2) * 1.6, z + 2.9], 0.3, ROOT, { tip: 0.8 });
      m.cone(0.12, 1, 4, 1.35, 2.4 + (i % 3) * 0.7, z + 1.3, BONE, { rz: -1.2 });
      m.cone(0.12, 1, 4, 0.8, 4.4, z + 0.8, BONE, { rz: -0.5 });
    }
    m.oz = 10.35;
    m.cyl(1.4, 2, 5.4, 6, 0, 2.7, 0, 0x4a4550);
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4; bones(m, Math.cos(a) * 1.2, Math.sin(a) * 1.2, 8, 1.1, a); }
    m.ball(0.55, 0, 6.3, 0, NAV, { glow: true });
    return m;
  },
  n_gate() {
    const m = new MB();
    for (const s of [1, -1]) {
      m.oz = s * 6.9;
      m.cyl(2, 2.9, 6.4, 7, 0, 3.2, 0, 0x4a4550, { sx: 1 });
      menhir(m, 0.4, s * 2.4, 5.6, 1.8, 0.3);
      m.beam([0.6, 5, -s * 1.2], [0.4, 9.2, -s * 4.4], 0.75, BONE, { tip: 0.6, seg: 6 });
      m.beam([0.4, 9.2, -s * 4.4], [0.3, 10.4, -s * 6.6], 0.45, BONE, { tip: 0.2 });
      m.ball(0.38, 2, 4.2, -s * 1.6, NAV, { glow: true });
      m.oz = 0;
    }
    m.ball1(1.1, 0.4, 8.6, 0, BONE, { sz: 0.9 });
    m.box(0.8, 0.6, 1.2, 1.1, 7.7, 0, BONE);
    m.ball(0.22, 1.35, 8.7, 0.4, NAV, { glow: true });
    m.ball(0.22, 1.35, 8.7, -0.4, NAV, { glow: true });
    m.oz = 10.35;
    m.cyl(1.4, 2, 5.4, 6, 0, 2.7, 0, 0x4a4550);
    return m;
  },
  n_door() {
    const m = new MB();
    for (let i = 0; i < 6; i++) m.beam([0, 0, -3 + i * 1.2], [0, 6 - (i % 2) * 0.7, -3 + i * 1.2], 0.32, i % 2 ? BONE : 0xb0a78c, { tip: 0.5 });
    m.beam([0.25, 1.4, -3.4], [0.25, 2, 3.4], 0.24, ROOT);
    m.beam([0.25, 4.2, -3.4], [0.25, 3.6, 3.4], 0.24, ROOT);
    return m;
  },

  lair() {
    const m = new MB();
    m.ball1(2.6, -0.4, 0.2, 0, 0x7a746a, { sy: 0.95 });
    m.ball1(1.5, -1.6, 0.6, 1.8, 0x8b867c);
    m.ball1(1.3, -1.2, 0.4, -2.1, 0x6e685f);
    m.ball(1.3, 1.6, 0.6, 0, 0x1c1613, { sx: 0.5 });
    m.ball(0.8, -0.6, 2.4, 0.4, MOSS, { sy: 0.4, sx: 1.6 });
    m.box(0.7, 0.5, 0.5, 2.6, 0.3, 1.2, GOLD, { ry: 0.5 });
    m.beam([2.2, 0.2, -1.4], [3.4, 0.2, -1], 0.1, BONE);
    return m;
  },
  pillar() {
    // słup graniczny: rzeźbiony pal z czterema twarzami
    const m = new MB();
    m.cyl(1.7, 2.1, 0.5, 8, 0, 0.25, 0, STONE);
    m.box(0.9, 5.2, 0.9, 0, 3, 0, 0x6d5a48);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5; m.box(0.2, 0.7, 0.2, x, 4.4, z, 0x8a735c); m.box(0.24, 0.16, 0.24, x, 3.7, z, 0x4b3d31); }
    m.box(1.25, 0.3, 1.25, 0, 5.1, 0, 0x8a735c);
    m.cone(0.95, 1.1, 4, 0, 5.8, 0, 0x5a4a3c, { ry: Math.PI / 4 });
    return m;
  },
  plot() {
    const m = new MB();
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; m.box(0.7, 0.35, 0.5, Math.cos(a) * 3.9, 0.15, Math.sin(a) * 3.9, STONE, { ry: -a + Math.PI / 2 }); }
    m.cyl(3.5, 3.6, 0.12, 12, 0, 0.04, 0, 0x8a7350);
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; m.cyl(0.09, 0.11, 1.2, 5, Math.cos(a) * 3.4, 0.6, Math.sin(a) * 3.4, W2); m.box(0.12, 0.22, 0.3, Math.cos(a) * 3.4, 1.1, Math.sin(a) * 3.4, RED); }
    return m;
  },
  rubble() {
    const m = new MB();
    for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.6 + (k % 5) * 0.62; m.box(0.8 + (k % 3) * 0.4, 0.4 + (k % 2) * 0.3, 0.7, Math.cos(a) * r, 0.2, Math.sin(a) * r, k % 2 ? 0x4a4038 : 0x2b2420, { ry: a, rz: (k % 4) * 0.2 }); }
    m.beam([-2, 0.1, 1], [1.5, 1.4, -0.6], 0.18, 0x2b2017);
    m.beam([1.8, 0.1, 1.8], [-0.4, 1.1, 0.2], 0.16, 0x2b2017);
    return m;
  },
  scaffold() {
    const m = new MB();
    for (const [x, z] of [[-3.4, -3.4], [-3.4, 3.4], [3.4, -3.4], [3.4, 3.4]]) m.cyl(0.1, 0.12, 5, 5, x, 2.5, z, W3);
    for (const y of [1.8, 3.8]) for (const s of [1, -1]) { m.beam([-3.4, y, 3.4 * s], [3.4, y, 3.4 * s], 0.08, W3); m.beam([3.4 * s, y, -3.4], [3.4 * s, y, 3.4], 0.08, W3); }
    return m;
  },
  bridge() {
    // most wzdłuż osi x, środek w 0
    const m = new MB();
    const L = 13, y = (x: number) => 1.25 + 0.7 * (1 - (x / L) ** 2);
    for (let i = 0; i < 27; i++) { const x = -L + (i + 0.5) * (26 / 27); m.box(0.9, 0.24, 10.4, x, y(x) - 0.12, 0, i % 3 ? W : W3); }
    for (const s of [1, -1]) {
      for (let i = 0; i <= 6; i++) { const x = -12.4 + i * 4.13; m.cyl(0.2, 0.24, 4.6, 6, x, y(x) - 1.1, s * 5, W2); m.ball(0.28, x, y(x) + 1.35, s * 5, RED); }
      for (let i = 0; i < 6; i++) { const x = -12.4 + i * 4.13; m.beam([x, y(x) + 0.95, s * 5], [x + 4.13, y(x + 4.13) + 0.95, s * 5], 0.1, W3); }
    }
    return m;
  },
};

export const STRUCT_HEIGHT: Record<string, number> = { keep: 20, tower: 13, wall: 7, gate: 9, farm: 5, inf: 6.5, ranged: 6, cav: 5.5, siege: 6.5, smith: 6, lair: 4.5 };
export { VIOLET };
