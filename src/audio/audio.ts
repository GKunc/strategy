// Cały dźwięk powstaje w przeglądarce: bez plików i bez cudzych nagrań.

// localStorage bywa zablokowane (tryb prywatny, osadzona strona)
const load = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* bez zapisu */ } };

type Mood = 'menu' | 'spokoj' | 'bitwa';

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private music!: GainNode; private rev!: ConvolverNode;
  private noise!: AudioBuffer;
  private last: Record<string, number> = {};
  private timer = 0;
  private beat = 0; private nextAt = 0;
  mood: Mood = 'menu';
  nav = false; // Nawia ma mroczniejszą skalę
  volume = Number(load('zg-vol') ?? 0.7);
  musicOn = load('zg-music') !== '0';
  /** głośność zależna od odległości od kamery */
  listen = (_x: number, _z: number) => 1;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    this.sfx = c.createGain();
    this.sfx.gain.value = 0.55;
    this.sfx.connect(this.master);
    this.music = c.createGain();
    this.music.gain.value = this.musicOn ? 0.34 : 0;
    this.music.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.rev = c.createConvolver();
    const ir = c.createBuffer(2, c.sampleRate * 2.2, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); }
    this.rev.buffer = ir;
    const rg = c.createGain();
    rg.gain.value = 0.35;
    this.rev.connect(rg).connect(this.music);
    this.nextAt = c.currentTime + 0.2;
    this.timer = window.setInterval(() => this.schedule(), 120);
  }
  stop() { clearInterval(this.timer); }
  setVolume(v: number) { this.volume = v; keep('zg-vol', String(v)); if (this.ctx) this.master.gain.value = v; }
  setMusic(on: boolean) { this.musicOn = on; keep('zg-music', on ? '1' : '0'); if (this.ctx) this.music.gain.setTargetAtTime(on ? 0.34 : 0, this.ctx.currentTime, 0.3); }

  // ---------- muzyka: improwizowana, w skali modalnej ----------

  private pluck(f: number, t: number, v: number, len = 1.6) {
    const c = this.ctx!, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sawtooth';
    o.frequency.value = f; o2.frequency.value = f * 2.002;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 7, t);
    lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + len * 0.5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    const m = c.createGain();
    m.gain.value = 0.25;
    o.connect(lp); o2.connect(m).connect(lp); lp.connect(g);
    g.connect(this.music); g.connect(this.rev);
    o.start(t); o2.start(t); o.stop(t + len); o2.stop(t + len);
  }
  private drone(f: number, t: number, len: number, v: number) {
    const c = this.ctx!, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = f * 5;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + len * 0.3);
    g.gain.linearRampToValueAtTime(0, t + len);
    for (const k of [1, 1.004, 1.5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(lp); o.start(t); o.stop(t + len); }
    lp.connect(g);
    g.connect(this.music); g.connect(this.rev);
  }
  private drum(t: number, f: number, v: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f * 2.2, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g); g.connect(this.music); g.connect(this.rev);
    o.start(t); o.stop(t + 0.4);
  }
  private note = 4;
  private schedule() {
    const c = this.ctx!;
    if (c.state !== 'running') return;
    const battle = this.mood === 'bitwa';
    const step = battle ? 0.21 : 0.34;
    const root = this.nav ? 98 : 110;
    const scale = this.nav ? [0, 1, 3, 5, 7, 8, 10, 12, 13, 15] : [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
    if (this.nextAt < c.currentTime - 1) this.nextAt = c.currentTime + 0.1;
    while (this.nextAt < c.currentTime + 0.4) {
      const b = this.beat++, t = this.nextAt;
      if (b % 32 === 0) this.drone(root / 2, t, step * 34, 0.05);
      if (b % 64 === 32) this.drone((root / 2) * 1.189, t, step * 30, 0.035);
      const dens = battle ? 0.72 : this.mood === 'menu' ? 0.5 : 0.36;
      if (b % 8 === 0 || Math.random() < dens * (b % 2 ? 0.55 : 1)) {
        this.note = Math.max(0, Math.min(scale.length - 1, this.note + Math.round((Math.random() - 0.5) * 4)));
        if (b % 16 === 0) this.note = [0, 4, 7][Math.floor(Math.random() * 3)];
        this.pluck(root * 2 * Math.pow(2, scale[this.note] / 12), t, 0.13 + (b % 4 === 0 ? 0.07 : 0));
      }
      if (battle) {
        const p = [1, 0, 0, 0.5, 0, 0.6, 0.85, 0, 0.7, 0, 0.4, 0, 0.9, 0, 0.5, 0.5][b % 16];
        if (p) this.drum(t, p > 0.8 ? 52 : 74, 0.4 * p);
      } else if (b % 16 === 0) this.drum(t, 50, 0.22);
      this.nextAt += step;
    }
  }

  // ---------- efekty ----------

  private gate(key: string, ms: number) { const n = performance.now(); if (n - (this.last[key] ?? -1e9) < ms) return false; this.last[key] = n; return true; }
  private ns(t: number, len: number, type: BiquadFilterType, f0: number, f1: number, v: number, q = 1) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(t, Math.random() * 0.5, len + 0.05);
  }
  private tone(t: number, len: number, type: OscillatorType, f0: number, f1: number, v: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + Math.min(0.03, len * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.sfx);
    o.start(t); o.stop(t + len + 0.02);
  }

  play(k: string, x?: number, z?: number) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const v = x === undefined ? 1 : this.listen(x, z!);
    if (v < 0.04) return;
    const t = this.ctx.currentTime, r = Math.random();
    switch (k) {
      case 'click': this.tone(t, 0.05, 'triangle', 520, 380, 0.16); break;
      case 'order': if (this.gate(k, 80)) { this.tone(t, 0.09, 'triangle', 300, 420, 0.18); this.ns(t, 0.06, 'bandpass', 900, 600, 0.1); } break;
      case 'select': if (this.gate(k, 80)) { this.ns(t, 0.08, 'bandpass', 2400, 1500, 0.14, 3); this.tone(t, 0.07, 'triangle', 420, 420, 0.1); } break;
      case 'deny': if (this.gate(k, 150)) this.tone(t, 0.16, 'square', 150, 110, 0.08); break;
      case 'clang': if (this.gate(k, 55)) { const f = 1700 + r * 1500; this.tone(t, 0.1, 'square', f, f * 0.96, 0.028 * v); this.ns(t, 0.07, 'bandpass', 4200, 2600, 0.15 * v, 4); } break;
      case 'thud': if (this.gate(k, 70)) { this.tone(t, 0.14, 'sine', 130, 55, 0.35 * v); this.ns(t, 0.1, 'lowpass', 900, 200, 0.25 * v); } break;
      case 'arrow': if (this.gate(k, 60)) this.ns(t, 0.16, 'bandpass', 2600 + r * 900, 1100, 0.09 * v, 5); break;
      case 'stone': if (this.gate(k, 80)) { this.tone(t, 0.25, 'sine', 90, 45, 0.35 * v); this.ns(t, 0.25, 'lowpass', 700, 160, 0.3 * v); } break;
      case 'boom': if (this.gate(k, 90)) { this.tone(t, 0.55, 'sine', 95, 30, 0.75 * v); this.ns(t, 0.7, 'lowpass', 1400, 90, 0.6 * v); } break;
      case 'crash': if (this.gate(k, 200)) { this.tone(t, 0.9, 'sine', 80, 26, 0.8 * v); for (let i = 0; i < 6; i++) this.ns(t + i * 0.09 + r * 0.05, 0.25, 'bandpass', 700 + i * 160, 200, 0.42 * v, 1.4); } break;
      case 'thunder': if (this.gate(k, 60)) { this.ns(t, 0.12, 'highpass', 3000, 900, 0.5 * v); this.ns(t + 0.04, 1.8, 'lowpass', 900, 60, 0.8 * v); } break;
      case 'die': if (this.gate(k, 110)) this.ns(t, 0.2, 'bandpass', 620 - r * 200, 240, 0.2 * v, 5); break;
      case 'horn': if (this.gate(k, 900)) for (const [d, f] of [[0, 196], [0.42, 294]] as const) { this.tone(t + d, 0.85, 'sawtooth', f, f * 1.01, 0.11 * v); this.tone(t + d, 0.85, 'triangle', f / 2, f / 2, 0.2 * v); } break;
      case 'alarm': if (this.gate(k, 4000)) for (let i = 0; i < 3; i++) this.tone(t + i * 0.3, 0.5, 'triangle', 392, 388, 0.22); break;
      case 'magic': if (this.gate(k, 90)) { this.tone(t, 0.35, 'sine', 700 + r * 200, 1300, 0.12 * v); this.tone(t, 0.3, 'triangle', 350, 660, 0.08 * v); } break;
      case 'heal': for (let i = 0; i < 5; i++) this.tone(t + i * 0.07, 0.5, 'sine', 523 * Math.pow(2, [0, 3, 7, 10, 12][i] / 12), 523 * Math.pow(2, [0, 3, 7, 10, 12][i] / 12), 0.12); break;
      case 'dark': this.tone(t, 1.3, 'sawtooth', 110, 52, 0.16 * v); this.ns(t, 1.3, 'bandpass', 500, 180, 0.32 * v, 3); break;
      case 'shriek': this.tone(t, 0.8, 'sawtooth', 900, 1900, 0.07 * v); this.tone(t, 0.8, 'square', 1350, 700, 0.04 * v); this.ns(t, 0.8, 'bandpass', 2400, 3800, 0.24 * v, 7); break;
      case 'fire': if (this.gate(k, 200)) this.ns(t, 0.9, 'bandpass', 400, 900, 0.4 * v); break;
      case 'level': for (let i = 0; i < 3; i++) this.tone(t + i * 0.08, 0.35, 'triangle', 440 * Math.pow(2, [0, 5, 9][i] / 12), 440 * Math.pow(2, [0, 5, 9][i] / 12), 0.12); break;
      case 'built': this.ns(t, 0.08, 'bandpass', 1100, 700, 0.3, 3); this.ns(t + 0.13, 0.08, 'bandpass', 1200, 700, 0.3, 3); this.tone(t + 0.26, 0.4, 'triangle', 330, 330, 0.16); break;
      case 'coin': this.tone(t, 0.12, 'triangle', 1400, 1400, 0.1); this.tone(t + 0.07, 0.2, 'triangle', 1870, 1870, 0.1); break;
      case 'win': [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => this.tone(t + i * 0.2, 0.7, 'sawtooth', 196 * Math.pow(2, n / 12), 196 * Math.pow(2, n / 12), 0.1)); break;
      case 'lose': [12, 8, 7, 3, 0].forEach((n, i) => this.tone(t + i * 0.36, 1.1, 'sawtooth', 110 * Math.pow(2, n / 12), 108 * Math.pow(2, n / 12), 0.12)); break;
    }
  }
}
export const sound = new Sound();
