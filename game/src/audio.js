// All sound in Embervale is synthesised with Web Audio: no audio files,
// no network. Short blips for pickups, a woody knock for chopping, a low
// sawtooth growl for duskhounds, and a soft wind bed that never stops.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.windNodes = null;
  }

  // Browsers only let audio start after a gesture; call from the first
  // click or keypress, then everything else just plays.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startWind();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  // A looping breath of wind: filtered noise, slowly swelling and fading.
  startWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
    this.windNodes = { src, lfo };
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  noiseBurst(dur, filterFreq, vol) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  chop() { this.noiseBurst(0.09, 900, 0.5); this.tone(140, 0.08, 'triangle', 0.25, 70); }
  pickup() { this.tone(660, 0.09, 'sine', 0.22, 990); }
  craft() { this.tone(520, 0.12, 'triangle', 0.22); setTimeout(() => this.tone(780, 0.16, 'triangle', 0.22), 110); }
  eat() { this.tone(300, 0.1, 'sine', 0.2, 420); setTimeout(() => this.tone(360, 0.12, 'sine', 0.18, 480), 120); }
  hurt() { this.tone(220, 0.25, 'sawtooth', 0.25, 90); }
  wolfDie() { this.tone(180, 0.4, 'sawtooth', 0.2, 50); }
  growl() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(65, ctx.currentTime);
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 9;
    const wobbleGain = ctx.createGain();
    wobbleGain.gain.value = 18;
    wobble.connect(wobbleGain);
    wobbleGain.connect(osc.frequency);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    wobble.start();
    osc.stop(ctx.currentTime + 1);
    wobble.stop(ctx.currentTime + 1);
  }
  dawnChime() { this.tone(523, 0.5, 'sine', 0.18); setTimeout(() => this.tone(784, 0.7, 'sine', 0.16), 180); }
  nightChime() { this.tone(392, 0.5, 'sine', 0.16); setTimeout(() => this.tone(262, 0.8, 'sine', 0.15), 200); }
  fireCrackle() { this.noiseBurst(0.05, 2400, 0.12); }
}
