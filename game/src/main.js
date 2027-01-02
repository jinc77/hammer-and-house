// Hammer & House — match flow: alternating deliveries, hammer and
// last-stone advantage, free-guard-zone protection, end scoring, and the
// shot-calling loop (aim, handle, weight, sweep) for mouse and keyboard.
import { SHEET, TEAMS, MATCH, SHOT_CALLS, ICE_BY_END } from './config.js';
import { skipCommentary, shotVerdict } from './commentary.js';
import { makeStone, stepStones, anyMoving, simulate, scoreEnd, inFreeGuardZone, speedOf } from './physics.js';
import { chooseShot } from './ai.js';
import { render, toSheet, VIEW } from './render.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hint = document.getElementById('hint');
const menu = document.getElementById('menu');
const powerFill = document.getElementById('powerFill');
const sound = new SoundBank();

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.w, innerHeight / VIEW.h);
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
}
addEventListener('resize', fitCanvas); fitCanvas();

let seed = 1234567;
const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const game = {
  stones: [], trail: [], phase: 'menu', mode: 'ai', difficulty: 1,
  end: 1, hammer: 1, turn: 0, thrown: [0, 0], totals: [0, 0], endScores: [],
  delivered: null, sweep: 0, aimPath: null, banner: null, stonePath: [], particles: [],
  commentary: 'Four ends. Hammer in the last one wins matches — plan for it.', verdict: null, verdictTimer: 0, stats: { takeouts: [0, 0], buttons: [0, 0] },
  aimY: 0, spin: 1, call: 'draw', charging: false, charge: 0, chargeDir: 1,
  snapshot: null, aiTimer: 0, bannerTimer: 0, mouse: { x: 900, y: 368, vx: 0, lastX: 900, lastT: 0 },
  keys: new Set(),
};

function isHumanTurn() { return game.mode === '2p' || game.turn === 0; }

function iceFactor() { return ICE_BY_END[Math.min(game.end, 5) - 1].factor; }

function newMatch(mode, difficulty) {
  game.mode = mode; game.difficulty = difficulty;
  game.end = 1; game.hammer = 1; game.totals = [0, 0]; game.endScores = [];
  game.stats = { takeouts: [0, 0], buttons: [0, 0] }; game.verdict = null;
  startEnd();
  menu.classList.add('hidden');
}

function startEnd() {
  game.stones = []; game.trail = []; game.thrown = [0, 0];
  game.turn = 1 - game.hammer; // hammer throws last
  game.delivered = null; game.banner = null; game.stonePath = []; game.particles = [];
  beginTurn();
}

function beginTurn() {
  game.phase = 'aim'; game.charge = 0; game.charging = false; game.sweep = 0;
  game.snapshot = game.stones.map((s) => ({ ...s }));
  game.commentary = skipCommentary(game);
  updateAim();
  if (!isHumanTurn()) { game.phase = 'aiThink'; game.aiTimer = 1.1; }
  updateHint();
}

function updateHint() {
  const team = TEAMS[game.turn].name;
  if (game.phase === 'aim') {
    hint.textContent = `${team} to throw — mouse aims · 1–4 shot call · A/D handle · hold Space for weight · release to deliver.`;
  } else if (game.phase === 'sliding') {
    hint.textContent = 'Sweep! Scrub the mouse or hold S — carry it farther, hold the line.';
  } else if (game.phase === 'aiThink') {
    hint.textContent = 'The skip is reading the house…';
  } else hint.textContent = '';
}

function aimAngle() {
  return Math.atan2(game.aimY, SHEET.houseX - SHEET.hackX);
}
function calledSpeed() {
  // Charge 0..1 maps around the called shot's weight: feather to firm.
  const base = SHOT_CALLS[game.call].speed;
  return base * Math.sqrt(iceFactor()) * (0.86 + game.charge * 0.34);
}
function updateAim() {
  if (game.phase !== 'aim') { game.aimPath = null; return; }
  const previewCharge = game.charging ? game.charge : 0.42;
  const base = SHOT_CALLS[game.call].speed;
  const sim = simulate(game.stones, game.turn, aimAngle(), base * Math.sqrt(iceFactor()) * (0.86 + previewCharge * 0.34), game.spin, 0, iceFactor());
  game.aimPath = sim.path;
}

