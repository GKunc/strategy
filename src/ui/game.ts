import { AI } from '../sim/ai';
import { Difficulty, FactionId, POWER, POWERS, STRUCTS, StructFn, PREFIX } from '../sim/data';
import { DT, Ev, Site, Squad, Structure, World } from '../sim/world';
import { Quality, View } from '../render/view';
import { sound } from '../audio/audio';
import { Hud } from './hud';
import { Input } from './input';
import { Minimap } from './minimap';
import { Overlay } from './overlay';

export type Mode = { kind: 'amove' } | { kind: 'rally'; st: Structure } | { kind: 'power'; key: string } | { kind: 'ability'; sq: Squad; i: number };
export interface GameOpts { faction: FactionId; difficulty: Difficulty; quality: Quality; onExit: (again: boolean) => void }

export class Game {
  readonly player = 0 as const;
  readonly w: World;
  readonly view: View;
  readonly hud: Hud; readonly input: Input; readonly mini: Minimap; readonly over: Overlay;
  private ai: AI;
  sel = new Set<Squad>();
  stSel: Structure | null = null;
  plotSel: { site: Site; plot: number } | null = null;
  hover: Squad | null = null; hoverSt: Structure | null = null;
  mode: Mode | null = null;
  groups: Squad[][] = Array.from({ length: 10 }, () => []);
  paused = false; speed = 1; edgeScroll = !matchMedia('(pointer: coarse)').matches;
  private acc = 0; private last = 0; private raf = 0; private hoverAcc = 0; private lastGroup = { n: -1, t: 0 };
  private ended = false; private moodAcc = 0;
  private onResize = () => { this.view.resize(); this.over.resize(); };
  private onHide = () => { if (document.hidden && !this.ended) this.setPaused(true); };

