// Rendering: the whole rink is drawn with Canvas 2D every frame — pebbled
// ice, painted house, granite stones with team handles, brush trails and
// sweepers, all wrapped in a television broadcast package: channel ident,
// LIVE scorebug, rolling ticker, commentary lower-third, replay wipe and
// a director's camera that pushes in on the house. No image assets at all.

import { DIFFICULTIES, ENDS_IN_MATCH, HOUSE, SHEET, SHOT_PRESETS, STONE_RADIUS, TEAMS, VIEW } from './config.js';
import { tickerItems } from './commentary.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function presetButtonRect(index) {
  return { x: 372 + index * 168, y: 642, w: 152, h: 52 };
}

export function playButtonRect() {
  return { x: VIEW.width / 2 - 150, y: 430, w: 300, h: 62 };
}

export function difficultyButtonRect(index) {
  return { x: VIEW.width / 2 - 270 + index * 186, y: 336, w: 174, h: 58 };
}

// Corner icons in the scorebug: sound, voice commentary, pause, help.
export function iconButtonRect(index) {
  return { x: VIEW.width - 252 + index * 54, y: 24, w: 46, h: 40 };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic pebble speckle so the ice texture is stable frame to frame.
function pebble(ctx) {
  let seed = 987654321;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.clip();
  for (let i = 0; i < 2600; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    const r = 0.7 + rand() * 1.7;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(148,190,220,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Long skate-polished sheen bands along the sheet.
  for (let i = 0; i < 7; i++) {
    const y = SHEET.top + 36 + i * 62;
    const grad = ctx.createLinearGradient(SHEET.left, y, SHEET.right, y);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(SHEET.left, y, SHEET.right - SHEET.left, 22);
  }
  ctx.restore();
}

function drawSheet(ctx, time) {
  // Arena surround and boards.
  ctx.fillStyle = '#0a1c2c';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Animated aurora ribbons drifting over the arena roofline.
  const ribbons = [
    ['rgba(45,212,191,0.20)', 0.9, 26],
    ['rgba(96,165,250,0.16)', 1.4, 44],
    ['rgba(167,139,250,0.15)', 2.1, 62],
  ];
  for (const [colour, phase, baseY] of ribbons) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = baseY + Math.sin(x * 0.004 + time * 0.00035 + phase) * 16
        + Math.sin(x * 0.011 - time * 0.00022 + phase) * 7;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW.width, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#123a56';
  roundedRect(ctx, SHEET.left - 18, SHEET.top - 18, SHEET.right - SHEET.left + 36, SHEET.bottom - SHEET.top + 36, 22);
  ctx.fill();
  ctx.fillStyle = '#f4c542';
  ctx.fillRect(SHEET.left - 18, SHEET.top - 18, SHEET.right - SHEET.left + 36, 5);
  ctx.fillRect(SHEET.left - 18, SHEET.bottom + 13, SHEET.right - SHEET.left + 36, 5);

  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#f4fbff');
  ice.addColorStop(0.5, '#e2f2fa');
  ice.addColorStop(1, '#f6fcff');
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  pebble(ctx);

  // House rings, painted under the lines.
  const ringColours = ['#1d6fb8', '#ffffff', '#d63a4e', '#ffffff'];
  HOUSE.rings.forEach((r, i) => {
    ctx.fillStyle = ringColours[i];
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = 'rgba(20,60,90,0.35)';
  ctx.lineWidth = 1.5;
  HOUSE.rings.forEach((r) => {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Lines: centre, tee, hog lines and back line.
  ctx.strokeStyle = 'rgba(30,90,140,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centreY);
  ctx.lineTo(SHEET.right, SHEET.centreY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(HOUSE.x, SHEET.top);
  ctx.lineTo(HOUSE.x, SHEET.bottom);
  ctx.stroke();

  ctx.fillStyle = 'rgba(214,58,78,0.85)';
  ctx.fillRect(SHEET.hogNearX - 3, SHEET.top, 6, SHEET.bottom - SHEET.top);
  ctx.fillRect(SHEET.hogFarX - 3, SHEET.top, 6, SHEET.bottom - SHEET.top);
  ctx.fillStyle = 'rgba(30,90,140,0.7)';
  ctx.fillRect(SHEET.backX - 2, SHEET.top, 4, SHEET.bottom - SHEET.top);

  ctx.fillStyle = 'rgba(20,60,90,0.75)';
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogFarX, SHEET.top + 24);
  ctx.fillText('BACK LINE', SHEET.backX, SHEET.top + 24);
  ctx.fillText('TEE', HOUSE.x, SHEET.bottom - 12);

  // The hack: two rubber footholds the thrower pushes from.
  ctx.fillStyle = '#243447';
  roundedRect(ctx, SHEET.hackX - 26, SHEET.centreY - 34, 16, 26, 5);
  ctx.fill();
  roundedRect(ctx, SHEET.hackX - 26, SHEET.centreY + 8, 16, 26, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,60,90,0.75)';
  ctx.fillText('HACK', SHEET.hackX - 18, SHEET.centreY + 64);
}

function drawBrushTrail(ctx, state) {
  for (const mark of state.brushMarks) {
    const alpha = Math.max(0, mark.life) * 0.20;
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    roundedRect(ctx, -22, -11, 44, 22, 11);
    ctx.fill();
    ctx.strokeStyle = `rgba(120,180,220,${alpha + 0.08})`;
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-26, i * 5);
      ctx.lineTo(26, i * 5);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStone(ctx, stone, highlighted) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);

  // Contact shadow and polished granite body.
  ctx.fillStyle = 'rgba(15,45,70,0.30)';
  ctx.beginPath();
  ctx.ellipse(3, 6, STONE_RADIUS + 2, STONE_RADIUS - 3, 0, 0, Math.PI * 2);
  ctx.fill();

  const granite = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_RADIUS + 2);
  granite.addColorStop(0, '#fdfefe');
  granite.addColorStop(0.55, '#c9d6de');
  granite.addColorStop(1, '#7e939f');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,65,85,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Running band speckle.
  ctx.strokeStyle = 'rgba(90,115,130,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS - 3.5, 0, Math.PI * 2);
  ctx.stroke();

  // Specular glint on the polished granite shoulder.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-7, -9, 5.5, 3.2, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Team-coloured handle, turning with the stone's rotation.
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.dark;
  roundedRect(ctx, -3.2, -13, 6.4, 26, 3.2);
  ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath();
  ctx.arc(0, -10, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (highlighted) {
    ctx.save();
    ctx.strokeStyle = 'rgba(244,197,66,0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSweepers(ctx, state, time) {
  const stone = state.travellingStone;
  if (!stone || !state.sweeping) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const px = -uy;
  const py = ux;
  for (const side of [-1, 1]) {
    const sway = Math.sin(time * 0.045 + side * 1.7) * 13;
    const bx = stone.x + ux * 42 + px * (side * 24 + sway);
    const by = stone.y + uy * 42 + py * (side * 24 + sway);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    // Brush head working the ice.
    ctx.fillStyle = '#f4c542';
    roundedRect(ctx, -24, -7, 48, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#243447';
    roundedRect(ctx, -24, 3, 48, 5, 2);
    ctx.fill();
    // Handle up to the sweeper's hands.
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(side * 16, -58);
    ctx.stroke();
    ctx.fillStyle = TEAMS[stone.team].colour;
    ctx.beginPath();
    ctx.arc(side * 16, -62, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Fading tracks the travelling stones carve into the pebble.
function drawTrails(ctx, state) {
  for (const stone of state.stones) {
    if (stone.out || !stone.trail || stone.trail.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = stone.team === 0 ? 'rgba(22,119,210,0.13)' : 'rgba(214,58,78,0.13)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const point of stone.trail) ctx.lineTo(point.x, point.y);
    ctx.lineTo(stone.x, stone.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawIcons(ctx, state) {
  const glyphs = [
    state.muted ? '✕' : '♪',
    state.voiceOn ? 'VO' : 'vo',
    state.paused ? '▶' : '❚❚',
    '?',
  ];
  glyphs.forEach((glyph, i) => {
    const rect = iconButtonRect(i);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147,197,253,0.4)';
    ctx.stroke();
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `800 19px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(glyph, rect.x + rect.w / 2, rect.y + 27);
    ctx.restore();
  });
}

function drawScoreboard(ctx, state, time = 0) {
  ctx.save();
  // Broadcast scorebug: dark glass bar, gold keyline, channel ident left.
  const barGrad = ctx.createLinearGradient(36, 18, 36, 110);
  barGrad.addColorStop(0, 'rgba(10,34,56,0.96)');
  barGrad.addColorStop(1, 'rgba(5,18,32,0.94)');
  ctx.fillStyle = barGrad;
  roundedRect(ctx, 36, 18, VIEW.width - 72, 92, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f4c542';
  ctx.fillRect(52, 106, VIEW.width - 104, 3);

  // Channel ident: house roundel + wordmark, like a station logo bug.
  ctx.save();
  ctx.translate(76, 52);
  const ringColours = ['#1d6fb8', '#ffffff', '#d63a4e', '#ffffff'];
  [17, 12, 7.5, 3].forEach((r, i) => {
    ctx.fillStyle = ringColours[i];
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText('AURORA', 104, 50);
  ctx.fillStyle = '#f4c542';
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText('SPORTS', 104, 76);

  // LIVE pill with a pulsing record dot.
  const liveOn = state.phase !== 'menu';
  const pulse = 0.65 + 0.35 * Math.sin(time * 0.006);
  ctx.fillStyle = liveOn ? '#d63a4e' : 'rgba(255,255,255,0.18)';
  roundedRect(ctx, 238, 32, 86, 30, 8);
  ctx.fill();
  ctx.fillStyle = liveOn ? `rgba(255,255,255,${pulse})` : 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(256, 47, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 19px ${FONT}`;
  ctx.fillText(liveOn ? 'LIVE' : 'STUDIO', 268, 54);
  ctx.fillStyle = 'rgba(220,240,255,0.75)';
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('极光体育台 · 直播', 238, 82);

  // End, hammer and stones still to come.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText(`END ${Math.min(state.end, ENDS_IN_MATCH)} / ${ENDS_IN_MATCH}`, 452, 54);
  const hammerTeam = TEAMS[state.hammer];
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = hammerTeam.light;
  ctx.fillText(`HAMMER ${hammerTeam.short}`, 452, 84);

  // Big score, team-colour plates like a TV scorebug.
  ctx.font = `900 42px ${FONT}`;
  ctx.fillStyle = TEAMS[0].light;
  ctx.textAlign = 'right';
  ctx.fillText(`${TEAMS[0].short} ${state.scores[0]}`, 690, 68);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'center';
  ctx.fillText('—', 714, 68);
  ctx.fillStyle = TEAMS[1].light;
  ctx.textAlign = 'left';
  ctx.fillText(`${state.scores[1]} ${TEAMS[1].short}`, 738, 68);

  // End-by-end mini table and remaining-stone pips.
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,255,0.8)';
  ctx.textAlign = 'center';
  const endsText = state.endScores.length
    ? state.endScores.map((e, i) => `E${i + 1} ${e[0]}-${e[1]}`).join('   ')
    : 'first end under way';
  ctx.fillText(endsText, 712, 94);

  for (const team of TEAMS) {
    const remaining = 8 - state.thrown[team.id];
    const startX = team.id === 0 ? 104 : 872;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < remaining ? team.colour : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(startX + i * 19 + 7, 96, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Rolling information ticker between the sheet and the control panel,
// the strip every sports channel runs along the bottom of the picture.
function drawTicker(ctx, state, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,18,32,0.96)';
  ctx.fillRect(36, 576, VIEW.width - 72, 20);
  ctx.fillStyle = '#d63a4e';
  ctx.fillRect(36, 576, 118, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('赛况 TICKER', 95, 591);

  const text = tickerItems(state, TEAMS);
  ctx.font = `700 13.5px ${FONT}`;
  const width = Math.max(1, ctx.measureText(text).width);
  const speed = state.phase === 'menu' ? 0.028 : 0.045; // px per ms
  const offset = (time * speed) % width;
  ctx.beginPath();
  ctx.rect(154, 576, VIEW.width - 72 - 118, 20);
  ctx.clip();
  ctx.fillStyle = 'rgba(234,246,255,0.92)';
  ctx.textAlign = 'left';
  for (let x = 160 - offset; x < VIEW.width - 36; x += width) {
    ctx.fillText(text, x, 591);
  }
  ctx.restore();
}

// Lower-third strap: commentary subtitles and player introductions slide
// in over the bottom-left of the picture, broadcast style.
function drawLowerThird(ctx, state) {
  const item = state.commentary;
  if (!item) return;
  const slide = Math.min(1, item.age / 0.32);
  const ease = 1 - (1 - slide) * (1 - slide);
  const fadeOut = Math.min(1, Math.max(0, (item.ttl - item.age) / 0.4));
  const x = 52 - (1 - ease) * 90;
  const y = 478;
  const w = 640;
  ctx.save();
  ctx.globalAlpha = Math.min(ease, fadeOut);
  // Strap body with angled team-colour edge.
  ctx.fillStyle = 'rgba(5,18,32,0.90)';
  roundedRect(ctx, x, y, w, 88, 10);
  ctx.fill();
  ctx.fillStyle = item.accent || '#f4c542';
  ctx.fillRect(x, y, 8, 88);
  ctx.fillStyle = '#d63a4e';
  roundedRect(ctx, x + 18, y + 10, 150, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(item.tag || 'COMMENTARY 解说', x + 93, y + 26);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 19px ${FONT}`;
  const en = item.en.length > 58 ? `${item.en.slice(0, 57)}…` : item.en;
  ctx.fillText(en, x + 18, y + 58);
  ctx.fillStyle = 'rgba(201,236,255,0.92)';
  ctx.font = `600 15.5px ${FONT}`;
  ctx.fillText(item.zh, x + 18, y + 80);
  ctx.restore();
}

// Replay wipe + ghost trajectory: after a heavy hit the director cuts to
// a slow-motion re-run of the recorded stone positions.
function drawReplay(ctx, state) {
  const replay = state.replay;
  if (!replay || !replay.active) return;
  const t = replay.age / replay.duration;
  ctx.save();
  // Diagonal wipe bars sweeping across at the cut points.
  const wipe = t < 0.14 ? t / 0.14 : t > 0.88 ? (1 - t) / 0.12 : 0;
  if (wipe > 0) {
    ctx.fillStyle = 'rgba(244,197,66,0.88)';
    for (let i = 0; i < 3; i++) {
      const bx = -320 + wipe * (VIEW.width + 640) - i * 64;
      ctx.beginPath();
      ctx.moveTo(bx, VIEW.height);
      ctx.lineTo(bx + 92, 0);
      ctx.lineTo(bx + 128, 0);
      ctx.lineTo(bx + 36, VIEW.height);
      ctx.closePath();
      ctx.fill();
    }
  }
  // REPLAY bug, top-right under the scorebug.
  ctx.fillStyle = 'rgba(5,18,32,0.92)';
  roundedRect(ctx, VIEW.width - 252, 122, 216, 44, 10);
  ctx.fill();
  ctx.strokeStyle = '#f4c542';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f4c542';
  ctx.font = `900 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('◀◀ REPLAY', VIEW.width - 144, 153);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('慢动作回放 · 点击跳过', VIEW.width - 144, 182 - 4);

  // Ghost stones along the recorded frames, eased slow-motion. They live
  // in sheet coordinates, so re-apply the director's camera transform.
  const frames = replay.frames;
  if (frames.length > 1) {
    const cam = state.camera || { x: 640, y: 353, zoom: 1 };
    ctx.save();
    if (Math.abs(cam.zoom - 1) > 0.001) {
      ctx.translate(640, 353);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
    }
    const pos = Math.min(0.999, Math.max(0, (t - 0.08) / 0.8));
    const index = pos * (frames.length - 1);
    const lo = Math.floor(index);
    const hi = Math.min(frames.length - 1, lo + 1);
    const frac = index - lo;
    // Trail of the travelling stone up to the current replay instant.
    ctx.strokeStyle = 'rgba(244,197,66,0.75)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= lo; i++) {
      const s = frames[i][replay.focusIndex];
      if (!s) continue;
      if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    frames[lo].forEach((s, i) => {
      const next = frames[hi][i] || s;
      const ghost = {
        ...s,
        x: s.x + (next.x - s.x) * frac,
        y: s.y + (next.y - s.y) * frac,
      };
      ctx.globalAlpha = 0.82;
      drawStone(ctx, ghost, false);
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }
  ctx.restore();
}

function drawAimGuide(ctx, state) {
  if (!state.aimPath || state.aimPath.length < 2) return;
  ctx.save();
  // The preview is a true physics simulation, so the dashed line already
  // bends with the chosen turn and stops where the stone would rest.
  ctx.strokeStyle = 'rgba(11,79,143,0.75)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.setLineDash([2, 11]);
  ctx.beginPath();
  ctx.moveTo(state.aimPath[0].x, state.aimPath[0].y);
  for (const point of state.aimPath) ctx.lineTo(point.x, point.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // First predicted contact, marked so takeout lines read at a glance.
  if (state.aimContact) {
    ctx.strokeStyle = 'rgba(214,58,78,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.aimContact.x, state.aimContact.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(214,58,78,0.95)';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('CONTACT', state.aimContact.x, state.aimContact.y - 22);
  }

  // Ghost stone at the predicted resting spot.
  const end = state.aimPath[state.aimPath.length - 1];
  ctx.fillStyle = 'rgba(22,119,210,0.20)';
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(11,79,143,0.95)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(11,79,143,0.95)';
  ctx.beginPath();
  ctx.arc(end.x, end.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawControlPanel(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,26,42,0.92)';
  roundedRect(ctx, 36, 596, VIEW.width - 72, 108, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.35)';
  ctx.stroke();

  // Whose stone and the skip's call.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText(state.headline, 58, 630);
  ctx.fillStyle = 'rgba(220,240,255,0.82)';
  ctx.font = `600 15px ${FONT}`;
  const instruction = state.instruction.length > 44
    ? `${state.instruction.slice(0, 43)}…`
    : state.instruction;
  ctx.fillText(instruction, 58, 656);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = 'rgba(159,216,255,0.75)';
  ctx.fillText('Q/E turn · sweep: wiggle or S', 58, 682);
  ctx.fillText('P pause · R restart · H help · M sound · V voice · B crowd', 58, 700 - 4);

  // Shot preset buttons.
  SHOT_PRESETS.forEach((preset, i) => {
    const rect = presetButtonRect(i);
    const active = state.preset === i && state.phase === 'aim';
    ctx.fillStyle = active ? '#1677d2' : 'rgba(255,255,255,0.10)';
    roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.strokeStyle = active ? '#8fd0ff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 2.5 : 1.2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText(`${preset.key}  ${preset.name}`, rect.x + rect.w / 2, rect.y + 24);
    ctx.font = `600 12.5px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText(preset.note, rect.x + rect.w / 2, rect.y + 42);
  });

  // Weight meter with the preset band and the live charge.
  const meter = { x: 916, y: 640, w: 306, h: 26 };
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundedRect(ctx, meter.x, meter.y, meter.w, meter.h, 13);
  ctx.fill();
  const preset = SHOT_PRESETS[state.preset];
  const inBand = state.phase === 'charging' && Math.abs(state.power - preset.power) <= 0.035;
  ctx.fillStyle = inBand ? 'rgba(244,197,66,0.95)' : 'rgba(244,197,66,0.55)';
  const bandX = meter.x + (preset.power - 0.035) * meter.w;
  roundedRect(ctx, bandX, meter.y + 3, 0.07 * meter.w, meter.h - 6, 8);
  ctx.fill();
  // Quarter ticks so weight is readable at a glance.
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 1; i < 4; i++) {
    ctx.fillRect(meter.x + (meter.w / 4) * i - 1, meter.y + 4, 2, meter.h - 8);
  }
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = inBand ? '#f4c542' : 'rgba(244,197,66,0.85)';
  ctx.fillText(preset.name, bandX + 0.035 * meter.w, meter.y - 24);
  if (state.power > 0) {
    const grad = ctx.createLinearGradient(meter.x, 0, meter.x + meter.w, 0);
    grad.addColorStop(0, '#2dd4bf');
    grad.addColorStop(0.6, '#f4c542');
    grad.addColorStop(1, '#d63a4e');
    ctx.fillStyle = grad;
    roundedRect(ctx, meter.x + 3, meter.y + 3, Math.max(10, state.power * (meter.w - 6)), meter.h - 6, 10);
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText('WEIGHT', meter.x, meter.y - 10);
  ctx.textAlign = 'right';
  ctx.fillText(state.phase === 'charging' ? `${Math.round(state.power * 100)}%` : 'hold to charge', meter.x + meter.w, meter.y - 10);

  // While a stone travels the meter becomes a live sweep-strength gauge;
  // otherwise it shows which way the handle is set.
  ctx.font = `700 15px ${FONT}`;
  if (state.phase === 'sliding') {
    const sweepW = 150;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundedRect(ctx, meter.x + meter.w - sweepW, meter.y + 36, sweepW, 14, 7);
    ctx.fill();
    if (state.sweepIntensity > 0.02) {
      ctx.fillStyle = '#2dd4bf';
      roundedRect(ctx, meter.x + meter.w - sweepW + 2, meter.y + 38,
        Math.max(8, state.sweepIntensity * (sweepW - 4)), 10, 5);
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = state.sweeping ? '#2dd4bf' : 'rgba(159,216,255,0.75)';
    ctx.fillText(state.sweeping ? 'SWEEPING!' : 'sweep: wiggle / S', meter.x + meter.w - sweepW - 12, meter.y + 49);
  } else {
    const turnText = state.spin < -0.15 ? '⟲ in-turn (curls left)' : state.spin > 0.15 ? '⟳ out-turn (curls right)' : 'no turn';
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(turnText, meter.x + meter.w, meter.y + 52);
  }
  ctx.restore();
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  // Ease-in: the card settles down and fades in over the first half second.
  const t = Math.min(1, state.bannerAge / 0.45);
  const ease = 1 - (1 - t) * (1 - t);
  ctx.save();
  ctx.globalAlpha = ease;
  ctx.fillStyle = 'rgba(6,20,34,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cardY = 208 + (1 - ease) * 26;
  ctx.fillStyle = 'rgba(8,26,42,0.96)';
  roundedRect(ctx, 240, cardY, 800, 268, 22);
  ctx.fill();
  const accent = state.banner.team === 0 ? TEAMS[0].colour
    : state.banner.team === 1 ? TEAMS[1].colour : '#f4c542';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = accent;
  roundedRect(ctx, 258, cardY + 14, 764, 6, 3);
  ctx.fill();
  // Studio strap across the settlement card.
  ctx.fillStyle = '#d63a4e';
  roundedRect(ctx, VIEW.width / 2 - 190, cardY + 18, 380, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.phase === 'over' ? 'FULL TIME · 终场演播室' : 'STUDIO ANALYSIS · 局间分析', VIEW.width / 2, cardY + 37);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 42px ${FONT}`;
  ctx.fillText(state.banner.title, VIEW.width / 2, cardY + 88);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,255,0.92)';
  state.banner.lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, cardY + 122 + i * 30);
  });

  // End-by-end score table.
  const tableY = cardY + 122 + state.banner.lines.length * 30 + 4;
  ctx.font = `800 17px ${FONT}`;
  const colW = 92;
  const startX = VIEW.width / 2 - (colW * (ENDS_IN_MATCH + 1)) / 2;
  ctx.fillStyle = 'rgba(159,216,255,0.85)';
  ctx.fillText('', startX + colW / 2, tableY);
  for (let e = 0; e < ENDS_IN_MATCH; e++) {
    ctx.fillText(`END ${e + 1}`, startX + colW * (e + 1) + colW / 2, tableY);
  }
  TEAMS.forEach((team, row) => {
    ctx.fillStyle = team.light;
    ctx.fillText(team.name, startX + colW / 2, tableY + 28 + row * 26);
    ctx.fillStyle = '#ffffff';
    for (let e = 0; e < ENDS_IN_MATCH; e++) {
      const value = state.endScores[e] ? state.endScores[e][row] : '·';
      ctx.fillText(String(value), startX + colW * (e + 1) + colW / 2, tableY + 28 + row * 26);
    }
  });
  ctx.restore();
}

function drawMenu(ctx, state, time = 0) {
  ctx.save();
  // Studio open: darkened arena, sweeping light bars, matchup card.
  ctx.fillStyle = 'rgba(4,14,26,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 3; i++) {
    const sweep = ((time * 0.05 + i * 430) % (VIEW.width + 500)) - 250;
    const grad = ctx.createLinearGradient(sweep, 0, sweep + 220, 0);
    grad.addColorStop(0, 'rgba(96,165,250,0)');
    grad.addColorStop(0.5, 'rgba(96,165,250,0.13)');
    grad.addColorStop(1, 'rgba(96,165,250,0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.transform(1, 0, -0.35, 1, 0, 0);
    ctx.fillRect(sweep, 0, 220, VIEW.height);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4c542';
  ctx.font = `900 21px ${FONT}`;
  ctx.fillText('A U R O R A   S P O R T S   ·   极 光 体 育 台', VIEW.width / 2, 168);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 76px ${FONT}`;
  ctx.fillText('AURORA SHEET', VIEW.width / 2, 238);
  ctx.shadowBlur = 0;

  // Matchup card: AZURE (you) versus CRIMSON (the skip).
  const cardY = 258;
  ctx.fillStyle = 'rgba(5,18,32,0.92)';
  roundedRect(ctx, VIEW.width / 2 - 330, cardY, 660, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,197,66,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = TEAMS[0].colour;
  ctx.fillRect(VIEW.width / 2 - 330, cardY, 10, 58);
  ctx.fillStyle = TEAMS[1].colour;
  ctx.fillRect(VIEW.width / 2 + 320, cardY, 10, 58);
  ctx.font = `900 30px ${FONT}`;
  ctx.fillStyle = TEAMS[0].light;
  ctx.textAlign = 'right';
  ctx.fillText('AZURE 蓝队', VIEW.width / 2 - 52, cardY + 40);
  ctx.fillStyle = '#f4c542';
  ctx.textAlign = 'center';
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText('VS', VIEW.width / 2, cardY + 39);
  ctx.fillStyle = TEAMS[1].light;
  ctx.textAlign = 'left';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText('CRIMSON 红队', VIEW.width / 2 + 52, cardY + 40);
  ctx.textAlign = 'center';

  // Difficulty picker.
  DIFFICULTIES.forEach((level, i) => {
    const rect = difficultyButtonRect(i);
    const active = state.difficulty === i;
    ctx.fillStyle = active ? '#1677d2' : 'rgba(8,26,42,0.85)';
    roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
    ctx.fill();
    ctx.strokeStyle = active ? '#8fd0ff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = active ? 2.5 : 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 20px ${FONT}`;
    ctx.fillText(level.name, rect.x + rect.w / 2, rect.y + 27);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(level.note, rect.x + rect.w / 2, rect.y + 47);
  });

  const rect = playButtonRect();
  ctx.fillStyle = '#1677d2';
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#8fd0ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText('▶  PLAY MATCH', VIEW.width / 2, rect.y + 42);

  // Three-step how-to strip, kept clear of the control panel below.
  const steps = [
    ['① AIM', 'mouse aims, Q/E\nsets the curl'],
    ['② WEIGHT', 'hold SPACE, release\nin the gold band'],
    ['③ SWEEP', 'wiggle mouse or hold S\nto run farther'],
  ];
  steps.forEach(([title, body], i) => {
    const x = VIEW.width / 2 - 330 + i * 230;
    ctx.fillStyle = 'rgba(8,26,42,0.82)';
    roundedRect(ctx, x, 512, 210, 66, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147,197,253,0.35)';
    ctx.stroke();
    ctx.fillStyle = '#9fd8ff';
    ctx.font = `900 16px ${FONT}`;
    ctx.fillText(title, x + 105, 536);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `600 13.5px ${FONT}`;
    body.split('\n').forEach((line, j) => ctx.fillText(line, x + 105, 556 + j * 17));
  });
  ctx.restore();
}

function drawOverlay(ctx, state) {
  if (!state.paused && !state.showHelp) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,20,34,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(8,26,42,0.97)';
  roundedRect(ctx, 340, state.showHelp ? 128 : 150, 600, state.showHelp ? 464 : 220, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  if (state.showHelp) {
    ctx.font = `900 36px ${FONT}`;
    ctx.fillText('HOW TO PLAY', VIEW.width / 2, 186);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = 'rgba(220,240,255,0.92)';
    const lines = [
      'Closest stone to the button scores, one point per',
      'stone beating the rival best. Hammer throws last.',
      '',
      'Aim — mouse (A/D fine-adjust)    Turn — Q / E',
      'Shot call — 1 guard · 2 draw · 3 takeout',
      'Weight — hold SPACE or mouse, release to deliver',
      'Sweep — wiggle the mouse or hold S while it travels',
      'F fast-forward · P pause · R restart · M sound',
      'V spoken commentary · B crowd ambience',
      '',
      'A stone that stops short of the far hog line, or',
      'slides past the back line, is removed from play.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 230 + i * 30));
  } else {
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, 248);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = 'rgba(220,240,255,0.92)';
    ctx.fillText('Press P to resume · R to restart the match', VIEW.width / 2, 298);
  }
  ctx.restore();
}

export function drawScene(ctx, state, time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0a1c2c';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  // Director's camera: eases toward the house while a stone travels and
  // settles back to the wide shot for aiming. Purely presentational —
  // input and physics always work in logical sheet coordinates.
  const cam = state.camera || { x: 640, y: 353, zoom: 1 };
  if (Math.abs(cam.zoom - 1) > 0.001) {
    ctx.translate(640, 353);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
  }
  drawSheet(ctx, time);
  drawTrails(ctx, state);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' || state.phase === 'charging' || state.phase === 'aiAim') {
    drawAimGuide(ctx, state);
  }
  const sorted = [...state.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    drawStone(ctx, stone, state.countingIds.has(stone.id));
  }
  drawSweepers(ctx, state, time);

  // Particles from stone contact.
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Impact flash rings expanding from stone contact.
  for (const flash of state.flashes) {
    ctx.strokeStyle = `rgba(244,197,66,${Math.max(0, flash.life) * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, flash.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Broadcast furniture always sits in screen space, above the picture.
  drawScoreboard(ctx, state, time);
  drawIcons(ctx, state);
  drawTicker(ctx, state, time);
  drawControlPanel(ctx, state);
  if (state.phase !== 'menu') drawLowerThird(ctx, state);
  drawReplay(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state, time);
  drawBanner(ctx, state);
  drawOverlay(ctx, state);
}
