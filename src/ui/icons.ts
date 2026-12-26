import * as THREE from 'three';
import { hasBuilding, hasPortrait, portrait } from './portraits';

// Znaki na medalionach. Wiersz ma 7 znaków (lustrzane odbicie) albo 13 (pełny), a kształt jest
// potem wygładzany do miękkiej sylwetki. r żar, k światło, y złoto, g ziele, b chłód; kropka = nic.

const P: Record<string, string> = {
  // jednostki
  druz: '....kkk/..kkrrr/.kkrrry/.krrryy/kkrryyr/krryyrr/krrryyy/krryyrr/kkrryyr/.krrryy/.kkrrry/..kkrrr/....kkk',
  wlocz: '......b/.....bb/....bbb/....bbb/.....bb/......y/....rrr/.....rk/......k/......k/......k/......k/......k',
  lucz: '..kkk......../....kk......./..b..k......./...b..k....../....b.kk...../.....b.k...../.b....bk...../.....bb.b..../....kkk..b.../...kk.....b.y./.kkk.......yy./.........yyyy./............./',
  konni: '....kk......./...kkkk....../..kkkkkk...../.kkbkkkkk..../kkkkkkkkkk.../kkkkkkkkkk.../.kk..kkkkkr../....kkkkkrr../...kkkkkkrr../..kkkkkkkrr../.kkkkkkkkrr../.rrrrrrrrrr../.yyyyyyyyyy..',
  miotacz: '.kk........../kkkk........./.kkk........./...k........./....k....k.../.....k..kkk../......kkkkk../......kkk.k../.....kykk.k../....k..kk..k./.rrrrrrrrrrr./..kk.....kk../..kk.....kk..',
  racibor: '......y/..y..yy/..yy.yy/..yyyyy/..yryry/..yyyyy/.......r/..kkkkk/..k.k.k/..kkkkk/..kkrrk/...kkkk/....kkk'.replace('.......r', '.......'),
  mirawa: '.....rr/....rrr/..g.rrr/.rr..rr/rrrr..y/rrrr.yy/.rr.yyy/rrrr.yy/rrrr..y/.rr..rr/..g.rrr/....rrr/.....rr',
  upiory: '....kkk/...kkkk/..kkkkk/..kkkkk/..kgkkk/..kggkk/..kkkkk/..kkkgg/..kkkkg/.kkkkkk/.kkkkkk/.kk.kkk/.k...k.',
  kosci: '....kkk/..kkkkk/.kkkkkk/.kkkkkk/.kggkkk/.kggkkk/.kkkkk./..kkkkk/...kkkk/...k.k./...k.k./....kkk/.......',
  licha: '......./....kkk/..kkkkk/.kkyyyy/.kyyyyy/kkyyyrr/kkyyrrk/kkyyyrr/.kyyyyy/.kkyyyy/..kkkkk/....kkk/.......',
  wilki: '.k...../.kk..../.kkk.../.kkkkkk/.kkkkkk/kkkkkkk/kkyykkk/kkkykkk/.kkkkkk/..kkkkk/...kkrr/....krr/.....rr',
  bies: 'k....../kk.k.../.k.k.../.kkk.../..kk.../...kkkk/..kkkkk/..kyykk/..kkykk/..kkkkk/...krrr/...kkkk/....kkk',
  czernawa: '..k..../..kk.../..kkkkk/.kkkkkk/.kyyykk/kkykykk/kkyyykr/kkkkkrr/kkrkrkr/.krkrkr/.kkrkrk/..kkkkk/...rr..',
  morzyslaw: '......g/.....gg/....ggg/...kkkk/...kkkk/...kggk/...kkkk/...kkkk/...kkkk/...kkrr/...kkkk/....kkk/.....kk',
  zmij: '....kkkk...../...kkkkkkk.../...kkykkkkrr./...kkkkkk..r./...kkk......./....kkkk...../......kkkk.../........kkk../.kk.....kkk../kk.....kkkk../kkk...kkkk.../.kkkkkkkk..../...kkkkk.....',
  niedzwiedzie: '.kk..../kkkk.../kkkkkkk/.kkkkkk/.kkkkkk/.kkykkk/.kkkkkk/.kkkkbb/..kkkbk/..kkkbb/...kkkb/....kkk/.......',
  // budynki
  farm: '......y/.....yy/...y.yy/..yy..y/..yyy.g/...yy.g/.y..y.g/.yy...g/.yyy..g/..yy.gg/......g/.....rr/......g',
  inf: 'b.........../bb........bb/.bb......bb./..bb....bb../...bb..bb.../....bbbb..../.....bb...../....bbbb..../.y.bb..bb.y./..yb....by../..kyy..yyk../.kk.y..y.kk./kk........kk',
  ranged: '....kkk/..kk.../.k..rrr/.k.rr../k..r..y/k.r..yy/k.r.yyy/k.r..yy/k..r..y/.k.rr../.k..rrr/..kk.../....kkk',
  cav: '..kkkkk/.kkkkkk/kkkkkkk/kkk..../kkb..../kkk..../kkk..../kkb..../kkk..../.kkk.../.kkb.../..kkk../..rrr..',
  siege: '....kkkkkk.../...kkkkkkkk../...kkkkkkkk../....kkkkkk.../......yy...../......yy...../......yy...../......yy...../......yy...../......yy...../......yy...../......rr...../......rr.....',
  smith: '............./..y..y...y.../....y..y...../............./.kkkkkkkkkkkk/kkkkkkkkkkkk./..kkkkkkkk.../....kkkkk..../....kkkkk..../....kkkkk..../...kkkkkkk.../..rrrrrrrrr../..rrrrrrrrr..',
  tower: '..k.k.k/..kkkkk/..kkkkk/...kkkk/...kkyy/...kkyy/...kkkk/...kkkk/...kkrr/...krrr/...kkkk/..kkkkk/.kkkkkk',
  keep: '......y/......r/.....kk/....kkk/...kkkk/.....kk/.k...kk/.kk.kkk/kkkkkkk/kkykkyy/kkkkkyy/kkkkkrr/kkkkkrr',
  wall: '.k..k..k..k../kkkkkkkkkkkk./kkkkkkkkkkkk./kykkykkykkyk./kkkkkkkkkkkk./kkkkkkkkkkkk./rrrrrrrrrrrr./kkkkkkkkkkkk./kkkkkkkkkkkk./kykkykkykkyk./kkkkkkkkkkkk./kkkkkkkkkkkk./.............',
  gate: '.kkkkkk/kkkkkkk/kkyyyyy/kky.y.y/kkyyyyy/kky.y.y/kkyyyyy/kky.y.y/kkyyyyy/kky.y.y/kkyyyyy/kky.y.y/kk.....',
  lair: '......./.....kk/...kkkk/..kkkkk/.kkkkkk/.kkk.../kkk..../kkk.y../kkk..../kkk..../kkk..../......./.......',
  // moce i umiejętności
  rosa: '......b/......b/.....bb/.....bb/....bbb/...bbbb/..bbbbb/..bbbbb/..bgbbb/..bggbb/...bbbb/....bbb/.......',
  plony: '.y.....y...../yyy...yyy..y./yyy.y.yyy.yyy/.y.yyy.y..yyy/.g.yyy.g...y./.g..y..g...g./.g..g..g...g./..g.g..g..g../...gg.g..g.../...rrrrrrr.../....rrrrr..../....ggggg..../...g..g..g...',
  grom: '.......yyyy../......yyyy.../.....yyyy..../....yyyy...../...yyyy....../..yyyyyyyy.../......yyyy.../.....yyyy..../....yyy....../...yyy......./..yy........./.yy........../............./',
  zarptak: 'r.....y/rr....y/yrr..yy/.yrr.yy/.yyrryy/..yyrrr/...yrrr/....rrr/.....rr/....yry/...y.r./..y..y./.y...r.',
  mgla: '............./..bbbb....bb./.bb..bb..bb../bb....bbbb.../............./...bbbb...bbb/..bb..bb.bb../bbb....bbb.../............./..bbbb....bb./.bb..bb..bb../bb....bbbb.../.............',
  danina: '......r/......r/.....rr/....rrr/...rrrr/..rrrrr/..rryyy/..ryyry/..ryyyy/..rryyy/...rrrr/....rrr/.......',
  kruki: '............./.kk.......kk./..kkk...kkk../...kkkkkkk.../kk..kkkkk..kk/.kkkkkkkkkkk./...kkkkkkk.../.....kkk...../....yk.k...../..kk..k...kk./...kkk.kkk.../....kkkkk..../......k......',
  rog: '..........kkk/........kkkkk/.......kkkkkk/......kkkkkk./y....kkkkkk../yk..kkrkkk.../ykkkrrkkk..../ykkkrkkk...../.kkkkkk....../..kkkk......./............./............./.............',
  mlynek: '....bbbbb..../..bbb...bbb../.bb.......bb./.b..kkk....b./b..k...k...bb/b..k.r.k..bbb/b..k.rr...bb./b...k....b.../.b...kkkk..../.bb......b.../..bbb..bbb.../....bbbb...../.............',
  woda: '......g/.....gg/....ggg/...gggg/..ggygg/..gygyg/.ggygyg/.gggygg/.gggygg/..ggygg/...gygg/....ygg/......g',
  skok: '.r...r...r.../.rr..rr..rr../..rr..rr..rr./..rr..rr..rr./..rrr.rrr.rrr/...rr..rr..rr/...rr..rr..rr/..rrr.rrr.rrr/..rr..rr..rr./..rr..rr..rr./.rr..rr..rr../.r...r...r.../.............',
  krzyk: '..kkkkk/.kkkkkk/kkkkkkk/kkyykkk/kkyykkk/kkkkkkk/kkkkrrr/kkkrrrr/kkkrrrr/kkkrrrr/.kkkrrr/..kkkkk/...kkkk',
  wskrzes: '...k.k.k...../...k.k.k...../.k.k.k.k...../.k.kkkkk...../.kkkkkkk.k.../..kkkkkkkk.../..kkkkkkk..../...kkkkk...../...kkkk....../g..kkkk...g../.gggkkkggg.../ggggggggggggg/.............',
  zaraza: '....ggg/..ggggg/.gggggg/ggkkkkk/gkkkkkk/gkyykkk/gkyykkk/ggkkkk./.gkkkkk/ggg.k.k/.gg.k.k/...gggg/.....gg',
  piorun: '.......yyyy../......yyyy.../.....yyyy..../....yyyy...../...yyyy....../..yyyyyyyy.../......yyyy.../.....yyyy..../....yyy....../...yyy......./..yy....bb.../.yy...bb..bb./.....bbbbbb..',
  // polecenia
  ostrza: '......b/.....bb/.....bb/.....bb/.....bb/.....bb/.....bb/.....bb/..yyyyy/..y...k/......k/......k/.....yy',
  pancerze: '.kk..../kkkk.../kkkkkkk/kbkbkbk/.kbkbkb/..kbkbk/..bkbkb/..kbkbk/..bkbkb/..rrrrr/..kbkbk/..bkbkb/..kkkkk',
  strzaly: '......r/.....rr/....rrr/...rryr/....ryy/.....yy/......k/......k/......k/......k/....b.k/....bbk/.....bb',
  stop: '......./.kkkkkk/.k...../.k.rrrr/.k.rrrr/.k.rrrr/.k.rrrr/.k.rrrr/.k.rrrr/.k.rrrr/.k...../.kkkkkk/.......',
  amove: 'b.........../bb.......rrr/.bb.......rr/..bb.....r.r/...bb...r.../....bb.r..../.....bb...../....rbb...../.y.r..bb..../..yr...bb.../..kyy...bb../.kk.y....bb./kk........b.',
  tight: '......./rrr.rrr/rrr.rrr/rrr.rrr/......./kkk.kkk/kkk.kkk/kkk.kkk/......./rrr.rrr/rrr.rrr/rrr.rrr/.......',
  sell: '......./....yyy/..yyyyy/.yyykkk/.yykyyy/yyykyyy/yyyykkk/yyyyyyy/.yykkkk/.yyyyyy/..yyyyy/....yyy/.......',
  upgrade: '......r/.....rr/....rrr/...rrrr/..rrrrr/.rrrrrr/....rrr/....yyy/....yyy/......./....yyy/....yyy/.......',
  rally: '..k........../..krrrr....../..krrrrrrr.../..krryyrrrrr./..krryyrrrrrr/..krrrrrrrr../..krrrr....../..k........../..k........../..k........../..k........../.kkk........./kkkkk........',
  hold: '......./.rrrrrr/.rrrrry/.rrrryy/.rrryyy/.rrrryy/.rrrrry/.rrrrrr/..rrrrr/...rrrr/....rrr/.....rr/......r',
  army: '...k.../..kkk../...k.../.rrrrr./rrrrrrr/r.rrr.r/..rrr../..k.k../..k.k../......./......./......./.......',
  box: 'kk.kk.k/k....../......./k....../k....../......./k.....r/k....rr/......r/k....../k....../......./kk.kk.k',
  menu: '......./.kkkkkk/.kkkkkk/......./......./.rrrrrr/.rrrrrr/......./......./.kkkkkk/.kkkkkk/......./.......',
  pause: '......./.kkk.../.kkk.../.kkk.../.kkk.../.kkk.../.kkk.../.kkk.../.kkk.../.kkk.../.kkk.../......./.......',
  back: '......./r....../rr...../rrr..../.rrr.../..rrr../...rrrr/....rrr/...rrrr/..rrr../.rrr.../rrr..../rr.....',
};

