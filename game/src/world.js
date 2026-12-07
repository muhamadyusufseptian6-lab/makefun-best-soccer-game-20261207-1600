// SENJA DERBY — the match. One job: the state machine that turns ticks into
// a football match: kickoff, halves, goals, full time, penalties, the cup.
// Pure logic, no DOM: the same seed and inputs always play the same match.

import {
  PITCH, CENTER, GOAL_HALF, FORMATION, MATCH_TICKS, HALF_TICKS,
  TICKS_PER_MINUTE, TICK, BALL_FRICTION_DRY, BALL_FRICTION_WET, TEAMS, PITCHES,
  DIFFICULTIES, MODES, STAMINA_MAX,
} from './config.js';
import { makeRng, hashSeed } from './random.js';
import {
  makeBall, makePlayer, moveToward, keepInPitch, tickStamina, stepBall,
  tryTrap, kick, tackle, gkSaveCheck, dist, clamp,
} from './physics.js';
import { makeAi, supportSpot } from './ai.js';
import { makeCommentary } from './commentary.js';

export function clockOf(tick) {
  const totalMinutes = Math.min(90, Math.floor(tick / TICKS_PER_MINUTE));
  const seconds = Math.floor(((tick % TICKS_PER_MINUTE) / TICKS_PER_MINUTE) * 60);
  return { minute: totalMinutes, second: seconds, text: `${String(totalMinutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` };
}

export function createWorld(opts) {
  const mode = MODES.find((m) => m.id === opts.mode) || MODES[0];
  const pitch = PITCHES.find((p) => p.id === opts.pitch) || PITCHES[0];
  const difficulty = DIFFICULTIES.find((d) => d.id === opts.difficulty) || DIFFICULTIES[1];
  const home = TEAMS[opts.homeTeam ?? 0];
  const away = TEAMS[opts.awayTeam ?? 1];
  const seed = opts.seed ?? 42;
  const rng = makeRng(seed);
  const world = {
    mode, pitch, difficulty, home, away, seed, rng,
    tick: 0, phase: 'menu', half: 1,
    playTick: 0, // only counts while the ball is live; stoppages don't age the clock
    players: [[], []],
    ball: makeBall(),
    score: [0, 0],
    kickoffTeam: 0,
    goalTimer: 0, goalScorer: null, lastGoalTick: -9999,
    scorers: [],
    stats: { shots: [0, 0], saves: [0, 0], passes: [0, 0], passesDone: [0, 0], tackles: [0, 0], possession: [0, 0] },
    crowdExcite: 0.25,
    weatherShift: false, // the monsoon arrives at 60' on the sunset pitch
    confetti: [],
    commentary: makeCommentary(rng),
    events: [],
    demo: !!opts.demo,
    control: { selected: 4, humanTeam: 0 },
    cup: null,
    pens: null,
    training: { cones: [], targets: [], points: 0, hits: 0 },
    golden: { over: false },
    ai: makeAi(difficulty),
    startedAtTick: 0,
    halftimeShown: false,
  };
  placeTeams(world);
  if (mode.id === 'training') setupTraining(world);
  return world;
}

function placeTeams(world) {
  for (let t = 0; t < 2; t++) {
    world.players[t] = [];
    const teamObj = t === 0 ? world.home : world.away;
    for (let i = 0; i < 5; i++) {
      const f = FORMATION[i];
      const attacksRight = t === 0 ? world.half === 1 : world.half === 2;
      const hx = attacksRight ? f.hx : 1 - f.hx;
      const x = PITCH.x + PITCH.w * hx;
      const y = PITCH.y + PITCH.h * f.hy;
      // Only the striker carries the team's named star skill.
      const mod = i === 4 ? (teamObj.mod ?? {}) : {};
      world.players[t].push(makePlayer(t, i, f.role, x, y, mod));
    }
  }
  world.ball.x = CENTER.x;
  world.ball.y = CENTER.y;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = null;
}

function setupTraining(world) {
  const rng = world.rng;
  world.training.cones = [];
  for (let i = 0; i < 5; i++) {
    world.training.cones.push({
      x: PITCH.x + 180 + i * 150 + rng.range(-30, 30),
      y: CENTER.y + (i % 2 === 0 ? -110 : 110) + rng.range(-20, 20),
    });
  }
  world.training.targets = [
    { x: PITCH.x + PITCH.w - 130, y: CENTER.y - 130, r: 55, hit: false },
    { x: PITCH.x + PITCH.w - 130, y: CENTER.y + 130, r: 55, hit: false },
    { x: PITCH.x + PITCH.w - 130, y: CENTER.y, r: 55, hit: false },
  ];
}

