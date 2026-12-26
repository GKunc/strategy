import { FN } from '../render/fog';
import { HALF, N, WATER_Y } from '../sim/map';
import type { Game } from './game';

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
      let c = [126, 138, 74];
      if (h < WATER_Y - 0.5) c = [62, 104, 118];
      else if (h < WATER_Y) c = [120, 138, 118];
      else if (b) c = h > 5 ? [122, 114, 102] : [66, 86, 50];
      for (const r of m.roads) for (let k = 0; k < r.length - 1; k++) {
        const p = r[k], q = r[k + 1], dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - p.x - dx * t, z - p.z - dz * t) < 1.6) c = [176, 146, 98];
      }
      const o = (j * N + i) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const go = (e: PointerEvent, order: boolean) => {
      const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * HALF * 2 - HALF, z = ((e.clientY - r.top) / r.height) * HALF * 2 - HALF;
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
    const S = canvas.width, g = canvas.getContext('2d')!, k = S / (HALF * 2), X = (x: number) => (x + HALF) * k;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.base, 0, 0, S, S);
    const fg = this.fogC.getContext('2d')!, img = fg.createImageData(FN, FN);
    for (let c = 0; c < FN * FN; c++) img.data[c * 4 + 3] = 235 - view.fog.data[c * 4] * 0.92;
    fg.putImageData(img, 0, 0);
    g.drawImage(this.fogC, 0, 0, S, S);
    const col = (t: number) => (t === player ? '#aef08a' : t === 2 ? '#efe6d0' : '#ff5a3a');
    for (const s of w.sites) {
      if (s.kind === 'fortress') continue;
      g.strokeStyle = view.fog.explored(s.x, s.z) ? col(s.owner) : '#efe6d0';
      g.lineWidth = S / 90;
      const r = (s.kind === 'camp' ? 6 : 4) * (S / 200);
      g.strokeRect(X(s.x) - r, X(s.z) - r, r * 2, r * 2);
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
      g.strokeStyle = '#1a1210';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(X(s.cx), X(s.cz), (s.def.role === 'hero' ? 4.4 : 3.2) * (S / 200), 0, 6.3);
      g.fill(); g.stroke();
    }
    for (const p of this.pings) { g.strokeStyle = `rgba(255,90,58,${1 - p.t / 4})`; g.lineWidth = S / 60; g.beginPath(); g.arc(X(p.x), X(p.z), (6 + ((p.t * 2) % 1) * 18) * (S / 200), 0, 6.3); g.stroke(); }
    const c = [[0, 0], [view.W, 0], [view.W, view.H], [0, view.H]].map(([x, y]) => view.flatPick(x, y));
    g.strokeStyle = '#fff6dc';
    g.lineWidth = S / 130;
    g.beginPath();
    c.forEach((p, i) => (i ? g.lineTo(X(p.x), X(p.z)) : g.moveTo(X(p.x), X(p.z))));
    g.closePath();
    g.stroke();
  }
}