export type Theme = 0 | 1;
const COL: Record<Theme, Record<string, [string, string]>> = {
  0: { r: ['#ff9a52', '#c8321a'], k: ['#fff3d2', '#cdb184'], y: ['#ffe9a0', '#f09a24'], g: ['#d3dc7c', '#7f9438'], b: ['#d8f0f6', '#6f9fb8'] },
  1: { r: ['#ff8fae', '#b8285a'], k: ['#f2f6ff', '#9fabd0'], y: ['#ffe9b0', '#eaa040'], g: ['#a8fff0', '#1fa79c'], b: ['#d9c8ff', '#7d62e0'] },
};

function rows(key: string): string[] {
  const src = (P[key] ?? P.stop).split('/').filter((r) => r.length);
  return src.map((r) => (r.length <= 7 ? r + [...r].reverse().join('').slice(1) : r.padEnd(13, '.')));
}

const marks = new Map<string, HTMLCanvasElement>();
/** wzór 13×13 zamieniony w gładką sylwetkę */
function mark(key: string, theme: Theme): HTMLCanvasElement {
  const id = key + theme;
  let c = marks.get(id);
  if (c) return c;
  const N = 104, n = 13, R = rows(key), off = (n - R.length) / 2, q = N / n, cls = Object.keys(COL[theme]);
  c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!, im = g.createImageData(N, N), G = new THREE.Color(), H = new THREE.Color();
  const pal = cls.map((k) => COL[theme][k].map((h) => new THREE.Color(h).convertLinearToSRGB()));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / q, v = (y + 0.5) / q - off, f = cls.map(() => 0);
    let sum = 0;
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
      const k = cls.indexOf(R[j]?.[i] ?? '.');
      if (k < 0) continue;
      const w = Math.exp(-((i + 0.5 - u) ** 2 + (j + 0.5 - v) ** 2) * 1.7);
      f[k] += w;
      sum += w;
    }
    const a = Math.max(0, Math.min(1, (sum - 0.56) / 0.12)), o = (y * N + x) * 4;
    if (!a) continue;
    let r = 0, gg = 0, b = 0, t = 0;
    f.forEach((w, k) => { const e = (w / sum) ** 4; if (!e) return; G.copy(pal[k][0]).lerp(H.copy(pal[k][1]), y / N); r += G.r * e; gg += G.g * e; b += G.b * e; t += e; });
    // jaśniejsza krawędź daje wrażenie tłoczonego metalu
    const lift = sum < 0.86 ? 1.14 : 0.97;
    im.data[o] = Math.min(255, (r / t) * 255 * lift); im.data[o + 1] = Math.min(255, (gg / t) * 255 * lift); im.data[o + 2] = Math.min(255, (b / t) * 255 * lift); im.data[o + 3] = a * 255;
  }
  g.putImageData(im, 0, 0);
  marks.set(id, c);
  return c;
}

