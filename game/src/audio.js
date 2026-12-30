// All sound is synthesised in the browser: granite rumble while a stone
// travels, a clack on contact, brush swishes while sweeping, and a soft
// chime when an end is scored. No audio files, nothing to download.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.brushGain = null;
  }

  ensureStarted() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = noiseBuffer;

    const makeLoop = (filterType, frequency, q) => {
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      return gain;
    };

    this.rumbleGain = makeLoop('lowpass', 220, 0.6);
    this.brushGain = makeLoop('bandpass', 2400, 0.8);
  }

  setTravel(speed, sweeping, sweepIntensity = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0 : Math.min(0.16, speed / 2600);
    const brush = this.muted || !sweeping ? 0 : 0.025 + 0.05 * Math.min(1, sweepIntensity);
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.brushGain.gain.setTargetAtTime(brush, t, 0.05);
  }

  uiClick() {
    this.blip(660, 0.05, 0.035);
  }

  // Soft tick the moment the charging weight enters the called band.
  bandTick() {
    this.blip(988, 0.06, 0.045);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1700;
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    const level = Math.min(0.5, 0.08 + strength / 700);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t, Math.random());
    source.stop(t + 0.16);
    // Low granite thump under the clack, scaled by impact strength.
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    const thump = ctx.createGain();
    thump.gain.setValueAtTime(Math.min(0.22, strength / 1600), t);
    thump.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(thump).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  release() {
    this.blip(320, 0.07, 0.05);
  }

  scoreChime(goodForPlayer) {
    if (!this.ctx || this.muted) return;
    const notes = goodForPlayer ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      setTimeout(() => this.blip(freq, 0.28, 0.07), i * 130);
    });
  }

  blip(freq, seconds, level) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setTravel(0, false);
    return this.muted;
  }
}
