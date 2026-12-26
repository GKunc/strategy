// Ikony jako wzory haftu krzyżykowego. Wiersz ma 7 znaków (lustrzane odbicie) albo 13 (pełny).
// r czerwień, k nić podstawowa, y złoto, g zieleń, b chłodna; kropka = puste płótno.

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
const COL: Record<Theme, Record<string, string>> = {
  0: { r: '#a3262a', k: '#3a2c2a', y: '#c98716', g: '#5d7148', b: '#4a6a80' },
  1: { r: '#e0565a', k: '#e2d9bd', y: '#f0b548', g: '#9bd86a', b: '#a99fe0' },
};
const CLOTH: Record<Theme, [string, string]> = { 0: ['#e8dec6', '#d9cdb0'], 1: ['#3b3547', '#332d3e'] };

function rows(key: string): string[] {
  const src = (P[key] ?? P.stop).split('/').filter((r) => r.length);
  return src.map((r) => (r.length <= 7 ? r + [...r].reverse().join('').slice(1) : r.padEnd(13, '.')));
}

const cache = new Map<string, string>();
/** zwraca obrazek ikony jako data URL */
export function icon(key: string, theme: Theme, bare = false): string {
  const id = `${key}_${theme}_${bare}`;
  let u = cache.get(id);
  if (u) return u;
  const c = document.createElement('canvas'), n = 13, s = 8, pad = 8;
  c.width = c.height = n * s + pad * 2;
  drawIcon(c.getContext('2d')!, key, theme, 0, 0, c.width, bare);
  u = c.toDataURL();
  cache.set(id, u);
  return u;
}

export function drawIcon(g: CanvasRenderingContext2D, key: string, theme: Theme, x: number, y: number, size: number, bare = false) {
  const n = 13, pad = bare ? 0 : size * 0.066, s = (size - pad * 2) / n, R = rows(key);
  if (!bare) {
    const [a, b] = CLOTH[theme];
    g.fillStyle = a;
    g.fillRect(x, y, size, size);
    g.fillStyle = b;
    for (let i = 0; i <= size / (s / 2); i++) { g.fillRect(x + (i * s) / 2, y, s * 0.1, size); g.fillRect(x, y + (i * s) / 2, size, s * 0.1); }
  }
  g.lineCap = 'round';
  g.lineWidth = s * 0.36;
  const off = Math.floor((n - R.length) / 2);
  R.forEach((row, j) => {
    for (let i = 0; i < n; i++) {
      const col = COL[theme][row[i]];
      if (!col) continue;
      const px = x + pad + i * s, py = y + pad + (j + off) * s, q = s * 0.18;
      g.strokeStyle = col;
      g.beginPath();
      g.moveTo(px + q, py + q); g.lineTo(px + s - q, py + s - q);
      g.moveTo(px + s - q, py + q); g.lineTo(px + q, py + s - q);
      g.stroke();
    }
  });
}

/** krajka: tkana taśma na krawędzie paneli */
export function ribbon(theme: Theme): string {
  const pat = theme === 0
    ? ['rrrrrrrrrrrr', '.....rr.....', '....rrrr....', '...rr..rr...', '..rr.yy.rr..', '...rr..rr...', '....rrrr....', '.....rr.....', 'rrrrrrrrrrrr']
    : ['kkkkkkkkkkkk', '.k....k....k', '..k..kkk..k.', '...kk.r.kk..', '...k.rrr.k..', '...kk.r.kk..', '..k..kkk..k.', '.k....k....k', 'kkkkkkkkkkkk'];
  const s = 4, c = document.createElement('canvas');
  c.width = 12 * s;
  c.height = 9 * s;
  const g = c.getContext('2d')!;
  g.fillStyle = CLOTH[theme][0];
  g.fillRect(0, 0, c.width, c.height);
  g.lineWidth = 1.6;
  pat.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = COL[theme][ch];
    if (!col) return;
    g.strokeStyle = col;
    g.beginPath();
    g.moveTo(i * s + 0.5, j * s + 0.5); g.lineTo(i * s + s - 0.5, j * s + s - 0.5);
    g.moveTo(i * s + s - 0.5, j * s + 0.5); g.lineTo(i * s + 0.5, j * s + s - 0.5);
    g.stroke();
  }));
  return c.toDataURL();
}
export const ICON_KEYS = Object.keys(P);
