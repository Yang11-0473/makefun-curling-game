// Stone physics: friction, curl from rotation, elastic collisions and
// out-of-play removal. Pure functions over plain stone objects so the AI
// can simulate candidate shots with exactly the rules the player faces.
//
// Model notes (literature-tuned, values in config.js PHYSICS):
//  - friction mu(v) proportional to v^-1/2 (Jensen & Shegelski; Murata
//    2022): the stone holds its line early, curl loads late (~0.85 m
//    of bend on a draw), and it dies quickly at the end.
//  - stone-stone restitution 0.90, momentum exchanged along the line
//    of centres, so hit-and-roll angles fall out of the geometry.
//  - sweeping cuts friction ~8% (Sonobe et al. 2024) and curl ~28%
//    (Taylor 1971); both fade as stone speed rises, so brushing a
//    fast takeout does almost nothing, as on real ice.
//  - pebble patches are a deterministic hash (+-1.5% friction): the
//    same sheet for player, AI simulation and replay, every run.

import { HOUSE, PHYSICS, SHEET, STONE_RADIUS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1 (counter-clockwise) .. 1 (clockwise), set at delivery
    angle: Math.random() * Math.PI * 2,
    moving: false,
    out: false,
    delivered: false,
    trail: [],
  };
}

export function cloneStone(stone) {
  return { ...stone, trail: [] };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= HOUSE.rings[0] + STONE_RADIUS * 0.35;
}

// Pebble is sprayed on by hand, so no two patches grip identically.
// A deterministic hash of the patch gives +-1.5% friction variation:
// the same ice for player, AI simulation and replays, every run.
function pebbleFactor(x, y) {
  const gx = Math.floor(x / 90);
  const gy = Math.floor(y / 90);
  let h = (gx * 374761393 + gy * 668265263) >>> 0;
  h = ((h ^ (h >> 13)) * 1274126177) >>> 0;
  return 1 + (((h ^ (h >> 16)) % 1000) / 1000 - 0.5) * 0.03;
}

// Deceleration at a given speed: mu rises as the stone slows, so it
// holds its line early and dies quickly at the end.
export function frictionAt(speed, x = 0, y = 0) {
  const factor = clamp(Math.sqrt(PHYSICS.frictionRefSpeed / Math.max(speed, 25)), 0.6, 2.4);
  return PHYSICS.friction * factor * pebbleFactor(x, y);
}

// Rough stopping distance from a speed, for AI sweeping judgement.
export function stoppingDistance(speed) {
  return (0.4 * Math.pow(speed, 2.5)) /
    (PHYSICS.friction * Math.sqrt(PHYSICS.frictionRefSpeed));
}

// One fixed physics step. `sweeping` is brush intensity 0..1 (true
// counts as full): less friction, straighter line, fading at speed.
export function stepStones(stones, dt, sweeping, events) {
  const sweep = sweeping === true ? 1 : clamp(sweeping || 0, 0, 1);
  for (const stone of stones) {
    if (stone.out || !stone.moving) continue;
    const speed = stoneSpeed(stone);
    if (speed <= 0) {
      stone.moving = false;
      continue;
    }

    const ux = stone.vx / speed;
    const uy = stone.vy / speed;

    // Sweeping only bites once the stone has slowed enough for the
    // warmed pebble to matter; at takeout weight it does almost nothing.
    const sweepEffect = sweep * clamp(PHYSICS.sweepFadeSpeed / Math.max(speed, 1), 0, 1);
    const friction = frictionAt(speed, stone.x, stone.y) *
      (1 - sweepEffect * (1 - PHYSICS.sweepFrictionFactor));

    // Curl: same direction as the turn, weakly dependent on how fast
    // the handle turns (double the rotation is not double the bend),
    // and loaded into the last third as friction rises.
    const spinFactor = Math.sign(stone.spin) * (0.45 + 0.55 * Math.abs(stone.spin));
    const lateBoost = clamp(150 / Math.max(speed, 55), 0.3, 1.9);
    const curlAccel = spinFactor * friction * PHYSICS.curlShare * lateBoost *
      (1 - sweepEffect * (1 - PHYSICS.sweepCurlFactor));
    stone.vx += -uy * curlAccel * dt;
    stone.vy += ux * curlAccel * dt;

    // Friction always opposes travel and can stop the stone outright.
    const newSpeed = Math.max(0, stoneSpeed(stone) - friction * dt);
    if (newSpeed <= PHYSICS.stopSpeed && speed < 60) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    } else {
      const scale = newSpeed / Math.max(stoneSpeed(stone), 0.0001);
      stone.vx *= scale;
      stone.vy *= scale;
    }

    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.9;
    stone.spin *= Math.max(0, 1 - dt * 0.012);

    if (stone.trail.length === 0 ||
        Math.hypot(stone.x - stone.trail[stone.trail.length - 1].x,
                   stone.y - stone.trail[stone.trail.length - 1].y) > 14) {
      stone.trail.push({ x: stone.x, y: stone.y, life: 1 });
      if (stone.trail.length > 46) stone.trail.shift();
    }
  }

  collideStones(stones, events);
  removeOutOfPlay(stones, events);
}

function collideStones(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never sink into each other.
      const overlap = (minDist - dist) / 2 + 0.05;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      // Equal-mass elastic exchange along the line of centres.
      const aNormal = a.vx * nx + a.vy * ny;
      const bNormal = b.vx * nx + b.vy * ny;
      if (aNormal - bNormal <= 0) continue;
      const impulse = (aNormal - bNormal) * PHYSICS.restitution;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;

      // A glancing hit passes a little rotation to the struck stone.
      const tangent = -ny * (a.vx - b.vx) + nx * (a.vy - b.vy);
      b.spin = clamp(b.spin + tangent * 0.0012 + a.spin * 0.18, -1, 1);
      a.spin = clamp(a.spin * 0.72, -1, 1);

      a.moving = stoneSpeed(a) > PHYSICS.stopSpeed;
      b.moving = stoneSpeed(b) > PHYSICS.stopSpeed;
      if (events) events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.abs(aNormal - bNormal) });
    }
  }
}

function removeOutOfPlay(stones, events) {
  for (const stone of stones) {
    if (stone.out || !stone.delivered) continue;
    const pastBack = stone.x - STONE_RADIUS > SHEET.backX;
    const offSide = stone.y < SHEET.top - 6 || stone.y > SHEET.bottom + 6;
    const neverCrossedHog = !stone.moving && stone.x + STONE_RADIUS < SHEET.hogFarX &&
      stone.x > SHEET.hackX + 40 && !stone.touchedAnother;
    if (pastBack || offSide || neverCrossedHog) {
      stone.out = true;
      stone.moving = false;
      stone.vx = 0;
      stone.vy = 0;
      if (events) events.push({ type: 'out', stone });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Curling scoring: only the team with the stone closest to the button
// scores, one point per stone nearer than the opponent's best.
export function scoreEnd(stones) {
  const live = stones.filter((s) => inHouse(s));
  if (live.length === 0) return { team: -1, points: 0, counting: [] };
  const ranked = [...live].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const winner = ranked[0].team;
  const counting = [];
  for (const stone of ranked) {
    if (stone.team !== winner) break;
    counting.push(stone);
  }
  return { team: winner, points: counting.length, counting };
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
