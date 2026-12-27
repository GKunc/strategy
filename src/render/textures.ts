import * as THREE from 'three';
import { mulberry } from '../sim/map';

// Wszystkie tekstury powstają w kodzie przy pierwszym użyciu i są kafelkowe.

const once = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };

function data(px: Uint8Array, n: number, srgb = false) {
  const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** szum fraktalny z zawijaniem na krawędziach */
function fbm(n: number, base: number, oct: number, seed: number): Float32Array {
  const out = new Float32Array(n * n);
  let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) {
    const f = base << o, r = mulberry(seed + o * 77), L = Float32Array.from({ length: f * f }, () => r());
    for (let j = 0; j < n; j++) {
      const y = (j / n) * f, y0 = Math.floor(y), ty = y - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % f) * f, b = ((y0 + 1) % f) * f;
      for (let i = 0; i < n; i++) {
        const x = (i / n) * f, x0 = Math.floor(x), tx = x - x0, sx = tx * tx * (3 - 2 * tx), c = x0 % f, d = (x0 + 1) % f;
        const p = L[a + c] + (L[a + d] - L[a + c]) * sx, q = L[b + c] + (L[b + d] - L[b + c]) * sx;
        out[j * n + i] += (p + (q - p) * sy) * amp;
      }
    }
    sum += amp;
    amp *= 0.55;
  }
  let lo = 9, hi = -9;
  for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  void sum;
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
/** nachylenie mapy wysokości w kanałach B i A (0.5 = płasko) */
function slopes(px: Uint8Array, h: Float32Array, n: number, k: number) {
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = h[j * n + ((i + 1) % n)] - h[j * n + ((i + n - 1) % n)], dy = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i];
    px[(j * n + i) * 4 + 2] = Math.max(0, Math.min(255, 127.5 - dx * k * 127));
    px[(j * n + i) * 4 + 3] = Math.max(0, Math.min(255, 127.5 - dy * k * 127));
  }
}

/** R: duże plamy, G: drobne ziarno, BA: nachylenie ziarna */
export const noiseTex = once(() => {
  const n = 256, a = fbm(n, 4, 5, 11), b = fbm(n, 24, 3, 29), px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { px[i * 4] = a[i] * 255; px[i * 4 + 1] = b[i] * 255; }
  slopes(px, b, n, 2.2);
  return data(px, n);
});

/** bruk: R wysokość kamienia, G odcień kamienia, BA nachylenie */
export const cobbleTex = once(() => {
  const n = 512, g = 13, r = mulberry(5), px = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
  const P = Array.from({ length: g * g }, () => [0.16 + r() * 0.68, 0.16 + r() * 0.68, r()]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / n) * g, y = (j / n) * g, cx = Math.floor(x), cy = Math.floor(y);
    let f1 = 9, f2 = 9, tone = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = P[((cy + b + g) % g) * g + ((cx + a + g) % g)], dx = cx + a + p[0] - x, dy = cy + b + p[1] - y, d = Math.max(Math.abs(dx), Math.abs(dy)) * 0.45 + Math.hypot(dx, dy) * 0.55;
      if (d < f1) { f2 = f1; f1 = d; tone = p[2]; } else if (d < f2) f2 = d;
    }
    const e = Math.min(1, (f2 - f1) / 0.2), v = e * e * (3 - 2 * e) * (1 - f1 * 0.35);
    h[j * n + i] = v;
    px[(j * n + i) * 4] = v * 255;
    px[(j * n + i) * 4 + 1] = tone * 255;
  }
  slopes(px, h, n, 1.5);
  return data(px, n);
});

function sheet(n: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  draw(g);
  return { c, g };
}
/** liść z ogonkiem w punkcie 0,0 */
function leaf(g: CanvasRenderingContext2D, L: number, w: number) {
  g.beginPath();
  g.moveTo(-L / 2, 0);
  g.bezierCurveTo(-L * 0.2, -w, L * 0.25, -w * 0.8, L / 2, 0);
  g.bezierCurveTo(L * 0.25, w * 0.8, -L * 0.2, w, -L / 2, 0);
  g.fill();
}

