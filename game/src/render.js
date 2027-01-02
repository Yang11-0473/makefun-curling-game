// Rendering: the whole rink is drawn with Canvas 2D every frame —
// pebbled, scratched ice, painted house, numbered granite stones, brush
// trails and sweepers. The sheet owns the picture: during play the
// broadcast furniture shrinks to slim strips (end, score, hammer,
// stones left; shot calls and the weight meter), and the full
// scorebar, ticker and control panel only expand over the ice on the
// cover and the between-ends paper scorecard. Restrained type:
// hierarchy comes from layout and rules, not poster-sized lettering.
// No image assets at all.

import { DIFFICULTIES, ENDS_IN_MATCH, HOUSE, SHEET, SHOT_PRESETS, STONE_RADIUS, TEAMS, VIEW } from './config.js';
import { tickerItems } from './commentary.js';
import { LANGS, loreFor, pick, tr } from './i18n.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
// Club-night palette: ice, ink, paper, wood, muted handle colours.
const INK = '#1d2421';
// Card paper follows the house lights: cream at night, plain
// white in daylight. Set per frame in drawScene.
let PAPER = '#efe9da';
const WOOD = '#8a6a4a';

// Two house lights. Night is the club after six: dark boards, paper
// type. Daylight is
// white — surround, boards and panels — with ink type. The ice, house
// paint and stones do not change, only the furniture around them.
// Chosen in Settings, night by default.
const THEMES = {
 dark: {
  surround: '#171d1a', boards: '#26302b', ice: '#e6eef0', sheen: 1, paper: '#efe9da', paperRgb: '239,233,218',
  sponsorA: '#232b27', sponsorB: '#20271f',
  chromeInk: '#e6e2d6', accent: '#a9c4d8',
  bar: (a) => `rgba(20,25,22,${a})`,
  panel: (a) => `rgba(24,30,27,${a})`,
  text: (a) => `rgba(230,226,214,${a})`,
  stroke: (a) => `rgba(169,196,216,${a})`,
  dim: (a) => `rgba(16,20,18,${a})`,
  teamText: (team) => team.light,
 },
 light: {
  surround: '#f5f7f6', boards: '#dde4e1', ice: '#f4f6f4', sheen: 0.45,
  paper: '#ffffff', paperRgb: '255,255,255',
  sponsorA: '#eef1f0', sponsorB: '#e4e9e7',
  chromeInk: '#1c2420', accent: '#2e5f8a',
  bar: (a) => `rgba(255,255,255,${a})`,
  panel: (a) => `rgba(255,255,255,${a})`,
  text: (a) => `rgba(28,36,32,${a})`,
  stroke: (a) => `rgba(46,95,138,${a})`,
  dim: (a) => `rgba(80,92,86,${a * 0.5})`,
  teamText: (team) => team.colour,
 },
};
let P = THEMES.dark;

// Shot presets live in the slim bottom strip used during play.
export function presetButtonRect(index) {
 return { x: 356 + index * 158, y: 641, w: 146, h: 56 };
}

// The one big button a thumb needs: hold to charge, then hold to sweep.
export function actionButtonRect() {
 return { x: 1006, y: 496, w: 238, h: 66 };
}

// Turn toggle for touch (Shift tap on a keyboard).
export function turnButtonRect() {
 return { x: 52, y: 440, w: 216, h: 56 };
}

// One-tap restart, always visible during a match (4399 habit: never
// make the player hunt for a fresh game).
export function restartButtonRect() {
 return { x: 1080, y: 16, w: 104, h: 32 };
}

export function rulesButtonRect() {
 return { x: VIEW.width / 2 - 150, y: 560, w: 300, h: 34 };
}

export function langButtonRect(index) {
 const col = index % 4;
 const rowIdx = Math.floor(index / 4);
 return { x: VIEW.width / 2 - 330 + col * 170, y: 300 + rowIdx * 84, w: 154, h: 68 };
}

export function playButtonRect() {
 return { x: VIEW.width / 2 - 150, y: 390, w: 300, h: 62 };
}

export function difficultyButtonRect(index) {
 return { x: VIEW.width / 2 - 270 + index * 186, y: 314, w: 174, h: 58 };
}

// One corner button only: Settings. Sound, voice, pause, rules,
// language and the house lights all live behind it, so the picture
// carries no row of icons.
export function settingsButtonRect() {
 return { x: VIEW.width - 84, y: 16, w: 48, h: 32 };
}

// Settings card geometry, shared with the hit-testing in main.js.
export function settingsCardRect() {
 return { x: VIEW.width / 2 - 280, y: 84, w: 560, h: 556 };
}

// Rows: 0 appearance (two halves), 1 sound, 2 voice, 3 pause,
// 4 rules, 5 language. Close sits under the last row.
export function settingsRowRect(index) {
 const card = settingsCardRect();
 return { x: card.x + 48, y: card.y + 118 + index * 62, w: card.w - 96, h: 50 };
}

export function themeButtonRect(index) {
 const row = settingsRowRect(0);
 const w = (row.w - 8) / 2;
 return { x: row.x + index * (w + 8), y: row.y, w, h: row.h };
}

export function settingsCloseRect() {
 const card = settingsCardRect();
 return { x: VIEW.width / 2 - 90, y: card.y + card.h - 66, w: 180, h: 44 };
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

// Deterministic pebble speckle so the ice texture is stable frame to
// frame: fine grain, skate scratches, scuffed patches where stones have
// been sliding all evening. No sheen bands, no glow — just worked ice.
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
 for (let i = 0; i < 18; i++) {
  const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
  const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
  ctx.fillStyle = rand() > 0.5 ? 'rgba(165,188,196,0.06)' : 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(x, y, 70 + rand() * 160, 18 + rand() * 44, rand() * 0.5 - 0.25, 0, Math.PI * 2);
  ctx.fill();
 }
 for (let i = 0; i < 1900; i++) {
  const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
  const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
  const r = 0.65 + rand() * 1.35;
  ctx.fillStyle = rand() > 0.42 ? 'rgba(255,255,255,0.48)' : 'rgba(148,170,178,0.16)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
 }
 ctx.lineCap = 'round';
 for (let i = 0; i < 280; i++) {
  const nearEnd = rand() > 0.55;
  const x = nearEnd
   ? (rand() > 0.5 ? SHEET.hackX + rand() * 260 - 60 : HOUSE.x + rand() * 320 - 200)
   : SHEET.left + rand() * (SHEET.right - SHEET.left);
  const y = SHEET.centreY + (rand() - 0.5) * (SHEET.bottom - SHEET.top) * 0.92;
  const len = 16 + rand() * 68;
  const tilt = (rand() - 0.5) * 0.16;
  ctx.strokeStyle = rand() > 0.4 ? 'rgba(255,255,255,0.34)' : 'rgba(138,162,172,0.15)';
  ctx.lineWidth = 0.7 + rand() * 0.7;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + len, y + len * tilt);
  ctx.stroke();
 }
 for (let i = 0; i < 24; i++) {
  const a = rand() * Math.PI * 2;
  const r = 60 + rand() * 110;
  ctx.strokeStyle = 'rgba(145,168,176,0.12)';
  ctx.lineWidth = 1.2 + rand() * 1.2;
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, r, a, a + 0.25 + rand() * 0.45);
  ctx.stroke();
 }
 ctx.restore();
}