function deliver(angle, speed, spin) {
  const stone = makeStone(game.turn, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.moving = true;
  game.stones.push(stone);
  game.delivered = stone;
  game.thrown[game.turn]++;
  game.stonePath = [{ x: stone.x, y: stone.y }];
  game.verdict = null;
  game.phase = 'sliding';
  game.aimPath = null;
  sound.ensure();
  updateHint();
}

function finishShot() {
  const delivered = game.delivered;
  // Hog-line rule: a stone that stops short without touching anything is out.
  if (delivered && !delivered.out && !delivered.touched && delivered.x < SHEET.hogX) {
    delivered.out = true;
    showBanner('Hogged!', 'The stone never crossed the hog line and comes off.');
  }
  // Free guard zone: before the fifth stone of the end, an opponent guard
  // cannot be removed — restore the house and take the delivered stone off.
  const stonesThrown = game.thrown[0] + game.thrown[1];
  if (stonesThrown <= 4 && game.snapshot) {
    const removedGuard = game.snapshot.some((before) =>
      before.team !== game.turn && inFreeGuardZone(before) &&
      !game.stones.some((now) => !now.out && Math.hypot(now.x - before.x, now.y - before.y) < 0.01 && now.team === before.team));
    if (removedGuard) {
      game.stones = game.snapshot.map((s) => ({ ...s }));
      showBanner('Free guard zone', 'Guards are protected early — stones restored, delivered stone removed.');
    }
  }
  if (delivered && game.snapshot) {
    game.verdict = shotVerdict(game.snapshot, game.stones, delivered, game.turn);
    game.verdictTimer = 4;
    const removed = game.snapshot.filter((b) => !b.out && b.team !== game.turn).length
      - game.stones.filter((n) => !n.out && n.team !== game.turn).length;
    if (removed > 0) game.stats.takeouts[game.turn] += removed;
    if (!delivered.out && Math.hypot(delivered.x - SHEET.houseX, delivered.y) <= 0.35) game.stats.buttons[game.turn]++;
  }
  game.delivered = null;
  if (game.thrown[0] >= MATCH.stonesPerEnd && game.thrown[1] >= MATCH.stonesPerEnd) {
    scoreTheEnd();
    return;
  }
  game.turn = 1 - game.turn;
  beginTurn();
}

function scoreTheEnd() {
  const { team, points } = scoreEnd(game.stones);
  const row = [0, 0];
  if (team !== -1) { row[team] = points; game.totals[team] += points; game.hammer = 1 - team; }
  game.endScores[game.end - 1] = row;
  game.phase = 'endBanner'; game.bannerTimer = 3.4;
  sound.chime(team === 0 || game.mode === '2p');
  if (game.end >= MATCH.ends && game.totals[0] === game.totals[1]) {
    showBanner('Dead level — extra end!', `${game.totals[0]}–${game.totals[1]} after ${MATCH.ends} ends. One more end decides it; ${TEAMS[game.hammer].name} keeps hammer.`);
  } else if (game.end >= MATCH.ends) {
    const [a, b] = game.totals;
    const title = `${TEAMS[a > b ? 0 : 1].name} wins ${Math.max(a, b)}–${Math.min(a, b)}`;
    showBanner(title, `Final score · takeouts ${game.stats.takeouts[0]}–${game.stats.takeouts[1]} · button draws ${game.stats.buttons[0]}–${game.stats.buttons[1]}.`);
    game.phase = 'matchOver';
  } else {
    showBanner(
      team === -1 ? `End ${game.end}: blanked` : `End ${game.end}: ${TEAMS[team].name} scores ${points}`,
      team === -1 ? `${TEAMS[game.hammer].name} keeps the hammer.` : `${TEAMS[game.hammer].name} takes the hammer into end ${game.end + 1}.`,
    );
  }
  updateHint();
}

function showBanner(title, sub) { game.banner = { title, sub }; }

// ---- input ---------------------------------------------------------------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.w / rect.width),
    y: (event.clientY - rect.top) * (VIEW.h / rect.height),
  };
}
canvas.addEventListener('mousemove', (event) => {
  const p = canvasPos(event);
  const now = performance.now();
  const dt = Math.max(1, now - game.mouse.lastT);
  game.mouse.vx = Math.abs(p.x - game.mouse.lastX) / dt;
  game.mouse = { ...p, vx: game.mouse.vx, lastX: p.x, lastT: now };
  if (game.phase === 'aim' && isHumanTurn()) {
    const sheet = toSheet(p.x, p.y);
    game.aimY = Math.max(-2.4, Math.min(2.4, sheet.y * ((SHEET.houseX - SHEET.hackX) / Math.max(6, sheet.x - SHEET.hackX))));
    updateAim();
  }
});
function startCharge() {
  sound.ensure();
  if (game.phase === 'aim' && isHumanTurn()) { game.charging = true; game.charge = 0; game.chargeDir = 1; }
}
function releaseCharge() {
  if (!game.charging) return;
  game.charging = false;
  deliver(aimAngle(), calledSpeed(), game.spin);
  powerFill.style.width = '0%';
}
canvas.addEventListener('mousedown', startCharge);
addEventListener('mouseup', releaseCharge);
document.getElementById('throwBtn').addEventListener('mousedown', startCharge);
addEventListener('keydown', (event) => {
  if (event.repeat) return;
  game.keys.add(event.key.toLowerCase());
  if (event.code === 'Space') { event.preventDefault(); startCharge(); }
  if (event.key.toLowerCase() === 'a') { game.spin = -1; syncCurlButtons(); updateAim(); }
  if (event.key.toLowerCase() === 'd') { game.spin = 1; syncCurlButtons(); updateAim(); }
  if (event.key === '1') setCall('guard');
  if (event.key === '2') setCall('draw');
  if (event.key === '3') setCall('freeze');
  if (event.key === '4') setCall('takeout');
});
addEventListener('keyup', (event) => {
  game.keys.delete(event.key.toLowerCase());
  if (event.code === 'Space') releaseCharge();
});
function setCall(call) {
  game.call = call;
  document.querySelectorAll('[data-call]').forEach((b) => b.classList.toggle('active', b.dataset.call === call));
  updateAim();
}
document.querySelectorAll('[data-call]').forEach((b) => b.addEventListener('click', () => setCall(b.dataset.call)));
function syncCurlButtons() {
  document.getElementById('curlL').classList.toggle('active', game.spin < 0);
  document.getElementById('curlR').classList.toggle('active', game.spin > 0);
}
document.getElementById('curlL').addEventListener('click', () => { game.spin = -1; syncCurlButtons(); updateAim(); });
document.getElementById('curlR').addEventListener('click', () => { game.spin = 1; syncCurlButtons(); updateAim(); });
syncCurlButtons();
document.getElementById('newBtn').addEventListener('click', () => menu.classList.remove('hidden'));
document.getElementById('soundBtn').addEventListener('click', (event) => {
  sound.ensure();
  event.target.textContent = sound.toggleMute() ? 'Sound off' : 'Sound on';
});
menu.querySelectorAll('[data-mode]').forEach((b) =>
  b.addEventListener('click', () => newMatch(b.dataset.mode, Number(b.dataset.diff))));

