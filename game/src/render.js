// Rendering: a top-down sheet with pebbled ice, painted house, granite
// stones with turning handles, brush trails from sweeping, a scoreboard in
// the sport's own style, and a house close-up inset for reading the count.
import { SHEET, TEAMS, MATCH } from './config.js';
import { scoreEnd, distToButton } from './physics.js';

export const VIEW = { w: 1280, h: 720 };
// Sheet occupies the middle band; scoreboard above, controls below.
const SHEET_PX = { x0: 46, x1: 1234, yMid: 368, pxPerM: 33.5 };
export function toPx(x, y) {
  return {
    x: SHEET_PX.x0 + (x / 35.4) * (SHEET_PX.x1 - SHEET_PX.x0),
    y: SHEET_PX.yMid + y * SHEET_PX.pxPerM,
  };
}
export function toSheet(px, py) {
  return {
    x: ((px - SHEET_PX.x0) / (SHEET_PX.x1 - SHEET_PX.x0)) * 35.4,
    y: (py - SHEET_PX.yMid) / SHEET_PX.pxPerM,
  };
}
const scaleX = (SHEET_PX.x1 - SHEET_PX.x0) / 35.4;

let icePattern = null;
function makeIce(ctx) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#dcebf2'; g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2600; i++) { // pebble: the frozen droplets stones ride on
    const x = rand() * 256, y = rand() * 256, r = 0.6 + rand() * 1.5;
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(150,180,200,0.35)';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (let i = 0; i < 26; i++) { // skate scratches and old slide paths
    g.strokeStyle = `rgba(255,255,255,${0.05 + rand() * 0.1})`;
    g.lineWidth = 1 + rand() * 2;
    g.beginPath();
    const y = rand() * 256;
    g.moveTo(0, y); g.bezierCurveTo(80, y + rand() * 14 - 7, 170, y + rand() * 14 - 7, 256, y);
    g.stroke();
  }
  icePattern = ctx.createPattern(c, 'repeat');
}

function drawSheet(ctx) {
  const top = toPx(0, -SHEET.halfWidth).y, bottom = toPx(0, SHEET.halfWidth).y;
  // Rink surround: dark boards and a crowd-dark backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#101c2c'); bg.addColorStop(0.5, '#16283e'); bg.addColorStop(1, '#0c1624');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#274b6d';
  ctx.fillRect(SHEET_PX.x0 - 14, top - 16, SHEET_PX.x1 - SHEET_PX.x0 + 28, bottom - top + 32);
  if (!icePattern) makeIce(ctx);
  ctx.fillStyle = icePattern;
  ctx.fillRect(SHEET_PX.x0, top, SHEET_PX.x1 - SHEET_PX.x0, bottom - top);
  const sheen = ctx.createLinearGradient(0, top, 0, bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(90,130,165,0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(SHEET_PX.x0, top, SHEET_PX.x1 - SHEET_PX.x0, bottom - top);
  // Painted lines.
  const line = (x, color, width = 3) => {
    const p = toPx(x, 0);
    ctx.fillStyle = color; ctx.fillRect(p.x - width / 2, top, width, bottom - top);
  };
  line(SHEET.hogX, '#c0392b', 5);            // hog line
  line(SHEET.houseX, '#3a6ea5', 3);          // tee line
  line(SHEET.backX, '#3a6ea5', 4);           // back line
  line(6.4, '#3a6ea5', 3);                   // near hog line
  const centre = toPx(0, 0).y;
  ctx.fillStyle = 'rgba(58,110,165,0.5)';
  ctx.fillRect(SHEET_PX.x0, centre - 1, SHEET_PX.x1 - SHEET_PX.x0, 2);
  // The house: 12, 8, 4 foot rings and the button.
  const house = toPx(SHEET.houseX, 0);
  const ringColors = ['#2f7fd0', '#f4f8fb', '#e5484d', '#f4f8fb'];
  SHEET.houseR.slice().reverse().forEach((r, i) => {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath();
    ctx.ellipse(house.x, house.y, r * scaleX, r * SHEET_PX.pxPerM, 0, 0, 7);
    ctx.fill();
  });
  ctx.fillStyle = '#22303f';
  ctx.beginPath(); ctx.ellipse(house.x, house.y, 4, 4, 0, 0, 7); ctx.fill();
  // Hacks at the delivery end.
  for (const dy of [-0.35, 0.35]) {
    const p = toPx(SHEET.hackX - 0.5, dy);
    ctx.fillStyle = '#33424f';
    ctx.beginPath(); ctx.roundRect(p.x - 5, p.y - 9, 10, 18, 3); ctx.fill();
  }
  ctx.fillStyle = 'rgba(34,48,63,0.75)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', toPx(SHEET.hogX, 0).x, top - 22);
  ctx.fillText('THE HOUSE', house.x, top - 22);
}

export function drawStone(ctx, s, opts = {}) {
  const p = opts.px ?? toPx(s.x, s.y);
  const r = opts.r ?? SHEET.stoneR * SHEET_PX.pxPerM;
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(20,40,60,0.30)';
  ctx.beginPath(); ctx.ellipse(2.5, r * 0.42, r * 1.02, r * 0.55, 0, 0, 7); ctx.fill();
  const granite = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  granite.addColorStop(0, '#aeb9c2'); granite.addColorStop(0.65, '#77828c'); granite.addColorStop(1, '#4c565f');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Speckled granite band.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + s.team;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, r * 0.07, 0, 7); ctx.fill();
  }
  // Coloured handle, turning with the stone's rotation.
  ctx.rotate(s.angle ?? 0);
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, 7); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.roundRect(-r * 0.46, -r * 0.16, r * 0.92, r * 0.32, r * 0.16); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.13, 0, 7); ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 4.5, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBrushTrail(ctx, trail) {
  for (const t of trail) {
    const p = toPx(t.x, t.y);
    ctx.strokeStyle = `rgba(255,255,255,${0.34 * t.life})`;
    ctx.lineWidth = 13 * t.life + 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - 11);
    ctx.lineTo(p.x + 7, p.y + 11);
    ctx.stroke();
  }
}

