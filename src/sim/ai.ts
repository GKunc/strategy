import { DIFFICULTY, Difficulty, POWERS, PREFIX, StructFn, UNITS } from './data';
import { FORT_R } from './map';
import { Site, Squad, Structure, World } from './world';

type Phase = 'gather' | 'stage' | 'assault' | 'retreat';

/** Komputerowy dowódca. Używa tych samych poleceń co gracz. */
export class AI {
  private next = 1;
  private phase: Phase = 'gather';
  private wave = 0;
  private phaseAt = 0;
  private startStrength = 0;
  private target: { x: number; z: number; fort: boolean; site: Site | null } | null = null;
  private stage = { x: 0, z: 0 };
  private scouts = new Map<number, number>(); // oddział -> miejsce
  private nextWaveAt: number;
  private ordered = new Map<number, number>();
  private d;

  constructor(private w: World, readonly team: 0 | 1, diff: Difficulty) {
    this.d = DIFFICULTY[diff];
    w.teams[team].incomeMul = this.d.income;
    this.nextWaveAt = this.d.firstWave;
  }

  update() {
    if (this.w.time < this.next || this.w.winner !== null) return;
    this.next = this.w.time + this.d.think * (0.85 + this.w.rng() * 0.3);
    this.economy();
    this.recruit();
    this.military();
    this.magic();
  }

  private get me() { return this.w.teams[this.team]; }
  private get foe(): 0 | 1 { return this.team === 0 ? 1 : 0; }
  private mine(fn?: StructFn) { return this.w.structs.filter((s) => s.team === this.team && !s.dead && (!fn || s.def.fn === fn)); }
  private army() { return this.w.squads.filter((s) => s.team === this.team && !s.dead); }
  private strength(list: Squad[]) {
    let v = 0;
    for (const s of list) v += s.def.cost * this.w.squadHp(s) * (1 + 0.1 * (s.level - 1));
    return v;
  }

  // ---------- gospodarka ----------

  private economy() {
    const order: StructFn[] = ['farm', 'inf', 'farm', 'farm', 'ranged', 'farm', 'farm', 'cav', 'smith', 'farm', 'siege', 'farm', 'tower', 'inf', 'farm', 'tower', 'farm'];
    const have: Record<string, number> = {};
    for (const s of this.mine()) have[s.def.fn] = (have[s.def.fn] ?? 0) + 1;
    const need: Record<string, number> = {};
    for (const fn of order) {
      need[fn] = (need[fn] ?? 0) + 1;
      if ((have[fn] ?? 0) >= need[fn]) continue;
      const spot = this.spot(fn);
      if (!spot) continue;
      const err = this.w.build(this.team, spot.site, spot.plot, fn);
      if (!err) have[fn] = (have[fn] ?? 0) + 1;
      return;
    }
    if (this.me.silver > 1100) {
      const up = this.mine().find((s) => s.plot >= 0 && s.level === 1 && s.built >= 1 && ['farm', 'inf', 'ranged'].includes(s.def.fn));
      if (up) this.w.upgrade(up);
    }
    if (this.me.silver > 1000 && this.phase !== 'assault' && this.w.ruinedWalls(this.team).length && !this.threat()) this.w.repairWalls(this.team);
  }

  private spot(fn: StructFn): { site: Site; plot: number } | null {
    let best: { site: Site; plot: number } | null = null, bs = Infinity;
    const home = this.w.sites[this.team];
    for (const s of this.w.sites) {
      if (s.owner !== this.team || s.contested) continue;
      s.plots.forEach((p, i) => {
        if (s.slots[i]) return;
        if (p.small && fn !== 'farm' && fn !== 'tower') return;
        let v = Math.hypot(s.x - home.x, s.z - home.z) * 0.05;
        if (s.kind === 'fortress') v += fn === 'farm' ? 6 : fn === 'tower' ? 9 : 0;
        if (p.small) v += fn === 'tower' ? 30 : 0;
        if (s.kind === 'camp') v += fn === 'farm' ? 0 : fn === 'tower' ? 2 : 12;
        if (v < bs) { bs = v; best = { site: s, plot: i }; }
      });
    }
    return best;
  }

