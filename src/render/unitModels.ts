import { MB } from './mb';

// Modele patrzą w +x, prawa strona to +z.
// Części: 1 lewa noga, 2 prawa noga, 3 ramię tnące, 4 ramię bierne, 5 ramię pchające, 6 łuk, 7 kołysanie, 9 korpus w kucki
const K = {
  skin: 0xd9a47c, linen: 0xe6dcc4, madder: 0xa3262a, steel: 0x9aa3a8, dark: 0x3a2c24, leather: 0x6d4a30, wood: 0x7a5533, gold: 0xd99a2b, fur: 0x5b4030,
  moss: 0x5d7148, hair: 0x8a5a2e,
  bone: 0xd8d2bb, shroud: 0x3d3a48, ghoul: 0x8fa08c, rot: 0x55624f, violet: 0x5d5478, eye: 0xc8ff7a, black: 0x201d24, wolf: 0x4a4650, moss2: 0x46523a,
};

function legs(m: MB, c: number, boot: number, h = 0.85, w = 0.2, gap = 0.17) {
  m.box(w, h * 0.72, w, 0, h * 0.62, -gap, c, { part: 1, piv: [0, h, 0] });
  m.box(w * 1.35, h * 0.3, w * 1.1, 0.04, h * 0.15, -gap, boot, { part: 1, piv: [0, h, 0] });
  m.box(w, h * 0.72, w, 0, h * 0.62, gap, c, { part: 2, piv: [0, h, 0] });
  m.box(w * 1.35, h * 0.3, w * 1.1, 0.04, h * 0.15, gap, boot, { part: 2, piv: [0, h, 0] });
}
function helmet(m: MB, y: number, c = K.steel, trim = K.gold) {
  m.cyl(0.21, 0.25, 0.14, 7, 0, y, 0, trim);
  m.cone(0.23, 0.42, 7, 0, y + 0.26, 0, c);
  m.box(0.05, 0.2, 0.05, 0.25, y - 0.08, 0, trim);
}
function shield(m: MB, r: number, c: number, c2: number) {
  const o = { part: 4, piv: [0, 1.4, -0.35] as [number, number, number] };
  m.cyl(r, r, 0.08, 9, 0.26, 1.12, -0.42, c, { ...o, rz: Math.PI / 2, ry: 0.35 });
  m.cyl(r * 0.52, r * 0.52, 0.1, 4, 0.28, 1.12, -0.43, c2, { ...o, rz: Math.PI / 2, ry: 0.35 });
  m.ball(0.1, 0.34, 1.12, -0.45, K.steel, o);
  m.box(0.16, 0.5, 0.16, 0.06, 1.2, -0.36, c2, o);
}
const RA: [number, number, number] = [0, 1.45, 0.34];