/** tarcza medalionu ze złotym pierścieniem */
function disc(g: CanvasRenderingContext2D, x: number, y: number, s: number, theme: Theme, ticks: boolean) {
  const cx = x + s / 2, cy = y + s / 2, r = s * 0.465;
  const bg = g.createRadialGradient(cx, cy - r * 0.25, r * 0.1, cx, cy, r);
  if (theme === 0) { bg.addColorStop(0, '#5a3420'); bg.addColorStop(0.55, '#24170f'); bg.addColorStop(1, '#0b090c'); } else { bg.addColorStop(0, '#27406a'); bg.addColorStop(0.55, '#131a34'); bg.addColorStop(1, '#080a14'); }
  g.fillStyle = bg;
  g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.fill();
  return () => {
    const gold = g.createLinearGradient(x, y, x + s * 0.5, y + s);
    gold.addColorStop(0, '#fff0c4'); gold.addColorStop(0.45, '#c99a4a'); gold.addColorStop(1, '#6f4e24');
    g.strokeStyle = gold;
    g.lineWidth = s * 0.035;
    g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.stroke();
    g.lineWidth = Math.max(0.6, s * 0.01);
    g.globalAlpha = 0.6;
    g.beginPath(); g.arc(cx, cy, r * 0.9, 0, 6.3); g.stroke();
    if (ticks) for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, k = i % 6 ? 0.94 : 0.86; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.985, cy + Math.sin(a) * r * 0.985); g.lineTo(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k); g.stroke(); }
    g.globalAlpha = 1;
  };
}

