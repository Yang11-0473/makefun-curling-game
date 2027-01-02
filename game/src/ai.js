// The Crimson skip: it plans like a curler, not a dice roll. Candidate
// draws, guards and takeouts are simulated with the real physics, then
// scored by the position they leave behind, with a human wobble added.
//
// How it decides: it builds candidate draws (five spots x both turns
// x three weights, aimed off-line against the curl), guards and
// takeouts on the best rival stones — plus a freeze/tap-back with
// the hammer late — then forward-simulates every candidate to rest
// with stepStones (same mu(v), restitution 0.90 and deterministic
// pebble the player faces) and scores the resting position: points
// counting, shot stone, centre guards, proximity to the button,
// with late-end urgency and a hammer last-stone penalty folded in.
// A difficulty-scaled wobble then perturbs angle and power, so the
// skip plays like a club curler, not an optimiser.

import { HOUSE, SHEET, powerToSpeed } from './config.js';
import { anyMoving, cloneStone, distanceToButton, inHouse, makeStone, scoreEnd, stepStones } from './physics.js';

function simulate(stones, team, angle, power, spin) {
  const sim = stones.filter((s) => !s.out).map(cloneStone);
  const thrown = makeStone(team, SHEET.hackX, SHEET.centreY);
  const speed = powerToSpeed(power);
  thrown.vx = Math.cos(angle) * speed;
  thrown.vy = Math.sin(angle) * speed;
  thrown.spin = spin;
  thrown.moving = true;
  thrown.delivered = true;
  sim.push(thrown);
  const events = [];
  for (let t = 0; t < 60 * 14 && anyMoving(sim); t++) {
    stepStones(sim, 1 / 60, false, events);
  }
  return sim;
}

// How good is this resting position for `team`? Points on the board count
// most, then shot stone, then guards shielding counters, then proximity.
export function evaluatePosition(stones, team) {
  const score = scoreEnd(stones);
  let value = 0;
  if (score.team === team) value += score.points * 34;
  if (score.team === 1 - team) value -= score.points * 38;

  const live = stones.filter((s) => !s.out);
  const ranked = [...live].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (ranked.length && inHouse(ranked[0])) {
    value += ranked[0].team === team ? 16 : -18;
  }
  for (const stone of live) {
    const d = distanceToButton(stone);
    const closeness = Math.max(0, 210 - d) / 210;
    value += (stone.team === team ? 1 : -1) * closeness * 7;
    // A guard parked on the centre line in front of the house is an asset.
    const guarding = stone.x > SHEET.hogFarX && stone.x < HOUSE.x - HOUSE.rings[0] &&
      Math.abs(stone.y - SHEET.centreY) < 56;
    if (guarding) value += stone.team === team ? 5 : -5;
  }
  return value;
}

function aimAngleAt(x, y) {
  return Math.atan2(y - SHEET.centreY, x - SHEET.hackX);
}

// Choose a shot for `team`. `stonesLeft` includes the stone about to be
// thrown; with the hammer and the last stone, the skip plays for the win.
export function chooseAiShot(stones, team, stonesLeft, hasHammer, wobbleScale = 1) {
  const live = stones.filter((s) => !s.out);
  const rivalsInHouse = live
    .filter((s) => s.team !== team && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const mineInHouse = live.filter((s) => s.team === team && inHouse(s));
  const candidates = [];

  const addCandidate = (label, angle, power, spin) => {
    candidates.push({ label, angle, power, spin });
  };

  // Draws to different spots in the house, both turns of the handle.
  const drawSpots = [
    [HOUSE.x, HOUSE.y], [HOUSE.x - 42, HOUSE.y - 37], [HOUSE.x - 37, HOUSE.y + 42],
    [HOUSE.x + 37, HOUSE.y - 32], [HOUSE.x - 71, HOUSE.y],
  ];
  for (const [x, y] of drawSpots) {
    for (const spin of [-0.75, 0.75]) {
      for (const power of [0.345, 0.37, 0.395]) {
        // Aim off-line against the curl so the stone bends onto the spot.
        addCandidate('draw', aimAngleAt(x, y) - spin * 0.028, power, spin);
      }
    }
  }

  // Guards: centre line and corner, protecting a counter or building one.
  for (const [x, y] of [[HOUSE.x - 182, HOUSE.y], [HOUSE.x - 168, HOUSE.y - 88], [HOUSE.x - 168, HOUSE.y + 88]]) {
    for (const spin of [-0.5, 0.5]) {
      addCandidate('guard', aimAngleAt(x, y) - spin * 0.02, 0.295, spin);
      addCandidate('guard', aimAngleAt(x, y) - spin * 0.02, 0.315, spin);
    }
  }

  // Takeouts on the best rival stones, plus a peel when defending a lead.
  for (const target of rivalsInHouse.slice(0, 3)) {
    for (const spin of [-0.35, 0.35]) {
      for (const power of [0.72, 0.82, 0.92]) {
        addCandidate('takeout', aimAngleAt(target.x, target.y) - spin * 0.012, power, spin);
      }
    }
  }
  // Freeze / tap-back when a rival sits shot and we hold the hammer.
  if (rivalsInHouse.length && hasHammer && stonesLeft <= 2) {
    const target = rivalsInHouse[0];
    addCandidate('tap', aimAngleAt(target.x - 24, target.y), 0.46, 0.4);
    addCandidate('tap', aimAngleAt(target.x - 24, target.y), 0.52, -0.4);
  }
  if (mineInHouse.length === 0 && rivalsInHouse.length === 0 && stonesLeft > 4) {
    // Empty house early: prefer building with a guard half the time.
    addCandidate('guard', aimAngleAt(HOUSE.x - 182, HOUSE.y), 0.30, 0.5);
  }

  let best = null;
  for (const candidate of candidates) {
    const result = simulate(stones, team, candidate.angle, candidate.power, candidate.spin);
    let value = evaluatePosition(result, team);
    // Late-end urgency: trailing without the hammer means chase points.
    const score = scoreEnd(result);
    if (stonesLeft <= 2 && score.team === team) value += score.points * 10;
    if (stonesLeft === 1 && hasHammer && score.team !== team) value -= 26;
    if (!best || value > best.value) best = { ...candidate, value };
  }

  // Human wobble: the skip is good, not a robot. Small errors keep the
  // player in the game and make every end play out differently.
  const wobble = () => (Math.random() + Math.random() - 1) * 0.5;
  return {
    label: best.label,
    angle: best.angle + wobble() * 0.0085 * wobbleScale,
    power: Math.max(0.08, Math.min(1, best.power + wobble() * 0.030 * wobbleScale)),
    spin: best.spin,
  };
}
