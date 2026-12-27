import type { Game } from './game';

/** Mysz, klawiatura i dotyk. */
export class Input {
  keys = new Set<string>();
  mx = -1; my = -1;
  box: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private down: { x: number; y: number; b: number; moved: boolean; t: number } | null = null;
  private touches = new Map<number, { x: number; y: number }>();
  private pinch: { d: number; a: number; mx: number; my: number } | null = null;
  private multi = false;
  private lastTap = { t: 0, x: 0, y: 0 };
  private hold = 0;
  boxMode = false;
  touch = false;
  private off: (() => void)[] = [];

  constructor(private g: Game, el: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener)); };
    on(el, 'pointerdown', (e) => this.pd(e));
    on(window, 'pointermove', (e) => this.pm(e));
    on(window, 'pointerup', (e) => this.pu(e));
    on(window, 'pointercancel', (e) => this.pu(e, true));
    on(el, 'wheel', (e) => { e.preventDefault(); this.g.view.zoom(Math.exp(Math.sign(e.deltaY) * Math.min(0.22, Math.abs(e.deltaY) * 0.0016))); }, { passive: false });
    on(el, 'contextmenu', (e) => e.preventDefault());
    on(window, 'keydown', (e) => this.kd(e));
    on(window, 'keyup', (e) => this.keys.delete(e.code));
    on(window, 'blur', () => { this.keys.clear(); this.mx = -1; });
    on(document, 'mouseleave' as 'pointerleave', () => { this.mx = -1; });
  }
  dispose() { this.off.forEach((f) => f()); clearTimeout(this.hold); }

  private pd(e: PointerEvent) {
    this.touch = e.pointerType === 'touch';
    document.documentElement.dataset.touch = this.touch ? '1' : '';
    if (this.touch) {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size >= 2) { this.multi = true; this.box = null; this.down = null; clearTimeout(this.hold); this.pinch = this.pinchNow(); return; }
      this.multi = false;
      this.down = { x: e.clientX, y: e.clientY, b: 0, moved: false, t: performance.now() };
      if (this.boxMode) this.box = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY };
      else {
        const x = e.clientX, y = e.clientY;
        // przytrzymanie palca rozpoczyna ramkę zaznaczania
        this.hold = window.setTimeout(() => { if (this.down && !this.down.moved && !this.g.mode) { this.box = { x0: x, y0: y, x1: x, y1: y }; navigator.vibrate?.(15); } }, 380);
      }
      if (this.g.mode) this.g.aim(e.clientX, e.clientY);
      return;
    }
    this.mx = e.clientX;
    this.my = e.clientY;
    this.down = { x: e.clientX, y: e.clientY, b: e.button, moved: false, t: performance.now() };
    if (e.button === 1) e.preventDefault();
  }

  private pinchNow() {
    const [a, b] = [...this.touches.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }

  private pan(dx: number, dy: number) { const k = (this.g.view.dist * 1.02) / this.g.view.H; this.g.view.pan(-dx * k, -dy * k * 1.35); }

  private pm(e: PointerEvent) {
    if (e.pointerType === 'touch') {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      const dx = e.clientX - t.x, dy = e.clientY - t.y;
      t.x = e.clientX;
      t.y = e.clientY;
      if (this.touches.size >= 2 && this.pinch) {
        const p = this.pinchNow();
        this.g.view.zoom(this.pinch.d / Math.max(20, p.d));
        let da = p.a - this.pinch.a;
        if (da > Math.PI) da -= Math.PI * 2;
        if (da < -Math.PI) da += Math.PI * 2;
        this.g.view.rotate(da);
        this.pan(p.mx - this.pinch.mx, p.my - this.pinch.my);
        this.pinch = p;
        return;
      }
      if (!this.down) return;
      if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 9) { this.down.moved = true; if (!this.box) clearTimeout(this.hold); }
      if (this.box) { this.box.x1 = e.clientX; this.box.y1 = e.clientY; }
      else if (this.g.mode && this.g.mode.kind !== 'amove') this.g.aim(e.clientX, e.clientY);
      else if (this.down.moved) this.pan(dx, dy);
      return;
    }
    const dx = e.clientX - this.mx, dy = e.clientY - this.my;
    this.mx = e.clientX;
    this.my = e.clientY;
    if (!this.down) return;
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) this.down.moved = true;
    if (this.down.b === 1) this.g.view.rotate(-dx * 0.006);
    if (this.down.b === 1) this.g.view.zoom(1 + dy * 0.004);
    if (this.down.b === 0 && this.down.moved && !this.g.mode) this.box = { x0: this.down.x, y0: this.down.y, x1: e.clientX, y1: e.clientY };
  }

  private pu(e: PointerEvent, cancel = false) {
    clearTimeout(this.hold);
    if (e.pointerType === 'touch') {
      this.touches.delete(e.pointerId);
      if (this.touches.size === 1) { this.pinch = null; return; }
      if (this.touches.size) return;
    }
    const d = this.down, b = this.box, was = this.multi;
    this.down = null;
    this.box = null;
    this.multi = false;
    if (!d || cancel || was) return;
    const add = e.shiftKey;
    if (b && Math.hypot(b.x1 - b.x0, b.y1 - b.y0) > 10) { this.g.selectBox(b, add); if (this.boxMode) this.g.setBoxMode(false); return; }
    if (e.pointerType === 'touch') {
      if (this.g.mode && this.g.mode.kind !== 'amove') { this.g.fireMode(e.clientX, e.clientY); return; }
      if (d.moved) return;
      const now = performance.now(), dbl = now - this.lastTap.t < 330 && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 30;
      this.lastTap = { t: now, x: e.clientX, y: e.clientY };
      this.g.tap(e.clientX, e.clientY, dbl);
      return;
    }
    if (d.b === 0) {
      if (this.g.mode) { this.g.fireMode(e.clientX, e.clientY, add); return; }
      if (!d.moved) this.g.click(e.clientX, e.clientY, add, e.detail >= 2);
    } else if (d.b === 2 && !d.moved) {
      if (this.g.mode) this.g.setMode(null);
      else this.g.command(e.clientX, e.clientY);
    } else if (d.b === 2) this.g.command(e.clientX, e.clientY);
  }

  private kd(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.repeat && !e.code.startsWith('Arrow')) return;
    this.keys.add(e.code);
    const m = /^Digit(\d)$/.exec(e.code);
    if (m) {
      const n = Number(m[1]);
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { e.preventDefault(); this.g.saveGroup(n); } else this.g.callGroup(n);
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    if (this.g.hotkey(e.code)) e.preventDefault();
  }

  update(dt: number) {
    const v = this.g.view, k = this.keys, s = v.dist * 1.05 * dt;
    let x = 0, y = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x--;
    if (k.has('KeyD') || k.has('ArrowRight')) x++;
    if (k.has('KeyW') || k.has('ArrowUp')) y--;
    if (k.has('KeyS') || k.has('ArrowDown')) y++;
    if (!this.touch && this.mx >= 0 && !this.down && this.g.edgeScroll) {
      if (this.mx < 3) x--;
      if (this.mx > v.W - 4) x++;
      if (this.my < 3) y--;
      if (this.my > v.H - 4) y++;
    }
    if (x || y) v.pan(x * s, y * s);
    if (k.has('KeyQ')) v.rotate(-1.5 * dt);
    if (k.has('KeyE')) v.rotate(1.5 * dt);
  }
}