/** `bare`: sam znak bez tarczy; `small`: znak na tarczy nawet tam, gdzie jest portret */
export function drawIcon(g: CanvasRenderingContext2D, key: string, theme: Theme, x: number, y: number, size: number, bare = false, small = false) {
  g.save();
  g.imageSmoothingQuality = 'high';
  if (bare) { g.drawImage(mark(key, theme), x, y, size, size); g.restore(); return; }
  const ring = disc(g, x, y, size, theme, !small);
  const pic = !small && (hasPortrait(key) || hasBuilding(key, theme)) ? portrait(key, key === 'niedzwiedzie' || key === 'lair' ? 0 : theme, Math.round(size * 1.5), Math.round(size * 1.5)) : null;
  if (pic) {
    g.save();
    g.beginPath(); g.arc(x + size / 2, y + size / 2, size * 0.45, 0, 6.3); g.clip();
    g.drawImage(pic, x + size * 0.03, y + size * 0.03, size * 0.94, size * 0.94);
    g.restore();
  } else {
    const p = size * (small ? 0.17 : 0.2);
    g.shadowColor = theme === 0 ? 'rgba(255,140,50,.75)' : 'rgba(70,220,230,.7)';
    g.shadowBlur = size * 0.09;
    g.drawImage(mark(key, theme), x + p, y + p, size - p * 2, size - p * 2);
    g.shadowBlur = 0;
  }
  ring();
  g.restore();
}

const cache = new Map<string, string>();
/** zwraca obrazek ikony jako data URL */
export function icon(key: string, theme: Theme, bare = false): string {
  const id = `${key}_${theme}_${bare}`;
  let u = cache.get(id);
  if (u) return u;
  const c = document.createElement('canvas');
  c.width = c.height = bare ? 96 : 144;
  drawIcon(c.getContext('2d')!, key, theme, 0, 0, c.width, bare);
  u = c.toDataURL();
  cache.set(id, u);
  return u;
}

/** cała postać na karcie wyboru strony */
export function figure(key: string, theme: Theme, w = 420, h = 560): string {
  const c = portrait(key, theme, w, h, true);
  return c ? c.toDataURL() : icon(key, theme);
}
export const ICON_KEYS = Object.keys(P);