  private recruit() {
    const w = this.w, t = this.me;
    const army = this.army();
    const barracks = this.mine().filter((s) => s.built >= 1 && s.def.units.length && s.def.fn !== 'keep');
    // oszczędzaj na budynki, dopóki nie ma podstaw gospodarki
    const farms = this.mine('farm').length;
    const saving = army.length >= 3 && farms < 4 && !this.threat() ? 260 : 0;

    const smith = this.mine('smith').find((s) => s.built >= 1 && !s.queue.length);
    if (smith && army.length >= 5 && t.silver > 750) {
      for (const r of ['ostrza', 'pancerze', 'strzaly']) if (!t.research.has(r) && !w.doResearch(smith, r)) break;
    }
    const keep = w.keep(this.team);
    if (keep && !keep.queue.length && army.length >= 3) {
      for (const h of keep.def.units) if (!w.trainCheck(keep, h)) { w.train(keep, h); break; }
      if (army.length >= 6 && keep.def.units.some((h) => !army.some((s) => s.def.key === h)) && t.silver < 950 && w.time > 240) return; // zbieraj na bohatera
    }

    // skład armii z reakcją na wroga
    const foe = w.squads.filter((s) => s.team === this.foe && !s.dead);
    const fc = (r: string) => foe.filter((s) => s.def.role === r).length / Math.max(3, foe.length);
    const want: Record<string, number> = {
      melee: 0.34 + fc('spear') * 0.5 + fc('ranged') * 0.1, spear: 0.2 + fc('cav') * 1.1 + (this.team === 0 || this.team === 1 ? fc('siege') * 0.4 : 0),
      ranged: 0.28 + fc('spear') * 0.3, cav: 0.16 + fc('ranged') * 0.5 - fc('spear') * 0.25, siege: w.time > 300 ? 0.2 : 0,
    };
    const count: Record<string, number> = {};
    let tot = 1;
    for (const s of army) { count[s.def.role] = (count[s.def.role] ?? 0) + 1; tot++; }
    for (const b of this.mine()) for (const q of b.queue) if (q.kind === 'unit') { const r = UNITS[q.key].role; count[r] = (count[r] ?? 0) + 1; tot++; }
    const opts: { st: Structure; key: string; s: number }[] = [];
    for (const b of barracks) {
      if (b.queue.length >= 1) continue;
      for (const key of b.def.units) {
        const r = UNITS[key].role;
        if (r === 'siege' && (count.siege ?? 0) >= 3) continue;
        opts.push({ st: b, key, s: (want[r] ?? 0) - (count[r] ?? 0) / tot + w.rng() * 0.06 });
      }
    }
    opts.sort((a, b) => b.s - a.s);
    for (const o of opts) {
      if (t.silver - saving < UNITS[o.key].cost) { if (o === opts[0] && o.s > 0.15) break; continue; }
      w.train(o.st, o.key);
    }
  }

  // ---------- wojna ----------

  private threat(): { x: number; z: number; v: number } | null {
    let best: { x: number; z: number; v: number } | null = null;
    for (const st of this.w.structs) {
      if (st.team !== this.team || st.dead) continue;
      if (this.w.time - st.lastHit > 5) continue;
      let v = 0;
      for (const e of this.w.squads) if (e.team === this.foe && Math.hypot(e.cx - st.x, e.cz - st.z) < 55) v += this.strength([e]);
      if (v > 0 && (!best || v > best.v)) best = { x: st.x, z: st.z, v };
    }
    if (!best) {
      const h = this.w.sites[this.team];
      const near = this.w.squads.filter((e) => e.team === this.foe && !e.dead && Math.hypot(e.cx - h.x, e.cz - h.z) < FORT_R + 14);
      if (near.length) best = { x: near[0].cx, z: near[0].cz, v: this.strength(near) };
    }
    return best;
  }

  private go(s: Squad, x: number, z: number, t: 'amove' | 'move' = 'amove') {
    const key = Math.round(x) * 1000 + Math.round(z);
    const o = s.order;
    if (this.ordered.get(s.id) === key && (o.t === t || (o.t === 'idle' && Math.hypot(s.cx - x, s.cz - z) < 16))) return;
    this.ordered.set(s.id, key);
    this.w.order(s, { t, x, z });
  }

  private rally() {
    const h = this.w.sites[this.team];
    const dx = -h.x, dz = -h.z, d = Math.hypot(dx, dz);
    return { x: h.x + (dx / d) * 52, z: h.z + (dz / d) * 52 };
  }

