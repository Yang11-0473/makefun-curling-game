// Aurora Sheet: shared dimensions, teams and tuning for the whole game.
// The sheet is drawn left-to-right: delivery hack on the left, house on the right.

export const VIEW = { width: 1280, height: 720 };

// The sheet owns most of the picture. During play the broadcast bars
// shrink to slim strips above and below it; the full scorebar, ticker
// and control panel only expand over the ice on the cover and the
// between-ends scorecard, when nobody is aiming.
export const SHEET = {
  left: 56,
  right: 1224,
  top: 78,
  bottom: 622,
  centreY: 350,
  hackX: 148,
  hogNearX: 318,
  hogFarX: 842,
  teeX: 1032,
  backX: 1158,
};

export const HOUSE = {
  x: SHEET.teeX,
  y: SHEET.centreY,
  rings: [138, 94, 49, 18],
};

export const STONE_RADIUS = 19;
export const ENDS_IN_MATCH = 4;
export const STONES_PER_TEAM = 8;

export const TEAMS = [
  {
    id: 0,
    name: 'MILL ROAD',
    short: 'MILL',
    colour: '#2e5f8a',
    dark: '#1d405e',
    light: '#a9c4d8',
    human: true,
  },
  {
    id: 1,
    name: 'NORTH END',
    short: 'NORTH',
    colour: '#a83a3a',
    dark: '#722626',
    light: '#d8a9a9',
    human: false,
  },
];

// Shot presets only mark a suggested weight band on the power meter;
// the player is always free to throw any weight.
export const SHOT_PRESETS = [
  { key: '1', name: 'GUARD', power: 0.315, note: 'covers the house' },
  { key: '2', name: 'DRAW', power: 0.37, note: 'weight to the tee' },
  { key: '3', name: 'TAKEOUT', power: 0.80, note: 'hit and stay' },
];

export const PHYSICS = {
  // Ice friction is not constant: measured stones glide early and die
  // late, fitted by mu(v) ~ v^-1/2 (Jensen & Shegelski; Murata 2022).
  // friction is the deceleration at frictionRefSpeed; the factor is
  // clamped so the model stays sane at release and at rest.
  friction: 62,
  frictionRefSpeed: 180,
  // Sweeping warms the pebble and cuts friction by roughly 7-14% in
  // measurements (Sonobe et al., Sports Engineering 2024), carrying a
  // draw a few feet, not metres. Curl falls about 28% when swept the
  // whole way (Taylor 1971), and the effect fades at high speed.
  sweepFrictionFactor: 0.92,
  sweepCurlFactor: 0.72,
  sweepFadeSpeed: 260,
  // Lateral curl as a share of the friction deceleration. Most of the
  // break comes in the last third, as the stone slows.
  curlShare: 0.105,
  // Granite on granite is lively but not a billiard ball.
  restitution: 0.90,
  stopSpeed: 4.5,
  minThrowSpeed: 170,
  maxThrowSpeed: 560,
};

// Difficulty tunes the Crimson skip's execution error and thinking time,
// never the physics: every level plays on the same ice as the player.
export const DIFFICULTIES = [
  { id: 'rookie', name: 'FIRST SEASON', note: 'still finding the weight', wobble: 2.1, aimTime: 0.9 },
  { id: 'club', name: 'CLUB NIGHT', note: 'a fair game, most weeks', wobble: 1.0, aimTime: 1.15 },
  { id: 'pro', name: 'THURSDAY SKIP', note: 'calls the peel, makes it', wobble: 0.45, aimTime: 1.35 },
];

export function powerToSpeed(power) {
  const p = Math.max(0, Math.min(1, power));
  return PHYSICS.minThrowSpeed + p * (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
}

export function speedToPower(speed) {
  return (speed - PHYSICS.minThrowSpeed) / (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
}
