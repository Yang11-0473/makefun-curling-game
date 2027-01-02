// Aurora Sheet match controller: turn order, delivery input, sweeping,
// the North End skip's turns, end scoring and the hammer, all wired to the
// physics, AI, renderer and synth audio modules.

import { DIFFICULTIES, ENDS_IN_MATCH, HOUSE, SHEET, SHOT_PRESETS, STONES_PER_TEAM, TEAMS, VIEW, powerToSpeed } from './config.js';
import { anyMoving, cloneStone, makeStone, scoreEnd, stepStones, stoneSpeed, stoppingDistance } from './physics.js';
import { chooseAiShot } from './ai.js';
import { difficultyButtonRect, drawScene, iconButtonRect, playButtonRect, presetButtonRect } from './render.js';
import { RinkAudio } from './audio.js';
import { CommentaryBooth } from './commentary.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
if (!ctx) document.getElementById('fallback').hidden = false;

// Crisp on HiDPI displays: back the canvas at device resolution while all
// game logic stays in the fixed 1280x720 logical space.
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const audio = new RinkAudio();
const booth = new CommentaryBooth();

const state = {
  phase: 'menu', // menu | aim | charging | sliding | aiAim | settling | banner | over
  stones: [],
  end: 1,
  scores: [0, 0],
  endScores: [],
  hammer: 0,
  turnTeam: 1,
  thrown: [0, 0],
  currentStone: null,
  travellingStone: null,
  aimAngle: 0,
  aimPath: [],
  preset: 1,
  spin: 0.75,
  power: 0,
  chargeDirection: 1,
  sweeping: false,
  sweepIntensity: 0,
  difficulty: 1,
  paused: false,
  showHelp: false,
  muted: false,
  shake: 0,
  flashes: [],
  bannerAge: 0,
  tutorialStep: 0,
  aimContact: null,
  inBand: false,
  brushMarks: [],
  particles: [],
  countingIds: new Set(),
  headline: 'Tuesday league, sheet 3',
  instruction: 'Pick the opposition, then play the match.',
  banner: null,
  aiShot: null,
  phaseTimer: 0,
  fastForward: false,
  // Broadcast package state: commentary strap, director camera, replay.
  commentary: null,
  voiceOn: false,
  ambienceOn: true,
  difficultyName: 'CLUB NIGHT',
  camera: { x: 640, y: 350, zoom: 1 },
  // Broadcast bars: 1 = expanded (cover / scorecard), 0 = slim strips
  // while a stone is being aimed or travelling. Eased in frame().
  chrome: 1,
  replay: { active: false, age: 0, duration: 2.6, frames: [], focusIndex: 0 },
  recording: null,
  shotStats: null,
  mouse: { x: 1032, y: 350, down: false, wiggle: 0, lastX: 0, lastDirection: 0 },
  keys: new Set(),
};

// Put a commentary line on the lower-third strap, tinted by team.
function say(event, tag, vars = {}, ttl = 4.2, team = null) {
  const line = booth.say(event, tag, vars, ttl);
  if (line) {
    line.accent = team === null ? '#b08a4f' : TEAMS[team].colour;
    state.commentary = line;
  }
  return line;
}

function resetMatch() {
  state.end = 1;
  state.scores = [0, 0];
  state.endScores = [];
  state.paused = false;
  state.tutorialStep = 0;
  state.difficultyName = DIFFICULTIES[state.difficulty].name;
  state.replay.active = false;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  audio.ensureStarted();
  audio.sting();
  audio.cheer(0.45, 1.6);
  startEnd();
  say('matchStart', 'Sheet 3 · 比赛开始', {}, 5);
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.brushMarks = [];
  state.countingIds = new Set();
  state.banner = null;
  state.turnTeam = 1 - state.hammer; // hammer team throws last
  if (state.end > 1) {
    say('endStart', `END ${state.end} · 第 ${state.end} 局`, { end: state.end }, 4);
  }
  beginTurn();
}

