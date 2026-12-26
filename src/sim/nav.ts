import { CELL, HALF, N } from './map';

/** Siatka nawigacji: przejezdność osobno dla każdej strony (bramy wpuszczają tylko swoich). */
export class Nav {
  readonly occ = new Int32Array(N * N); // id budowli zajmującej komórkę
  readonly pass: Uint8Array[] = [new Uint8Array(N * N), new Uint8Array(N * N), new Uint8Array(N * N)];
  private pen: Uint8Array[] = [new Uint8Array(N * N), new Uint8Array(N * N), new Uint8Array(N * N)];
  private g = new Float32Array(N * N);
  private f = new Float32Array(N * N);
  private from = new Int32Array(N * N);
  private stamp = new Int32Array(N * N);
  private closed = new Int32Array(N * N);
  private run = 0;
  private heap: number[] = [];

  constructor(private readonly fixed: Uint8Array) {
    this.rebuild(() => false);
  }

  rebuild(gateOpen: (id: number, team: number, cell: number) => boolean) {
    for (let t = 0; t < 3; t++) {
      const p = this.pass[t], pen = this.pen[t];
      for (let c = 0; c < N * N; c++) {
        const o = this.occ[c];
        p[c] = this.fixed[c] ? 0 : o === 0 ? 1 : gateOpen(o, t, c) ? 1 : 0;
      }
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          let k = 0;
          if (i === 0 || !p[j * N + i - 1]) k++;
          if (i === N - 1 || !p[j * N + i + 1]) k++;
          if (j === 0 || !p[(j - 1) * N + i]) k++;
          if (j === N - 1 || !p[(j + 1) * N + i]) k++;
          pen[j * N + i] = k;
        }
      }
    }
  }

  cell(x: number, z: number): number {
    const i = Math.max(0, Math.min(N - 1, Math.floor((x + HALF) / CELL)));
    const j = Math.max(0, Math.min(N - 1, Math.floor((z + HALF) / CELL)));
    return j * N + i;
  }
  cx(c: number) { return -HALF + ((c % N) + 0.5) * CELL; }
  cz(c: number) { return -HALF + (Math.floor(c / N) + 0.5) * CELL; }
  free(team: number, x: number, z: number) { return this.pass[team][this.cell(x, z)] === 1; }

  /** najbliższa wolna komórka */
  nearestFree(team: number, x: number, z: number, max = 14): { x: number; z: number } {
    const c = this.cell(x, z);
    if (this.pass[team][c]) return { x, z };
    const ci = c % N, cj = Math.floor(c / N);
    let best = -1, bd = Infinity;
    for (let r = 1; r <= max && best < 0; r++) {
      for (let j = cj - r; j <= cj + r; j++) {
        for (let i = ci - r; i <= ci + r; i++) {
          if (i < 0 || j < 0 || i >= N || j >= N) continue;
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
          const k = j * N + i;
          if (!this.pass[team][k]) continue;
          const d = Math.hypot(this.cx(k) - x, this.cz(k) - z);
          if (d < bd) { bd = d; best = k; }
        }
      }
    }
    return best < 0 ? { x, z } : { x: this.cx(best), z: this.cz(best) };
  }

  /** czy odcinek nie przecina przeszkód */
  los(team: number, x0: number, z0: number, x1: number, z1: number): boolean {
    const p = this.pass[team];
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.ceil(d / (CELL * 0.45));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (!p[this.cell(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)]) return false;
    }
    return true;
  }

  private push(c: number) {
    const h = this.heap, f = this.f;
    h.push(c);
    let i = h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (f[h[p]] <= f[c]) break;
      h[i] = h[p];
      i = p;
    }
    h[i] = c;
  }
  private pop(): number {
    const h = this.heap, f = this.f;
    const top = h[0], last = h.pop()!;
    const n = h.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= n) break;
        if (k + 1 < n && f[h[k + 1]] < f[h[k]]) k++;
        if (f[h[k]] >= f[last]) break;
        h[i] = h[k];
        i = k;
      }
      h[i] = last;
    }
    return top;
  }

  /**
   * A*. `through(id)` zwraca koszt przebicia się przez budowlę albo Infinity.
   * Gdy cel jest nieosiągalny, zwraca drogę do najbliższego osiągalnego punktu.
   */
  path(team: number, sx: number, sz: number, tx: number, tz: number, through?: (id: number) => number):
    { pts: { x: number; z: number }[]; breach: number; reached: boolean } {
    const s0 = this.nearestFree(team, sx, sz);
    const s = this.cell(s0.x, s0.z);
    let t = this.cell(tx, tz);
    if (!this.pass[team][t] && !(through && this.occ[t] > 0 && through(this.occ[t]) < Infinity)) {
      const q = this.nearestFree(team, tx, tz, 30);
      t = this.cell(q.x, q.z);
    }
    const run = ++this.run;
    const P = this.pass[team], pen = this.pen[team], g = this.g, f = this.f;
    this.heap.length = 0;
    const ti = t % N, tj = Math.floor(t / N);
    const hcost = (c: number) => {
      const dx = Math.abs((c % N) - ti), dz = Math.abs(Math.floor(c / N) - tj);
      return dx + dz - 0.5858 * Math.min(dx, dz);
    };
    g[s] = 0;
    f[s] = hcost(s);
    this.stamp[s] = run;
    this.from[s] = -1;
    this.push(s);
    let best = s, bh = f[s], reached = false;
    const enter = (c: number): number => {
      if (P[c]) return pen[c] * 0.55;
      if (through && this.occ[c] > 0 && !this.fixed[c]) return through(this.occ[c]);
      return Infinity;
    };
    while (this.heap.length) {
      const c = this.pop();
      if (this.closed[c] === run) continue;
      this.closed[c] = run;
      if (c === t) { best = c; reached = true; break; }
      const hh = f[c] - g[c];
      if (hh < bh && P[c]) { bh = hh; best = c; }
      const ci = c % N, cj = (c / N) | 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= N || j >= N) continue;
          const k = j * N + i;
          if (this.closed[k] === run) continue;
          const extra = enter(k);
          if (extra === Infinity) continue;
          if (di && dj && (enter(cj * N + i) === Infinity || enter(j * N + ci) === Infinity)) continue;
          const ng = g[c] + (di && dj ? 1.4142 : 1) + extra;
          if (this.stamp[k] === run && ng >= g[k]) continue;
          this.stamp[k] = run;
          g[k] = ng;
          f[k] = ng + hcost(k);
          this.from[k] = c;
          this.push(k);
        }
      }
    }
    const cells: number[] = [];
    for (let c = best; c !== -1; c = this.from[c]) cells.push(c);
    cells.reverse();
    let breach = 0;
    let end = cells.length;
    for (let i = 0; i < cells.length; i++) {
      if (!P[cells[i]]) { breach = this.occ[cells[i]]; end = i; break; }
    }
    const pts: { x: number; z: number }[] = [];
    let i = 0;
    while (i < end - 1) {
      let k = Math.min(end - 1, i + 60);
      while (k > i + 1 && !this.los(team, this.cx(cells[i]), this.cz(cells[i]), this.cx(cells[k]), this.cz(cells[k]))) k -= k - i > 12 ? 4 : 1;
      if (k <= i) k = i + 1;
      pts.push({ x: this.cx(cells[k]), z: this.cz(cells[k]) });
      i = k;
    }
    if (reached && !breach && this.pass[team][this.cell(tx, tz)]) {
      if (pts.length) pts[pts.length - 1] = { x: tx, z: tz };
      else pts.push({ x: tx, z: tz });
    }
    return { pts, breach, reached };
  }
}