  constructor(root: HTMLElement, readonly opts: GameOpts) {
    this.w = new World([opts.faction, opts.faction === 0 ? 1 : 0], (Math.random() * 1e9) | 0);
    this.ai = new AI(this.w, 1, opts.difficulty);
    const stage = root.querySelector<HTMLElement>('.stage')!;
    this.view = new View(stage.querySelector<HTMLCanvasElement>('.gl')!, this.w, this.player, opts.quality);
    this.over = new Overlay(stage.querySelector<HTMLCanvasElement>('.over')!, this);
    this.hud = new Hud(root.querySelector<HTMLElement>('.hud')!, this);
    this.mini = new Minimap(this.hud.miniCanvas, this);
    this.input = new Input(this, stage);
    sound.nav = opts.faction === 1;
    sound.mood = 'spokoj';
    sound.listen = (x, z) => { const d = Math.hypot(x - this.view.tx, z - this.view.tz); return this.view.fog.visible(x, z) ? Math.max(0, 1 - d / 95) * Math.min(1, 60 / this.view.dist + 0.25) : 0; };
    addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onHide);
    const st = this.w.sites[0];
    const c = Math.cos(-Math.PI / 4) * 16, s = Math.sin(-Math.PI / 4) * 16;
    this.w.spawnSquad(opts.faction === 0 ? 'wlocz' : 'kosci', 0, st.x + c, st.z + s);
    this.w.spawnSquad(opts.faction === 0 ? 'kosci' : 'wlocz', 1, -st.x - c, -st.z - s);
    this.hud.place('Rozdroże nad Mętną', opts.faction === 0 ? 'Gdzie dzień jeszcze nie zgasł' : 'Gdzie noc już się zaczęła');
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onHide);
    this.input.dispose();
    this.view.dispose();
  }

  miniCtx(canvas: HTMLCanvasElement) { return { w: this.w, view: this.view, player: this.player, canvas }; }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.tick(dt);
  };

  tick(dt: number) {
    const run = !this.paused && !this.ended;
    if (run) {
      this.acc += dt * this.speed;
      let n = 0;
      while (this.acc >= DT && n++ < 6) { this.acc -= DT; this.ai.update(); this.w.step(); }
      if (n > 6) this.acc = 0;
    }
    this.drain();
    this.input.update(dt);
    this.prune();
    this.hoverAcc += dt;
    if (this.hoverAcc > 0.07 && !this.input.touch) { this.hoverAcc = 0; this.updateHover(); }
    const alpha = Math.min(1, this.acc / DT);
    this.view.drawRings(this.sel, this.hover, this.stSel, alpha);
    this.view.structs.hoverPlot = this.plotSel ? { site: this.plotSel.site.id, plot: this.plotSel.plot } : null;
    this.view.render(alpha, dt, run ? dt * this.speed : this.ended ? dt : 0);
    this.over.draw(dt, this.input.box);
    this.mini.draw(dt);
    this.hud.update(dt);
    this.moodAcc += dt;
    if (this.moodAcc > 1) { this.moodAcc = 0; const f = this.w.squads.some((s) => s.team === 0 && this.w.time - s.lastFight < 5); sound.mood = f ? 'bitwa' : 'spokoj'; }
  }

  private prune() {
    for (const s of this.sel) if (s.dead) this.sel.delete(s);
    if (this.stSel && (this.stSel.dead && !this.stSel.seg)) this.stSel = null;
    if (this.plotSel && (this.plotSel.site.slots[this.plotSel.plot] || this.plotSel.site.owner !== this.player)) {
      const st = this.plotSel.site.slots[this.plotSel.plot];
      if (st && st.team === this.player) this.stSel = st;
      this.plotSel = null;
    }
    if (this.mode?.kind === 'ability' && this.mode.sq.dead) this.setMode(null);
    if (this.mode?.kind === 'rally' && this.mode.st.dead) this.setMode(null);
  }

  // ---------- zdarzenia z symulacji ----------

  private drain() {
    const L = this.w.events;
    for (const e of L) { this.view.fx.event(e); this.react(e); }
    L.length = 0;
  }

  private react(e: Ev) {
    const me = this.player;
    switch (e.k) {
      case 'die': this.view.soldiers.corpse(e.unit, e.x, e.z, e.face); sound.play('die', e.x, e.z); break;
      case 'hit': sound.play(e.big ? 'thud' : 'clang', e.x, e.z); break;
      case 'shot': sound.play(e.kind === 'stone' ? 'stone' : e.kind === 'magic' || e.kind === 'bolt' ? 'magic' : 'arrow', e.x, e.z); break;
      case 'impact': if (e.kind === 'stone') sound.play('boom', e.x, e.z); break;
      case 'bolt': sound.play('thunder', e.x, e.z); break;
      case 'fx': sound.play(({ rosa: 'heal', rog: 'horn', mlynek: 'thud', skok: 'boom', krzyk: 'shriek', wskrzes: 'dark', zmij: 'crash', ogien: 'fire', ptak: 'shriek', mgla: 'dark', kruki: 'shriek', zaraza: 'dark' } as Record<string, string>)[e.kind] ?? 'magic', e.x, e.z); break;
      case 'built': if (e.st.team === me) { sound.play('built'); if (!e.st.seg && e.st.level === 1) this.hud.toast(`${e.st.def.name}: gotowe`, 'ok', e.st); } break;
      case 'destroyed': sound.play('crash', e.st.x, e.st.z); if (e.st.team === me && e.st.lastHit > this.w.time - 2) this.hud.toast(`Stracone: ${e.st.def.name}`, 'bad', e.st); if (e.st.def.fn === 'lair' && this.view.fog.visible(e.st.x, e.st.z)) this.over.float('Łup: 350 srebra', e.st.x, e.st.z); break;
      case 'trained': if (e.sq.team === me) { sound.play('level'); this.hud.toast(`${e.sq.def.name}: do boju`, 'ok', { x: e.sq.cx, z: e.sq.cz }); } break;
      case 'level': if (e.sq.team === me) { sound.play('level'); this.over.float(`Poziom ${e.sq.level}`, e.sq.cx, e.sq.cz); } break;
      case 'research': if (e.team === me) { sound.play('built'); this.hud.toast('Ulepszenie gotowe dla całej armii', 'ok'); } break;
      case 'favor': if (e.team === me && POWERS.some((p) => p.faction === this.w.teams[me].faction && !this.w.teams[me].powers.has(p.key))) { sound.play('level'); this.hud.toast('Masz nowy punkt łaski. Wykup moc po prawej stronie', 'ok'); } break;
      case 'captured': {
        if (e.team === me) { sound.play('horn'); this.hud.place(e.site.name, e.site.kind === 'camp' ? 'Stanica jest nasza' : 'Osada jest nasza'); }
        else if (e.team === 2) { if (e.site.capTeam !== me) this.hud.toast(`Wróg wypiera nas z miejsca: ${e.site.name}`, 'bad', e.site); }
        break;
      }
      case 'alarm': if (e.team === me) { sound.play('alarm'); this.hud.toast(`Wróg atakuje: ${e.what}`, 'bad', e); this.mini.ping(e.x, e.z); } break;
      case 'hero': if (!e.alive && e.team === me) this.hud.toast('Bohater poległ. Możesz go wezwać ponownie we dworze', 'bad'); else if (!e.alive) this.hud.toast('Bohater wroga poległ', 'ok'); break;
      case 'end': {
        this.ended = true;
        const win = e.winner === me;
        sound.play(win ? 'win' : 'lose');
        sound.mood = 'menu';
        const f = this.w.sites[win ? 1 : 0];
        this.view.glide(f.x, f.z);
        this.setMode(null);
        this.clear();
        this.view.fog.enabled = false; // pokaż upadek siedziby
        setTimeout(() => this.hud.end(win), 2600);
        break;
      }
    }
  }

  // ---------- wybieranie ----------

  /** własny lub wrogi oddział pod wskaźnikiem */
  squadAt(sx: number, sy: number, r = 24): Squad | null {
    let best: Squad | null = null, bd = r;
    for (const s of this.w.squads) {
      if (s.team !== this.player && !this.view.fog.visible(s.cx, s.cz)) continue;
      for (const m of s.men) {
        const p = this.view.project(m.x, this.view.ground(m.x, m.z) + 1.2 + s.def.rad, m.z);
        if (!p.ok) continue;
        const d = Math.hypot(p.x - sx, p.y - sy) - s.def.rad * 5;
        if (d < bd) { bd = d; best = s; }
      }
    }
    return best;
  }

  private updateHover() {
    const { mx, my } = this.input;
    if (mx < 0 || this.input.box) { this.hover = null; this.hoverSt = null; return; }
    if (this.mode) this.aim(mx, my);
    this.hover = this.squadAt(mx, my);
    const p = this.hover ? null : this.view.pick(mx, my);
    this.hoverSt = p?.st ?? null;
    const own = [...this.sel].length > 0;
    const foe = (this.hover && this.hover.team !== this.player) || (this.hoverSt && this.hoverSt.team !== this.player);
    this.view.canvas.parentElement!.style.cursor = this.mode ? 'crosshair' : own && foe ? 'crosshair' : this.hover || this.hoverSt || p?.plot ? 'pointer' : 'default';
  }

  clear() { this.sel.clear(); this.stSel = null; this.plotSel = null; }
  select(list: Squad[], add = false) {
    if (!add) this.clear();
    this.stSel = null;
    this.plotSel = null;
    for (const s of list) this.sel.add(s);
    if (list.length) sound.play('select');
  }
  selectBox(b: { x0: number; y0: number; x1: number; y1: number }, add: boolean) { const l = this.over.inBox(b.x0, b.y0, b.x1, b.y1); if (l.length || !add) this.select(l, add); }
  army() { return this.w.squads.filter((s) => s.team === this.player && !s.dead); }

  click(x: number, y: number, add: boolean, dbl: boolean) {
    const s = this.squadAt(x, y);
    if (s && s.team === this.player) {
      if (dbl) this.select(this.army().filter((q) => q.def.key === s.def.key && this.view.project(q.cx, 2, q.cz).ok), add);
      else if (add && this.sel.has(s)) this.sel.delete(s);
      else this.select([s], add);
      return;
    }
    const p = this.view.pick(x, y);
    if (!p) return;
    if (this.pickBuilding(p)) return;
    if (!add) this.clear();
  }

  private pickBuilding(p: { st: Structure | null; plot: { site: number; plot: number } | null }): boolean {
    if (p.st && (p.st.team === this.player || !this.sel.size)) { this.clear(); this.stSel = p.st; sound.play('select'); return true; }
    if (p.plot) {
      const site = this.w.sites[p.plot.site];
      if (site.owner === this.player) { this.clear(); this.plotSel = { site, plot: p.plot.plot }; sound.play('select'); return true; }
      if (!this.sel.size) { this.hud.toast(site.owner === 2 ? 'Najpierw przejmij to miejsce: ustaw oddział przy słupie' : 'To miejsce należy do wroga', 'info'); return true; }
    }
    return false;
  }

  /** dotyk: jedno stuknięcie wybiera swoich albo wydaje rozkaz */
  tap(x: number, y: number, dbl: boolean) {
    if (this.mode?.kind === 'amove') { this.fireMode(x, y); return; }
    const s = this.squadAt(x, y, 30);
    if (s && s.team === this.player) { if (dbl) this.select(this.army().filter((q) => q.def.key === s.def.key)); else if (this.sel.has(s) && this.sel.size === 1) this.clear(); else this.select([s]); return; }
    if (this.sel.size) {
      const p = this.view.pick(x, y);
      if (p && !s && ((p.st && p.st.team === this.player) || (p.plot && this.w.sites[p.plot.site].owner === this.player && this.w.sites[p.plot.site].kind !== 'farm')) && this.pickBuilding(p)) return;
      this.command(x, y);
      return;
    }
    this.click(x, y, false, false);
  }

  // ---------- rozkazy ----------

  command(x: number, y: number) {
    const s = this.squadAt(x, y), p = this.view.pick(x, y);
    if (!p) return;
    this.orderAt(p.x, p.z, s && s.team !== this.player ? s : null, p.st && p.st.team !== this.player ? p.st : null, false);
  }

  orderAt(x: number, z: number, sq: Squad | null, st: Structure | null, attack: boolean) {
    if (!this.sel.size) {
      if (this.stSel && this.stSel.team === this.player && this.stSel.def.units.length) { this.stSel.rally = { x, z }; this.view.mark(x, z, false); sound.play('order'); }
      return;
    }
    const list = [...this.sel];
    if (sq || st) {
      for (const s of list) this.w.order(s, { t: 'attack', ...(sq ? { sq } : { st: st! }) });
      this.view.mark(sq ? sq.cx : st!.x, sq ? sq.cz : st!.z, true);
    } else {
      this.w.orderGroup(list, attack ? 'amove' : 'move', x, z);
      this.view.mark(x, z, attack);
    }
    sound.play('order');
  }

  setMode(m: Mode | null) {
    this.mode = m;
    this.view.target.visible = !!m && m.kind !== 'amove' && m.kind !== 'rally';
    if (m?.kind === 'power') this.view.target.scale.setScalar(POWER[m.key].radius);
    if (m?.kind === 'ability') { this.view.target.scale.setScalar(m.sq.def.abilities[m.i].radius); this.view.target.position.set(m.sq.cx, this.view.ground(m.sq.cx, m.sq.cz) + 0.5, m.sq.cz); }
    if (m?.kind === 'power') this.view.target.position.set(this.view.tx, this.view.ground(this.view.tx, this.view.tz) + 0.5, this.view.tz);
    this.hud.hint(!m ? '' : m.kind === 'amove' ? 'Wskaż, dokąd nacierać' : m.kind === 'rally' ? 'Wskaż miejsce zbiórki' : `Wskaż cel: ${m.kind === 'power' ? POWER[m.key].name : m.sq.def.abilities[m.i].name}`);
  }
  aim(x: number, y: number) {
    const p = this.view.pick(x, y);
    if (!p) return;
    this.view.target.position.set(p.x, this.view.ground(p.x, p.z) + 0.5, p.z);
    if (this.mode?.kind === 'ability') {
      const ok = Math.hypot(p.x - this.mode.sq.cx, p.z - this.mode.sq.cz) <= this.mode.sq.def.abilities[this.mode.i].range;
      this.view.aimColor(ok);
    } else this.view.aimColor(true);
  }
  fireMode(x: number, y: number, keep = false) {
    const m = this.mode, p = this.view.pick(x, y);
    if (!m || !p) return;
    let err: string | null = null;
    if (m.kind === 'amove') { const s = this.squadAt(x, y); this.orderAt(p.x, p.z, s && s.team !== this.player ? s : null, p.st && p.st.team !== this.player ? p.st : null, true); }
    else if (m.kind === 'rally') { m.st.rally = { x: p.x, z: p.z }; this.view.mark(p.x, p.z, false); }
    else if (m.kind === 'power') { if (!this.view.fog.explored(p.x, p.z)) err = 'Najpierw odkryj ten teren'; else err = this.w.castPower(this.player, m.key, p.x, p.z); }
    else err = this.w.cast(m.sq, m.i, p.x, p.z);
    if (err) { this.deny(err); if (err === 'Za daleko' || err.startsWith('Naj') || err.startsWith('Nie można')) return; }
    if (!keep || m.kind !== 'amove') this.setMode(null);
  }

  deny(msg: string) { sound.play('deny'); this.hud.toast(msg, 'info'); }

  build(fn: StructFn) {
    if (!this.plotSel) return;
    const e = this.w.build(this.player, this.plotSel.site, this.plotSel.plot, fn);
    if (e) this.deny(e);
    else sound.play('coin');
  }
  structKey(fn: StructFn) { return STRUCTS[PREFIX[this.w.teams[this.player].faction] + fn]; }

  castAbility(sq: Squad, i: number) {
    if (sq.abil[i] > 0) { this.deny('Umiejętność jeszcze się odnawia'); return; }
    if (sq.def.abilities[i].target === 'point') this.setMode({ kind: 'ability', sq, i });
    else { const e = this.w.cast(sq, i, sq.cx, sq.cz); if (e) this.deny(e); }
  }
  usePower(key: string) {
    const t = this.w.teams[this.player], p = POWER[key];
    if (!t.powers.has(key)) { const e = this.w.buyPower(this.player, key); if (e) this.deny(e === 'Za mało łaski' ? `Potrzebujesz ${p.cost} pkt łaski. Zdobywasz ją, pokonując wrogów` : e); else sound.play('coin'); return; }
    if (!p.cd) return;
    if ((t.powerCd[key] ?? 0) > 0) { this.deny('Moc jeszcze się odnawia'); return; }
    this.setMode({ kind: 'power', key });
  }

  stop() { for (const s of this.sel) this.w.order(s, { t: 'idle' }); sound.play('order'); }
  holdPos() { for (const s of this.sel) this.w.order(s, { t: 'hold' }); sound.play('order'); }
  toggleTight() { const l = [...this.sel].filter((s) => s.def.n > 1); const on = !l.every((s) => s.tight); for (const s of l) s.tight = on; sound.play('order'); }

  groupOf(s: Squad) { for (let i = 1; i < 10; i++) if (this.groups[i].includes(s)) return i; return 0; }
  saveGroup(n: number) { if (!this.sel.size) return; for (const g of this.groups) for (const s of this.sel) { const i = g.indexOf(s); if (i >= 0) g.splice(i, 1); } this.groups[n] = [...this.sel]; this.hud.toast(`Grupa ${n} zapisana`, 'info'); }
  callGroup(n: number) {
    const l = (this.groups[n] = this.groups[n].filter((s) => !s.dead));
    if (!l.length) return;
    const now = performance.now();
    if (this.lastGroup.n === n && now - this.lastGroup.t < 400) this.view.glide(l[0].cx, l[0].cz);
    this.lastGroup = { n, t: now };
    this.select(l);
  }
  selectArmy() { this.select(this.army()); }
  setBoxMode(on: boolean) { this.input.boxMode = on; this.hud.hint(on ? 'Przeciągnij palcem, aby zaznaczyć oddziały' : ''); }

  setPaused(p: boolean) { if (this.ended) return; this.paused = p; this.hud.pauseMenu(p); }

  hotkey(code: string): boolean {
    switch (code) {
      case 'Escape': if (this.mode) this.setMode(null); else if (this.paused) this.setPaused(false); else if (this.sel.size || this.stSel || this.plotSel) this.clear(); else this.setPaused(true); return true;
      case 'KeyF': if (this.sel.size) this.setMode({ kind: 'amove' }); return true;
      case 'KeyX': this.stop(); return true;
      case 'KeyH': this.holdPos(); return true;
      case 'KeyG': this.toggleTight(); return true;
      case 'KeyZ': this.selectArmy(); return true;
      case 'KeyP': this.setPaused(!this.paused); return true;
      case 'KeyC': { const k = this.w.keep(this.player); if (k) { this.clear(); this.stSel = k; this.view.glide(k.x, k.z); } return true; }
      case 'Space': { const h = this.w.sites[this.player]; const f = this.army().find((s) => this.w.time - s.lastHit < 6); this.view.glide(f ? f.cx : h.x, f ? f.cz : h.z); return true; }
      case 'KeyR': case 'KeyT': case 'KeyY': case 'KeyU': {
        const i = ['KeyR', 'KeyT', 'KeyY', 'KeyU'].indexOf(code);
        const hs = [...this.sel].filter((s) => s.def.abilities.length);
        const a = hs.flatMap((s) => s.def.abilities.map((_, k) => ({ s, k })))[i];
        if (a) this.castAbility(a.s, a.k);
        return true;
      }
    }
    return code.startsWith('Arrow');
  }
}
