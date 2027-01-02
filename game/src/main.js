// Aurora Sheet match controller: turn order, delivery input, sweeping,
// the North End skip's turns, end scoring and the hammer, all wired to the
// physics, AI, renderer and synth audio modules.

import { DIFFICULTIES, ENDS_IN_MATCH, HOUSE, SHEET, SHOT_PRESETS, STONES_PER_TEAM, TEAMS, VIEW, powerToSpeed } from './config.js';
import { anyMoving, cloneStone, makeStone, scoreEnd, stepStones, stoneSpeed, stoppingDistance } from './physics.js';
import { chooseAiShot } from './ai.js';
import { actionButtonRect, difficultyButtonRect, drawScene, langButtonRect, playButtonRect, presetButtonRect, restartButtonRect, rulesButtonRect, settingsButtonRect, settingsCardRect, settingsCloseRect, settingsRowRect, themeButtonRect, turnButtonRect } from './render.js';
import { LANGS, detectLang } from './i18n.js';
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
  showSettings: false,
  settingsPause: false, // Settings opened over live play: closing resumes
  shiftSweep: false, // Shift pressed during sliding (never carried over delivery)
  theme: (() => { try { const t = localStorage.getItem('aurora-theme'); return ['mint', 'light'].includes(t) ? t : 'dark'; } catch { return 'dark'; } })(),
  lang: detectLang(),
  showLang: true, // first screen: language, then rules/coaching
  coach: null,
  sweepButtonHeld: false,
  chargeSource: null, // 'space' | 'touch' — who may release the throw
  aimDrag: false,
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
  headline: { key: 'hlMenu' },
  instruction: { key: 'inMenu' },
  banner: null,
  aiShot: null,
  phaseTimer: 0,
  fastForward: false,
  // Broadcast package state: commentary strap, director camera, replay.
  commentary: null,
  voiceOn: false,
  reactionsOn: true,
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
  // Device-adaptive controls: coarse pointer = touch (big buttons),
  // otherwise desktop (left-hand keyboard cluster, no big buttons).
  // Re-detected from the first real input, so hybrid laptops settle
  // on whichever the player actually uses.
  inputMode: (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    ? 'touch' : 'desktop',
};

// House lights: night by default, daylight from Settings. The page
// surround follows the canvas furniture so there is no mismatched frame.
function applyTheme() {
  const light = state.theme !== 'dark';
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.style.colorScheme = light ? 'light' : 'dark';
  try { localStorage.setItem('aurora-theme', state.theme); } catch { /* file:// */ }
}
applyTheme();

// Settings pauses live play; closing it resumes — unless the player
// had already paused by hand, in which case that pause stands.
function openSettings() {
  if (state.showSettings) return;
  state.showSettings = true;
  if (state.phase !== 'menu' && !state.paused) {
    state.paused = true;
    state.settingsPause = true;
  }
}
function closeSettings() {
  if (!state.showSettings) return;
  state.showSettings = false;
  if (state.settingsPause) {
    state.paused = false;
    state.settingsPause = false;
  }
}

// Put a commentary line on the lower-third strap, tinted by team.
function say(event, tagKey, vars = {}, ttl = 4.2, team = null, tagVars = {}) {
  const line = booth.say(event, tagKey, tagVars, vars, ttl, state.lang);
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
  state.showSettings = false;
  state.settingsPause = false;
  state.shiftSweep = false;
  state.tutorialStep = 0;
  state.difficultyName = DIFFICULTIES[state.difficulty].name;
  state.replay.active = false;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  audio.ensureStarted();
  audio.setScene('match');
  startEnd();
  say('matchStart', 'tagMatchStart', {}, 5);
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.brushMarks = [];
  state.countingIds = new Set();
  state.banner = null;
  state.turnTeam = 1 - state.hammer; // hammer team throws last
  if (state.end > 1) {
    say('endStart', 'tagEnd', { end: state.end }, 4, null, { end: state.end });
  }
  beginTurn();
}