function beginTurn() {
  const team = state.turnTeam;
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.number = state.thrown[team] + 1; // club stones are numbered 1-8
  state.stones.push(stone);
  state.currentStone = stone;
  state.travellingStone = null;
  state.touchAimSet = false;
  state.power = 0;
  state.sweeping = false;
  updateCounting();

  if (TEAMS[team].human) {
    state.phase = 'aim';
    state.aimAngle = Math.atan2(state.mouse.y - SHEET.centreY, state.mouse.x - SHEET.hackX);
    state.headline = `${TEAMS[team].name} to throw — stone ${state.thrown[team] + 1} of ${STONES_PER_TEAM}`;
    state.instruction = state.tutorialStep === 0
      ? '① Mouse aims — the line bends with the turn.'
      : 'Aim, pick a shot, hold SPACE for weight.';
    refreshAimPath(SHOT_PRESETS[state.preset].power);
    if (state.thrown[team] === 0 && state.end > 1) {
      say('playerTurn', 'Mill Road · 蓝队投壶', {}, 3.6, team);
    }
  } else {
    const stonesLeft = STONES_PER_TEAM - state.thrown[team];
    const level = DIFFICULTIES[state.difficulty];
    state.aiShot = chooseAiShot(state.stones.filter((s) => s !== stone), team, stonesLeft, state.hammer === team, level.wobble);
    state.phase = 'aiAim';
    state.phaseTimer = level.aimTime;
    state.aimAngle = state.aiShot.angle;
    state.spin = state.aiShot.spin;
    state.headline = `North End calls a ${state.aiShot.label}`;
    state.instruction = 'Watch the line they take.';
    refreshAimPath(state.aiShot.power);
    if (state.thrown[team] === 0 && state.end > 1) {
      say('aiTurn', 'North End · 红队投壶', {}, 3.6, team);
    }
  }
}

function refreshAimPath(power) {
  if (!state.currentStone) return;
  const sim = state.stones.filter((s) => s !== state.currentStone && !s.out).map(cloneStone);
  const ghost = cloneStone(state.currentStone);
  const speed = powerToSpeed(power);
  ghost.vx = Math.cos(state.aimAngle) * speed;
  ghost.vy = Math.sin(state.aimAngle) * speed;
  ghost.spin = state.spin;
  ghost.moving = true;
  ghost.delivered = true;
  sim.push(ghost);
  const path = [];
  const events = [];
  state.aimContact = null;
  for (let t = 0; t < 60 * 12 && anyMoving(sim); t++) {
    stepStones(sim, 1 / 60, false, events);
    if (!state.aimContact) {
      const hit = events.find((e) => e.type === 'hit');
      if (hit) state.aimContact = { x: hit.x, y: hit.y };
    }
    events.length = 0;
    if (t % 5 === 0) path.push({ x: ghost.x, y: ghost.y });
    if (ghost.out) break;
  }
  path.push({ x: ghost.x, y: ghost.y });
  state.aimPath = path;
}

function deliver(angle, power, spin) {
  const stone = state.currentStone;
  const speed = powerToSpeed(power);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  state.thrown[stone.team]++;
  state.travellingStone = stone;
  state.currentStone = null;
  state.phase = 'sliding';
  state.power = 0;
  state.aimPath = [];
  // Director records every shot so a big hit can be replayed in slow-mo.
  state.recording = { frames: [], timer: 0, focusId: stone.id };
  state.shotStats = {
    team: stone.team, maxHit: 0, takeout: false, sweptHard: false,
    preset: state.preset, hitCommentaryAt: 0,
  };
  audio.ensureStarted();
  audio.release();
  audio.setCrowd(0.12); // arena holds its breath for the delivery
  say('deliver', TEAMS[stone.team].human ? 'Mill Road · 出手' : 'North End · 出手', {}, 3.2, stone.team);
  const mine = TEAMS[stone.team].human;
  state.headline = mine ? 'Stone away' : 'North End stone travelling';
  state.instruction = mine
    ? (state.tutorialStep < 3
      ? '③ Sweep: wiggle mouse / hold S — farther and straighter.'
      : 'Wiggle mouse or hold S to sweep.')
    : 'Their sweepers judge the weight.';
  if (mine && state.tutorialStep < 3) state.tutorialStep = 3;
}

