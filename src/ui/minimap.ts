import { FN } from '../render/fog';
import { HALF, N, WATER_Y } from '../sim/map';
import { nightAt } from '../render/look';
import type { Game } from './game';

/** okrągła mapa pokazuje koło o takim promieniu; rogi świata to tylko las */
const R = 152;

export class Minimap {
  private base = document.createElement('canvas');
  private fogC = document.createElement('canvas');
  private acc = 1;
  private pings: { x: number; z: number; t: number }[] = [];

  constructor(readonly canvas: HTMLCanvasElement, private game: Game) {
    this.base.width = this.base.height = N;
    this.fogC.width = this.fogC.height = FN;
    const g = this.base.getContext('2d')!, img = g.createImageData(N, N), m = game.w.map;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const h = m.heights[j * (N + 1) + i], b = m.blocked[j * N + i], x = -HALF + i * 2, z = -HALF + j * 2;
      const nt = nightAt(x, z), mix = (d: number[], n: number[]) => d.map((v, k) => v + (n[k] - v) * nt), g0 = ((i * 7 + j * 13) % 5) * 2;
      let c = mix([92 + g0, 74 + g0, 42], [40, 46 + g0, 78 + g0]);
      if (h < WATER_Y - 0.5) c = mix([44, 82, 92], [38, 58, 104]);
      else if (h < WATER_Y) c = mix([92, 98, 82], [60, 74, 110]);
      else if (b) c = h > 5 ? mix([128, 112, 90], [84, 88, 118]) : mix([[168, 92, 26], [186, 122, 34], [146, 52, 24]][(i * 3 + j * 5) % 3], [30, 58, 74]);
      for (const r of m.roads) for (let k = 0; k < r.length - 1; k++) {
        const p = r[k], q = r[k + 1], dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - p.x - dx * t, z - p.z - dz * t) < 1.6) c = mix([222, 192, 134], [132, 138, 176]);
      }
      const o = (j * N + i) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const go = (e: PointerEvent, order: boolean) => {
      const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * R * 2 - R, z = ((e.clientY - r.top) / r.height) * R * 2 - R;
      if (order) game.orderAt(x, z, null, null, false);
      else game.view.glide(x, z);
    };
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); go(e, e.button === 2); });
    canvas.addEventListener('pointermove', (e) => { if (e.buttons & 1) go(e, false); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  ping(x: number, z: number) { this.pings.push({ x, z, t: 0 }); }

  draw(dt: number) {
    this.acc += dt;
    for (const p of this.pings) p.t += dt;
    this.pings = this.pings.filter((p) => p.t < 4);
    if (this.acc < 0.14) return;
    this.acc = 0;
    const { w, view, player, canvas } = this.game.miniCtx(this.canvas);
    const S = canvas.width, g = canvas.getContext('2d')!, k = S / (R * 2), X = (x: number) => (x + R) * k, o = (R - HALF) * k, L = HALF * 2 * k;
    g.imageSmoothingEnabled = true;
    g.fillStyle = '#0c0b10';
    g.fillRect(0, 0, S, S);
    g.drawImage(this.base, o, o, L, L);
    const fg = this.fogC.getContext('2d')!, img = fg.createImageData(FN, FN);
    for (let c = 0; c < FN * FN; c++) { img.data[c * 4] = 12; img.data[c * 4 + 1] = 11; img.data[c * 4 + 2] = 18; img.data[c * 4 + 3] = 226 - view.fog.data[c * 4] * 0.88; }
    fg.putImageData(img, 0, 0);
    g.drawImage(this.fogC, o, o, L, L);
    const col = (t: number) => (t === player ? '#7df5d8' : t === 2 ? '#ffe3ac' : '#ff5a34');
    for (const s of w.sites) {
      if (s.kind === 'fortress') continue;
      g.strokeStyle = view.fog.explored(s.x, s.z) ? col(s.owner) : '#efe6d0';
      g.lineWidth = S / 90;
      const r = (s.kind === 'camp' ? 8 : 5.6) * (S / 200), x = X(s.x), y = X(s.z);
      g.fillStyle = 'rgba(12,11,18,.6)';
      g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = g.strokeStyle;
      g.beginPath(); g.arc(x, y, r * 0.26, 0, 6.3); g.fill();
    }
    for (const s of w.structs) {
      if (s.dead || (s.team !== player && !view.fog.explored(s.x, s.z))) continue;
      g.fillStyle = g.strokeStyle = s.team === 2 ? '#c9a06a' : col(s.team);
      if (s.seg) { g.lineWidth = S / 70; g.beginPath(); g.moveTo(X(s.seg.ax), X(s.seg.az)); g.lineTo(X(s.seg.bx), X(s.seg.bz)); g.stroke(); }
      else { const r = s.r * k * 0.9; g.fillRect(X(s.x) - r, X(s.z) - r, r * 2, r * 2); }
    }
    for (const s of w.squads) {
      if (s.team !== player && !view.fog.visible(s.cx, s.cz)) continue;
      g.fillStyle = s.team === 2 ? '#d8b070' : col(s.team);
      g.strokeStyle = '#0c0b10';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(X(s.cx), X(s.cz), (s.def.role === 'hero' ? 4.4 : 3.2) * (S / 200), 0, 6.3);
      g.fill(); g.stroke();
    }
    for (const p of this.pings) { g.strokeStyle = `rgba(255,90,58,${1 - p.t / 4})`; g.lineWidth = S / 60; g.beginPath(); g.arc(X(p.x), X(p.z), (6 + ((p.t * 2) % 1) * 18) * (S / 200), 0, 6.3); g.stroke(); }
    const c = [[0, 0], [view.W, 0], [view.W, view.H], [0, view.H]].map(([x, y]) => view.flatPick(x, y));
    g.strokeStyle = 'rgba(255,240,205,.8)';
    g.lineWidth = S / 170;
    g.beginPath();
    c.forEach((p, i) => (i ? g.lineTo(X(p.x), X(p.z)) : g.moveTo(X(p.x), X(p.z))));
    g.closePath();
    g.stroke();
  }
}
