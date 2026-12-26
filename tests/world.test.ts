import { describe, expect, it } from 'vitest';
import { POWERS, START_SILVER } from '../src/sim/data';
import { World } from '../src/sim/world';

const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) { w.step(); w.events.length = 0; } };
const make = () => new World([0, 1], 3, { creeps: false });

describe('gospodarka i budowa', () => {
  it('zagroda kosztuje, powstaje i podnosi dochód oraz limit armii', () => {
    const w = make(), inc = w.income(0), cap = w.capMax(0);
    expect(w.build(0, w.sites[0], 0, 'farm')).toBeNull();
    expect(w.teams[0].silver).toBe(START_SILVER - 250);
    expect(w.build(0, w.sites[0], 0, 'farm')).toBe('Miejsce jest zajęte');
    run(w, 13);
    expect(w.income(0)).toBeGreaterThan(inc);
    expect(w.capMax(0)).toBe(cap + 1);
  });
  it('koszary szkolą oddział, a anulowanie zwraca srebro', () => {
    const w = make();
    w.build(0, w.sites[0], 1, 'inf');
    run(w, 16);
    const st = w.sites[0].slots[1]!;
    expect(w.train(st, 'druz')).toBeNull();
    const before = w.teams[0].silver;
    w.train(st, 'wlocz');
    w.cancelQueue(st, 1);
    expect(w.teams[0].silver).toBe(before);
    run(w, 18);
    expect(w.squads.filter((s) => s.team === 0 && s.def.key === 'druz')).toHaveLength(1);
  });
  it('nie pozwala budować bez srebra ani na cudzej ziemi', () => {
    const w = make();
    expect(w.build(0, w.sites[1], 0, 'farm')).toBe('Najpierw przejmij to miejsce');
    w.teams[0].silver = 10;
    expect(w.build(0, w.sites[0], 0, 'farm')).toBe('Za mało srebra');
  });
});

describe('walka', () => {
  const duel = (a: string, b: string, n = 1) => {
    const w = make();
    for (let i = 0; i < n; i++) { w.spawnSquad(a, 0, -8, 34 + i * 8); w.spawnSquad(b, 1, 8, 34 + i * 8); }
    for (const s of w.squads) w.order(s, { t: 'amove', x: s.team ? -8 : 8, z: s.hz });
    run(w, 70);
    const hp = (t: number) => w.squads.filter((s) => s.team === t).reduce((q, s) => q + w.squadHp(s) * s.def.cost, 0);
    return hp(0) - hp(1);
  };
  it('włócznicy pokonują jazdę', () => { expect(duel('wlocz', 'wilki')).toBeGreaterThan(0); });
  it('drużynnicy pokonują drzewcowych', () => { expect(duel('druz', 'kosci')).toBeGreaterThan(0); });
  it('jazda dopada strzelców', () => { expect(duel('konni', 'licha')).toBeGreaterThan(0); });
});

describe('oblężenie i przejmowanie', () => {
  it('oddział przechodzi przez własną bramę i przejmuje osadę', () => {
    const w = make(), s = w.sites[2];
    const q = w.spawnSquad('druz', 0, w.sites[0].x + 12, w.sites[0].z - 10);
    w.order(q, { t: 'move', x: s.x, z: s.z });
    run(w, 40);
    expect(s.owner).toBe(0);
  });
  it('natarcie na twierdzę kończy się wyłamaniem bramy, a mury stoją', () => {
    const w = make(), f = w.sites[1];
    const sq = [0, 1, 2, 3, 4].map((i) => w.spawnSquad('druz', 0, 10 + i * 4, -20 + i * 4));
    for (const s of sq) w.order(s, { t: 'amove', x: f.x, z: f.z });
    run(w, 100);
    expect(w.structs.some((s) => s.team === 1 && s.def.fn === 'gate' && s.dead) || w.winner === 0).toBe(true);
    expect(w.structs.filter((s) => s.team === 1 && s.def.fn === 'wall' && s.dead)).toHaveLength(0);
  });
  it('zburzenie głównego budynku kończy bitwę', () => {
    const w = make();
    w.damageStruct(w.keep(1)!, 1e6, 1, 1, null);
    expect(w.winner).toBe(0);
  });
});

describe('moce i umiejętności', () => {
  it('każdą moc da się kupić i rzucić, a potem się odnawia', () => {
    for (const p of POWERS) {
      const w = make();
      w.teams[p.faction].favor = 10;
      expect(w.buyPower(p.faction, p.key)).toBeNull();
      if (!p.cd) continue;
      w.spawnSquad('druz', p.faction ? 0 : 1, 0, 40);
      expect(w.castPower(p.faction, p.key, 0, 40), p.key).toBeNull();
      expect(w.castPower(p.faction, p.key, 0, 40)).toBe('Moc jeszcze się odnawia');
      run(w, 8);
    }
  });
  it('umiejętności wszystkich bohaterów działają', () => {
    for (const [f, k] of [[0, 'racibor'], [0, 'mirawa'], [1, 'czernawa'], [1, 'morzyslaw']] as const) {
      const w = make(), h = w.spawnSquad(k, f, 0, 40), foe = w.spawnSquad('druz', f ? 0 : 1, 6, 44);
      run(w, 0.3);
      h.def.abilities.forEach((a, i) => { expect(w.cast(h, i, 6, 44), a.key).toBeNull(); expect(h.abil[i]).toBe(a.cd); });
      run(w, 10);
      expect(w.squadHp(foe)).toBeLessThan(1);
    }
  });
});

it('oddział schodzi z miejsca, na którym powstaje budynek', () => {
  const w = make(), p = w.sites[0].plots[0];
  const q = w.spawnSquad('druz', 0, p.x, p.z);
  run(w, 1);
  expect(w.build(0, w.sites[0], 0, 'farm')).toBeNull();
  run(w, 4);
  expect(w.nav.free(0, q.ax, q.az)).toBe(true);
  for (const m of q.men) expect(w.nav.free(0, m.x, m.z)).toBe(true);
});

it('oddziały nie utykają na rogach przeszkód', { timeout: 30000 }, () => {
  const w = make();
  let stuck = 0;
  for (let i = 0; i < 24; i++) {
    const a = w.nav.nearestFree(0, -60 + (i * 37) % 120, -60 + (i * 53) % 120), b = w.nav.nearestFree(0, 60 - (i * 29) % 120, 60 - (i * 61) % 120);
    if (!w.nav.path(0, a.x, a.z, b.x, b.z).reached) continue;
    const q = w.spawnSquad('druz', 0, a.x, a.z);
    w.order(q, { t: 'move', x: b.x, z: b.z });
    const there = () => Math.hypot(q.cx - b.x, q.cz - b.z) <= 8;
    for (let t = 0; t < 60 && !there(); t++) run(w, 1);
    if (!there()) stuck++;
    q.dead = true;
  }
  expect(stuck).toBe(0);
});