// After a stone rests: commentary verdict, crowd reaction, and a replay
// cut if the shot was heavy enough to deserve one.
function evaluateShot() {
  const stats = state.shotStats;
  const stone = state.travellingStone;
  if (!stats || !stone) return false;
  const dist = Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
  const counting = state.countingIds.has(stone.id);
  if (stats.takeout) {
    say('takeout', 'Takeout · 击打', {}, 4.4, stats.team);
    audio.cheer(0.85, 2.2);
  } else if (!stone.out && dist <= 46) {
    say('drawGood', 'Shot rock · 最佳位置', {}, 4.2, stats.team);
    audio.cheer(0.65, 1.8);
  } else if (!stone.out && stone.x > SHEET.hogFarX && stone.x < HOUSE.x - HOUSE.rings[0]) {
    say('guard', 'Guard · 保护壶', {}, 3.6, stats.team);
    audio.cheer(0.3, 1.1);
  } else if (stone.out) {
    say('miss', 'Out of play · 出界', {}, 3.6, stats.team);
    audio.gasp(0.45);
  } else if (counting) {
    audio.cheer(0.4, 1.2);
  }
  const replayWorthy = stats.maxHit >= 215 || stats.takeout;
  if (replayWorthy && state.recording && state.recording.frames.length > 8) {
    const frames = state.recording.frames;
    const focusIndex = Math.max(0, frames[0].findIndex((s) => s.id === state.recording.focusId));
    state.replay = {
      active: true, age: 0, duration: 2.7, frames, focusIndex,
    };
    state.phase = 'replay';
    say('replay', 'Replay · 回放', {}, 2.6, stats.team);
    return true;
  }
  return false;
}

function finishStone() {
  state.travellingStone = null;
  state.sweeping = false;
  audio.setTravel(0, false);
  updateCounting();
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (totalThrown >= STONES_PER_TEAM * 2) {
    finishEnd();
    return;
  }
  state.turnTeam = 1 - state.turnTeam;
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const endScore = [0, 0];
  if (result.team >= 0) {
    endScore[result.team] = result.points;
    state.scores[result.team] += result.points;
    // Hammer passes to the team that did not score; a blank end keeps it.
    state.hammer = 1 - result.team;
  }
  state.endScores.push(endScore);
  state.countingIds = new Set(result.counting.map((s) => s.id));
  audio.scoreChime(result.team === 0);
  const matchOverEarly = state.end >= ENDS_IN_MATCH;
  if (matchOverEarly) {
    say('matchEnd', 'Match over · 终场', {}, 6);
    audio.cheer(1, 3.4);
    audio.sting();
  } else if (result.team >= 0) {
    say('score', `End ${state.end} · 本局得分`,
      { team: TEAMS[result.team].name, points: result.points }, 5, result.team);
    audio.cheer(Math.min(1, 0.45 + result.points * 0.18), 2.4);
  } else {
    say('blank', `End ${state.end} · 空局`, {}, 4.4);
    audio.cheer(0.25, 1.2);
  }

  const matchOver = state.end >= ENDS_IN_MATCH;
  const title = result.team < 0
    ? `End ${state.end}: blank end`
    : `End ${state.end}: ${TEAMS[result.team].name} scores ${result.points}`;
  const lines = [
    `Mill Road ${state.scores[0]} — ${state.scores[1]} North End`,
    matchOver ? matchVerdict() : `Hammer next end: ${TEAMS[state.hammer].name}. Click or press space to continue.`,
  ];
  if (matchOver) lines.push('Click or press space for a rematch.');
  state.banner = { title, lines, team: result.team, points: result.points };
  state.bannerAge = 0;
  state.phase = matchOver ? 'over' : 'banner';
  state.headline = title;
  state.instruction = matchOver ? 'Click or space for a rematch.' : 'Click or space to continue.';
}

