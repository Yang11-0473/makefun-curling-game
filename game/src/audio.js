// Sound for the club sheet: a recorded audio pack supplied with the
// game (a 12-second opening cut from "Gold at the Finish Line", the
// recap theme crossfaded into a seamless loop as the match BGM —
// replays and the scorecard simply lift that same loop rather than
// restarting it — a victory stinger, granite slide and brush loops,
// tiered collision
// clacks, score chimes, and crowd gasps and cheers kept for the
// moments that earn them), shipped as Opus files in game/audio/
// and decoded with Web Audio. The single-file build inlines the
// same files as data URIs (window.__AURORA_AUDIO__). There is
// deliberately no crowd murmur bed: a club sheet is quiet between
// stones, and applause after every stone reads as noise. The UI
// click stays the original synthesised blip — it sat better than
// the recorded one.
//
// The original synthesised sounds stay as a fallback: if a file is
// missing or the browser cannot decode Opus, each event falls back
// to its synth version, so the game is never silent or broken.
//
// Mix notes: everything runs through one master gain (faded in on
// start, so entering the game never pops) into a gentle compressor
// acting as a limiter, so stacked moments cannot clip. Music sits
// on its own bus that ducks while a stone travels. The B toggle
// (crowd reactions) silences gasps and cheers. Scene changes
// crossfade, so two music tracks never overlap.

const SAMPLES = [
  'opening', 'bgm', 'victory',
  'slide', 'sweep', 'sweep-single',
  'hit-light', 'hit-light-2', 'hit-medium', 'hit-medium-2',
  'hit-heavy', 'hit-heavy-2', 'release',
  'band-tick', 'score-win', 'score-lose',
  'gasp', 'cheer',
];

