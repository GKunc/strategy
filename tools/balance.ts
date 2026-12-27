// Rozgrywa bitwy komputer kontra komputer bez grafiki:
//   npm run balance -- [liczba gier] [v = szczegóły] [numer pierwszej gry]
// Kilka części można puścić równolegle, podając różne numery pierwszej gry.
import { AI } from '../src/sim/ai';
import { World } from '../src/sim/world';

const games = Number(process.argv[2] ?? 6);
const verbose = process.argv[3] === 'v';
const first = Number(process.argv[4] ?? 0);
const wins = [0, 0, 0];
for (let g = first; g < first + games; g++) {
  const swap = g % 2 === 1; // zamiana stron mapy
  const w = new World(swap ? [1, 0] : [0, 1], 100 + g);
  const ais = [new AI(w, 0, 'normalny'), new AI(w, 1, 'normalny')];
  const t0 = performance.now();
  let next = 60, maxMen = 0;
  while (w.winner === null && w.time < 30 * 60) {
    for (const a of ais) a.update();
    w.step();
    w.events.length = 0;
    if (w.time > next) {
      next += 60;
      const men = w.squads.reduce((s, q) => s + q.men.length, 0);
      maxMen = Math.max(maxMen, men);
      if (verbose) {
        const row = [0, 1].map((t) => {
          const sq = w.squads.filter((s) => s.team === t);
          const st = w.structs.filter((s) => s.team === t && !s.dead && !s.seg);
          return `${'GN'[w.factions[t as 0 | 1]]} $${Math.round(w.teams[t].silver)} +${w.income(t as 0 | 1).toFixed(0)} odd${sq.length} bud${st.length} osady${w.sites.filter((s) => s.owner === t).length - 1} zab${w.teams[t].stats.kills} dwór${Math.round(w.keep(t as 0 | 1)?.hp ?? 0)} ${ais[t].debug.phase}${ais[t].debug.wave}`;
        });
        console.log(`${Math.round(w.time / 60)}m`, row.join(' | '));
      }
    }
  }
  const f = w.winner === null ? 2 : w.factions[w.winner];
  wins[f]++;
  console.log(`gra ${g + 1}: wygrywa ${['Gród', 'Nawia', 'nikt'][f]} (strona ${w.winner}) po ${(w.time / 60).toFixed(1)} min, maks. żołnierzy ${maxMen}, liczone ${((performance.now() - t0) / 1000).toFixed(1)} s, ${((performance.now() - t0) / (w.time * 20)).toFixed(2)} ms/krok`);
}
console.log(`Gród ${wins[0]} : ${wins[1]} Nawia, bez rozstrzygnięcia ${wins[2]}`);