function matchVerdict() {
  if (state.scores[0] > state.scores[1]) return 'Mill Road takes it. Two points in the league table.';
  if (state.scores[1] > state.scores[0]) return 'North End takes it. They were steadier on draw weight.';
  return 'Tied. The league splits the points.';
}

function updateCounting() {
  const result = scoreEnd(state.stones);
  state.countingIds = new Set(result.counting.map((s) => s.id));
}

// ---- input ---------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.width / rect.width),
    y: (event.clientY - rect.top) * (VIEW.height / rect.height),
  };
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w &&
    point.y >= rect.y && point.y <= rect.y + rect.h;
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  const dx = point.x - state.mouse.lastX;
  const direction = Math.sign(dx);
  if (direction !== 0 && state.mouse.lastDirection !== 0 && direction !== state.mouse.lastDirection) {
    state.mouse.wiggle = Math.min(1, state.mouse.wiggle + Math.abs(dx) / 90);
  }
  if (direction !== 0) state.mouse.lastDirection = direction;
  state.mouse.lastX = point.x;
  state.mouse.x = point.x;
  state.mouse.y = point.y;

  if (state.phase === 'aim') {
    const raw = Math.atan2(point.y - SHEET.centreY, Math.max(60, point.x - SHEET.hackX));
    state.aimAngle = Math.max(-0.20, Math.min(0.20, raw));
    refreshAimPath(SHOT_PRESETS[state.preset].power);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  audio.ensureStarted();
  const point = canvasPoint(event);
  state.mouse.down = true;
  // Corner icons work in every phase: sound, pause, help.
  for (const [index, action] of ['sound', 'voice', 'pause', 'help'].entries()) {
    if (inside(point, iconButtonRect(index))) {
      if (action === 'sound') state.muted = audio.toggleMute();
      if (action === 'voice') {
        state.voiceOn = booth.setVoice(!state.voiceOn);
        state.instruction = state.voiceOn ? 'Spoken commentary on (V).' : 'Spoken commentary off.';
      }
      if (action === 'pause' && state.phase !== 'menu') state.paused = !state.paused;
      if (action === 'help') state.showHelp = !state.showHelp;
      audio.uiClick();
      return;
    }
  }
  if (state.showHelp) { state.showHelp = false; return; }
  if (state.paused) return;
  if (state.phase === 'replay') {
    state.replay.active = false;
    finishStone();
    return;
  }
  if (state.phase === 'menu') {
    for (let i = 0; i < DIFFICULTIES.length; i++) {
      if (inside(point, difficultyButtonRect(i))) {
        state.difficulty = i;
        state.difficultyName = DIFFICULTIES[i].name;
        audio.uiClick();
        return;
      }
    }
    if (inside(point, playButtonRect())) {
      audio.uiClick();
      resetMatch();
    }
    return;
  }
  if (state.phase === 'banner') {
    state.end++;
    startEnd();
    return;
  }
  if (state.phase === 'over') {
    resetMatch();
    return;
  }
  if (state.phase === 'aim') {
    for (let i = 0; i < SHOT_PRESETS.length; i++) {
      if (inside(point, presetButtonRect(i))) {
        state.preset = i;
        refreshAimPath(SHOT_PRESETS[i].power);
        return;
      }
    }
    // Touch: the first drag only aims (there is no hover to aim with),
    // the next press-and-hold charges the weight.
    if (event.pointerType === 'touch' && !state.touchAimSet) {
      state.touchAimSet = true;
      state.instruction = 'Line set. Press and hold to charge, release to deliver.';
      return;
    }
    startCharging();
  }
});

window.addEventListener('pointerup', () => {
  state.mouse.down = false;
  if (state.phase === 'charging') {
    deliver(state.aimAngle, state.power, state.spin);
  }
});

