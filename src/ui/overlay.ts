import { Squad, Structure } from '../sim/world';
import { STRUCT_HEIGHT } from '../render/buildingModels';
import { UNIT_HEIGHT } from '../render/unitModels';
import { drawIcon, Theme } from './icons';
import type { Game } from './game';

/** Paski życia, ikony oddziałów, napisy i ramka zaznaczania: zwykłe płótno 2D nad sceną. */
export class Overlay {
  private g: CanvasRenderingContext2D;
  private icons = new Map<string, HTMLCanvasElement>();
  private texts: { s: string; x: number; y: number; z: number; t: number; c: string }[] = [];
  private dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement, private game: Game) { this.g = canvas.getContext('2d')!; this.resize(); }

  resize() {
    const v = this.game.view;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = v.W * this.dpr;
    this.canvas.height = v.H * this.dpr;
  }

  private ic(key: string, th: Theme) {
    const id = key + th;
    let c = this.icons.get(id);
    if (!c) { c = document.createElement('canvas'); c.width = c.height = 48; drawIcon(c.getContext('2d')!, key, th, 0, 0, 48); this.icons.set(id, c); }
    return c;
  }

  float(s: string, x: number, z: number, c = '#ffd27a') { this.texts.push({ s, x, y: this.game.view.ground(x, z) + 5, z, t: 0, c }); }

  private bar(x: number, y: number, w: number, k: number, c: string, h = 5) {
    const g = this.g;
    g.fillStyle = 'rgba(20,14,12,.8)';
    g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    g.fillStyle = c;
    g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), h);
  }

  draw(dt: number, box: { x0: number; y0: number; x1: number; y1: number } | null) {
    const g = this.g, { view: v, w, player } = this.game;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, v.W, v.H);
    const scale = Math.max(0.75, Math.min(1.25, 80 / v.dist));
    const small = v.W < 800;

    for (const st of w.structs) this.structBar(st, scale);
    for (const s of w.sites) {
      if (s.kind === 'fortress' || !v.fog.explored(s.x, s.z)) continue;
      const p = v.project(s.x, v.ground(s.x, s.z) + 9.5, s.z);
      if (!p.ok) continue;
      const act = v.fog.visible(s.x, s.z) && (s.contested || (s.cap > 0.01 && s.cap < 0.99));
      g.font = `700 ${Math.round(14 * scale)}px "Alegreya Sans", sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(20,14,12,.75)';
      g.fillStyle = s.owner === 2 ? '#efe6d0' : s.owner === player ? '#b9f09a' : '#ff9a80';
      if (act || v.dist < 95) { g.strokeText(s.name, p.x, p.y); g.fillText(s.name, p.x, p.y); }
      if (act) this.bar(p.x, p.y + 6, 60 * scale, s.cap, s.capTeam === player ? '#9be07a' : '#ff6a4a', 6);
    }

    for (const sq of w.squads) {
      if (sq.team !== player && !v.fog.visible(sq.cx, sq.cz)) continue;
      const p = v.project(sq.cx, v.ground(sq.cx, sq.cz) + (UNIT_HEIGHT[sq.def.key] ?? 2.6) + 1.3, sq.cz);
      if (!p.ok) continue;
      const own = sq.team === player, sel = this.game.sel.has(sq), hero = sq.def.role === 'hero';
      const W = (hero ? 46 : 38) * scale, k = w.squadHp(sq);
      const col = own ? (k > 0.55 ? '#8fd66a' : k > 0.28 ? '#f0b548' : '#ff6a4a') : sq.team === 2 ? '#d8b070' : '#f0604a';
      if (sel || hero || sq.team !== 2) {
        const size = (sel ? 24 : hero ? 23 : small ? 16 : 18) * scale;
        const th = (sq.team === 2 ? 0 : w.teams[sq.team].faction) as Theme;
        g.globalAlpha = sel || hero ? 1 : 0.85;
        g.drawImage(this.ic(sq.def.key, th), p.x - size / 2, p.y - size - 3, size, size);
        g.strokeStyle = sel ? '#aef08a' : own ? 'rgba(20,14,12,.85)' : '#d0402a';
        g.lineWidth = sel ? 2 : 1.5;
        g.strokeRect(p.x - size / 2, p.y - size - 3, size, size);
        g.globalAlpha = 1;
      }
      this.bar(p.x, p.y, W, k, col, hero ? 6 : 4);
      if (sq.ttl !== Infinity) this.bar(p.x, p.y + 6, W, sq.ttl / 45, '#a99fe0', 2);
      for (let i = 1; i < sq.level; i++) { g.fillStyle = '#ffc44a'; const x = p.x - W / 2 + 3 + (i - 1) * 7; g.beginPath(); g.moveTo(x, p.y + 7); g.lineTo(x + 3, p.y + 10.5); g.lineTo(x, p.y + 14); g.lineTo(x - 3, p.y + 10.5); g.fill(); }
      const n = this.game.groupOf(sq);
      if (own && n) { g.font = '700 12px "Alegreya Sans", sans-serif'; g.textAlign = 'left'; g.fillStyle = '#ffe6a0'; g.strokeStyle = '#1a1210'; g.lineWidth = 3; g.strokeText(String(n), p.x + W / 2 + 4, p.y + 6); g.fillText(String(n), p.x + W / 2 + 4, p.y + 6); }
    }

    for (const t of this.texts) {
      t.t += dt;
      const p = v.project(t.x, t.y + t.t * 3, t.z);
      g.globalAlpha = Math.max(0, 1 - t.t / 1.8);
      g.font = '700 18px "Alegreya Sans", sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(20,14,12,.8)';
      g.strokeText(t.s, p.x, p.y);
      g.fillStyle = t.c;
      g.fillText(t.s, p.x, p.y);
    }
    g.globalAlpha = 1;
    this.texts = this.texts.filter((t) => t.t < 1.8);

    if (box) {
      const x = Math.min(box.x0, box.x1), y = Math.min(box.y0, box.y1), bw = Math.abs(box.x1 - box.x0), bh = Math.abs(box.y1 - box.y0);
      g.fillStyle = 'rgba(232,222,198,.12)';
      g.fillRect(x, y, bw, bh);
      g.strokeStyle = '#e8dec6';
      g.setLineDash([7, 5]);
      g.lineWidth = 2;
      g.strokeRect(x, y, bw, bh);
      g.setLineDash([]);
    }
  }

  private structBar(st: Structure, scale: number) {
    const { view: v, player } = this.game;
    if (st.dead || (st.team !== player && !v.fog.visible(st.x, st.z))) return;
    const k = st.hp / st.maxHp, sel = this.game.stSel === st || this.game.hoverSt === st;
    if (k > 0.995 && !sel && st.built >= 1 && !st.queue.length) return;
    if (st.team === player && !sel && st.built >= 1 && k > 0.995 && !st.queue.length) return;
    const p = v.project(st.x, v.ground(st.x, st.z) + (STRUCT_HEIGHT[st.def.fn] ?? 6) + 1, st.z);
    if (!p.ok) return;
    const W = (st.def.fn === 'keep' ? 90 : 54) * scale;
    if (st.built < 1) this.bar(p.x, p.y, W, st.built, '#e8dec6', 5);
    else if (k < 0.995 || sel) this.bar(p.x, p.y, W, k, st.team === player ? '#8fd66a' : '#f0604a', 5);
    if (st.team === player && st.queue.length) {
      const q = st.queue[0], th = this.game.w.teams[player].faction as Theme, s = 20 * scale;
      this.g.drawImage(this.ic(q.key, th), p.x - W / 2 - s - 3, p.y - s / 2, s, s);
      this.bar(p.x, p.y + 8, W, q.t / q.total, '#ffc44a', 4);
    }
  }

  /** oddziały w prostokącie ekranu */
  inBox(x0: number, y0: number, x1: number, y1: number): Squad[] {
    const { view: v, w, player } = this.game;
    const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1);
    return w.squads.filter((s) => s.team === player && s.men.some((m) => { const p = v.project(m.x, v.ground(m.x, m.z) + 1, m.z); return p.ok && p.x >= a && p.x <= b && p.y >= c && p.y <= d; }));
  }
}