/** ściółka z opadłych liści (kolor wstępnie pomnożony przez alfę) */
export const litterTex = once(() => {
  const n = 512, r = mulberry(91);
  const C = ['#d98a1c', '#e8a829', '#c25a14', '#b8330f', '#f0bd45', '#8d4a16', '#d0701a', '#6d3a14'];
  const { c } = sheet(n, (g) => {
    for (let i = 0; i < 520; i++) {
      const x = r() * n, y = r() * n, a = r() * 6.28, L = 11 + r() * 13, w = L * (0.24 + r() * 0.2), col = C[(r() * C.length) | 0];
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
        if (Math.abs(x + ox - n / 2) > n / 2 + 26 || Math.abs(y + oy - n / 2) > n / 2 + 26) continue;
        g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x + ox, y + oy);
        g.fillStyle = 'rgba(20,10,4,.5)';
        g.translate(1.5, 2);
        leaf(g, L, w);
        g.translate(-1.5, -2);
        g.fillStyle = col;
        leaf(g, L, w);
      }
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.premultiplyAlpha = true;
  t.anisotropy = 8;
  return t;
});

/** wycinanka: przezroczyste piksele dostają kolor tła, żeby mipmapy nie ciemniały */
function cutout(n: number, fill: number, draw: (g: CanvasRenderingContext2D) => void) {
  const { g } = sheet(n, draw), im = g.getImageData(0, 0, n, n).data, px = new Uint8Array(im.length);
  // obraz płótna ma początek u góry, tekstura u dołu
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const s = ((n - 1 - j) * n + i) * 4, d = (j * n + i) * 4, a = im[s + 3];
    for (let k = 0; k < 3; k++) px[d + k] = a > 8 ? im[s + k] : fill;
    px[d + 3] = a;
  }
  const t = data(px, n, true);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
const grey = (v: number, warm = 0) => `rgb(${Math.min(255, v + warm)},${v},${Math.max(0, v - warm)})`;

/** kępa liści na gałązce */
export const leafTex = once(() => cutout(256, 165, (g) => {
  const r = mulberry(7);
  g.translate(128, 128);
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, L = 50 + r() * 60; g.strokeStyle = 'rgb(74,58,46)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a + 0.4) * L * 0.5, Math.sin(a + 0.4) * L * 0.5, Math.cos(a) * L, Math.sin(a) * L); g.stroke(); }
  for (let i = 0; i < 210; i++) {
    const a = r() * 6.28, d = Math.pow(r(), 0.62) * 112, x = Math.cos(a) * d, y = Math.sin(a) * d, q = r() * 6.28, L = 20 + r() * 15;
    g.save();
    g.translate(x, y);
    g.rotate(q);
    g.fillStyle = grey(118 + ((i / 210) * 90 + r() * 46), 6);
    leaf(g, L, L * 0.3);
    g.restore();
  }
}));

/** gałąź świerku: nasada u dołu, czubek u góry */
export const needleTex = once(() => cutout(256, 120, (g) => {
  const r = mulberry(17);
  g.lineCap = 'round';
  const spray = (x: number, y: number, a: number, L: number, d: number) => {
    const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L;
    g.strokeStyle = 'rgb(70,56,44)';
    g.lineWidth = 3 - d;
    g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke();
    for (let i = 0; i < L / 2.1; i++) for (const s of [1, -1]) {
      const t = (i * 2.1) / L, n = (15 - t * 6) * (0.75 + r() * 0.5), b = a + s * (0.85 + r() * 0.3);
      g.strokeStyle = grey(86 + t * 70 + r() * 60);
      g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(x + (X - x) * t, y + (Y - y) * t); g.lineTo(x + (X - x) * t + Math.cos(b) * n, y + (Y - y) * t + Math.sin(b) * n); g.stroke();
    }
  };
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) spray(128, 236 - i * 30, -Math.PI / 2 + s * (1.0 - i * 0.04), 112 - i * 13, 1);
  spray(128, 252, -Math.PI / 2, 236, 0);
}));

/** kępa trawy */
export const grassTex = once(() => cutout(256, 150, (g) => {
  const r = mulberry(23);
  for (let i = 0; i < 46; i++) {
    const x = 128 + (r() - 0.5) * 170, h = 110 + r() * 130, lean = (x - 128) * 0.45 + (r() - 0.5) * 60, w = 3 + r() * 4;
    const gr = g.createLinearGradient(0, 256, 0, 256 - h), v = 130 + r() * 90;
    gr.addColorStop(0, grey(v * 0.7)); gr.addColorStop(0.5, grey(v * 0.92)); gr.addColorStop(1, grey(v * 1.1, 18));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - w, 256);
    g.quadraticCurveTo(x - w * 0.5 + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h);
    g.quadraticCurveTo(x + w + lean * 0.3, 256 - h * 0.55, x + w, 256);
    g.fill();
  }
}));