function beginTurn() {
  audio.setScene('match');
  const team = state.turnTeam;
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.number = state.thrown[team] + 1; // club stones are numbered 1-8
  state.stones.push(stone);
  state.currentStone = stone;
  state.travellingStone = null;
  state.touchAimSet = false;
  state.aimLocked = false;
  state.power = 0;
  state.sweeping = false;
  updateCounting();

  if (TEAMS[team].human) {
    state.phase = 'aim';
    state.aimAngle = Math.atan2(state.mouse.y - SHEET.centreY, state.mouse.x - SHEET.hackX);
    state.headline = { key: 'hlThrow', vars: { team: TEAMS[team].name, n: state.thrown[team] + 1, total: STONES_PER_TEAM } };
    state.instruction = { key: 'inAim' };
    refreshAimPath(SHOT_PRESETS[state.preset].power);
    if (state.thrown[team] === 0 && state.end > 1) {
      say('playerTurn', 'tagThrow', {}, 3.6, team, { team: TEAMS[team].name });
    }
    if (state.thrown[team] === STONES_PER_TEAM - 1) {
      say('lastStone', 'tagLastStone', {}, 4.2, team);
    }
    refreshCoach();
  } else {
    const stonesLeft = STONES_PER_TEAM - state.thrown[team];
    const level = DIFFICULTIES[state.difficulty];
    state.aiShot = chooseAiShot(state.stones.filter((s) => s !== stone), team, stonesLeft, state.hammer === team, level.wobble);
    state.phase = 'aiAim';
    state.phaseTimer = level.aimTime;
    state.aimAngle = state.aiShot.angle;
    state.spin = state.aiShot.spin;
    state.headline = { key: 'hlAiCall', vars: { shot: state.aiShot.label } };
    state.instruction = { key: 'inWatch' };
    refreshAimPath(state.aiShot.power);
    if (state.thrown[team] === 0 && state.end > 1) {
      say('aiTurn', 'tagThrow', {}, 3.6, team, { team: TEAMS[team].name });
    }
    if (state.thrown[team] === STONES_PER_TEAM - 1) {
      say('lastStone', 'tagLastStone', {}, 4.2, team);
    }
    refreshCoach();
  }
}

