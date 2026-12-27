import { expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import { World } from '../src/sim/world';

it('komputer kontra komputer dogrywa bitwę do końca', { timeout: 90000 }, () => {
  const w = new World([0, 1], 106);
  const ais = [new AI(w, 0, 'normalny'), new AI(w, 1, 'normalny')];
  while (w.winner === null && w.time < 30 * 60) {
    for (const a of ais) a.update();
    w.step();
    w.events.length = 0;
    for (const s of w.squads) if (!Number.isFinite(s.cx + s.cz)) throw new Error('Nieprawidłowa pozycja: ' + s.def.key);
  }
  expect(w.winner).not.toBeNull();
  expect(w.time).toBeGreaterThan(5 * 60);
});