function drawSweeper(ctx, stone, sweep, time) {
  if (!stone || stone.out) return;
  const p = toPx(stone.x, stone.y);
  const wobble = Math.sin(time * 26) * 10 * Math.max(0.25, sweep);
  ctx.save();
  ctx.translate(p.x + 26, p.y + wobble);
  ctx.rotate(0.5 + Math.sin(time * 26) * 0.16);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, -34); ctx.stroke();
  ctx.fillStyle = sweep > 0.05 ? '#ffd166' : '#c9a86a';
  ctx.beginPath(); ctx.roundRect(-16, -6, 32, 12, 4); ctx.fill();
  ctx.fillStyle = 'rgba(90,60,20,0.8)';
  for (let i = -13; i <= 13; i += 5) ctx.fillRect(i, 4, 2.4, 7);
  ctx.restore();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(10,20,34,0.88)';
  ctx.strokeStyle = 'rgba(140,190,230,0.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = '#9fc6e8'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(title, x + 14, y + 21);
  }
}

function drawScoreboard(ctx, game) {
  panel(ctx, 46, 26, 760, 118, 'HAMMER & HOUSE — A CURLING MATCH');
  // End-by-end grid, the way a rink scoreboard tells the story.
  const gx = 250, gy = 58, cw = 52, rh = 30;
  ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc6e8';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(String(e + 1), gx + e * cw + cw / 2, gy);
  ctx.fillText('TOTAL', gx + MATCH.ends * cw + 38, gy);
  TEAMS.forEach((team, ti) => {
    const y = gy + 12 + ti * rh;
    ctx.fillStyle = team.color;
    ctx.beginPath(); ctx.arc(74, y + 9, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#eef6fc'; ctx.textAlign = 'left';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(team.name.toUpperCase(), 94, y + 16);
    if (game.hammer === ti) { // the hammer: last stone of the end
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('🔨', 196, y + 16);
    }
    ctx.textAlign = 'center'; ctx.font = '700 18px system-ui, sans-serif';
    for (let e = 0; e < MATCH.ends; e++) {
      const v = game.endScores[e]?.[ti];
      ctx.fillStyle = e === game.end - 1 ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.beginPath(); ctx.roundRect(gx + e * cw + 4, y - 4, cw - 8, rh - 4, 6); ctx.fill();
      ctx.fillStyle = v ? '#ffd166' : '#7d97ad';
      ctx.fillText(v === undefined ? '·' : String(v), gx + e * cw + cw / 2, y + 15);
    }
    ctx.fillStyle = '#ffffff'; ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(String(game.totals[ti]), gx + MATCH.ends * cw + 38, y + 17);
  });
  // End, hammer and stones remaining.
  panel(ctx, 826, 26, 408, 118, game.mode === '2p' ? 'TWO PLAYERS · HOT SEAT' : `YOU vs THE SKIP · ${['CLUB', 'PROVINCIAL', 'CHAMPION'][game.difficulty]}`);
  ctx.fillStyle = '#eef6fc'; ctx.textAlign = 'left';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(`END ${game.end} of ${MATCH.ends}`, 846, 76);
  ctx.font = '600 16px system-ui, sans-serif'; ctx.fillStyle = '#c7dcee';
  const thrower = TEAMS[game.turn];
  ctx.fillText(`${thrower.name} to throw · ${TEAMS[game.hammer].name} has hammer`, 846, 102);
  TEAMS.forEach((team, ti) => {
    const left = MATCH.stonesPerEnd - game.thrown[ti];
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.fillStyle = i < left ? team.color : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(852 + i * 19, 124 + ti * 0, 6.5, 0, 7); ctx.fill();
      if (ti === 1) { /* second row drawn below via offset */ }
    }
    if (ti === 0) ctx.translate(0, 0);
  });
  // second team's stones on their own row
  const left1 = MATCH.stonesPerEnd - game.thrown[1];
  for (let i = 0; i < MATCH.stonesPerEnd; i++) {
    ctx.fillStyle = i < left1 ? TEAMS[1].color : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(1010 + i * 19, 124, 6.5, 0, 7); ctx.fill();
  }
}