export const UNIT_MODELS: Record<string, () => MB> = {
  druz() {
    const m = new MB();
    legs(m, K.dark, K.leather);
    m.box(0.42, 0.62, 0.6, 0, 1.18, 0, K.steel);
    m.box(0.46, 0.34, 0.64, 0, 0.84, 0, K.madder);
    m.box(0.45, 0.08, 0.63, 0, 1.0, 0, K.leather);
    m.box(0.12, 0.75, 0.56, -0.26, 1.0, 0, K.madder, { rz: -0.12 });
    m.ball(0.2, 0.02, 1.68, 0, K.skin);
    helmet(m, 1.76);
    shield(m, 0.46, K.madder, K.linen);
    m.box(0.16, 0.5, 0.16, 0.1, 1.24, 0.38, K.steel, { part: 3, piv: RA });
    m.box(0.07, 1.0, 0.13, 0.42, 1.55, 0.4, 0xcfd6da, { part: 3, piv: RA, rz: -0.5 });
    m.box(0.08, 0.07, 0.32, 0.2, 1.12, 0.4, K.gold, { part: 3, piv: RA, rz: -0.5 });
    return m;
  },
  wlocz() {
    const m = new MB();
    legs(m, K.linen, K.leather);
    m.box(0.38, 0.62, 0.54, 0, 1.18, 0, K.linen);
    m.box(0.42, 0.36, 0.58, 0, 0.84, 0, K.linen);
    m.box(0.43, 0.1, 0.59, 0, 0.7, 0, K.madder);
    m.box(0.41, 0.08, 0.57, 0, 1.02, 0, K.madder);
    m.box(0.4, 0.22, 0.58, 0, 1.4, 0, K.fur);
    m.ball(0.2, 0.02, 1.68, 0, K.skin);
    m.cyl(0.2, 0.25, 0.22, 7, 0, 1.84, 0, K.leather);
    m.cyl(0.26, 0.26, 0.1, 7, 0, 1.76, 0, K.fur);
    shield(m, 0.36, K.gold, K.dark);
    m.box(0.15, 0.45, 0.15, 0.12, 1.2, 0.36, K.linen, { part: 5, piv: RA });
    m.beam([-0.9, 1.15, 0.42], [1.95, 1.65, 0.42], 0.035, K.wood, { part: 5, piv: RA });
    m.cone(0.09, 0.4, 4, 2.1, 1.68, 0.42, 0xcfd6da, { part: 5, piv: RA, rz: -Math.PI / 2 + 0.17 });
    return m;
  },
  lucz() {
    const m = new MB();
    legs(m, K.leather, K.dark);
    m.box(0.36, 0.6, 0.5, 0, 1.17, 0, K.moss);
    m.box(0.4, 0.34, 0.54, 0, 0.84, 0, K.moss);
    m.box(0.39, 0.07, 0.53, 0, 1.0, 0, K.linen);
    m.ball(0.19, 0.03, 1.65, 0, K.skin);
    m.cone(0.29, 0.5, 6, -0.05, 1.82, 0, K.moss, { rz: 0.35 });
    m.cyl(0.1, 0.09, 0.6, 5, -0.3, 1.35, 0.1, K.leather, { rx: 0.4 });
    m.box(0.05, 0.14, 0.12, -0.3, 1.7, 0.22, K.linen, { rx: 0.4 });
    const o = { part: 6, piv: [0, 1.4, 0] as [number, number, number] };
    m.box(0.55, 0.13, 0.13, 0.32, 1.38, -0.26, K.linen, o);
    m.box(0.35, 0.13, 0.13, 0.16, 1.36, 0.26, K.linen, { ...o, ry: 0.5 });
    m.beam([0.62, 1.38, -0.26], [0.42, 2.12, -0.26], 0.045, K.wood, { ...o, tip: 0.5 });
    m.beam([0.62, 1.38, -0.26], [0.42, 0.64, -0.26], 0.045, K.wood, { ...o, tip: 0.5 });
    m.box(0.015, 1.46, 0.015, 0.41, 1.38, -0.26, K.linen, o);
    return m;
  },
  konni() {
    const m = new MB();
    const h = 0x7b4a2a, mane = 0x2e2019;
    m.ball1(0.58, 0, 1.45, 0, h, { sx: 1.75, sy: 0.95, sz: 0.82 });
    m.beam([0.75, 1.6, 0], [1.4, 2.35, 0], 0.32, h, { tip: 0.6 });
    m.box(0.68, 0.3, 0.28, 1.66, 2.3, 0, h, { rz: -0.55 });
    m.box(0.12, 0.85, 0.12, 1.0, 2.2, 0, mane, { rz: -0.72 });
    m.cone(0.07, 0.2, 4, 1.4, 2.6, 0.1, h);
    m.cone(0.07, 0.2, 4, 1.4, 2.6, -0.1, h);
    m.beam([-0.95, 1.7, 0], [-1.35, 0.85, 0], 0.13, mane, { tip: 0.4 });
    for (const [x, z, p] of [[0.65, -0.3, 1], [0.65, 0.3, 2], [-0.7, -0.3, 2], [-0.7, 0.3, 1]] as const) {
      m.cyl(0.13, 0.09, 1.15, 5, x, 0.6, z, h, { part: p, piv: [x, 1.2, z], sx: 1 });
      m.box(0.2, 0.14, 0.18, x + 0.03, 0.07, z, mane, { part: p, piv: [x, 1.2, z] });
    }
    m.box(1.15, 0.12, 1.0, -0.05, 1.95, 0, K.madder);
    m.box(1.1, 0.55, 0.06, -0.05, 1.66, 0.52, K.madder);
    m.box(1.1, 0.55, 0.06, -0.05, 1.66, -0.52, K.madder);
    m.box(1.12, 0.08, 1.12, -0.05, 1.42, 0, K.linen);
    m.box(0.4, 0.66, 0.56, -0.05, 2.36, 0, K.steel);
    m.box(0.2, 0.7, 0.18, 0.08, 1.8, 0.56, K.dark);
    m.box(0.2, 0.7, 0.18, 0.08, 1.8, -0.56, K.dark);
    m.box(0.1, 0.9, 0.62, -0.38, 2.2, 0, K.linen, { rz: -0.35 });
    m.ball(0.2, -0.03, 2.86, 0, K.skin);
    m.oy = 1.18;
    m.ox = -0.05;
    helmet(m, 1.76);
    m.ox = m.oy = 0;
    const o = { part: 5, piv: [0, 2.5, 0.36] as [number, number, number] };
    m.box(0.15, 0.5, 0.15, 0.08, 2.3, 0.4, K.steel, o);
    m.beam([-0.9, 2.1, 0.48], [2.5, 2.45, 0.48], 0.045, K.wood, o);
    m.cone(0.1, 0.4, 4, 2.68, 2.47, 0.48, 0xcfd6da, { ...o, rz: -Math.PI / 2 + 0.1 });
    m.box(0.55, 0.3, 0.03, 1.95, 2.24, 0.48, K.madder, o);
    return m;
  },
  miotacz() {
    const m = new MB();
    const w = K.wood, d = 0x5b3e26;
    m.box(4.2, 0.28, 0.3, 0, 0.85, -0.95, w);
    m.box(4.2, 0.28, 0.3, 0, 0.85, 0.95, w);
    for (const x of [-1.6, 0, 1.6]) m.box(0.26, 0.24, 2.1, x, 0.9, 0, d);
    for (const [x, z] of [[-1.4, -1.25], [-1.4, 1.25], [1.4, -1.25], [1.4, 1.25]]) {
      m.cyl(0.68, 0.68, 0.18, 10, x, 0.68, z, d, { rx: Math.PI / 2 });
      m.cyl(0.18, 0.18, 0.26, 6, x, 0.68, z, K.steel, { rx: Math.PI / 2 });
    }
    for (const z of [-0.8, 0.8]) {
      m.beam([-0.9, 0.95, z], [0.25, 3.1, z], 0.13, w);
      m.beam([1.3, 0.95, z], [0.25, 3.1, z], 0.13, w);
    }
    m.cyl(0.12, 0.12, 1.9, 6, 0.25, 3.05, 0, K.steel, { rx: Math.PI / 2 });
    const o = { part: 8, piv: [0.25, 3.05, 0] as [number, number, number] };
    m.beam([1.35, 3.55, 0], [-2.6, 1.55, 0], 0.13, w, o);
    m.box(0.9, 0.9, 0.95, 1.55, 3.1, 0, d, o);
    m.box(0.95, 0.12, 1.0, 1.55, 3.3, 0, K.steel, o);
    m.ball(0.42, -2.65, 1.75, 0, 0x8a8680, o);
    m.box(0.06, 0.6, 0.9, -1.9, 1.3, 0, K.madder);
    return m;
  },
  racibor() {
    const m = new MB();
    legs(m, K.dark, K.leather, 0.92, 0.25, 0.2);
    m.box(0.52, 0.72, 0.78, 0, 1.32, 0, K.steel);
    m.box(0.56, 0.42, 0.8, 0, 0.92, 0, K.madder);
    m.box(0.57, 0.12, 0.82, 0, 0.74, 0, K.gold);
    m.box(0.55, 0.1, 0.8, 0, 1.1, 0, K.gold);
    m.box(0.14, 1.35, 0.95, -0.4, 1.05, 0, K.madder, { rz: -0.2, part: 7, piv: [-0.2, 1.6, 0] });
    m.box(0.16, 0.12, 0.98, -0.54, 0.42, 0, K.gold, { rz: -0.2, part: 7, piv: [-0.2, 1.6, 0] });
    m.ball1(0.36, -0.06, 1.68, 0, K.fur, { sy: 0.55, sz: 1.35 });
    m.ball(0.23, 0.05, 1.98, 0, K.skin);
    m.cone(0.2, 0.42, 5, 0.14, 1.78, 0, K.hair, { rx: Math.PI });
    m.cyl(0.25, 0.27, 0.12, 8, 0.02, 2.1, 0, K.gold);
    for (let i = 0; i < 6; i++) m.cone(0.05, 0.16, 4, 0.02 + Math.cos(i * 1.05) * 0.24, 2.23, Math.sin(i * 1.05) * 0.24, K.gold);
    m.cone(0.22, 0.32, 8, 0.02, 2.3, 0, K.madder);
    const P: [number, number, number] = [0, 1.62, 0.46];
    m.box(0.2, 0.62, 0.2, 0.12, 1.36, 0.5, K.steel, { part: 3, piv: P });
    m.beam([0.0, 0.85, 0.54], [0.85, 2.5, 0.54], 0.05, K.wood, { part: 3, piv: P });
    m.box(0.62, 0.5, 0.08, 0.98, 2.2, 0.54, 0xcfd6da, { part: 3, piv: P, rz: -0.48 });
    m.box(0.3, 0.24, 0.1, 0.72, 2.32, 0.54, K.gold, { part: 3, piv: P, rz: -0.48 });
    m.box(0.2, 0.62, 0.2, 0.08, 1.36, -0.5, K.steel, { part: 4, piv: [0, 1.62, -0.46] });
    return m;
  },
  mirawa() {
    const m = new MB();
    m.cone(0.52, 1.35, 8, 0, 0.68, 0, K.linen);
    m.cyl(0.47, 0.5, 0.12, 8, 0, 0.14, 0, K.madder);
    m.cyl(0.39, 0.42, 0.09, 8, 0, 0.36, 0, K.madder);
    m.box(0.32, 0.55, 0.46, 0, 1.3, 0, K.linen);
    m.box(0.34, 0.4, 0.2, 0.01, 1.32, 0, K.madder);
    m.box(0.34, 0.08, 0.48, 0, 1.08, 0, K.gold);
    m.ball(0.2, 0.02, 1.76, 0, K.skin);
    m.ball(0.23, -0.07, 1.78, 0, 0xc98a3a);
    m.beam([-0.18, 1.7, 0.1], [-0.32, 0.8, 0.14], 0.09, 0xc98a3a, { tip: 0.5, part: 7, piv: [-0.1, 1.7, 0] });
    for (let i = 0; i < 8; i++) m.ball(0.075, 0.0 + Math.cos(i * 0.785) * 0.21, 1.92, Math.sin(i * 0.785) * 0.21, i % 2 ? K.madder : 0xf3e27a);
    m.beam([0, 1.45, -0.24], [0.42, 1.2, -0.3], 0.08, K.linen, { part: 4, piv: [0, 1.45, -0.24] });
    const P: [number, number, number] = [0, 1.45, 0.24];
    m.beam([0, 1.45, 0.24], [0.42, 1.3, 0.3], 0.08, K.linen, { part: 3, piv: P });
    m.beam([0.44, 0.1, 0.32], [0.44, 2.3, 0.32], 0.045, 0xe8e2d4, { part: 3, piv: P });
    m.beam([0.44, 2.1, 0.32], [0.64, 2.55, 0.4], 0.03, 0xe8e2d4, { part: 3, piv: P });
    m.beam([0.44, 2.1, 0.32], [0.26, 2.55, 0.22], 0.03, 0xe8e2d4, { part: 3, piv: P });
    m.ball(0.14, 0.45, 2.42, 0.32, 0xffb23a, { glow: true });
    return m;
  },
  upiory() {
    const m = new MB();
    legs(m, K.ghoul, K.ghoul, 0.75, 0.15, 0.15);
    m.box(0.3, 0.55, 0.46, 0.08, 1.05, 0, K.ghoul, { rz: -0.35 });
    m.box(0.42, 0.55, 0.52, 0, 0.85, 0, K.shroud, { rz: -0.1 });
    m.cone(0.34, 0.6, 5, -0.06, 0.55, 0, K.shroud, { rx: Math.PI });
    m.box(0.36, 0.3, 0.56, 0.1, 1.3, 0, K.shroud, { rz: -0.35 });
    m.ball(0.19, 0.3, 1.5, 0, K.ghoul);
    m.cone(0.26, 0.45, 5, 0.18, 1.6, 0, K.shroud, { rz: 0.5 });
    m.ball(0.05, 0.47, 1.52, 0.08, K.eye, { glow: true });
    m.ball(0.05, 0.47, 1.52, -0.08, K.eye, { glow: true });
    const P: [number, number, number] = [0.12, 1.32, 0.28];
    m.beam([0.12, 1.32, 0.28], [0.62, 0.95, 0.34], 0.07, K.ghoul, { part: 3, piv: P });
    m.box(0.06, 0.4, 0.05, 0.66, 1.05, 0.34, K.wood, { part: 3, piv: P, rz: -0.6 });
    m.torus(0.24, 0.05, 0.92, 1.28, 0.34, 0x8b7a6a, { part: 3, piv: P });
    m.beam([0.12, 1.32, -0.28], [0.68, 1.0, -0.34], 0.07, K.ghoul, { part: 4, piv: [0.12, 1.32, -0.28] });
    m.cone(0.09, 0.26, 4, 0.78, 0.94, -0.35, K.bone, { part: 4, piv: [0.12, 1.32, -0.28], rz: -2.1 });
    return m;
  },
  kosci() {
    const m = new MB();
    legs(m, K.bone, K.bone, 0.85, 0.11, 0.15);
    m.box(0.2, 0.16, 0.36, 0, 0.88, 0, K.bone);
    m.box(0.09, 0.5, 0.09, -0.04, 1.15, 0, K.bone);
    for (let i = 0; i < 3; i++) m.box(0.28, 0.06, 0.44 - i * 0.05, 0.02, 1.36 - i * 0.13, 0, K.bone);
    m.box(0.32, 0.14, 0.6, 0, 1.46, 0, K.violet);
    m.box(0.06, 0.8, 0.44, -0.2, 1.05, 0, K.violet, { rz: -0.15 });
    m.ball(0.19, 0.03, 1.7, 0, K.bone);
    m.box(0.16, 0.1, 0.18, 0.12, 1.57, 0, K.bone);
    m.ball(0.045, 0.19, 1.72, 0.07, K.eye, { glow: true });
    m.ball(0.045, 0.19, 1.72, -0.07, K.eye, { glow: true });
    m.beam([-0.02, 1.84, 0.1], [-0.12, 2.18, 0.26], 0.05, 0x9c9276, { tip: 0.2 });
    m.beam([-0.02, 1.84, -0.1], [-0.12, 2.18, -0.26], 0.05, 0x9c9276, { tip: 0.2 });
    m.box(0.1, 0.42, 0.1, 0.12, 1.24, 0.33, K.bone, { part: 5, piv: RA });
    m.box(0.1, 0.42, 0.1, 0.12, 1.24, -0.33, K.bone, { part: 5, piv: RA });
    m.beam([-0.9, 1.1, 0.38], [2.1, 1.6, 0.38], 0.045, 0x9c9276, { part: 5, piv: RA });
    m.cone(0.11, 0.5, 3, 2.28, 1.63, 0.38, K.bone, { part: 5, piv: RA, rz: -Math.PI / 2 + 0.17 });
    return m;
  },
  licha() {
    const m = new MB();
    const s = 0x7d6f8c;
    legs(m, s, K.black, 0.72, 0.13, 0.14);
    m.ball(0.33, 0.02, 1.0, 0, s, { sy: 1.15 });
    m.cone(0.36, 0.5, 6, 0, 0.62, 0, K.moss2, { rx: Math.PI });
    m.ball1(0.31, 0.16, 1.55, 0, s);
    m.ball(0.15, 0.4, 1.6, 0, 0xfff2b0, { glow: true });
    m.ball(0.07, 0.52, 1.6, 0, K.black);
    m.cone(0.07, 0.34, 4, 0.05, 1.85, 0.2, K.black, { rx: 0.6 });
    m.cone(0.07, 0.34, 4, 0.05, 1.85, -0.2, K.black, { rx: -0.6 });
    m.ball(0.26, -0.32, 1.12, 0, K.leather);
    const P: [number, number, number] = [0, 1.25, 0.28];
    m.beam([0, 1.25, 0.28], [0.1, 1.75, 0.5], 0.07, s, { part: 3, piv: P });
    m.beam([0.02, 1.7, 0.52], [0.3, 2.0, 0.52], 0.06, K.bone, { part: 3, piv: P });
    m.beam([0, 1.25, -0.28], [0.4, 0.95, -0.36], 0.07, s, { part: 4, piv: [0, 1.25, -0.28] });
    return m;
  },
  wilki() {
    const m = new MB();
    const f = K.wolf, f2 = 0x2f2c35;
    m.ball1(0.62, 0.4, 1.35, 0, f, { sx: 1.15, sy: 1, sz: 0.95 });
    m.ball1(0.46, -0.55, 1.12, 0, f, { sx: 1.3, sy: 0.85, sz: 0.85 });
    m.ball(0.5, 0.35, 1.66, 0, f2, { sx: 1.2, sy: 0.6, sz: 0.9 });
    m.box(0.55, 0.42, 0.44, 1.12, 1.72, 0, f, { rz: -0.15 });
    m.box(0.45, 0.2, 0.26, 1.5, 1.6, 0, f2, { rz: -0.15 });
    m.box(0.35, 0.08, 0.2, 1.45, 1.44, 0, K.bone, { rz: -0.35 });
    m.cone(0.11, 0.36, 4, 0.98, 2.05, 0.16, f2);
    m.cone(0.11, 0.36, 4, 0.98, 2.05, -0.16, f2);
    m.ball(0.06, 1.38, 1.8, 0.16, 0xffb23a, { glow: true });
    m.ball(0.06, 1.38, 1.8, -0.16, 0xffb23a, { glow: true });
    m.beam([-1.05, 1.2, 0], [-1.75, 0.95, 0], 0.17, f2, { tip: 0.2, part: 7, piv: [-1, 1.2, 0] });
    for (const [x, z, p, r] of [[0.7, -0.42, 1, 0.2], [0.7, 0.42, 3, 0.2], [-0.7, -0.32, 2, 0.16], [-0.7, 0.32, 1, 0.16]] as const) {
      m.cyl(r, r * 0.6, 1.1, 5, x, 0.62, z, f, { part: p, piv: [x, 1.2, z] });
      m.box(0.34, 0.14, 0.28, x + 0.08, 0.07, z, f2, { part: p, piv: [x, 1.2, z] });
    }
    m.box(0.2, 0.3, 0.98, 0.15, 1.1, 0, K.madder, { rz: 0.3 });
    return m;
  },
  bies() {
    const m = new MB();
    const h = 0x4b4038, moss = 0x5a6b3c, horn = 0xc9bd9c;
    for (const [z, p] of [[-0.75, 1], [0.75, 2]] as const) {
      m.cyl(0.52, 0.4, 1.9, 7, 0, 1.15, z, h, { part: p, piv: [0, 2.1, z] });
      m.box(1.0, 0.4, 0.8, 0.15, 0.2, z, 0x2b2420, { part: p, piv: [0, 2.1, z] });
    }
    m.ball1(1.35, 0, 3.1, 0, h, { sx: 0.95, sy: 1.1, sz: 1.15 });
    m.ball1(1.15, 0.15, 4.2, 0, h, { sx: 1, sy: 0.85, sz: 1.35 });
    m.ball(1.0, -0.35, 4.75, 0, moss, { sx: 1.1, sy: 0.5, sz: 1.4 });
    m.ball(0.5, -0.8, 3.6, 0.5, moss);
    m.ball(0.45, -0.9, 3.0, -0.4, moss);
    m.ball1(0.62, 1.05, 4.6, 0, h, { sx: 1.1 });
    m.box(0.6, 0.35, 0.6, 1.5, 4.35, 0, 0x3a3029);
    m.cone(0.09, 0.35, 4, 1.7, 4.6, 0.2, horn);
    m.cone(0.09, 0.35, 4, 1.7, 4.6, -0.2, horn);
    m.ball(0.11, 1.62, 4.82, 0.26, 0xff8a2a, { glow: true });
    m.ball(0.11, 1.62, 4.82, -0.26, 0xff8a2a, { glow: true });
    for (const s of [1, -1]) {
      m.beam([0.95, 5.0, 0.35 * s], [0.5, 5.9, 1.2 * s], 0.2, horn, { tip: 0.65 });
      m.beam([0.5, 5.9, 1.2 * s], [0.9, 7.0, 1.7 * s], 0.13, horn, { tip: 0.2 });
      m.beam([0.62, 5.6, 0.95 * s], [1.3, 6.1, 1.2 * s], 0.09, horn, { tip: 0.2 });
      m.beam([0.5, 5.9, 1.2 * s], [0.1, 6.6, 1.95 * s], 0.09, horn, { tip: 0.2 });
      const P: [number, number, number] = [0.1, 4.3, 1.4 * s];
      m.beam([0.1, 4.3, 1.4 * s], [0.6, 2.9, 1.85 * s], 0.42, h, { part: s > 0 ? 3 : 3, piv: P, seg: 6 });
      m.beam([0.6, 2.9, 1.85 * s], [1.4, 1.7, 1.7 * s], 0.46, 0x3a3029, { part: 3, piv: P, seg: 6 });
      m.ball(0.55, 1.5, 1.5, 1.7 * s, 0x2b2420, { part: 3, piv: P });
    }
    return m;
  },
  czernawa() {
    const m = new MB();
    const dress = 0x5a1622, pale = 0xcdc7c9;
    legs(m, pale, K.black, 0.9, 0.16, 0.16);
    m.cone(0.44, 0.75, 6, -0.03, 0.8, 0, dress);
    m.box(0.3, 0.6, 0.44, 0, 1.3, 0, dress);
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) m.cone(0.11, 0.55, 3, -0.12 - i * 0.05, 1.5 - i * 0.06, s * (0.3 + i * 0.09), i % 2 ? 0x6e5a48 : K.black, { rx: s * 2.3, part: 7, piv: [0, 1.5, 0] });
    m.ball(0.2, 0.04, 1.82, 0, pale);
    m.ball(0.25, -0.07, 1.86, 0, K.black);
    m.beam([-0.15, 1.8, 0], [-0.55, 0.75, 0], 0.22, K.black, { tip: 0.3, part: 7, piv: [-0.1, 1.8, 0] });
    m.ball(0.05, 0.23, 1.85, 0.08, 0xffc23a, { glow: true });
    m.ball(0.05, 0.23, 1.85, -0.08, 0xffc23a, { glow: true });
    for (const s of [1, -1]) {
      const P: [number, number, number] = [0, 1.5, 0.28 * s];
      const part = s > 0 ? 3 : 4;
      m.beam([0, 1.5, 0.28 * s], [0.6, 1.2, 0.44 * s], 0.08, pale, { part, piv: P });
      for (let i = -1; i <= 1; i++) m.cone(0.04, 0.5, 3, 0.84, 1.14, 0.44 * s + i * 0.1, K.bone, { part, piv: P, rz: -1.8 });
    }
    return m;
  },
  morzyslaw() {
    const m = new MB();
    const robe = 0x26232c, mask = 0x8a6a42;
    m.cone(0.58, 1.6, 8, 0, 0.8, 0, robe);
    m.cyl(0.52, 0.56, 0.12, 8, 0, 0.16, 0, 0x6b7d4a);
    m.box(0.36, 0.55, 0.62, 0, 1.45, 0, robe);
    m.ball1(0.32, -0.05, 1.72, 0, 0x3b4430, { sy: 0.5, sz: 1.5 });
    m.box(0.3, 0.52, 0.3, 0.05, 2.0, 0, mask);
    m.box(0.08, 0.3, 0.07, 0.22, 1.96, 0, 0x6d5233);
    m.box(0.36, 0.08, 0.36, 0.05, 2.28, 0, 0x6d5233);
    m.cone(0.2, 0.34, 4, 0.05, 2.48, 0, mask, { ry: Math.PI / 4 });
    m.ball(0.05, 0.22, 2.08, 0.09, 0x9dff6a, { glow: true });
    m.ball(0.05, 0.22, 2.08, -0.09, 0x9dff6a, { glow: true });
    const P: [number, number, number] = [0, 1.62, 0.32];
    m.beam([0, 1.62, 0.32], [0.5, 1.4, 0.42], 0.1, robe, { part: 3, piv: P });
    m.beam([0.52, 0.1, 0.44], [0.52, 2.6, 0.44], 0.05, 0x3a2c24, { part: 3, piv: P });
    m.beam([0.52, 2.6, 0.44], [0.86, 2.75, 0.44], 0.04, 0x3a2c24, { part: 3, piv: P });
    m.ball(0.16, 0.86, 2.45, 0.44, 0x9dff6a, { glow: true });
    m.beam([0, 1.62, -0.32], [0.42, 1.25, -0.4], 0.1, robe, { part: 4, piv: [0, 1.62, -0.32] });
    return m;
  },
  zmij() {
    const m = new MB();
    const a = 0x2f4038, b = 0xb8622a, horn = 0xcfc4a2;
    const spine: [number, number, number, number][] = [[-3.6, 0.2, 0.9, 0.7], [-2.9, 1.5, 0.5, 0.95], [-1.9, 2.1, -0.1, 1.15], [-0.9, 1.4, -0.3, 1.3], [-0.2, 1.3, 0, 1.45], [0.2, 2.6, 0, 1.35], [0.3, 3.9, 0, 1.2], [0.5, 5.1, 0, 1.05], [1.0, 6.1, 0, 0.95]];
    spine.forEach(([x, y, z, r], i) => {
      const o = { part: i > 4 ? 7 : 0, piv: [0, 1.2, 0] as [number, number, number] };
      m.ball1(r, x, y, z, a, o);
      if (i > 3) m.ball(r * 0.8, x + r * 0.42, y - 0.05, z, b, o);
      m.cone(r * 0.28, r * 0.9, 4, x - r * 0.75, y + r * 0.6, z, horn, { ...o, rz: 0.9 });
    });
    const o = { part: 7, piv: [0, 1.2, 0] as [number, number, number] };
    m.box(1.9, 0.8, 1.35, 2.1, 6.5, 0, a, { ...o, rz: -0.12 });
    m.box(1.6, 0.35, 1.1, 2.1, 5.85, 0, b, { ...o, rz: -0.35 });
    for (const s of [1, -1]) {
      m.beam([1.4, 6.8, 0.45 * s], [0.3, 7.9, 0.95 * s], 0.2, horn, { ...o, tip: 0.15 });
      m.cone(0.1, 0.45, 4, 2.8, 6.1, 0.45 * s, horn, { ...o, rx: Math.PI });
      m.cone(0.1, 0.45, 4, 2.3, 6.1, 0.55 * s, horn, { ...o, rx: Math.PI });
    }
    return m;
  },
  niedzwiedzie() {
    const m = new MB();
    const f = 0x5a3d28, f2 = 0x3f2a1c;
    m.ball1(0.85, 0, 1.35, 0, f, { sx: 1.45, sy: 1, sz: 0.95 });
    m.ball(0.55, 0.6, 1.85, 0, f, { sx: 1.1, sy: 0.7 });
    m.ball1(0.46, 1.35, 1.55, 0, f);
    m.box(0.45, 0.28, 0.32, 1.78, 1.42, 0, f2);
    m.ball(0.13, 1.2, 1.98, 0.28, f2);
    m.ball(0.13, 1.2, 1.98, -0.28, f2);
    for (const [x, z, p] of [[0.7, -0.5, 1], [0.7, 0.5, 3], [-0.75, -0.5, 2], [-0.75, 0.5, 1]] as const) {
      m.cyl(0.3, 0.25, 1.0, 6, x, 0.5, z, f2, { part: p, piv: [x, 1.1, z] });
    }
    return m;
  },
};

/** skala modeli na polu bitwy: lekko powiększone, żeby były czytelne z góry */
export const UNIT_SCALE: Record<string, number> = { bies: 0.95, zmij: 1.05, miotacz: 0.95, racibor: 1.5, mirawa: 1.5, czernawa: 1.5, morzyslaw: 1.45 };
export const DEFAULT_SCALE = 1.18;
export const UNIT_HEIGHT: Record<string, number> = { bies: 7, zmij: 9, miotacz: 4.4, konni: 3.8, wilki: 2.8, racibor: 3.8, mirawa: 3.7, czernawa: 3.4, morzyslaw: 3.9, niedzwiedzie: 2.8 };
