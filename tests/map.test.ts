import { describe, expect, it } from 'vitest';
import { STRUCTS, UNITS } from '../src/sim/data';
import { World } from '../src/sim/world';
import { BUILDING_MODELS } from '../src/render/buildingModels';
import { UNIT_MODELS } from '../src/render/unitModels';

describe('mapa', () => {
  const w = new World([0, 1], 1);
  it('jest symetryczna, więc strony mają równe szanse', () => {
    const b = w.map.blocked;
    let diff = 0;
    for (let i = 0; i < b.length; i++) if (b[i] !== b[b.length - 1 - i]) diff++;
    expect(diff).toBeLessThan(b.length * 0.002);
  });
  it('z obu twierdz da się dojść do każdej osady', () => {
    for (const t of [0, 1] as const) for (const s of w.sites) {
      if (s.kind === 'fortress') continue;
      const r = w.nav.path(t, w.sites[t].x + (t ? -10 : 10), w.sites[t].z + (t ? 10 : -10), s.x + 3, s.z + 3);
      expect(r.reached, `${s.name} dla strony ${t}`).toBe(true);
    }
  });
  it('zamknięta twierdza wroga wymaga przebicia się', () => {
    const f = w.sites[1];
    expect(w.nav.path(0, 0, 40, f.x + 12, f.z + 12).reached).toBe(false);
    const r = w.nav.path(0, 0, 40, f.x + 12, f.z + 12, (id) => (w.byId.get(id)?.def.fn === 'gate' ? 20 : Infinity));
    expect(w.byId.get(r.breach)?.def.fn).toBe('gate');
  });
});

describe('dane', () => {
  it('każda jednostka i budynek ma model', () => {
    for (const k in UNITS) expect(UNIT_MODELS[k], k).toBeTypeOf('function');
    for (const k in STRUCTS) expect(BUILDING_MODELS[k], k).toBeTypeOf('function');
  });
  it('każdy budynek szkoli istniejące jednostki swojej frakcji', () => {
    for (const s of Object.values(STRUCTS)) for (const u of s.units) expect(UNITS[u].faction).toBe(s.faction);
  });
});