  private military() {
    const w = this.w;
    const all = this.army().filter((s) => s.ttl === Infinity);
    const summons = this.army().filter((s) => s.ttl !== Infinity);
    const threat = this.threat();
    const rally = this.rally();
    const setPhase = (p: Phase) => { this.phase = p; this.phaseAt = w.time; };

    // zwiadowcy przejmują osady
    for (const [id] of this.scouts) if (!all.some((s) => s.id === id)) this.scouts.delete(id);
    const free = w.sites.filter((s) => s.kind !== 'fortress' && s.owner !== this.team);
    const wantScouts = Math.min(free.length, w.time < 60 ? 1 : 2, Math.max(1, Math.floor(all.length / 2)));
    if (!threat || w.time < 200) {
      const cands = all.filter((s) => !this.scouts.has(s.id) && s.def.role !== 'siege' && s.def.role !== 'hero');
      cands.sort((a, b) => b.def.speed - a.def.speed);
      while (this.scouts.size < wantScouts && cands.length) this.scouts.set(cands.shift()!.id, -1);
    }
    while (this.scouts.size > wantScouts) this.scouts.delete([...this.scouts.keys()].pop()!);
    for (const [id, siteId] of [...this.scouts]) {
      const s = all.find((q) => q.id === id)!;
      let site = siteId >= 0 ? w.sites[siteId] : null;
      const danger = (q: Site) => {
        const e = w.squads.filter((x) => x.team === this.foe && !x.dead && Math.hypot(x.cx - q.x, x.cz - q.z) < 30);
        return this.strength(e);
      };
      if (!site || site.owner === this.team || danger(site) > this.strength([s]) * 1.3) {
        const taken = new Set(this.scouts.values());
        const opts = free.filter((q) => !taken.has(q.id) && danger(q) <= this.strength([s]) * 1.1);
        const home = w.sites[this.team];
        opts.sort((a, b) => Math.hypot(a.x - s.cx, a.z - s.cz) + Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - s.cx, b.z - s.cz) - Math.hypot(b.x - home.x, b.z - home.z));
        site = opts[0] ?? null;
        this.scouts.set(id, site ? site.id : -1);
      }
      if (site) this.go(s, site.x, site.z);
      else this.go(s, rally.x, rally.z);
    }

    const army = all.filter((s) => !this.scouts.has(s.id));
    const str = this.strength(army);
    const foeArmy = w.squads.filter((s) => s.team === this.foe && !s.dead);
    const foeStr = this.strength(foeArmy);

    if (threat && this.phase !== 'assault') {
      for (const s of [...army, ...summons]) if (!s.esq) this.go(s, threat.x, threat.z);
      if (this.phase === 'stage') setPhase('gather');
      return;
    }

    if (this.phase === 'gather') {
      for (const s of [...army, ...summons]) if (!s.esq) this.go(s, rally.x, rally.z);
      const full = w.capUsed(this.team) >= w.capMax(this.team) - 1;
      const need = (900 + this.wave * 420) * this.d.wave;
      if (w.time > this.nextWaveAt && army.length >= 3 && (str > need || full || str > foeStr * 1.7) && str > foeStr * 0.6) {
        this.wave++;
        this.pickTarget(str, foeStr);
        this.startStrength = str;
        setPhase('stage');
      } else {
        // w wolnej chwili oczyść najbliższy barłóg
        const lair = w.structs.filter((s) => s.def.fn === 'lair' && !s.dead).sort((a, b) => Math.hypot(a.x - rally.x, a.z - rally.z) - Math.hypot(b.x - rally.x, b.z - rally.z))[0];
        if (lair && army.length >= 3 && Math.hypot(lair.x - rally.x, lair.z - rally.z) < 60) for (const s of army) if (s.def.role !== 'siege') this.go(s, lair.x + 4, lair.z + 3);
      }
      return;
    }
    if (!this.target) { setPhase('gather'); return; }

    if (this.phase === 'stage') {
      let close = 0;
      for (const s of army) {
        if (Math.hypot(s.cx - this.stage.x, s.cz - this.stage.z) < 22) close++;
        if (!s.esq) this.go(s, this.stage.x + (s.id % 5) * 4 - 8, this.stage.z + (s.id % 3) * 4 - 4);
      }
      if (close >= army.length * 0.75 || w.time - this.phaseAt > 75) setPhase('assault');
      if (str < this.startStrength * 0.4) setPhase('retreat');
      return;
    }

    if (this.phase === 'assault') {
      const t = this.target;
      if (t.site && t.site.owner !== this.foe) { this.pickTarget(str, foeStr); setPhase('stage'); return; }
      const local = this.strength(foeArmy.filter((e) => army.some((s) => Math.hypot(e.cx - s.cx, e.cz - s.cz) < 45)));
      if (str < this.startStrength * 0.38 && local > str * 0.9) { setPhase('retreat'); return; }
      for (const s of [...army, ...summons]) {
        if (s.def.role === 'siege' && t.fort) {
          // machiny kruszą najbliższą bramę lub wał, potem budynki
          if (s.order.t === 'attack' && s.order.st && !s.order.st.dead) continue;
          const st = this.siegeTarget(s);
          if (st) { w.order(s, { t: 'attack', st }); this.ordered.delete(s.id); continue; }
        }
        if (!s.esq && !s.est) {
          this.go(s, t.x, t.z);
          if (s.order.t === 'idle') this.ordered.delete(s.id);
        }
      }
      return;
    }

