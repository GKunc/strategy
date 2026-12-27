import {
  BASE_CAP, FactionId, LAIR_BOUNTY, LEVELS, MAX_CAP, POWER, PREFIX, RESEARCH, STRUCTS, START_SILVER, StructDef, StructFn, Team,
  TYPE_MULT, UNITS, UnitDef, DmgType, BUILDABLE, BUILDABLE_SMALL,
} from './data';
import { buildMap, CELL, FORT_R, fortAngle, GATES, HALF, MapData, mulberry, N, SiteDef } from './map';
import { Nav } from './nav';

export const DT = 1 / 20;

export interface Soldier {
  id: number; sq: Squad; slot: number;
  x: number; z: number; px: number; pz: number; vx: number; vz: number;
  face: number; hp: number; cd: number;
  tgt: Soldier | null; tst: Structure | null;
  atk: number; // czas od początku ciosu
  hitAt: number; stagger: number; trampAt: number;
  lost: number; walk: number; dead: boolean;
  wx: number; wz: number; wayAt: number; // własna droga marudera
}

export type Order =
  | { t: 'idle' }
  | { t: 'hold' }
  | { t: 'move'; x: number; z: number }
  | { t: 'amove'; x: number; z: number }
  | { t: 'attack'; sq?: Squad; st?: Structure };

export interface Squad {
  id: number; team: Team; def: UnitDef; men: Soldier[];
  ax: number; az: number; face: number; // punkt przewodni szyku
  cx: number; cz: number;
  order: Order; hx: number; hz: number;
  path: { x: number; z: number }[]; pi: number; breach: number; pathAt: number; trail: { x: number; z: number }[];
  esq: Squad | null; est: Structure | null; // aktualny przeciwnik
  mode: 'march' | 'fight';
  xp: number; level: number; tight: boolean;
  lastHit: number; lastFight: number; attacker: Squad | null; healAt: number;
  buffDmg: number; buffArm: number; buffUntil: number;
  slow: number; weak: number; debuffUntil: number;
  ttl: number; abil: number[]; dead: boolean; next: number; lair: Structure | null;
}

export interface QueueItem { kind: 'unit' | 'research'; key: string; t: number; total: number; cost: number }
export interface Structure {
  id: number; team: Team; def: StructDef;
  x: number; z: number; r: number; ang: number;
  seg: { ax: number; az: number; bx: number; bz: number } | null;
  hp: number; maxHp: number; built: number; level: number;
  site: Site | null; plot: number;
  queue: QueueItem[]; rally: { x: number; z: number } | null;
  cd: number; lastHit: number; dead: boolean; cells: number[];
  open: number; // animacja bramy
}
export interface Site extends SiteDef { id: number; slots: (Structure | null)[]; cap: number; capTeam: Team; contested: boolean }

export interface Projectile {
  id: number; kind: 'arrow' | 'bone' | 'stone' | 'magic' | 'bolt';
  x0: number; z0: number; y0: number; x1: number; z1: number; y1: number;
  t: number; total: number; team: Team; dmg: number; dtype: DmgType; splash: number;
  src: Squad | null; tgt: Soldier | null; tst: Structure | null; vsStruct: number; vsWall: number;
}
export interface Zone {
  id: number; kind: 'mgla' | 'kruki' | 'zaraza' | 'ogien'; x: number; z: number; r: number; ttl: number; total: number;
  team: Team; dps: number; slow: number; weak: number;
}
export interface Bird { x: number; z: number; dx: number; dz: number; ttl: number; total: number; drop: number; team: Team }

export interface TeamState {
  id: 0 | 1; faction: FactionId; silver: number; favor: number; favorXp: number; favorNeed: number;
  powers: Set<string>; powerCd: Record<string, number>; research: Set<string>; incomeMul: number;
  stats: { kills: number; losses: number; trained: number; built: number; earned: number };
  heroDead: Record<string, number>;
}

export type Ev =
  | { k: 'die'; unit: string; x: number; z: number; face: number; id: number }
  | { k: 'hit'; x: number; z: number; big: boolean }
  | { k: 'impact'; x: number; z: number; kind: Projectile['kind']; y: number }
  | { k: 'shot'; kind: Projectile['kind']; x: number; z: number }
  | { k: 'built' | 'placed' | 'destroyed'; st: Structure }
  | { k: 'bolt'; x: number; z: number; r: number }
  | { k: 'fx'; kind: string; x: number; z: number; r: number }
  | { k: 'level'; sq: Squad }
  | { k: 'trained'; sq: Squad }
  | { k: 'research'; team: number; key: string }
  | { k: 'captured'; site: Site; team: Team }
  | { k: 'alarm'; team: Team; x: number; z: number; what: string }
  | { k: 'favor'; team: number }
  | { k: 'cry'; unit: string; x: number; z: number }
  | { k: 'hero'; team: number; key: string; alive: boolean }
  | { k: 'end'; winner: 0 | 1 };

const HASH = 4;
const HN = (HALF * 2) / HASH;

export class World {
  time = 0;
  readonly map: MapData;
  readonly nav: Nav;
  readonly teams: [TeamState, TeamState];
  squads: Squad[] = [];
  structs: Structure[] = [];
  byId = new Map<number, Structure>();
  sites: Site[] = [];
  shots: Projectile[] = [];
  zones: Zone[] = [];
  birds: Bird[] = [];
  events: Ev[] = [];
  winner: 0 | 1 | null = null;
  rng: () => number;
  private nid = 1;
  private hash: Soldier[][] = Array.from({ length: HN * HN }, () => []);
  private navDirty = false;
  private secAcc = 0;
  private alarmAt = [-99, -99];

  constructor(public factions: [FactionId, FactionId], seed = 7, opts: { creeps?: boolean } = {}) {
    this.rng = mulberry(seed);
    this.map = buildMap();
    this.nav = new Nav(this.map.blocked);
    const mk = (id: 0 | 1): TeamState => ({
      id, faction: factions[id], silver: START_SILVER, favor: 0, favorXp: 0, favorNeed: 500, powers: new Set(), powerCd: {},
      research: new Set(), incomeMul: 1, stats: { kills: 0, losses: 0, trained: 0, built: 0, earned: 0 }, heroDead: {},
    });
    this.teams = [mk(0), mk(1)];
    this.map.sites.forEach((s, id) => this.sites.push({ ...s, id, slots: s.plots.map(() => null), cap: s.owner === 2 ? 0 : 1, capTeam: s.owner, contested: false }));
    for (const t of [0, 1] as const) this.buildFortress(t);
    if (opts.creeps !== false) {
      for (const l of this.map.lairs) {
        const st = this.addStruct(STRUCTS.lair, 2, l.x, l.z, null, -1);
        const sq = this.spawnSquad('niedzwiedzie', 2, l.x + 5, l.z + 4);
        sq.lair = st;
      }
    }
    this.nav.rebuild(this.gateOpen);
    this.navDirty = false;
  }

  // ---------- budowle ----------

  /** przejazd w bramie ma 8 jednostek szerokości, po bokach stoją wieże */
  private gateOpen = (id: number, team: number, cell: number) => {
    const s = this.byId.get(id);
    return !!s && s.def.fn === 'gate' && s.team === team && Math.hypot(this.nav.cx(cell) - s.x, this.nav.cz(cell) - s.z) < 4.6;
  };

  private buildFortress(t: 0 | 1) {
    const site = this.sites[t];
    const pre = PREFIX[this.teams[t].faction];
    this.addStruct(STRUCTS[pre + 'keep'], t, site.x, site.z, site, -1).ang = fortAngle(t, 0);
    for (let k = 0; k < 12; k++) {
      const a0 = fortAngle(t, k) - Math.PI / 12, a1 = a0 + Math.PI / 6;
      const seg = {
        ax: site.x + Math.cos(a0) * FORT_R, az: site.z + Math.sin(a0) * FORT_R,
        bx: site.x + Math.cos(a1) * FORT_R, bz: site.z + Math.sin(a1) * FORT_R,
      };
      const def = STRUCTS[pre + (GATES.includes(k) ? 'gate' : 'wall')];
      const st = this.addStruct(def, t, (seg.ax + seg.bx) / 2, (seg.az + seg.bz) / 2, site, -1, seg);
      st.ang = fortAngle(t, k);
    }
  }

  private addStruct(def: StructDef, team: Team, x: number, z: number, site: Site | null, plot: number, seg: Structure['seg'] = null, built = 1): Structure {
    const st: Structure = {
      id: this.nid++, team, def, x, z, r: def.r, ang: site ? Math.atan2(site.z - z, site.x - x) : 0, seg, hp: def.hp * Math.max(0.15, built), maxHp: def.hp,
      built, level: 1, site, plot, queue: [], rally: null, cd: 0, lastHit: -99, dead: false, cells: [], open: 0,
    };
    this.structs.push(st);
    this.byId.set(st.id, st);
    this.occupy(st);
    return st;
  }

