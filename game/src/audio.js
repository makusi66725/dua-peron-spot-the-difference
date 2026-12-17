export class SoundKit {
  constructor() {
    this._ctx = null;
    this._muted = false;
  }

  ensure() {
    if (!this._ctx) this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this._ctx.state === 'suspended') this._ctx.resume();
  }

  toggle() { this._muted = !this._muted; return this._muted; }

  _play(notes, type = 'sine') {
    if (this._muted || !this._ctx) return;
    const ctx = this._ctx;
    notes.forEach(([freq, start, dur, vol = 0.3]) => {
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = type; o.frequency.value = freq;
        const t = ctx.currentTime + start;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.start(t); o.stop(t + dur + 0.05);
      } catch {}
    });
  }

  found() {
    try { this.ensure(); this._play([[523, 0, 0.12], [659, 0.1, 0.15]]); } catch {}
  }

  miss() {
    try { this.ensure(); this._play([[220, 0, 0.18, 0.2]], 'sawtooth'); } catch {}
  }

  hint() {
    try { this.ensure(); this._play([[440, 0, 0.1], [440, 0.12, 0.1, 0.15]]); } catch {}
  }

  win() {
    try {
      this.ensure();
      // C5 D5 E5 G5 A5 pentatonic arpeggio
      this._play([
        [523, 0,    0.12],
        [587, 0.12, 0.12],
        [659, 0.24, 0.12],
        [784, 0.36, 0.15],
        [880, 0.48, 0.3, 0.4],
      ]);
    } catch {}
  }

  lose() {
    try {
      this.ensure();
      this._play([
        [392, 0,    0.18, 0.3],
        [330, 0.2,  0.18, 0.3],
        [277, 0.4,  0.18, 0.3],
        [220, 0.6,  0.3,  0.3],
      ], 'triangle');
    } catch {}
  }

  click() {
    try {
      this.ensure();
      this._play([[880, 0, 0.06, 0.15]]);
    } catch {}
  }
}