function drawSheet(ctx, time) {
 ctx.fillStyle = P.surround;
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);
 ctx.fillStyle = P.boards;
 roundedRect(ctx, SHEET.left - 18, SHEET.top - 18, SHEET.right - SHEET.left + 36, SHEET.bottom - SHEET.top + 36, 6);
 ctx.fill();
 ctx.fillStyle = WOOD;
 ctx.fillRect(SHEET.left - 18, SHEET.top - 18, SHEET.right - SHEET.left + 36, 4);
 ctx.fillRect(SHEET.left - 18, SHEET.bottom + 14, SHEET.right - SHEET.left + 36, 4);

 const sponsors = ['MILL ROAD BAKERY', 'NORTH END MOTORS', 'HARBOUR HARDWARE', 'EST. 1962'];
 ctx.font = `600 10.5px ${FONT}`;
 ctx.textAlign = 'center';
 sponsors.forEach((name, i) => {
  const x = 210 + i * 290;
  ctx.fillStyle = i % 2 ? P.sponsorB : P.sponsorA;
  ctx.fillRect(x - 132, SHEET.top - 15, 264, 15);
  ctx.strokeStyle = P.text(0.18);
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 132, SHEET.top - 15, 264, 15);
  ctx.fillStyle = P.text(0.74);
  ctx.fillText(name, x, SHEET.top - 4);
 });

 ctx.fillStyle = P.ice;
 ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
 const sf = P.sheen ?? 1;
 const sheen = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
 sheen.addColorStop(0, `rgba(130,158,170,${0.13 * sf})`);
 sheen.addColorStop(0.14, `rgba(255,255,255,${0.08 * sf})`);
 sheen.addColorStop(0.42, `rgba(255,255,255,${0.22 * sf})`);
 sheen.addColorStop(0.58, `rgba(255,255,255,${0.22 * sf})`);
 sheen.addColorStop(0.86, `rgba(255,255,255,${0.06 * sf})`);
 sheen.addColorStop(1, `rgba(120,148,160,${0.15 * sf})`);
 ctx.fillStyle = sheen;
 ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
 pebble(ctx);

 const ringColours = ['#2c6291', '#f0f5f7', '#b23b3b', '#f0f5f7'];
 HOUSE.rings.forEach((r, i) => {
  ctx.fillStyle = ringColours[i];
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
  ctx.fill();
 });
 ctx.strokeStyle = 'rgba(34,54,62,0.28)';
 ctx.lineWidth = 1.2;
 HOUSE.rings.forEach((r) => {
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
  ctx.stroke();
 });
 const glaze = ctx.createRadialGradient(HOUSE.x - 36, HOUSE.y - 44, 12, HOUSE.x, HOUSE.y, HOUSE.rings[0] + 8);
 glaze.addColorStop(0, 'rgba(255,255,255,0.20)');
 glaze.addColorStop(0.65, 'rgba(232,243,248,0.10)');
 glaze.addColorStop(1, 'rgba(232,243,248,0.02)');
 ctx.fillStyle = glaze;
 ctx.beginPath();
 ctx.arc(HOUSE.x, HOUSE.y, HOUSE.rings[0], 0, Math.PI * 2);
 ctx.fill();
 ctx.save();
 ctx.beginPath();
 ctx.arc(HOUSE.x, HOUSE.y, HOUSE.rings[0], 0, Math.PI * 2);
 ctx.clip();
 ctx.strokeStyle = 'rgba(233,235,228,0.35)';
 ctx.lineWidth = 3;
 for (const [dx, dy, len] of [[-70, -30, 90], [-20, 44, 120], [10, -72, 70], [-96, 18, 60]]) {
  ctx.beginPath();
  ctx.moveTo(HOUSE.x + dx, HOUSE.y + dy);
  ctx.lineTo(HOUSE.x + dx + len, HOUSE.y + dy + len * 0.12);
  ctx.stroke();
 }
 ctx.restore();

 ctx.lineWidth = 2;
 const wornLine = (x0, y0, x1, y1, colour) => {
  ctx.strokeStyle = colour;
  const steps = 26;
  for (let i = 0; i < steps; i++) {
   if (i % 7 === 5) continue; // a scuffed-out gap
   ctx.beginPath();
   ctx.moveTo(x0 + (x1 - x0) * (i / steps), y0 + (y1 - y0) * (i / steps));
   ctx.lineTo(x0 + (x1 - x0) * ((i + 1) / steps), y0 + (y1 - y0) * ((i + 1) / steps));
   ctx.stroke();
  }
 };
 wornLine(SHEET.left, SHEET.centreY, SHEET.right, SHEET.centreY, 'rgba(46,80,105,0.5)');
 wornLine(HOUSE.x, SHEET.top, HOUSE.x, SHEET.bottom, 'rgba(46,80,105,0.5)');

 ctx.fillStyle = 'rgba(168,58,58,0.8)';
 ctx.fillRect(SHEET.hogNearX - 3, SHEET.top, 6, SHEET.bottom - SHEET.top);
 ctx.fillRect(SHEET.hogFarX - 3, SHEET.top, 6, SHEET.bottom - SHEET.top);
 ctx.fillStyle = 'rgba(46,80,105,0.65)';
 ctx.fillRect(SHEET.backX - 2, SHEET.top, 4, SHEET.bottom - SHEET.top);

 ctx.fillStyle = 'rgba(40,55,50,0.7)';
 ctx.font = `600 12px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillText('HOG LINE', SHEET.hogFarX, SHEET.top + 22);
 ctx.fillText('BACK LINE', SHEET.backX, SHEET.top + 22);
 ctx.fillText('TEE', HOUSE.x, SHEET.bottom - 12);

 ctx.fillStyle = '#2b332f';
 roundedRect(ctx, SHEET.hackX - 26, SHEET.centreY - 34, 16, 26, 3);
 ctx.fill();
 roundedRect(ctx, SHEET.hackX - 26, SHEET.centreY + 8, 16, 26, 3);
 ctx.fill();
 ctx.fillStyle = 'rgba(40,55,50,0.7)';
 ctx.fillText('HACK', SHEET.hackX - 18, SHEET.centreY + 64);
}

function drawBrushTrail(ctx, state) {
 for (const mark of state.brushMarks) {
  const life = Math.max(0, Math.min(1, mark.life));
  const alpha = life * life * 0.34;
  ctx.save();
  ctx.translate(mark.x, mark.y);
  ctx.rotate(mark.angle);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
  glow.addColorStop(0, `rgba(255,255,255,${alpha + 0.14})`);
  glow.addColorStop(0.55, `rgba(190,226,244,${alpha * 0.65})`);
  glow.addColorStop(1, 'rgba(190,226,244,0)');
  ctx.fillStyle = glow;
  ctx.scale(1.25, 0.72);
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.9})`;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(16, 0);
  ctx.stroke();
  ctx.restore();
 }
}

function drawStone(ctx, stone, highlighted) {
 const team = TEAMS[stone.team];
 ctx.save();
 ctx.translate(stone.x, stone.y);

 ctx.fillStyle = 'rgba(20,34,40,0.34)';
 ctx.beginPath();
 ctx.ellipse(2.5, 6.5, STONE_RADIUS + 2.5, STONE_RADIUS - 2.5, 0, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = 'rgba(20,34,40,0.16)';
 ctx.beginPath();
 ctx.arc(0, 1.5, STONE_RADIUS + 1.2, 0, Math.PI * 2);
 ctx.fill();

 const bodyGrad = ctx.createRadialGradient(-STONE_RADIUS * 0.35, -STONE_RADIUS * 0.38, 2, 0, 0, STONE_RADIUS * 1.08);
 bodyGrad.addColorStop(0, '#d8e0de');
 bodyGrad.addColorStop(0.55, '#b8c0bd');
 bodyGrad.addColorStop(1, '#8c9693');
 ctx.fillStyle = bodyGrad;
 ctx.beginPath();
 ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
 ctx.fill();
 let seed = 1234567 + (stone.id || 0) * 7919;
 const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
 };
 ctx.save();
 ctx.beginPath();
 ctx.arc(0, 0, STONE_RADIUS - 1, 0, Math.PI * 2);
 ctx.clip();
 for (let i = 0; i < 90; i++) {
  const a = rand() * Math.PI * 2;
  const r = Math.sqrt(rand()) * (STONE_RADIUS - 2);
  ctx.fillStyle = rand() > 0.5 ? 'rgba(70,80,78,0.5)' : 'rgba(235,238,232,0.55)';
  ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1.6, 1.6);
 }
 ctx.fillStyle = 'rgba(90,100,96,0.35)';
 ctx.beginPath();
 ctx.arc(0, 0, STONE_RADIUS, Math.PI * 0.15, Math.PI * 0.85);
 ctx.arc(0, 0, STONE_RADIUS - 5, Math.PI * 0.85, Math.PI * 0.15, true);
 ctx.closePath();
 ctx.fill();
 ctx.restore();
 ctx.strokeStyle = 'rgba(45,55,52,0.7)';
 ctx.lineWidth = 1.4;
 ctx.beginPath();
 ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
 ctx.stroke();

 ctx.strokeStyle = 'rgba(70,82,82,0.50)';
 ctx.lineWidth = 2.8;
 ctx.beginPath();
 ctx.arc(0, 0, STONE_RADIUS - 3.2, 0, Math.PI * 2);
 ctx.stroke();
 ctx.strokeStyle = 'rgba(255,255,255,0.42)';
 ctx.lineWidth = 1.2;
 ctx.beginPath();
 ctx.arc(0, 0, STONE_RADIUS - 2.2, Math.PI * 1.08, Math.PI * 1.72);
 ctx.stroke();

 ctx.rotate(stone.angle);
 ctx.fillStyle = team.colour;
 ctx.beginPath();
 ctx.arc(0, 0, 10.8, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = team.dark;
 roundedRect(ctx, -3.2, -13.2, 6.4, 26.4, 3.2);
 ctx.fill();
 ctx.fillStyle = team.dark;
 ctx.beginPath();
 ctx.arc(0, 0, 6.9, 0, Math.PI * 2);
 ctx.fill();
 ctx.strokeStyle = 'rgba(255,255,255,0.28)';
 ctx.lineWidth = 0.9;
 ctx.stroke();
 ctx.rotate(-stone.angle); // keep digit upright while handle spins
 ctx.fillStyle = '#f6f2e8';
 ctx.font = `700 9.8px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillText(String(stone.number || ((stone.id || 0) % 8) + 1), 0, 3.4);
 ctx.restore();

 if (highlighted) {
  const rgb = stone.team === 0 ? '46,95,138' : '168,58,58';
  ctx.save();
  const halo = ctx.createRadialGradient(stone.x, stone.y, STONE_RADIUS, stone.x, stone.y, STONE_RADIUS + 16);
  halo.addColorStop(0, `rgba(${rgb},0.20)`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_RADIUS + 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(${rgb},0.92)`;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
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
  ctx.fillStyle = 'rgba(22,36,42,0.24)';
  roundedRect(ctx, -24, -2, 50, 14, 5);
  ctx.fill();
  ctx.fillStyle = WOOD;
  roundedRect(ctx, -24, -7, 48, 14, 3.5);
  ctx.fill();
  ctx.fillStyle = '#2b332f';
  roundedRect(ctx, -24, 3, 48, 5.5, 2.2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundedRect(ctx, -22, -5.5, 44, 3, 1.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,34,0.22)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1, -2);
  ctx.lineTo(side * 16 + 1, -55);
  ctx.stroke();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(side * 16, -58);
  ctx.stroke();
  ctx.fillStyle = '#3c4642';
  ctx.beginPath();
  ctx.arc(0, -4, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAMS[stone.team].colour;
  ctx.beginPath();
  ctx.arc(side * 16, -62, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
 }
}

// Fading tracks the travelling stones carve into the pebble.
function drawTrails(ctx, state) {
 for (const stone of state.stones) {
  if (stone.out || !stone.trail || stone.trail.length < 2) continue;
  const rgb = stone.team === 0 ? '46,95,138' : '168,58,58';
  const pts = [...stone.trail, { x: stone.x, y: stone.y }];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
   const t = i / (pts.length - 1);
   ctx.strokeStyle = `rgba(${rgb},${0.02 + 0.17 * t})`;
   ctx.lineWidth = 1 + 5.5 * t;
   ctx.beginPath();
   ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
   ctx.lineTo(pts[i].x, pts[i].y);
   ctx.stroke();
  }
  ctx.restore();
 }
}