export function startMatch(world) {
  world.phase = 'kickoff';
  world.tick = 0;
  world.playTick = 0;
  world.half = 1;
  world.score = [0, 0];
  world.scorers = [];
  world.stats = { shots: [0, 0], saves: [0, 0], passes: [0, 0], passesDone: [0, 0], tackles: [0, 0], possession: [0, 0] };
  world.goalTimer = 0;
  world.confetti = [];
  world.kickoffTeam = 0;
  world.halftimeShown = false;
  world.golden.over = false;
  placeTeams(world);
  giveKickoff(world, 0);
  world.events.push({ type: 'whistle' });
}

function giveKickoff(world, team) {
  placeTeams(world);
  world.kickoffTeam = team;
  // The other team stands off the centre circle: nobody but the kickoff
  // taker starts inside 120 px of the spot, or the kickoff pass is cut out
  // before it travels ten pixels — five identical goals proved it.
  const defending = 1 - team;
  for (const p of world.players[defending]) {
    const d = dist(p.x, p.y, CENTER.x, CENTER.y);
    if (d < 120) {
      const ang = Math.atan2(p.y - CENTER.y, p.x - CENTER.x);
      p.x = CENTER.x + Math.cos(ang) * 130;
      p.y = CENTER.y + Math.sin(ang) * 130;
      if (d < 1) {
        p.x = CENTER.x + 130;
        p.y = CENTER.y;
      }
      keepInPitch(p);
    }
  }
  const mf = world.players[team][3];
  world.ball.owner = mf;
  mf.hasBall = true;
  world.ball.x = mf.x;
  world.ball.y = mf.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.passTarget = -1;
}

function spawnConfetti(world, x, y) {
  const colors = ['#ffd23f', '#ff7a1a', '#ffffff', '#1e6fd9', '#3f7d2c'];
  for (let i = 0; i < 90; i++) {
    world.confetti.push({
      x, y,
      vx: world.rng.range(-260, 260),
      vy: world.rng.range(-420, -60),
      color: world.rng.pick(colors),
      size: world.rng.range(3, 7),
      life: world.rng.range(90, 200),
    });
  }
}

function stepConfetti(world) {
  for (const c of world.confetti) {
    c.vy += 900 * TICK;
    c.x += c.vx * TICK;
    c.y += c.vy * TICK;
    c.life--;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0 && c.y < PITCH.y + PITCH.h + 60);
}

function onGoal(world, scoringTeam) {
  world.score[scoringTeam]++;
  // playTick already spans the whole match (0-89), so the scorer's minute
  // is just the clock minute + 1 — the 30th minute is the one the clock
  // shows as 29:xx. Adding the half again would double-count it.
  const minute = clockOf(world.playTick).minute + 1;
  const scorer = pickScorer(world, scoringTeam);
  world.scorers.push({ minute, team: scoringTeam, name: scorer });
  world.goalScorer = { team: scoringTeam, name: scorer, minute };
  world.lastGoalTick = world.tick;
  world.phase = 'goal';
  world.goalTimer = 240;
  world.crowdExcite = 1;
  const gx = scoringTeam === 0 ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(world, gx, CENTER.y);
  world.events.push({ type: 'goal', team: scoringTeam, name: scorer });
  world.commentary.tick(world.tick, ['goal', scorer]);
  if (world.mode.id === 'golden') world.golden.over = true;
}

function pickScorer(world, team) {
  // The scorer is whoever touched it last, or the striker by default.
  const last = world.ball.lastTouch;
  if (last === team) {
    const owner = world.players[team].find((p) => p.hasBall);
    if (owner) return teamName(world, team, owner.idx);
  }
  return teamName(world, team, 4);
}

export function teamName(world, team, idx) {
  const t = team === 0 ? world.home : world.away;
  if (idx === 4) return t.star;
  const names = ['Kiper', 'Bek', 'Bek', 'Gelandang', 'Penyerang'];
  return `${t.name.split(' ')[0]} ${names[idx]}`;
}

