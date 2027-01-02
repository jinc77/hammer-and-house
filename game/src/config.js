// Sheet geometry and tuning for Hammer & House, in metres.
// The sheet runs left (hack) to right (house); y is across the sheet.
export const SHEET = {
  hackX: 2.2,          // where every stone is delivered from
  houseX: 30.5,        // centre of the house (the button / tee)
  hogX: 23.2,          // far hog line: a stone must cross it to stay in play
  backX: 34.6,         // back line: past it a stone is out
  halfWidth: 2.55,     // side lines
  stoneR: 0.27,        // slightly heroic stone, reads well from above
  houseR: [0.55, 1.1, 1.65, 2.2], // button, 4-foot, 8-foot, 12-foot rings
};
export const PHYSICS = {
  friction: 0.52,      // m/s^2 deceleration on unswept ice
  sweepFriction: 0.62, // sweeping multiplies friction by this
  curl: 0.03,         // lateral acceleration scale from handle rotation
  restitution: 0.94,   // stone-on-stone bounciness
  stopSpeed: 0.035,
};
export const MATCH = { ends: 4, stonesPerEnd: 8 };
export const TEAMS = [
  { id: 0, name: 'Ember', color: '#e5484d', dark: '#8f1d22', light: '#ffb3ab' },
  { id: 1, name: 'Fjord', color: '#2f7fd0', dark: '#174a7d', light: '#a8d4f5' },
];
// Suggested delivery speeds (m/s) for the four classic shot calls.
export const SHOT_CALLS = {
  guard: { label: 'Guard', speed: 5.05, aimX: 26.4 },
  draw: { label: 'Draw', speed: 5.42, aimX: 30.5 },
  freeze: { label: 'Freeze', speed: 5.36, aimX: 30.5 },
  takeout: { label: 'Takeout', speed: 7.1, aimX: 30.5 },
};
// The ice changes a little every end: keen ice runs long, heavy ice dies.
// factor multiplies friction; the aim preview and the AI read the same ice.
export const ICE_BY_END = [
  { label: 'Keen ice — stones run long', factor: 0.95 },
  { label: 'True ice — honest weight', factor: 1.0 },
  { label: 'Heavy ice — sweep early', factor: 1.06 },
  { label: 'Keen again — championship ice', factor: 0.96 },
  { label: 'Extra-end ice — pure and fast', factor: 0.94 },
];