// The single corner button. Everything that used to sit in a row of
// icons — sound, voice, pause, rules, language — is in Settings now.
function drawSettingsButton(ctx, state) {
 const rect = settingsButtonRect();
 ctx.save();
 ctx.fillStyle = P.text(0.07);
 roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
 ctx.fill();
 ctx.strokeStyle = P.stroke(0.4);
 ctx.stroke();
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 17px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillText('⚙', rect.x + rect.w / 2, rect.y + 23);
 ctx.restore();
}

// Settings: a paper card like the fixture card. House lights first
// (night / daylight), then the old corner icons as plain rows.
function drawSettings(ctx, state) {
 if (!state.showSettings) return;
 const card = settingsCardRect();
 ctx.save();
 ctx.fillStyle = P.dim(0.62);
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);
 ctx.fillStyle = PAPER;
 ctx.fillRect(card.x, card.y, card.w, card.h);
 ctx.strokeStyle = 'rgba(29,36,33,0.35)';
 ctx.lineWidth = 1;
 ctx.strokeRect(card.x, card.y, card.w, card.h);
 ctx.strokeStyle = 'rgba(29,36,33,0.18)';
 ctx.strokeRect(card.x + 10, card.y + 10, card.w - 20, card.h - 20);

 ctx.textAlign = 'center';
 ctx.fillStyle = INK;
 ctx.font = `600 26px ${SERIF}`;
 ctx.fillText(tr(state, 'settings'), VIEW.width / 2, card.y + 56);
 ctx.font = `600 11.5px ${FONT}`;
 ctx.fillStyle = 'rgba(29,36,33,0.55)';
 ctx.fillText(tr(state, 'appearance').toUpperCase(), VIEW.width / 2, card.y + 100);

 ['themeNight', 'themeDay'].forEach((key, i) => {
  const rect = themeButtonRect(i);
  const active = state.theme === ['dark', 'light'][i];
  ctx.fillStyle = active ? INK : 'rgba(255,255,255,0.35)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = 'rgba(29,36,33,0.55)';
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = active ? PAPER : INK;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(`${['☾', '☀'][i]}  ${tr(state, key)}`, rect.x + rect.w / 2, rect.y + 31);
 });

 const langName = (LANGS.find((l) => l.code === state.lang) || LANGS[0]).name;
 const rows = [
  null, // appearance, drawn above
  [tr(state, 'setSound'), tr(state, state.muted ? 'off' : 'on')],
  [tr(state, 'setVoice'), tr(state, state.voiceOn ? 'on' : 'off')],
  [tr(state, state.paused ? 'setResume' : 'setPause'), state.phase === 'menu' ? '—' : 'Esc'],
  [tr(state, 'rules'), 'H'],
  [tr(state, 'setLang'), langName],
 ];
 rows.forEach((row, i) => {
  if (!row) return;
  const rect = settingsRowRect(i);
  const dimmed = i === 3 && state.phase === 'menu';
  ctx.globalAlpha = dimmed ? 0.45 : 1;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = 'rgba(29,36,33,0.55)';
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = INK;
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(row[0], rect.x + 18, rect.y + 31);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(29,36,33,0.62)';
  ctx.fillText(row[1], rect.x + rect.w - 18, rect.y + 31);
  ctx.globalAlpha = 1;
 });

 const close = settingsCloseRect();
 ctx.fillStyle = TEAMS[0].colour;
 ctx.fillRect(close.x, close.y, close.w, close.h);
 ctx.fillStyle = '#f2f0e8';
 ctx.font = `600 15px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillText(tr(state, 'close'), close.x + close.w / 2, close.y + 28);
 ctx.restore();
}

// Slim strip while play is live: end, score, hammer and stones left —
// nothing else. The league name, LIVE bug, end-by-end line and ticker
// are cover/scorecard furniture and leave with the expanded bars.
function drawSlimBar(ctx, state) {
 ctx.save();
 ctx.fillStyle = P.bar(0.97);
 roundedRect(ctx, 36, 10, VIEW.width - 72, 44, 6);
 ctx.fill();
 ctx.strokeStyle = P.stroke(0.28);
 ctx.lineWidth = 1;
 ctx.stroke();
 ctx.strokeStyle = P.text(0.14);
 for (const x of [330, 952]) {
  ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, 46); ctx.stroke();
 }

 ctx.save();
 ctx.translate(60, 32);
 const ringColours = ['#2e5f8a', '#eef0e9', '#a83a3a', '#eef0e9'];
 [11, 7.5, 4.5, 1.8].forEach((r, i) => {
  ctx.fillStyle = ringColours[i];
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
 });
 ctx.restore();
 ctx.textAlign = 'left';
 const endLabel = tr(state, 'endOf', { end: Math.min(state.end, ENDS_IN_MATCH), total: ENDS_IN_MATCH });
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 15px ${FONT}`;
 ctx.fillText(endLabel, 82, 37);
 // Hammer's last stone gets a gold tag, placed after the end label
 // at its measured width so long locales never overlap it.
 if (state.thrown[0] + state.thrown[1] >= 15 &&
  !['menu', 'banner', 'over'].includes(state.phase)) {
  const endW = ctx.measureText(endLabel).width;
  const label = tr(state, 'tagLastStone').toUpperCase();
  ctx.font = `700 10.5px ${FONT}`;
  const w = ctx.measureText(label).width + 18;
  const pillX = Math.max(168, 82 + endW + 10);
  if (pillX + w <= 324) {
   ctx.fillStyle = '#c89b54';
   roundedRect(ctx, pillX, 22, w, 20, 10);
   ctx.fill();
   ctx.fillStyle = '#241a08';
   ctx.textAlign = 'center';
   ctx.fillText(label, pillX + w / 2, 36);
   ctx.textAlign = 'left';
  }
 }

 const cy = 37;
 ctx.font = `600 14px ${FONT}`;
 ctx.fillStyle = P.teamText(TEAMS[0]);
 ctx.textAlign = 'right';
 ctx.fillText(TEAMS[0].name, 572, cy);
 ctx.fillStyle = P.teamText(TEAMS[1]);
 ctx.textAlign = 'left';
 ctx.fillText(TEAMS[1].name, 712, cy);
 ctx.font = `600 25px ${SERIF}`;
 ctx.fillStyle = P.chromeInk;
 ctx.textAlign = 'right';
 ctx.fillText(String(state.scores[0]), 612, cy + 2);
 ctx.textAlign = 'left';
 ctx.fillText(String(state.scores[1]), 652, cy + 2);
 ctx.font = `500 14px ${SERIF}`;
 ctx.fillStyle = P.text(0.55);
 ctx.textAlign = 'center';
 ctx.fillText('–', 632, cy);
 const hammerX = state.hammer === 0 ? 540 : 744;
 ctx.fillStyle = '#c89b54';
 ctx.beginPath();
 ctx.arc(hammerX, 20.5, 3.8, 0, Math.PI * 2);
 ctx.fill();
 ctx.strokeStyle = 'rgba(255,245,220,0.5)';
 ctx.lineWidth = 0.9;
 ctx.stroke();
 ctx.font = `500 10px ${FONT}`;
 ctx.fillStyle = P.text(0.6);
 ctx.fillText(tr(state, 'hammer'), hammerX, 48);
 for (const team of TEAMS) {
  const remaining = 8 - state.thrown[team.id];
  const startX = team.id === 0 ? 362 : 824;
  for (let i = 0; i < 8; i++) {
   ctx.fillStyle = i < remaining ? team.colour : P.text(0.16);
   ctx.beginPath();
   ctx.arc(startX + i * 14, 32, 4.5, 0, Math.PI * 2);
   ctx.fill();
  }
 }
 ctx.restore();
}

