// The AI skip: reads the house, weighs guard / draw / takeout / freeze by
// simulating each candidate on the real physics, and picks the shot that
// leaves its team counting. Difficulty is execution error, not blindness.
import { SHEET, SHOT_CALLS } from './config.js';
import { simulate, scoreEnd, distToButton } from './physics.js';

function evaluate(stones, team) {
  const { team: counting, points } = scoreEnd(stones);
  let value = counting === team ? points * 1.6 : counting === -1 ? 0 : -points * 1.6;
  // Guards and stones near the button are worth something even uncounted.
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    const worth = d < SHEET.houseR[3] ? 0.5 - d * 0.12 : (s.x > SHEET.hogX && Math.abs(s.y) < 1.1 ? 0.22 : 0);
    value += s.team === team ? worth : -worth;
  }
  return value;
}

export function chooseShot(stones, team, stonesLeft, hasHammer, difficulty, rng, iceFactor = 1) {
  const candidates = [];
  const opp = stones.filter((s) => !s.out && s.team !== team);
  const inHouse = opp.filter((s) => distToButton(s) <= SHEET.houseR[3] + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const add = (kind, aimY, speed, spin) => {
    const angle = Math.atan2(aimY, SHEET.houseX - SHEET.hackX);
    candidates.push({ kind, angle, speed, spin });
  };
  // Draws to the button and to either side of it, both handles.
  for (const y of [0, -0.85, 0.85]) for (const spin of [-1, 1]) {
    add('draw', y - spin * 0.182, SHOT_CALLS.draw.speed, spin);
    add('draw', y - spin * 0.182, SHOT_CALLS.draw.speed * 0.985, spin);
  }
  // Guards out front, centre and corner.
  for (const y of [0, -1.15, 1.15]) for (const spin of [-1, 1]) {
    add('guard', y - spin * 0.24, SHOT_CALLS.guard.speed, spin);
  }
  // Takeouts and freezes on the opponent's best stones.
  for (const target of inHouse.slice(0, 3)) {
    for (const spin of [-1, 1]) {
      const aimY = target.y * (SHEET.houseX - SHEET.hackX) / (target.x - SHEET.hackX) - spin * 0.18;
      add('takeout', aimY, SHOT_CALLS.takeout.speed, spin);
      add('takeout', aimY, SHOT_CALLS.takeout.speed * 1.07, spin);
      add('freeze', aimY, SHOT_CALLS.draw.speed * 0.99, spin);
    }
  }
  let best = null;
  for (const c of candidates) {
    const sim = simulate(stones, team, c.angle, c.speed * Math.sqrt(iceFactor), c.spin, 0, iceFactor);
    let value = evaluate(sim.stones, team);
    // With hammer and stones running out, protect the house; without, chase.
    if (hasHammer && stonesLeft <= 2 && c.kind === 'guard') value -= 0.4;
    if (!hasHammer && stonesLeft <= 2 && c.kind === 'takeout') value += 0.25;
    value += rng() * 0.08;
    if (!best || value > best.value) best = { ...c, value };
  }
  // Execution error by difficulty: club curlers miss, champions mostly don't.
  const err = [0.05, 0.028, 0.013][difficulty] ?? 0.028;
  best.angle += (rng() * 2 - 1) * err * 0.22;
  best.speed *= Math.sqrt(iceFactor) * (1 + (rng() * 2 - 1) * err);
  best.spin *= 0.85 + rng() * 0.3;
  return best;
}
