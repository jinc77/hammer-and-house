// The curlers: thrower at the hack, two sweepers scrubbing ahead of the
// delivered stone, and the skip standing behind the house calling line.
// Drawn from above in team colours, brooms and all — the rink has people.
import { TEAMS } from './config.js';

// One curler centred at (x, y), facing +x. pose: 'sweep' | 'throw' | 'skip'.
export function drawCurler(ctx, x, y, team, pose, time, phase = 0) {
  const kit = TEAMS[team];
  const scrub = pose === 'sweep' ? Math.sin(time * 22 + phase) * 7 : 0;
  ctx.save();
  ctx.translate(x, y);
  // Shadow and sliding shoe.
  ctx.fillStyle = 'rgba(20,40,60,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 16, 17, 6, 0, 0, 7); ctx.fill();
  // Legs: one trailing, one driving, lunge deepens for the thrower.
  ctx.strokeStyle = '#26313d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  const lunge = pose === 'throw' ? 15 : 10;
  ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(-lunge - 6, 15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(lunge, 14); ctx.stroke();
  // Jersey with a white chest stripe.
  ctx.fillStyle = kit.color;
  ctx.beginPath(); ctx.roundRect(-11, -13, 23, 24, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-11, -2, 23, 5);
  ctx.fillStyle = kit.dark;
  ctx.beginPath(); ctx.roundRect(-11, 6, 23, 5, 2); ctx.fill();
  // Head and team cap.
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(2, -19, 8, 0, 7); ctx.fill();
  ctx.fillStyle = kit.dark;
  ctx.beginPath(); ctx.arc(2, -21, 8, Math.PI, 0); ctx.fill();
  ctx.fillRect(6, -22, 9, 3.5);
  // Arms and broom.
  ctx.strokeStyle = kit.dark; ctx.lineWidth = 5;
  if (pose === 'skip') {
    // Broom planted upright behind the house, free arm pointing the line.
    ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(20, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(14, 12); ctx.stroke();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, -26); ctx.lineTo(14, 16); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.roundRect(6, 14, 17, 8, 3); ctx.fill();
  } else if (pose === 'throw') {
    // Low delivery: stone hand reaching forward, broom hand trailing.
    ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(24, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-20, 10); ctx.stroke();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-20, 10); ctx.lineTo(-34, 22); ctx.stroke();
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath(); ctx.roundRect(-44, 19, 18, 8, 3); ctx.fill();
  } else {
    // Sweeping: both hands on the shaft, head scrubbing side to side.
    const hx = 30, hy = 12 + scrub;
    ctx.beginPath(); ctx.moveTo(7, -7); ctx.lineTo(19, 0 + scrub * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, 3); ctx.lineTo(24, 7 + scrub * 0.7); ctx.stroke();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, -4 + scrub * 0.4); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.save(); ctx.translate(hx + 4, hy + 2); ctx.rotate(0.5);
    ctx.beginPath(); ctx.roundRect(-15, -5, 30, 11, 4); ctx.fill();
    ctx.fillStyle = 'rgba(90,60,20,0.85)';
    for (let i = -12; i <= 12; i += 5) ctx.fillRect(i, 4, 2.6, 7);
    ctx.restore();
  }
  ctx.restore();
}

// Two sweepers ahead of the delivered stone, one each side of its line.
export function drawSweepers(ctx, px, team, sweep, time) {
  const effort = Math.max(0.25, sweep);
  drawCurler(ctx, px.x + 34, px.y - 30, team, 'sweep', time * effort, 0);
  drawCurler(ctx, px.x + 40, px.y + 32, team, 'sweep', time * effort, Math.PI);
}