function drawScoreboard(ctx, state, time = 0) {
 ctx.save();
 ctx.fillStyle = P.bar(0.97);
 roundedRect(ctx, 36, 10, VIEW.width - 72, 100, 6);
 ctx.fill();
 ctx.strokeStyle = P.stroke(0.28);
 ctx.lineWidth = 1;
 ctx.stroke();

 ctx.save();
 ctx.translate(66, 50);
 const ringColours = ['#2e5f8a', '#eef0e9', '#a83a3a', '#eef0e9'];
 [15, 10.5, 6.5, 2.6].forEach((r, i) => {
  ctx.fillStyle = ringColours[i];
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
 });
 ctx.restore();
 ctx.textAlign = 'left';
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 19px ${SERIF}`;
 ctx.fillText('Aurora Sheet', 94, 47);
 ctx.fillStyle = P.text(0.62);
 ctx.font = `500 12px ${FONT}`;
 ctx.fillText(tr(state, 'sheetName'), 94, 66);

 const liveOn = state.phase !== 'menu';
 ctx.fillStyle = liveOn ? '#a83a3a' : P.text(0.25);
 ctx.fillRect(94, 78, 8, 8);
 ctx.fillStyle = P.text(0.85);
 ctx.font = `600 12px ${FONT}`;
 ctx.fillText(liveOn ? tr(state, 'live') : tr(state, 'notStarted'), 108, 86);

 ctx.textAlign = 'center';
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 15.5px ${FONT}`;
 ctx.fillText(tr(state, 'endOf', { end: Math.min(state.end, ENDS_IN_MATCH), total: ENDS_IN_MATCH }), 452, 52);
 const hammerTeam = TEAMS[state.hammer];
 ctx.font = `500 13px ${FONT}`;
 ctx.fillStyle = P.text(0.7);
 ctx.fillText(tr(state, 'hammerIs', { team: hammerTeam.name }), 452, 74);

 ctx.font = `600 15px ${FONT}`;
 ctx.fillStyle = P.teamText(TEAMS[0]);
 ctx.textAlign = 'right';
 ctx.fillText(TEAMS[0].name, 648, 56);
 ctx.fillStyle = P.teamText(TEAMS[1]);
 ctx.textAlign = 'left';
 ctx.fillText(TEAMS[1].name, 778, 56);
 ctx.font = `600 34px ${SERIF}`;
 ctx.fillStyle = P.chromeInk;
 ctx.textAlign = 'right';
 ctx.fillText(String(state.scores[0]), 700, 64);
 ctx.textAlign = 'left';
 ctx.fillText(String(state.scores[1]), 730, 64);
 ctx.font = `500 16px ${SERIF}`;
 ctx.fillStyle = P.text(0.55);
 ctx.textAlign = 'center';
 ctx.fillText('–', 715, 60);

 ctx.font = `500 12.5px ${FONT}`;
 ctx.fillStyle = P.text(0.68);
 const endsText = state.endScores.length
  ? state.endScores.map((e, i) => `E${i + 1} ${e[0]}-${e[1]}`).join('   ')
  : 'first end under way';
 ctx.fillText(endsText, 713, 92);

 for (const team of TEAMS) {
  const remaining = 8 - state.thrown[team.id];
  const startX = team.id === 0 ? 94 : 872;
  ctx.textAlign = 'left';
  ctx.font = `500 11px ${FONT}`;
  ctx.fillStyle = P.text(0.55);
  for (let i = 0; i < 8; i++) {
   ctx.fillStyle = i < remaining ? team.colour : P.text(0.16);
   ctx.beginPath();
   ctx.arc(startX + i * 17 + 6, 98, 5.5, 0, Math.PI * 2);
   ctx.fill();
  }
 }
 ctx.restore();
}

// Rolling information ticker between the sheet and the control panel,
// the strip every sports channel runs along the bottom of the picture.
function drawTicker(ctx, state, time) {
 ctx.save();
 ctx.fillStyle = P.bar(0.96);
 ctx.fillRect(36, 576, VIEW.width - 72, 20);
 ctx.fillStyle = '#a83a3a';
 ctx.fillRect(36, 576, 152, 20);
 ctx.fillStyle = '#ffffff';
 ctx.font = `600 12px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillText(tr(state, 'leagueLine').split('·')[0].trim(), 112, 591);

 const text = tickerItems(state, TEAMS, state.lang, tr(state, 'endCol', { n: '' }).trim(), tr(state, 'hammer').toUpperCase());
 ctx.font = `500 13px ${FONT}`;
 const width = Math.max(1, ctx.measureText(text).width);
 const speed = state.phase === 'menu' ? 0.028 : 0.045; // px per ms
 const offset = (time * speed) % width;
 ctx.beginPath();
 ctx.rect(188, 576, VIEW.width - 72 - 152, 20);
 ctx.clip();
 ctx.fillStyle = P.text(0.92);
 ctx.textAlign = 'left';
 for (let x = 194 - offset; x < VIEW.width - 36; x += width) {
  ctx.fillText(text, x, 591);
 }
 ctx.restore();
}

// Lower-third strap: commentary subtitles and player introductions slide
// in over the bottom-left of the picture, broadcast style.
function drawLowerThird(ctx, state) {
 const item = state.commentary;
 if (!item) return;
 const slide = Math.min(1, item.age / 0.24);
 const ease = 1 - (1 - slide) * (1 - slide);
 const fadeOut = Math.min(1, Math.max(0, (item.ttl - item.age) / 0.25));
 const x = 52 - (1 - ease) * 90;
 const y = 532;
 const w = 620;
 ctx.save();
 ctx.globalAlpha = Math.min(ease, fadeOut);
 ctx.fillStyle = P.bar(0.96);
 roundedRect(ctx, x, y, w, 76, 6);
 ctx.fill();
 ctx.strokeStyle = P.stroke(0.32);
 ctx.lineWidth = 1;
 ctx.stroke();
 ctx.fillStyle = item.accent || '#b08a4f';
 ctx.fillRect(x, y, 8, 76);
 ctx.fillStyle = P.text(0.65);
 ctx.font = `600 11.5px ${FONT}`;
 ctx.textAlign = 'left';
 ctx.fillText(tr(state, item.tagKey, item.tagVars).toUpperCase(), x + 18, y + 21);
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 16.5px ${FONT}`;
 wrapText(ctx, item.text, x + 18, y + 47, w - 36, 21, 2);
 ctx.restore();
}

// Word-wrap for Latin scripts; CJK wraps by character.
function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
 const cjk = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text);
 const tokens = cjk ? [...text] : text.split(' ');
 const joiner = cjk ? '' : ' ';
 const lines = [];
 let line = '';
 for (const tok of tokens) {
  const trial = line ? line + joiner + tok : tok;
  if (ctx.measureText(trial).width > maxW && line) {
   lines.push(line);
   line = tok;
   if (lines.length === maxLines) break;
  } else line = trial;
 }
 if (lines.length < maxLines && line) lines.push(line);
 lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
 return lines.length;
}