// Coach card: full step-by-step through the first end, then only the
// situations a new player cannot read yet (last stone, lying second).
function refreshCoach() {
  const mine = state.phase === 'aim' || state.phase === 'charging' ||
    (state.phase === 'sliding' && state.travellingStone && TEAMS[state.travellingStone.team].human);
  if (state.end === 1) {
    if (state.phase === 'charging') state.coach = { title: 'coachChargeTitle', body: 'coachChargeBody' };
    else if (state.phase === 'sliding' && mine) state.coach = { title: 'coachSweepTitle', body: 'coachSweepBody' };
    else if (state.phase === 'aim') state.coach = { title: 'coachAimTitle', body: 'coachAimBody' };
    else if (state.phase === 'aiAim') state.coach = { title: 'coachWatchTitle', body: 'coachWatchBody' };
    else state.coach = null;
    return;
  }
  if (state.phase === 'aim' && state.thrown[0] === STONES_PER_TEAM - 1) {
    state.coach = { title: 'coachLastTitle', body: 'coachLastBody' };
    return;
  }
  if (state.phase === 'aim' && state.thrown[0] === 0 && state.hammer === 0 && state.end === 2) {
    state.coach = { title: 'coachHammerTitle', body: 'coachHammerBody' };
    return;
  }
  if (state.phase === 'aim') {
    const now = scoreEnd(state.stones.filter((s) => s !== state.currentStone));
    if (now.team === 1) { state.coach = { title: 'coachSecondTitle', body: 'coachSecondBody' }; return; }
    if (now.team === 0 && state.end === 2) { state.coach = { title: 'coachCountingTitle', body: 'coachCountingBody' }; return; }
  }
  state.coach = null;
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
  state.shiftSweep = false;
  state.mouse.wiggle = 0; // pre-delivery mouse work must not sweep
  state.power = 0;
  state.aimPath = [];
  // Director records every shot so a big hit can be replayed in slow-mo.
  state.recording = { frames: [], timer: 0, focusId: stone.id };
  const countingBefore = scoreEnd(state.stones.filter((s) => s !== stone)).team;
  state.shotStats = {
    team: stone.team, maxHit: 0, takeout: false, sweptHard: false,
    preset: state.preset, hitCommentaryAt: 0, hogCalled: false,
    countingBefore, power,
  };
  audio.ensureStarted();
  audio.release();
  const called = TEAMS[stone.team].human
    ? SHOT_PRESETS[state.preset].power : (state.aiShot ? state.aiShot.power : power);
  const verdict = power < called - 0.055 ? 'deliverLight'
    : power > called + 0.055 ? 'deliverHeavy' : 'deliver';
  say(verdict, 'tagDeliver', {}, 3.4, stone.team, { team: TEAMS[stone.team].name });
  const mine = TEAMS[stone.team].human;
  state.headline = { key: mine ? 'hlAway' : 'hlAiAway' };
  state.instruction = { key: mine ? 'inSweep' : 'inAiSweep' };
  refreshCoach();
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
  const nearestRival = state.stones
    .filter((s) => s !== stone && !s.out && s.team !== stone.team && s.delivered)
    .reduce((best, s) => Math.min(best, Math.hypot(s.x - stone.x, s.y - stone.y)), Infinity);
  const frozen = !stone.out && counting && nearestRival < 46 && stats.maxHit < 40;
  const hitRoll = !stats.takeout && stats.maxHit > 60 && counting && dist <= HOUSE.rings[0];
  // The crowd is sparing: applause only for a genuine takeout,
  // a gasp only when a stone leaves play. Ordinary good stones
  // get commentary, not a clatter after every delivery.
  if (stats.takeout) {
    say('takeout', 'tagTakeout', {}, 4.4, stats.team);
    audio.cheer(0.55, 1.8);
  } else if (frozen) {
    say('freeze', 'tagShotRock', {}, 4.2, stats.team);
  } else if (hitRoll) {
    say('hitRoll', 'tagHit', {}, 4.2, stats.team);
  } else if (!stone.out && dist <= 46) {
    say('drawGood', 'tagShotRock', {}, 4.2, stats.team);
  } else if (!stone.out && stone.x > SHEET.hogFarX && stone.x < HOUSE.x - HOUSE.rings[0]) {
    // Short of the house: a guard if it covers the centre, else just short.
    const covers = Math.abs(stone.y - SHEET.centreY) < 70;
    say(covers ? 'guard' : 'drawShort', covers ? 'tagGuard' : 'tagOut', {}, 3.6, stats.team);
  } else if (!stone.out && dist > 96 && dist <= HOUSE.rings[0] + 8) {
    say('drawLong', 'tagShotRock', {}, 3.6, stats.team);
  } else if (stone.out) {
    const reason = stone.x - 19 > SHEET.backX ? 'missHeavy'
      : stone.x < SHEET.hogFarX ? 'missHog' : 'missWide';
    say(reason, 'tagOut', {}, 3.6, stats.team);
    audio.gasp(0.4);
  }
  // Count changed hands on that stone: say so, unless a bigger line ran.
  const countingAfter = scoreEnd(state.stones).team;
  if (countingAfter >= 0 && stats.countingBefore >= 0 &&
      countingAfter !== stats.countingBefore && !stats.takeout && !hitRoll) {
    say('countChange', 'tagCount', {}, 3.8, countingAfter);
  }
  const replayWorthy = stats.maxHit >= 215 || stats.takeout;
  if (replayWorthy && state.recording && state.recording.frames.length > 8) {
    const frames = state.recording.frames;
    const focusIndex = Math.max(0, frames[0].findIndex((s) => s.id === state.recording.focusId));
    state.replay = {
      active: true, age: 0, duration: 2.7, frames, focusIndex,
    };
    audio.setScene('replay');
    state.phase = 'replay';
    say('replay', 'tagReplay', {}, 2.6, stats.team);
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
  const hammerBefore = state.hammer;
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
    say('matchEnd', 'tagMatchEnd', {}, 6);
    audio.cheer(0.85, 3.0);
  } else if (result.team >= 0) {
    const steal = result.team !== hammerBefore;
    const event = steal ? 'steal'
      : result.points >= 2 ? 'scoreTwo'
      : result.points === 1 ? 'force' : 'score';
    say(event, steal ? 'tagSteal' : 'tagScore',
      { team: TEAMS[result.team].name, points: result.points }, 5, result.team,
      { end: state.end });
    // Applause for a steal or a multi-point end; a forced single
    // and a blank end get the score chime and music only.
    if (steal || result.points >= 2) {
      audio.cheer(Math.min(0.8, 0.4 + result.points * 0.14), 2.2);
    }
  } else {
    say('blank', 'tagBlank', {}, 4.4, null, { end: state.end });
  }

  const matchOver = state.end >= ENDS_IN_MATCH;
  const title = result.team < 0
    ? { key: 'hlBannerBlank', vars: { end: state.end } }
    : { key: 'hlBannerScore', vars: { end: state.end, team: TEAMS[result.team].name, points: result.points } };
  const lines = [
    `Mill Road ${state.scores[0]} — ${state.scores[1]} North End`,
    matchOver ? { key: matchVerdict() } : { key: 'bannerHammerNext', vars: { team: TEAMS[state.hammer].name } },
  ];
  lines.push({ key: matchOver ? 'inRematch' : 'inContinue' });
  state.banner = { title, lines, team: result.team, points: result.points };
  state.bannerAge = 0;
  state.phase = matchOver ? 'over' : 'banner';
  audio.setScene(state.phase, {
    playerScored: matchOver ? state.scores[0] > state.scores[1] : result.team === 0,
  });
  state.headline = title;
  state.instruction = { key: matchOver ? 'inRematch' : 'inContinue' };
  state.coach = null;
}

