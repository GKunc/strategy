import { BUILDABLE, BUILDABLE_SMALL, POWER, POWERS, RESEARCH, StructFn, UNITS } from '../sim/data';
import { Structure } from '../sim/world';
import { sound } from '../audio/audio';
import { icon, Theme } from './icons';
import type { Game } from './game';

interface Act { id: string; icon: string; label: string; sub?: string; key?: string; tip: string; off?: string | null; cool?: number; on?: boolean; count?: number; run: () => void }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export class Hud {
  readonly miniCanvas: HTMLCanvasElement;
  private th: Theme;
  private q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
  private sig = ''; private acts: Act[] = []; private btns: HTMLButtonElement[] = []; private acc = 1;
  private sigH = ''; private goalsDone = new Set<number>(); private goalsHidden = false;

  constructor(readonly root: HTMLElement, private g: Game) {
    this.th = g.w.teams[g.player].faction as Theme;
    const I = (k: string) => `<img alt="" src="${icon(k, this.th, true)}">`;
    root.innerHTML = `
      <div class="top">
        <span class="stat" data-tip="Srebro i dochód na sekundę">${I('sell')}<b class="silver">0</b><i class="inc"></i></span>
        <span class="stat" data-tip="Wielkość armii. Zagrody podnoszą limit">${I('army')}<b class="cap">0/0</b></span>
        <span class="stat clock"><b class="time">0:00</b></span>
        <button class="ib speed" data-tip="Szybkość gry">1×</button>
        <button class="ib pause" aria-label="Pauza i menu" data-tip="Pauza (P)">${I('menu')}</button>
      </div>
      <div class="corner">
        <div class="mini"><canvas width="400" height="400" aria-label="Mapa"></canvas></div>
        <div class="goals"><h3>Pierwsze kroki</h3><ol></ol><p class="step"></p><button class="x">Ukryj wskazówki</button></div>
      </div>
      <div class="boss" hidden><b></b><div class="bar"><i class="lag"></i><i class="now"></i></div><em></em></div>
      <div class="place" aria-live="polite"><b></b><em></em></div>
      <div class="toasts" role="status"></div>
      <div class="hint"></div>
      <div class="powers"></div>
      <div class="heroes"></div>
      <div class="touchbar">
        <button data-t="box">${I('box')}<span>Ramka</span></button>
        <button data-t="army">${I('army')}<span>Wszyscy</span></button>
        <button data-t="amove">${I('amove')}<span>Natarcie</span></button>
        <button data-t="clear">${I('back')}<span>Odznacz</span></button>
      </div>
      <div class="bottom">
        <div class="sel panel" hidden><div class="who"><img class="port" alt=""><div><h2></h2><div class="hp"><i></i></div><p></p></div></div><div class="queue"></div><div class="acts"></div></div>
      </div>
      <div class="tip" hidden></div>
      <div class="modal" hidden></div>`;
    this.miniCanvas = this.q<HTMLCanvasElement>('.mini canvas');
    this.q('.pause').onclick = () => g.setPaused(true);
    const sp = this.q('.speed');
    sp.onclick = () => { g.speed = g.speed === 1 ? 1.5 : g.speed === 1.5 ? 2 : 1; sp.textContent = `${String(g.speed).replace('.', ',')}×`; sound.play('click'); };
    this.q('.goals .x').onclick = () => { this.goalsHidden = true; this.q('.goals').hidden = true; };
    this.q('.touchbar').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      sound.play('click');
      if (b.dataset.t === 'box') g.setBoxMode(!g.input.boxMode);
      if (b.dataset.t === 'army') g.selectArmy();
      if (b.dataset.t === 'amove') { if (g.sel.size) g.setMode(g.mode ? null : { kind: 'amove' }); else this.toast('Najpierw zaznacz oddziały', 'info'); }
      if (b.dataset.t === 'clear') { g.clear(); g.setMode(null); g.setBoxMode(false); }
    };
    // moce
    const pw = this.q('.powers');
    pw.innerHTML = `<div class="favor" data-tip="Łaska. Zdobywasz ją, pokonując wrogów i burząc budowle"><b>0</b><span>łaska</span><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27"/><circle class="fill" cx="30" cy="30" r="27" pathLength="100"/></svg></div>` +
      POWERS.filter((p) => p.faction === this.th).map((p) => `<button data-k="${p.key}"><img alt="" src="${icon(p.key, this.th)}"><i class="cd"></i><b class="cost">${p.cost}</b><span class="sr">${esc(p.name)}</span></button>`).join('');
    pw.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) g.usePower(b.dataset.k!); };
    root.addEventListener('pointerover', (e) => this.tip(e));
    root.addEventListener('pointerout', () => { this.q('.tip').hidden = true; });
    for (const ev of ['pointerdown', 'wheel', 'contextmenu']) root.addEventListener(ev, (e) => { if (e.target !== root) { e.stopPropagation(); if (ev === 'contextmenu') e.preventDefault(); } });
    this.goals();
  }

  private tip(e: PointerEvent) {
    if (e.pointerType === 'touch' || document.documentElement.dataset.touch === '1') return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tip],.powers button,.acts button,.heroes button');
    const el = this.q('.tip');
    if (!t) { el.hidden = true; return; }
    let html = '';
    if (t.dataset.k) {
      const p = POWER[t.dataset.k], have = this.g.w.teams[this.g.player].powers.has(p.key);
      html = `<b>${esc(p.name)}</b><p>${esc(p.desc)}</p><small>${have ? (p.cd ? `Odnawia się ${p.cd} s` : 'Działa stale') : `Koszt: ${p.cost} pkt łaski`}</small>`;
    } else if (t.dataset.i) {
      const a = this.acts[Number(t.dataset.i)];
      if (!a) return;
      html = `<b>${esc(a.label)}${a.key ? ` <kbd>${a.key}</kbd>` : ''}</b><p>${esc(a.tip)}</p>${a.off ? `<small class="bad">${esc(a.off)}</small>` : ''}`;
    } else html = `<p>${esc(t.dataset.tip ?? '')}</p>`;
    el.innerHTML = html;
    el.hidden = false;
    const r = t.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    el.style.top = `${r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10}px`;
    if (r.right > innerWidth - 90) { el.style.left = `${r.left - w - 10}px`; el.style.top = `${r.top}px`; }
  }

  toast(msg: string, kind: 'ok' | 'bad' | 'info' = 'info', at?: { x: number; z: number }) {
    const box = this.q('.toasts');
    const same = [...box.children].find((c) => c.textContent === msg);
    same?.remove();
    const d = document.createElement(at ? 'button' : 'div');
    d.className = kind;
    d.textContent = msg;
    if (at) d.onclick = () => this.g.view.glide(at.x, at.z);
    box.prepend(d);
    while (box.children.length > 3) box.lastElementChild!.remove();
    setTimeout(() => d.remove(), kind === 'bad' ? 6500 : 4200);
  }
  hint(s: string) { const h = this.q('.hint'); h.textContent = s; h.classList.toggle('on', !!s); }

  // ---------- panel wyboru ----------

  private info(): { icon: string; title: string; hp: number | null; text: string } | null {
    const g = this.g;
    if (g.plotSel) return { icon: 'keep', title: g.plotSel.site.kind === 'fortress' ? 'Miejsce pod budowę' : g.plotSel.site.name, hp: null, text: 'Wybierz, co tu postawić.' };
    if (g.stSel) {
      const s = g.stSel, own = s.team === g.player;
      const t = s.dead ? 'Zburzony. Odbudujesz go we dworze.' : s.built < 1 ? `Budowa: ${Math.round(s.built * 100)}%` : s.def.income && own ? `Dochód ${(s.def.income * (s.level > 1 ? 1.5 : 1)).toFixed(1).replace('.', ',')} na sekundę. ${s.def.desc}` : s.def.desc;
      return { icon: s.def.fn === 'lair' ? 'niedzwiedzie' : s.def.fn, title: s.def.name + (s.level > 1 ? ' (rozbudowa)' : ''), hp: s.hp / s.maxHp, text: t };
    }
    const l = [...g.sel];
    if (l.length === 1) {
      const s = l[0];
      return { icon: s.def.key, title: s.def.name, hp: g.w.squadHp(s), text: `${s.def.n > 1 ? `Żołnierze ${s.men.length}/${s.def.n}, p` : 'P'}oziom ${s.level}. ${s.def.desc}` };
    }
    if (l.length > 1) {
      const c = new Map<string, number>();
      for (const s of l) c.set(s.def.name, (c.get(s.def.name) ?? 0) + 1);
      return { icon: 'army', title: `Zaznaczone oddziały: ${l.length}`, hp: l.reduce((a, s) => a + g.w.squadHp(s), 0) / l.length, text: [...c].map(([n, k]) => `${n} ${k}`).join(', ') };
    }
    return null;
  }

  private build(): Act[] {
    const g = this.g, w = g.w, me = g.player, out: Act[] = [];
    if (g.plotSel) {
      const { site, plot } = g.plotSel;
      for (const fn of site.plots[plot].small ? BUILDABLE_SMALL : BUILDABLE) {
        const d = g.structKey(fn);
        out.push({ id: 'b' + fn, icon: fn, label: d.name, sub: String(d.cost), tip: `${d.desc} Budowa trwa ${d.time} s.`, off: w.buildCheck(me, site, plot, fn), run: () => g.build(fn as StructFn) });
      }
      return out;
    }
    const st = g.stSel;
    if (st) {
      if (st.team !== me) return out;
      if (st.dead || st.built < 1) { if (st.plot >= 0 && !st.dead) out.push(this.sellAct(st)); return out; }
      for (const k of st.def.units) {
        const u = UNITS[k];
        out.push({ id: 'u' + k, icon: k, label: u.name, sub: String(w.unitCost(me, k)), tip: `${u.desc} Szkolenie ${Math.round(u.time * (st.level > 1 ? 0.7 : 1))} s.`, off: w.trainCheck(st, k), count: st.queue.filter((q) => q.key === k).length || undefined,
          run: () => { const e = w.train(st, k); if (e) g.deny(e); else sound.play('coin'); } });
      }
      if (st.def.fn === 'smith') for (const r of RESEARCH) out.push({ id: 'r' + r.key, icon: r.key, label: r.name[this.th], sub: w.teams[me].research.has(r.key) ? 'gotowe' : String(r.cost), tip: r.desc, off: w.researchCheck(st, r.key), run: () => { const e = w.doResearch(st, r.key); if (e) g.deny(e); else sound.play('coin'); } });
      if (st.def.fn === 'keep') {
        const n = w.ruinedWalls(me).length;
        out.push({ id: 'walls', icon: 'wall', label: 'Odbuduj wały', sub: '400', tip: n ? `Odbudowuje wszystkie zburzone wały i bramy (${n}).` : 'Odbudowuje zburzone wały i bramy.', off: !n ? 'Wały są całe' : w.teams[me].silver < 400 ? 'Za mało srebra' : null, run: () => { const e = w.repairWalls(me); if (e) g.deny(e); else sound.play('built'); } });
      }
      if (st.def.units.length) out.push({ id: 'rally', icon: 'rally', label: 'Miejsce zbiórki', tip: 'Nowe oddziały pójdą w to miejsce. Możesz też kliknąć mapę prawym przyciskiem.', on: g.mode?.kind === 'rally', run: () => g.setMode({ kind: 'rally', st }) });
      if (st.plot >= 0) {
        if (st.level === 1 && st.def.fn !== 'smith') out.push({ id: 'up', icon: 'upgrade', label: 'Rozbuduj', sub: String(w.upgradeCost(st)), tip: st.def.income ? 'Dochód większy o połowę i mocniejsze ściany.' : st.def.fn === 'tower' ? 'Dodatkowy strzelec i mocniejsze ściany.' : 'Szkolenie szybsze o 30% i mocniejsze ściany.', off: w.teams[me].silver < w.upgradeCost(st) ? 'Za mało srebra' : null, run: () => { const e = w.upgrade(st); if (e) g.deny(e); } });
        out.push(this.sellAct(st));
      }
      return out;
    }
    const l = [...g.sel];
    if (!l.length) return out;
    const keys = ['R', 'T', 'Y', 'U'];
    let n = 0;
    for (const s of l) s.def.abilities.forEach((a, i) => {
      out.push({ id: `a${s.id}_${i}`, icon: a.key, label: a.name, key: keys[n++], tip: `${a.desc} Odnawia się ${a.cd} s.`, cool: s.abil[i] / a.cd, sub: s.abil[i] > 0 ? `${Math.ceil(s.abil[i])} s` : 'gotowe', on: g.mode?.kind === 'ability' && g.mode.sq === s && g.mode.i === i, run: () => g.castAbility(s, i) });
    });
    out.push({ id: 'amove', icon: 'amove', label: 'Natarcie', key: 'F', tip: 'Idź we wskazane miejsce i walcz z każdym po drodze. Przebija się też przez bramy.', on: g.mode?.kind === 'amove', run: () => g.setMode(g.mode?.kind === 'amove' ? null : { kind: 'amove' }) });
    out.push({ id: 'stop', icon: 'stop', label: 'Stój', key: 'X', tip: 'Przerwij marsz. Oddział nadal sam zaatakuje wrogów w pobliżu.', run: () => g.stop() });
    out.push({ id: 'hold', icon: 'hold', label: 'Broń miejsca', key: 'H', tip: 'Oddział nie ruszy się z miejsca, walczy tylko z tymi, którzy podejdą.', on: l.every((s) => s.order.t === 'hold'), run: () => g.holdPos() });
    if (l.some((s) => s.def.n > 1)) out.push({ id: 'tight', icon: 'tight', label: 'Zwarty szyk', key: 'G', tip: 'Mniejsze obrażenia, zwłaszcza od szarży, ale wolniejszy marsz.', on: l.filter((s) => s.def.n > 1).every((s) => s.tight), run: () => g.toggleTight() });
    return out;
  }
  private sellAct(st: Structure): Act {
    return { id: 'sell', icon: 'sell', label: 'Rozbierz', sub: `+${Math.round(st.def.cost * 0.5 * (st.hp / st.maxHp))}`, tip: 'Usuwa budynek i zwraca część srebra.', run: () => { this.g.w.sell(st); this.g.clear(); sound.play('coin'); } };
  }

  private renderSel() {
    const info = this.info(), box = this.q('.sel');
    box.hidden = !info;
    this.root.classList.toggle('open', !!info);
    if (!info) { this.sig = ''; return; }
    this.acts = this.build();
    const sig = info.icon + info.title + this.acts.map((a) => a.id).join();
    const acts = this.q('.acts');
    if (sig !== this.sig) {
      this.sig = sig;
      this.q<HTMLImageElement>('.port').src = icon(info.icon, this.th);
      this.q('.sel h2').textContent = info.title;
      acts.innerHTML = this.acts.map((a, i) => `<button data-i="${i}"><span class="ic"><img alt="" src="${icon(a.icon, this.th)}"><i class="cd"></i><b class="n"></b>${a.key ? `<kbd>${a.key}</kbd>` : ''}</span><span class="lb">${esc(a.label)}</span><span class="sb"></span></button>`).join('');
      this.btns = [...acts.querySelectorAll('button')];
      this.btns.forEach((b, i) => { b.onclick = () => { const a = this.acts[i]; if (!a) return; if (a.off) this.g.deny(a.off); else { a.run(); this.acc = 1; } }; });
      acts.scrollLeft = 0;
      this.q('.tip').hidden = true;
    }
    this.acts.forEach((a, i) => {
      const b = this.btns[i];
      if (!b) return;
      b.classList.toggle('off', !!a.off);
      b.classList.toggle('on', !!a.on);
      b.querySelector('.sb')!.textContent = a.sub ?? '';
      b.querySelector('.n')!.textContent = a.count ? String(a.count) : '';
      (b.querySelector('.cd') as HTMLElement).style.setProperty('--k', String(a.cool ?? 0));
    });
    const hp = this.q('.sel .hp');
    hp.hidden = info.hp === null;
    if (info.hp !== null) (hp.firstElementChild as HTMLElement).style.width = `${Math.round(info.hp * 100)}%`;
    const p = this.q('.sel .who p');
    if (p.textContent !== info.text) p.textContent = info.text;
    const st = this.g.stSel, qb = this.q('.queue');
    const items = st && st.team === this.g.player ? st.queue : [];
    const qs = items.map((q) => q.key).join();
    if (qb.dataset.s !== qs) {
      qb.dataset.s = qs;
      qb.innerHTML = items.map((q, i) => `<button data-q="${i}" aria-label="Anuluj"><img alt="" src="${icon(q.key, this.th)}"><i></i></button>`).join('');
      qb.querySelectorAll('button').forEach((b, i) => { b.dataset.tip = 'Kliknij, aby anulować i odzyskać srebro'; b.onclick = () => { if (st) this.g.w.cancelQueue(st, i); }; });
    }
    if (items.length) (qb.querySelector('i') as HTMLElement).style.width = `${(items[0].t / items[0].total) * 100}%`;
  }

  private renderHeroes() {
    const g = this.g, hs = g.army().filter((s) => s.def.role === 'hero');
    const gr = g.groups.map((l, i) => ({ i, n: l.filter((s) => !s.dead).length })).filter((x) => x.n);
    const sig = hs.map((s) => s.id).join() + '|' + gr.map((x) => `${x.i}:${x.n}`).join();
    const box = this.q('.heroes');
    if (sig !== this.sigH) {
      this.sigH = sig;
      box.innerHTML = hs.map((s) => `<button class="hero" data-tip="${esc(s.def.name)}. Niższe paski to umiejętności: ${s.def.abilities.map((a) => esc(a.name)).join(' i ')}"><img alt="${esc(s.def.name)}" src="${icon(s.def.key, this.th)}"><span class="bars"><i class="life"></i>${s.def.abilities.map(() => '<i class="ab"></i>').join('')}</span></button>`).join('') + gr.map((x) => `<button class="grp" data-tip="Grupa ${x.i}">${x.i}<small>${x.n}</small></button>`).join('');
      box.querySelectorAll<HTMLElement>('.hero').forEach((b, i) => { b.onclick = () => { if (g.sel.size === 1 && g.sel.has(hs[i])) g.view.glide(hs[i].cx, hs[i].cz); g.select([hs[i]]); }; });
      box.querySelectorAll<HTMLElement>('.grp').forEach((b, i) => { b.onclick = () => g.callGroup(gr[i].i); });
    }
    box.querySelectorAll<HTMLElement>('.hero').forEach((b, i) => {
      const s = hs[i];
      if (!s) return;
      b.classList.toggle('on', g.sel.has(s));
      const set = (el: Element, k: number) => (el as HTMLElement).style.setProperty('--k', String(Math.max(0, Math.min(1, k))));
      set(b.querySelector('.life')!, g.w.squadHp(s));
      b.querySelectorAll('.ab').forEach((el, k) => { const v = 1 - s.abil[k] / s.def.abilities[k].cd; set(el, v); el.classList.toggle('ready', v >= 1); });
    });
  }

  /** pasek u góry: wrogi bohater, żmij albo siedziba w pobliżu środka kadru */
  private renderBoss() {
    const g = this.g, v = g.view, w = g.w, near = (x: number, z: number) => Math.hypot(x - v.tx, z - v.tz);
    let name = '', sub = '', k = 0, best = Math.min(58, 26 + v.dist * 0.45);
    const say = (d: string) => d.split('. ')[0].replace(/\.$/, '');
    for (const s of w.squads) {
      if (s.team !== 1 || !(s.def.role === 'hero' || s.def.key === 'zmij') || !v.fog.visible(s.cx, s.cz)) continue;
      const d = near(s.cx, s.cz);
      if (d < best) { best = d; name = s.def.name; sub = say(s.def.desc); k = w.squadHp(s); }
    }
    const keep = w.keep(1);
    if (keep && v.fog.visible(keep.x, keep.z)) { const d = near(keep.x, keep.z) * (keep.hp < keep.maxHp ? 0.5 : 1.2); if (d < best) { name = keep.def.name; sub = say(keep.def.desc); k = keep.hp / keep.maxHp; } }
    const el = this.q('.boss');
    el.hidden = !name;
    if (!name) return;
    if (el.dataset.n !== name) { el.dataset.n = name; this.q('.boss b').textContent = name; this.q('.boss em').textContent = sub; }
    el.style.setProperty('--k', String(k));
  }

  private placeT = 0;
  /** nazwa miejsca na pociągnięciu pędzla */
  place(name: string, sub: string) {
    const el = this.q('.place');
    this.q('.place b').textContent = name;
    this.q('.place em').textContent = sub;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(this.placeT);
    this.placeT = window.setTimeout(() => el.classList.remove('on'), 4600);
  }

  update(dt: number) {
    this.acc += dt;
    if (this.acc < 0.15) return;
    this.acc = 0;
    const g = this.g, w = g.w, t = w.teams[g.player];
    this.q('.silver').textContent = String(Math.floor(t.silver));
    this.q('.inc').textContent = `+${w.income(g.player).toFixed(1).replace('.', ',')}`;
    const used = w.capUsed(g.player), max = w.capMax(g.player);
    this.q('.cap').textContent = `${used}/${max}`;
    this.q('.cap').classList.toggle('full', used >= max);
    this.q('.time').textContent = mmss(w.time);
    this.q('.favor b').textContent = String(t.favor);
    this.q('.favor').style.setProperty('--k', String((t.favorXp / t.favorNeed) * 100));
    this.root.querySelectorAll<HTMLElement>('.powers button').forEach((b) => {
      const p = POWER[b.dataset.k!], have = t.powers.has(p.key), cd = t.powerCd[p.key] ?? 0;
      b.className = have ? (p.cd ? (cd > 0 ? 'wait' : 'ready') : 'passive') : t.favor >= p.cost ? 'buy' : 'locked';
      b.classList.toggle('on', g.mode?.kind === 'power' && g.mode.key === p.key);
      (b.querySelector('.cd') as HTMLElement).style.setProperty('--k', String(have && p.cd ? cd / p.cd : 0));
    });
    this.q('[data-t=box]').classList.toggle('on', g.input.boxMode);
    this.q('[data-t=amove]').classList.toggle('on', g.mode?.kind === 'amove');
    this.renderSel();
    this.renderHeroes();
    this.renderBoss();
    if (!this.goalsHidden) this.goals();
  }

  private goals() {
    const g = this.g, w = g.w, me = g.player, s = w.structs.filter((x) => x.team === me && !x.dead && x.plot >= 0);
    const farm = g.structKey('farm').name.toLowerCase(), inf = g.structKey('inf').name.toLowerCase();
    const L: [string, boolean][] = [
      [`Wybierz puste miejsce w twierdzy i postaw budynek: ${farm}`, s.some((x) => x.def.fn === 'farm')],
      [`Postaw budynek: ${inf}, i wyszkol oddział`, w.teams[me].stats.trained > 0],
      ['Przejmij osadę: ustaw oddział przy słupie', w.sites.some((x) => x.kind !== 'fortress' && x.owner === me)],
      ['Wezwij bohatera w głównym budynku', w.squads.some((x) => x.team === me && x.def.role === 'hero')],
      ['Zbuduj machinę i zburz główny budynek wroga', false],
    ];
    L.forEach(([, d], i) => { if (d) this.goalsDone.add(i); });
    const cur = L.findIndex((_, i) => !this.goalsDone.has(i));
    const html = L.map(([x], i) => `<li class="${this.goalsDone.has(i) ? 'done' : i === cur ? 'cur' : ''}">${esc(x)}</li>`).join('');
    const ol = this.q('.goals ol');
    if (ol.innerHTML !== html) ol.innerHTML = html;
    const step = this.q('.goals .step'), txt = cur < 0 ? 'Wszystko gotowe' : `Krok ${cur + 1} z ${L.length}`;
    if (step.textContent !== txt) step.textContent = txt;
  }

  // ---------- okna ----------

  pauseMenu(on: boolean) {
    const m = this.q('.modal');
    m.hidden = !on;
    if (!on) return;
    m.innerHTML = `<div class="card panel"><div class="in"><h1>Pauza</h1>
      <label>Głośność <input type="range" min="0" max="1" step="0.05" value="${sound.volume}"></label>
      <label class="chk"><input type="checkbox" ${sound.musicOn ? 'checked' : ''}> Muzyka</label>
      ${controlsHtml()}
      <div class="row"><button class="big" data-a="go">Wróć do bitwy</button><button data-a="again">Zacznij od nowa</button><button data-a="menu">Menu główne</button></div></div></div>`;
    m.querySelector<HTMLInputElement>('[type=range]')!.oninput = (e) => sound.setVolume(Number((e.target as HTMLInputElement).value));
    m.querySelector<HTMLInputElement>('[type=checkbox]')!.onchange = (e) => sound.setMusic((e.target as HTMLInputElement).checked);
    m.querySelector<HTMLElement>('[data-a=go]')!.onclick = () => this.g.setPaused(false);
    m.querySelector<HTMLElement>('[data-a=again]')!.onclick = () => this.g.opts.onExit(true);
    m.querySelector<HTMLElement>('[data-a=menu]')!.onclick = () => this.g.opts.onExit(false);
    m.querySelector<HTMLElement>('[data-a=go]')!.focus();
  }

  end(win: boolean) {
    const m = this.q('.modal'), w = this.g.w, a = w.teams[this.g.player], b = w.teams[1];
    const row = (n: string, x: number, y: number) => `<tr><th>${n}</th><td>${Math.round(x)}</td><td>${Math.round(y)}</td></tr>`;
    m.innerHTML = `<div class="card panel end ${win ? 'win' : 'lose'}"><div class="in"><h1>${win ? 'Zwycięstwo' : 'Porażka'}</h1>
      <p class="sub">${win ? 'Główna siedziba wroga leży w gruzach.' : 'Twoja twierdza padła.'} Bitwa trwała ${mmss(w.time)}.</p>
      <table><tr><td></td><th>Ty</th><th>Wróg</th></tr>${row('Pokonani wrogowie', a.stats.kills, b.stats.kills)}${row('Wyszkolone oddziały', a.stats.trained, b.stats.trained)}${row('Wzniesione budynki', a.stats.built, b.stats.built)}${row('Zebrane srebro', a.stats.earned, b.stats.earned)}</table>
      <div class="row"><button class="big" data-a="again">Zagraj ponownie</button><button data-a="menu">Menu główne</button></div></div></div>`;
    m.hidden = false;
    m.querySelector<HTMLElement>('[data-a=again]')!.onclick = () => this.g.opts.onExit(true);
    m.querySelector<HTMLElement>('[data-a=menu]')!.onclick = () => this.g.opts.onExit(false);
  }
}

