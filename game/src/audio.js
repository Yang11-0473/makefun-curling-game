// All sound is synthesised in the browser: granite rumble while a stone
// travels, a clack on contact, brush swishes while sweeping, a soft
// chime when an end is scored — and now a full broadcast crowd: a low
// arena murmur under everything, a hush as the stone is delivered, gasps
// on contact and layered cheers with applause when points land.
// No audio files, nothing to download.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambienceOn = true;
    this.rumbleGain = null;
    this.brushGain = null;
    this.crowdGain = null;
    this.crowdLevel = 0.35; // 0 hushed .. 1 roaring, eased toward target
    this.crowdTarget = 0.35;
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

    // Arena crowd bed: two detuned noise bands (murmur body + air) with a
    // slow LFO swell so the room feels alive rather than looped.
    const crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.value = 520;
    crowdFilter.Q.value = 0.45;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0;
    const crowdSource = ctx.createBufferSource();
    crowdSource.buffer = noiseBuffer;
    crowdSource.loop = true;
    crowdSource.playbackRate.value = 0.72;
    crowdSource.connect(crowdFilter).connect(this.crowdGain).connect(ctx.destination);
    crowdSource.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(crowdFilter.frequency);
    lfo.start();
  }

  // Ease the crowd bed toward a target level (0..1). Called every frame;
  // the bed ducks for deliveries and swells after big moments.
  setCrowd(target) {
    this.crowdTarget = Math.max(0, Math.min(1, target));
    if (!this.ctx || !this.crowdGain) return;
    const level = this.muted || !this.ambienceOn ? 0 : 0.012 + this.crowdTarget * 0.075;
    this.crowdGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.45);
  }

  toggleAmbience() {
    this.ambienceOn = !this.ambienceOn;
    this.setCrowd(this.crowdTarget);
    return this.ambienceOn;
  }

  // A short collective intake of breath on heavy contact.
  gasp(strength = 0.6) {
    if (!this.ctx || this.muted || !this.ambienceOn) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.playbackRate.value = 0.9;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.exponentialRampToValueAtTime(1500, t + 0.16);
    filter.frequency.exponentialRampToValueAtTime(800, t + 0.42);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05 + strength * 0.09, t + 0.13);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t, Math.random());
    source.stop(t + 0.55);
  }

  // Layered cheer: a swelling crowd roar plus dozens of randomised clap
  // pulses. Intensity 0..1, bigger for scores and match point.
  cheer(intensity = 0.6, seconds = 1.8) {
    if (!this.ctx || this.muted || !this.ambienceOn) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const roar = ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    roar.loop = true;
    roar.playbackRate.value = 0.85;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.Q.value = 0.5;
    roarFilter.frequency.setValueAtTime(650, t);
    roarFilter.frequency.exponentialRampToValueAtTime(1050, t + seconds * 0.3);
    roarFilter.frequency.exponentialRampToValueAtTime(600, t + seconds);
    const roarGain = ctx.createGain();
    const peak = 0.05 + intensity * 0.16;
    roarGain.gain.setValueAtTime(0.0001, t);
    roarGain.gain.exponentialRampToValueAtTime(peak, t + 0.22);
    roarGain.gain.setTargetAtTime(peak * 0.55, t + 0.3, seconds * 0.28);
    roarGain.gain.exponentialRampToValueAtTime(0.001, t + seconds + 0.35);
    roar.connect(roarFilter).connect(roarGain).connect(ctx.destination);
    roar.start(t, Math.random());
    roar.stop(t + seconds + 0.45);

    // Applause: short filtered noise snaps at crowd-like random offsets.
    const claps = Math.round(26 + intensity * 70);
    for (let i = 0; i < claps; i++) {
      const at = t + 0.05 + Math.pow(Math.random(), 1.4) * seconds * 0.92;
      const clap = ctx.createBufferSource();
      clap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 + Math.random() * 1600;
      bp.Q.value = 2.4;
      const g = ctx.createGain();
      const level = (0.012 + Math.random() * 0.03) * (0.5 + intensity);
      g.gain.setValueAtTime(level, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.055);
      clap.connect(bp).connect(g).connect(ctx.destination);
      clap.start(at, Math.random());
      clap.stop(at + 0.07);
    }
  }

  // Broadcast sting: the two-note channel ident over the intro card.
  sting() {
    this.blip(659.25, 0.34, 0.06);
    setTimeout(() => this.blip(987.77, 0.5, 0.065), 170);
    setTimeout(() => this.blip(1318.5, 0.62, 0.045), 380);
  }

  setTravel(speed, sweeping, sweepIntensity = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0 : Math.min(0.16, speed / 2600);
    // Brush gain pulses at stroke tempo so sound and marks move together.
    const stroke = 0.72 + 0.28 * Math.sin(t * Math.PI * 2 * 3.5);
    const brush = this.muted || !sweeping ? 0
      : (0.025 + 0.05 * Math.min(1, sweepIntensity)) * stroke;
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
    this.setCrowd(this.crowdTarget);
    return this.muted;
  }
}
