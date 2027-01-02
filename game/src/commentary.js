// Skip commentary and shot verdicts: the rink talks back. Pure text
// helpers over the match state, so every delivery gets a call and every
// turn opens with the skip reading the house out loud.
import { SHEET, TEAMS } from './config.js';
import { scoreEnd, distToButton, inFreeGuardZone } from './physics.js';

export function skipCommentary(game) {
  const { team, points } = scoreEnd(game.stones);
  const me = TEAMS[game.turn].name;
  const left = 8 - game.thrown[game.turn];
  const guards = game.stones.filter((s) => !s.out && inFreeGuardZone(s)).length;
  if (game.phase === 'matchOver') return 'Handshakes all round. What a match.';
  if (team === -1) return guards
    ? `House is open, ${guards} guard${guards > 1 ? 's' : ''} out front. ${me}: draw around them.`
    : `Clean house. ${me}, first one in sets the end.`;
  if (team === game.turn) {
    if (points >= 3) return `${me} counting ${points} — protect it. Guard the house, no hero shots.`;
    if (left === 1 && game.hammer === game.turn) return `Last stone, counting ${points}. ${me}, just don't wreck it.`;
    return `${me} counting ${points}. Add one, or guard what you've got.`;
  }
  if (points >= 3) return `${TEAMS[team].name} counting ${points}! ${me} needs a takeout, and needs it now.`;
  if (left === 1) return `One stone left and ${TEAMS[team].name} counts ${points}. Draw to the button or go home.`;
  return `${TEAMS[team].name} counting ${points}. ${me}: freeze to it, or take it out.`;
}

// Grade a finished delivery against the house as it stood before it.
export function shotVerdict(before, after, delivered, team) {
  const oppBefore = before.filter((s) => !s.out && s.team !== team).length;
  const oppAfter = after.filter((s) => !s.out && s.team !== team).length;
  const removed = Math.max(0, oppBefore - oppAfter);
  const { team: counting, points } = scoreEnd(after);
  if (!delivered || delivered.out) {
    return removed
      ? { title: 'Peel!', sub: `Removed ${removed} and rolled out. House cleaned.` }
      : { title: 'Through the house', sub: 'Too much weight — that one never had a chance to count.' };
  }
  const d = distToButton(delivered);
  if (removed >= 2) return { title: `Double takeout!`, sub: `${removed} opponent stones gone. The skip is delighted.` };
  if (removed === 1) return { title: 'Takeout!', sub: counting === team ? `Removed one and counting ${points}.` : 'Removed one. House is there for the taking.' };
  if (d <= 0.35) return { title: 'On the button!', sub: `${d.toFixed(2)} m from the pin. Textbook draw weight.` };
  if (d <= SHEET.houseR[3] && counting === team) return { title: 'Drawn in', sub: `Counting ${points}, closest ${d.toFixed(2)} m from the button.` };
  if (inFreeGuardZone(delivered)) return { title: 'Guard set', sub: 'Out front, covering the house. Now make them come around it.' };
  if (d <= SHEET.houseR[3]) return { title: 'In the house', sub: 'In the rings, but not counting — yet.' };
  return { title: 'Short of the house', sub: 'Left it out front. Sweepers wanted another second of work.' };
}