export function controlsHtml(): string {
  return `<details class="ctl"><summary>Sterowanie</summary>
    <div class="desk"><dl>
      <dt>Lewy przycisk</dt><dd>zaznacz oddział lub budynek, przeciągnij ramkę</dd>
      <dt>Prawy przycisk</dt><dd>idź lub atakuj</dd>
      <dt>WASD, strzałki, krawędź ekranu</dt><dd>przesuwanie kamery</dd>
      <dt>Kółko, Q i E</dt><dd>zbliżanie i obrót</dd>
      <dt>F, X, H, G</dt><dd>natarcie, stój, broń miejsca, zwarty szyk</dd>
      <dt>R, T, Y, U</dt><dd>umiejętności bohaterów</dd>
      <dt>Ctrl lub Shift + cyfra</dt><dd>zapisz grupę, sama cyfra ją wybiera</dd>
      <dt>Z, C, spacja</dt><dd>cała armia, główny budynek, miejsce walki</dd></dl></div>
    <div class="tch"><dl>
      <dt>Stuknięcie</dt><dd>wybierz oddział lub budynek; z zaznaczonym oddziałem: idź albo atakuj</dd>
      <dt>Przeciągnięcie</dt><dd>przesuwanie mapy</dd>
      <dt>Przytrzymanie i ruch</dt><dd>ramka zaznaczania</dd>
      <dt>Dwa palce</dt><dd>zbliżanie i obrót</dd>
      <dt>Podwójne stuknięcie</dt><dd>wszystkie oddziały tego rodzaju</dd></dl></div></details>`;
}