function drawHouseInset(ctx, game) {
  const cx = 1128, cy = 612, R = 86;
  panel(ctx, cx - R - 14, cy - R - 26, (R + 14) * 2, (R + 14) * 2 + 12, 'HOUSE CLOSE-UP');
  const ringColors = ['#2f7fd0', '#f4f8fb', '#e5484d', '#f4f8fb'];
  SHEET.houseR.slice().reverse().forEach((r, i) => {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath(); ctx.arc(cx, cy + 8, (r / SHEET.houseR[3]) * R, 0, 7); ctx.fill();
  });
  const { counting } = scoreEnd(game.stones);
  for (const s of game.stones) {
    if (s.out || distToButton(s) > SHEET.houseR[3] + 0.7) continue;
    const px = { x: cx + ((s.x - SHEET.houseX) / SHEET.houseR[3]) * R, y: cy + 8 + (s.y / SHEET.houseR[3]) * R };
    drawStone(ctx, s, { px, r: 11, counting: counting.includes(s) });
  }
  ctx.fillStyle = '#22303f';
  ctx.beginPath(); ctx.arc(cx, cy + 8, 3, 0, 7); ctx.fill();
}

export function render(ctx, game, time) {
  drawSheet(ctx);
  drawBrushTrail(ctx, game.trail);
  const { counting, team, points } = scoreEnd(game.stones);
  if (game.aimPath && game.phase === 'aim') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const p of game.aimPath) {
      const px = toPx(p.x, p.y);
      ctx.beginPath(); ctx.arc(px.x, px.y, 3.2, 0, 7); ctx.fill();
    }
    const end = game.aimPath[game.aimPath.length - 1];
    if (end) {
      const px = toPx(end.x, end.y);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(px.x, px.y, 13, 0, 7); ctx.stroke();
    }
  }
  const sorted = [...game.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, { counting: counting.includes(s) });
  if (game.phase === 'sliding' && game.delivered) drawSweeper(ctx, game.delivered, game.sweep, time);
  drawScoreboard(ctx, game);
  drawHouseInset(ctx, game);
  // Live count readout.
  ctx.textAlign = 'left'; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = team === -1 ? '#9fc6e8' : TEAMS[team].light;
  const countText = team === -1 ? 'House is empty — first stone in counts' :
    `${TEAMS[team].name} counting ${points} · closest ${distToButton(counting[0]).toFixed(2)} m from the button`;
  panel(ctx, 46, 566, 560, 44);
  ctx.fillText(countText, 64, 594);
  if (game.banner) {
    ctx.fillStyle = 'rgba(8,16,28,0.82)';
    ctx.beginPath(); ctx.roundRect(340, 300, 600, 92, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(game.banner.title, 640, 342);
    ctx.fillStyle = '#e6f1fa'; ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(game.banner.sub, 640, 370);
  }
}