  private occupy(st: Structure) {
    st.cells = [];
    const pad = st.seg ? 0.2 : -0.3;
    const R = st.seg ? 14 : st.r + 2;
    for (let z = st.z - R; z <= st.z + R; z += CELL) {
      for (let x = st.x - R; x <= st.x + R; x += CELL) {
        const c = this.nav.cell(x, z);
        const cx = this.nav.cx(c), cz = this.nav.cz(c);
        if (this.distTo(st, cx, cz) <= pad && (this.nav.occ[c] === 0 || st.def.fn === 'gate')) {
          this.nav.occ[c] = st.id;
          st.cells.push(c);
        }
      }
    }
    this.navDirty = true;
  }

  private vacate(st: Structure) {
    for (const c of st.cells) if (this.nav.occ[c] === st.id) this.nav.occ[c] = 0;
    st.cells = [];
    this.navDirty = true;
  }

  /** odległość punktu od obrysu budowli */
  distTo(st: Structure, x: number, z: number): number {
    if (!st.seg) return Math.hypot(x - st.x, z - st.z) - st.r;
    const { ax, az, bx, bz } = st.seg;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) - st.r;
  }

  nearestPoint(st: Structure, x: number, z: number): { x: number; z: number } {
    if (!st.seg) {
      const d = Math.hypot(x - st.x, z - st.z) || 1;
      return { x: st.x + ((x - st.x) / d) * st.r, z: st.z + ((z - st.z) / d) * st.r };
    }
    const { ax, az, bx, bz } = st.seg;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0.08, Math.min(0.92, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return { x: ax + dx * t, z: az + dz * t };
  }

  keep(team: 0 | 1) { return this.structs.find((s) => s.team === team && s.def.fn === 'keep') ?? null; }

  // ---------- polecenia (wspólne dla gracza i komputera) ----------

  buildCheck(team: 0 | 1, site: Site, plot: number, fn: StructFn): string | null {
    const def = STRUCTS[PREFIX[this.teams[team].faction] + fn];
    if (site.owner !== team) return 'Najpierw przejmij to miejsce';
    if (site.slots[plot]) return 'Miejsce jest zajęte';
    if (!(site.plots[plot].small ? BUILDABLE_SMALL : BUILDABLE).includes(fn)) return 'Tu się nie zmieści';
    if (this.teams[team].silver < def.cost) return 'Za mało srebra';
    return null;
  }

  build(team: 0 | 1, site: Site, plot: number, fn: StructFn): string | null {
    const err = this.buildCheck(team, site, plot, fn);
    if (err) return err;
    const def = STRUCTS[PREFIX[this.teams[team].faction] + fn];
    this.teams[team].silver -= def.cost;
    const p = site.plots[plot];
    const st = this.addStruct(def, team, p.x, p.z, site, plot, null, 0);
    site.slots[plot] = st;
    this.events.push({ k: 'placed', st });
    return null;
  }

  sell(st: Structure) {
    if (st.plot < 0 || st.dead || st.team === 2) return;
    for (const q of st.queue) this.teams[st.team as 0 | 1].silver += q.cost;
    st.queue = [];
    this.teams[st.team as 0 | 1].silver += Math.round(st.def.cost * 0.5 * (st.hp / st.maxHp));
    this.killStruct(st, null);
  }

  upgradeCost(st: Structure) { return Math.round(st.def.cost * 0.9 / 10) * 10; }
  upgrade(st: Structure): string | null {
    const t = this.teams[st.team as 0 | 1];
    if (st.level > 1 || st.built < 1 || st.plot < 0) return 'Nie da się rozbudować';
    const c = this.upgradeCost(st);
    if (t.silver < c) return 'Za mało srebra';
    t.silver -= c;
    st.level = 2;
    st.maxHp *= 1.4;
    st.hp += st.def.hp * 0.4;
    this.events.push({ k: 'built', st });
    return null;
  }

  ruinedWalls(team: 0 | 1) { return this.structs.filter((s) => s.team === team && s.dead && s.seg); }
  repairWalls(team: 0 | 1): string | null {
    const t = this.teams[team];
    const ruins = this.ruinedWalls(team);
    if (!ruins.length) return 'Wały są całe';
    if (t.silver < 400) return 'Za mało srebra';
    t.silver -= 400;
    for (const st of ruins) {
      st.dead = false;
      st.hp = st.maxHp * 0.15;
      st.built = 0;
      this.occupy(st);
      this.events.push({ k: 'placed', st });
    }
    return null;
  }

  capMax(team: 0 | 1) {
    let c = BASE_CAP;
    for (const s of this.structs) if (s.team === team && !s.dead && s.built >= 1 && s.def.fn === 'farm') c++;
    return Math.min(MAX_CAP, c);
  }
  capUsed(team: 0 | 1, queued = true) {
    let c = 0;
    for (const s of this.squads) if (s.team === team && !s.dead && s.ttl === Infinity) c += s.def.cap;
    if (queued) for (const s of this.structs) if (s.team === team && !s.dead) for (const q of s.queue) if (q.kind === 'unit') c += UNITS[q.key].cap;
    return c;
  }
  heroCost(team: 0 | 1, key: string) {
    return Math.round((UNITS[key].cost * (1 + 0.25 * Math.min(4, this.teams[team].heroDead[key] ?? 0))) / 10) * 10;
  }

  trainCheck(st: Structure, key: string): string | null {
    const team = st.team as 0 | 1, t = this.teams[team], u = UNITS[key];
    if (st.dead || st.built < 1) return 'Budynek jeszcze powstaje';
    if (st.queue.length >= 5) return 'Kolejka jest pełna';
    if (u.role === 'hero') {
      if (this.squads.some((s) => s.team === team && !s.dead && s.def.key === key)) return 'Bohater już walczy';
      if (this.structs.some((s) => s.team === team && !s.dead && s.queue.some((q) => q.key === key))) return 'Bohater już się szykuje';
    }
    if (this.capUsed(team) + u.cap > this.capMax(team)) return this.capMax(team) >= MAX_CAP ? 'Armia ma pełny stan' : 'Brak miejsca w armii. Zbuduj więcej zagród';
    if (t.silver < this.unitCost(team, key)) return 'Za mało srebra';
    return null;
  }
  unitCost(team: 0 | 1, key: string) { return UNITS[key].role === 'hero' ? this.heroCost(team, key) : UNITS[key].cost; }

  train(st: Structure, key: string): string | null {
    const err = this.trainCheck(st, key);
    if (err) return err;
    const team = st.team as 0 | 1;
    const cost = this.unitCost(team, key);
    this.teams[team].silver -= cost;
    st.queue.push({ kind: 'unit', key, t: 0, total: UNITS[key].time * (st.level > 1 ? 0.7 : 1), cost });
    return null;
  }

  researchCheck(st: Structure, key: string): string | null {
    const team = st.team as 0 | 1, t = this.teams[team], r = RESEARCH.find((x) => x.key === key)!;
    if (st.built < 1) return 'Budynek jeszcze powstaje';
    if (t.research.has(key)) return 'Już ulepszone';
    if (this.structs.some((s) => s.team === team && !s.dead && s.queue.some((q) => q.key === key))) return 'Prace trwają';
    if (t.silver < r.cost) return 'Za mało srebra';
    return null;
  }
  doResearch(st: Structure, key: string): string | null {
    const err = this.researchCheck(st, key);
    if (err) return err;
    const r = RESEARCH.find((x) => x.key === key)!;
    this.teams[st.team as 0 | 1].silver -= r.cost;
    st.queue.push({ kind: 'research', key, t: 0, total: r.time * (st.level > 1 ? 0.7 : 1), cost: r.cost });
    return null;
  }
  cancelQueue(st: Structure, i: number) {
    const q = st.queue[i];
    if (!q) return;
    this.teams[st.team as 0 | 1].silver += q.cost;
    st.queue.splice(i, 1);
  }

  order(sq: Squad, o: Order) {
    if (sq.dead) return;
    if (sq.mode === 'fight' || sq.men.length) {
      // szyk rusza z miejsca, w którym naprawdę stoją żołnierze
      const p = this.nav.nearestFree(sq.team, sq.cx, sq.cz);
      if (Math.hypot(p.x - sq.ax, p.z - sq.az) > 5 || sq.mode === 'fight') { sq.ax = p.x; sq.az = p.z; sq.trail = [{ x: p.x, z: p.z }]; }
    }
    sq.order = o;
    sq.esq = null;
    sq.est = null;
    sq.mode = 'march';
    sq.breach = 0;
    sq.path = [];
    sq.pi = 0;
    sq.next = 0;
    if (o.t === 'move' || o.t === 'amove') {
      const p = this.nav.nearestFree(sq.team, o.x, o.z);
      sq.hx = p.x;
      sq.hz = p.z;
      this.route(sq, o.x, o.z, o.t === 'amove');
    } else if (o.t === 'attack') {
      sq.hx = o.sq ? o.sq.cx : o.st!.x;
      sq.hz = o.sq ? o.sq.cz : o.st!.z;
    } else {
      sq.hx = sq.ax;
      sq.hz = sq.az;
    }
  }

  /** rozkaz dla grupy: oddziały ustawiają się obok siebie przodem do celu */
  orderGroup(sqs: Squad[], t: 'move' | 'amove', x: number, z: number) {
    const live = sqs.filter((s) => !s.dead);
    if (!live.length) return;
    if (live.length === 1) { this.order(live[0], { t, x, z }); return; }
    let mx = 0, mz = 0;
    for (const s of live) { mx += s.cx; mz += s.cz; }
    mx /= live.length;
    mz /= live.length;
    const d = Math.hypot(x - mx, z - mz) || 1;
    const fx = (x - mx) / d, fz = (z - mz) / d;
    const rank = (s: Squad) => (s.def.range > 10 ? 1 : 0) + (s.def.role === 'siege' && s.def.range > 10 ? 1 : 0);
    const rows: Squad[][] = [[], [], []];
    for (const s of live) rows[rank(s)].push(s);
    let depth = 0;
    for (const row of rows) {
      if (!row.length) continue;
      row.sort((a, b) => (a.cx * -fz + a.cz * fx) - (b.cx * -fz + b.cz * fx));
      const per = 5;
      for (let i = 0; i < row.length; i += per) {
        const part = row.slice(i, i + per);
        part.forEach((s, k) => {
          const off = (k - (part.length - 1) / 2) * 8.5;
          let tx = x - fz * off - fx * depth, tz = z + fx * off - fz * depth;
          if (!this.nav.free(s.team, tx, tz) || !this.nav.los(s.team, x, z, tx, tz)) { tx = x - fz * off * 0.35 - fx * depth * 0.4; tz = z + fx * off * 0.35 - fz * depth * 0.4; }
          this.order(s, { t, x: tx, z: tz });
        });
        depth += 7.5;
      }
    }
  }

  private breachCost(sq: Squad) {
    const siege = sq.def.vsWall >= 1;
    return (id: number) => {
      const st = this.byId.get(id);
      if (!st || st.team === sq.team || st.team === 2) return Infinity;
      if (st.def.fn === 'gate') return siege ? 14 : 26;
      if (st.def.fn === 'wall') return siege ? 16 : Infinity;
      return Infinity;
    };
  }

  private route(sq: Squad, x: number, z: number, breach: boolean, target?: Structure) {
    const bc = breach ? this.breachCost(sq) : undefined;
    const through = target ? (id: number) => (id === target.id ? 0.2 : bc ? bc(id) : Infinity) : bc;
    const r = this.nav.path(sq.team, sq.ax, sq.az, x, z, through);
    sq.path = r.pts;
    sq.pi = 0;
    sq.breach = r.breach && r.breach !== target?.id ? r.breach : 0;
    sq.pathAt = this.time;
    return r;
  }

  // ---------- oddziały ----------

  spawnSquad(key: string, team: Team, x: number, z: number, ttl = Infinity): Squad {
    const def = UNITS[key];
    const p = this.nav.nearestFree(team, x, z);
    const sq: Squad = {
      id: this.nid++, team, def, men: [], ax: p.x, az: p.z, face: team === 0 ? -Math.PI / 4 : Math.PI * 0.75, cx: p.x, cz: p.z,
      order: { t: 'idle' }, hx: p.x, hz: p.z, path: [], pi: 0, breach: 0, pathAt: 0, trail: [{ x: p.x, z: p.z }], esq: null, est: null, mode: 'march',
      xp: 0, level: 1, tight: false, lastHit: -99, lastFight: -99, attacker: null, healAt: 0, buffDmg: 1, buffArm: 1, buffUntil: 0,
      slow: 1, weak: 1, debuffUntil: 0, ttl, abil: def.abilities.map(() => 0), dead: false, next: this.rng() * 0.25, lair: null,
    };
    for (let i = 0; i < def.n; i++) this.addMan(sq, i);
    this.squads.push(sq);
    return sq;
  }

  private addMan(sq: Squad, slot: number): Soldier {
    const s = this.slotPos(sq, slot);
    const p = this.nav.nearestFree(sq.team, s.x, s.z);
    const m: Soldier = {
      id: this.nid++, sq, slot, x: p.x, z: p.z, px: p.x, pz: p.z, vx: 0, vz: 0, face: sq.face, hp: this.maxHp(sq), cd: this.rng() * 0.5,
      tgt: null, tst: null, atk: 9, hitAt: -1, stagger: 0, trampAt: 0, lost: 0, walk: this.rng() * 6, dead: false, wx: p.x, wz: p.z, wayAt: -9,
    };
    sq.men.push(m);
    return m;
  }

  maxHp(sq: Squad) { return sq.def.hp * (1 + 0.08 * (sq.level - 1)); }
  squadHp(sq: Squad) {
    let h = 0;
    for (const m of sq.men) h += m.hp;
    return h / (this.maxHp(sq) * sq.def.n);
  }

  slotPos(sq: Squad, slot: number): { x: number; z: number } {
    const d = sq.def;
    if (d.n === 1) return { x: sq.ax, z: sq.az };
    const sp = d.spacing * (sq.tight ? 0.78 : 1);
    const rows = Math.ceil(d.n / d.cols);
    const r = Math.floor(slot / d.cols), c = slot % d.cols;
    const inRow = r === rows - 1 ? d.n - r * d.cols : d.cols;
    const side = (c - (inRow - 1) / 2) * sp, back = (r - (rows - 1) / 2) * sp;
    const f = Math.cos(sq.face), g = Math.sin(sq.face);
    return { x: sq.ax - g * side - f * back, z: sq.az + f * side - g * back };
  }

  speedOf(sq: Squad) { return sq.def.speed * (sq.tight ? 0.65 : 1) * (this.time < sq.debuffUntil ? sq.slow : 1); }

  // ---------- pętla ----------

  step() {
    if (this.winner !== null) return;
    const dt = DT;
    this.time += dt;
    if (this.navDirty) { this.nav.rebuild(this.gateOpen); this.navDirty = false; }

    for (const h of this.hash) h.length = 0;
    for (const sq of this.squads) {
      for (const m of sq.men) {
        m.px = m.x;
        m.pz = m.z;
        this.hash[this.hk(m.x, m.z)].push(m);
      }
    }
    for (const sq of this.squads) {
      if (sq.dead) continue;
      if (this.time >= sq.next) { sq.next = this.time + 0.25; this.think(sq); }
      this.march(sq, dt);
      for (const m of sq.men) this.moveMan(sq, m, dt);
    }
    this.stepShots(dt);
    this.stepStructs(dt);
    this.stepZones(dt);

    this.secAcc += dt;
    if (this.secAcc >= 0.5) { this.secAcc -= 0.5; this.slowTick(0.5); }

    if (this.squads.some((s) => s.dead)) this.squads = this.squads.filter((s) => !s.dead);
  }

  private hk(x: number, z: number) {
    const i = Math.max(0, Math.min(HN - 1, Math.floor((x + HALF) / HASH)));
    const j = Math.max(0, Math.min(HN - 1, Math.floor((z + HALF) / HASH)));
    return j * HN + i;
  }

  /** wywołuje fn dla każdego żołnierza w promieniu */
  near(x: number, z: number, r: number, fn: (m: Soldier, d: number) => void) {
    const i0 = Math.max(0, Math.floor((x - r + HALF) / HASH)), i1 = Math.min(HN - 1, Math.floor((x + r + HALF) / HASH));
    const j0 = Math.max(0, Math.floor((z - r + HALF) / HASH)), j1 = Math.min(HN - 1, Math.floor((z + r + HALF) / HASH));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cell = this.hash[j * HN + i];
        for (let k = 0; k < cell.length; k++) {
          const m = cell[k];
          if (m.dead) continue;
          const d = Math.hypot(m.x - x, m.z - z);
          if (d <= r) fn(m, d);
        }
      }
    }
  }

  private think(sq: Squad) {
    const n = sq.men.length;
    if (!n) return;
    let cx = 0, cz = 0;
    for (const m of sq.men) { cx += m.x; cz += m.z; }
    sq.cx = cx / n;
    sq.cz = cz / n;
    if (!this.nav.free(sq.team, sq.ax, sq.az)) {
      // w miejscu postoju stanął budynek: przesuń szyk obok
      const p = this.nav.nearestFree(sq.team, sq.ax, sq.az);
      sq.ax = p.x;
      sq.az = p.z;
      sq.trail = [{ x: p.x, z: p.z }];
      if (!this.nav.free(sq.team, sq.hx, sq.hz)) { sq.hx = p.x; sq.hz = p.z; }
    }
    if (sq.esq?.dead) sq.esq = null;
    if (sq.est?.dead) sq.est = null;
    if (sq.attacker?.dead) sq.attacker = null;
    const o = sq.order;
    if (o.t === 'attack' && ((o.sq && o.sq.dead) || (o.st && o.st.dead))) {
      sq.order = { t: 'idle' };
      sq.hx = sq.cx;
      sq.hz = sq.cz;
      sq.esq = null;
      sq.est = null;
    }
    const range = sq.def.range, ranged = range > 10;
    const siegeGun = sq.def.minRange > 0;

    if (sq.order.t === 'attack') {
      const at = sq.order;
      sq.esq = at.sq ?? null;
      sq.est = at.st ?? null;
    } else if (sq.order.t === 'move') {
      sq.esq = null;
      sq.est = null;
    } else {
      const hold = sq.order.t === 'hold';
      let aggro = hold ? Math.max(range + 1, 7) : Math.max(24, range + 3);
      if (sq.team === 2) aggro = 17;
      const leash = sq.team === 2 ? 26 : sq.order.t === 'idle' ? 40 : 999;
      const far = Math.hypot(sq.cx - sq.hx, sq.cz - sq.hz) > leash;
      if (far && sq.order.t === 'idle') {
        sq.esq = null;
        sq.est = null;
        if (sq.mode === 'fight') this.order(sq, { t: 'move', x: sq.hx, z: sq.hz });
      } else {
        const e = this.pickEnemy(sq, aggro);
        if (e) sq.esq = e;
        else if (sq.esq && Math.hypot(sq.esq.cx - sq.cx, sq.esq.cz - sq.cz) > aggro + 8) sq.esq = null;
        if (!sq.esq && sq.attacker && !hold && !siegeGun && this.time - sq.lastHit < 2 && Math.hypot(sq.attacker.cx - sq.cx, sq.attacker.cz - sq.cz) < 46) {
          if (this.reach(sq, sq.attacker)) sq.esq = sq.attacker;
        }
        if (sq.team !== 2 && (!sq.esq || siegeGun || sq.def.key === 'bies')) {
          const st = this.pickStruct(sq, sq.order.t === 'amove' ? Math.max(18, range) : siegeGun ? range : 0);
          if (st && !(sq.est && !sq.est.dead && this.distTo(sq.est, sq.cx, sq.cz) < range + 10)) sq.est = st;
          if (sq.est && (siegeGun || sq.def.key === 'bies')) sq.esq = null;
        }
        if (sq.esq && !(siegeGun || sq.def.key === 'bies')) sq.est = null;
        if (hold && sq.est && this.distTo(sq.est, sq.cx, sq.cz) > range) sq.est = null;
      }
    }

    // ruch ku przeciwnikowi
    if (sq.esq || sq.est) {
      const tx = sq.esq ? sq.esq.cx : sq.est!.x, tz = sq.esq ? sq.esq.cz : sq.est!.z;
      const dist = sq.esq ? Math.hypot(tx - sq.cx, tz - sq.cz) : this.distTo(sq.est!, sq.cx, sq.cz);
      const want = ranged ? range * 0.86 : sq.esq ? 13 : 9;
      const clear = ranged || (sq.esq ? this.nav.los(sq.team, sq.cx, sq.cz, tx, tz) : dist < 4 || this.losStruct(sq, sq.est!));
      if (dist <= want && clear) {
        sq.mode = 'fight';
        sq.path = [];
        sq.breach = 0;
        const p = this.nav.nearestFree(sq.team, sq.cx, sq.cz);
        sq.ax += (p.x - sq.ax) * 0.5;
        sq.az += (p.z - sq.az) * 0.5;
        if (!this.nav.free(sq.team, sq.ax, sq.az)) { sq.ax = p.x; sq.az = p.z; }
        const fa = Math.atan2(tz - sq.cz, tx - sq.cx);
        sq.face = fa;
        sq.trail = [{ x: sq.ax, z: sq.az }];
      } else if (sq.order.t !== 'hold') {
        if (sq.mode === 'fight') { const p = this.nav.nearestFree(sq.team, sq.cx, sq.cz); sq.ax = p.x; sq.az = p.z; sq.trail = [p]; }
        sq.mode = 'march';
        if (this.time - sq.pathAt > (sq.esq ? 0.9 : 3) || !sq.path.length) {
          const br = sq.order.t === 'attack' || sq.order.t === 'amove';
          const r = this.route(sq, tx, tz, br, sq.est ?? undefined);
          if (!r.reached && !br && sq.esq) {
            const last = r.pts[r.pts.length - 1];
            if (!last || Math.hypot(last.x - tx, last.z - tz) > range + 4) sq.esq = null; // nieosiągalny
          }
        }
        this.tryBreach(sq);
      }
    } else {
      if (sq.mode === 'fight') {
        // koniec starcia: wróć do rozkazu
        const p = this.nav.nearestFree(sq.team, sq.cx, sq.cz);
        sq.ax = p.x;
        sq.az = p.z;
        sq.trail = [p];
        sq.mode = 'march';
        const od = sq.order;
        if (od.t === 'amove') this.route(sq, od.x, od.z, true);
        else if (od.t === 'idle' && Math.hypot(sq.hx - sq.ax, sq.hz - sq.az) > 6) this.route(sq, sq.hx, sq.hz, false);
      }
      if ((sq.order.t === 'move' || sq.order.t === 'amove') && sq.pi >= sq.path.length) {
        if (sq.breach) this.tryBreach(sq);
        else {
          const od = sq.order;
          if (od.t === 'amove' && Math.hypot(od.x - sq.ax, od.z - sq.az) > 6 && this.time - sq.pathAt > 2 && this.time - sq.pathAt < 30) this.route(sq, od.x, od.z, true);
          if (sq.pi >= sq.path.length && !sq.breach) { sq.order = { t: 'idle' }; sq.hx = sq.ax; sq.hz = sq.az; }
        }
      }
      if (sq.breach && sq.order.t === 'amove') this.tryBreach(sq);
    }
    if (sq.team === 2 && !sq.esq && sq.mode === 'march' && this.time - sq.lastHit > 6) for (const m of sq.men) m.hp = Math.min(this.maxHp(sq), m.hp + 8);
  }

  /** gdy droga prowadzi przez bramę lub wał wroga, zaatakuj przeszkodę */
  private tryBreach(sq: Squad) {
    if (!sq.breach) return;
    const st = this.byId.get(sq.breach);
    if (!st || st.dead) { sq.breach = 0; sq.path = []; sq.pathAt = -99; const o = sq.order; if (o.t === 'amove') this.route(sq, o.x, o.z, true); return; }
    if (this.distTo(st, sq.ax, sq.az) < Math.max(9, sq.def.range * 0.85)) {
      if (sq.order.t === 'attack') {
        // zapamiętaj pierwotny cel: po przebiciu szyk ruszy dalej
        sq.est = st;
        sq.esq = null;
        sq.mode = 'fight';
        sq.path = [];
      } else sq.est = st;
    }
  }

  private losStruct(sq: Squad, st: Structure) {
    const p = this.nearestPoint(st, sq.cx, sq.cz);
    const d = Math.hypot(p.x - sq.cx, p.z - sq.cz) || 1;
    const k = Math.max(0, d - 3.4) / d;
    return this.nav.los(sq.team, sq.cx, sq.cz, sq.cx + (p.x - sq.cx) * k, sq.cz + (p.z - sq.cz) * k);
  }

  private reach(sq: Squad, e: Squad) {
    return sq.def.range > 10 || this.nav.los(sq.team, sq.cx, sq.cz, e.cx, e.cz);
  }

  private pickEnemy(sq: Squad, r: number): Squad | null {
    let best: Squad | null = null, bs = Infinity;
    for (const e of this.squads) {
      if (e.dead || e.team === sq.team) continue;
      if (e.team === 2 && sq.order.t !== 'amove' && this.time - e.lastFight > 3) continue;
      const d = Math.hypot(e.cx - sq.cx, e.cz - sq.cz);
      if (d > r || d < sq.def.minRange) continue;
      let s = d;
      if (e === sq.esq) s -= 5;
      s -= (TYPE_MULT[sq.def.dtype][e.def.armor] - 1) * 5;
      if (sq.def.range <= 10 && d > 8 && !this.nav.los(sq.team, sq.cx, sq.cz, e.cx, e.cz)) {
        if (sq.order.t !== 'amove') continue;
        s += 14;
        if (d > 16) continue;
      }
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  private pickStruct(sq: Squad, r: number): Structure | null {
    if (r <= 0) return null;
    let best: Structure | null = null, bs = Infinity;
    const siege = sq.def.vsWall >= 1;
    for (const st of this.structs) {
      if (st.dead || st.team === sq.team) continue;
      if (st.team === 2 && sq.order.t !== 'amove') continue;
      if (st.def.fn === 'wall' && !siege) continue;
      const d = this.distTo(st, sq.cx, sq.cz);
      if (d > r) continue;
      let s = d;
      if (st.def.fn === 'wall') s += 30;
      if (st.def.fn === 'gate') s += siege ? -4 : 6;
      if (st.def.fn === 'tower') s -= 4;
      if (sq.def.range <= 10 && d > 4 && !this.losStruct(sq, st)) s += 40;
      if (s < bs) { bs = s; best = st; }
    }
    return bs > 40 && sq.def.range <= 10 ? null : best;
  }

  private march(sq: Squad, dt: number) {
    if (sq.mode === 'fight') return;
    if (sq.pi >= sq.path.length) return;
    // czekaj na maruderów
    let lag = 0;
    for (const m of sq.men) lag += Math.hypot(m.x - sq.ax, m.z - sq.az);
    lag /= sq.men.length || 1;
    const slack = sq.def.spacing * 2.2 + 2.5;
    const k = lag > slack ? Math.max(0.12, 1 - (lag - slack) / 5) : 1;
    let left = this.speedOf(sq) * dt * k * 0.96;
    while (left > 0 && sq.pi < sq.path.length) {
      const w = sq.path[sq.pi];
      const dx = w.x - sq.ax, dz = w.z - sq.az, d = Math.hypot(dx, dz);
      if (d < 0.05 || d <= left) { sq.ax = w.x; sq.az = w.z; left -= d; sq.pi++; continue; }
      const nx = sq.ax + (dx / d) * left, nz = sq.az + (dz / d) * left;
      if (!this.nav.free(sq.team, nx, nz)) {
        // zahaczenie o róg przeszkody: przeskocz go, jeśli zaraz za nim jest wolne
        let ok = false;
        for (let q = 0.4; q <= Math.min(2, d); q += 0.4) {
          const qx = sq.ax + (dx / d) * q, qz = sq.az + (dz / d) * q;
          if (this.nav.free(sq.team, qx, qz)) { sq.ax = qx; sq.az = qz; ok = true; break; }
        }
        if (!ok) {
          // świat się zmienił (nowa budowla): wróć na środek pola i wyznacz drogę od nowa
          const p = this.nav.nearestFree(sq.team, sq.ax, sq.az), c = this.nav.cell(p.x, p.z);
          sq.ax = this.nav.cx(c);
          sq.az = this.nav.cz(c);
          if (this.time - sq.pathAt > 0.5) { const o = sq.order; if (o.t === 'move' || o.t === 'amove') this.route(sq, o.x, o.z, o.t === 'amove'); else sq.path = []; }
        }
        break;
      }
      sq.ax = nx;
      sq.az = nz;
      let da = Math.atan2(dz, dx) - sq.face;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      sq.face += da * Math.min(1, dt * 4);
      left = 0;
    }
    const lt = sq.trail[sq.trail.length - 1];
    if (!lt || Math.hypot(lt.x - sq.ax, lt.z - sq.az) > 2) {
      sq.trail.push({ x: sq.ax, z: sq.az });
      if (sq.trail.length > 40) sq.trail.shift();
    }
  }

  private retarget(sq: Squad, m: Soldier) {
    m.tgt = null;
    m.tst = null;
    const ranged = sq.def.range > 10;
    if (sq.esq) {
      if (ranged) {
        const c = sq.esq.men;
        for (let i = 0; i < 4 && c.length; i++) {
          const e = c[Math.floor(this.rng() * c.length)];
          const d = Math.hypot(e.x - m.x, e.z - m.z);
          if (d <= sq.def.range && d >= sq.def.minRange) { m.tgt = e; return; }
        }
        let bd = Infinity;
        for (const e of c) { const d = Math.hypot(e.x - m.x, e.z - m.z); if (d < bd && d >= sq.def.minRange) { bd = d; m.tgt = e; } }
        return;
      }
      let bd = Infinity;
      this.near(m.x, m.z, 7, (e, d) => {
        if (e.sq.team === sq.team || (e.sq.team === 2 && e.sq !== sq.esq)) return;
        if (d < bd && (d < 3 || this.nav.los(sq.team, m.x, m.z, e.x, e.z))) { bd = d; m.tgt = e; }
      });
      if (!m.tgt) {
        for (const e of sq.esq.men) {
          const d = Math.hypot(e.x - m.x, e.z - m.z);
          if (d < bd) { bd = d; m.tgt = e; }
        }
        if (m.tgt && !this.nav.los(sq.team, m.x, m.z, m.tgt.x, m.tgt.z)) m.tgt = null;
      }
      return;
    }
    if (sq.est) {
      m.tst = sq.est;
      // piechota przy budynku broni się przed wrogiem obok
      if (!ranged && sq.def.vsWall < 1) {
        let bd = 3.2;
        this.near(m.x, m.z, 3.2, (e, d) => { if (e.sq.team !== sq.team && e.sq.team !== 2 && d < bd) { bd = d; m.tgt = e; } });
        if (m.tgt) m.tst = null;
      }
    }
  }

  private moveMan(sq: Squad, m: Soldier, dt: number) {
    m.atk += dt;
    m.cd -= dt;
    const def = sq.def;
    let vx = 0, vz = 0;
    let sp = this.speedOf(sq);

    if (m.stagger > 0) {
      m.stagger -= dt;
      m.vx *= 0.9;
      m.vz *= 0.9;
      this.place(sq, m, m.x + m.vx * dt, m.z + m.vz * dt);
      return;
    }
    // zadanie ciosu w odpowiednim momencie animacji
    if (m.hitAt >= 0 && this.time >= m.hitAt) { m.hitAt = -1; this.strike(sq, m); }

    let face = m.face, inRange = false;
    if (sq.mode === 'fight' && (sq.esq || sq.est)) {
      if (m.tgt && m.tgt.dead) m.tgt = null;
      if (m.tst && m.tst.dead) m.tst = null;
      if ((!m.tgt && !m.tst) || ((this.time * 20 + m.id) | 0) % 9 === 0) if (m.atk > 0.45) this.retarget(sq, m);
      let tx = 0, tz = 0, d = Infinity, has = false;
      if (m.tgt) { tx = m.tgt.x; tz = m.tgt.z; d = Math.hypot(tx - m.x, tz - m.z) - m.tgt.sq.def.rad - def.rad + 0.6; has = true; }
      else if (m.tst) {
        const p = this.nearestPoint(m.tst, m.x, m.z);
        tx = p.x;
        tz = p.z;
        d = this.distTo(m.tst, m.x, m.z) - 1.3 - def.rad * 0.6;
        has = true;
      }
      if (has) {
        face = Math.atan2(tz - m.z, tx - m.x);
        if (d <= def.range) {
          inRange = true;
          if (m.cd <= 0 && m.hitAt < 0) {
            m.cd = def.cd * (0.9 + this.rng() * 0.2);
            m.atk = 0;
            m.hitAt = this.time + (def.range > 10 ? 0.35 : 0.28);
          }
        } else if (sq.order.t !== 'hold' || d < 6) {
          const l = Math.hypot(tx - m.x, tz - m.z) || 1;
          vx = ((tx - m.x) / l) * sp;
          vz = ((tz - m.z) / l) * sp;
        }
      } else {
        const l = Math.hypot(sq.ax - m.x, sq.az - m.z);
        if (l > 4) { vx = ((sq.ax - m.x) / l) * sp; vz = ((sq.az - m.z) / l) * sp; }
      }
    } else {
      m.tgt = null;
      m.tst = null;
      const s = this.slotPos(sq, m.slot);
      let gx = s.x, gz = s.z;
      const dA = Math.hypot(sq.ax - m.x, sq.az - m.z);
      if (((this.time * 20 + m.id) | 0) % 6 === 0) {
        m.lost = this.nav.free(sq.team, gx, gz) && this.nav.los(sq.team, m.x, m.z, gx, gz) ? 0 : this.nav.los(sq.team, m.x, m.z, sq.ax, sq.az) ? 1 : 2;
      }
      if (m.lost === 1) { gx = sq.ax; gz = sq.az; }
      else if (m.lost === 2) {
        const tr = sq.trail;
        let ok = false;
        for (let i = tr.length - 1; i >= 0; i -= 2) {
          if (this.nav.los(sq.team, m.x, m.z, tr[i].x, tr[i].z)) { gx = tr[i].x; gz = tr[i].z; ok = true; break; }
        }
        if (!ok) {
          if (this.time - m.wayAt > 1) {
            m.wayAt = this.time;
            const r = this.nav.path(sq.team, m.x, m.z, sq.ax, sq.az);
            m.wx = r.pts.length ? r.pts[0].x : sq.ax;
            m.wz = r.pts.length ? r.pts[0].z : sq.az;
          }
          gx = m.wx;
          gz = m.wz;
        }
      }
      const dx = gx - m.x, dz = gz - m.z, d = Math.hypot(dx, dz);
      if (d > 0.12) {
        sp *= d > 2.5 || dA > 9 ? 1.28 : 1.02;
        const v = Math.min(sp, d * 5);
        vx = (dx / d) * v;
        vz = (dz / d) * v;
      }
      if (d > 0.8) face = Math.atan2(dz, dx);
      else face = sq.face;
    }

    // rozpychanie
    let px = 0, pz = 0;
    const rr = def.rad + 0.62;
    this.near(m.x, m.z, rr + 1.6, (o, d) => {
      if (o === m) return;
      const min = def.rad + o.sq.def.rad;
      if (d >= min) return;
      const k = (min - d) * (o.sq.def.mass / (o.sq.def.mass + def.mass));
      if (d < 0.01) { px += this.rng() - 0.5; pz += this.rng() - 0.5; return; }
      px += ((m.x - o.x) / d) * k;
      pz += ((m.z - o.z) / d) * k;
    });

    const acc = Math.min(1, dt * (def.role === 'cav' ? 4 : 9));
    m.vx += (vx - m.vx) * acc;
    m.vz += (vz - m.vz) * acc;
    if (def.trample > 0) this.trample(sq, m);
    const push = 0.42;
    this.place(sq, m, m.x + m.vx * dt + px * push, m.z + m.vz * dt + pz * push);

    let da = face - m.face;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    m.face += da * Math.min(1, dt * (inRange ? 10 : 8));
    m.walk += Math.hypot(m.x - m.px, m.z - m.pz) * (2.2 / Math.max(0.8, def.rad * 1.4));
  }

  private place(sq: Squad, m: Soldier, x: number, z: number) {
    const nav = this.nav, t = sq.team;
    if (nav.free(t, x, z)) { m.x = x; m.z = z; return; }
    if (!nav.free(t, m.x, m.z)) {
      const p = nav.nearestFree(t, m.x, m.z);
      const d = Math.hypot(p.x - m.x, p.z - m.z) || 1;
      m.x += ((p.x - m.x) / d) * Math.min(d, 0.6);
      m.z += ((p.z - m.z) / d) * Math.min(d, 0.6);
      return;
    }
    if (nav.free(t, x, m.z)) { m.x = x; m.vz *= 0.5; return; }
    if (nav.free(t, m.x, z)) { m.z = z; m.vx *= 0.5; }
  }

  private trample(sq: Squad, m: Soldier) {
    const v = Math.hypot(m.vx, m.vz);
    if (v < sq.def.speed * 0.62) return;
    this.near(m.x + m.vx * 0.06, m.z + m.vz * 0.06, 1.9, (e) => {
      if (e.sq.team === sq.team || e.dead || this.time - e.trampAt < 0.9 || e.sq.def.mass > 5) return;
      e.trampAt = this.time;
      const spear = e.sq.def.role === 'spear';
      this.damage(e, sq.def.trample * this.dmgMul(sq), 'szarza', sq);
      if (spear) {
        this.damage(m, 38 * this.dmgMul(e.sq), 'wlocznia', e.sq);
        m.vx *= 0.25;
        m.vz *= 0.25;
      } else {
        m.vx *= 0.9;
        m.vz *= 0.9;
        if (!e.dead && e.sq.def.mass < 3) {
          e.stagger = 0.55;
          e.vx = m.vx * 0.55 + (this.rng() - 0.5) * 4;
          e.vz = m.vz * 0.55 + (this.rng() - 0.5) * 4;
        }
      }
      this.events.push({ k: 'hit', x: e.x, z: e.z, big: true });
    });
  }

  // ---------- obrażenia ----------

  dmgMul(sq: Squad): number {
    let k = 1 + 0.08 * (sq.level - 1);
    if (this.time < sq.buffUntil) k *= sq.buffDmg;
    if (this.time < sq.debuffUntil) k *= sq.weak;
    if (sq.team !== 2) {
      const r = this.teams[sq.team].research;
      if (sq.def.role !== 'siege' && sq.def.role !== 'beast') {
        if (sq.def.role === 'ranged') { if (r.has('strzaly')) k *= 1.25; } else if (r.has('ostrza')) k *= 1.2;
      }
    }
    return k;
  }

  private strike(sq: Squad, m: Soldier) {
    const d = sq.def, mul = this.dmgMul(sq);
    if (d.proj) {
      const t = m.tgt, s = m.tst;
      if (!t && !s) return;
      let x1: number, z1: number, y1 = 1.2;
      if (t) {
        const fl = Math.hypot(t.x - m.x, t.z - m.z) / this.shotSpeed(d.proj);
        x1 = t.x + t.vx * fl * 0.8;
        z1 = t.z + t.vz * fl * 0.8;
      } else {
        const p = this.nearestPoint(s!, m.x, m.z);
        x1 = p.x + (this.rng() - 0.5) * 2;
        z1 = p.z + (this.rng() - 0.5) * 2;
        y1 = 2.5;
      }
      this.shoot(d.proj, m.x, m.z, d.proj === 'stone' ? 3.6 : 1.8, x1, z1, y1, sq.team, d.dmg * mul, d.dtype, d.splash, sq, t, s, d.vsStruct, d.vsWall);
      return;
    }
    if (m.tst) {
      if (this.distTo(m.tst, m.x, m.z) > d.range + 3) return;
      const p = this.nearestPoint(m.tst, m.x, m.z);
      this.events.push({ k: 'hit', x: (p.x + m.x) / 2, z: (p.z + m.z) / 2, big: d.vsWall >= 1 });
      this.damageStruct(m.tst, d.dmg * mul, d.vsStruct, d.vsWall, sq);
      return;
    }
    const t = m.tgt;
    if (!t || t.dead || Math.hypot(t.x - m.x, t.z - m.z) > d.range + t.sq.def.rad + d.rad + 1.2) return;
    this.events.push({ k: 'hit', x: t.x, z: t.z, big: d.splash > 0 });
    this.damage(t, d.dmg * mul, d.dtype, sq);
    if (d.splash > 0) {
      const fx = t.x, fz = t.z;
      this.near(fx, fz, d.splash, (e) => {
        if (e === t || e.sq.team === sq.team || e.dead) return;
        this.damage(e, d.dmg * mul * 0.45, d.dtype, sq);
        if (d.mass > 20 && e.sq.def.mass < 4 && !e.dead) this.knock(e, m.x, m.z, 7);
      });
      if (d.mass > 20 && !t.dead && t.sq.def.mass < 4) this.knock(t, m.x, m.z, 9);
    }
  }

  private knock(e: Soldier, x: number, z: number, v: number) {
    const d = Math.hypot(e.x - x, e.z - z) || 1;
    e.vx = ((e.x - x) / d) * v;
    e.vz = ((e.z - z) / d) * v;
    e.stagger = 0.6;
  }

  private shotSpeed(k: Projectile['kind']) { return k === 'stone' ? 26 : k === 'magic' ? 34 : 44; }
  private shoot(kind: Projectile['kind'], x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, team: Team, dmg: number, dtype: DmgType, splash: number,
    src: Squad | null, tgt: Soldier | null, tst: Structure | null, vsStruct: number, vsWall: number) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    this.shots.push({ id: this.nid++, kind, x0, z0, y0, x1, z1, y1, t: 0, total: Math.max(0.12, d / this.shotSpeed(kind)), team, dmg, dtype, splash, src, tgt, tst, vsStruct, vsWall });
    this.events.push({ k: 'shot', kind, x: x0, z: z0 });
  }

  private stepShots(dt: number) {
    let dead = false;
    for (const s of this.shots) {
      s.t += dt;
      if (s.t < s.total) continue;
      dead = true;
      this.events.push({ k: 'impact', x: s.x1, z: s.z1, kind: s.kind, y: s.y1 });
      if (s.splash > 0) {
        this.near(s.x1, s.z1, s.splash, (e, d) => {
          if (e.sq.team === s.team) return;
          this.damage(e, s.dmg * (1 - (d / s.splash) * 0.5), s.dtype, s.src);
          if (s.kind === 'stone' && !e.dead && e.sq.def.mass < 4) this.knock(e, s.x1, s.z1, 8);
        });
        if (s.tst && !s.tst.dead) this.damageStruct(s.tst, s.dmg, s.vsStruct, s.vsWall, s.src);
        continue;
      }
      if (s.tst) { if (!s.tst.dead) this.damageStruct(s.tst, s.dmg, s.vsStruct, s.vsWall, s.src); continue; }
      if (s.tgt && !s.tgt.dead && Math.hypot(s.tgt.x - s.x1, s.tgt.z - s.z1) < 2.4) { this.damage(s.tgt, s.dmg, s.dtype, s.src); continue; }
      let hit: Soldier | null = null, bd = 1.4;
      this.near(s.x1, s.z1, 1.4, (e, d) => { if (e.sq.team !== s.team && d < bd) { bd = d; hit = e; } });
      if (hit) this.damage(hit, s.dmg, s.dtype, s.src);
    }
    if (dead) this.shots = this.shots.filter((s) => s.t < s.total);
  }

  damage(m: Soldier, amount: number, type: DmgType, src: Squad | null) {
    if (m.dead) return;
    const sq = m.sq;
    let d = amount * TYPE_MULT[type][sq.def.armor];
    if (sq.tight) d *= type === 'szarza' ? 0.6 : 0.78;
    if (this.time < sq.buffUntil) d *= sq.buffArm;
    if (sq.team !== 2 && this.teams[sq.team].research.has('pancerze') && sq.ttl === Infinity) d *= 0.82;
    m.hp -= d;
    sq.lastHit = sq.lastFight = this.time;
    if (src) {
      src.lastFight = this.time;
      if (!sq.attacker || this.time - sq.lastHit > 1 || this.rng() < 0.1) sq.attacker = src;
    }
    if (m.hp <= 0) this.kill(m, src);
  }

  private kill(m: Soldier, src: Squad | null) {
    m.dead = true;
    const sq = m.sq;
    const i = sq.men.indexOf(m);
    if (i >= 0) sq.men.splice(i, 1);
    this.events.push({ k: 'die', unit: sq.def.key, x: m.x, z: m.z, face: m.face, id: m.id });
    const value = sq.def.cost / sq.def.n;
    if (sq.team !== 2 && sq.ttl === Infinity) this.teams[sq.team].stats.losses++;
    if (src) {
      if (!src.dead) this.gainXp(src, value);
      if (src.team !== 2) this.credit(src.team, value);
    }
    if (!sq.men.length) {
      sq.dead = true;
      if (sq.def.role === 'hero' && sq.team !== 2) {
        const t = this.teams[sq.team];
        t.heroDead[sq.def.key] = (t.heroDead[sq.def.key] ?? 0) + 1;
        this.events.push({ k: 'hero', team: sq.team, key: sq.def.key, alive: false });
      }
    }
  }

  private credit(team: 0 | 1, value: number) {
    const t = this.teams[team];
    t.stats.kills++;
    if (t.powers.has('danina')) this.earn(team, value * 0.16);
    t.favorXp += value;
    while (t.favorXp >= t.favorNeed) {
      t.favorXp -= t.favorNeed;
      t.favorNeed = Math.round(t.favorNeed * 1.12);
      t.favor++;
      this.events.push({ k: 'favor', team });
    }
  }
  private earn(team: 0 | 1, v: number) { this.teams[team].silver += v; this.teams[team].stats.earned += v; }

  private gainXp(sq: Squad, v: number) {
    sq.xp += v;
    while (sq.level < 5 && sq.xp >= LEVELS[sq.level] * Math.max(250, sq.def.cost)) {
      const before = this.maxHp(sq);
      sq.level++;
      const add = this.maxHp(sq) - before;
      for (const m of sq.men) m.hp += add;
      this.events.push({ k: 'level', sq });
    }
  }

  damageStruct(st: Structure, dmg: number, vs: number, vw: number, src: Squad | null) {
    if (st.dead) return;
    st.hp -= dmg * (st.def.fn === 'wall' ? vw : vs) * (st.built < 1 ? 1.5 : 1);
    if (src) src.lastFight = this.time;
    if (st.team !== 2 && this.time - st.lastHit > 8 && this.time - this.alarmAt[st.team] > 14) {
      this.alarmAt[st.team] = this.time;
      this.events.push({ k: 'alarm', team: st.team, x: st.x, z: st.z, what: st.def.name });
    }
    st.lastHit = this.time;
    if (st.hp <= 0) this.killStruct(st, src);
  }

  private killStruct(st: Structure, src: Squad | null) {
    st.dead = true;
    st.hp = 0;
    st.queue = [];
    this.vacate(st);
    this.nav.rebuild(this.gateOpen);
    this.navDirty = false;
    if (st.site && st.plot >= 0) st.site.slots[st.plot] = null;
    this.events.push({ k: 'destroyed', st });
    if (src && src.team !== 2) {
      if (st.def.fn === 'lair') this.earn(src.team, LAIR_BOUNTY);
      this.credit(src.team, st.def.fn === 'wall' || st.def.fn === 'gate' ? 120 : st.def.fn === 'lair' ? 120 : st.def.cost * 0.6);
      this.gainXp(src, 90);
    }
    if (!st.seg) {
      this.byId.delete(st.id);
      this.structs = this.structs.filter((s) => s !== st);
    }
    if (st.def.fn === 'keep' && st.team !== 2) {
      this.winner = st.team === 0 ? 1 : 0;
      this.events.push({ k: 'end', winner: this.winner });
    }
  }

  // ---------- budynki w czasie ----------

  private stepStructs(dt: number) {
    for (const st of this.structs) {
      if (st.dead) continue;
      if (st.built < 1) {
        const time = st.seg ? 25 : st.def.time;
        const inc = dt / time;
        st.built = Math.min(1, st.built + inc);
        st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.85 * inc);
        if (st.built >= 1 && st.team !== 2) {
          this.teams[st.team].stats.built++;
          this.events.push({ k: 'built', st });
        }
        continue;
      }
      if (this.time - st.lastHit > 14 && st.hp < st.maxHp) st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.006 * dt);
      if (st.team === 2) continue;
      if (st.def.fn === 'gate') {
        let nearOwn = false;
        if (((this.time * 20 + st.id) | 0) % 10 === 0) {
          this.near(st.x, st.z, 9, (m) => { if (m.sq.team === st.team) nearOwn = true; });
          st.open = nearOwn ? 1 : 0;
        }
      }
      if (st.queue.length) {
        const q = st.queue[0];
        q.t += dt;
        if (q.t >= q.total) {
          st.queue.shift();
          if (q.kind === 'research') {
            this.teams[st.team].research.add(q.key);
            this.events.push({ k: 'research', team: st.team, key: q.key });
          } else this.deliver(st, q.key);
        }
      }
      const sh = st.def.shoot;
      if (sh) {
        st.cd -= dt;
        if (st.cd <= 0) {
          st.cd = sh.cd;
          let best: Soldier | null = null, bs = Infinity;
          const pool: Soldier[] = [];
          this.near(st.x, st.z, sh.range + st.r, (m, d) => {
            if (m.sq.team === st.team || (m.sq.team === 2 && this.time - m.sq.lastFight > 3)) return;
            pool.push(m);
            if (d < bs) { bs = d; best = m; }
          });
          if (best) {
            const n = sh.n + (st.level > 1 ? 1 : 0);
            const mul = this.teams[st.team].research.has('strzaly') ? 1.25 : 1;
            for (let i = 0; i < n; i++) {
              const m = i === 0 ? (best as Soldier) : pool[Math.floor(this.rng() * pool.length)];
              const kind = this.teams[st.team].faction === 0 ? 'arrow' : 'bolt';
              this.shoot(kind, st.x, st.z, st.def.fn === 'keep' ? 11 : 9, m.x, m.z, 1.2, st.team, sh.dmg * mul, 'strzala', 0, null, m, null, 0, 0);
            }
          }
        }
      }
    }
  }

  private deliver(st: Structure, key: string) {
    const team = st.team as 0 | 1;
    const c = st.site ?? st;
    let ex: number, ez: number;
    if (st.def.fn === 'keep') { ex = st.x + Math.cos(st.ang) * 11; ez = st.z + Math.sin(st.ang) * 11; }
    else { const d = Math.hypot(c.x - st.x, c.z - st.z) || 1; ex = st.x + ((c.x - st.x) / d) * 7; ez = st.z + ((c.z - st.z) / d) * 7; }
    const sq = this.spawnSquad(key, team, ex, ez);
    this.teams[team].stats.trained++;
    this.events.push({ k: 'trained', sq });
    if (sq.def.role === 'hero') this.events.push({ k: 'hero', team, key, alive: true });
    if (st.rally) this.order(sq, { t: 'amove', x: st.rally.x + (this.rng() - 0.5) * 8, z: st.rally.z + (this.rng() - 0.5) * 8 });
  }

  income(team: 0 | 1): number {
    const t = this.teams[team];
    let v = 0;
    for (const s of this.structs) {
      if (s.team !== team || s.dead || s.built < 1 || !s.def.income) continue;
      let k = s.def.income * (s.level > 1 ? 1.5 : 1);
      if (s.def.fn === 'farm' && t.powers.has('plony')) k *= 1.3;
      v += k;
    }
    return v * t.incomeMul;
  }

  private slowTick(dt: number) {
    for (const t of [0, 1] as const) {
      this.earn(t, this.income(t) * dt);
      const cds = this.teams[t].powerCd;
      for (const k in cds) cds[k] = Math.max(0, cds[k] - dt);
    }
    // przejmowanie miejsc
    for (const s of this.sites) {
      if (s.kind === 'fortress') continue;
      const cnt = [0, 0];
      this.near(s.x, s.z, s.kind === 'camp' ? 13 : 9, (m) => { if (m.sq.team !== 2 && m.sq.ttl === Infinity) cnt[m.sq.team]++; });
      s.contested = cnt[0] > 0 && cnt[1] > 0;
      if (s.contested) continue;
      const who: Team = cnt[0] ? 0 : cnt[1] ? 1 : 2;
      if (who === 2 || who === s.owner) {
        if (who === s.owner && s.owner !== 2) { s.cap = Math.min(1, s.cap + dt / 6); s.capTeam = s.owner; }
        else if (s.owner === 2) s.cap = Math.max(0, s.cap - dt / 20);
        continue;
      }
      if (s.slots.some((x) => x && x.team !== who)) continue; // najpierw zburz budynki
      if (s.capTeam !== who) {
        s.cap -= dt / 5;
        if (s.cap <= 0) { s.cap = 0; s.capTeam = who; if (s.owner !== 2) { s.owner = 2; this.events.push({ k: 'captured', site: s, team: 2 }); } }
      } else {
        s.cap = Math.min(1, s.cap + dt / (s.kind === 'camp' ? 9 : 6));
        if (s.cap >= 1) { s.owner = who; this.events.push({ k: 'captured', site: s, team: who }); }
      }
    }
    // leczenie i uzupełnianie w swoich twierdzach
    for (const sq of this.squads) {
      for (let i = 0; i < sq.abil.length; i++) sq.abil[i] = Math.max(0, sq.abil[i] - dt);
      if (sq.ttl !== Infinity) {
        sq.ttl -= dt;
        if (sq.ttl <= 0) for (const m of [...sq.men]) this.kill(m, null);
        continue;
      }
      if (sq.team === 2) continue;
      const calm = this.time - sq.lastFight > 8;
      if (sq.def.role === 'hero') for (const m of sq.men) m.hp = Math.min(this.maxHp(sq), m.hp + sq.def.hp * (calm ? 0.012 : 0.002) * dt);
      if (!calm) continue;
      const home = this.sites.some((s) => s.owner === sq.team && Math.hypot(s.x - sq.cx, s.z - sq.cz) < (s.kind === 'fortress' ? FORT_R + 4 : s.r + 5));
      if (home) this.mend(sq, 0.05 * dt, this.time - sq.healAt > 2.4);
    }
  }

  private mend(sq: Squad, frac: number, revive: boolean) {
    const mh = this.maxHp(sq);
    for (const m of sq.men) m.hp = Math.min(mh, m.hp + mh * frac);
    if (revive && sq.men.length < sq.def.n) {
      sq.healAt = this.time;
      const used = new Set(sq.men.map((m) => m.slot));
      for (let i = 0; i < sq.def.n; i++) if (!used.has(i)) { this.addMan(sq, i); break; }
    }
  }

  private stepZones(dt: number) {
    for (const z of this.zones) {
      z.ttl -= dt;
      if (((this.time * 20 + z.id) | 0) % 10 !== 0) continue;
      this.near(z.x, z.z, z.r, (m) => {
        if (m.sq.team === z.team) return;
        if (z.slow < 1) { m.sq.slow = z.slow; m.sq.weak = z.weak; m.sq.debuffUntil = this.time + 0.8; }
        if (z.dps > 0) this.damage(m, z.dps * 0.5, 'magia', null);
      });
      if (z.dps > 0 && z.kind === 'ogien') {
        for (const st of [...this.structs]) if (st.team !== z.team && !st.dead && this.distTo(st, z.x, z.z) < z.r * 0.6) this.damageStruct(st, z.dps * 0.5, 1.4, 0.8, null);
      }
    }
    if (this.zones.some((z) => z.ttl <= 0)) this.zones = this.zones.filter((z) => z.ttl > 0);
    for (const b of this.birds) {
      b.ttl -= dt;
      b.x += b.dx * dt;
      b.z += b.dz * dt;
      b.drop -= dt;
      const p = 1 - b.ttl / b.total;
      if (b.drop <= 0 && p > 0.22 && p < 0.78) {
        b.drop = 0.28;
        this.zones.push({ id: this.nid++, kind: 'ogien', x: b.x, z: b.z, r: 7, ttl: 6, total: 6, team: b.team, dps: 34, slow: 1, weak: 1 });
        this.blast(b.x, b.z, 7, 75, b.team, 180);
        this.events.push({ k: 'fx', kind: 'ogien', x: b.x, z: b.z, r: 7 });
      }
    }
    if (this.birds.some((b) => b.ttl <= 0)) this.birds = this.birds.filter((b) => b.ttl > 0);
  }

  // ---------- moce i umiejętności ----------

  private blast(x: number, z: number, r: number, dmg: number, team: Team, structDmg = 0, src: Squad | null = null, knock = 0) {
    this.near(x, z, r, (m, d) => {
      if (m.sq.team === team) return;
      this.damage(m, dmg * (1 - (d / r) * 0.4), 'magia', src);
      if (knock && !m.dead && m.sq.def.mass < 7) this.knock(m, x, z, knock);
    });
    if (structDmg) for (const st of [...this.structs]) if (st.team !== team && !st.dead && this.distTo(st, x, z) < r) this.damageStruct(st, structDmg, 1, 0.7, src);
  }

  private healArea(x: number, z: number, r: number, frac: number, revive: number, team: Team) {
    for (const sq of this.squads) {
      if (sq.team !== team || sq.dead || Math.hypot(sq.cx - x, sq.cz - z) > r + 2) continue;
      this.mend(sq, frac, false);
      if (sq.ttl === Infinity) for (let i = 0; i < revive; i++) this.mend(sq, 0, true);
    }
  }

  buyPower(team: 0 | 1, key: string): string | null {
    const t = this.teams[team], p = POWER[key];
    if (t.powers.has(key)) return 'Już wykupione';
    if (p.faction !== t.faction) return 'Niedostępne';
    if (t.favor < p.cost) return 'Za mało łaski';
    t.favor -= p.cost;
    t.powers.add(key);
    t.powerCd[key] = 0;
    return null;
  }

  castPower(team: 0 | 1, key: string, x: number, z: number): string | null {
    const t = this.teams[team], p = POWER[key];
    if (!t.powers.has(key) || !p.cd) return 'Niedostępne';
    if ((t.powerCd[key] ?? 0) > 0) return 'Moc jeszcze się odnawia';
    t.powerCd[key] = p.cd;
    switch (key) {
      case 'rosa':
        this.healArea(x, z, p.radius, 0.6, 5, team);
        this.events.push({ k: 'fx', kind: 'rosa', x, z, r: p.radius });
        break;
      case 'grom':
        for (let i = 0; i < 7; i++) {
          const a = (i / 6) * Math.PI * 2, q = i === 6 ? 0 : p.radius * 0.62;
          this.blast(x + Math.cos(a) * q, z + Math.sin(a) * q, 4.8, 95, team, 170, null, 6);
          this.events.push({ k: 'bolt', x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, r: 5 });
        }
        break;
      case 'zarptak': {
        const h = this.sites[team];
        let dx = x - h.x, dz = z - h.z;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d;
        dz /= d;
        const v = 24, total = 5;
        this.birds.push({ x: x - (dx * v * total) / 2, z: z - (dz * v * total) / 2, dx: dx * v, dz: dz * v, ttl: total, total, drop: 0, team });
        this.events.push({ k: 'fx', kind: 'ptak', x, z, r: 10 });
        break;
      }
      case 'mgla':
        this.zones.push({ id: this.nid++, kind: 'mgla', x, z, r: p.radius, ttl: 15, total: 15, team, dps: 0, slow: 0.65, weak: 0.65 });
        this.events.push({ k: 'fx', kind: 'mgla', x, z, r: p.radius });
        break;
      case 'kruki':
        this.zones.push({ id: this.nid++, kind: 'kruki', x, z, r: p.radius, ttl: 9, total: 9, team, dps: 23, slow: 0.8, weak: 0.9 });
        this.events.push({ k: 'fx', kind: 'kruki', x, z, r: p.radius });
        break;
      case 'zmij': {
        const q = this.nav.nearestFree(team, x, z);
        this.blast(q.x, q.z, 7, 80, team, 150, null, 10);
        this.spawnSquad('zmij', team, q.x, q.z, 45);
        this.events.push({ k: 'fx', kind: 'zmij', x: q.x, z: q.z, r: 8 });
        break;
      }
    }
    return null;
  }

  cast(sq: Squad, i: number, x: number, z: number): string | null {
    const ab = sq.def.abilities[i];
    if (!ab || sq.dead) return 'Niedostępne';
    if (sq.abil[i] > 0) return 'Umiejętność jeszcze się odnawia';
    if (ab.target === 'self') { x = sq.cx; z = sq.cz; }
    else if (Math.hypot(x - sq.cx, z - sq.cz) > ab.range) return 'Za daleko';
    if (ab.key === 'skok' && (!this.nav.free(sq.team, x, z) || !this.sameRegion(sq, x, z))) return 'Nie można tam skoczyć';
    sq.abil[i] = ab.cd;
    const k = this.dmgMul(sq), hero = sq.men[0];
    hero.atk = 0;
    switch (ab.key) {
      case 'rog':
        for (const s of this.squads) if (s.team === sq.team && Math.hypot(s.cx - x, s.cz - z) < ab.radius) { s.buffDmg = 1.4; s.buffArm = 0.75; s.buffUntil = this.time + 12; }
        this.events.push({ k: 'fx', kind: 'rog', x, z, r: ab.radius });
        break;
      case 'mlynek':
        this.blast(x, z, ab.radius, 135 * k, sq.team, 90, sq, 11);
        this.events.push({ k: 'fx', kind: 'mlynek', x, z, r: ab.radius });
        break;
      case 'woda':
        this.healArea(x, z, ab.radius, 0.5, 3, sq.team);
        this.events.push({ k: 'fx', kind: 'rosa', x, z, r: ab.radius });
        break;
      case 'piorun':
        this.blast(x, z, ab.radius, 150 * k, sq.team, 130, sq, 7);
        this.events.push({ k: 'bolt', x, z, r: ab.radius });
        break;
      case 'skok':
        hero.x = hero.px = x;
        hero.z = hero.pz = z;
        sq.ax = sq.cx = x;
        sq.az = sq.cz = z;
        this.order(sq, { t: 'idle' });
        this.blast(x, z, ab.radius, 120 * k, sq.team, 60, sq, 9);
        this.events.push({ k: 'fx', kind: 'skok', x, z, r: ab.radius });
        break;
      case 'krzyk':
        for (const s of this.squads) if (s.team !== sq.team && Math.hypot(s.cx - x, s.cz - z) < ab.radius) { s.slow = 0.6; s.weak = 0.6; s.debuffUntil = this.time + 10; }
        this.events.push({ k: 'fx', kind: 'krzyk', x, z, r: ab.radius });
        break;
      case 'wskrzes': {
        const a = sq.face;
        this.spawnSquad('upiory', sq.team, x + Math.cos(a) * 6, z + Math.sin(a) * 6, 45);
        this.events.push({ k: 'fx', kind: 'wskrzes', x: x + Math.cos(a) * 6, z: z + Math.sin(a) * 6, r: ab.radius });
        break;
      }
      case 'zaraza':
        this.zones.push({ id: this.nid++, kind: 'zaraza', x, z, r: ab.radius, ttl: 9, total: 9, team: sq.team, dps: 21 * k, slow: 0.85, weak: 1 });
        this.events.push({ k: 'fx', kind: 'zaraza', x, z, r: ab.radius });
        break;
    }
    return null;
  }

  /** skok nie może przenieść przez całą bramę: wymagamy krótkiej drogi pieszo */
  private sameRegion(sq: Squad, x: number, z: number) {
    const r = this.nav.path(sq.team, sq.cx, sq.cz, x, z);
    return r.reached;
  }
}

export { N };
