// Rendering: a championship sheet seen from above. The empty middle of
// the ice is compressed and the house end expanded (the way TV frames a
// sheet), so the rings read round, the stones read big, and the sweepers,
// brush trail and stone path all show. Scoreboard above in the sport's
// own style, house close-up below, skip commentary and shot verdicts.
import { SHEET, TEAMS, MATCH, ICE_BY_END } from './config.js';
import { scoreEnd, distToButton, speedOf } from './physics.js';
import { drawCurler, drawSweepers } from './characters.js';

export const VIEW = { w: 1280, h: 720 };
// Piecewise sheet-x (metres) to screen-x: hack and house get the room.
const X_MAP = [[0, 40], [6.4, 190], [23.2, 660], [30.5, 1010], [35.4, 1240]];
const Y_MID = 300, PX_PER_M_Y = 54;
function mapX(x) {
  for (let i = 1; i < X_MAP.length; i++) {
    if (x <= X_MAP[i][0]) {
      const [x0, p0] = X_MAP[i - 1], [x1, p1] = X_MAP[i];
      return p0 + ((x - x0) / (x1 - x0)) * (p1 - p0);
    }
  }
  return X_MAP[X_MAP.length - 1][1];
}
function unmapX(px) {
  for (let i = 1; i < X_MAP.length; i++) {
    if (px <= X_MAP[i][1]) {
      const [x0, p0] = X_MAP[i - 1], [x1, p1] = X_MAP[i];
      return x0 + ((px - p0) / (p1 - p0)) * (x1 - x0);
    }
  }
  return X_MAP[X_MAP.length - 1][0];
}
const HOUSE_PX_PER_M = (mapX(32) - mapX(29)) / 3;
export function toPx(x, y) { return { x: mapX(x), y: Y_MID + y * PX_PER_M_Y }; }
export function toSheet(px, py) { return { x: unmapX(px), y: (py - Y_MID) / PX_PER_M_Y }; }

let icePattern = null;
function makeIce(ctx) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e8f2f8'; g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 1500; i++) { // pebble: frozen droplets stones ride on
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(160,195,220,0.28)';
    g.beginPath(); g.arc(rand() * 256, rand() * 256, 0.6 + rand() * 1.3, 0, 7); g.fill();
  }
  icePattern = ctx.createPattern(c, 'repeat');
}