function endHalf(world) {
  if (world.half === 1) {
    world.half = 2;
    world.phase = 'halftime';
    world.goalTimer = 180;
    world.events.push({ type: 'halftime' });
    world.commentary.tick(world.tick, ['halftime']);
    // Sides swap: re-place teams for the second half.
    placeTeams(world);
    giveKickoff(world, 1);
  } else {
    world.phase = 'fulltime';
    world.events.push({ type: 'fulltime' });
    world.commentary.tick(world.tick, ['fulltime', `${world.home.name} ${world.score[0]}-${world.score[1]} ${world.away.name}`]);
    if (world.cup) advanceCup(world);
  }
}

// --- the cup ---------------------------------------------------------------

export function startCup(world) {
  const order = [...TEAMS.keys()];
  // Seeded shuffle: the draw is fixed for a seed, so the cup is replayable.
  for (let i = order.length - 1; i > 0; i--) {
    const j = world.rng.int(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  world.cup = {
    draw: order,
    round: 0, // 0 = QF, 1 = SF, 2 = Final
    roundNames: ['Quarter-Final', 'Semi-Final', 'Final'],
    matches: [],
    champion: null,
    playerTeam: world.home,
    results: [],
  };
  setupCupRound(world);
  startMatch(world);
}

function setupCupRound(world) {
  const cup = world.cup;
  const teams = cup.round === 0
    ? cup.draw
    : cup.results.filter((r) => r.round === cup.round - 1).map((r) => r.winner);
  cup.matches = [];
  for (let i = 0; i < teams.length; i += 2) {
    cup.matches.push({ home: teams[i], away: teams[i + 1], score: null, played: false });
  }
  // The player's match is the one holding their team; play the others now.
  const playerIdx = TEAMS.indexOf(cup.playerTeam);
  const playerMatch = cup.matches.find((m) => m.home === playerIdx || m.away === playerIdx);
  if (!playerMatch) {
    // The player's team is out: the rest of the cup plays itself, headlessly.
    for (const m of cup.matches) {
      m.score = simulateMatch(m.home, m.away, world.seed + cup.round * 100 + m.home * 7 + m.away, world.difficulty);
      m.played = true;
      cup.results.push({ ...m, round: cup.round, winner: m.score[0] === m.score[1] ? (world.rng.chance(0.5) ? m.home : m.away) : (m.score[0] > m.score[1] ? m.home : m.away) });
    }
    if (cup.round === 2) {
      cup.champion = cup.results.filter((r) => r.round === 2)[0].winner;
      world.phase = 'cupEnd';
      return;
    }
    cup.round++;
    setupCupRound(world);
    return;
  }
  for (const m of cup.matches) {
    if (m === playerMatch) continue;
    m.score = simulateMatch(m.home, m.away, world.seed + cup.round * 100 + m.home * 7 + m.away, world.difficulty);
    m.played = true;
    cup.results.push({ ...m, round: cup.round, winner: m.score[0] === m.score[1] ? (world.rng.chance(0.5) ? m.home : m.away) : (m.score[0] > m.score[1] ? m.home : m.away) });
  }
  world.home = TEAMS[playerMatch.home];
  world.away = TEAMS[playerMatch.away];
  cup.playerMatch = playerMatch;
}

// A full match between two AI teams, run headlessly in-process. The same sim
// the player plays, just without rendering — so cup results are honest.
export function simulateMatch(homeIdx, awayIdx, seed, difficulty) {
  const w = createWorld({ mode: 'quick', homeTeam: homeIdx, awayTeam: awayIdx, seed, difficulty: difficulty.id, demo: true });
  startMatch(w);
  let guard = 0;
  while (w.phase !== 'fulltime' && guard++ < 14000) stepWorld(w, null);
  return [...w.score];
}

function advanceCup(world) {
  const cup = world.cup;
  const m = cup.playerMatch;
  let winner;
  if (world.score[0] === world.score[1]) {
    // A drawn cup tie goes to penalties, decided now by the shootout sim.
    winner = simulateShootout(world, m.home, m.away);
    m.score = [...world.score];
    m.pens = true;
  } else {
    winner = world.score[0] > world.score[1] ? m.home : m.away;
    m.score = [...world.score];
  }
  m.played = true;
  cup.results.push({ ...m, round: cup.round, winner });
  if (cup.round === 2) {
    cup.champion = winner;
    world.phase = 'cupEnd';
    return;
  }
  cup.round++;
  setupCupRound(world);
  if (world.phase === 'cupEnd') return; // eliminated: the cup already played out
  startMatch(world);
}

function simulateShootout(world, homeIdx, awayIdx) {
  // Five rounds of spot-kicks, decided by seeded RNG and keeper reads.
  let hs = 0;
  let as = 0;
  for (let round = 0; round < 5; round++) {
    for (let t = 0; t < 2; t++) {
      const aim = world.rng.range(-1, 1);
      const dive = world.rng.range(-1, 1);
      const placement = Math.abs(aim);
      const scored = placement < 0.92 && (placement > 0.75 || Math.abs(aim - dive) > 0.45);
      if (t === 0 && scored) hs++;
      if (t === 1 && scored) as++;
    }
    if (round >= 2 && Math.abs(hs - as) > 5 - 1 - round) break;
  }
  if (hs !== as) return hs > as ? homeIdx : awayIdx;
  // Sudden death.
  for (let i = 0; i < 10; i++) {
    const h = world.rng.chance(0.72);
    const a = world.rng.chance(0.72);
    if (h !== a) return h ? homeIdx : awayIdx;
  }
  return world.rng.chance(0.5) ? homeIdx : awayIdx;
}

// --- penalties (playable) ---------------------------------------------------

export function startPens(world) {
  world.pens = {
    kicks: [], hs: 0, as: 0, round: 0, turn: 0, stage: 'aim',
    aimX: 0, aimY: 0, gkDive: 0, timer: 0, result: null, over: false, winner: null,
    taken: [0, 0],
  };
  world.phase = 'penalty';
  world.tick = 0;
  placeTeams(world);
  setupPenKick(world);
}

function setupPenKick(world) {
  const pen = world.pens;
  pen.stage = 'aim';
  pen.timer = 0;
  pen.result = null;
  const shooterTeam = pen.turn === 0 ? 0 : 1;
  const gx = shooterTeam === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const shooter = world.players[shooterTeam][4];
  shooter.x = gx + (shooterTeam === 0 ? -260 : 260);
  shooter.y = CENTER.y;
  const gk = world.players[1 - shooterTeam][0];
  const ggx = shooterTeam === 0 ? PITCH.x + PITCH.w : PITCH.x;
  gk.x = ggx + (shooterTeam === 0 ? -26 : 26);
  gk.y = CENTER.y;
  world.ball.x = shooter.x + (shooterTeam === 0 ? 24 : -24);
  world.ball.y = shooter.y;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = shooter;
  shooter.hasBall = true;
  pen.aimX = 0;
  pen.aimY = 0;
}

function resolvePenKick(world) {
  const pen = world.pens;
  const shooterTeam = pen.turn === 0 ? 0 : 1;
  const placement = Math.abs(pen.aimY / GOAL_HALF);
  let scored;
  if (placement > 0.98) {
    scored = false; // off target, over the bar or wide
    pen.result = 'miss';
  } else {
    const beaten = placement > 0.72 || Math.abs(pen.aimY - pen.gkDive * GOAL_HALF) > 34;
    scored = beaten && world.rng.chance(0.92);
    pen.result = scored ? 'goal' : 'save';
  }
  if (scored) {
    if (shooterTeam === 0) pen.hs++;
    else pen.as++;
    world.events.push({ type: 'goal', team: shooterTeam, name: teamName(world, shooterTeam, 4) });
    world.commentary.tick(world.tick, ['goal', teamName(world, shooterTeam, 4)]);
  } else {
    world.stats.saves[1 - shooterTeam]++;
    world.events.push({ type: 'save', team: 1 - shooterTeam });
  }
  pen.kicks.push({ team: shooterTeam, result: pen.result });
  pen.taken[shooterTeam]++;
  pen.stage = 'done';
  pen.timer = 0;
}

function nextPenKick(world) {
  const pen = world.pens;
  if (pen.turn === 0) {
    pen.turn = 1;
  } else {
    pen.turn = 0;
    pen.round++;
  }
  // After a pair, sudden death decides; before that, a lead bigger than the
  // trailer's remaining kicks ends it early.
  const inSuddenDeath = pen.taken[0] >= 5 && pen.taken[1] >= 5;
  if (inSuddenDeath) {
    if (pen.taken[0] === pen.taken[1] && pen.hs !== pen.as) pen.over = true;
  } else if (pen.taken[0] >= 3 && pen.taken[1] >= 3) {
    const rem0 = 5 - pen.taken[0];
    const rem1 = 5 - pen.taken[1];
    if (pen.hs > pen.as + rem1 || pen.as > pen.hs + rem0) pen.over = true;
  }
  if (pen.over) {
    pen.winner = pen.hs > pen.as ? 0 : 1;
    world.phase = 'fulltime';
    world.events.push({ type: 'fulltime' });
    return;
  }
  setupPenKick(world);
}

// --- one tick ---------------------------------------------------------------

export function stepWorld(world, input) {
  world.tick++;
  world.events = [];
  stepConfetti(world);
  world.crowdExcite = Math.max(0.2, world.crowdExcite - 0.0012);

  if (world.phase === 'menu') return;
  if (world.phase === 'kickoff') {
    if (world.tick - world.startedAtTick > 45) {
      world.phase = 'play';
      world.startedAtTick = world.tick;
    }
    return;
  }
  if (world.phase === 'goal') {
    if (--world.goalTimer <= 0) {
      const conceder = 1 - world.goalScorer.team;
      world.phase = 'kickoff';
      world.startedAtTick = world.tick;
      giveKickoff(world, conceder);
      if (world.golden.over) {
        world.phase = 'fulltime';
        world.events.push({ type: 'fulltime' });
      }
    }
    return;
  }
  if (world.phase === 'halftime') {
    if (--world.goalTimer <= 0) {
      world.phase = 'kickoff';
      world.startedAtTick = world.tick;
    }
    return;
  }
  if (world.phase === 'fulltime' || world.phase === 'cupEnd') return;

  if (world.phase === 'penalty') {
    stepPens(world, input);
    return;
  }

  // ---- play ----
  world.playTick++;
  const ball = world.ball;
  const isTraining = world.mode.id === 'training';

  // Human control (team 0) unless this is a demo / attract run.
  const human = world.demo ? null : world.players[world.control.humanTeam][world.control.selected];
  if (human && input) {
    stepHuman(world, human, input);
  }

  // AI for everyone else (or everyone in demo mode).
  for (let t = 0; t < 2; t++) {
    for (const p of world.players[t]) {
      if (human === p) continue;
      world.ai.plan(world, t, p);
      world.ai.act(world, t, p);
      tickStamina(p, !!p.sprintWant);
      applyAiAction(world, t, p);
    }
  }
  if (human) tickStamina(human, !!human.sprinting);

  // The ball carrier dribbles with the ball glued to their feet.
  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.face * 18;
    ball.y = ball.owner.y;
    world.stats.possession[ball.owner.team]++;
  } else {
    // A pass nobody meets within two seconds stops being a pass.
    if (ball.passTarget >= 0) {
      ball.passTick++;
      if (ball.passTick > 120) ball.passTarget = -1;
    }
    // The monsoon arrives at 60' on the sunset pitch: the ball starts to skid.
    if (world.pitch.id === 'senja' && !world.weatherShift && world.playTick >= 7200) {
      world.weatherShift = true;
      world.events.push({ type: 'rain' });
      world.commentary.tick(world.tick, ['rain']);
    }
    const ev = stepBall(ball, world.weatherShift ? BALL_FRICTION_WET : world.pitch.friction, world.tick);
    if (ev === 'goal-left' || ev === 'goal-right') {
      const scoringTeam = ev === 'goal-left'
        ? (world.half === 1 ? 1 : 0)
        : (world.half === 1 ? 0 : 1);
      onGoal(world, scoringTeam);
      return;
    }
  }

  // Traps: the intended receiver first, then anyone close and low.
  if (!ball.owner) {
    const intended = ball.passTarget >= 0
      ? world.players[Math.floor(ball.passTarget / 10)][ball.passTarget % 10]
      : null;
    let trapped = false;
    if (intended && tryTrap(intended, ball, world.tick, true)) {
      world.stats.passesDone[intended.team]++;
      trapped = true;
    }
    if (!trapped) {
      outer: for (let t = 0; t < 2; t++) {
        for (const p of world.players[t]) {
          if (tryTrap(p, ball, world.tick)) {
            // An interception: the passer's team loses the pass.
            if (ball.passFrom >= 0 && Math.floor(ball.passFrom / 10) !== t) {
              world.events.push({ type: 'tackle', team: t });
            }
            break outer;
          }
        }
      }
    }
  }

  // Keeper saves on fast balls near the goal — but only when the ball was
  // last kicked by the other team. A hard back-pass is not a save.
  if (!ball.owner) {
    for (let t = 0; t < 2; t++) {
      const gk = world.players[t][0];
      if (ball.lastTouch === t) continue;
      if (gkSaveCheck(gk, ball, world.rng)) {
        world.stats.saves[t]++;
        world.events.push({ type: 'save', team: t });
        world.commentary.tick(world.tick, ['save']);
        break;
      }
    }
  }

  // Training targets: the ball rolling through a zone scores a point.
  if (isTraining) {
    for (const tg of world.training.targets) {
      if (!tg.hit && dist(ball.x, ball.y, tg.x, tg.y) < tg.r) {
        tg.hit = true;
        world.training.points += 10;
        world.training.hits++;
        world.events.push({ type: 'goal', team: 0, name: 'Target!' });
      }
    }
  }

  // The clock runs on live-ball ticks only: stoppages don't age the match.
  if (!isTraining) {
    if (world.playTick >= MATCH_TICKS) {
      endHalf(world);
      return;
    }
    if (world.playTick === HALF_TICKS && world.phase === 'play') {
      endHalf(world);
      return;
    }
    const minute = clockOf(world.playTick).minute;
    if (minute === 80 && !world.lateWarned) {
      world.lateWarned = true;
      world.commentary.tick(world.tick, ['late']);
    }
  }
  // The radio talks even when nothing happens: openers fire every 25 minutes.
  world.commentary.tick(world.playTick);
}

function stepHuman(world, human, input) {
  const ball = world.ball;
  const mv = input.moveVector();
  const sprinting = input.held('sprint');
  if (mv) {
    const tired = 0.72 + 0.28 * (human.stamina / STAMINA_MAX);
    const sp = human.speed * (sprinting ? SPRINT_MULT : 1) * tired;
    human.x += mv.x * sp * TICK;
    human.y += mv.y * sp * TICK;
    if (Math.abs(mv.x) > 0.1) human.face = mv.x > 0 ? 1 : -1;
    keepInPitch(human);
    human.sprinting = sprinting && human.stamina > 1;
  } else {
    human.sprinting = false;
  }
  if (input.wasPressed('switch')) {
    const mates = world.players[human.team].filter((m) => m.role !== 'GK');
    mates.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    world.control.selected = mates[0].idx;
  }
  if (!human.hasBall) return;
  const mouse = input.mouse();
  if (input.wasPressed('pass') || mouse.clicked) {
    doHumanPass(world, human, mouse);
  }
  if (input.wasPressed('shoot') || mouse.rightClicked) {
    doHumanShoot(world, human, mouse);
  }
}

function doHumanPass(world, human, mouse) {
  const ball = world.ball;
  const mates = world.players[human.team].filter((m) => m !== human && m.role !== 'GK');
  let target = null;
  if (mouse.clicked || mouse.rightClicked) {
    // Click-to-pass: the most forward mate in the clicked direction.
    let best = null;
    let bestD = Infinity;
    for (const m of mates) {
      const d = dist(m.x, m.y, mouse.x, mouse.y);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    target = best;
  } else {
    // Key pass: the mate furthest upfield who is open.
    let bestScore = -Infinity;
    for (const m of mates) {
      const forward = (m.x - human.x) * human.face;
      const open = nearestOppDist(world, human.team, m.x, m.y);
      const score = forward + open * 1.2 - dist(human.x, human.y, m.x, m.y) * 0.4;
      if (score > bestScore) {
        bestScore = score;
        target = m;
      }
    }
  }
  if (!target) return;
  const lead = 0.35;
  const tx = target.x + (target.vx || 0) * lead;
  const ty = target.y + (target.vy || 0) * lead;
  kick(human, ball, tx, ty, 'pass', world.rng, 8);
  ball.passTarget = target.team * 10 + target.idx;
  world.stats.passes[human.team]++;
  world.events.push({ type: 'pass', team: human.team });
  world.commentary.tick(world.tick, ['pass']);
}

function doHumanShoot(world, human, mouse) {
  const ball = world.ball;
  const attacksRight = human.team === 0 ? world.half === 1 : world.half === 2;
  const gx = attacksRight ? PITCH.x + PITCH.w : PITCH.x;
  let aimY = CENTER.y + (human.y > CENTER.y ? -1 : 1) * GOAL_HALF * 0.55;
  if (mouse.rightClicked) aimY = clamp(mouse.y, CENTER.y - GOAL_HALF + 6, CENTER.y + GOAL_HALF - 6);
  kick(human, ball, gx, aimY, 'shot', world.rng, 6);
  world.stats.shots[human.team]++;
  world.events.push({ type: 'shot', team: human.team });
  world.commentary.tick(world.tick, ['shot']);
}

function nearestOppDist(world, team, x, y) {
  let best = Infinity;
  for (const p of world.players[1 - team]) best = Math.min(best, dist(p.x, p.y, x, y));
  return best;
}

function applyAiAction(world, team, p) {
  if (!p.aiAction) return;
  const ball = world.ball;
  if (p.aiAction === 'tackle' && ball.owner && ball.owner.team !== team) {
    const res = tackle(p, ball, ball.owner, world.rng);
    if (res !== 'miss') {
      world.stats.tackles[team]++;
      world.events.push({ type: 'tackle', team });
      world.commentary.tick(world.tick, ['tackle']);
    }
    p.aiAction = null;
    return;
  }
  if (!p.hasBall) {
    p.aiAction = null;
    return;
  }
  if (p.aiAction === 'pass' && p.aiPassTarget) {
    const mate = p.aiPassTarget;
    const tx = mate.x + (mate.vx || 0) * 0.35;
    const ty = mate.y + (mate.vy || 0) * 0.35;
    kick(p, ball, tx, ty, 'pass', world.rng, world.difficulty.passError);
    ball.passTarget = mate.team * 10 + mate.idx;
    world.stats.passes[team]++;
    world.events.push({ type: 'pass', team });
    if (world.rng.chance(0.3)) world.commentary.tick(world.tick, ['pass']);
  } else if (p.aiAction === 'shoot' && p.aiAim) {
    kick(p, ball, p.aiAim.x, p.aiAim.y, 'shot', world.rng, world.difficulty.passError);
    world.stats.shots[team]++;
    world.events.push({ type: 'shot', team });
    world.commentary.tick(world.tick, ['shot']);
  }
  p.aiAction = null;
}

function stepPens(world, input) {
  const pen = world.pens;
  pen.timer++;
  const shooterTeam = pen.turn === 0 ? 0 : 1;
  const shooter = world.players[shooterTeam][4];
  const gk = world.players[1 - shooterTeam][0];
  if (pen.stage === 'aim') {
    const humanKicks = !world.demo && shooterTeam === 0;
    if (humanKicks && input) {
      const mouse = input.mouse();
      pen.aimY = clamp(mouse.y - CENTER.y, -GOAL_HALF - 12, GOAL_HALF + 12);
      pen.aimX = clamp(mouse.x - CENTER.x, -40, 40);
      if (input.wasPressed('shoot') || mouse.clicked) {
        pen.stage = 'flight';
        pen.timer = 0;
        pen.gkDive = world.rng.range(-1, 1);
        world.events.push({ type: 'shot', team: shooterTeam });
      }
    } else if (pen.timer > 40) {
      // AI shooter: picks a corner, sometimes telegraphs it to the keeper.
      pen.aimY = world.rng.pick([-1, 1]) * world.rng.range(18, GOAL_HALF - 4);
      pen.gkDive = world.rng.chance(0.45) ? Math.sign(pen.aimY) * world.rng.range(0.4, 1) : world.rng.range(-1, 1);
      pen.stage = 'flight';
      pen.timer = 0;
      world.events.push({ type: 'shot', team: shooterTeam });
    }
    // The keeper shuffles on the line while the shooter thinks.
    gk.y = CENTER.y + Math.sin(pen.timer * 0.12) * 18;
    return;
  }
  if (pen.stage === 'flight') {
    const gx = shooterTeam === 0 ? PITCH.x + PITCH.w : PITCH.x;
    const dir = shooterTeam === 0 ? 1 : -1;
    // The ball flies to the chosen spot; the keeper dives to their read.
    const t = Math.min(1, pen.timer / 28);
    world.ball.x = shooter.x + (gx - shooter.x) * t;
    world.ball.y = shooter.y + (CENTER.y + pen.aimY - shooter.y) * t;
    gk.y = CENTER.y + pen.gkDive * GOAL_HALF * Math.min(1, pen.timer / 20);
    gk.x += dir * 6;
    if (pen.timer >= 30) {
      resolvePenKick(world);
    }
    return;
  }
  if (pen.stage === 'done' && pen.timer > 90) {
    if (!pen.over) nextPenKick(world);
  }
}