function startCharging() {
  if (state.phase !== 'aim') return;
  state.phase = 'charging';
  state.power = 0.04;
  state.chargeDirection = 1;
  state.inBand = false;
  state.headline = 'Weight charging — release to deliver';
  state.instruction = state.tutorialStep === 0
    ? '② Release inside the marked band for the called weight.'
    : 'Release in the marked band.';
  if (state.tutorialStep === 0) state.tutorialStep = 1;
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  state.keys.add(key);
  audio.ensureStarted();

  if (key === 'm') {
    state.muted = audio.toggleMute();
    state.instruction = state.muted ? 'Sound off. Press M to unmute.' : 'Sound on.';
    return;
  }
  if (key === 'v') {
    state.voiceOn = booth.setVoice(!state.voiceOn);
    state.instruction = state.voiceOn
      ? 'Spoken commentary on. Subtitles stay either way.'
      : 'Spoken commentary off.';
    return;
  }
  if (key === 'b') {
    state.ambienceOn = audio.toggleAmbience();
    state.instruction = state.ambienceOn ? 'Crowd ambience on (B).' : 'Crowd ambience off.';
    return;
  }
  if (state.phase === 'replay' && (key === ' ' || key === 'enter')) {
    state.replay.active = false;
    finishStone();
    return;
  }
  if (key === 'h' || key === '?') {
    state.showHelp = !state.showHelp;
    return;
  }
  if (state.showHelp) { state.showHelp = false; return; }
  if (key === 'p' || key === 'escape') {
    if (state.phase !== 'menu') state.paused = !state.paused;
    return;
  }
  if (key === 'r' && state.phase !== 'menu') {
    resetMatch();
    return;
  }
  if (state.paused) return;
  if (key === 'f') {
    state.fastForward = !state.fastForward;
    state.instruction = state.fastForward ? 'Fast-forward on (F).' : 'Fast-forward off.';
    return;
  }
  if (state.phase === 'menu' && (key === ' ' || key === 'enter')) {
    resetMatch();
    return;
  }
  if (state.phase === 'banner' && (key === ' ' || key === 'enter')) {
    state.end++;
    startEnd();
    return;
  }
  if (state.phase === 'over' && (key === ' ' || key === 'enter')) {
    resetMatch();
    return;
  }
  if (state.phase !== 'aim' && state.phase !== 'charging') return;

  if (key === '1' || key === '2' || key === '3') {
    state.preset = Number(key) - 1;
    if (state.phase === 'aim') refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if (key === 'q') {
    state.spin = -0.75;
    if (state.phase === 'aim') refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if (key === 'e') {
    state.spin = 0.75;
    if (state.phase === 'aim') refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if (key === 'arrowleft' || key === 'a') {
    state.aimAngle = Math.max(-0.20, state.aimAngle - 0.004);
    if (state.phase === 'aim') refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if (key === 'arrowright' || key === 'd') {
    state.aimAngle = Math.min(0.20, state.aimAngle + 0.004);
    if (state.phase === 'aim') refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if (key === ' ' && state.phase === 'aim') {
    startCharging();
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  state.keys.delete(key);
  if (key === ' ' && state.phase === 'charging') {
    deliver(state.aimAngle, state.power, state.spin);
  }
});

// ---- per-frame update ----------------------------------------------------

function spawnHitParticles(event) {
  const count = Math.min(18, 5 + Math.round(event.strength / 26));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 26 + Math.random() * 90;
    state.particles.push({
      x: event.x, y: event.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: 1.4 + Math.random() * 2.4, life: 1,
    });
  }
}

function updateSliding(dt) {
  const stone = state.travellingStone;
  const mine = stone && TEAMS[stone.team].human;
  state.mouse.wiggle = Math.max(0, state.mouse.wiggle - dt * 1.7);
  if (mine) {
    state.sweeping = state.keys.has('s') || state.mouse.wiggle > 0.22;
    // Sweep strength follows how hard the mouse works; holding S is steady.
    const target = state.sweeping
      ? Math.max(state.keys.has('s') ? 0.72 : 0, Math.min(1, state.mouse.wiggle))
      : 0;
    state.sweepIntensity += (target - state.sweepIntensity) * Math.min(1, dt * 9);
  } else if (stone) {
    // North End sweepers work only when the stone is dying short of the
    // house: estimated stopping point short of the tee, never on takeouts.
    const speed = stoneSpeed(stone);
    const stoppingX = stone.x + stoppingDistance(speed);
    state.sweeping = speed > 40 && speed < 190 && stoppingX < SHEET.teeX - 30 &&
      state.aiShot && state.aiShot.label !== 'takeout';
    state.sweepIntensity += ((state.sweeping ? 0.85 : 0) - state.sweepIntensity) * Math.min(1, dt * 9);
  }

  const events = [];
  const steps = state.fastForward ? 4 : 1;
  for (let i = 0; i < steps; i++) {
    stepStones(state.stones, dt, state.sweeping ? state.sweepIntensity : 0, events);
  }
  // Record stone positions for a possible slow-motion replay.
  if (state.recording) {
    state.recording.timer -= dt;
    if (state.recording.timer <= 0) {
      state.recording.timer = 0.07;
      state.recording.frames.push(state.stones.map((s) => ({
        id: s.id, team: s.team, number: s.number, x: s.x, y: s.y, angle: s.angle, out: s.out,
      })));
      if (state.recording.frames.length > 220) state.recording.frames.shift();
    }
  }
  if (state.shotStats && state.sweeping && state.sweepIntensity > 0.82 &&
      !state.shotStats.sweptHard) {
    state.shotStats.sweptHard = true;
    say('sweep', 'Sweeping · 扫冰', {}, 3.4, state.shotStats.team);
    audio.cheer(0.35, 1.1);
  }

  for (const event of events) {
    if (event.type === 'out' && state.shotStats && event.stone &&
        event.stone.team !== state.shotStats.team && event.stone.delivered) {
      // A rival stone driven out of play after contact is a takeout.
      if (state.shotStats.maxHit > 60) state.shotStats.takeout = true;
    }
    if (event.type === 'hit') {
      spawnHitParticles(event);
      audio.clack(event.strength);
      if (state.shotStats) {
        state.shotStats.maxHit = Math.max(state.shotStats.maxHit, event.strength);
        if (event.strength > 130) {
          audio.gasp(Math.min(1, event.strength / 320));
          const nowMs = performance.now();
          if (nowMs - state.shotStats.hitCommentaryAt > 2600) {
            state.shotStats.hitCommentaryAt = nowMs;
            say('hit', 'Contact · 撞击', {}, 3.2, state.shotStats.team);
          }
        }
      }
      // Impact feedback scaled by strength: a flash ring, and a small
      // screen shake only on genuinely heavy contact.
      state.flashes.push({ x: event.x, y: event.y, r: 12, life: 1, strength: event.strength });
      if (event.strength > 150) state.shake = Math.min(7, event.strength / 55);
      for (const s of state.stones) {
        if (Math.hypot(s.x - event.x, s.y - event.y) < 40) s.touchedAnother = true;
      }
    }
  }

  state.brushCooldown = (state.brushCooldown || 0) - dt;
  if (state.sweeping && stone && !stone.out && state.brushCooldown <= 0) {
    state.brushCooldown = 0.14; // ~3.5 strokes a second, elite tempo
    const speed = stoneSpeed(stone) || 1;
    state.brushSide = -(state.brushSide || 1);
    const side = state.brushSide * 13;
    state.brushMarks.push({
      x: stone.x + (stone.vx / speed) * 44 - (stone.vy / speed) * side,
      y: stone.y + (stone.vy / speed) * 44 + (stone.vx / speed) * side,
      angle: Math.atan2(stone.vy, stone.vx),
      life: 1,
    });
    if (state.brushMarks.length > 42) state.brushMarks.shift();
    // Ice spray kicked up by the brushes, denser the harder you sweep.
    const spray = Math.round(2 + state.sweepIntensity * 5);
    for (let i = 0; i < spray; i++) {
      state.particles.push({
        x: stone.x + (stone.vx / speed) * 40 + (Math.random() - 0.5) * 34,
        y: stone.y + (stone.vy / speed) * 40 + (Math.random() - 0.5) * 34,
        vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 70,
        r: 1 + Math.random() * 2, life: 0.8,
      });
    }
  }
  audio.setTravel(stone ? stoneSpeed(stone) : 0, state.sweeping, state.sweepIntensity);

  if (!anyMoving(state.stones)) {
    state.phase = 'settling';
    state.phaseTimer = 0.55;
    state.sweeping = false;
    audio.setTravel(0, false);
    updateCounting();
    evaluateShot();
    if (state.phase === 'replay') {
      // Replay runs, then finishStone advances the turn.
    } else {
      audio.setCrowd(0.4);
    }
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (state.paused || state.showHelp) {
    drawScene(ctx, state, now);
    requestAnimationFrame(frame);
    return;
  }
  state.bannerAge += dt;
  const chromeTarget = ['menu', 'banner', 'over'].includes(state.phase) ? 1 : 0;
  state.chrome += (chromeTarget - state.chrome) * Math.min(1, dt * 7);
  if (Math.abs(chromeTarget - state.chrome) < 0.01) state.chrome = chromeTarget;
  state.shake = Math.max(0, state.shake - dt * 26);
  booth.update(dt);
  if (booth.current !== state.commentary) state.commentary = booth.current;

  // Director's camera targets per phase, eased so cuts feel like pushes.
  const camTarget = { x: 640, y: 350, zoom: 1 };
  if (state.phase === 'sliding' && state.travellingStone) {
    const s = state.travellingStone;
    camTarget.x = 640 + Math.max(0, Math.min(1, (s.x - 420) / 560)) * 24;
    camTarget.y = 350 + (s.y - 350) * 0.18;
    camTarget.zoom = 1 + Math.max(0, Math.min(1, (s.x - 420) / 560)) * 0.08;
  } else if (state.phase === 'replay') {
    camTarget.x = 676;
    camTarget.zoom = 1.06;
  } else if (state.phase === 'banner' || state.phase === 'over') {
    camTarget.zoom = 0.985;
  }
  const ease = Math.min(1, dt * 2.6);
  state.camera.x += (camTarget.x - state.camera.x) * ease;
  state.camera.y += (camTarget.y - state.camera.y) * ease;
  state.camera.zoom += (camTarget.zoom - state.camera.zoom) * ease;

  // Crowd bed follows the broadcast rhythm of the match.
  if (state.phase === 'menu') audio.setCrowd(0.3);
  else if (state.phase === 'aim' || state.phase === 'aiAim' || state.phase === 'charging') audio.setCrowd(0.22);
  else if (state.phase === 'banner' || state.phase === 'over') audio.setCrowd(0.75);

  if (state.phase === 'charging') {
    state.power += state.chargeDirection * dt * 0.52;
    if (state.power >= 1) { state.power = 1; state.chargeDirection = -1; }
    if (state.power <= 0.03) { state.power = 0.03; state.chargeDirection = 1; }
    const band = SHOT_PRESETS[state.preset].power;
    const inBand = Math.abs(state.power - band) <= 0.035;
    if (inBand && !state.inBand) audio.bandTick();
    state.inBand = inBand;
    refreshAimPath(state.power);
  } else if (state.phase === 'aiAim') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      deliver(state.aiShot.angle, state.aiShot.power, state.aiShot.spin);
    }
  } else if (state.phase === 'sliding') {
    updateSliding(dt);
  } else if (state.phase === 'settling') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) finishStone();
  } else if (state.phase === 'replay') {
    state.replay.age += dt;
    if (state.replay.age >= state.replay.duration) {
      state.replay.active = false;
      finishStone();
    }
  }

  for (const mark of state.brushMarks) mark.life -= dt * 0.30;
  state.brushMarks = state.brushMarks.filter((m) => m.life > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const flash of state.flashes) {
    flash.r += dt * 130;
    flash.life -= dt * 2.6;
  }
  state.flashes = state.flashes.filter((f) => f.life > 0);

  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Exposed for local play-testing and screenshot automation.
window.__aurora = state;
window.__auroraBooth = booth;
window.__auroraAudio = audio;