function drawCrowd(ctx, y, seedStart) {
  let seed = seedStart;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const coats = ['#37506b', '#5b3a4a', '#2e5e52', '#6b5837', '#44557a', '#703f35'];
  for (let x = 48; x < 1240; x += 17) {
    ctx.fillStyle = coats[Math.floor(rand() * coats.length)];
    ctx.beginPath(); ctx.arc(x + rand() * 5, y + rand() * 6, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(x + rand() * 5, y - 5 + rand() * 4, 3.4, 0, 7); ctx.fill();
  }
}

function drawSheet(ctx) {
  const top = toPx(0, -SHEET.halfWidth).y, bottom = toPx(0, SHEET.halfWidth).y;
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#0d1a2c'); bg.addColorStop(0.5, '#152a44'); bg.addColorStop(1, '#0a1424');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, 138, 31);
  drawCrowd(ctx, 462, 97);
  // Boards with rink advertising, the way a real club sheet is dressed.
  ctx.fillStyle = '#1d3a57';
  ctx.fillRect(26, top - 20, 1228, bottom - top + 40);
  ctx.fillStyle = '#ffd166'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  const ads = ['HAMMER & HOUSE', 'EMBER vs FJORD', 'SWEEP HARD', 'LAST STONE WINS', 'HAMMER & HOUSE'];
  ads.forEach((t, i) => ctx.fillText(t, 170 + i * 240, top - 6));
  ads.forEach((t, i) => ctx.fillText(t, 170 + i * 240, bottom + 16));
  if (!icePattern) makeIce(ctx);
  ctx.fillStyle = icePattern;
  ctx.fillRect(40, top, 1200, bottom - top);
  const sheen = ctx.createLinearGradient(0, top, 0, bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(90,140,185,0.16)');
  ctx.fillStyle = sheen; ctx.fillRect(40, top, 1200, bottom - top);
  // Free-guard zone tint between hog line and house.
  ctx.fillStyle = 'rgba(255,209,102,0.10)';
  ctx.fillRect(mapX(SHEET.hogX), top, mapX(SHEET.houseX - SHEET.houseR[3]) - mapX(SHEET.hogX), bottom - top);
  const line = (x, color, width = 3) => {
    ctx.fillStyle = color; ctx.fillRect(mapX(x) - width / 2, top, width, bottom - top);
  };
  line(SHEET.hogX, '#d63a3f', 6);
  line(SHEET.houseX, '#3a6ea5', 3);
  line(SHEET.backX, '#3a6ea5', 4);
  line(6.4, '#d63a3f', 4);
  ctx.fillStyle = 'rgba(58,110,165,0.45)';
  ctx.fillRect(40, Y_MID - 1, 1200, 2);
  // The house: 12, 8, 4 foot rings and the button, near-round on screen.
  const house = toPx(SHEET.houseX, 0);
  const ringColors = ['#2f7fd0', '#f7fafc', '#e5484d', '#f7fafc'];
  SHEET.houseR.slice().reverse().forEach((r, i) => {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath();
    ctx.ellipse(house.x, house.y, r * HOUSE_PX_PER_M, r * PX_PER_M_Y, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,60,90,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.fillStyle = '#22303f';
  ctx.beginPath(); ctx.arc(house.x, house.y, 5, 0, 7); ctx.fill();
  for (const dy of [-0.35, 0.35]) { // hacks at the delivery end
    const p = toPx(SHEET.hackX - 0.5, dy);
    ctx.fillStyle = '#33424f';
    ctx.beginPath(); ctx.roundRect(p.x - 6, p.y - 11, 12, 22, 3); ctx.fill();
  }
  ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#b02a2e';
  ctx.fillText('HOG LINE', mapX(SHEET.hogX), top + 18);
  ctx.fillStyle = 'rgba(34,48,63,0.8)';
  ctx.fillText('FREE GUARD ZONE', (mapX(SHEET.hogX) + mapX(28.3)) / 2, bottom - 10);
  ctx.fillText('THE HOUSE', house.x, top + 18);
}

export function drawStone(ctx, s, opts = {}) {
  const p = opts.px ?? toPx(s.x, s.y);
  const r = opts.r ?? 15;
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(20,40,60,0.32)';
  ctx.beginPath(); ctx.ellipse(3, r * 0.45, r * 1.05, r * 0.55, 0, 0, 7); ctx.fill();
  const granite = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  granite.addColorStop(0, '#c3ced7'); granite.addColorStop(0.65, '#828f9a'); granite.addColorStop(1, '#4c565f');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(25,35,45,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Bold team ring so both sides read at a glance, even shrunk.
  ctx.strokeStyle = team.color; ctx.lineWidth = r * 0.24;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, 7); ctx.stroke();
  ctx.rotate(s.angle ?? 0);
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, 7); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.roundRect(-r * 0.46, -r * 0.17, r * 0.92, r * 0.34, r * 0.17); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.14, 0, 7); ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 5, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The brush trail: polished teal streaks where the sweepers have worked,
// impossible to miss against the ice — sweeping you can see.
function drawBrushTrail(ctx, trail) {
  for (const t of trail) {
    const p = toPx(t.x, t.y);
    ctx.strokeStyle = `rgba(0,150,170,${0.42 * t.life})`;
    ctx.lineWidth = 15 * t.life + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 8, p.y - 13);
    ctx.lineTo(p.x + 8, p.y + 13);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * t.life})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 8, p.y - 13);
    ctx.lineTo(p.x + 8, p.y + 13);
    ctx.stroke();
  }
}