function matchVerdict() {
  if (state.scores[0] > state.scores[1]) return 'verdictWin';
  if (state.scores[1] > state.scores[0]) return 'verdictLose';
  return 'verdictTie';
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

  if (state.phase === 'aim' && !state.aimLocked) {
    const raw = Math.atan2(point.y - SHEET.centreY, Math.max(60, point.x - SHEET.hackX));
    state.aimAngle = Math.max(-0.20, Math.min(0.20, raw));
    refreshAimPath(SHOT_PRESETS[state.preset].power);
  }
});

// Right-click is the cancel button on desktop, never the browser menu.
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'touch') state.inputMode = 'touch';
  else if (event.pointerType === 'mouse') state.inputMode = 'desktop';
  audio.ensureStarted();
  if (event.pointerType === 'mouse' && event.button === 2) {
    // Right-click cancels: mid-charge it drops the charge and the
    // lock together (no accidental throw); while aiming it just
    // unlocks the line so the mouse can line up again.
    if (!state.paused && !state.showSettings && !state.showHelp && !state.showLang) {
      if (state.phase === 'charging' && state.chargeSource === 'space') {
        state.phase = 'aim';
        state.power = 0;
        state.chargeSource = null;
        state.aimLocked = false;
        state.headline = { key: 'hlThrow', vars: { team: TEAMS[0].name, n: state.thrown[0] + 1, total: STONES_PER_TEAM } };
        state.instruction = { key: 'inAim' };
        refreshAimPath(SHOT_PRESETS[state.preset].power);
        refreshCoach();
        audio.uiClick();
      } else if (state.phase === 'aim' && state.aimLocked) {
        state.aimLocked = false;
        state.instruction = { key: 'inAim' };
        audio.uiClick();
      }
    }
    return;
  }
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const point = canvasPoint(event);
  state.mouse.down = true;
  // One corner button: Settings holds sound, voice, pause, rules,
  // language and the house lights.
  if (inside(point, settingsButtonRect())) {
    if (state.showSettings) closeSettings(); else openSettings();
    audio.uiClick();
    return;
  }
  if (state.showSettings) {
    if (inside(point, themeButtonRect(0))) { state.theme = 'dark'; applyTheme(); }
    else if (inside(point, themeButtonRect(1))) { state.theme = 'mint'; applyTheme(); }
    else if (inside(point, themeButtonRect(2))) { state.theme = 'light'; applyTheme(); }
    else if (inside(point, settingsRowRect(1))) state.muted = audio.toggleMute();
    else if (inside(point, settingsRowRect(2))) {
      state.voiceOn = booth.setVoice(!state.voiceOn);
      state.instruction = { key: state.voiceOn ? 'voiceOn' : 'voiceOff' };
    } else if (inside(point, settingsRowRect(3))) {
      if (state.phase !== 'menu') {
        if (state.paused) { state.paused = false; state.settingsPause = false; state.showSettings = false; }
        else { state.paused = true; state.showSettings = false; }
      }
    } else if (inside(point, settingsRowRect(4))) { closeSettings(); state.showHelp = true; }
    else if (inside(point, settingsRowRect(5))) { closeSettings(); state.showLang = true; }
    else if (inside(point, settingsCloseRect()) || !inside(point, settingsCardRect())) closeSettings();
    audio.uiClick();
    return;
  }
  if (state.showLang) {
    for (let i = 0; i < LANGS.length; i++) {
      if (inside(point, langButtonRect(i))) {
        state.lang = LANGS[i].code;
        state.showLang = false;
        audio.uiClick();
        return;
      }
    }
    return;
  }
  if (state.showHelp) { state.showHelp = false; return; }
  if (state.phase !== 'menu' && inside(point, restartButtonRect())) {
    audio.uiClick();
    resetMatch();
    return;
  }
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
    if (inside(point, rulesButtonRect())) {
      state.showHelp = true;
      audio.uiClick();
      return;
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
  if (state.phase === 'sliding' && inside(point, actionButtonRect())) {
    state.sweepButtonHeld = true;
    return;
  }
  if (state.phase === 'aim') {
    // Once the line is locked it is fixed: shot call and turn are
    // set before the lock, right-click reopens them.
    if (!state.aimLocked) {
      for (let i = 0; i < SHOT_PRESETS.length; i++) {
        if (inside(point, presetButtonRect(i))) {
          state.preset = i;
          refreshAimPath(SHOT_PRESETS[i].power);
          audio.uiClick();
          return;
        }
      }
    }
    if (event.pointerType === 'touch') {
      if (inside(point, turnButtonRect())) {
        state.spin = state.spin < 0 ? 0.75 : -0.75;
        refreshAimPath(SHOT_PRESETS[state.preset].power);
        audio.uiClick();
        return;
      }
      if (inside(point, actionButtonRect())) {
        startCharging('touch');
        return;
      }
      // Dragging on the ice only aims — no accidental deliveries.
      // Charging is the big button's job, so a thumb never guesses.
      state.aimDrag = true;
      const raw = Math.atan2(point.y - SHEET.centreY, Math.max(60, point.x - SHEET.hackX));
      state.aimAngle = Math.max(-0.20, Math.min(0.20, raw));
      refreshAimPath(SHOT_PRESETS[state.preset].power);
      return;
    }
    // Desktop: left-click locks the direction, and that is all it
    // does. SPACE alone charges, and only after the lock — mouse
    // first, then weight, so a stray press never throws.
    if (!state.aimLocked) {
      state.aimLocked = true;
      state.instruction = { key: 'inAimLocked' };
      audio.uiClick();
    }
  }
});