const BGM_LEVEL = { menu: 0.09, match: 0.16, replay: 0.24, banner: 0.22 };

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.reactionsOn = true; // cheers/gasps only; there is no crowd bed
    this.rumbleGain = null;
    this.brushGain = null;
    this.buffers = {}; // name -> AudioBuffer, once decoded
    this.loadState = 'idle'; // idle | loading | done
    this.scene = 'menu'; // menu | match | replay | banner | over
    this.sceneOpts = {};
    this.music = null; // { name, source, gain }
    this.wasSweeping = false;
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
    this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.9, ctx.currentTime + 0.35);
    this.master.connect(comp);

    // Music bus with a duck gain: setTravel pulls it down while a
    // stone runs so slide, brush and commentary stay on top.
    this.duckGain = ctx.createGain();
    this.duckGain.gain.value = 1;
    this.duckGain.connect(this.master);

    this.noiseBuffer = makeNoiseBuffer(ctx, 2, false); // white: transients
    this.pinkBuffer = makeNoiseBuffer(ctx, 4, true); // pink: synth fallback loops

    // Synthesised travel loops run until the recorded ones decode,
    // then hand over (see adoptSampleLoops).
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
      return { source, gain };
    };
    this.synthRumble = makeLoop(this.pinkBuffer, 'lowpass', 200, 0.5);
    this.synthBrush = makeLoop(this.pinkBuffer, 'bandpass', 2100, 0.7);
    this.rumbleGain = this.synthRumble.gain;
    this.brushGain = this.synthBrush.gain;
    this.sampleLoops = false;

    this.loadSamples();
  }

  // Fetch + decode the pack. Paths resolve relative to this module
  // (game/audio/*.ogg); the single-file build pre-seeds data URIs.
  async loadSamples() {
    if (this.loadState !== 'idle') return;
    this.loadState = 'loading';
    const inline = (typeof window !== 'undefined' && window.__AURORA_AUDIO__) || {};
    await Promise.all(SAMPLES.map(async (name) => {
      try {
        const url = inline[name] || new URL(`../audio/${name}.ogg`, import.meta.url).href;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = await response.arrayBuffer();
        this.buffers[name] = await this.ctx.decodeAudioData(bytes);
      } catch {
        // Missing/undecodable sample: the synth fallback covers it.
      }
    }));
    this.loadState = 'done';
    this.adoptSampleLoops();
    this.applyScene(true, this.sceneOpts);
  }

  // Swap the synth travel loops for the recorded slide/sweep loops
  // once those buffers exist.
  adoptSampleLoops() {
    const ctx = this.ctx;
    const startLoop = (name) => {
      if (!this.buffers[name]) return null;
      const source = ctx.createBufferSource();
      source.buffer = this.buffers[name];
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(this.master);
      source.start();
      return { source, gain };
    };
    const slide = startLoop('slide');
    const sweep = startLoop('sweep');
    if (slide && sweep) {
      this.sampleLoops = true;
      const t = ctx.currentTime;
      for (const synth of [this.synthRumble, this.synthBrush]) {
        synth.gain.gain.setTargetAtTime(0, t, 0.05);
        try { synth.source.stop(t + 0.4); } catch { /* already stopped */ }
      }
      this.rumbleGain = slide.gain;
      this.brushGain = sweep.gain;
    }
  }

  // One recorded one-shot. Returns false when the sample is not
  // available so the caller can run its synth fallback.
  playSample(name, level = 0.6, rate = 1) {
    if (!this.ctx || this.muted || !this.buffers[name]) return false;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.buffers[name];
    source.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(gain).connect(this.master);
    source.start();
    return true;
  }

  // Crossfade to a music track; the previous one fades out and
  // stops, so tracks never stack. One-shots hand back to the BGM
  // loop at scene level when they finish (except after the match).
  playMusic(name, { loop = false, level = 0.4, fade = 0.9 } = {}) {
    if (!this.ctx || !this.buffers[name]) return false;
    if (this.music && this.music.name === name && loop) {
      this.music.gain.gain.setTargetAtTime(level, this.ctx.currentTime, fade / 3);
      return true;
    }
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (this.music) {
      const old = this.music;
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setTargetAtTime(0, t, fade / 3);
      try { old.source.stop(t + fade + 0.2); } catch { /* already stopped */ }
    }
    const source = ctx.createBufferSource();
    source.buffer = this.buffers[name];
    source.loop = loop;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + fade);
    source.connect(gain).connect(this.duckGain);
    const track = { name, source, gain };
    source.onended = () => {
      if (this.music !== track || loop) return;
      this.music = null;
      if (this.scene === 'over') return; // let the hall go quiet
      const bgm = BGM_LEVEL[this.scene] ?? BGM_LEVEL.match;
      this.playMusic('bgm', { loop: true, level: bgm, fade: 1.4 });
    };
    source.start();
    this.music = track;
    return true;
  }

  stopMusic(fade = 0.8) {
    if (!this.ctx || !this.music) return;
    const t = this.ctx.currentTime;
    const old = this.music;
    this.music = null;
    old.gain.gain.cancelScheduledValues(t);
    old.gain.gain.setTargetAtTime(0, t, fade / 3);
    try { old.source.stop(t + fade + 0.2); } catch { /* already stopped */ }
  }

  // Scene drives the music. Called on menu/match/replay/
  // scorecard/final transitions; safe to call repeatedly.
  setScene(scene, opts = {}) {
    this.scene = scene;
    this.sceneOpts = opts;
    if (this.ctx && this.loadState === 'done') this.applyScene(false, opts);
  }

  applyScene(firstLoad, opts = {}) {
    if (!this.ctx) return;
    if (this.scene === 'menu') {
      // Opening ident on first arrival, BGM under it afterwards.
      if (firstLoad && !this.music) {
        if (!this.playMusic('opening', { level: 0.5, fade: 0.4 })) {
          this.playMusic('bgm', { loop: true, level: BGM_LEVEL.menu });
        }
      } else if (!this.music || this.music.name === 'bgm') {
        this.playMusic('bgm', { loop: true, level: BGM_LEVEL.menu });
      }
    } else if (this.scene === 'match') {
      this.playMusic('bgm', { loop: true, level: BGM_LEVEL.match, fade: 1.1 });
    } else if (this.scene === 'replay') {
      // The recap theme is the BGM now: lift the loop, never restart it.
      this.playMusic('bgm', { loop: true, level: BGM_LEVEL.replay, fade: 0.5 });
    } else if (this.scene === 'banner' || this.scene === 'over') {
      // Player took the end (or the match): victory stinger.
      // Otherwise the BGM loop lifts a little under the scorecard.
      if (opts.playerScored) {
        this.playMusic('victory', { level: 0.48, fade: 0.6 });
      } else {
        this.playMusic('bgm', { loop: true, level: BGM_LEVEL.banner, fade: 0.6 });
      }
    }
  }

  // Crowd reactions (cheers, gasps) on/off. No bed to duck:
  // between events the rink is silent either way.
  toggleReactions() {
    this.reactionsOn = !this.reactionsOn;
    return this.reactionsOn;
  }

  // A short collective intake of breath on heavy contact.
  gasp(strength = 0.6) {
    if (!this.ctx || this.muted || !this.reactionsOn) return;
    if (this.playSample('gasp', 0.26 + strength * 0.34)) return;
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

  // Cheers and applause. Intensity 0..1, bigger for scores.
  cheer(intensity = 0.6, seconds = 1.8) {
    if (!this.ctx || this.muted || !this.reactionsOn) return;
    if (this.playSample('cheer', 0.2 + intensity * 0.4)) return;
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

  // Broadcast sting, kept as the no-sample fallback ident.
  sting() {
    if (this.buffers.opening) return; // recorded ident covers it
    this.blip(659.25, 0.34, 0.045);
    setTimeout(() => this.blip(987.77, 0.5, 0.05), 170);
    setTimeout(() => this.blip(1318.5, 0.62, 0.035), 380);
  }

  setTravel(speed, sweeping, sweepIntensity = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.sampleLoops) {
      // Recorded loops: slide follows stone speed, brush loop is
      // already pulsed at the 3.5 Hz stroke tempo.
      const rumble = this.muted ? 0 : Math.min(0.55, speed / 650);
      const brush = this.muted || !sweeping ? 0
        : 0.18 + 0.42 * Math.min(1, sweepIntensity);
      this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
      this.brushGain.gain.setTargetAtTime(brush, t, 0.05);
      if (sweeping && !this.wasSweeping) this.playSample('sweep-single', 0.4);
    } else {
      // Synth fallback gains (pink noise sits lower than it looks).
      const rumble = this.muted ? 0 : Math.min(0.05, speed / 9000);
      const stroke = 0.72 + 0.28 * Math.sin(t * Math.PI * 2 * 3.5);
      const brush = this.muted || !sweeping ? 0
        : (0.025 + 0.055 * Math.min(1, sweepIntensity)) * stroke;
      this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
      this.brushGain.gain.setTargetAtTime(brush, t, 0.05);
    }
    this.wasSweeping = sweeping;
    // Duck the music bus while a stone is running.
    if (this.duckGain) {
      this.duckGain.gain.setTargetAtTime(speed > 40 ? 0.55 : 1, t, 0.25);
    }
  }

  uiClick() {
    // The original synth click, kept over the recorded one.
    this.blip(660, 0.05, 0.03);
  }

  // Tick the moment the charging weight enters the called band.
  bandTick() {
    if (!this.playSample('band-tick', 0.55)) this.blip(988, 0.06, 0.04);
  }

  // Granite contact, tiered by impact strength.
  clack(strength) {
    if (!this.ctx || this.muted) return;
    const tier = strength < 120 ? 'hit-light'
      : strength < 215 ? 'hit-medium' : 'hit-heavy';
    // Two recorded variants per tier, alternating so repeated
    // contact never sounds like the same sample on a loop.
    this.clackFlip = !this.clackFlip;
    const variant = this.clackFlip ? tier : `${tier}-2`;
    const level = Math.min(0.95, 0.35 + strength / 420);
    if (this.playSample(variant, level, 0.96 + Math.random() * 0.08)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1600;
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    const synthLevel = Math.min(0.3, 0.05 + strength / 1100);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(synthLevel, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t, Math.random());
    source.stop(t + 0.16);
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
    if (!this.playSample('release', 0.6)) this.blip(320, 0.07, 0.045);
  }

  scoreChime(goodForPlayer) {
    if (!this.ctx || this.muted) return;
    if (this.playSample(goodForPlayer ? 'score-win' : 'score-lose', 0.55)) return;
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
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(
        this.muted ? 0 : 0.9, this.ctx.currentTime, 0.06);
    }
    if (this.muted) this.setTravel(0, false);
    return this.muted;
  }
}

// Noise buffer with a crossfaded loop wrap, for the synth fallback.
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
