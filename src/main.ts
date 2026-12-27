import '@fontsource/cinzel-decorative/latin-700.css';
import '@fontsource/cinzel-decorative/latin-ext-700.css';
import '@fontsource/cinzel/latin-400.css';
import '@fontsource/cinzel/latin-ext-400.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-ext-600.css';
import '@fontsource/eb-garamond/latin-500.css';
import '@fontsource/eb-garamond/latin-ext-500.css';
import '@fontsource/eb-garamond/latin-500-italic.css';
import '@fontsource/eb-garamond/latin-ext-500-italic.css';
import './style.css';
import { AI } from './sim/ai';
import { Difficulty, DIFFICULTY, FactionId } from './sim/data';
import { DT, World } from './sim/world';
import { Quality, View } from './render/view';
import { sound } from './audio/audio';
import { Game } from './ui/game';
import { controlsHtml } from './ui/hud';
import { emblem, installArt } from './ui/art';
import { figure, icon, Theme } from './ui/icons';

const app = document.getElementById('app')!;
const coarse = matchMedia('(pointer: coarse)').matches;
if (coarse) document.documentElement.dataset.touch = '1';
const store = (k: string, d: string) => { try { return localStorage.getItem('zg-' + k) ?? d; } catch { return d; } };
const save = (k: string, v: string) => { try { localStorage.setItem('zg-' + k, v); } catch { /* tryb prywatny */ } };

const cfg = {
  faction: Number(store('faction', '0')) as FactionId,
  difficulty: store('diff', 'normalny') as Difficulty,
  quality: store('quality', coarse ? 'niska' : 'wysoka') as Quality,
};
let game: Game | null = null;
let demo: { stop: () => void } | null = null;

function theme(t: Theme) {
  document.documentElement.dataset.side = String(t);
}

/** w tle menu toczy się prawdziwa bitwa komputer kontra komputer */
function startDemo(canvas: HTMLCanvasElement) {
  const w = new World([0, 1], (Math.random() * 1e6) | 0);
  const ais = [new AI(w, 0, 'normalny'), new AI(w, 1, 'normalny')];
  const v = new View(canvas, w, 0, coarse ? 'niska' : 'srednia');
  v.fog.enabled = false;
  let raf = 0, last = performance.now(), acc = 0, a = 0.5;
  const skip = coarse ? 0 : 1800;
  for (let i = 0; i < skip; i++) { ais.forEach((x) => x.update()); w.step(); }
  w.events.length = 0;
  v.zoom(0.44);
  const fr = (now: number) => {
    raf = requestAnimationFrame(fr);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= DT) { acc -= DT; ais.forEach((x) => x.update()); w.step(); }
    for (const e of w.events) { v.fx.event(e); if (e.k === 'die') v.soldiers.corpse(e.unit, e.x, e.z, e.face); }
    w.events.length = 0;
    a += dt * 0.035;
    const s = w.sites[Math.sin(a * 0.5) > 0 ? 0 : 1];
    v.glide(s.x * 0.84 + Math.cos(a) * 6, s.z * 0.84 + Math.sin(a) * 6);
    v.rotate(dt * 0.035);
    v.render(acc / DT, dt, dt);
  };
  raf = requestAnimationFrame(fr);
  const rs = () => v.resize();
  addEventListener('resize', rs);
  return { stop() { cancelAnimationFrame(raf); removeEventListener('resize', rs); v.dispose(); } };
}

