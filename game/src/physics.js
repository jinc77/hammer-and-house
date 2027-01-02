// Stone physics: sliding friction, curl from handle rotation, sweeping,
// and equal-mass stone collisions. Pure functions over plain stone objects
// so the AI and the aim preview can simulate the same ice the player sees.
import { SHEET, PHYSICS } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false, touched: false };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone by dt seconds. sweep is 0..1 (how hard the sweepers
// are working on the delivered stone). Returns collision events for sound.
export function stepStones(stones, dt, sweep, delivered, iceFactor = 1) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const sp = speedOf(s);
      if (sp <= PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const sweeping = s === delivered && sweep > 0.05;
      const friction = PHYSICS.friction * iceFactor * (sweeping ? 1 - (1 - PHYSICS.sweepFriction) * sweep : 1);
      // Curl: lateral acceleration perpendicular to travel, stronger as the
      // stone slows (the classic late break), calmed by sweeping.
      const curlScale = PHYSICS.curl * s.spin * (0.35 + 1.5 / (1 + sp)) * (sweeping ? 1 - 0.55 * sweep : 1);
      const nx = -s.vy / sp, ny = s.vx / sp;
      s.vx += nx * curlScale * h;
      s.vy += ny * curlScale * h;
      const dec = Math.min(sp, friction * h);
      s.vx -= (s.vx / sp) * dec;
      s.vy -= (s.vy / sp) * dec;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 0.9;
      if (Math.abs(s.y) > SHEET.halfWidth + SHEET.stoneR || s.x > SHEET.backX + SHEET.stoneR || s.x < 0.4) {
        s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
        events.push({ type: 'out', stone: s });
      }
    }
    // Stone-on-stone collisions (equal mass, slight energy loss).
    for (let a = 0; a < stones.length; a++) {
      for (let b = a + 1; b < stones.length; b++) {
        const A = stones[a], B = stones[b];
        if (A.out || B.out) continue;
        const dx = B.x - A.x, dy = B.y - A.y;
        const d2 = dx * dx + dy * dy, min = SHEET.stoneR * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), ux = dx / d, uy = dy / d;
        const overlap = (min - d) / 2;
        A.x -= ux * overlap; A.y -= uy * overlap;
        B.x += ux * overlap; B.y += uy * overlap;
        const rvx = B.vx - A.vx, rvy = B.vy - A.vy;
        const along = rvx * ux + rvy * uy;
        if (along < 0) {
          const impulse = -(1 + PHYSICS.restitution) / 2 * along;
          A.vx -= impulse * ux; A.vy -= impulse * uy;
          B.vx += impulse * ux; B.vy += impulse * uy;
          A.touched = B.touched = true;
          // A glancing hit passes a little handle to the struck stone.
          B.spin += A.spin * 0.25; A.spin *= 0.7;
          if (speedOf(A) > PHYSICS.stopSpeed) A.moving = true;
          if (speedOf(B) > PHYSICS.stopSpeed) B.moving = true;
          events.push({ type: 'hit', power: Math.min(1, Math.abs(along) / 4), x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 });
        }
      }
    }
  }
  return events;
}

export function anyMoving(stones) { return stones.some((s) => s.moving && !s.out); }

// Simulate a delivery without touching the real stones; used for the dotted
// aim line and by the AI skip to weigh shot options.
export function simulate(stones, team, angle, speed, spin, sweepPlan = 0, iceFactor = 1) {
  const clones = stones.filter((s) => !s.out).map((s) => ({ ...s, vx: 0, vy: 0, moving: false }));
  const stone = makeStone(team, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.moving = true;
  clones.push(stone);
  const path = [{ x: stone.x, y: stone.y }];
  let t = 0;
  while (anyMoving(clones) && t < 30) {
    stepStones(clones, 1 / 60, sweepPlan, stone, iceFactor);
    t += 1 / 60;
    if (path.length === 0 || Math.hypot(stone.x - path[path.length - 1].x, stone.y - path[path.length - 1].y) > 0.55) {
      path.push({ x: stone.x, y: stone.y });
    }
  }
  return { stones: clones, delivered: stone, path };
}

// Who is counting, and how many: closest stone to the button wins the end.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.out && distToButton(s) <= SHEET.houseR[3] + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const team = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

export function distToButton(s) { return Math.hypot(s.x - SHEET.houseX, s.y); }

// Free guard zone: between hog line and house, outside the house itself.
export function inFreeGuardZone(s) {
  return !s.out && s.x > SHEET.hogX && distToButton(s) > SHEET.houseR[3] + SHEET.stoneR;
}
