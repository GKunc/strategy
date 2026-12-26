import { mulberry } from '../sim/map';

// Ozdoby interfejsu: pociągnięcia pędzla z płótna i złote ornamenty w SVG.

const svg = (w: number, h: number, body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`;
const GOLD_DEF = '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbeec6"/><stop offset=".5" stop-color="#d6ab5c"/><stop offset="1" stop-color="#8d6730"/></linearGradient></defs>';

/** szerokie pociągnięcie suchym pędzlem, postrzępione na końcach */
export function brush(w = 900, h = 170, seed = 4, ink = '8,8,14'): string {
  const c = document.createElement('canvas'), r = mulberry(seed);
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  const edge = (y: number, k: number) => { let v = 0; for (let o = 1; o < 5; o++) v += Math.sin(y * 0.045 * o * 1.7 + k * 9 + o) / o; return v * w * 0.018; };
  for (let i = 0; i < h * 2.2; i++) {
    const y = r() * h, e = Math.abs((2 * y) / h - 1), cut = Math.pow(e, 5) * w * 0.32, wild = r() < 0.16 ? r() * w * 0.075 : 0;
    if (e > 0.93 && r() < 0.6) continue;
    const x0 = w * 0.095 + cut + edge(y, 1) + r() * w * 0.05 - wild, x1 = w * 0.905 - cut + edge(y, 2) - r() * w * 0.05 + wild, t = 1 + r() * 2.6;
    const gr = g.createLinearGradient(x0, 0, x1, 0), a = 0.34 + r() * 0.5;
    gr.addColorStop(0, `rgba(${ink},0)`); gr.addColorStop(0.03 + r() * 0.05, `rgba(${ink},${a})`); gr.addColorStop(0.9 + r() * 0.06, `rgba(${ink},${a})`); gr.addColorStop(1, `rgba(${ink},0)`);
    g.strokeStyle = gr;
    g.lineWidth = t;
    g.beginPath();
    g.moveTo(x0, y);
    g.quadraticCurveTo(w / 2, y + (r() - 0.5) * 7, x1, y + (r() - 0.5) * 4);
    g.stroke();
  }
  return c.toDataURL();
}

/** okrągła plama tuszu pod portretami i mocami */
export function blot(n = 260, seed = 9): string {
  const c = document.createElement('canvas'), r = mulberry(seed);
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.translate(n / 2, n / 2);
  for (let i = 0; i < 420; i++) {
    const a = r() * 6.283, R = n * (0.33 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7)) * Math.sqrt(r()), q = n * (0.02 + r() * 0.075);
    g.fillStyle = `rgba(8,8,14,${0.10 + r() * 0.16})`;
    g.beginPath();
    g.ellipse(Math.cos(a) * R, Math.sin(a) * R, q, q * (0.4 + r() * 0.6), a + 1.57, 0, 6.3);
    g.fill();
  }
  return c.toDataURL();
}

const LEAF = (x: number, y: number, a: number, L: number, w = 0.26) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})" d="M0 0C${L * 0.3} ${-L * w} ${L * 0.75} ${-L * w * 0.8} ${L} 0C${L * 0.7} ${L * w * 0.7} ${L * 0.3} ${L * w * 0.6} 0 0Z"/>`;

/** gałązka laurowa zamykająca pasek; ostrze po lewej */
function laurel(): string {
  let s = '<path d="M4 20L92 20" stroke="url(#g)" stroke-width="1.6"/>';
  for (let i = 0; i < 6; i++) { const x = 84 - i * 13; for (const q of [1, -1]) s += LEAF(x, 20, 180 + q * (34 - i * 3), 27 - i * 2.2, 0.17); }
  return svg(96, 40, `${GOLD_DEF}<g fill="url(#g)">${s}${LEAF(20, 20, 180, 20, 0.2)}</g>`);
}

/** narożnik z liśćmi */
function corner(): string {
  let s = '<path d="M3 118C3 52 52 3 118 3" fill="none" stroke="url(#g)" stroke-width="1.3"/><path d="M3 70C6 34 34 6 70 3" fill="none" stroke="url(#g)" stroke-width=".8"/>';
  for (let i = 0; i < 7; i++) { const t = 0.12 + i * 0.125, a = Math.PI + t * (Math.PI / 2), x = 118 + Math.cos(a) * 115, y = 118 + Math.sin(a) * 115, d = (a * 180) / Math.PI; s += LEAF(x, y, d + 128, 19 - Math.abs(i - 3) * 1.4) + LEAF(x, y, d + 48, 15 - Math.abs(i - 3)); }
  return svg(120, 120, `${GOLD_DEF}<g fill="url(#g)">${s}</g>`);
}

/** rama minimapy: pierścień z listkami i czterema gwiazdami */
function frame(): string {
  let s = '';
  for (let i = 0; i < 48; i++) { const a = (i / 48) * 360; if (i % 12 === 0) continue; const r = (a * Math.PI) / 180; s += LEAF(150 + Math.cos(r) * 132, 150 + Math.sin(r) * 132, a + (i % 2 ? 58 : -58), 13, 0.24); }
  for (let i = 0; i < 4; i++) s += `<path transform="translate(150 150) rotate(${i * 90}) translate(0 -138)" d="M0 -11L5 0L0 11L-5 0Z"/>`;
  return svg(300, 300, `${GOLD_DEF}<g fill="url(#g)">${s}</g><g fill="none" stroke="url(#g)"><circle cx="150" cy="150" r="126" stroke-width="4.5"/><circle cx="150" cy="150" r="120.5" stroke="#15110c" stroke-width="3"/><circle cx="150" cy="150" r="117.5" stroke-width="1.4"/><circle cx="150" cy="150" r="133" stroke-width="1"/></g>`);
}

/** znak gry: słońce zachodzące za rzeką */
export function emblem(): string {
  let s = '';
  for (let i = 0; i <= 24; i++) { const a = 180 + (i / 24) * 180, L = i % 2 ? 17 : i % 4 ? 27 : 38; s += `<path transform="translate(160 100) rotate(${a})" d="M50 -1.4L${50 + L} 0L50 1.4Z"/>`; }
  s += '<path d="M114 100a46 46 0 0 1 92 0Z" opacity=".95"/>';
  let l = '';
  for (let i = 0; i < 4; i++) l += `<path d="M${118 + i * 11} ${106 + i * 6}Q160 ${100 + i * 6} ${202 - i * 11} ${106 + i * 6}" fill="none" stroke="url(#g)" stroke-width="${2 - i * 0.35}"/>`;
  s += '<path d="M8 100H106M214 100H312" stroke="url(#g)" stroke-width="1.3"/><path d="M8 100l7-3.4 7 3.4-7 3.4zM312 100l-7-3.4-7 3.4 7 3.4z"/>';
  return svg(320, 130, `${GOLD_DEF}<g fill="url(#g)">${s}${l}</g>`);
}

let done = false;
export function installArt() {
  if (done) return;
  done = true;
  const st = document.documentElement.style, put = (k: string, u: string) => st.setProperty(k, `url("${u}")`);
  put('--ink', brush());
  put('--ink-wide', brush(1100, 200, 21));
  put('--blot', blot());
  put('--laurel', laurel());
  put('--corner', corner());
  put('--frame', frame());
}