function drawStonePath(ctx, path) {
  if (!path || path.length < 2) return;
  ctx.strokeStyle = 'rgba(255,183,3,0.75)';
  ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([2, 9]);
  ctx.beginPath();
  path.forEach((pt, i) => {
    const p = toPx(pt.x, pt.y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke(); ctx.setLineDash([]);
}

function drawParticles(ctx, particles) {
  for (const p of particles ?? []) {
    const px = toPx(p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.beginPath(); ctx.arc(px.x, px.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(9,19,33,0.92)';
  ctx.strokeStyle = 'rgba(140,190,230,0.4)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = '#9fc6e8'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(title, x + 14, y + 19);
  }
}

function drawScoreboard(ctx, game) {
  panel(ctx, 40, 16, 724, 100, 'HAMMER & HOUSE — A CURLING MATCH');
  const gx = 268, gy = 50, cw = 58, rh = 30;
  ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#9fc6e8';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(`END ${e + 1}`, gx + e * cw + cw / 2, gy);
  ctx.fillText('TOTAL', gx + MATCH.ends * cw + 42, gy);
  TEAMS.forEach((team, ti) => {
    const y = gy + 8 + ti * rh;
    ctx.fillStyle = team.color;
    ctx.beginPath(); ctx.arc(68, y + 10, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#eef6fc'; ctx.textAlign = 'left';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(team.name.toUpperCase(), 88, y + 17);
    if (game.hammer === ti) {
      ctx.fillStyle = '#ffd166'; ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillText('🔨 HAMMER', 178, y + 16);
    }
    ctx.textAlign = 'center'; ctx.font = '800 19px system-ui, sans-serif';
    for (let e = 0; e < MATCH.ends; e++) {
      const v = game.endScores[e]?.[ti];
      ctx.fillStyle = e === game.end - 1 ? 'rgba(255,209,102,0.2)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.roundRect(gx + e * cw + 4, y - 3, cw - 8, rh - 4, 6); ctx.fill();
      ctx.fillStyle = v ? '#ffd166' : '#7d97ad';
      ctx.fillText(v === undefined ? '·' : String(v), gx + e * cw + cw / 2, y + 16);
    }
    ctx.fillStyle = '#ffffff'; ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(String(game.totals[ti]), gx + MATCH.ends * cw + 42, y + 18);
  });
  panel(ctx, 780, 16, 460, 100,
    game.mode === '2p' ? 'TWO PLAYERS · HOT SEAT' : `YOU vs THE SKIP · ${['CLUB', 'PROVINCIAL', 'CHAMPION'][game.difficulty]}`);
  ctx.fillStyle = '#eef6fc'; ctx.textAlign = 'left';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(game.end > MATCH.ends ? 'EXTRA END' : `END ${game.end} of ${MATCH.ends}`, 800, 66);
  ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#c7dcee';
  ctx.fillText(`${TEAMS[game.turn].name} to throw · ${TEAMS[game.hammer].name} has hammer`, 800, 90);
  TEAMS.forEach((team, ti) => {
    const left = MATCH.stonesPerEnd - game.thrown[ti];
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.fillStyle = i < left ? team.color : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(1032 + ti * 104 + i * 12, 58, 4.6, 0, 7); ctx.fill();
    }
  });
  ctx.fillStyle = '#9fc6e8'; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(ICE_BY_END[Math.min(game.end, 5) - 1].label, 1224, 38);
}

function drawHouseInset(ctx, game) {
  const cx = 1095, cy = 588, R = 86;
  panel(ctx, 950, 478, 290, 226, 'HOUSE CLOSE-UP — WHO IS COUNTING');
  const ringColors = ['#2f7fd0', '#f7fafc', '#e5484d', '#f7fafc'];
  SHEET.houseR.slice().reverse().forEach((r, i) => {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath(); ctx.arc(cx, cy, (r / SHEET.houseR[3]) * R, 0, 7); ctx.fill();
  });
  const { counting } = scoreEnd(game.stones);
  for (const s of game.stones) {
    if (s.out || distToButton(s) > SHEET.houseR[3] + 0.7) continue;
    const px = { x: cx + ((s.x - SHEET.houseX) / SHEET.houseR[3]) * R, y: cy + (s.y / SHEET.houseR[3]) * R };
    drawStone(ctx, s, { px, r: 13, counting: counting.includes(s) });
  }
  ctx.fillStyle = '#22303f';
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, 7); ctx.fill();
}

export function render(ctx, game, time) {
  drawSheet(ctx);
  drawBrushTrail(ctx, game.trail);
  drawStonePath(ctx, game.stonePath);
  const { counting, team, points } = scoreEnd(game.stones);
  if (game.aimPath && game.phase === 'aim') {
    ctx.strokeStyle = 'rgba(255,183,3,0.9)';
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([1, 11]);
    ctx.beginPath();
    game.aimPath.forEach((pt, i) => {
      const p = toPx(pt.x, pt.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const end = game.aimPath[game.aimPath.length - 1];
    if (end) { // ghost stone where this weight and line come to rest
      const px = toPx(end.x, end.y);
      ctx.globalAlpha = 0.55;
      drawStone(ctx, { team: game.turn, angle: 0.6 }, { px, r: 15 });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px.x, px.y, 21, 0, 7); ctx.stroke();
      ctx.fillStyle = '#7a5200'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PREDICTED REST', px.x, px.y + 40);
    }
    // Thrower in the hack, skip behind the house pointing the line.
    const hack = toPx(SHEET.hackX, 0);
    drawStone(ctx, { team: game.turn, angle: 0 }, { px: { x: hack.x + 26, y: hack.y }, r: 15 });
    drawCurler(ctx, hack.x - 6, hack.y + 4, game.turn, 'throw', time);
    const skip = toPx(SHEET.backX - 0.4, -1.7);
    drawCurler(ctx, skip.x, skip.y, game.turn, 'skip', time);
  }
  const sorted = [...game.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, { counting: counting.includes(s) });
  if (game.phase === 'sliding' && game.delivered && !game.delivered.out) {
    drawSweepers(ctx, toPx(game.delivered.x, game.delivered.y), game.delivered.team, game.sweep, time);
    const skip = toPx(SHEET.backX - 0.4, -1.7);
    drawCurler(ctx, skip.x, skip.y, game.delivered.team, 'skip', time);
  }
  drawParticles(ctx, game.particles);
  drawScoreboard(ctx, game);
  drawHouseInset(ctx, game);
  // Live count, skip commentary, and the sweep meter while a stone runs.
  panel(ctx, 40, 478, 894, 46);
  ctx.textAlign = 'left'; ctx.font = '800 18px system-ui, sans-serif';
  const countText = team === -1 ? 'House is empty — first stone in counts' :
    `${TEAMS[team].name} counting ${points} · closest ${distToButton(counting[0]).toFixed(2)} m from the button`;
  ctx.fillStyle = team === -1 ? '#9fc6e8' : TEAMS[team].light;
  ctx.fillText(countText, 58, 507);
  if (game.phase === 'sliding' && game.delivered) {
    const sp = speedOf(game.delivered);
    ctx.fillStyle = '#ffd166'; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`STONE ${sp.toFixed(1)} m/s · SWEEP ${Math.round(game.sweep * 100)}%`, 916, 507);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.roundRect(716, 512, 200, 7, 3); ctx.fill();
    ctx.fillStyle = '#00b4c8';
    ctx.beginPath(); ctx.roundRect(716, 512, 200 * Math.min(1, game.sweep), 7, 3); ctx.fill();
  }
  panel(ctx, 40, 532, 894, 40);
  ctx.textAlign = 'left'; ctx.font = 'italic 600 16px system-ui, sans-serif'; ctx.fillStyle = '#d7e9f7';
  const line = game.verdict ? `“${game.verdict.title} ${game.verdict.sub}”` : `Skip: “${game.commentary ?? ''}”`;
  ctx.fillText(line, 58, 558);
  if (game.banner) {
    ctx.fillStyle = 'rgba(8,16,28,0.88)';
    ctx.beginPath(); ctx.roundRect(330, 248, 620, 104, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(game.banner.title, 640, 294);
    ctx.fillStyle = '#e6f1fa'; ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(game.banner.sub, 640, 326);
  }
}