    // odwrót
    for (const s of army) this.go(s, rally.x, rally.z, 'move');
    if (w.time - this.phaseAt > 18) {
      this.nextWaveAt = w.time + 45;
      this.ordered.clear();
      setPhase('gather');
    }
  }

  private siegeTarget(s: Squad): Structure | null {
    let best: Structure | null = null, bs = Infinity;
    const open = this.w.structs.some((x) => x.team === this.foe && x.dead && x.seg);
    for (const st of this.w.structs) {
      if (st.team !== this.foe || st.dead) continue;
      let v = this.w.distTo(st, s.cx, s.cz);
      if (st.def.fn === 'wall') v += 45;
      if (st.def.fn === 'gate') v += open ? 40 : -10;
      if (st.def.fn === 'keep') v -= open ? 20 : 0;
      if (!st.seg && !open && s.def.minRange === 0 && st.site?.kind === 'fortress') v += 60;
      if (v < bs) { bs = v; best = st; }
    }
    return best;
  }

  private pickTarget(str: number, foeStr: number) {
    const w = this.w, h = w.sites[this.team], f = w.sites[this.foe];
    const sites = w.sites.filter((s) => s.kind !== 'fortress' && s.owner === this.foe);
    const go4fort = str > foeStr * 1.35 || this.wave >= 4 || !sites.length;
    let t: Site = f;
    if (!go4fort) {
      sites.sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
      t = sites[0];
    }
    this.target = { x: t.x, z: t.z, fort: t === f, site: t === f ? null : t };
    const from = t === f ? { x: 0, z: 0 } : h;
    const dx = from.x - t.x, dz = from.z - t.z, d = Math.hypot(dx, dz) || 1;
    const off = t === f ? FORT_R + 26 : 32;
    this.stage = w.nav.nearestFree(this.team, t.x + (dx / d) * off, t.z + (dz / d) * off);
    this.ordered.clear();
  }

  // ---------- moce ----------

  /** środek największego skupiska oddziałów */
  private cluster(team: 0 | 1, r: number, min: number, near?: Squad, range = 0): { x: number; z: number; v: number } | null {
    let best: { x: number; z: number; v: number } | null = null;
    for (const a of this.w.squads) {
      if (a.team !== team || a.dead) continue;
      if (near && Math.hypot(a.cx - near.cx, a.cz - near.cz) > range) continue;
      let v = 0;
      for (const b of this.w.squads) if (b.team === team && !b.dead && Math.hypot(a.cx - b.cx, a.cz - b.cz) < r) v += this.strength([b]);
      if (v >= min && (!best || v > best.v)) best = { x: a.cx, z: a.cz, v };
    }
    return best;
  }

  private magic() {
    const w = this.w, t = this.me;
    for (const s of this.army()) {
      s.def.abilities.forEach((ab, i) => {
        if (s.abil[i] > 0 || w.time - s.lastFight > 3) return;
        if (ab.target === 'point') {
          const c = this.cluster(this.foe, ab.radius, 180, s, ab.range - 1);
          if (c && !(ab.key === 'skok' && w.squadHp(s) < 0.4)) w.cast(s, i, c.x, c.z);
        } else if (ab.key === 'woda') {
          const hurt = this.army().some((q) => w.squadHp(q) < 0.6 && Math.hypot(q.cx - s.cx, q.cz - s.cz) < ab.radius);
          if (hurt) w.cast(s, i, s.cx, s.cz);
        } else {
          const c = this.cluster(this.foe, ab.radius, 200, s, ab.radius);
          if (c) w.cast(s, i, s.cx, s.cz);
        }
      });
    }
    if (!this.d.powers) return;
    const list = POWERS.filter((p) => p.faction === t.faction);
    const nextBuy = list.filter((p) => !t.powers.has(p.key)).sort((a, b) => a.cost - b.cost || (a.cd ? 1 : -1))[0];
    if (nextBuy) w.buyPower(this.team, nextBuy.key);
    for (const p of list) {
      if (!t.powers.has(p.key) || !p.cd || (t.powerCd[p.key] ?? 0) > 0) continue;
      if (p.key === 'rosa') {
        for (const s of this.army()) if (w.squadHp(s) < 0.5 && w.time - s.lastFight < 4) { w.castPower(this.team, p.key, s.cx, s.cz); break; }
        continue;
      }
      const fighting = this.army().filter((s) => w.time - s.lastFight < 4);
      if (!fighting.length) continue;
      const c = this.cluster(this.foe, p.radius, p.cost >= 3 ? 750 : 450);
      if (c && fighting.some((s) => Math.hypot(s.cx - c.x, s.cz - c.z) < 45)) w.castPower(this.team, p.key, c.x, c.z);
    }
  }

  get debug() { return { phase: this.phase, wave: this.wave, target: this.target, prefix: PREFIX[this.me.faction], scouts: this.scouts.size }; }
}