// ---- screenshot staging (?shot=start|play|end) ---------------------------
// Deterministic scenes so the entry screenshots are real renders of this
// exact code: a fresh end, a mid-end house with a brush trail, a scored end.
function stageShot(kind) {
  menu.classList.add('hidden');
  game.mode = 'ai'; game.difficulty = 1;
  const place = (team, x, y, angle = 0.6) => {
    const s = makeStone(team, x, y); s.angle = angle; game.stones.push(s); return s;
  };
  const brushTrail = (x0, x1, y) => {
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      game.trail.push({ x: x0 + (x1 - x0) * t, y: y + Math.sin(i * 1.6) * 0.14, life: 0.3 + t * 0.7 });
    }
  };
  if (kind === 'aim') {
    game.end = 2; game.hammer = 0; game.turn = 0; game.thrown = [4, 4];
    game.totals = [2, 0]; game.endScores = [[2, 0]];
    place(1, 30.15, 0.3); place(0, 31.1, -0.75); place(1, 26.3, -0.15); place(0, 29.5, 1.25);
    game.phase = 'aim'; game.call = 'freeze'; game.spin = -1; syncCurlButtons();
    document.querySelectorAll('[data-call]').forEach((b) => b.classList.toggle('active', b.dataset.call === 'freeze'));
    game.aimY = 0.9; powerFill.style.width = '52%'; updateAim();
  } else if (kind === 'play') {
    game.end = 3; game.hammer = 0; game.turn = 0; game.thrown = [5, 5];
    game.totals = [3, 2]; game.endScores = [[2, 0], [1, 2]];
    place(1, 30.1, 0.35); place(0, 30.75, -0.5); place(1, 29.6, -1.15);
    place(0, 31.4, 0.9); place(1, 26.2, 0.15); place(0, 27.1, -0.9);
    place(1, 32.3, -0.4); place(0, 29.9, 1.45);
    const sliding = place(0, 24.9, -0.25, 1.9);
    sliding.vx = 3.1; sliding.vy = 0.12; sliding.spin = 1; sliding.moving = true;
    game.delivered = sliding; game.phase = 'sliding'; game.sweep = 0.92;
    brushTrail(20.8, 24.7, -0.38);
    for (let i = 0; i <= 20; i++) game.stonePath.push({ x: 2.2 + i * 1.13, y: -0.55 + i * 0.016 });
  } else if (kind === 'takeout') {
    game.end = 4; game.hammer = 1; game.turn = 0; game.thrown = [7, 7];
    game.totals = [4, 4]; game.endScores = [[2, 0], [1, 2], [1, 2]];
    place(1, 31.9, 1.15, 2.2); place(0, 30.8, -0.7); place(1, 29.55, -1.2);
    place(0, 26.4, 0.1); place(1, 32.5, -0.55); place(0, 28.9, 1.55);
    const struck = place(1, 30.35, 0.28, 1.1);
    struck.vx = 2.6; struck.vy = 1.5; struck.moving = true;
    const delivered = place(0, 29.95, -0.05, 2.6);
    delivered.vx = 3.4; delivered.vy = 0.5; delivered.spin = 1; delivered.moving = true;
    game.delivered = delivered; game.phase = 'sliding'; game.sweep = 0.35;
    brushTrail(25.5, 29.7, -0.2);
    for (let i = 0; i <= 20; i++) game.stonePath.push({ x: 2.2 + i * 1.39, y: 0.5 - i * 0.028 });
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      game.particles.push({ x: 30.15 + Math.cos(a) * 0.32, y: 0.12 + Math.sin(a) * 0.32,
        vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5, r: 2 + (i % 4), life: 1,
        color: i % 3 ? '#ffffff' : '#ffd166' });
    }
    game.verdict = { title: 'Takeout!', sub: 'Granite on granite — Fjord stone on its way out.' };
    game.verdictTimer = 99;
  } else {
    game.end = 4; game.hammer = 1; game.turn = 1; game.thrown = [8, 8];
    game.totals = [5, 4]; game.endScores = [[2, 0], [1, 2], [0, 2], [2, 0]];
    game.stats = { takeouts: [3, 2], buttons: [2, 1] };
    place(0, 30.35, 0.18); place(0, 30.9, -0.62); place(1, 29.75, 0.95);
    place(1, 31.55, 0.55); place(0, 26.4, -0.1); place(1, 32.6, -1.2);
    place(0, 28.9, -1.7); place(1, 27.6, 1.5);
    for (let i = 0; i < 46; i++) {
      game.particles.push({ x: 24 + (i % 12) * 0.85, y: -2 + Math.floor(i / 12) * 1.1,
        vx: 0, vy: 0.15, r: 2.5 + (i % 3), life: 1, color: ['#ffd166', '#e5484d', '#2f7fd0', '#ffffff'][i % 4] });
    }
    game.phase = 'matchOver';
    showBanner('Ember wins 5–4', 'Final score · takeouts 3–2 · button draws 2–1.');
  }
  game.commentary = skipCommentary(game);
  updateHint();
}

