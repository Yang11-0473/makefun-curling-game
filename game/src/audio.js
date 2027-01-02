// All sound is synthesised in the browser: granite rumble while a stone
// travels, a clack on contact, brush swishes while sweeping, a soft
// chime when an end is scored — and a broadcast crowd: a low arena
// murmur under everything, a hush as the stone is delivered, gasps
// on contact and layered cheers with applause when points land.
// No audio files, nothing to download.
//
// Mix notes: everything runs through one master gain (faded in on
// start, so entering the game never pops) into a gentle compressor
// acting as a limiter, so stacked moments cannot clip. The beds
// (crowd, rumble, roar) use pink noise, not white: white noise
// through a bandpass reads as hiss/static, pink reads as a room.
// Loop buffers are crossfaded at the wrap so the loop point does
// not click, and every one-shot gets a few-ms attack ramp for the
// same reason.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambienceOn = true;
    this.rumbleGain = null;
    this.brushGain = null;
    this.crowdGain = null;
    this.crowdLevel = 0.35; // 0 hushed .. 1 roaring, eased toward target
    this.crowdTarget = 0.35;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    if (ctx.state === 'suspended') ctx.resume();

    // Master chain: fade-in gain -> compressor/limiter -> speakers.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.24;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.setValueAtTime(0, ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.35);
    this.master.connect(comp);

    this.noiseBuffer = makeNoiseBuffer(ctx, 2, false); // white: transients
    this.pinkBuffer = makeNoiseBuffer(ctx, 4, true); // pink: beds

    const makeLoop = (buffer, filterType, frequency, q) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.master);
      source.start();
      return gain;
    };

    this.rumbleGain = makeLoop(this.pinkBuffer, 'lowpass', 200, 0.5);
    this.brushGain = makeLoop(this.pinkBuffer, 'bandpass', 2100, 0.7);

    // Arena crowd bed: pink noise under a low ceiling, with a slow
    // LFO breathing on the filter so the room feels alive rather
    // than looped. Kept well under the play sounds — it is a murmur
    // you notice only when it ducks or swells.
    const crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'lowpass';
    crowdFilter.frequency.value = 620;
    crowdFilter.Q.value = 0.4;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0;
    const crowdSource = ctx.createBufferSource();
    crowdSource.buffer = this.pinkBuffer;
    crowdSource.loop = true;
    crowdSource.playbackRate.value = 0.8;
    crowdSource.connect(crowdFilter).connect(this.crowdGain).connect(this.master);
    crowdSource.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain).connect(crowdFilter.frequency);
    lfo.start();
  }

  // Ease the crowd bed toward a target level (0..1). Called every frame;
  // the bed ducks for deliveries and swells after big moments. No
  // floor: a hushed arena is actually silent, not a faint hiss.
  setCrowd(target) {
    this.crowdTarget = Math.max(0, Math.min(1, target));
    if (!this.ctx || !this.crowdGain) return;
    const level = this.muted || !this.ambienceOn
      ? 0
      : Math.pow(this.crowdTarget, 1.3) * 0.05;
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
    source.buffer = this.pinkBuffer;
    source.playbackRate.value = 0.9;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(650, t);
    filter.frequency.exponentialRampToValueAtTime(1300, t + 0.16);
    filter.frequency.exponentialRampToValueAtTime(750, t + 0.42);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.02 + strength * 0.04, t + 0.13);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t, Math.random() * 3);
    source.stop(t + 0.55);
  }

  // Layered cheer: a swelling crowd roar plus randomised clap
  // pulses. Intensity 0..1, bigger for scores and match point.
  cheer(intensity = 0.6, seconds = 1.8) {
    if (!this.ctx || this.muted || !this.ambienceOn) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const roar = ctx.createBufferSource();
    roar.buffer = this.pinkBuffer;
    roar.loop = true;
    roar.playbackRate.value = 0.85;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.Q.value = 0.45;
    roarFilter.frequency.setValueAtTime(520, t);
    roarFilter.frequency.exponentialRampToValueAtTime(840, t + seconds * 0.3);
    roarFilter.frequency.exponentialRampToValueAtTime(500, t + seconds);
    const roarGain = ctx.createGain();
    const peak = 0.025 + intensity * 0.085;
    roarGain.gain.setValueAtTime(0.0001, t);
    roarGain.gain.exponentialRampToValueAtTime(peak, t + 0.25);
    roarGain.gain.setTargetAtTime(peak * 0.55, t + 0.32, seconds * 0.28);
    roarGain.gain.exponentialRampToValueAtTime(0.001, t + seconds + 0.35);
    roar.connect(roarFilter).connect(roarGain).connect(this.master);
    roar.start(t, Math.random() * 3);
    roar.stop(t + seconds + 0.45);

    // Applause: short filtered noise snaps at crowd-like random
    // offsets, each with a soft attack so a clap never clicks.
    const claps = Math.round(16 + intensity * 44);
    for (let i = 0; i < claps; i++) {
      const at = t + 0.05 + Math.pow(Math.random(), 1.4) * seconds * 0.92;
      const clap = ctx.createBufferSource();
      clap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1300 + Math.random() * 1400;
      bp.Q.value = 1.8;
      const g = ctx.createGain();
      const level = (0.006 + Math.random() * 0.016) * (0.5 + intensity);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(level, at + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.055);
      clap.connect(bp).connect(g).connect(this.master);
      clap.start(at, Math.random());
      clap.stop(at + 0.07);
    }
  }

  // Broadcast sting: the two-note channel ident over the intro card.
  sting() {
    this.blip(659.25, 0.34, 0.045);
    setTimeout(() => this.blip(987.77, 0.5, 0.05), 170);
    setTimeout(() => this.blip(1318.5, 0.62, 0.035), 380);
  }

  setTravel(speed, sweeping, sweepIntensity = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Pink noise carries far more low-end energy than the white
    // noise this replaced, so these gains sit lower than they look.
    const rumble = this.muted ? 0 : Math.min(0.05, speed / 9000);
    // Brush gain pulses at stroke tempo so sound and marks move together.
    const stroke = 0.72 + 0.28 * Math.sin(t * Math.PI * 2 * 3.5);
    const brush = this.muted || !sweeping ? 0
      : (0.025 + 0.055 * Math.min(1, sweepIntensity)) * stroke;
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.brushGain.gain.setTargetAtTime(brush, t, 0.05);
  }

  uiClick() {
    this.blip(660, 0.05, 0.03);
  }

  // Soft tick the moment the charging weight enters the called band.
  bandTick() {
    this.blip(988, 0.06, 0.04);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1600;
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    const level = Math.min(0.3, 0.05 + strength / 1100);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t, Math.random());
    source.stop(t + 0.16);
    // Low granite thump under the clack, scaled by impact strength.
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    const thump = ctx.createGain();
    thump.gain.setValueAtTime(0.0001, t);
    thump.gain.exponentialRampToValueAtTime(
      Math.max(0.001, Math.min(0.14, strength / 2200)), t + 0.004);
    thump.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(thump).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  release() {
    this.blip(320, 0.07, 0.045);
  }

  scoreChime(goodForPlayer) {
    if (!this.ctx || this.muted) return;
    const notes = goodForPlayer ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      setTimeout(() => this.blip(freq, 0.28, 0.055), i * 130);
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
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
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

// Noise buffer with a crossfaded loop wrap: generate a little extra
// tail and blend it over the head, so looping never clicks. Pink
// noise via the Paul Kellet filter bank, peak-normalised.
function makeNoiseBuffer(ctx, seconds, pink) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const fade = Math.floor(rate * 0.25);
  const raw = new Float32Array(length + fade);
  if (pink) {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      raw[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
    }
  } else {
    for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1;
  }
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < length; i++) {
    let v = raw[i];
    if (i < fade) {
      const m = i / fade;
      v = v * m + raw[length + i] * (1 - m);
    }
    data[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  if (peak > 0) {
    const norm = 0.9 / peak;
    for (let i = 0; i < length; i++) data[i] *= norm;
  }
  return buffer;
}
