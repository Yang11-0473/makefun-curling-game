// Rendering: the whole rink is drawn with Canvas 2D every frame — pebbled
// ice, painted house, granite stones with team handles, brush trails,
// sweepers, scoreboard and control panel. No image assets at all.

import { DIFFICULTIES, ENDS_IN_MATCH, HOUSE, SHEET, SHOT_PRESETS, STONE_RADIUS, TEAMS, VIEW } from './config.js';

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

// Corner icons in the scoreboard: sound, pause, help.
export function iconButtonRect(index) {
  return { x: VIEW.width - 196 + index * 54, y: 24, w: 46, h: 40 };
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
  const glyphs = [state.muted ? '✕' : '♪', state.paused ? '▶' : '❚❚', '?'];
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

function drawScoreboard(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,26,42,0.88)';
  roundedRect(ctx, 36, 18, VIEW.width - 72, 92, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText('AURORA SHEET', 58, 56);
  ctx.fillStyle = 'rgba(220,240,255,0.75)';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('curling under northern lights', 58, 82);

  // End, hammer and stones still to come.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText(`END ${Math.min(state.end, ENDS_IN_MATCH)} / ${ENDS_IN_MATCH}`, 430, 54);
  const hammerTeam = TEAMS[state.hammer];
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = hammerTeam.light;
  ctx.fillText(`HAMMER: ${hammerTeam.name}`, 430, 84);

  // Big score.
  ctx.font = `900 44px ${FONT}`;
  ctx.fillStyle = TEAMS[0].light;
  ctx.textAlign = 'right';
  ctx.fillText(`${TEAMS[0].name} ${state.scores[0]}`, 742, 68);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'center';
  ctx.fillText('—', 766, 68);
  ctx.fillStyle = TEAMS[1].light;
  ctx.textAlign = 'left';
  ctx.fillText(`${state.scores[1]} ${TEAMS[1].name}`, 790, 68);

  // End-by-end mini table and remaining-stone pips.
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,255,0.8)';
  ctx.textAlign = 'center';
  const endsText = state.endScores.length
    ? state.endScores.map((e, i) => `E${i + 1} ${e[0]}-${e[1]}`).join('   ')
    : 'first end under way';
  ctx.fillText(endsText, 730, 94);

  for (const team of TEAMS) {
    const remaining = 8 - state.thrown[team.id];
    const startX = team.id === 0 ? 58 : VIEW.width - 58 - 8 * 19;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < remaining ? team.colour : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(startX + i * 19 + 7, 96, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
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
  ctx.fillText('P pause · R restart · H help · M sound', 58, 700 - 4);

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

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 46px ${FONT}`;
  ctx.fillText(state.banner.title, VIEW.width / 2, cardY + 72);
  ctx.font = `600 21px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,255,0.92)';
  state.banner.lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, cardY + 112 + i * 32);
  });

  // End-by-end score table.
  const tableY = cardY + 112 + state.banner.lines.length * 32 + 6;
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

function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,20,34,0.46)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 80px ${FONT}`;
  ctx.fillText('AURORA SHEET', VIEW.width / 2, 238);
  ctx.font = `700 25px ${FONT}`;
  ctx.fillStyle = '#c9ecff';
  ctx.fillText('Four ends against the Crimson skip — draw, guard, take out, sweep it home.', VIEW.width / 2, 282);
  ctx.shadowBlur = 0;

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
  roundedRect(ctx, 340, 150, 600, state.showHelp ? 420 : 220, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  if (state.showHelp) {
    ctx.font = `900 36px ${FONT}`;
    ctx.fillText('HOW TO PLAY', VIEW.width / 2, 208);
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
      '',
      'A stone that stops short of the far hog line, or',
      'slides past the back line, is removed from play.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 252 + i * 30));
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
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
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

  drawScoreboard(ctx, state);
  drawIcons(ctx, state);
  drawControlPanel(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  drawBanner(ctx, state);
  drawOverlay(ctx, state);
}