window.addEventListener('pointerup', () => {
  state.mouse.down = false;
  state.aimDrag = false;
  state.sweepButtonHeld = false;
  // Only the touch button releases on pointer-up; a SPACE charge
  // is released by SPACE, so mouse clicks mid-charge cannot throw.
  if (state.phase === 'charging' && state.chargeSource === 'touch') {
    state.chargeSource = null;
    deliver(state.aimAngle, state.power, state.spin);
  }
});
window.addEventListener('pointercancel', () => {
  state.aimDrag = false;
  state.sweepButtonHeld = false;
});

function startCharging(source) {
  if (state.phase !== 'aim') return;
  state.chargeSource = source;
  state.phase = 'charging';
  state.power = 0.04;
  state.chargeDirection = 1;
  state.inBand = false;
  state.headline = { key: 'hlCharge' };
  state.instruction = { key: 'inCharge' };
  refreshCoach();
  if (state.tutorialStep === 0) state.tutorialStep = 1;
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  state.inputMode = 'desktop';
  // Left-hand cluster: A/D aim, W cycles the shot call, Shift turns
  // the handle before delivery and sweeps while the stone runs.
  // The mouse locks the line (left-click; right-click cancels) and
  // SPACE only charges, after that lock. Esc pause/settings, L language.
  // No key repeat at all: A/D aiming is continuous in the frame
  // loop while held, and Shift must never toggle twice per press.
  if (event.repeat) return;
  audio.ensureStarted();

  if (key === 'escape') {
    // One popup at a time: Esc closes whatever is open first, and
    // only opens Settings (pausing play) when nothing is up.
    if (state.showSettings) closeSettings();
    else if (state.showHelp) state.showHelp = false;
    else if (state.showLang) state.showLang = false;
    else if (state.paused) state.paused = false;
    else openSettings();
    return;
  }
  if (state.showSettings) {
    if (key === 'o') closeSettings();
    else if (key === 'm') { state.muted = audio.toggleMute(); }
    else if (key === 'v') { state.voiceOn = booth.setVoice(!state.voiceOn); }
    return;
  }
  if (key === 'shift') {
    // Phase-separated: a tap while aiming flips the turn; holding
    // it while your stone slides sweeps. A Shift already held at
    // delivery does not sweep — release and press again on the run,
    // so setting the turn can never sweep by accident.
    const already = state.keys.has('ShiftLeft') || state.keys.has('ShiftRight');
    state.keys.add(event.code);
    if (!already && !state.paused && !state.showHelp && !state.showLang) {
      if (state.phase === 'aim' && !state.aimLocked) {
        state.spin = state.spin < 0 ? 0.75 : -0.75;
        refreshAimPath(SHOT_PRESETS[state.preset].power);
        audio.uiClick();
      } else if (state.phase === 'sliding') {
        state.shiftSweep = true;
      }
    }
    return;
  }
  state.keys.add(key);

  if (key === 'm') {
    state.muted = audio.toggleMute();
    state.instruction = { key: state.muted ? 'soundOff' : 'soundOn' };
    return;
  }
  if (key === 'v') {
    state.voiceOn = booth.setVoice(!state.voiceOn);
    state.instruction = { key: state.voiceOn ? 'voiceOn' : 'voiceOff' };
    return;
  }
  if (key === 'b') {
    state.reactionsOn = audio.toggleReactions();
    state.instruction = { key: state.reactionsOn ? 'ambOn' : 'ambOff' };
    return;
  }
  if (state.phase === 'replay' && (key === ' ' || key === 'enter')) {
    state.replay.active = false;
    finishStone();
    return;
  }
  if (key === 'l' && !state.showHelp) {
    state.showLang = !state.showLang;
    return;
  }
  if (state.showLang) {
    // Instant play: ENTER accepts the pre-selected language, A/D or
    // arrows move the selection — no mouse needed to get on the ice.
    const idx = LANGS.findIndex((l) => l.code === state.lang);
    if (key === 'arrowright' || key === 'arrowdown' || key === 'd') {
      state.lang = LANGS[(idx + 1) % LANGS.length].code;
    } else if (key === 'arrowleft' || key === 'arrowup' || key === 'a') {
      state.lang = LANGS[(idx + LANGS.length - 1) % LANGS.length].code;
    } else if (key === 'enter' || key === ' ') {
      state.showLang = false;
      audio.uiClick();
    }
    return;
  }
  if (key === 'o') { openSettings(); return; }
  if (key === 'h') { // not '?': that needs Shift, which turns/sweeps
    state.showHelp = !state.showHelp;
    return;
  }
  if (state.showHelp) { state.showHelp = false; return; }
  if (key === 'p') {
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
    state.instruction = { key: state.fastForward ? 'ffOn' : 'ffOff' };
    return;
  }
  if (state.phase === 'menu' && ['arrowleft', 'arrowright', 'a', 'd'].includes(key)) {
    const delta = (key === 'arrowright' || key === 'd') ? 1 : DIFFICULTIES.length - 1;
    state.difficulty = (state.difficulty + delta) % DIFFICULTIES.length;
    state.difficultyName = DIFFICULTIES[state.difficulty].name;
    audio.uiClick();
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

  if (key === 'w' && state.phase === 'aim' && !state.aimLocked) {
    // Cycle the shot call: guard -> draw -> takeout -> guard.
    state.preset = (state.preset + 1) % SHOT_PRESETS.length;
    refreshAimPath(SHOT_PRESETS[state.preset].power);
    audio.uiClick();
  } else if ((key === '1' || key === '2' || key === '3') &&
      state.phase === 'aim' && !state.aimLocked) {
    state.preset = Number(key) - 1;
    refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if ((key === 'arrowleft' || key === 'a') &&
      state.phase === 'aim' && !state.aimLocked) {
    state.aimAngle = Math.max(-0.20, state.aimAngle - 0.004);
    refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if ((key === 'arrowright' || key === 'd') &&
      state.phase === 'aim' && !state.aimLocked) {
    state.aimAngle = Math.min(0.20, state.aimAngle + 0.004);
    refreshAimPath(SHOT_PRESETS[state.preset].power);
  } else if (key === ' ' && state.phase === 'aim') {
    // SPACE only charges, and only on a mouse-locked line.
    if (state.aimLocked) startCharging('space');
    else {
      state.instruction = { key: 'inNeedLock' };
      audio.uiClick();
    }
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  state.keys.delete(key);
  state.keys.delete(event.code);
  if (!state.keys.has('ShiftLeft') && !state.keys.has('ShiftRight')) {
    state.shiftSweep = false;
  }
  if (key === ' ' && state.phase === 'charging' && state.chargeSource === 'space') {
    state.chargeSource = null;
    deliver(state.aimAngle, state.power, state.spin);
  }
});

window.addEventListener('blur', () => {
  state.keys.clear();
  state.shiftSweep = false;
  state.sweepButtonHeld = false;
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
  if (mine) {
    state.sweeping = state.shiftSweep || state.sweepButtonHeld || state.mouse.wiggle > 0.22;
    // Sweep strength follows how hard the mouse works; holding Shift is steady.
    const target = state.sweeping
      ? Math.max(state.shiftSweep || state.sweepButtonHeld ? 0.9 : 0, Math.min(1, state.mouse.wiggle))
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
    say('sweep', 'tagSweep', {}, 3.4, state.shotStats.team);
  }
  // Hog-line danger: slow stone short of the far line needs the brushes.
  if (stone && state.shotStats && !state.shotStats.hogCalled &&
      stone.x > SHEET.hogFarX - 260 && stone.x < SHEET.hogFarX &&
      stoneSpeed(stone) < 120 && !stone.touchedAnother) {
    state.shotStats.hogCalled = true;
    say('hogLine', 'tagSweep', {}, 3.2, state.shotStats.team);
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
        if (event.strength >= 215 && !state.shotStats.gasped) {
          state.shotStats.gasped = true;
          audio.gasp(Math.min(0.8, event.strength / 420));
          const nowMs = performance.now();
          if (nowMs - state.shotStats.hitCommentaryAt > 2600) {
            state.shotStats.hitCommentaryAt = nowMs;
            say('hit', 'tagHit', {}, 3.2, state.shotStats.team);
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
    // Replay runs, then finishStone advances the turn.
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (state.paused || state.showHelp || state.showLang || state.showSettings) {
    drawScene(ctx, state, now);
    requestAnimationFrame(frame);
    return;
  }
  state.bannerAge += dt;
  state.mouse.wiggle = Math.max(0, state.mouse.wiggle - dt * 1.7);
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

  // Held A/D (or arrows) walks the line continuously; a tap is the
  // small step in the key handler, a hold is a smooth sweep.
  if (state.phase === 'aim' && !state.aimLocked) {
    const dir = ((state.keys.has('d') || state.keys.has('arrowright')) ? 1 : 0) -
      ((state.keys.has('a') || state.keys.has('arrowleft')) ? 1 : 0);
    if (dir !== 0) {
      state.aimAngle = Math.max(-0.20, Math.min(0.20, state.aimAngle + dir * 0.13 * dt));
      refreshAimPath(SHOT_PRESETS[state.preset].power);
    }
  }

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