function menu() {
  game?.dispose();
  game = null;
  theme(cfg.faction as Theme);
  sound.mood = 'menu';
  const F = [
    { n: 'Gród', e: 'Gdzie dzień jeszcze nie zgasł', d: 'Pancerna drużyna, konnica i machiny. Mniej żołnierzy, za to każdy wart kilku.', i: ['druz', 'konni', 'mirawa', 'racibor'] },
    { n: 'Nawia', e: 'Gdzie noc już się zaczęła', d: 'Upiory, wołkołaki i biesy z zaświatów. Liczna, szybka i nieustępliwa.', i: ['upiory', 'wilki', 'czernawa', 'morzyslaw'] },
  ];
  app.innerHTML = `<div class="menu"><canvas class="bg" aria-hidden="true"></canvas><div class="shade"></div>
    <main>
      <img class="emblem" alt="" src="${emblem()}">
      <h1><span>Zmierzch</span> <span>Grodów</span></h1>
      <p class="lead">Wznieś twierdzę, zbierz drużynę i zburz siedzibę wroga.</p>
      <div class="opts">
        <fieldset><legend>Poziom trudności</legend>${(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => `<label><input type="radio" name="diff" value="${k}" ${cfg.difficulty === k ? 'checked' : ''}><span>${DIFFICULTY[k].name}</span></label>`).join('')}<p class="dd"></p></fieldset>
        <fieldset><legend>Grafika</legend>${([['niska', 'Niska'], ['srednia', 'Średnia'], ['wysoka', 'Wysoka']] as const).map(([k, n]) => `<label><input type="radio" name="quality" value="${k}" ${cfg.quality === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
      </div>
      <button class="go">Rozpocznij bitwę</button>
      ${controlsHtml()}
    </main>
    <div class="banners" role="radiogroup" aria-label="Wybierz stronę">${F.map((f, i) => `<button role="radio" class="banner b${i}" data-f="${i}" aria-checked="${cfg.faction === i}"><img class="em" alt="" src="${figure(f.i[3], i as Theme)}"><h2>${f.n}</h2><em>${f.e}</em><p>${f.d}</p><span class="mini3">${f.i.slice(0, 3).map((k) => `<img alt="" src="${icon(k, i as Theme)}">`).join('')}</span></button>`).join('')}</div></div>`;
  const dd = app.querySelector<HTMLElement>('.dd')!;
  dd.textContent = DIFFICULTY[cfg.difficulty].desc;
  app.querySelectorAll<HTMLElement>('.banner').forEach((b) => {
    b.onclick = () => {
      cfg.faction = Number(b.dataset.f) as FactionId;
      save('faction', String(cfg.faction));
      theme(cfg.faction as Theme);
      app.querySelectorAll('.banner').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      sound.start();
      sound.nav = cfg.faction === 1;
      sound.play('select');
    };
  });
  app.querySelectorAll<HTMLInputElement>('input[type=radio]').forEach((r) => {
    r.onchange = () => {
      if (r.name === 'diff') { cfg.difficulty = r.value as Difficulty; save('diff', r.value); dd.textContent = DIFFICULTY[cfg.difficulty].desc; } else { cfg.quality = r.value as Quality; save('quality', r.value); }
      sound.start();
      sound.play('click');
    };
  });
  app.querySelector<HTMLElement>('.go')!.onclick = () => { sound.start(); start(); };
  try { demo = startDemo(app.querySelector<HTMLCanvasElement>('.bg')!); } catch (e) { console.warn('Tło menu niedostępne', e); }
}

function start() {
  demo?.stop();
  demo = null;
  game?.dispose();
  game = null;
  theme(cfg.faction as Theme);
  app.innerHTML = '<div class="game"><div class="stage"><canvas class="gl"></canvas><canvas class="over"></canvas></div><div class="hud"></div></div><div class="load"><span>Wznoszenie twierdzy…</span></div>';
  // najpierw pokaż ekran ładowania, potem buduj świat
  requestAnimationFrame(() => setTimeout(() => {
    try {
      game = new Game(app.querySelector<HTMLElement>('.game')!, { ...cfg, onExit: (again) => (again ? start() : menu()) });
      (window as unknown as { __game: Game }).__game = game;
      app.querySelector('.load')!.remove();
    } catch (e) {
      console.error(e);
      app.querySelector('.load span')!.textContent = 'Nie udało się uruchomić grafiki 3D. Włącz akcelerację sprzętową w ustawieniach przeglądarki i odśwież stronę.';
    }
  }, 30));
}

addEventListener('pointerdown', () => sound.start(), { once: true });
installArt();
menu();