// ---- main loop -------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.charging) {
    game.charge += game.chargeDir * dt * 0.85;
    if (game.charge >= 1) { game.charge = 1; game.chargeDir = -1; }
    if (game.charge <= 0) { game.charge = 0; game.chargeDir = 1; }
    powerFill.style.width = `${Math.round(game.charge * 100)}%`;
    updateAim();
  }
  if (game.phase === 'aiThink') {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) {
      const shot = chooseShot(game.stones, game.turn, MATCH.stonesPerEnd - game.thrown[game.turn],
        game.hammer === game.turn, game.difficulty, rng, iceFactor());
      deliver(shot.angle, shot.speed, shot.spin);
    }
  }
  if (game.phase === 'sliding' && !STAGED) {
    const humanSweeping = isHumanTurn() || game.mode === '2p';
    const mouseSweep = Math.min(1, game.mouse.vx * 0.55);
    game.mouse.vx *= 0.82;
    const keySweep = game.keys.has('s') ? 0.85 : 0;
    // The AI sweeps like a skip calls it: hard only when the stone looks
    // short of the hog line, a touch otherwise to hold the line.
    const aiSweep = game.delivered && game.delivered.x < SHEET.hogX && speedOf(game.delivered) < 2.3 ? 0.8 : 0.12;
    game.sweep = humanSweeping ? Math.max(mouseSweep, keySweep) : aiSweep;
    const events = stepStones(game.stones, dt, game.sweep, game.delivered, iceFactor());
    for (const e of events) if (e.type === 'hit') {
      sound.clack(e.power);
      for (let i = 0; i < 14; i++) {
        const a = rng() * Math.PI * 2, v = 0.4 + rng() * 1.4 * e.power;
        game.particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          r: 2 + rng() * 3, life: 0.7 + rng() * 0.5, color: rng() > 0.4 ? '#ffffff' : '#ffd166' });
      }
    }
    if (game.delivered && !game.delivered.out) {
      const lastPt = game.stonePath[game.stonePath.length - 1];
      if (!lastPt || Math.hypot(game.delivered.x - lastPt.x, game.delivered.y - lastPt.y) > 0.35) {
        game.stonePath.push({ x: game.delivered.x, y: game.delivered.y });
      }
    }
    if (game.delivered && !game.delivered.out && game.sweep > 0.12) {
      game.trail.push({ x: game.delivered.x + 0.45, y: game.delivered.y, life: 1 });
      if (game.trail.length > 90) game.trail.shift();
    }
    const sp = game.delivered ? speedOf(game.delivered) : 0;
    sound.setSlide(Math.min(1, sp / 5));
    sound.setSweep(game.sweep * Math.min(1, sp / 3));
    if (!anyMoving(game.stones)) {
      sound.setSlide(0); sound.setSweep(0);
      finishShot();
    }
  }
  for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += dt * 0.6; p.life -= dt; }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.verdictTimer > 0) { game.verdictTimer -= dt; if (game.verdictTimer <= 0) game.verdict = null; }
  for (const t of game.trail) t.life -= dt * 0.3;
  game.trail = game.trail.filter((t) => t.life > 0);
  if (game.phase === 'endBanner') {
    game.bannerTimer -= dt;
    if (game.bannerTimer <= 0) { game.end++; startEnd(); }
  }
  render(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
const STAGED = Boolean(shot); // screenshot scenes hold their pose
requestAnimationFrame(frame);