// Replay wipe + ghost trajectory: after a heavy hit the director cuts to
// a slow-motion re-run of the recorded stone positions.
function drawReplay(ctx, state) {
 const replay = state.replay;
 if (!replay || !replay.active) return;
 const t = replay.age / replay.duration;
 ctx.save();
 const vig = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.62);
 vig.addColorStop(0, 'rgba(10,14,12,0)');
 vig.addColorStop(1, 'rgba(10,14,12,0.30)');
 ctx.fillStyle = vig;
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);
 ctx.strokeStyle = 'rgba(239,233,218,0.35)';
 ctx.lineWidth = 1;
 ctx.strokeRect(10.5, 10.5, VIEW.width - 21, VIEW.height - 21);
 const wipe = t < 0.14 ? t / 0.14 : t > 0.88 ? (1 - t) / 0.12 : 0;
 if (wipe > 0) {
  ctx.fillStyle = 'rgba(239,233,218,0.92)';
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
 ctx.fillStyle = P.bar(0.92);
 roundedRect(ctx, VIEW.width - 236, 62, 200, 48, 3);
 ctx.fill();
 ctx.strokeStyle = '#b08a4f';
 ctx.lineWidth = 2;
 ctx.stroke();
 const pulse = 0.5 + 0.5 * Math.sin(replay.age * 4.2);
 ctx.fillStyle = `rgba(196,84,60,${0.35 + 0.6 * pulse})`;
 ctx.beginPath();
 ctx.arc(VIEW.width - 214, 78, 4.5, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = '#b08a4f';
 ctx.font = `600 16px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillText(tr(state, 'replay'), VIEW.width - 128, 84);
 ctx.fillStyle = P.text(0.85);
 ctx.font = `700 13px ${FONT}`;
 ctx.fillText(tr(state, 'replaySkip'), VIEW.width - 136, 103);

 const frames = replay.frames;
 if (frames.length > 1) {
  const cam = state.camera || { x: 640, y: 350, zoom: 1 };
  ctx.save();
  if (Math.abs(cam.zoom - 1) > 0.001) {
   ctx.translate(640, 350);
   ctx.scale(cam.zoom, cam.zoom);
   ctx.translate(-cam.x, -cam.y);
  }
  const pos = Math.min(0.999, Math.max(0, (t - 0.08) / 0.8));
  const index = pos * (frames.length - 1);
  const lo = Math.floor(index);
  const hi = Math.min(frames.length - 1, lo + 1);
  const frac = index - lo;
  ctx.strokeStyle = 'rgba(176,138,79,0.75)';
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

function drawAimGuide(ctx, state, time = 0) {
 if (!state.aimPath || state.aimPath.length < 2) return;
 ctx.save();
 const locked = !!state.aimLocked;
 ctx.strokeStyle = locked ? 'rgba(199,154,59,0.92)' : 'rgba(29,64,94,0.75)';
 ctx.lineWidth = 3.5;
 ctx.lineCap = 'round';
 ctx.setLineDash([2, 11]);
 if (locked) ctx.lineDashOffset = -((time * 0.018) % 13); // slow flow toward the house
 ctx.beginPath();
 ctx.moveTo(state.aimPath[0].x, state.aimPath[0].y);
 for (const point of state.aimPath) ctx.lineTo(point.x, point.y);
 ctx.stroke();
 ctx.setLineDash([]);

 if (state.aimContact) {
  ctx.strokeStyle = 'rgba(168,58,58,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(state.aimContact.x, state.aimContact.y, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `600 11.5px ${FONT}`;
  ctx.textAlign = 'center';
  const label = tr(state, 'contact');
  const labelW = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(29,36,33,0.84)';
  roundedRect(ctx, state.aimContact.x - labelW / 2, state.aimContact.y - 50, labelW, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#f3ead2';
  ctx.fillText(label, state.aimContact.x, state.aimContact.y - 36);
 }

 const end = state.aimPath[state.aimPath.length - 1];
 ctx.fillStyle = locked ? 'rgba(199,154,59,0.20)' : 'rgba(46,95,138,0.20)';
 ctx.beginPath();
 ctx.arc(end.x, end.y, STONE_RADIUS, 0, Math.PI * 2);
 ctx.fill();
 ctx.strokeStyle = locked ? 'rgba(170,126,42,0.95)' : 'rgba(29,64,94,0.95)';
 ctx.lineWidth = 3;
 ctx.stroke();
 ctx.fillStyle = locked ? 'rgba(170,126,42,0.95)' : 'rgba(29,64,94,0.95)';
 ctx.beginPath();
 ctx.arc(end.x, end.y, 4, 0, Math.PI * 2);
 ctx.fill();
 ctx.restore();
}

// Slim bottom strip during play: whose stone, the three shot calls and
// the weight meter in one row. Keyboard hints live in the help card.
function drawSlimPanel(ctx, state) {
 ctx.save();
 ctx.fillStyle = P.panel(0.95);
 roundedRect(ctx, 36, 628, VIEW.width - 72, 82, 6);
 ctx.fill();
 ctx.strokeStyle = P.stroke(0.35);
 ctx.stroke();

 ctx.textAlign = 'left';
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 15px ${FONT}`;
 const headlineText = pick(state, state.headline);
 const headline = headlineText.length > 36
  ? `${headlineText.slice(0, 35)}…` : headlineText;
 ctx.fillText(headline, 56, 660);
 ctx.fillStyle = P.text(0.8);
 ctx.font = `500 12.5px ${FONT}`;
 const instrText = pick(state, state.instruction);
 ctx.font = `500 12.5px ${FONT}`;
 wrapText(ctx, instrText, 56, 682, 288, 16, 2);

 SHOT_PRESETS.forEach((preset, i) => {
  const rect = presetButtonRect(i);
  const active = state.preset === i && state.phase === 'aim';
  ctx.fillStyle = active ? '#2e5f8a' : P.text(0.10);
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
  ctx.fill();
  ctx.strokeStyle = active ? P.accent : P.text(0.25);
  ctx.lineWidth = active ? 2.5 : 1.2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = active ? '#ffffff' : P.chromeInk;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`${preset.key}  ${tr(state, ['presetGuard', 'presetDraw', 'presetTakeout'][i])}`, rect.x + rect.w / 2, rect.y + 25);
  ctx.font = `500 11.5px ${FONT}`;
  ctx.fillStyle = active ? 'rgba(255,255,255,0.78)' : P.text(0.78);
  ctx.fillText(tr(state, ['presetGuardNote', 'presetDrawNote', 'presetTakeoutNote'][i]), rect.x + rect.w / 2, rect.y + 44);
 });

 const meter = { x: 840, y: 660, w: 384, h: 26 };
 const preset = SHOT_PRESETS[state.preset];
 const inBand = state.phase === 'charging' && Math.abs(state.power - preset.power) <= 0.035;
 ctx.textAlign = 'left';
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 12px ${FONT}`;
 ctx.fillText(tr(state, 'weight'), meter.x, 656);
 ctx.textAlign = 'right';
 ctx.fillText(state.phase === 'charging' ? `${Math.round(state.power * 100)}%`
  : state.phase === 'aim' ? tr(state, 'holdCharge') : '', meter.x + meter.w, 656);
 ctx.fillStyle = P.text(0.12);
 roundedRect(ctx, meter.x, meter.y, meter.w, meter.h, 13);
 ctx.fill();
 ctx.fillStyle = inBand ? 'rgba(176,138,79,0.95)' : 'rgba(176,138,79,0.55)';
 const bandX = meter.x + (preset.power - 0.035) * meter.w;
 roundedRect(ctx, bandX, meter.y + 2, 0.07 * meter.w, meter.h - 4, 6);
 ctx.fill();
 ctx.fillStyle = P.text(0.45);
 for (let i = 1; i < 4; i++) {
  ctx.fillRect(meter.x + (meter.w / 4) * i - 1, meter.y + 3, 2, meter.h - 6);
 }
 if (state.power > 0) {
  ctx.fillStyle = state.power > 0.78 ? '#a83a3a' : P.accent;
  roundedRect(ctx, meter.x + 2, meter.y + 2, Math.max(9, state.power * (meter.w - 4)), meter.h - 4, 7);
  ctx.fill();
 }
 ctx.font = `600 12px ${FONT}`;
 ctx.textAlign = 'right';
 if (state.phase === 'sliding') {
  const label = state.sweeping ? tr(state, 'sweeping') : tr(state, 'sweepHint');
  if (state.sweeping) {
   const tw = ctx.measureText(label).width;
   ctx.fillStyle = 'rgba(110,196,178,0.22)';
   roundedRect(ctx, meter.x + meter.w - tw - 16, 688, tw + 16, 18, 9);
   ctx.fill();
   ctx.strokeStyle = 'rgba(110,196,178,0.68)';
   ctx.lineWidth = 1;
   ctx.stroke();
   ctx.fillStyle = '#a8eee0';
   ctx.fillText(label, meter.x + meter.w - 8, 701);
  } else {
   ctx.fillStyle = P.stroke(0.85);
   ctx.fillText(label, meter.x + meter.w, 702);
  }
 } else {
  const turnText = (state.aimLocked ? '🔒 ' : '') + tr(state, state.spin < 0 ? 'turnIn' : 'turnOut');
  ctx.fillStyle = state.aimLocked ? '#b08a4f' : P.accent;
  ctx.fillText(turnText, meter.x + meter.w, 702);
 }
 ctx.restore();
}

function drawControlPanel(ctx, state) {
 ctx.save();
 ctx.fillStyle = P.panel(0.92);
 roundedRect(ctx, 36, 596, VIEW.width - 72, 114, 6);
 ctx.fill();
 ctx.strokeStyle = P.stroke(0.35);
 ctx.stroke();

 ctx.textAlign = 'left';
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 18px ${FONT}`;
 ctx.fillText(pick(state, state.headline), 58, 630);
 ctx.fillStyle = P.text(0.82);
 ctx.font = `600 15px ${FONT}`;
 wrapText(ctx, pick(state, state.instruction), 58, 656, 300, 19, 2);
 ctx.font = `600 14px ${FONT}`;
 ctx.fillStyle = P.stroke(0.75);
 if (state.phase === 'sliding') ctx.fillText(tr(state, 'sweepHint'), 58, 692);

 SHOT_PRESETS.forEach((preset, i) => {
  const rect = { x: 372 + i * 168, y: 642, w: 152, h: 52 };
  const active = state.preset === i && state.phase === 'aim';
  ctx.fillStyle = active ? '#2e5f8a' : P.text(0.10);
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
  ctx.fill();
  ctx.strokeStyle = active ? P.accent : P.text(0.25);
  ctx.lineWidth = active ? 2.5 : 1.2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = active ? '#ffffff' : P.chromeInk;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(`${preset.key}  ${tr(state, ['presetGuard', 'presetDraw', 'presetTakeout'][i])}`, rect.x + rect.w / 2, rect.y + 24);
  ctx.font = `600 12.5px ${FONT}`;
  ctx.fillStyle = active ? 'rgba(255,255,255,0.78)' : P.text(0.78);
  ctx.fillText(tr(state, ['presetGuardNote', 'presetDrawNote', 'presetTakeoutNote'][i]), rect.x + rect.w / 2, rect.y + 42);
 });

 const meter = { x: 916, y: 640, w: 306, h: 26 };
 ctx.fillStyle = P.text(0.12);
 roundedRect(ctx, meter.x, meter.y, meter.w, meter.h, 13);
 ctx.fill();
 const preset = SHOT_PRESETS[state.preset];
 const inBand = state.phase === 'charging' && Math.abs(state.power - preset.power) <= 0.035;
 ctx.fillStyle = inBand ? 'rgba(176,138,79,0.95)' : 'rgba(176,138,79,0.55)';
 const bandX = meter.x + (preset.power - 0.035) * meter.w;
 roundedRect(ctx, bandX, meter.y + 3, 0.07 * meter.w, meter.h - 6, 8);
 ctx.fill();
 ctx.fillStyle = P.text(0.45);
 for (let i = 1; i < 4; i++) {
  ctx.fillRect(meter.x + (meter.w / 4) * i - 1, meter.y + 4, 2, meter.h - 8);
 }
 ctx.font = `700 11px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillStyle = inBand ? '#b08a4f' : 'rgba(176,138,79,0.85)';
 ctx.fillText(tr(state, ['presetGuard', 'presetDraw', 'presetTakeout'][state.preset]), bandX + 0.035 * meter.w, meter.y - 24);
 if (state.power > 0) {
  ctx.fillStyle = state.power > 0.78 ? '#a83a3a' : P.accent;
  roundedRect(ctx, meter.x + 3, meter.y + 3, Math.max(10, state.power * (meter.w - 6)), meter.h - 6, 10);
  ctx.fill();
 }
 ctx.textAlign = 'left';
 ctx.fillStyle = P.chromeInk;
 ctx.font = `800 16px ${FONT}`;
 ctx.fillText(tr(state, 'weight'), meter.x, meter.y - 10);
 ctx.textAlign = 'right';
 ctx.fillText(state.phase === 'charging' ? `${Math.round(state.power * 100)}%`
  : state.phase === 'aim' ? tr(state, 'holdCharge') : '', meter.x + meter.w, meter.y - 10);

 ctx.font = `700 15px ${FONT}`;
 if (state.phase === 'sliding') {
  const sweepW = 150;
  ctx.fillStyle = P.text(0.14);
  roundedRect(ctx, meter.x + meter.w - sweepW, meter.y + 36, sweepW, 14, 7);
  ctx.fill();
  if (state.sweepIntensity > 0.02) {
   ctx.fillStyle = '#7d9b8a';
   roundedRect(ctx, meter.x + meter.w - sweepW + 2, meter.y + 38,
    Math.max(8, state.sweepIntensity * (sweepW - 4)), 10, 5);
   ctx.fill();
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = state.sweeping ? '#7d9b8a' : P.stroke(0.75);
  ctx.fillText(state.sweeping ? tr(state, 'sweeping') : tr(state, 'sweepHint'), meter.x + meter.w - sweepW - 12, meter.y + 49);
 } else {
  const turnText = tr(state, state.spin < 0 ? 'turnIn' : 'turnOut');
  ctx.fillStyle = P.accent;
  ctx.fillText(turnText, meter.x + meter.w, meter.y + 52);
 }
 ctx.restore();
}

function drawBanner(ctx, state) {
 if (!state.banner) return;
 const t = Math.min(1, state.bannerAge / 0.45);
 const ease = 1 - (1 - t) * (1 - t);
 ctx.save();
 ctx.globalAlpha = ease;
 ctx.fillStyle = P.dim(0.5);
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);
 const cardY = 176 + (1 - ease) * 18;
 const cardX = 300;
 const cardW = 680;
 ctx.fillStyle = PAPER;
 ctx.fillRect(cardX, cardY, cardW, 350);
 ctx.strokeStyle = 'rgba(29,36,33,0.4)';
 ctx.lineWidth = 1;
 ctx.strokeRect(cardX, cardY, cardW, 350);
 ctx.strokeStyle = 'rgba(29,36,33,0.16)';
 ctx.strokeRect(cardX + 9, cardY + 9, cardW - 18, 332);

 ctx.textAlign = 'center';
 ctx.fillStyle = 'rgba(29,36,33,0.6)';
 ctx.font = `600 11.5px ${FONT}`;
 ctx.fillText(tr(state, state.phase === 'over' ? 'finalScore' : 'scorecard'), VIEW.width / 2, cardY + 38);
 ctx.fillStyle = INK;
 ctx.font = `600 27px ${SERIF}`;
 ctx.fillText(pick(state, state.banner.title), VIEW.width / 2, cardY + 76);
 ctx.font = `500 15.5px ${FONT}`;
 ctx.fillStyle = 'rgba(29,36,33,0.78)';
 state.banner.lines.forEach((line, i) => {
  ctx.fillText(pick(state, line), VIEW.width / 2, cardY + 106 + i * 26);
 });

 const tableY = cardY + 106 + state.banner.lines.length * 26 + 16;
 const colW = 92;
 const startX = VIEW.width / 2 - (colW * (ENDS_IN_MATCH + 1)) / 2;
 ctx.strokeStyle = 'rgba(29,36,33,0.3)';
 ctx.beginPath();
 ctx.moveTo(startX, tableY - 18);
 ctx.lineTo(startX + colW * (ENDS_IN_MATCH + 1), tableY - 18);
 ctx.moveTo(startX, tableY + 8);
 ctx.lineTo(startX + colW * (ENDS_IN_MATCH + 1), tableY + 8);
 ctx.moveTo(startX, tableY + 66);
 ctx.lineTo(startX + colW * (ENDS_IN_MATCH + 1), tableY + 66);
 ctx.stroke();
 ctx.font = `600 12px ${FONT}`;
 ctx.fillStyle = 'rgba(29,36,33,0.6)';
 for (let e = 0; e < ENDS_IN_MATCH; e++) {
  ctx.fillText(tr(state, 'endCol', { n: e + 1 }), startX + colW * (e + 1) + colW / 2, tableY);
 }
 TEAMS.forEach((team, row) => {
  ctx.fillStyle = team.colour;
  ctx.fillRect(startX + 14, tableY + 20 + row * 27, 10, 10);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText(team.name, startX + 32, tableY + 30 + row * 27);
  ctx.textAlign = 'center';
  ctx.font = `600 17px ${SERIF}`;
  for (let e = 0; e < ENDS_IN_MATCH; e++) {
   const value = state.endScores[e] ? state.endScores[e][row] : '·';
   ctx.fillText(String(value), startX + colW * (e + 1) + colW / 2, tableY + 31 + row * 27);
  }
 });

 const noteIdx = Math.min(4, Math.max(1, state.end || 1));
 const noteY = tableY + 84;
 ctx.strokeStyle = 'rgba(29,36,33,0.16)';
 ctx.beginPath();
 ctx.moveTo(cardX + 46, noteY - 16);
 ctx.lineTo(cardX + cardW - 46, noteY - 16);
 ctx.stroke();

 ctx.textAlign = 'center';
 ctx.fillStyle = 'rgba(122,90,40,0.9)';
 ctx.font = `700 10.5px ${FONT}`;
 ctx.fillText(tr(state, 'loreTag'), VIEW.width / 2, noteY);
 ctx.fillStyle = 'rgba(29,36,33,0.88)';
 ctx.font = `italic 500 13px ${SERIF}`;
 wrapText(ctx, loreFor(state, noteIdx), VIEW.width / 2, noteY + 20, cardW - 220, 17, 2);
 ctx.restore();
}

function drawMenu(ctx, state, time = 0) {
 ctx.save();
 ctx.fillStyle = P.dim(0.55);
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);

 const cardX = VIEW.width / 2 - 360;
 const cardW = 720;
 ctx.fillStyle = PAPER;
 ctx.fillRect(cardX, 112, cardW, 486);
 ctx.strokeStyle = 'rgba(29,36,33,0.35)';
 ctx.lineWidth = 1;
 ctx.strokeRect(cardX, 112, cardW, 486);
 ctx.strokeStyle = 'rgba(29,36,33,0.18)';
 ctx.strokeRect(cardX + 10, 122, cardW - 20, 466);

 ctx.textAlign = 'center';
 ctx.fillStyle = 'rgba(29,36,33,0.62)';
 ctx.font = `600 12px ${FONT}`;
 ctx.fillText(tr(state, 'leagueLine'), VIEW.width / 2, 162);
 ctx.font = `600 11px ${FONT}`;
 ctx.fillStyle = 'rgba(29,36,33,0.72)';
 ctx.fillText('ENGLISH · 中文 · 日本語 · 한국어 · DEUTSCH · FRANÇAIS · ESPAÑOL', VIEW.width / 2, 182);
 ctx.fillStyle = INK;
 ctx.font = `600 40px ${SERIF}`;
 ctx.fillText('Aurora Sheet', VIEW.width / 2, 216);
 ctx.font = `italic 500 15px ${SERIF}`;
 ctx.fillStyle = 'rgba(29,36,33,0.72)';
 ctx.font = `italic 500 14px ${SERIF}`;
 ctx.fillText(tr(state, 'tagline'), VIEW.width / 2, 240);

 ctx.fillStyle = TEAMS[0].colour;
 ctx.fillRect(VIEW.width / 2 - 196, 254, 12, 12);
 ctx.fillStyle = TEAMS[1].colour;
 ctx.fillRect(VIEW.width / 2 + 52, 254, 12, 12);
 ctx.font = `600 15.5px ${FONT}`;
 ctx.fillStyle = INK;
 ctx.textAlign = 'left';
 ctx.fillText(tr(state, 'you'), VIEW.width / 2 - 176, 265);
 ctx.fillText('North End', VIEW.width / 2 + 72, 265);
 ctx.textAlign = 'center';
 ctx.font = `italic 500 14px ${SERIF}`;
 ctx.fillStyle = 'rgba(29,36,33,0.6)';
 ctx.fillText('v', VIEW.width / 2 + 28, 265);

 ctx.fillStyle = 'rgba(29,36,33,0.55)';
 ctx.font = `600 11.5px ${FONT}`;
 ctx.fillText(tr(state, 'opposition'), VIEW.width / 2, 296);

 DIFFICULTIES.forEach((level, i) => {
  const rect = difficultyButtonRect(i);
  const active = state.difficulty === i;
  ctx.fillStyle = active ? INK : 'rgba(255,255,255,0.35)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = 'rgba(29,36,33,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = active ? PAPER : INK;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(tr(state, `diff${i}`), rect.x + rect.w / 2, rect.y + 25);
  ctx.font = `italic 500 12px ${SERIF}`;
  ctx.fillStyle = active ? `rgba(${P.paperRgb},0.75)` : 'rgba(29,36,33,0.62)';
  ctx.fillText(tr(state, `diff${i}Note`), rect.x + rect.w / 2, rect.y + 45);
 });

 const rect = playButtonRect();
 ctx.fillStyle = TEAMS[0].colour;
 ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
 ctx.fillStyle = '#f2f0e8';
 ctx.font = `600 19px ${FONT}`;
 ctx.fillText(tr(state, 'play'), VIEW.width / 2, rect.y + 38);

 const steps = [
  [tr(state, 'stepAim'), tr(state, 'stepAimBody')],
  [tr(state, 'stepWeight'), tr(state, 'stepWeightBody')],
  [tr(state, 'stepSweep'), tr(state, 'stepSweepBody')],
 ];
 steps.forEach(([title, body], i) => {
  const x = VIEW.width / 2 - 330 + i * 230;
  ctx.fillStyle = INK;
  ctx.font = `600 13.5px ${FONT}`;
  ctx.fillText(title, x + 105, 476);
  ctx.fillStyle = 'rgba(29,36,33,0.7)';
  ctx.font = `500 12px ${FONT}`;
  body.split('\n').forEach((line, j) => ctx.fillText(line, x + 105, 494 + j * 15));
 });
 ctx.strokeStyle = 'rgba(29,36,33,0.16)';
 ctx.beginPath();
 ctx.moveTo(cardX + 54, 524);
 ctx.lineTo(cardX + cardW - 54, 524);
 ctx.stroke();
 ctx.textAlign = 'center';
 ctx.fillStyle = 'rgba(29,36,33,0.97)';
 ctx.font = `italic 600 13.5px ${SERIF}`;
 wrapText(ctx, `${tr(state, 'loreTag')} — ${loreFor(state, 0)}`, VIEW.width / 2, 540, cardW - 96, 16, 2);

 const rules = rulesButtonRect();
 ctx.strokeStyle = 'rgba(29,36,33,0.55)';
 ctx.lineWidth = 1;
 ctx.strokeRect(rules.x, rules.y, rules.w, rules.h);
 ctx.fillStyle = INK;
 ctx.font = `600 13.5px ${FONT}`;
 ctx.fillText(tr(state, 'rules'), VIEW.width / 2, rules.y + 22);
 if (state.inputMode !== 'touch') {
  ctx.font = `600 12.5px ${FONT}`;
  const text = tr(state, 'menuKeys');
  const w = ctx.measureText(text).width + 32;
  ctx.fillStyle = P.panel(0.9);
  roundedRect(ctx, (VIEW.width - w) / 2, 605, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = P.chromeInk;
  ctx.fillText(text, VIEW.width / 2, 620);
 }
 ctx.restore();
}

function drawOverlay(ctx, state) {
 if (state.showLang) { drawLangPicker(ctx, state); return; }
 if (!state.paused && !state.showHelp) return;
 ctx.save();
 ctx.fillStyle = P.dim(0.62);
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);
 ctx.fillStyle = PAPER;
 const cardH = state.showHelp ? 584 : 220;
 const cardY = state.showHelp ? 68 : 250;
 roundedRect(ctx, 300, cardY, 680, cardH, 3);
 ctx.fill();
 ctx.strokeStyle = 'rgba(29,36,33,0.4)';
 ctx.lineWidth = 2;
 ctx.stroke();
 ctx.textAlign = 'center';
 ctx.fillStyle = INK;
 if (state.showHelp) {
  ctx.font = `600 25px ${SERIF}`;
  ctx.fillText(tr(state, 'helpTitle'), VIEW.width / 2, cardY + 48);
  ctx.font = `500 15px ${FONT}`;
  ctx.fillStyle = 'rgba(29,36,33,0.85)';
  tr(state, 'helpLines').forEach((line, i) => {
   ctx.fillText(line, VIEW.width / 2, cardY + 84 + i * 22.5);
  });
  ctx.font = `500 12px ${FONT}`;
  ctx.fillStyle = 'rgba(29,36,33,0.55)';
  ctx.fillText(tr(state, 'closeHint'), VIEW.width / 2, cardY + cardH - 18);
 } else {
  ctx.font = `600 30px ${SERIF}`;
  ctx.fillText(tr(state, 'paused'), VIEW.width / 2, cardY + 98);
  ctx.font = `500 16px ${FONT}`;
  ctx.fillStyle = 'rgba(29,36,33,0.75)';
  ctx.fillText(tr(state, 'pausedBody'), VIEW.width / 2, cardY + 148);
 }
 ctx.restore();
}

// First screen of all: pick a language (browser language pre-selected),
// then the fixture card, rules and coached first end follow in it.
function drawLangPicker(ctx, state) {
 ctx.save();
 ctx.fillStyle = P.dim(0.72);
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);
 const cardX = VIEW.width / 2 - 380;
 ctx.fillStyle = PAPER;
 ctx.fillRect(cardX, 150, 760, 420);
 ctx.strokeStyle = 'rgba(29,36,33,0.35)';
 ctx.strokeRect(cardX, 150, 760, 420);
 ctx.strokeStyle = 'rgba(29,36,33,0.18)';
 ctx.strokeRect(cardX + 10, 160, 740, 400);
 ctx.textAlign = 'center';
 ctx.fillStyle = 'rgba(29,36,33,0.62)';
 ctx.font = `600 12px ${FONT}`;
 ctx.fillText(tr(state, 'leagueLine'), VIEW.width / 2, 196);
 ctx.fillStyle = INK;
 ctx.font = `600 34px ${SERIF}`;
 ctx.fillText('Aurora Sheet', VIEW.width / 2, 236);
 ctx.font = `600 17px ${FONT}`;
 ctx.fillText(tr(state, 'chooseLang'), VIEW.width / 2, 272);
 LANGS.forEach((lang, i) => {
  const rect = langButtonRect(i);
  const active = state.lang === lang.code;
  ctx.fillStyle = active ? INK : 'rgba(255,255,255,0.4)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = 'rgba(29,36,33,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = active ? PAPER : INK;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText(lang.name, rect.x + rect.w / 2, rect.y + 42);
 });
 ctx.font = `500 12.5px ${FONT}`;
 ctx.fillStyle = 'rgba(29,36,33,0.6)';
 ctx.fillText(tr(state, 'chooseLangNote'), VIEW.width / 2, 540);
 ctx.restore();
}

// Coach card: step-by-step for the first end, then only when the
// situation calls for it (last stone, lying second, counting).
// On desktop the key hints live in this card's footer — taught
// while coaching, then gone with the card instead of sitting over
// the ice for the whole match (H reopens them in the rules).
function drawCoach(ctx, state) {
 const coach = state.coach;
 if (!coach) return;
 if ((state.coachAlpha ?? 1) <= 0.01) return;
 const showKeys = state.inputMode !== 'touch';
 const h = coach.loreOnly ? 80 : showKeys ? 176 : 144;
 ctx.save();
 ctx.globalAlpha = state.coachAlpha ?? 1;
 const x = 52;
 const y = 66;
 const w = 460;
 ctx.fillStyle = 'rgba(20,25,22,0.18)';
 roundedRect(ctx, x + 3, y + 4, w, h, 6);
 ctx.fill();
 ctx.fillStyle = `rgba(${P.paperRgb},0.96)`;
 roundedRect(ctx, x, y, w, h, 6);
 ctx.fill();
 ctx.strokeStyle = 'rgba(29,36,33,0.4)';
 ctx.lineWidth = 1;
 ctx.stroke();
 ctx.fillStyle = TEAMS[0].colour;
 ctx.fillRect(x, y, 6, h);
 ctx.textAlign = 'left';
 let fy = y + 14;
 if (!coach.loreOnly) {
  ctx.fillStyle = INK;
  ctx.font = `600 15.5px ${FONT}`;
  ctx.fillText(tr(state, coach.title), x + 18, y + 27);
  ctx.font = `500 13px ${FONT}`;
  ctx.fillStyle = 'rgba(29,36,33,0.82)';
  wrapText(ctx, tr(state, coach.body), x + 18, y + 50, w - 34, 18, 3);
  fy = y + 82;
 }
 if (showKeys && !coach.loreOnly) {
  ctx.strokeStyle = 'rgba(29,36,33,0.22)';
  ctx.beginPath(); ctx.moveTo(x + 18, fy); ctx.lineTo(x + w - 16, fy); ctx.stroke();
  ctx.font = `600 11.5px ${FONT}`;
  ctx.fillStyle = 'rgba(29,36,33,0.68)';
  wrapText(ctx, tr(state, 'keyHints'), x + 18, fy + 16, w - 34, 15, 2);
  fy += 32;
 }
 // Culture footnote under the controls, gone with the card.
 if (!coach.loreOnly) {
  ctx.strokeStyle = 'rgba(29,36,33,0.22)';
  ctx.beginPath(); ctx.moveTo(x + 18, fy); ctx.lineTo(x + w - 16, fy); ctx.stroke();
 }
 ctx.font = `700 10px ${FONT}`;
 ctx.fillStyle = 'rgba(122,90,40,0.9)';
 ctx.fillText(tr(state, 'loreTag'), x + 18, fy + 16);
 ctx.font = `italic 500 12px ${SERIF}`;
 ctx.fillStyle = 'rgba(29,36,33,0.85)';
 wrapText(ctx, loreFor(state, coach.slot ?? (4 + state.end)), x + 18, fy + 32, w - 34, 15, 2);
 ctx.restore();
}

// Big thumb buttons on the ice: turn toggle while aiming, then the
// hold-to-charge / hold-to-sweep action button.
function drawActionButtons(ctx, state) {
 if (state.inputMode !== 'touch') return; // desktop: keys, no big buttons
 const mine = state.phase === 'aim' || state.phase === 'charging' ||
  (state.phase === 'sliding' && state.travellingStone && TEAMS[state.travellingStone.team].human);
 if (!mine) return;
 ctx.save();
 if (state.phase === 'aim') {
  const turn = turnButtonRect();
  ctx.fillStyle = P.panel(0.88);
  roundedRect(ctx, turn.x, turn.y, turn.w, turn.h, 4);
  ctx.fill();
  ctx.strokeStyle = P.stroke(0.5);
  ctx.stroke();
  ctx.fillStyle = P.chromeInk;
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(tr(state, state.spin < 0 ? 'turnBtnIn' : 'turnBtnOut'),
   turn.x + turn.w / 2, turn.y + 35);
 }
 const rect = actionButtonRect();
 const active = state.phase === 'charging' || state.sweeping;
 ctx.fillStyle = active ? '#2e5f8a' : P.panel(0.92);
 roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 4);
 ctx.fill();
 ctx.strokeStyle = active ? P.accent : 'rgba(176,138,79,0.85)';
 ctx.lineWidth = 2;
 ctx.stroke();
 ctx.fillStyle = active ? '#ffffff' : P.chromeInk;
 ctx.font = `700 17px ${FONT}`;
 ctx.textAlign = 'center';
 const label = state.phase === 'charging' ? tr(state, 'releaseDeliver')
  : state.phase === 'sliding' ? tr(state, 'holdToSweep')
  : tr(state, 'holdToCharge');
 ctx.fillText(label, rect.x + rect.w / 2, rect.y + 41);
 ctx.restore();
}

function drawRestartButton(ctx, state) {
 if (['menu', 'banner', 'over'].includes(state.phase) || state.showLang) return;
 const rect = restartButtonRect();
 ctx.save();
 ctx.fillStyle = P.panel(0.88);
 roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 4);
 ctx.fill();
 ctx.strokeStyle = P.stroke(0.45);
 ctx.stroke();
 ctx.fillStyle = P.chromeInk;
 ctx.font = `600 13px ${FONT}`;
 ctx.textAlign = 'center';
 ctx.fillText(tr(state, 'restart'), rect.x + rect.w / 2, rect.y + 21);
 ctx.restore();
}

export function drawScene(ctx, state, time) {
 P = THEMES[state.theme] || THEMES.dark;
 PAPER = P.paper;
 ctx.clearRect(0, 0, VIEW.width, VIEW.height);
 ctx.fillStyle = P.surround;
 ctx.fillRect(0, 0, VIEW.width, VIEW.height);
 ctx.save();
 if (state.shake > 0.2) {
  ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
 }
 const cam = state.camera || { x: 640, y: 350, zoom: 1 };
 if (Math.abs(cam.zoom - 1) > 0.001) {
  ctx.translate(640, 350);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
 }
 drawSheet(ctx, time);
 drawTrails(ctx, state);
 drawBrushTrail(ctx, state);
 if (state.phase === 'aim' || state.phase === 'charging' || state.phase === 'aiAim') {
  drawAimGuide(ctx, state, time);
 }
 const sorted = [...state.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
 for (const stone of sorted) {
  drawStone(ctx, stone, state.countingIds.has(stone.id));
 }
 drawSweepers(ctx, state, time);

 for (const p of state.particles) {
  const a = Math.max(0, Math.min(1, p.life));
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  if (speed > 25) {
   ctx.strokeStyle = `rgba(255,248,225,${a * 0.85})`;
   ctx.lineWidth = Math.max(1.2, p.r * 0.95);
   ctx.lineCap = 'round';
   ctx.beginPath();
   ctx.moveTo(p.x, p.y);
   ctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028);
   ctx.stroke();
  }
  ctx.fillStyle = `rgba(255,255,255,${a * 0.92})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
 }

 for (const flash of state.flashes) {
  const a = Math.max(0, Math.min(1, flash.life));
  ctx.strokeStyle = `rgba(218,176,98,${a * 0.92})`;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(flash.x, flash.y, flash.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${a * 0.65})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(flash.x, flash.y, flash.r * 1.28, 0, Math.PI * 2);
  ctx.stroke();
 }
 ctx.restore();

 const chrome = state.chrome ?? 1;
 if (chrome < 0.98) {
  ctx.save();
  ctx.globalAlpha = 1 - chrome;
  drawSlimBar(ctx, state);
  drawSlimPanel(ctx, state);
  ctx.restore();
 }
 if (chrome > 0.02) {
  ctx.save();
  ctx.globalAlpha = chrome;
  drawScoreboard(ctx, state, time);
  drawTicker(ctx, state, time);
  drawControlPanel(ctx, state);
  ctx.restore();
 }
 drawSettingsButton(ctx, state);
 if (!['menu', 'banner', 'over'].includes(state.phase)) drawLowerThird(ctx, state);
 drawCoach(ctx, state);
 drawActionButtons(ctx, state);
 drawRestartButton(ctx, state);
 drawReplay(ctx, state);
 if (state.phase === 'menu' && !state.showLang) drawMenu(ctx, state, time);
 drawBanner(ctx, state);
 drawOverlay(ctx, state);
 drawSettings(ctx, state);
}
